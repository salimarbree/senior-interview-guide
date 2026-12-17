# 5. Apache Kafka

![Kafka partitions, keys, and consumer groups](images/kafka-partitions.png)

**Animation** (it loops by itself): keys map to partitions. Messages land in order, then the consumer group reads and advances offsets.

![Animated: Kafka producer, partitions, and consumer group](images/anim-kafka-flow.svg)

---

## Easy example: An order event goes through Kafka

**Short answer:** The key picks the partition. Replicas keep the data safe. The consumer commits its offset only after the work succeeds.

**Step-by-step flow:**
1. The order service produces `OrderCreated` with `key = orderId`.
2. Kafka picks a partition with `hash(key) % N`. The same order always lands in the same partition.
3. The partition leader appends the event. Replica brokers copy it.
4. A consumer group reads a batch from the partition.
5. The consumer processes each event idempotently, then commits the offset.
6. On a crash, it restarts from the last committed offset and may read the event again.

```python
producer.produce(
    topic="orders",
    key=str(order_id),
    value=json.dumps({"order_id": order_id, "status": "created"}),
)
producer.flush()  # acks=all waits for replicas in the quick example
```

![Animated flow: produce key, partition, replicas, consume, commit, replay](images/anim-easy-05.svg)

**Why it works:**
- Same key means same partition, so events for one order stay in order.
- `acks=all` plus replicas protects the event if the leader broker fails.
- Commit after processing gives at-least-once delivery. Idempotent consumers handle repeats.
- In an interview: "Key for order, acks=all for safety, and commit only after success."

![Animated: Easy example: An order event goes through Kafka](images/anim-sec-05-19.svg)

---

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

## Extra question 1: How do you choose partition count and replication factor for a topic?

**Short answer:** Partition count sets the maximum consumer parallelism and write spread. Replication factor sets how many brokers keep a copy. Start with 3 replicas for important topics, and size partitions from throughput and consumer count.

**Easy example:** If your cluster handles about 10 MB/s per partition and you need 100 MB/s writes, plan at least 10 partitions. With 6 consumers in a group, you need 6 or more partitions so every consumer gets work.

**Deep dive:**
- You can add partitions later, but the key-to-partition mapping changes for old keys. Ordering per key can break. Plan first.
- More partitions means more open files, memory, and longer leader elections. Do not use hundreds without a reason.
- Replication factor 3 with `acks=all` and `min.insync.replicas=2` survives one broker loss.
- One partition gives strict order. More partitions give more parallel readers and writers.
- Check leader balance. A hot key can overload one partition while others are idle.
- Replication factor cannot be larger than the number of brokers.

![Animated: Extra question 1: How do you choose partition count and replication factor for a topic?](images/anim-sec-05-17.svg)

---

## Extra question 2: What is Kafka Connect, and what is it used for?

**Short answer:** Kafka Connect is a framework for moving data between Kafka and other systems, like databases, S3, or Elasticsearch, without writing producer and consumer code. Connectors run in workers and keep their offsets in Kafka.

**Easy example:** A Postgres source connector reads changes from a table and writes every insert and update to a Kafka topic. An S3 sink connector copies topics from Kafka to S3 as files.

**Deep dive:**
- Source connectors pull data into Kafka. Sink connectors push data out of Kafka.
- You submit connectors as JSON config to the Connect REST API. Each connector can run several tasks.
- Connect stores config, offsets, and status in internal topics: `connect-configs`, `connect-offsets`, `connect-status`.
- Single message transforms (SMTs) make small field changes. Complex logic belongs in stream processing.
- Monitor connector and task status. A failed task stops the flow for its partitions.
- Schema Registry works well with Connect to keep event schemas compatible.

![Animated: Extra question 2: What is Kafka Connect, and what is it used for?](images/anim-sec-05-18.svg)

---

## Extra question 3: How do you run a local Kafka for learning?

**Short answer:** Run one broker with Docker Compose in KRaft mode. One broker is enough to learn topics, partitions, and consumer groups. Add more brokers later to test replication.

**Easy example:**
```yaml
services:
  kafka:
    image: apache/kafka:3.7.0
    ports: ["9092:9092"]
    environment:
      KAFKA_NODE_ID: 1
      KAFKA_PROCESS_ROLES: broker,controller
      KAFKA_LISTENERS: PLAINTEXT://:9092,CONTROLLER://:9093
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_CONTROLLER_QUORUM_VOTERS: 1@localhost:9093
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
```

**Deep dive:**
- On one broker, replication factor must be 1. You cannot test failover with one broker.
- Use the CLI tools in the container: `kafka-topics.sh`, `kafka-console-producer.sh`, `kafka-console-consumer.sh`.
- The `ADVERTISED_LISTENERS` host must be reachable from your app. `localhost` works for apps on the same machine.
- KRaft removes the need for ZooKeeper. A single node runs both broker and controller roles.
- Redpanda is a Kafka-compatible option that is easy to run locally.
- Do not expose a local cluster to the internet. Use it for learning and tests only.

![Animated: Extra question 3: How do you run a local Kafka for learning?](images/anim-sec-05-22.svg)

---

## Extra question 4: What is Kafka Streams, and when do you use it?

**Short answer:** Kafka Streams is a Java library for processing Kafka data: filter, map, join, aggregate, and window. It runs inside your app, scales with partitions, and keeps state in local stores backed by Kafka topics.

**Easy example:** Read `orders`, keep paid orders, group by customer, sum amounts in a 5-minute window, and write the result to a `totals` topic. It is a library call in a normal Java app, not a separate cluster.

**Deep dive:**
- Compare with Flink or Spark: Streams is a library, so there is no separate processing cluster to run.
- State stores use RocksDB on disk. Changelog topics let a new instance rebuild state after a crash.
- `KTable` is a changelog-backed table view. Joins need matching partition keys.
- With transactions, Streams can read, process, and write with exactly-once semantics.
- Monitor consumer lag, standby tasks, and state store size.
- It fits teams that already use Kafka and Java or Kotlin.

![Animated: Extra question 4: What is Kafka Streams, and when do you use it?](images/anim-sec-05-20.svg)

---

## Extra question 5: What is the __consumer_offsets topic?

**Short answer:** `__consumer_offsets` is an internal, compacted Kafka topic where consumer groups store committed offsets. Each record maps a group, topic, and partition to an offset. Do not edit it by hand.

**Easy example:**
```bash
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \
  --describe --group orders-workers
# shows CURRENT-OFFSET, LOG-END-OFFSET, and LAG per partition
```

**Deep dive:**
- Offsets are stored per group, per topic partition. Two groups have separate offsets.
- Lag = log end offset − committed offset.
- The topic is compacted, so it keeps only the latest offset per group/partition.
- It has 50 partitions by default. Do not rely on its internal format.
- To reset offsets, stop the group and use `--reset-offsets` with `--dry-run` first.
- `__transaction_state` is another internal topic, used for Kafka transactions.

![Animated: Extra question 5: What is the __consumer_offsets topic?](images/anim-sec-05-21.svg)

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
