# সিনিয়র ডেভেলপার ইন্টারভিউ গাইড (বাংলা)

DevOps, Docker, Kubernetes, Redis, Kafka এবং অন্যান্য topic-এর প্রশ্ন ও উত্তর।

প্রতিটি প্রশ্নে আছে:
1. **ছোট উত্তর** — ইন্টারভিউতে প্রথমে এটাই বলবেন।
2. **বিস্তারিত (Deep dive)** — আপনার বোঝাপড়া দেখানোর জন্য।
3. **উদাহরণ ও কমান্ড** — ব্যবহারিক জ্ঞান দেখানোর জন্য।
4. **Scenario প্রশ্ন** — বাস্তব সমস্যা কীভাবে সমাধান করবেন।

## ফাইল তালিকা

| ফাইল | বিষয় |
|------|------|
| [01-devops-cicd.md](01-devops-cicd.md) | DevOps, CI/CD, deployment strategy, SLO, secret, IaC, postmortem |
| [02-docker.md](02-docker.md) | Image, layer, multi-stage build, network, volume, security |
| [03-kubernetes.md](03-kubernetes.md) | Architecture, Pod, Service, probe, scaling, storage, RBAC, debug |
| [04-redis.md](04-redis.md) | Data type, caching, persistence, Sentinel/Cluster, lock |
| [05-kafka.md](05-kafka.md) | Partition, consumer group, delivery, durability, monitoring |
| [06-extras.md](06-extras.md) | Linux, networking, observability, reliability, CAP, behavioral |

ইংরেজি ভার্সন: [../README.md](../README.md)
ডায়াগ্রাম: [../images/](../images/)

## কীভাবে পড়বেন

1. প্রশ্ন পড়ুন। উত্তর ৩০–৬০ সেকেন্ড জোরে বলুন।
2. ছোট উত্তরের সাথে মিলিয়ে দেখুন।
3. Deep dive অংশ পড়ুন।
4. শেষের scenario প্রশ্নটি নিজে উত্তর দেওয়ার চেষ্টা করুন।

## সিনিয়র লেভেলে ইন্টারভিউয়ার কী দেখে

1. **সঠিক মূল ধারণা** — tool ভেতরে কীভাবে কাজ করে।
2. **Trade-off** — কী ভাঙতে পারে, খরচ কত।
3. **প্রোডাকশন অভিজ্ঞতা** — সত্যিকারের সমস্যা debug করার গল্প।
4. **যোগাযোগ** — গুছিয়ে উত্তর দেওয়া, দরকারে বিস্তারিত বলা।

Scenario প্রশ্নের উত্তর টেমপ্লেট:

> সমস্যা পরিষ্কার করুন → সম্ভাব্য কারণ লিখুন → প্রথম কোন চেক করবেন → কী দেখবেন → সমাধান → ভবিষ্যতে যাতে না হয় তার ব্যবস্থা।

## এক পাতার চিটশিট

| বিষয় | অবশ্যই জানতে হবে |
|------|------------------|
| CI/CD | দ্রুত feedback, automated test, blue-green/canary/rolling, সহজ rollback |
| Docker | Image = layer, container = চলমান image, namespace + cgroup, multi-stage build |
| Kubernetes | Declarative control loop, Deployment→ReplicaSet→Pod, Service DNS, probe, request/limit |
| Redis | In-memory, single-threaded core, cache-aside, TTL + eviction, RDB/AOF, Sentinel/Cluster |
| Kafka | Partition = order + scale, consumer group = সমান ভাগে পড়া, acks=all + ISR = durability |
| Observability | Metrics, logs, traces; RED/USE; symptom-এ alert (latency, error, saturation) |
| Reliability | Timeout, jitter সহ retry, circuit breaker, idempotency, backpressure |
