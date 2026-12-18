# ২২. Microservices, gRPC আর Service Communication

![Monolith বনাম microservice আর gRPC call](../images/microservices.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): timeout আর backoff সহ retry, তারপর circuit খুলে দ্রুত fail, তারপর trial call আবার বন্ধ করে।

![অ্যানিমেশন: timeout, retry আর circuit breaker](../images/anim-retry-breaker.svg)

## সহজ কথায়

- Monolith একটি deploy করার মতো অ্যাপ। Microservice অনেক ছোট অ্যাপ যা নেটওয়ার্কে কথা বলে।
- Monolith দিয়ে শুরু করুন। স্পষ্ট কারণ থাকলে তবেই ভাগ করুন: টিমের আকার, scaling দরকার, release conflict।
- Network call নতুন ব্যর্থতা যোগ করে: timeout, retry, আংশিক ব্যর্থতা, versioning।
- gRPC দ্রুত binary RPC protocol, schema (Protocol Buffers) আর generated client সহ।
- একটি dependency ধীর হলে service ব্যর্থ হবে না। Timeout, backoff সহ retry, circuit breaker, fallback।
- প্রতিটি message আর request-এ request ID আর tracing লাগে।

**ফ্রি ভিডিও দেখুন:**
- [Monolith vs microservices explained](https://www.youtube.com/results?search_query=monolith+vs+microservices+explained)
- [gRPC explained](https://www.youtube.com/results?search_query=grpc+explained)
- [Microservices patterns: retries, circuit breaker, saga](https://www.youtube.com/results?search_query=microservices+patterns+circuit+breaker+saga+explained)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-22-1.svg)

---

## সহজ উদাহরণ: service জুড়ে order দেওয়া

**ছোট উত্তর:** Order service order সেভ করে একটি event publish করে। Payment আর Inventory সেই event শুনে নিজের কাজ করে।

**ধাপে ধাপে:**
1. API gateway token দেখে order service ডাকে।
2. Order service item validate করে order সেভ করে।
3. Outbox pattern দিয়ে এক transaction-এ Kafka-তে `OrderCreated` publish করে।
4. Payment service event consume করে, card charge করে, error-এ `PaymentFailed` দেয়।
5. Inventory event consume করে stock reserve করে, ব্যর্থতায় compensate করে।

```text
Client -> Gateway -> Order service -> DB + outbox
                                       |
                                    Kafka: OrderCreated
                                    /              \
                             Payment            Inventory
                          (charge card)       (reserve stock)
```

![চলমান ফ্লো: order, event, payment আর inventory service](../images/anim-bn-22.svg)

**কী হচ্ছে:** প্রতি service নিজের ডাটার মালিক আর নিজে deploy হতে পারে।

**কেন হচ্ছে:** Event order path-কে ধীর বা ব্যর্থ service থেকে বিচ্ছিন্ন করে। Event একাধিকবার এলে প্রতিটি consumer idempotent। ব্যর্থ ধাপে refund বা stock release-এর মতো compensation লাগে।

**ইন্টারভিউ টিপ:** বলুন, "এক service ডাটার মালিক। বাকিরা idempotent consumer দিয়ে event-এ সাড়া দেয়।"

![অ্যানিমেশন: সহজ উদাহরণ: service জুড়ে order দেওয়া](../images/anim-bn-sec-22-2.svg)

---

## প্রশ্ন ১. Monolith বনাম microservice: কীভাবে বাছবেন?

**ছোট উত্তর:** নতুন প্রোডাক্ট আর ছোট টিমে monolith। Build, test, deploy, debug সহজ। আলাদা টিমের স্বাধীন deploy, অংশের আলাদা scaling, বা একটি module-এর আলাদা availability/compliance দরকার হলে service-এ যান।

**বিস্তারিত:**
- **Monolith শক্তি:** এক deploy, এক database transaction, সহজ refactor, local dev, এক log stream, এক CI pipeline। ছোট scale-এ ship দ্রুত।
- **Scale-এ monolith সমস্যা:** একটি ধীর feature সব release আটকায়, এক hot module বেশি CPU চায়, ownership অস্পষ্ট হয়, deploy-এ পুরো টিমের সমন্বয় লাগে।
- **Modular monolith:** মাঝামাঝি। স্পষ্ট module boundary, আলাদা schema, cross-module DB write নেই। পরে ভাগ করা যায়।
- **Microservice-এ লাগে:** শক্ত CI/CD, observability (log/metric/trace), on-call, service discovery, API versioning, distributed ডাটা handling। এসব না থাকলে distributed monolith: সব কষ্ট, লাভ নেই।
- **Business capability অনুযায়ী ভাগ করুন**, technical layer (user, order, billing) নয়, আর টিমের সাথে মেলান (Conway's law)।
- প্রতি service নিজের ডাটার মালিক। Service-এর মধ্যে database শেয়ার লুকানো monolith।
- নিয়ম: service-এর মালিক কে আর কেন আলাদা deploy দরকার—বলতে না পারলে ভাগ করবেন না।

![অ্যানিমেশন: প্রশ্ন ১. Monolith বনাম microservice: কীভাবে বাছবেন?](../images/anim-bn-sec-22-3.svg)

---

## প্রশ্ন ২. Service কীভাবে communicate করে: sync বনাম async?

**ছোট উত্তর:** caller-এর তাৎক্ষণিক উত্তর দরকার হলে sync call (HTTP/gRPC)। কাজ পরে বা background-এ হলে, বা এক event-এর অনেক consumer থাকলে async messaging (Kafka, SQS)। দুটোই failure mode যোগ করে, তাই সেই অনুযায়ী ডিজাইন করুন।

**বিস্তারিত:**
- **Sync:** request/response। বোঝা সহজ, কিন্তু chain latency আর failure সম্ভাবনা বাড়ায়। Service C ডাউন হলে caller B আর A-ও ব্যর্থ হতে পারে।
- **Async:** producer broker-এ event/command লেখে; consumer পরে সামলায়। Availability আলগা করে আর buffering যোগ করে। Eventual consistency যোগ করে: ইউজার সাথে সাথেই ফল না দেখতে পারে।
- **Command বনাম event:**
  - Command: "charge payment" — এক consumer, সরাসরি নির্দেশ।
  - Event: "order_placed" — অনেক consumer সাড়া দেয়; producer কে শোনে জানে না বা মানে না।
- **Read-এ API call** (quote, দাম, user profile)। DB loop-এর ভেতরে একই remote service অনেকবার ডাকবেন না। একবার আনুন বা batch endpoint।
- **DB পরিবর্তনের সাথে নির্ভরযোগ্যভাবে event publish করতে outbox**: এক transaction-এ ডাটা আর outbox row লিখুন, relay broker-এ পাঠায়। [16-system-design.md](16-system-design.md) দেখুন।
- **Backpressure:** consumer না ধরতে পারলে lag বাড়ে। Consumer lag মনিটর করুন, scale করুন, dead-letter queue দিন।
- User request path-এ ২ hop-এর বেশি sync chain এড়ান। Call মেলান বা cached ডাটা।

![অ্যানিমেশন: প্রশ্ন ২. Service কীভাবে communicate করে: sync বনাম async?](../images/anim-bn-sec-22-4.svg)

---

## প্রশ্ন ৩. gRPC কী, আর REST ও GraphQL-এর সাথে তুলনা?

**ছোট উত্তর:** gRPC HTTP/2 RPC framework, contract আর binary encoding-এ Protocol Buffers। দ্রুত, typed, streaming আছে। Internal service-to-service call-এ মানায়। Public/browser API-তে REST সহজ; নমনীয় client query-তে GraphQL।

**বিস্তারিত:**
- **Protocol Buffers:** `.proto` ফাইলে schema, অনেক ভাষার জন্য code generate। Wire-এ field-এর নাম নয়, নম্বর থাকে। Field যোগ করা নিরাপদ; ব্যবহৃত নম্বর পুনর্ব্যবহার বা সরানো client ভাঙে।
- **HTTP/2:** multiplexed stream, header compression, কম latency, streaming (unary, server stream, client stream, bidirectional)।
- **Code generation:** Go, Java, Python, Node, C# ইত্যাদিতে server stub আর client library। Service জুড়ে শক্ত typing।
- **gRPC কখন:** internal microservice, কম latency call, polyglot পরিবেশ, streaming ডাটা, mTLS দিয়ে service-to-service auth।
- **কখন নয়:** public browser client (gRPC-Web proxy বা Connect দরকার), সহজ CRUD API, protobuf আর HTTP/2 debugging না জানা টিম। cURL debug কঠিন; `grpcurl`।
- **gRPC বনাম REST:** gRPC দ্রুত আর কঠোর; REST সর্বজনীন আর cache-friendly। অনেক সিস্টেম দুটোই: ভেতরে gRPC, edge-এ REST/GraphQL।
- **gRPC বনাম GraphQL:** gRPC জানা operation-এর RPC contract; GraphQL client-কে field আর আকার বাছতে দেয়। আলাদা সমস্যা।
- **Connect:** আধুনিক protocol, browser আর gRPC client একই service ব্যবহার করতে পারে। Browser access গুরুত্বপূর্ণ হলে ভালো।

![অ্যানিমেশন: প্রশ্ন ৩. gRPC কী, আর REST ও GraphQL-এর সাথে তুলনা?](../images/anim-bn-sec-22-5.svg)

---

## প্রশ্ন ৪. gRPC API নিরাপদে কীভাবে ডিজাইন আর version করবেন?

**ছোট উত্তর:** `.proto` ফাইলকে public contract ধরে নিন। ব্যবহৃত field নম্বর কখনো বদলাবেন না। নতুন field optional আর default সহ যোগ করুন। সরানো field-এ `reserved`। Package বা service নাম দিয়ে version (`orders.v1`, `orders.v2`) আর migration জুড়ে দুটোই চালান।

**বিস্তারিত:**
- **Compatibility নিয়ম (protobuf):**
  - Field নম্বর, type, বা অর্থ কখনো বদলাবেন না।
  - `reserved` ছাড়া field নম্বর সরাবেন না।
  - Optional field যোগ backward compatible।
  - Field নাম বদল wire-এ compatible, কিন্তু JSON mapping আর readability ভাঙে; সাবধানে আপডেট।
  - `required` এড়ান (proto3-তে নেই)। শূন্য মানকে "unset" সাবধানে ধরুন।
- **Versioning:** `package orders.v1;`, breaking change-এ `v2`। সব client migrate না হওয়া পর্যন্ত v1 আর v2 চালান। Service/method version অনুযায়ী ব্যবহার দেখুন।
- **Deadline:** প্রতিটি call-এ deadline (timeout)। Downstream call-এ deadline পাঠান। না থাকলে ধীর call resource অনন্তকাল ধরে।
- **Status code:** canonical gRPC code (`NOT_FOUND`, `INVALID_ARGUMENT`, `PERMISSION_DENIED`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`)। Validation error-এ 500 নয়।
- **Metadata:** auth token, request ID, tracing header metadata-তে। Metadata log-এ সংবেদনশীল ডাটা নয়।
- **Reflection:** non-production-এ `grpcurl` debug-এ চালু; production-এ বন্ধ বা সীমিত।
- **CI-তে compatibility check:** `buf breaking` আগের version-এর বিরুদ্ধে proto দেখে। Pipeline-এ চালান।
- **Retry:** gRPC-তে idempotent method-এর built-in retry policy আছে। Read method safe mark করুন। Idempotency key ছাড়া non-idempotent write retry করবেন না।

![অ্যানিমেশন: প্রশ্ন ৪. gRPC API নিরাপদে কীভাবে ডিজাইন আর version করবেন?](../images/anim-bn-sec-22-6.svg)

---

## প্রশ্ন ৫. Service-এর মধ্যে ব্যর্থতা কীভাবে সামলাবেন?

**ছোট উত্তর:** প্রতিটি call-এ timeout। শুধু idempotent operation retry করুন, exponential backoff আর jitter, ছোট attempt limit, circuit breaker সহ। Bulkhead দিন, যাতে এক ধীর dependency সবকিছু না নামায়। Fallback বা feature degrade দিন। সীমাহীন shared loop-এ retry কখনো নয়।

**বিস্তারিত:**
- **Timeout:** প্রতিটি network call-এ একটি। Caller-এর deadline-এর নিচে দিন। ০/infinite ডিফল্ট timeout thread pool শেষ করে।
- **Retry:** শুধু transient error (network error, 5xx, `UNAVAILABLE`)। Operation idempotent হতে হবে, বা idempotency key। Backoff + jitter retry storm ঠেকায়। Attempt (২–৩) আর মোট সময় সীমিত।
- **Circuit breaker:** N ব্যর্থতার পরে circuit খোলে, cooldown-এ দ্রুত fail করে, তারপর half-open probe। ব্যর্থ dependency সব resource খাওয়া থামায়।
- **Bulkhead:** প্রতি dependency-তে আলাদা সীমিত connection/thread pool, যাতে এক ধীর service সুস্থ call-এর resource না খায়।
- **Fallback:** cached ডাটা, default মান, বা feature লুকানো। ঝুলে থাকার বদলে ইউজারকে বলুন কিছু অনুপলব্ধ।
- **Retry budget:** traffic-এর শতাংশ হিসেবে retry সীমিত করুন, যাতে incident-এ retry load দ্বিগুণ না করে।
- **Queue-based load leveling:** দ্রুত producer আর ধীর consumer-এর মাঝে queue।
- **Idempotency design:** প্রতি action-এ unique request ID, একটি DB constraint, `INSERT ... ON CONFLICT DO NOTHING` বা upsert।
- **Health check:** liveness (process জীবিত) বনাম readiness (traffic দিতে পারবে)। Liveness-এ downstream দেখবেন না; এক dependency outage সব pod restart করাবে।

![অ্যানিমেশন: প্রশ্ন ৫. Service-এর মধ্যে ব্যর্থতা কীভাবে সামলাবেন?](../images/anim-bn-sec-22-7.svg)

---

## প্রশ্ন ৬. Service জুড়ে ডাটা consistent কীভাবে রাখবেন?

**ছোট উত্তর:** প্রতি service নিজের ডাটার মালিক; শেয়ার করা table নয়। এক service-এর ভেতরে transaction। Service জুড়ে saga (compensation সহ local transaction-এর ধারা), outbox + event, আর idempotent consumer। যেখানে মানায় সেখানে eventual consistency মেনে নিন।

**বিস্তারিত:**
- **Data ownership:** service একে অন্যকে-র API ডাকে বা event পড়ে, অন্য service-এর database নয়।
- **Saga:** দীর্ঘ business transaction-কে local transaction-এ ভাগ। ব্যর্থতায় compensating action (refund, cancel, reservation release)। দুই রীতি: orchestration (coordinator) বা choreography (event)।
  - Compensation সবসময় idempotent আর retry-যোগ্য করুন।
  - Table-এ saga state রাখুন, যাতে crash-এর পরে resume করতে পারে।
- **Outbox pattern:** এক DB transaction-এ business ডাটা + event লিখুন। আলাদা relay outbox পড়ে Kafka/SQS-এ publish করে। "DB সেভ কিন্তু event হারানো" আর "event গেছে কিন্তু DB rollback" ঠেকায়।
- **Idempotent consumer:** table-এ event ID দিয়ে deduplicate করুন। Event ID আর business পরিবর্তন একই transaction-এ রাখুন।
- **UI-তে eventual consistency:** pending state দেখান ("Order পেয়েছি, payment প্রসেস হচ্ছে")। তাৎক্ষণিক বলে দেখাবেন না।
- স্বাভাবিক flow-এ service জুড়ে distributed transaction (2PC) এড়ান; ভঙ্গুর আর ধীর।
- **Shared reference ডাটা:** event দিয়ে sync করা read-only কপি; দুটি service কখনো একই ডাটা লিখবে না।

![অ্যানিমেশন: প্রশ্ন ৬. Service জুড়ে ডাটা consistent কীভাবে রাখবেন?](../images/anim-bn-sec-22-8.svg)

---

## প্রশ্ন ৭. Service discovery, security আর traffic routing কীভাবে করবেন?

**ছোট উত্তর:** Service discovery (DNS, Kubernetes Service, বা registry) আর routing-এ load balancer বা service mesh। Service mTLS বা স্বল্প আয়ুর token (service identity) দিয়ে authenticate করে, শেয়ার করা static secret নয়। Public client-এ API gateway: auth, rate limit, routing, TLS।

**বিস্তারিত:**
- **Discovery:** Kubernetes service স্থির DNS নাম পায়; ECS সাথে Cloud Map; Consul; বা cloud load balancer। Hardcoded IP এড়ান।
- **Service mesh (Istio, Linkerd):** sidecar proxy mTLS, retry, timeout, traffic splitting, telemetry দেয়। শক্তিশালী, কিন্তু latency আর operational জটিলতা বাড়ে। দরকার হলেই।
- **Identity:** প্রতি service-রের নিজের identity (SPIFFE/mTLS certificate, IAM role, workload identity)। Receiver-এ authZ: কোন service কোন method ডাকতে পারে। Network বিশ্বাস করবেন না।
- **API gateway:** TLS terminate, token validate, rate limit, service-এ route, WAF। Public client কখনো internal service সরাসরি ডাকে না।
- **Network policy:** শুধু দরকারি service-to-service পথ allow। Kubernetes-এ default deny।
- **Secret:** vault বা cloud provider থেকে স্বল্প আয়ুর credential। স্বয়ংক্রিয়ভাবে rotate।
- **Audit আর trace:** প্রতি service `traceparent` আর request ID পাঠায়। কেন্দ্রীয় log search service জুড়ে কাজ করে।
- **mTLS rotation** স্বয়ংক্রিয় হতে হবে। Expired certificate ক্লাসিক outage।

![অ্যানিমেশন: প্রশ্ন ৭. Service discovery, security আর traffic routing কীভাবে করবেন?](../images/anim-bn-sec-22-9.svg)

---

## প্রশ্ন ৮. Microservice কীভাবে টেস্ট আর deploy করবেন?

**ছোট উত্তর:** প্রতি service unit test। Consumer-driven contract test দিন, যাতে পুরো সিস্টেম না চালিয়েও service API-তে একমত থাকে। গুরুত্বপূর্ণ পথে অল্প end-to-end test। Versioned API, feature flag, canary দিয়ে স্বাধীন deploy। Rollout জুড়ে পুরোনো আর নতুন version সহ্য করুন।

**বিস্তারিত:**
- **Contract test:** Pact বা gRPC contract test। Consumer প্রত্যাশা দেয়, provider CI-তে যাচাই করে। Deploy-এর আগে breaking change ধরে।
- **Integration test:** প্রতি service নিজের আসল DB (Testcontainers) সহ। গুরুত্বপূর্ণ flow-এ অল্প cross-service test।
- **E2E:** শুধু মূল journey। পূর্ণ microservice E2E environment দামি আর flaky।
- **Schema পরিবর্তন:** monolith-এর মতো expand-contract। কিছু সময় দুটি service পুরোনো আর নতুন event আকার সহ্য করবে।
- **Event versioning:** field যোগ করুন, অর্থ বদলাবেন না। Consumer অজানা field উপেক্ষা করে। `schema_version` বা versioned topic নাম।
- **Deploy:** স্বাধীন pipeline; প্রতি service canary বা blue-green; feature flag deploy আর release আলাদা করে।
- **Backward/forward compatibility:** দরকারি ডাটা যোগে consumer আগে deploy করুন, বা নতুন field আগে optional করুন।
- **Rollback:** পুরোনো service version চালু রাখুন; একবারে একটি service rollback। Rollback-এ DB rollback লাগবে না।
- **Ownership:** প্রতি service-র টিম, runbook, SLO, on-call rotation। কেউ মালিক না হলে সেটি black box হয়।

![অ্যানিমেশন: প্রশ্ন ৮. Microservice কীভাবে টেস্ট আর deploy করবেন?](../images/anim-bn-sec-22-10.svg)

---

## প্রশ্ন ৯. Scenario: deploy-এর পরে request ধীর আর error বাড়ছে। একটি downstream service অসুস্থ। কী করবেন?

**উত্তরের গঠন:**
1. Dashboard আর trace দেখুন: কোন call ধীর বা ব্যর্থ? Service আর dependency অনুযায়ী p95/p99, status code অনুযায়ী error rate।
2. Pattern খুঁজুন: সব endpoint, না শুধু অসুস্থ service ডাকা? `DEADLINE_EXCEEDED` বা `UNAVAILABLE` সেই dependency-র দিকে দেখায়।
3. Dependency দেখুন: ডাউন, overloaded, না ধীর? সাম্প্রতিক deploy বদলেছে কি? Retry storm বা traffic spike?
4. Contain: circuit breaker খুলুন / feature flag বন্ধ / deploy rollback। Retry-তে budget আর timeout আছে কি দেখুন।
5. নিজের service-এ resource saturation দেখুন: thread/connection pool ভরা, CPU, memory, queue lag। Bulkhead সুস্থ call চালু রাখবে।
6. মূল কারণ ঠিক করুন: খারাপ query, missing index, memory leak, certificate expire, config error। ফাঁক থাকলে timeout/circuit breaker যোগ করুন।
7. Recovery-র পরে: dependency error rate আর latency-তে নতুন alert, ব্যর্থ পথ টেস্ট (chaos বা fault injection), runbook আপডেট।
8. Postmortem লিখুন: timeline, প্রভাব, মূল কারণ, নির্দিষ্ট প্রতিরোধ।

![অ্যানিমেশন: প্রশ্ন ৯. Scenario: deploy-এর পরে request ধীর আর error বাড়ছে। একটি downstream s](../images/anim-bn-sec-22-11.svg)

---

## প্রশ্ন ১০. Scenario: monolith-কে microservice-এ ভাগ করব? আপনার পরামর্শ?

**উত্তরের গঠন:**
1. ভাগ কোন সমস্যা সমাধান করে জিজ্ঞাসা করুন: release গতি, টিম ownership, scaling hot spot, availability isolation, বা compliance।
2. উত্তর "microservice আধুনিক" হলে না বলুন। Modular monolith সম্ভবত ভালো।
3. Seam খুঁজুন: স্পষ্ট boundary আর কম shared state-এর module। প্রার্থী: আলাদা scaling বা release দরকারি module।
4. আগে ভিত্তি প্রস্তুত করুন: CI/CD, monitoring, tracing, on-call, deployment automation, API versioning।
5. একবারে একটি service বের করুন, সবচেয়ে কম ঝুঁকিরটা দিয়ে শুরু। সামনে facade দিন; migration জুড়ে দুটো implementation চালু রাখুন।
6. ডাটা সামলান: schema ভাগ, event/outbox, eventual consistency মেনে নিন, data migration আর rollback plan।
7. মাপুন: deploy frequency, lead time, incident rate, latency। প্রথম split আসল মূল্য দেখালে তবেই আরও ভাগ করুন।
8. Ownership আর interface document করুন। প্রতি service-তে টিম, SLO, runbook দরকার।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: monolith-কে microservice-এ ভাগ করব? আপনার পরামর্শ?](../images/anim-bn-sec-22-12.svg)

---

## প্রশ্ন ১১. Service জুড়ে distributed tracing আর correlation ID কীভাবে করবেন?

**ছোট উত্তর:** Edge-এ একটি trace ID বানান আর প্রতিটি call-এ পাঠান। OpenTelemetry সাথে W3C `traceparent` header, প্রতি service-এ span emit করুন, আর log-এ trace ID রাখুন। তখন এক request-এর এক সংযুক্ত কাহিনি থাকে।

**বিস্তারিত:**
- Gateway বা প্রথম service trace শুরু করে। Downstream service incoming context পড়ে child span বানায়।
- HTTP-এ `traceparent` পাঠান, gRPC-তে metadata, queue-তে (Kafka header)। প্রতি service-এ নতুন trace শুরু করবেন না।
- Structured log-এ `trace_id` আর `span_id` দিন, যাতে log লাইন থেকে trace-এ যাওয়া যায়।
- DB call, HTTP client, message producer instrument করুন, যাতে span আসল latency ভাঙা দেখায়।
- স্মার্ট sampling: error আর ধীর request-এর ১০০%, সাধারণ traffic-এর ছোট অংশ (tail sampling)।
- Support ticket-এ client-কে request ID দিন, কিন্তু internal trace ডাটা ফাঁস করবেন না।
- Service map আর প্রতি span-এ p95/p99 latency দেখুন। Span না থাকলে আগে propagation ঠিক করুন।

![অ্যানিমেশন: প্রশ্ন ১১. Service জুড়ে distributed tracing আর correlation ID কীভাবে করবেন?](../images/anim-bn-sec-22-13.svg)

---

## প্রশ্ন ১২. Sagas-এ orchestration আর choreography-র পার্থক্য?

**ছোট উত্তর:** Orchestration-এ এক coordinator প্রতি service-কে বলে কী করতে হবে আর ব্যর্থতায় compensation চালায়। Choreography-তে প্রতি service event-এ সাড়া দেয় আর পরের event দেয়, কেন্দ্রীয় controller নেই।

**উদাহরণ:**
- Orchestration: Order service Payment ডাকে, তারপর Inventory, তারপর Shipping। Shipping ব্যর্থ হলে Payment-এ refund ডাকে।
- Choreography: Order service `OrderCreated` দেয়। Payment শোনে আর `PaymentDone` বা `PaymentFailed` দেয়। Inventory আর Shipping সাড়া দেয়।

**বিস্তারিত:**
- Orchestrator state machine রাখে, ধাপ retry করে, trace করা সহজ। Coordination bottleneck হতে পারে।
- Choreography-তে নির্ভরযোগ্য event (outbox) আর idempotent consumer দরকার। Flow অনুসরণ কঠিন।
- প্রতি ধাপে compensating action: refund, stock release, shipment cancel।
- ছোট জটিল flow-এ orchestration; সরল event pipeline-এ choreography।
- দুটোতেই প্রতিটি event আর call-এ correlation ID।

![অ্যানিমেশন: প্রশ্ন ১২. Sagas-এ orchestration আর choreography-র পার্থক্য?](../images/anim-bn-sec-22-14.svg)

---

## প্রশ্ন ১৩. Service mesh কী, আর কখন দরকার?

**ছোট উত্তর:** Service mesh Envoy-র মতো sidecar proxy-র স্তর, যা service-to-service traffic সামলায়: mTLS, retry, timeout, load balancing, metric। অ্যাপ code না বদলেই কাজ করে।

**উদাহরণ:** প্রতি Pod-এ অ্যাপের সাথে Envoy sidecar। Envoy call encrypt করে, নিরাপদ request retry করে, প্রতি service-এ latency রিপোর্ট করে।

**বিস্তারিত:**
- Data plane হলো proxy। Control plane (Istio বা Linkerd) সেগুলো config করে।
- Mesh mTLS, canary traffic shift, circuit breaking, tracing দেয়।
- খরচ: বাড়তি CPU আর memory, বেশি latency, কঠিন debug। Timeout আর idempotency তবু অ্যাপে লাগে।
- ছোট সিস্টেম API gateway আর client-side retry দিয়ে শুরু করতে পারে। Cross-service traffic মূল সমস্যা হলে mesh।
- Library-based tool (gRPC interceptor, OpenTelemetry) এর অংশ কম overhead-এ মেটায়।
- জনপ্রিয় বলে mesh যোগ করবেন না। কোন নির্দিষ্ট সমস্যা সমাধান করে বলুন।

![অ্যানিমেশন: প্রশ্ন ১৩. Service mesh কী, আর কখন দরকার?](../images/anim-bn-sec-22-15.svg)

---

## প্রশ্ন ১৪. Distributed lock কী, আর leader election কীভাবে কাজ করে?

**ছোট উত্তর:** Distributed lock দুটি service-কে একই কাজ একসাথে করতে থামায়। Atomic operation আর TTL সহ store ব্যবহার করুন, যেমন Redis, etcd, Consul, ZooKeeper, বা DB row lock। Leader election মানে এক instance lock ধরে রেখে renew করে সক্রিয় leader থাকে।

**উদাহরণ:** Worker `SET lock:daily-report <owner> NX PX 30000` চালায়। শুধু এক worker lock পায়। Report চলাকালে lease renew করে। Crash করলে lease expire হয়ে অন্য worker নেয়।

**বিস্তারিত:**
- Lock শুধু তখন ছাড়ুন যখন এখনো আপনার। Compare-and-delete script বা transaction।
- Scale-এ safety-তে fencing token দরকার। ধীর holder এখনো লিখছে, ইতিমধ্যে lock expire হতে পারে।
- TTL আর heartbeat দিন। TTL নেই মানে crashed holder চিরকাল ব্লক করে।
- Hot request path-এ lock এড়ান। Idempotency key আর unique constraint ప్refer করুন।
- Redis lock-এ single point of failure এড়াতে Sentinel বা Cluster।
- Network pause আর split-brain case টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৪. Distributed lock কী, আর leader election কীভাবে কাজ করে?](../images/anim-bn-sec-22-16.svg)

---

## প্রশ্ন ১৫. Local development-এ microservice stack কীভাবে চালাবেন?

**ছোট উত্তর:** Docker Compose বা dev script দিয়ে দরকারি service এক network-এ চালু করুন। Discovery-তে service নাম, external provider-এ ছোট fake, test ডাটা seed করুন। এক কমান্ডে stack উঠবে।

**উদাহরণ:** `compose.yaml` `users`, `orders`, `postgres`, `redis`, `kafka` চালায়। `orders` `http://users:8000` ডাকে। টেস্ট আসল dependency-তে Testcontainers ব্যবহার করে।

**বিস্তারিত:**
- শুধু যে service ছোঁবেন তা চালু করুন। বাকিগুলো mock বা stub।
- Dependency version pin করুন, যাতে প্রত্যেকে একই stackে পায়।
- Seed script আর reset script দিন।
- দ্রুত feedback-এ volume mount আর hot reload।
- Payment-র মতো external provider-এ local আর CI-তে fake server।
- Contract test local stub সৎ রাখে।
- README-তে port, command, দরকারি env var লিখুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Local development-এ microservice stack কীভাবে চালাবেন?](../images/anim-bn-sec-22-17.svg)

---

## প্রশ্ন ১৬. Dependency ডাউন হলে graceful degradation কী?

**ছোট উত্তর:** Graceful degradation অগুরুত্বপূর্ণ dependency ধীর বা ডাউন হলেও মূল flow চালু রাখে। Timeout, fallback, cached ডাটা, circuit breaker, আর অগুরুত্বপূর্ণ feature বন্ধ।

**উদাহরণ:** Recommendation ডাউন, তাই product page cached জনপ্রিয় item দেখায়, checkout তখনো কাজ করে। Payment provider timeout করলে অ্যাপ "আপনার payment নিশ্চিত করছি" দেখায় আর queue থেকে retry করে।

**বিস্তারিত:**
- Dependency-কে critical বা optional শ্রেণিতে ফেলুন। Checkout payment critical। Recommendation optional।
- ছোট timeout দিয়ে দ্রুত fail করুন। এক ধীর call সব thread ধরে রাখতে দেবেন না।
- Cached fallback ব্যবহার করুন, দরকারে response-এ stale mark করুন।
- Circuit breaker ব্যর্থ service-এ call কিছুক্ষণ থামায়।
- মূল path সত্যিই কাজ করতে না পারলে তবেই `503`।
- প্রতিটি degraded mode-এ alert আর log করুন। শুধু ইউজার যেন টের না পায় তা নয়।
- Incident-এর আগেই প্রতিটি dependency ডাউন করে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৬. Dependency ডাউন হলে graceful degradation কী?](../images/anim-bn-sec-22-18.svg)

---

## অতিরিক্ত প্রশ্ন ১: Retry storm কী, আর কীভাবে ঠেকাবেন?

**ছোট উত্তর:** Downstream ধীর হলে সব caller একসাথে retry করে load আরও বাড়ায়, যা service-কে আরও নামায়। Exponential backoff + jitter, ছোট attempt limit, retry budget, circuit breaker দিয়ে ঠেকান।

**বিস্তারিত:**
- jitter ছাড়া সব client একই সময়ে retry করে (thundering herd)।
- Retry budget: মোট retry traffic-এর একটি শতাংশে সীমিত।
- শুধু transient error আর idempotent operation retry করুন।
- Circuit breaker খুলে করলে দ্রুত fail করে load কমায়।
- Retry count আর latency metric দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Retry storm কী, আর কীভাবে ঠেকাবেন?](../images/anim-bn-sec-22-19.svg)

---

## অতিরিক্ত প্রশ্ন ২: gRPC deadline propagation কী?

**ছোট উত্তর:** Caller deadline দেয়; gRPC সেই deadline downstream call-এ কমিয়ে পাঠায়। বাকি সময় শেষ হলে downstream দ্রুত বাতিল করে, বাড়তি কাজ বাঁচে।

**বিস্তারিত:**
- Server-এ incoming deadline পড়ুন, তার চেয়ে কম দিয়ে downstream ডাকুন।
- Deadline ছাড়া call অনন্তকাল ধরে resource নিতে পারে।
- `DEADLINE_EXCEEDED` transient; কিন্তু retry-তে নতুন deadline হবে না বাড়তি কাজ নয়।
- Idempotent হলে সীমিত retry করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: gRPC deadline propagation কী?](../images/anim-bn-sec-22-20.svg)

---

## অতিরিক্ত প্রশ্ন ৩: API gateway আর load balancer-এর পার্থক্য?

**ছোট উত্তর:** Load balancer traffic ভাগ করে (L4/L7)। API gateway public client-এ auth, rate limit, routing, request transform, WAF দেয়। Gateway প্রায়ই LB-র সামনে বা তার সাথে থাকে।

**বিস্তারিত:**
- LB শুধু network traffic সামলায়; gateway business-aware (token, quota, version)।
- Gateway-তে প্রতিটি route-এ auth centralize করা যায়।
- Gateway নিজেই bottleneck হতে পারে; HA আর capacity দিন।
- Internal service call-এ gateway নয়, service mesh বা mTLS।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: API gateway আর load balancer-এর পার্থক্য?](../images/anim-bn-sec-22-21.svg)

---

## Scenario প্রশ্ন

**"একটি service ধীর, পুরো checkout ধীর।"**
- Trace-এ ধীর span খুঁজুন।
- Timeout, circuit breaker, fallback দিন।
- Critical path-এ sync call কমান, event/queue-তে নিন।
- Bulkhead দিয়ে সুস্থ call আলাদা রাখুন।

**"Contract test ছাড়া deploy-এর পরে API ভেঙে গেল।"**
- Consumer-driven contract test CI-তে যোগ করুন।
- Proto/OpenAPI diff চেক দিন।
- Backward compatible পরিবর্তন নিয়ম করুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-22-22.svg)

---

## দ্রুত রিভিশন: Microservice-এর সেরা ১০ প্রশ্ন

1. Monolith বনাম modular monolith বনাম microservice
2. Sync (HTTP/gRPC) বনাম async (queue/event)
3. gRPC: Protocol Buffers, HTTP/2, streaming, grpcurl
4. Proto versioning আর `reserved` field
5. Timeout, backoff/jitter সহ retry, circuit breaker, bulkhead
6. Idempotency key আর নিরাপদ retry
7. Data ownership, saga, outbox, idempotent consumer
8. Service discovery, mTLS, API gateway
9. Contract test আর স্বাধীন deploy
10. Incident: ধীর dependency trace, breaker/rollback দিয়ে contain

![অ্যানিমেশন: দ্রুত রিভিশন: Microservice-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-22-23.svg)
