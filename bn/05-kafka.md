# ৫. Apache Kafka

![Kafka partitions, keys, and consumer groups](../images/kafka-partitions.png)

## প্রশ্ন ৫৫. Kafka কী? মূল ধারণা কী কী?

**ছোট উত্তর:** Kafka হলো distributed, durable, append-only event log। Producer topic-এ event লেখে, consumer নিজের গতিতে পড়ে। Message নির্দিষ্ট সময় disk-এ থাকে, তাই replay করা যায়।

**ধারণা:**
- **Topic:** event-এর নামকরা stream, partition-এ ভাগ করা।
- **Partition:** ক্রমানুসারে সাজানো append-only log। Parallelism ও ordering-এর unit।
- **Offset:** partition-এ message-এর অবস্থান। Consumer offset commit করে।
- **Broker:** partition store করা server। Cluster-এ কয়েকটি broker থাকে।
- **Replication factor:** partition-এর copy সংখ্যা। একটি leader, বাকিরা follower।
- **Record key:** partition ঠিক করে (`hash(key) % partitions`)। Key না থাকলে round-robin/sticky।
- **Consumer group:** topic-এর কাজ ভাগ করে নেওয়া consumer-দের দল।

**বিস্তারিত:**
- Message: key, value, timestamp, header। Order শুধু এক partition-এর ভেতরে।
- Partition broker-গুলোতে ছড়ানো; প্রতিটির একটি leader read/write করে।
- Partition বাড়িয়ে ও group-এ consumer বাড়িয়ে read scale করুন। Retention বাড়াতে disk।
- Kafka message একবার পড়লেই মুছে ফেলে না। `retention.ms`, `retention.bytes` অনুযায়ী মুছবে।

---

## প্রশ্ন ৫৬. Consumer group ও rebalancing কীভাবে কাজ করে?

**ছোট উত্তর:** Group-এর প্রতিটি partition ঠিক একজন consumer পড়ে। আলাদা group প্রতিটি message-এর নিজের copy পায়।

**বিস্তারিত:**
- ৬ partition, group-এ ২ consumer → প্রত্যেকে ৩টি। ৮ consumer → ২টি idle।
- Consumer মরে গেলে বা নতুন এলে rebalance হয়। এই সময় consumer থেমে যায়।
- Assignment strategy: `range` বা `roundrobin`। Protocol: `eager` (সব থামিয়ে সব revoke) বা `cooperative-sticky` (শুধু বদলানো partition revoke, কম pause)।
- Rebalance কারণ: consumer join/leave, heartbeat timeout (`session.timeout.ms`), poll বেশি দেরি (`max.poll.interval.ms`), partition সংখ্যা বদল।
- Poll-এর মাঝে কাজ ছোট রাখুন, বা `max.poll.interval.ms` বাড়ান, বা pause/resume করুন। `max.poll.records` কম রাখুন।
- Kubernetes-এ static membership (`group.instance.id`) restart-এ rebalance এড়ায়।

---

## প্রশ্ন ৫৭. Ordering নিশ্চিত? কীভাবে পাবেন?

- Order শুধু এক partition-এ। Partition-এর মাঝে order নেই।
- Entity অনুযায়ী order দরকার হলে entity ID-কে key করুন। একটি user/order-এর সব event এক partition-এ যাবে, একজন consumer ক্রমে প্রসেস করবে।
- Global order দরকার হলে topic-এ এক partition। Throughput একজন consumer-এ সীমিত — সাধারণত খারাপ।
- বিকল্প: unordered প্রসেস করুন, বা sequence number দিয়ে application-এ out-of-order handle করুন।

---

## প্রশ্ন ৫৮. Delivery semantics ব্যাখ্যা করুন।

| Semantics | কীভাবে | ঝুঁকি |
|-----------|--------|-------|
| At-most-once | Process করার আগে offset commit | Crash-এ message হারায় |
| At-least-once | Process করে তারপর commit | Crash বা retry-তে duplicate |
| Exactly-once | Idempotent producer + transaction, বা idempotent consumer | জটিল; শুধু Kafka-র সীমার ভেতরে |

**বিস্তারিত:**
- Producer network error-এ retry করে। Idempotence ছাড়া retry duplicate লিখতে পারে। `enable.idempotence=true` হলে broker producer ID ও sequence দিয়ে duplicate বাদ দেয়, orderও রাখে।
- **Kafka transaction:** `transactional.id`, `initTransactions`, `beginTransaction`, `commitTransaction` দিয়ে একাধিক partition-এ atomic write। `sendOffsetsToTransaction` দিয়ে একই transaction-এ consumer offset commit। এতে Kafka-র ভেতরে read-process-write exactly-once হয়।
- বাইরের side effect-ও idempotent হতে হবে (idempotency key বা dedupe table)।
- **ব্যবহারিক উত্তর:** at-least-once + idempotent consumer-ই সাধারণ production design। Message ID বা business key দিয়ে dedupe করুন।

---

## প্রশ্ন ৫৯. acks, ISR ও min.insync.replicas কী?

- `acks=0`: producer অপেক্ষা করে না। দ্রুত, data হারাতে পারে।
- `acks=1`: leader লিখলেই হয়েছে। Leader মরে গেলে data হারাতে পারে।
- `acks=all` (`-1`): সব in-sync replica-র জন্য অপেক্ষা করে। সবচেয়ে নিরাপদ।
- **ISR (in-sync replicas):** leader-এর সাথে তাল মিলিয়ে থাকা replica।
- **`min.insync.replicas`:** `acks=all`-এ write নিতে ন্যূনতম কতজন ISR লাগবে।

**উদাহরণ:** replication factor 3, `min.insync.replicas=2`, `acks=all`। একটি broker down থাকলেও write হয়। দুটি down হলে producer `NotEnoughReplicasException` পায়। এতে silent data loss থামে।

- গুরুত্বপূর্ণ data: RF 3, `min.insync.replicas=2`, `acks=all`।
- `unclean.leader.election.enable=false` (default) — out-of-sync replica leader হতে পারে না।
- `replica.lag.time.max.ms` ঠিক করে কে কখন ISR থেকে বাদ পড়ে।

---

## প্রশ্ন ৬০. Auto-commit বনাম manual commit।

- **Auto-commit** (`enable.auto.commit=true`, default প্রতি ৫s): background-এ offset commit হয়। Commit-এর পরে crash হলে message হারায়; process-এর পরে commit-এর আগে crash হলে duplicate।
- **Manual commit:** `enable.auto.commit=false`; সফল processing-এর পরে `commitSync()`।
- Offset মানে "পরের কোন offset পড়ব"। `offset`-এর record process করার পরে `offset+1` commit করুন।
- Batch-এ পুরো batch সফল হলে commit করুন।
- `commitAsync`-এ fail handle করতে হয়; `commitSync` নিরাপদ।
- Spring Kafka: `AckMode.MANUAL` / `MANUAL_IMMEDIATE` বা `RECORD`/`BATCH`, সাথে `enable.auto.commit=false`।

---

## প্রশ্ন ৬১. Log compaction ও retention।

- **Retention:** `retention.ms` (default ৭ দিন) ও `retention.bytes` পুরোনো segment মুছে দেয়। Segment `segment.bytes`/`segment.ms`-এ নতুন segment হয়।
- **Compaction:** `cleanup.policy=compact` প্রতিটি key-এর শুধু সর্বশেষ record রাখে। ব্যবহার:
  - Changelog topic (Kafka Streams state store)
  - Config বা state snapshot
  - In-memory cache পুনর্গঠন (শুরু থেকে compacted topic পড়া)
- Compaction background-এ হয়, সাথে সাথে নয়।
- Tombstone: value `null` মানে key মুছে ফেলা (`delete.retention.ms` পরে)।
- `cleanup.policy=compact,delete` দুটোই একসাথে।
- `min.cleanable.dirty.ratio` compaction কত ঘন ঘন হবে তা ঠিক করে।

---

## প্রশ্ন ৬২. Producer tuning।

- **Batching:** `batch.size`, `linger.ms`। Linger বাড়লে batch বড় হয়, throughput বাড়ে, latency বাড়ে। সাধারণত ৫–২০ ms।
- **Compression:** `lz4` (দ্রুত), `zstd` (ভালো ratio), `snappy`, `gzip`।
- **acks:** গুরুত্বপূর্ণ data-তে `all`।
- **Idempotence:** `enable.idempotence=true` (নতুন client-এ acks=all হলে default)।
- **Buffer:** `buffer.memory`; `max.block.ms` ঠিক করে buffer ভরে গেলে `send()` কতক্ষণ আটকে থাকবে।
- **Retry:** `retries`, `delivery.timeout.ms` মোট সময় সীমিত করে।
- `partitioner.class`: default sticky partitioner।
- Throughput দরকার না হলে `flush()` ডাকবেন না।

---

## প্রশ্ন ৬৩. Consumer tuning ও backpressure।

- `max.poll.records`: এক `poll()`-এ কত record। Processing ধীর হলে কম রাখুন, যাতে `max.poll.interval.ms` না ছাড়ায়।
- `fetch.min.bytes`, `fetch.max.wait.ms`: latency বনাম throughput।
- `max.partition.fetch.bytes`।
- `session.timeout.ms`, `heartbeat.interval.ms`।
- `max.poll.interval.ms` default ৫ মিনিট। দীর্ঘ কাজ হলে `pause`/`resume` করুন বা value বাড়ান।
- Backpressure: কম poll করুন বা partition pause করুন। Kafka-তে lag বাড়বে, memory-তে সব লোড করবেন না।
- `auto.offset.reset=earliest` নতুন group পুরোনো সব পড়বে; `latest` শুধু নতুন। Committed offset থাকলে এটা কাজ করে না।

---

## প্রশ্ন ৬৪. Poison message (barবার fail হওয়া record) কীভাবে handle করবেন?

1. কয়েকবার backoff সহ retry করুন (in-memory বা retry topic)।
2. তবু fail হলে original payload, error ও metadata সহ dead-letter topic-এ পাঠান।
3. Original offset commit করে এগিয়ে যান।
4. DLQ message-এ alert দিন, দেখার ও replay করার tool বানান।
5. Partition অনির্দিষ্টকাল আটকে রাখবেন না, আর চুপচাপ ফেলবেনও না।
- Retry topic pattern: `orders` → `orders.retry.5m` → `orders.retry.30m` → `orders.dlq`। Timestamp দিয়ে দেরিতে consume।

---

## প্রশ্ন ৬৫. Kafka monitoring ও sizing।

**Monitor:**
- **Consumer lag:** `kafka-consumer-groups.sh --describe --group X`; `records-lag-max`। Lag বাড়ছে কি না দেখুন, শুধু নির্দিষ্ট সংখ্যা নয়।
- Under-replicated partition, offline partition, ISR shrink।
- Broker-প্রতি disk usage, request latency (produce/fetch), network, JVM GC।
- Producer error ও retry।
- Tool: Kafka exporter + Prometheus/Grafana, Burrow, CloudWatch MSK।

**Sizing:**
- Throughput ≈ partition × প্রতি partition-এর throughput (এক partition এক broker-এ serial; hardware অনুযায়ী ১০–৫০ MB/s ধরে নিন)।
- বেশি partition = বেশি parallelism, কিন্তু বেশি overhead (file, metadata, rebalance)। Broker-প্রতি শত থেকে কয়েক হাজার সাধারণ।
- Producer/consumer thread ≈ partition সংখ্যা (core সীমার মধ্যে)।

```bash
kafka-topics.sh --create --topic orders --partitions 12 --replication-factor 3
kafka-topics.sh --describe --topic orders
kafka-consumer-groups.sh --bootstrap-server b:9092 --describe --group orders-worker
kafka-console-producer.sh --topic orders --bootstrap-server b:9092
kafka-console-consumer.sh --topic orders --group debug --from-beginning
```

---

## প্রশ্ন ৬৬. Kafka, RabbitMQ ও Redis Streams-এর তুলনা।

| | Kafka | RabbitMQ | Redis Streams |
|---|-------|----------|---------------|
| Model | Durable distributed log | Smart broker queue | হালকা log |
| পড়ার পরে | থেকে যায় (retention) | ACK-এর পরে মুছে যায় | থাকে (trim) |
| Throughput | খুব বেশি | বেশি, Kafka-র চেয়ে কম | মাঝারি |
| Routing | Topic + key + consumer group | Exchange, binding, priority | Consumer group |
| Replay | হ্যাঁ | না (DLQ ছাড়া) | হ্যাঁ |
| ভালো | Event streaming, log, pipeline | Task queue, জটিল routing, RPC | Redis থাকলে ছোট event stream |

কafka সবক্ষেত্রে queue-র বিকল্প নয়; এটা log। Job processing-এ RabbitMQ ভালো, event history ও অনেক consumer-এ fan-out-এ Kafka ভালো।

---

## প্রশ্ন ৬৭. ZooKeeper বনাম KRaft।

- আগে Kafka metadata ও controller election-এ ZooKeeper ব্যবহার করত — আলাদা system, পরিচালনা খরচ ও scaling bottleneck।
- **KRaft:** Kafka-র নিজের Raft quorum metadata রাখে। পরিচালনা সহজ, controller failover দ্রুত, অনেক বড় metadata। Kafka 3.3+ production-ready, 4.0-তে default; ZooKeeper mode বাদ।
- KRaft-এ dedicated controller node (odd: ৩ বা ৫) অথবা dev-এ combined।

---

## প্রশ্ন ৬৮. Kubernetes-এ Kafka (Strimzi) ও Schema management।

**Strimzi:**
- Operator broker, controller, topic, user-কে Kubernetes resource হিসেবে manage করে।
- Broker StatefulSet Pod ও PVC; সম্ভব হলে দ্রুত local disk (ধীর network storage নয়)।
- Rack awareness ও anti-affinity দিয়ে replica আলাদা node/zone-এ।
- RF 3 ও `min.insync.replicas=2` থাকলে rolling restart নিরাপদ।
- বেশিরভাগ টিমে managed Kafka (MSK, Confluent Cloud, Redpanda Cloud) পরিচালনা সহজ।

**Schema:**
- Event হলো producer ও consumer-এর contract।
- Schema registry (Confluent, Apicurio) + Avro/Protobuf/JSON Schema।
- Compatibility: BACKWARD, FORWARD, FULL; সাধারণত BACKWARD।
- নিয়ম: default সহ optional field যোগ করুন; required field মুছবেন না, type বদলাবেন না। Breaking change-এ নতুন topic (`orders.v2`)।
- Consumer-কে unknown field ও duplicate সহ্য করতে হবে।

---

## Scenario প্রশ্ন

**"Peak time-এ consumer lag প্রতিদিন বাড়ছে। কী দেখবেন?"**
1. Lag স্থির নাকি বাড়ছে? স্থির lag ঠিক থাকলে delay গ্রহণযোগ্য কি না দেখুন।
2. Per-partition lag: এক partition-এ চাপ মানে hot key skew।
3. Consumer সংখ্যা বনাম partition সংখ্যা: বেশি consumer idle থাকে।
4. প্রতি record-এর processing সময়: ধীর DB/API। Batch বা optimize করুন।
5. Rebalance storm: `max.poll.interval.ms`, static membership।
6. Producer rate spike: capacity plan।

**"Broker restart করলে message হারায়। কেন?"**
- Producer `acks=1` বা `acks=0`; replication-এর আগেই leader মরে গেছে।
- `min.insync.replicas=1` + `acks=all`; শুধু leader ISR-এ থাকা অবস্থার write হারায়।
- `unclean.leader.election.enable=true` — out-of-sync replica leader হয়েছে।
- Consumer process-এর আগেই offset commit করেছে → message হারায়।

**"Duplicate message process হচ্ছে। কীভাবে ঠিক করবেন?"**
- At-least-once delivery-তে crash বা rebalance-এর পরে duplicate স্বাভাবিক।
- Consumer idempotent করুন: event ID-তে unique constraint, upsert, বা TTL সহ processed-events table।
- Kafka-to-Kafka pipeline-এ idempotent producer ও transaction।
