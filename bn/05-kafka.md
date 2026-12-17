# ৫. Apache Kafka

![Kafka partitions, keys, and consumer groups](../images/kafka-partitions.png)

## সহজ উদাহরণ: Kafka দিয়ে অর্ডারের ইভেন্ট

**ছোট উত্তর:** কী ঠিক করে দেয় ইভেন্ট কোন পার্টিশনে যাবে। রেপ্লিকা ডাটা নিরাপদ রাখে। কনজিউমার কাজ শেষ হলেই অফসেট কমিট করে।

**ধাপে ধাপে:**
1. অর্ডার সার্ভিস `key = orderId` দিয়ে `OrderCreated` পাঠায়।
2. Kafka `hash(key) % N` দিয়ে পার্টিশন বেছে নেয়।
3. পার্টিশন লিডার ইভেন্ট লেখে, রেপ্লিকা ব্রোকার কপি রাখে।
4. কনজিউমার গ্রুপ ব্যাচ পড়ে, প্রতিটি ইভেন্ট নিরাপদে (idempotent) প্রসেস করে।
5. কাজ সফল হলে অফসেট কমিট হয়। ক্র্যাশ করলে পুরোনো অফসেট থেকে আবার পড়ে।

![চলমান ফ্লো: প্রোডিউস, পার্টিশন, রেপ্লিকা, কনজিউম, কমিট](../images/anim-bn-05.svg)

**কী হচ্ছে:** একই অর্ডারের সব ইভেন্ট একই পার্টিশনে যাচ্ছে এবং কনজিউমার কাজ শেষ করে অফসেট সংরক্ষণ করছে।

**কেন হচ্ছে:** একই কী একই পার্টিশনে গেলে ক্রম ঠিক থাকে। আর কাজ শেষে কমিট করলে ক্র্যাশেও ডাটা হারায় না—তবে ডুপ্লিকেট আসতে পারে, তাই কনজিউমারকে idempotent রাখতে হয়।

**ইন্টারভিউ টিপ:** বলুন, "ক্রমের জন্য কী, নিরাপত্তার জন্য acks=all, আর সফল প্রসেসিংয়ের পর অফসেট কমিট।"

![অ্যানিমেশন: সহজ উদাহরণ: Kafka দিয়ে অর্ডারের ইভেন্ট](../images/anim-bn-sec-05-1.svg)

---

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

![অ্যানিমেশন: প্রশ্ন ৫৫. Kafka কী? মূল ধারণা কী কী?](../images/anim-bn-sec-05-2.svg)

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

![অ্যানিমেশন: প্রশ্ন ৫৬. Consumer group ও rebalancing কীভাবে কাজ করে?](../images/anim-bn-sec-05-3.svg)

---

## প্রশ্ন ৫৭. Ordering নিশ্চিত? কীভাবে পাবেন?

- Order শুধু এক partition-এ। Partition-এর মাঝে order নেই।
- Entity অনুযায়ী order দরকার হলে entity ID-কে key করুন। একটি user/order-এর সব event এক partition-এ যাবে, একজন consumer ক্রমে প্রসেস করবে।
- Global order দরকার হলে topic-এ এক partition। Throughput একজন consumer-এ সীমিত — সাধারণত খারাপ।
- বিকল্প: unordered প্রসেস করুন, বা sequence number দিয়ে application-এ out-of-order handle করুন।

![অ্যানিমেশন: প্রশ্ন ৫৭. Ordering নিশ্চিত? কীভাবে পাবেন?](../images/anim-bn-sec-05-4.svg)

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

![অ্যানিমেশন: প্রশ্ন ৫৮. Delivery semantics ব্যাখ্যা করুন।](../images/anim-bn-sec-05-5.svg)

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

![অ্যানিমেশন: প্রশ্ন ৫৯. acks, ISR ও min.insync.replicas কী?](../images/anim-bn-sec-05-6.svg)

---

## প্রশ্ন ৬০. Auto-commit বনাম manual commit।

- **Auto-commit** (`enable.auto.commit=true`, default প্রতি ৫s): background-এ offset commit হয়। Commit-এর পরে crash হলে message হারায়; process-এর পরে commit-এর আগে crash হলে duplicate।
- **Manual commit:** `enable.auto.commit=false`; সফল processing-এর পরে `commitSync()`।
- Offset মানে "পরের কোন offset পড়ব"। `offset`-এর record process করার পরে `offset+1` commit করুন।
- Batch-এ পুরো batch সফল হলে commit করুন।
- `commitAsync`-এ fail handle করতে হয়; `commitSync` নিরাপদ।
- Spring Kafka: `AckMode.MANUAL` / `MANUAL_IMMEDIATE` বা `RECORD`/`BATCH`, সাথে `enable.auto.commit=false`।

![অ্যানিমেশন: প্রশ্ন ৬০. Auto-commit বনাম manual commit।](../images/anim-bn-sec-05-7.svg)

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

![অ্যানিমেশন: প্রশ্ন ৬১. Log compaction ও retention।](../images/anim-bn-sec-05-8.svg)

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

![অ্যানিমেশন: প্রশ্ন ৬২. Producer tuning।](../images/anim-bn-sec-05-9.svg)

---

## প্রশ্ন ৬৩. Consumer tuning ও backpressure।

- `max.poll.records`: এক `poll()`-এ কত record। Processing ধীর হলে কম রাখুন, যাতে `max.poll.interval.ms` না ছাড়ায়।
- `fetch.min.bytes`, `fetch.max.wait.ms`: latency বনাম throughput।
- `max.partition.fetch.bytes`।
- `session.timeout.ms`, `heartbeat.interval.ms`।
- `max.poll.interval.ms` default ৫ মিনিট। দীর্ঘ কাজ হলে `pause`/`resume` করুন বা value বাড়ান।
- Backpressure: কম poll করুন বা partition pause করুন। Kafka-তে lag বাড়বে, memory-তে সব লোড করবেন না।
- `auto.offset.reset=earliest` নতুন group পুরোনো সব পড়বে; `latest` শুধু নতুন। Committed offset থাকলে এটা কাজ করে না।

![অ্যানিমেশন: প্রশ্ন ৬৩. Consumer tuning ও backpressure।](../images/anim-bn-sec-05-10.svg)

---

## প্রশ্ন ৬৪. Poison message (barবার fail হওয়া record) কীভাবে handle করবেন?

1. কয়েকবার backoff সহ retry করুন (in-memory বা retry topic)।
2. তবু fail হলে original payload, error ও metadata সহ dead-letter topic-এ পাঠান।
3. Original offset commit করে এগিয়ে যান।
4. DLQ message-এ alert দিন, দেখার ও replay করার tool বানান।
5. Partition অনির্দিষ্টকাল আটকে রাখবেন না, আর চুপচাপ ফেলবেনও না।
- Retry topic pattern: `orders` → `orders.retry.5m` → `orders.retry.30m` → `orders.dlq`। Timestamp দিয়ে দেরিতে consume।

![অ্যানিমেশন: প্রশ্ন ৬৪. Poison message (barবার fail হওয়া record) কীভাবে handle করবেন?](../images/anim-bn-sec-05-11.svg)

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

![অ্যানিমেশন: প্রশ্ন ৬৫. Kafka monitoring ও sizing।](../images/anim-bn-sec-05-12.svg)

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

![অ্যানিমেশন: প্রশ্ন ৬৬. Kafka, RabbitMQ ও Redis Streams-এর তুলনা।](../images/anim-bn-sec-05-13.svg)

---

## প্রশ্ন ৬৭. ZooKeeper বনাম KRaft।

- আগে Kafka metadata ও controller election-এ ZooKeeper ব্যবহার করত — আলাদা system, পরিচালনা খরচ ও scaling bottleneck।
- **KRaft:** Kafka-র নিজের Raft quorum metadata রাখে। পরিচালনা সহজ, controller failover দ্রুত, অনেক বড় metadata। Kafka 3.3+ production-ready, 4.0-তে default; ZooKeeper mode বাদ।
- KRaft-এ dedicated controller node (odd: ৩ বা ৫) অথবা dev-এ combined।

![অ্যানিমেশন: প্রশ্ন ৬৭. ZooKeeper বনাম KRaft।](../images/anim-bn-sec-05-14.svg)

---

## প্রশ্ন ৬৮. Kubernetes-এ Kafka (Strimzi)।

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

![অ্যানিমেশন: প্রশ্ন ৬৮. Kubernetes-এ Kafka (Strimzi)।](../images/anim-bn-sec-05-15.svg)

---

## প্রশ্ন ৬৯. Schema management কী?

**ছোট উত্তর:** Event হলো producer আর consumer-এর contract। Schema registry (Confluent, Apicurio) আর Avro/Protobuf/JSON Schema দিয়ে schema version আর compatibility manage করুন।

**বিস্তারিত:**
- Compatibility mode: BACKWARD (নতুন schema পুরোনো data পড়তে পারে), FORWARD, FULL। Default সাধারণত BACKWARD।
- নিয়ম: default সহ optional field যোগ করুন। Required field মুছবেন না, type বদলাবেন না।
- Breaking change হলে নতুন topic (`orders.v2`) বানান।
- Consumer-কে unknown field আর duplicate সহ্য করতে হবে।
- Schema registry-তে HA আর cache রাখুন। Consumer যেন schema না পেলে বন্ধ না হয়ে যায়।
- CI-তে compatibility check চালান, যাতে breaking schema merge না হয়।
- Schema-ও একটা contract: এর owner, review আর version history রাখুন।

![অ্যানিমেশন: প্রশ্ন ৬৯. Schema management কী?](../images/anim-bn-sec-05-16.svg)

---

## অতিরিক্ত প্রশ্ন ১: Topic-র partition count আর replication factor কীভাবে বাছবেন?

**ছোট উত্তর:** Partition count ঠিক করে parallelism আর ordering-এর unit। বেশি partition overhead বাড়ায়। Replication factor (RF) ঠিক করে কত broker-এ copy থাকবে; production-এ সাধারণত ৩। Durability-র জন্য `acks=all` আর `min.insync.replicas=2` ব্যবহার করুন।

**উদাহরণ:**
```bash
kafka-topics.sh --create --topic orders \
  --partitions 12 --replication-factor 3 \
  --config min.insync.replicas=2
```

**বিস্তারিত:**
- Partition বাড়ানো যায়, কিন্তু কমানো যায় না। Keyed message-এর ordering partition count বদলালে বদলে যেতে পারে।
- Throughput হিসাব করুন: এক partition-এর praktijk throughput × partition সংখ্যা ≥ দরকারি throughput।
- Disk হিসাব: data size × RF, আর future growth যোগ করুন।
- `min.insync.replicas` RF-এর বেশি হলে producer fail করবে।
- অনেক partition মানে বেশি metadata, rebalance সময় আর open file। Broker-প্রতি যুক্তিসঙ্গত সীমা রাখুন।
- Ordering দরকার হলে entity id দিয়ে key করুন। Hot partition এড়াতে key distribution দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Topic-র partition count আর replication factor কীভাবে বাছবেন?](../images/anim-bn-sec-05-17.svg)

---

## অতিরিক্ত প্রশ্ন ২: Kafka Connect কী, কী কাজে লাগে?

**ছোট উত্তর:** Kafka Connect হলো connector framework। Source connector DB, file বা HTTP থেকে Kafka-তে data পাঠায়। Sink connector Kafka থেকে DB, S3 বা Elasticsearch-এ data দেয়। কম код লিখে config দিয়ে pipeline চালিয়ে নেওয়া যায়।

**উদাহরণ:**
```json
{
  "name": "orders-sink",
  "config": {
    "connector.class": "io.confluent.connect.jdbc.JdbcSinkConnector",
    "topics": "orders",
    "connection.url": "jdbc:postgresql://db:5432/app"
  }
}
```

**বিস্তারিত:**
- Production-এ distributed mode worker cluster ব্যবহার করুন। REST API দিয়ে connector manage করুন।
- Source connector DB polling বা CDC (Debezium) করতে পারে। Sink-এ batching, retry আর idempotency দরকার।
- Single Message Transform (SMT) হালকা রূপান্তরের জন্য। জটিল streaming-এ Kafka Streams বা Flink ব্যবহার করুন।
- Error handling আর dead letter queue সেট করুন। Connector failure-এ alert দিন।
- Connector exactly-once নয়। Sink idempotent করে করুন।
- Connector plugin-এর version manage করুন আর worker আলাদা রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Kafka Connect কী, কী কাজে লাগে?](../images/anim-bn-sec-05-18.svg)

---

## অতিরিক্ত প্রশ্ন ৩: শেখার জন্য local Kafka কীভাবে চালাবেন?

**ছোট উত্তর:** Docker Compose দিয়ে single-node Kafka চালান (এখন KRaft mode, ZooKeeper ছাড়া)। সাথে Kafka UI দিতে পারেন। CLI দিয়ে topic, producer আর consumer পরীক্ষা করুন।

**উদাহরণ:**
```yaml
services:
  kafka:
    image: apache/kafka:latest
    ports: ["9092:9092"]
```

**বিস্তারিত:**
- KRaft mode আধুনিক; আলাদা ZooKeeper লাগে না।
- Local-এ `replication.factor=1` আর `min.insync.replicas=1` চলে, কিন্তু production-এর মতো নয়।
- Listener আর advertised listener ঠিক না হলে client connect করতে পারে না।
- Schema Registry আর Connect আলাদা container-এ চালাতে পারেন।
- `kafka-topics`, `kafka-console-producer`, `kafka-console-consumer` দিয়ে হাতে-কলমে শিখুন।
- Local cluster ভেঙে ফেলা সহজ। Resource memory দেখে container limit দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: শেখার জন্য local Kafka কীভাবে চালাবেন?](../images/anim-bn-sec-05-19.svg)

---

## অতিরিক্ত প্রশ্ন ৪: Kafka Streams কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Kafka Streams হলো Java/Scala library, আলাদা service নয়। এটি আপনার app-এর ভেতরে event stream প্রসেস করে: map, filter, join, window, aggregation, state store আর exactly-once।

**বিস্তারিত:**
- Stream processor সাধারণ app হিসেবে deploy হয়। Kafka partition অনুযায়ী task ভাগ হয়।
- High-level DSL আর low-level Processor API আছে। Windowed aggregation আর late data (grace period) সমর্থন করে।
- State RocksDB-তে থাকে, আর changelog topic দিয়ে backup হয়। Standby replica failover দেয়।
- Key ঠিক না থাকলে Streams নিজে internal repartition topic বানায়।
- Exactly-once Kafka transaction দিয়ে হয়, কিন্তু downstream sink-ও idempotent হতে হবে।
- বড় কাজে Flink বেশি শক্তিশালী; simple SQL-এ ksqlDB; সাধারণ কাজে consumer + DB/cache যথেষ্ট হতে পারে।
- Processing lag আর task health monitor করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: Kafka Streams কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-05-20.svg)

---

## অতিরিক্ত প্রশ্ন ৫: `__consumer_offsets` topic কী?

**ছোট উত্তর:** প্রতিটি consumer group কোন partition-এ কতদূর পড়েছে, সেই committed offset Kafka `__consumer_offsets` নামের internal topic-এ রাখে। Restart-এর পর coordinator সেই offset দেখিয়ে পড়া শুরু করায়।

**বিস্তারিত:**
- Topic-টি compacted। Key হলো `(group, topic, partition)`, value offset।
- Group coordinator broker offset commit নেয় আর পড়ে।
- Committed offset না থাকলে `auto.offset.reset` (earliest বা latest) কাজ করে।
- `kafka-consumer-groups.sh --describe` committed offset, current offset আর lag দেখায়।
- এই topic মুছবেন না। Offset হারালে consumer আবার শুরু করতে পারে বা duplicate process করতে পারে।
- `offsets.retention.minutes` অনুযায়ী অনেক দিন inactive group-এর offset মুছে যেতে পারে।
- Debugging-এ সরাসরি এ topic পড়ার দরকার নেই; CLI বা admin API ব্যবহার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: __consumer_offsets topic কী?](../images/anim-bn-sec-05-21.svg)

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

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-05-22.svg)
