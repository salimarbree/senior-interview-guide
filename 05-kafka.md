# 5. Apache Kafka

![Kafka partitions, keys, and consumer groups](images/kafka-partitions.png)

**Animation** (it loops by itself): keys map to partitions. Messages land in order, then the consumer group reads and advances offsets.

![Animated: Kafka producer, partitions, and consumer group](images/anim-kafka-flow.svg)

## Q56. What is Kafka and what are its core concepts?

**Short answer:** Kafka is a distributed, durable, append-only event log. Producers write events to topics. Consumers read them at their own pace. Messages stay on disk for a configured time, so they can be replayed.

**Concepts:**
- **Topic:** a named stream of events, split into partitions.
- **Partition:** an ordered, append-only log. It is the unit of parallelism and ordering.
- **Offset:** the position of a message in a partition. Consumers commit offsets.
- **Broker:** a Kafka server that stores partitions. A cluster has several brokers.
- **Replication factor:** number of copies of a partition. One is the leader; followers replicate.
- **Record key:** decides the partition (`hash(key) % partitions`). No key → round-robin/sticky.
- **Consumer group:** a set of consumers sharing the work of a topic.

**Deep dive:**
- A message is key, value, timestamp, headers. Order is kept within one partition only.
- Partitions are spread across brokers; each partition has a leader that serves reads/writes.
- Scale reads by adding partitions and consumers in a group. Scale retention by disk.
- Kafka does not delete a message after it is read. Retention is by time or size (`retention.ms`, `retention.bytes`).

![Animated: Q56. What is Kafka and what are its core concepts?](images/anim-sec-05-1.svg)

---

## Q57. How do consumer groups and rebalancing work?

**Short answer:** Each partition in a topic is assigned to exactly one consumer in the group. Different groups get independent copies of all messages.

**Deep dive:**
- 6 partitions, 2 consumers in a group → 3 partitions each. 8 consumers → 2 idle.
- A consumer failure or new consumer triggers a rebalance. During a rebalance consumers pause.
- **Rebalance protocol:** `range` or `roundrobin` assignment; strategy `eager` (stop all, revoke all) or `cooperative-sticky` (revoke only moved partitions, less pause).
- Rebalance causes:
  - Consumer joins/leaves.
  - Heartbeat timeout (`session.timeout.ms`), poll too long (`max.poll.interval.ms`).
  - Partition count change.
- Keep processing between polls short, or increase `max.poll.interval.ms`, or pause/resume. Set `max.poll.records` low enough.
- Static membership (`group.instance.id`) avoids rebalances on restarts in Kubernetes.
- A consumer group can also be assigned by `group.id` with a group coordinator broker.

![Animated: Q57. How do consumer groups and rebalancing work?](images/anim-sec-05-2.svg)

---

## Q58. Is ordering guaranteed? How do you get ordering?

**Short answer:** Kafka guarantees order within one partition. Across partitions there is no order.

**How to get per-entity ordering:**
- Use the entity ID as the message key. All events for that user/order go to the same partition and are processed in order by one consumer.
- Example: `key = order_id` for order events.

**Global ordering:**
- Only one partition per topic. Throughput is limited to one consumer. Usually a bad idea.
- Alternative: process unordered, or use a sequence number and handle out-of-order events in the application (or a stream processor with event-time windows).

![Animated: Q58. Is ordering guaranteed? How do you get ordering?](images/anim-sec-05-3.svg)

---

## Q59. Explain delivery semantics.

| Semantics | How | Risk |
|-----------|-----|------|
| At-most-once | Commit offset before processing | Loses messages on crash |
| At-least-once | Process, then commit offset | Duplicates on crash or retry |
| Exactly-once | Idempotent producer + transactions, or idempotent consumer | Complexity; only within Kafka boundaries |

**Deep dive:**
- The producer can retry on network errors. Without idempotence, a retry can write a duplicate. With `enable.idempotence=true`, the broker dedupes by producer ID and sequence number, and keeps order.
- **Kafka transactions** (`transactional.id`, `initTransactions`, `beginTransaction`, `commitTransaction`) make writes across partitions atomic and let `sendOffsetsToTransaction` commit consumer offsets in the same transaction. This gives exactly-once inside Kafka (read-process-write).
- End-to-end exactly-once also needs the external side effect to be idempotent (or transactional outbox / dedupe table).
- **Practical answer:** at-least-once delivery + idempotent consumers is the normal production design. Dedupe on a message ID or business key.

![Animated: Q59. Explain delivery semantics.](images/anim-sec-05-4.svg)

---

## Q60. What are acks, ISR, and min.insync.replicas?

**Short answer:**
- `acks=0`: producer does not wait. Fast, can lose data.
- `acks=1`: leader wrote it. Can lose data if the leader dies before followers copy it.
- `acks=all` (or `-1`): leader waits for all in-sync replicas. Most durable.
- **ISR (in-sync replicas):** replicas that are caught up with the leader.
- **`min.insync.replicas`:** minimum ISR size needed to accept a write with `acks=all`.

**Example:** replication factor 3, `min.insync.replicas=2`, `acks=all`. One broker can be down and writes still succeed. Two brokers down → producer gets `NotEnoughReplicasException`. This prevents silent data loss.

**Notes:**
- Recommended: RF 3, `min.insync.replicas=2`, `acks=all` for important data.
- `unclean.leader.election.enable=false` (default) prevents an out-of-sync replica from becoming leader (it would lose data but keep availability).
- `replica.lag.time.max.ms` decides when a replica leaves the ISR.

![Animated: Q60. What are acks, ISR, and min.insync.replicas?](images/anim-sec-05-5.svg)

---

## Q61. Auto-commit vs manual commit.

- **Auto-commit** (`enable.auto.commit=true`, default every 5s): offsets commit in the background. A crash after commit but before processing loses messages; after processing but before commit duplicates messages.
- **Manual commit:** `enable.auto.commit=false`; call `commitSync()` after successful processing. Commit the offset **after** the work, not before.
- Commit is "next offset to read". `commitSync(offset+1)` after processing record at `offset`.
- With batch processing, commit after the whole batch succeeds.
- With `commitAsync`, handle failures and retry on rebalance; `commitSync` is safer.
- In Spring Kafka: `AckMode.MANUAL` / `MANUAL_IMMEDIATE` or `RECORD`/`BATCH` with `enable.auto.commit=false`.

![Animated: Q61. Auto-commit vs manual commit.](images/anim-sec-05-6.svg)

---

## Q62. Log compaction and retention.

**Retention:** `retention.ms` (default 7 days) and `retention.bytes` remove old segments. Segments roll by `segment.bytes`/`segment.ms`.

**Log compaction:** `cleanup.policy=compact` keeps the latest record per key and removes older ones for the same key. Good for:
- Changelog topics (Kafka Streams state stores).
- Config or state snapshots.
- Rebuilding an in-memory cache (read the compacted topic from the start).

**Details:**
- Compaction runs in the background; it is not immediate.
- Tombstone: a record with value `null` deletes the key (after `delete.retention.ms`).
- `cleanup.policy=compact,delete` combines both.
- `min.cleanable.dirty.ratio` controls how often compaction runs.

![Animated: Q62. Log compaction and retention.](images/anim-sec-05-7.svg)

---

## Q63. Producer tuning.

- **Batching:** `batch.size`, `linger.ms`. Higher linger → larger batches → better throughput, more latency. Default linger is 0; 5–20 ms is common.
- **Compression:** `compression.type=lz4` (fast, general) or `zstd` (better ratio), `snappy`, `gzip`.
- **acks:** all for durability.
- **Idempotence:** `enable.idempotence=true` (becomes default with acks=all in modern clients).
- **Buffer:** `buffer.memory`; `max.block.ms` controls how long a full buffer blocks `send()`.
- **Retries:** `retries` (high by default with idempotence), `delivery.timeout.ms` bounds the total time.
- `partitioner.class`: default is sticky partitioner; custom for special routing.
- Use `flush()` only if you need delivery before continuing; it hurts throughput.

![Animated: Q63. Producer tuning.](images/anim-sec-05-8.svg)

---

## Q64. Consumer tuning and backpressure.

- `max.poll.records`: how many records one `poll()` returns. Lower it if processing is slow to avoid exceeding `max.poll.interval.ms`.
- `fetch.min.bytes`, `fetch.max.wait.ms`: trade latency for throughput.
- `max.partition.fetch.bytes`.
- `session.timeout.ms` and `heartbeat.interval.ms` (heartbeat is sent in a background thread in modern clients).
- `max.poll.interval.ms` default 300000 (5 min). Long processing must either pause (`pause`/`resume`) or increase this.
- Backpressure: slow down by not polling (or pause partitions). The lag grows in Kafka; do not load everything in memory.
- Use `auto.offset.reset=earliest` for new groups that should replay, `latest` for live-only. Only affects when no committed offset exists.

![Animated: Q64. Consumer tuning and backpressure.](images/anim-sec-05-9.svg)

---

## Q65. How do you handle a poison message (failing record)?

1. Retry with backoff a few times (in-memory or a retry topic).
2. If it still fails, publish it to a dead-letter topic with the original payload, error, and metadata.
3. Commit the original offset and move on.
4. Alert on DLQ messages and build a tool to inspect and replay them.
5. Do not block the partition forever, and do not silently drop.
- Retry topics pattern: `orders` → `orders.retry.5m` → `orders.retry.30m` → `orders.dlq`. Delayed consumption by timestamps.

![Animated: Q65. How do you handle a poison message (failing record)?](images/anim-sec-05-10.svg)

---

## Q66. How do you monitor and size Kafka?

**Monitor:**
- **Consumer lag:** `kafka-consumer-groups.sh --describe --group X`; metrics `records-lag-max`. Alert on lag increasing, not only on a fixed number.
- Under-replicated partitions, offline partitions, ISR shrinks.
- Disk usage per broker; log segment count.
- Request latency (produce/fetch), network, JVM GC.
- Producer errors and retries.
- Tools: Kafka exporter + Prometheus/Grafana, Burrow, Confluent Control Center, CloudWatch MSK.

**Sizing:**
- Throughput ≈ partitions × per-partition throughput (single partition is serialized per broker; plan for 10–50 MB/s per partition depending on hardware).
- Rule of thumb: more partitions = more parallelism but more overhead (open files, metadata, rebalance time). Hundreds to low thousands per broker is common.
- Producer/consumer threads ≈ number of partitions (up to available cores).

```bash
kafka-topics.sh --create --topic orders --partitions 12 --replication-factor 3
kafka-topics.sh --describe --topic orders
kafka-consumer-groups.sh --bootstrap-server b:9092 --describe --group orders-worker
kafka-console-producer.sh --topic orders --bootstrap-server b:9092
kafka-console-consumer.sh --topic orders --group debug --from-beginning
```

![Animated: Q66. How do you monitor and size Kafka?](images/anim-sec-05-11.svg)

---

## Q67. Kafka vs RabbitMQ vs Redis Streams.

| | Kafka | RabbitMQ | Redis Streams |
|---|-------|----------|---------------|
| Model | Durable distributed log | Smart broker queue | Lightweight log |
| Message after read | Stays (retention) | Deleted after ACK | Stays (trim by length/time) |
| Throughput | Very high | High, lower than Kafka | Medium |
| Routing | Topic + key + consumer groups | Exchanges, bindings, priorities | Consumer groups, simple |
| Replay | Yes | No (unless DLQ/redelivery) | Yes |
| Best for | Event streaming, logs, pipelines, replay | Task queues, complex routing, RPC | Small event streams where Redis exists |

**Senior point:** Kafka is not a task queue replacement for all cases; it is a log. RabbitMQ's per-message routing and work queues fit job processing. Kafka fits event history and fan-out to many consumers.

![Animated: Q67. Kafka vs RabbitMQ vs Redis Streams.](images/anim-sec-05-12.svg)

---

## Q68. ZooKeeper vs KRaft.

- Older Kafka used ZooKeeper to store metadata and elect controller brokers. It was a second system to operate and a scaling bottleneck.
- KRaft: Kafka's own Raft quorum stores metadata. Simpler operations, faster controller failover, supports much larger metadata. Production-ready in Kafka 3.3+, default in 4.0. ZooKeeper mode is removed.
- Interview point: in KRaft there are dedicated controller nodes (or combined broker-controller nodes in dev). The controller quorum is odd (3 or 5).

![Animated: Q68. ZooKeeper vs KRaft.](images/anim-sec-05-13.svg)

---

## Q69. Kafka in Kubernetes (Strimzi).

- Use the Strimzi operator to manage brokers, controllers, topics, and users as Kubernetes resources.
- Each broker is a StatefulSet pod with a PVC. Use fast local disks where possible. Do not put Kafka on slow network storage.
- Rack awareness and anti-affinity spread replicas across nodes/zones.
- Rolling restarts are safe with RF 3 and `min.insync.replicas=2`.
- For most teams, managed Kafka (MSK, Confluent Cloud, Redpanda Cloud) saves a lot of operations.

![Animated: Q69. Kafka in Kubernetes (Strimzi).](images/anim-sec-05-14.svg)

---

## Q70. Schema management.

- Events are a contract between producers and consumers.
- Use a schema registry (Confluent Schema Registry, Apicurio) with Avro, Protobuf, or JSON Schema.
- Compatibility modes: BACKWARD (new schema can read old data), FORWARD, FULL. Default is usually backward.
- Rules: add optional fields with defaults; never remove required fields or change types. Version topics carefully (`orders.v2`) for breaking changes.
- Consumers must tolerate unknown fields and duplicates.

![Animated: Q70. Schema management.](images/anim-sec-05-15.svg)

---

## Scenario questions

**S1. "Consumer lag grows every day at peak. What do you check?"**
1. Is lag growing or steady? Steady lag is fine if the delay is acceptable.
2. Check per-partition lag: one hot partition means a key skew problem.
3. Consumer count vs partition count: extra consumers are idle.
4. Processing time per record: slow DB calls, external APIs. Batch or optimize.
5. Rebalance storms: check logs, `max.poll.interval.ms`, static membership.
6. Producer rate spikes: capacity planning.

**S2. "A broker restarts and we lose messages. Why?"**
- Producer used `acks=1` or `acks=0`; leader died before replication.
- `min.insync.replicas=1` with `acks=all`; a write with only the leader in ISR can be lost.
- `unclean.leader.election.enable=true` let an out-of-sync replica become leader.
- Consumer committed offsets before processing → messages processed never, even though they were stored.

**S3. "Duplicate messages are being processed. How do you fix it?"**
- At-least-once delivery means duplicates are expected after crashes or rebalances.
- Make consumers idempotent: unique constraint on event ID, upsert, or a processed-events table with TTL.
- For Kafka-to-Kafka pipelines, enable idempotent producer and transactions.

![Animated: Scenario questions](images/anim-sec-05-16.svg)
