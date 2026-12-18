# সিনিয়র ডেভেলপার ইন্টারভিউ গাইড (বাংলা)

DevOps, Docker, Kubernetes, Redis, Kafka এবং অন্যান্য topic-এর প্রশ্ন ও উত্তর।

> **নোট:** এই পাতায় ইংরেজি গাইডের সব ২৩টি অধ্যায় সম্পূর্ণ বাংলায় আছে (সহজ উদাহরণ, ধাপে ধাপে ফ্লো, **কী হচ্ছে / কেন হচ্ছে** ব্যাখ্যা)। ইংরেজি গাইড: [English Guide](../index.html)।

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
| [07-python.md](07-python.md) | Python, GIL, thread/process, asyncio, memory, typing, packaging |
| [08-nodejs.md](08-nodejs.md) | Event loop, stream, cluster, worker_threads, Express, security, npm |
| [09-django.md](09-django.md) | ORM, N+1, transaction, migration, DRF, Celery, testing |
| [10-react-nextjs.md](10-react-nextjs.md) | React rendering, hooks, state, Next.js, performance |
| [11-databases.md](11-databases.md) | Index, transaction, isolation, lock, replication, connection pool |
| [12-servers-web.md](12-servers-web.md) | Nginx, reverse proxy, load balancer, Gunicorn, deploy, HTTPS |
| [13-javascript-typescript.md](13-javascript-typescript.md) | Scope, closure, event loop, promise, TypeScript type |
| [14-fastapi.md](14-fastapi.md) | ASGI, dependency injection, Pydantic, async, background task |
| [15-sql-queries.md](15-sql-queries.md) | JOIN, GROUP BY, window function, index, EXPLAIN, query tuning |
| [16-system-design.md](16-system-design.md) | Scaling, cache, queue, rate limit, short URL, feed design |
| [17-security-auth.md](17-security-auth.md) | OWASP, password, JWT, session, OAuth2, OIDC, secret |
| [18-testing-qa.md](18-testing-qa.md) | Unit, integration, contract, E2E, mock, CI, flaky test |
| [19-mongodb-nosql.md](19-mongodb-nosql.md) | Document model, index, aggregation, replica set, sharding |
| [20-graphql.md](20-graphql.md) | Schema, resolver, N+1, complexity, caching, subscription |
| [21-cloud-aws.md](21-cloud-aws.md) | VPC, EC2, S3, RDS, IAM, Route 53, CloudFront, cost |
| [22-microservices-grpc.md](22-microservices-grpc.md) | gRPC, protobuf, service discovery, saga, idempotency, tracing |
| [23-comparisons.md](23-comparisons.md) | Tool ও পদ্ধতির তুলনা: কোনটি কখন ব্যবহার করবেন |

**পড়ার পাতা (HTML):** [index.html](index.html) — পরিষ্কার ডিজাইন, ডার্ক মোড, লেখার আকার ছোট/বড় করার বোতাম, প্রশ্ন খোঁজা, আর চলমান ফ্লো ডায়াগ্রাম। প্রতিটি সহজ উদাহরণে আছে **কী হচ্ছে** ও **কেন হচ্ছে** ব্যাখ্যা। প্রতিটি প্রশ্নের সাথে **অ্যানিমেশন দেখুন — কীভাবে কাজ করে** বোতাম আছে; সেটি চাপলে ওই প্রশ্নের ধাপে ধাপে অ্যানিমেশন খোলে।

পাতাটি আবার বানাতে:

```bash
node make-bn-flows.mjs          # সহজ উদাহরণের বাংলা ফ্লো SVG বানায়
node make-bn-section-anims.mjs  # প্রতিটি প্রশ্নের বাংলা অ্যানিমেশন SVG বানায়
node build-bn.mjs               # bn/index.html বানায়
```

ইংরেজি ভার্সন: [../index.html](../index.html)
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
