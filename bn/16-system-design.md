# ১৬. System Design ও API Design (সিনিয়র রোল)

![সহজ scalable web architecture](../images/system-design-basic.png)

## সহজ কথায়

- Design উত্তর শুরু হয় প্রশ্ন দিয়ে: কে ব্যবহার করে, কী করতে হবে, কী ধীর হতে পারে, কী কখনো ব্যর্থ হবে না।
- Tool বাছার আগে traffic আর ডাটার আকার অনুমান করুন।
- App server stateless রাখুন। শেয়ার করা state DB বা Redis-এ।
- Read cache করুন। ধীর write queue-তে। Read replica-তে কপি করুন।
- প্রতিটি নতুন component একটি failure mode, timeout আর খরচ যোগ করে।
- Trade-off বলুন। নিখুঁত design নেই, সীমার সাথে মেলে এমন design আছে।

**ফ্রি ভিডিও দেখুন:**
- [System design basics for interviews](https://www.youtube.com/results?search_query=system+design+interview+basics)
- [Design a URL shortener](https://www.youtube.com/results?search_query=design+url+shortener+system+design)
- [REST API design best practices](https://www.youtube.com/results?search_query=rest+api+design+best+practices)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): load balancer সুস্থ server-এ request ছড়ায়। একটি server health check-এ ব্যর্থ হলে traffic অন্যগুলোতে যায়।

![অ্যানিমেশন: load balancer, health check আর failover](../images/anim-load-balancer.svg)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-16-1.svg)

---

## সহজ উদাহরণ: একটি short URL খোলা

**ছোট উত্তর:** Redirect পথ ছোট। আগে cache দেখুন, miss হলে তবেই DB পড়ুন, তারপর long URL-এ redirect পাঠান।

**ধাপে ধাপে:**
1. ব্রাউজার `GET /abc123` পাঠায়।
2. CDN বা load balancer একটি সুস্থ app server বাছে।
3. অ্যাপ Redis-এ `short:abc123` চায়।
4. Hit: Redis প্রায় ১ ms-এ long URL দেয়। DB call নেই।
5. Miss: অ্যাপ DB পড়ে, ফল TTL সহ Redis-এ রাখে।
6. অ্যাপ `301 Location: <long URL>` পাঠায়।

```text
GET /abc123 -> Redis GET short:abc123
  hit  -> 301 Location: https://example.com/very/long/page
  miss -> DB SELECT -> Redis SET (TTL 1h) -> 301
```

![চলমান ফ্লো: cache hit আর miss দিয়ে short URL খোলা](../images/anim-bn-16.svg)

**কী হচ্ছে:** Write-এর চেয়ে read অনেক বেশি, তাই cache বেশিরভাগ DB load সরায়।

**কেন হচ্ছে:** TTL cache ছোট রাখে আর পুরোনো link expire হতে দেয়। Redirect পথে external call বা ভারী কাজ নেই।

**ইন্টারভিউ টিপ:** বলুন, "গরম read cache করুন, hot path ছোট রাখুন, আর cold read যেন তখনো কাজ করে।"

![অ্যানিমেশন: সহজ উদাহরণ: একটি short URL খোলা](../images/anim-bn-sec-16-2.svg)

---

## প্রশ্ন ১. System design ইন্টারভিউয়ের উত্তর কীভাবে সাজাবেন?

**ছোট উত্তর:** Requirement স্পষ্ট করুন → মোটামুটি estimate → API আর data model → high-level architecture → কঠিন অংশে deep dive → trade-off আর failure handling।

**বিস্তারিত:**
1. **Requirement (৩–৫ মিনিট):**
   - Functional: মূল কাজ (URL ছোট করা, redirect, analytics)।
   - Non-functional: scale (user, QPS, ডাটা), latency লক্ষ্য, availability, consistency, খরচ।
   - Out of scope: কী ডিজাইন করবেন না বলুন।
2. **Estimate:** read/write অনুপাত, প্রতি সেকেন্ড request (গড় আর peak), বছরে storage, bandwidth।
3. **API:** ৩–৫টি মূল endpoint, request আর response আকারসহ।
4. **Data model:** মূল entity, key, index, ডাটা কীভাবে পড়া হয়।
5. **High-level design:** বাক্স আঁকুন: client, LB, app, cache, DB, queue, worker, storage।
6. **Deep dive:** ইন্টারভিউয়ার মজার অংশ বাছে (hot key, ranking, dedupe, consistency)।
7. **Reliability আর trade-off:** timeout, retry, idempotency, monitoring, আগে কী ভাঙবে।

**সিনিয়র উত্তর:** ভালো প্রশ্ন করেন, সংখ্যা লেখেন, অনুমান বলেন, আর লক্ষ্য মেটানো সবচেয়ে সহজ design বাছেন।

![অ্যানিমেশন: প্রশ্ন ১. System design ইন্টারভিউয়ের উত্তর কীভাবে সাজাবেন?](../images/anim-bn-sec-16-3.svg)

---

## প্রশ্ন ২. Capacity estimate কীভাবে করবেন?

**ছোট উত্তর:** গোল সংখ্যা আর ১০-এর ঘাত ব্যবহার করুন। গড় QPS ≈ দৈনিক active user × প্রতি user-এর কাজ / 86,400। Peak গড়ের ২–৫ গুণ। Storage = দিনে row × row আকার × retention।

**বিস্তারিত:**
- উদাহরণ: ১ কোটি DAU, প্রতি user দিনে ৫ read আর ০.৫ write।
  - Read: ৫ কোটি/দিন ÷ 86,400 ≈ ৫৮০ QPS গড়; peak ≈ ২,০০০ QPS।
  - Write: ৫০ লাখ/দিন ≈ ৬০ QPS গড়; peak ≈ ২০০ QPS।
- Storage: ৫০ লাখ row/দিন × ৫০০ byte ≈ ২.৫ GB/দিন → index আর replica ছাড়া ~১ TB/বছর। Index ৩০–১০০% যোগ করতে পারে।
- Bandwidth: peak QPS × গড় response আকার (যেমন ২,০০০ × ২০ KB = ৪০ MB/s)।
- অনুমান জোরে বলুন। ইন্টারভিউয়ার পদ্ধতি দেখে, নিখুঁত সংখ্যা নয়।
- Estimate দিয়ে বাছুন: indexed আর cached query হলে একটি Postgres হাজারো QPS সামলায়। ছোট scale-এ sharding প্রায়ই দরকার হয় না।

![অ্যানিমেশন: প্রশ্ন ২. Capacity estimate কীভাবে করবেন?](../images/anim-bn-sec-16-4.svg)

---

## প্রশ্ন ৩. Application layer কীভাবে scale করবেন?

**ছোট উত্তর:** App instance stateless করুন আর load balancer-এর পেছনে কয়েকটি চালান। Session Redis বা cookie-তে, ফাইল object storage-এ, in-memory state শেয়ার করবেন না। তারপর instance বাড়িয়ে horizontal scale।

**বিস্তারিত:**
- Stateless app নিয়ম:
  - Local session নেই, local upload নেই, এক instance ধরে নেওয়া in-memory cache নেই।
  - Background job idempotent আর যেকোনো worker-এ চলতে পারে।
  - Config env var বা config service থেকে।
- Load balancer: HTTP-তে L7 (routing, TLS, retry, health check)। Health check খারাপ instance সরায়।
- Autoscaling signal: CPU, request rate, queue depth, latency। দ্রুত বাড়ান, ধীরে কমান যাতে flapping না হয়।
- Sticky session সতর্কতার চিহ্ন। দরকার হলে session state শেয়ার করা store-এ।
- Deployment: readiness check আর graceful shutdown সহ rolling update। পুরোনো আর নতুন version compatible রাখুন।
- Single point of failure: LB, DB, Redis। Managed HA বা replica।

![অ্যানিমেশন: প্রশ্ন ৩. Application layer কীভাবে scale করবেন?](../images/anim-bn-sec-16-5.svg)

---

## প্রশ্ন ৪. Caching কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** যে ডাটা ঘন ঘন পড়া হয় আর কম বদলায় তা cache করুন। TTL সহ cache-aside আর write-এ স্পষ্ট invalidation। Stampede, hot key আর পুরোনো ডাটা দেখুন। Cache গতির জন্য, সঠিকতার জন্য নয়।

**বিস্তারিত:**
- প্যাটার্ন: cache পড়ুন → miss → DB পড়ুন → TTL সহ cache লিখুন।
- Invalidation: DB write-এর পরে key মুছুন বা আপডেট করুন। জটিল update-এ version key (`product:42:v7`)।
- TTL: jitter দিন, যাতে সব key একসাথে expire না হয়।
- Stampede: অনেক request একসাথে miss করে DB-তে পড়ে। Lock (`SET NX`), single-flight, বা stale-while-revalidate।
- Hot key: একটি key-তে বিশাল traffic (celebrity post)। Local cache, random suffix দিয়ে key ভাগ, বা মান replicate।
- Cache করবেন না: user key ছাড়া private ডাটা, permission-নির্ভর response, বা অবশ্যই তাজা ডাটা (balance)।
- Static asset আর public GET response-এ CDN। Content hash বা purge API দিয়ে invalidate।
- Hit rate আর cache latency মাপুন। ৪০% hit rate-এর cache অল্প লাভে জটিলতা বাড়ায়।

![অ্যানিমেশন: প্রশ্ন ৪. Caching কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-16-6.svg)

---

## প্রশ্ন ৫. Database কীভাবে scale করবেন?

**ছোট উত্তর:** ক্রমে: index আর ভালো query → connection pooling → caching → read replica → partitioning আর archiving → শেষে sharding। Write scaling read scaling-এর চেয়ে অনেক কঠিন।

**বিস্তারিত:**
- **Index আর query:** N+1 ঠিক করুন, সঠিক composite index দিন, চওড়া scan এড়ান, paginate করুন।
- **Pooling:** PgBouncer বা সঠিক মাপের app pool। বেশি connection Postgres নামিয়ে দিতে পারে।
- **Read replica:** শুধু read query সেখানে পাঠান। সাম্প্রতিক update-এ read-your-writes দিয়ে replication lag সামলান।
- **Partitioning:** event/log-এ সময়ভিত্তিক partition; পুরোনো partition drop করে দ্রুত মুছুন।
- **Archiving:** cold ডাটা hot table থেকে সরান।
- **Sharding:** tenant/user দিয়ে ভাগ। Routing layer, cross-shard query কৌশল, resharding plan দরকার। Single-node সীমা সত্যিই এলে তবেই।
- **Write pattern:** write batch করুন, queue করুন, hot counter এড়ান (sharded counter বা Redis)।
- **Multi-region:** failover সহ active-passive active-active-র চেয়ে সহজ। Active-active-তে conflict handling দরকার।

![অ্যানিমেশন: প্রশ্ন ৫. Database কীভাবে scale করবেন?](../images/anim-bn-sec-16-7.svg)

---

## প্রশ্ন ৬. Queue আর async processing কখন আর কীভাবে?

**ছোট উত্তর:** ধীর কাজ request path থেকে সরাতে আর traffic spike সামলাতে queue। API message লিখে দ্রুত ফেরে। Worker retry আর idempotency দিয়ে প্রসেস করে। ব্যর্থতায় dead-letter queue।

**বিস্তারিত:**
- ভালো প্রার্থী: email, notification, export, image/video processing, webhook, third-party sync, analytics।
- Flow: API → DB transaction (job row বা outbox সেভ) → publish → queue → worker → state আপডেট।
- Delivery সাধারণত at-least-once। Unique job বা business key দিয়ে consumer idempotent করুন।
- Retry: jitter সহ exponential backoff, সর্বোচ্চ চেষ্টা, তারপর dead-letter queue সাথে alert আর replay tool।
- Visibility timeout: লম্বা job-এ heartbeat বা lease extension, নাহলে message দুবার যায়।
- Backpressure: queue বাড়লে depth আর age-এ alert। দিনের পর দিন বাড়তে দেবেন না।
- Ordering: দরকার হলে key (user_id, order_id) দিয়ে partition। Global order ধরে নেবেন না।
- Duplicate suppression: consumer-এ unique constraint বা idempotency table।

![অ্যানিমেশন: প্রশ্ন ৬. Queue আর async processing কখন আর কীভাবে?](../images/anim-bn-sec-16-8.svg)

---

## প্রশ্ন ৭. ভালো REST API design কী?

**ছোট উত্তর:** Resource-এ noun আর action-এ HTTP method। সঠিক status code। API version করুন। Input validate করুন। Cursor pagination। Unsafe retry-তে idempotency key। Error সামঞ্জস্যপূর্ণ আর documented।

**বিস্তারিত:**
```http
GET    /v1/orders?cursor=abc&limit=20
POST   /v1/orders            Idempotency-Key: 7f3c...
GET    /v1/orders/{id}
PATCH  /v1/orders/{id}       (partial update)
DELETE /v1/orders/{id}
```
- Status code: 200/201/204 সফল; 400 bad request; 401 unauthenticated; 403 forbidden; 404 not found; 409 conflict; 422 validation; 429 rate limit; 500/503 server side।
- Error: স্থির আকার `{"error": {"code": "...", "message": "...", "details": [...]}}`।
- Validation: অজানা field বাতিল করুন বা আচরণ document করুন। Body size limit।
- Filtering/sorting: field নাম allowlist করুন। কাঁচা SQL fragment দেবেন না।
- Versioning: URL path (`/v1`) সহজ আর দৃশ্যমান। Deprecation window-এ পুরোনো version রাখুন।
- Idempotency: `POST` retry-তে response সহ idempotency key রাখুন। Retry-তে একই response।
- Rate limit: `Retry-After` আর rate limit header সহ 429।
- Doc: code থেকে OpenAPI বা sync রাখুন। Contract টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ৭. ভালো REST API design কী?](../images/anim-bn-sec-16-9.svg)

---

## প্রশ্ন ৮. Idempotency, outbox আর saga এক উত্তরে ব্যাখ্যা করুন।

**ছোট উত্তর:** Idempotency retry নিরাপদ করে। Outbox pattern DB write আর message publish atomic করে। Saga local transaction আর compensation দিয়ে multi-service কাজ সমন্বয় করে।

**বিস্তারিত:**
- **Idempotency:** client unique key পাঠায়। Server key → result রাখে। একই key-তে retry সেভ করা ফল দেয়, কাজ আবার করে না। Payment আর queue consumer-এ অপরিহার্য।
- **Outbox:** এক DB transaction-এ business row আর `outbox` row লিখুন। Relay নতুন outbox row পড়ে Kafka/SQS-এ publish করে। Dual-write সমস্যা (DB commit, publish ব্যর্থ, বা উল্টো) সমাধান করে।
- **Saga:** distributed transaction-কে local transaction-এ ভাগ করুন। প্রতি ধাপে compensating action। Choreography (event) বা orchestration (coordinator)। উদাহরণ: order বানান → stock reserve → card charge; charge ব্যর্থ হলে stock ছাড়ুন আর order বাতিল।
- Saga কাজ করলে service-এর মধ্যে distributed lock আর two-phase commit এড়ান। প্রতিটি ধাপ retry-যোগ্য করুন।
- State transition স্পষ্ট রাখুন, যাতে crash-এর পরে সিস্টেম recover করতে পারে।

![অ্যানিমেশন: প্রশ্ন ৮. Idempotency, outbox আর saga এক উত্তরে ব্যাখ্যা করুন।](../images/anim-bn-sec-16-10.svg)

---

## প্রশ্ন ৯. প্রথম দিন থেকেই observability আর reliability কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** "সুস্থ" মানে কী ঠিক করুন (SLO)। Metric, structured log আর trace দিন। Timeout, সীমিত retry, circuit breaker আর rate limit। Graceful degradation আর মানুষ যে alert-এ কাজ করতে পারে তা পরিকল্পনা করুন।

**বিস্তারিত:**
- SLO: যেমন ৩০ দিনে ৯৯.৯% redirect ১০০ ms-এর নিচে সফল। Error budget reliability কাজের সীমা ঠিক করে।
- Metric: request rate, error rate, latency percentile, saturation (CPU, memory, DB connection, queue depth)।
- Log: request/trace ID, user বা tenant ID (private হলে hash), route, status, duration সহ JSON।
- Trace: API → DB → queue → worker জুড়ে এক trace। ধীর hop খুঁজুন।
- Timeout: প্রতিটি call-এ। Gateway timeout > service timeout > dependency timeout।
- Retry: শুধু idempotent call, backoff আর jitter, cap আর budget সহ। Overload-এ retry খারাপ করে।
- Circuit breaker: dependency ডাউন হলে দ্রুত fail; cool-down-এর পরে probe।
- Graceful degradation: cached ডাটা দিন, অগুরুত্বপূর্ণ feature লুকান, write queue করুন, `Retry-After` সহ 503।
- Runbook: প্রতিটি alert কী দেখবেন আর কীভাবে প্রশমন করবেন তার লিংক দেয়।

![অ্যানিমেশন: প্রশ্ন ৯. প্রথম দিন থেকেই observability আর reliability কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-16-11.svg)

---

## প্রশ্ন ১০. URL shortener ডিজাইন করুন। ধাপে ধাপে বলুন।

**উত্তরের গঠন:**
1. **Requirement:** short link বানানো, redirect, মৌলিক click count। Read-heavy (১০০:১)। কম latency redirect। ডিফল্টে link expire হয় না।
2. **Estimate:** মাসে ১০ কোটি নতুন link, মাসে ১ হাজার কোটি redirect। Write ≈ ৪০ QPS, read ≈ ৪,০০০ QPS গড়, peak ≈ ১২,০০০ QPS।
3. **API:**
   - `POST /v1/links {long_url, custom_alias?} → {short_url}`
   - `GET /{code} → 301/302 Location: long_url`
   - `GET /v1/links/{code}/stats`
4. **Code generation:** counter-এর Base62 বা random ৬–৭ অক্ষর। Random-এ uniqueness check বা unique index দরকার। Base62(7) ≈ ৩.৫ ট্রিলিয়ন code।
5. **Data model:** `links(code PK, long_url, owner_id, created_at, expires_at)`, `clicks(link_id, ts, ...)` বা aggregate counter।
6. **Read path:** code → URL-এ CDN/cache (Redis)। Miss হলে primary key দিয়ে DB। 302 বনাম 301: 301 ব্রাউজার cache করে (কম analytics), 302 tracking দেয়।
7. **Write path:** unique constraint দিয়ে insert; conflict-এ নতুন code retry বা custom alias-এ 409।
8. **Analytics:** প্রতি redirect-এ DB counter আপডেট করবেন না। Click event queue-তে পাঠিয়ে async aggregate করুন।
9. **Scale:** stateless redirect service, hot link-এ Redis cache, read replica, দরকারে sharded counter। দ্রুত redirect-এ multi-region read replica।
10. **Abuse:** creation rate limit, ক্ষতিকর URL check, দরকারে preview bot ব্লক।

![অ্যানিমেশন: প্রশ্ন ১০. URL shortener ডিজাইন করুন। ধাপে ধাপে বলুন।](../images/anim-bn-sec-16-12.svg)

---

## প্রশ্ন ১১. Rate limiter ডিজাইন করুন। কোন algorithm, কোথায় চলে?

**উত্তরের গঠন:**
1. **লক্ষ্য:** প্রতি key (user, API key, IP)-তে window-এ request সীমিত। `Retry-After` আর বাকি quota header সহ 429।
2. **Algorithm:**
   - Fixed window: সহজ, window প্রান্তে burst দেয়।
   - Sliding window log: নিখুঁত, বেশি memory।
   - Sliding window counter: ভালো ভারসাম্য।
   - Token bucket: bucket size পর্যন্ত burst, স্থির হারে refill। সাধারণ পছন্দ।
3. **Storage:** Redis-এ atomic Lua script বা `INCR` + `EXPIRE`। Key: `rl:{route}:{identity}:{window}`।
4. **স্থান:** সস্তা সুরক্ষায় edge (Nginx/API gateway); per-tenant business limit-এ service-এর ভেতরে। দুটোই ঠিক।
5. **Redis ডাউন:** fail open (allow, log) বা fail closed (block) ঝুঁকি অনুযায়ী। Abuse protection-এ fail open সাধারণ; paid quota-তে fail closed বা local fallback।
6. **Multi-region:** প্রতি region Redis অল্প সময় overshoot দেয়। নিখুঁত global limit-এ central store বা coordination।
7. **টেস্ট:** burst, window প্রান্ত, clock skew, অনেক key, Redis latency।

![অ্যানিমেশন: প্রশ্ন ১১. Rate limiter ডিজাইন করুন। কোন algorithm, কোথায় চলে?](../images/anim-bn-sec-16-13.svg)

---

## প্রশ্ন ১২. Scenario: flash sale-এ ১০০ item-এর জন্য ১০,০০০ request। Overselling আর crash কীভাবে ঠেকাবেন?

**উত্তরের গঠন:**
1. **Oversell ঠেকানো:** অ্যাপে stock পড়ে stock লিখবেন না। Atomic DB update:
```sql
UPDATE products SET stock = stock - 1
WHERE id = $1 AND stock > 0
RETURNING stock;
```
   শূন্য row আপডেট মানে sold out। বা Redis-এ Lua script দিয়ে reserve, তারপর DB-তে confirm।
2. **Demand collapse:** purchase request queue করে ক্রমে প্রসেস করুন; "আপনি লাইনে আছেন" poll বা push দিয়ে জানান। Queue বা virtual waiting room দিয়ে buffer।
3. **Read cache:** product page আর stock display cache/CDN থেকে। প্রতি page view-এ DB-তে যাবেন না।
4. **Per-user rate limit:** একবারে একটি purchase attempt, প্রতি checkout-এ idempotency key।
5. **DB রক্ষা:** connection pool limit, statement timeout, deadlock-এ retry, external call ছাড়া ছোট transaction।
6. **Reserve, তারপর pay:** expiry সহ stock hold (যেমন ১০ মিনিট)। Payment শেষ না হলে hold ছাড়ুন। Payment provider-এর অপেক্ষায় লম্বা lock এড়ায়।
7. **Degrade:** recommendation, analytics, অগুরুত্বপূর্ণ feature বন্ধ। ভেঙে পড়ার বদলে 429/503 দিয়ে load shed।
8. **পরে:** queue metric replay, order বনাম stock গুনুন, duplicate order দেখুন। পরের sale-এর আগে load test।

![অ্যানিমেশন: প্রশ্ন ১২. Scenario: flash sale-এ ১০০ item-এর জন্য ১০,০০০ request। Overselling আ](../images/anim-bn-sec-16-14.svg)

---

## প্রশ্ন ১৩. Rate limiter কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** user, API key, বা IP দিয়ে key করা token bucket বা sliding-window counter। Redis-এ counter রাখুন আর Lua script দিয়ে atomic আপডেট। `Retry-After` সহ 429 দিন, আর limiter fail open না closed তা ঠিক করুন।

**বিস্তারিত:**
- Token bucket bucket size পর্যন্ত burst দেয় আর স্থির হারে refill করে। Sliding window counter সহজ আর বেশিরভাগ API-তে যথেষ্ট ন্যায্য।
- Fixed window-তে প্রান্ত burst: ০:৫৯-এ ১০০ আর ১:০০-এ ১০০, ১০০/min limit পাস করে।
- Per-route আর per-user key, সাথে service রক্ষায় global limit।
- Atomic Redis script read আর increment-এর race ঠেকায়। পুরোনো key expire করতে TTL দিন।
- `429 Too Many Requests` সাথে `Retry-After` আর rate-limit header।
- Redis ডাউন হলে fail-open (traffic allow, overload ঝুঁকি) বা fail-closed (traffic block, outage ঝুঁকি) বাছুন। Business-এর সাথে মেলান।
- Gateway বা middleware-এ প্রয়োগ করুন, প্রতি handler-এ নয়। Burst traffic দিয়ে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৩. Rate limiter কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-16-15.svg)

---

## প্রশ্ন ১৪. CDN কী, আর global অ্যাপ কীভাবে দ্রুত করে?

**ছোট উত্তর:** CDN হলো ইউজারের কাছের edge server-এর নেটওয়ার্ক। Edge server static ফাইল আর মাঝে মাঝে API response cache করে, তাই request অল্প দূরত্ব পাড়ি দেয়, origin server পর্যন্ত যায় না।

**উদাহরণ:** ঢাকার ইউজার `app.js` চায়। ঢাকা edge-এ cached কপি আছে, প্রায় ২০ ms-এ উত্তর দেয়। CDN ছাড়া request US origin-এ যায়, প্রায় ২০০ ms লাগে।

**বিস্তারিত:**
- Hash করা static ফাইল দীর্ঘ সময় cache করুন: `Cache-Control: public, max-age=31536000, immutable`।
- HTML আর API response-এ ছোট TTL, `stale-while-revalidate`, বা deploy-এর পরে purge।
- ব্যক্তিগত response edge-এ cache করবেন না। Cookie, auth header আর `Vary` দেখুন।
- Cache key সাধারণত host + path + query। নিরাপদ হলে তবেই tracking param বাদ দিন।
- CDN edge-এ TLS termination, DDoS সুরক্ষা আর WAF নিয়মও দেয়।
- ঝুঁকি পুরোনো কনটেন্ট। ফাইল নাম version করুন আর purge পথ প্রস্তুত রাখুন।

![অ্যানিমেশন: প্রশ্ন ১৪. CDN কী, আর global অ্যাপ কীভাবে দ্রুত করে?](../images/anim-bn-sec-16-16.svg)

---

## প্রশ্ন ১৫. Vertical বনাম horizontal scaling?

**ছোট উত্তর:** Vertical scaling এক মেশিন বড় করে: বেশি CPU, memory, disk। Horizontal scaling আরও মেশিন যোগ করে। Vertical সহজ আর সীমা আছে। Horizontal-এ stateless service আর load balancer দরকার।

**উদাহরণ:** DB ধীর, তাই বড় plan-এ নিলেন (vertical)। Web traffic বাড়ল, তাই load balancer-এর পেছনে তিনটি app server যোগ করলেন (horizontal)।

**বিস্তারিত:**
- Vertical: code বদল নেই, একটি failure point, কঠিন সর্বোচ্চ সীমা। উপরে খরচ দ্রুত বাড়ে।
- Horizontal: high availability আর elastic capacity দেয়। Redis-এ শেয়ার করা session, কেন্দ্রীয় log, local upload নেই দরকার।
- Read replica দিয়ে read scale করুন। Write scaling-এ sharding, যা অনেক জটিলতা যোগ করে।
- CPU, latency, বা queue depth-এ autoscale। হঠাৎ spike-এ সর্বনিম্ন instance সংখ্যা দিন।
- সহজে শুরু করুন। মাপা সীমা দরকার হলে তবেই scale out।
- ইন্টারভিউতে trade-off বলুন। Vertical সময় কেনে। Horizontal capacity আর uptime কেনে।

![অ্যানিমেশন: প্রশ্ন ১৫. Vertical বনাম horizontal scaling?](../images/anim-bn-sec-16-17.svg)

---

## প্রশ্ন ১৬. সহজ notification system কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** Request নিন, সেভ করুন, queue করুন। Worker email, push, বা SMS দিয়ে retry সহ পাঠায়। Status ট্র্যাক করুন, user preference মানুন, deduplicate করুন, rate limit করুন, template ব্যবহার করুন।

**উদাহরণ:** `OrderPaid` event এল। API user preference দেখে `pending` notification row লেখে। Job publish করে। Worker email provider ডাকে। ব্যর্থ হলে backoff দিয়ে retry, তারপর `failed` আর alert।

**বিস্তারিত:**
- Request path-এ notification পাঠাবেন না। মূল কাজ commit-এর পরে queue করুন।
- প্রতি channel-এর নিজের limit, খরচ, failure mode। Channel অনুযায়ী worker আলাদা।
- প্রতি event, user, channel-এ idempotency key দিয়ে duplicate send ঠেকান।
- Audit-এ rendered payload আর provider response রাখুন।
- Queue করার আগে quiet hours, unsubscribe, preference মানুন।
- Queue lag, send rate, bounce rate, failure rate মনিটর করুন।

![অ্যানিমেশন: প্রশ্ন ১৬. সহজ notification system কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-16-18.svg)

---

## প্রশ্ন ১৭. Single point of failure কী, আর কীভাবে সরাবেন?

**ছোট উত্তর:** Single point of failure (SPOF) হলো এমন component যার ব্যর্থতা পুরো সিস্টেম থামায়। যেমন একটি server, DB, disk, DNS provider, region। Redundancy, failover, health check আর backup দিয়ে সরান।

**উদাহরণ:** একটি app server হয় দুই zone-এ দুটি server, load balancer-এর পেছনে। একটি DB-তে standby replica, স্বয়ংক্রিয় failover। একটি disk-এ backup আর RAID।

**বিস্তারিত:**
- Redundancy স্বাধীন হতে হবে: আলাদা zone, power, network path।
- Backup high availability নয়। Failover আর টেস্ট করা recovery-ও দরকার।
- Load balancer, DNS, শেয়ার করা Redis ভুলে গেলে SPOF হতে পারে।
- ইচ্ছা করে failover টেস্ট করুন। টেস্ট না করা standby অনুমান।
- ডায়াগ্রামের প্রতিটি বাক্সে জিজ্ঞাসা করুন "এটা এখন মরে গেলে কী হবে?"
- বেশি redundancy খরচ বাড়ায়। Business দরকারের সাথে সুরক্ষা মেলান।

![অ্যানিমেশন: প্রশ্ন ১৭. Single point of failure কী, আর কীভাবে সরাবেন?](../images/anim-bn-sec-16-19.svg)

---

## প্রশ্ন ১৮. Redis দিয়ে leaderboard কীভাবে বানাবেন?

**ছোট উত্তর:** প্রতি board-এ Redis sorted set। `ZADD` score যোগ করে, `ZREVRANGE` উপরের player দেয়, `ZREVRANK` একজন player-এর rank দেয়। এগুলো দ্রুত, O(log N)।

**উদাহরণ:**
```redis
ZADD leaderboard 1200 player:42
ZINCRBY leaderboard 50 player:42
ZREVRANGE leaderboard 0 9 WITHSCORES   # top 10
ZREVRANK leaderboard player:42         # 0-based rank
```

**বিস্তারিত:**
- সমান score member নাম (`player:42`) অনুযায়ী সাজে, তাই tie স্থির।
- কোটি player memory-তে ধরে। প্রতি season, region, বা game mode-এ আলাদা set সহজ।
- Redis cache। Persistence ছাড়া restart হলে DB থেকে board আবার বানান।
- একই সাথে বা async-এ DB আপডেট করুন। Redis score-এর একমাত্র কপি নয়।
- প্রতি board-এ আলাদা key আর পুরোনো season-এ expiry।
- বিশাল set-এ memory দেখুন আর পুরো set scan এড়ান।

![অ্যানিমেশন: প্রশ্ন ১৮. Redis দিয়ে leaderboard কীভাবে বানাবেন?](../images/anim-bn-sec-16-20.svg)

---

## অতিরিক্ত প্রশ্ন ১: CAP theorem কী, আর বাস্তবে কীভাবে কাজে লাগে?

**ছোট উত্তর:** নেটওয়ার্ক partition-এর সময় distributed system Consistency আর Availability দুটোই দিতে পারে না। Partition-tolerant সিস্টেমকে CP (consistency) বা AP (availability) বাছতে হয়। বাস্তবে partition বিরল, তাই latency আর consistency-র trade-off বেশি গুরুত্বপূর্ণ (PACELC)।

**বিস্তারিত:**
- CP: partition-এ কিছু request ব্যর্থ করে হলেও সঠিক ডাটা (bank ledger)।
- AP: partition-এ পুরোনো ডাটা দিলেও উত্তর দেয় (social feed, cache)।
- "Strong consistency" মানে সব node একই ডাটা দেখে; eventual consistency মানে কিছুক্ষণ পরে মেলে।
- Business requirement দেখে বাছুন, ফ্যাশন নয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: CAP theorem কী, আর বাস্তবে কীভাবে কাজে লাগে?](../images/anim-bn-sec-16-21.svg)

---

## অতিরিক্ত প্রশ্ন ২: Hot key সমস্যা কীভাবে ঠিক করবেন?

**ছোট উত্তর:** একটি key-তে অতিরিক্ত traffic (celebrity post, flash sale item) এক server বা shard-কে চাপে ফেলে। Local cache, key ভাগ (random suffix), read replica, বা value replicate করে ঠিক করুন।

**বিস্তারিত:**
- Local in-memory cache দিয়ে Redis-এর উপর চাপ কমান (ছোট TTL)।
- Key-কে N ভাগে (`hot:1`..`hot:N`) ভাগ করে random বাছুন।
- Write-heavy hot counter-এ sharded counter ব্যবহার করুন।
- CDN-এ public response cache করুন।
- Traffic pattern মাপুন; শুধু hit rate দেখলে hot key ধরা পড়ে না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Hot key সমস্যা কীভাবে ঠিক করবেন?](../images/anim-bn-sec-16-22.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Back-of-the-envelope estimate-এ সাধারণ সংখ্যা কী?

**ছোট উত্তর:** দিনে ৮৬,৪০০ সেকেন্ড (~১০^৫)। ১ মিলিয়ন/দিন ≈ ১২ QPS। ১০ মিলিয়ন/দিন ≈ ১২০ QPS। ১ বিলিয়ন/দিন ≈ ১২,০০০ QPS। Peak গড়ের ২–৫ গুণ।

**বিস্তারিত:**
- ১ KB × ১ কোটি = ১০ GB।
- ১ মিলিয়ন row × ১ KB = ১ GB।
- SSD random read ~০.১ ms, network round trip একই datacenter ~০.৫ ms, cross-region ~৫০–১৫০ ms।
- এই সংখ্যাগুলো মনে রাখলে ইন্টারভিউতে দ্রুত estimate করা যায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Back-of-the-envelope estimate-এ সাধারণ সংখ্যা কী?](../images/anim-bn-sec-16-23.svg)

---

## Scenario প্রশ্ন

**"Traffic হঠাৎ ১০ গুণ, DB CPU ১০০%।"**
- Read হলে cache/CDN চালু করুন, read replica-তে পাঠান।
- Write হলে queue-তে নিন, batch করুন।
- Rate limit দিয়ে অগুরুত্বপূর্ণ traffic কমান।
- ধীর query আর N+1 ঠিক করুন।

**"Queue দিন দিন বাড়ছে।"**
- Worker সংখ্যা বা গতি বাড়ান।
- Poison message / retry storm দেখুন।
- Consumer error log আর processing time মাপুন।
- Backpressure দিয়ে producer-কে ধীর করুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-16-24.svg)

---

## দ্রুত রিভিশন: System design-এর সেরা ১০ প্রশ্ন

1. উত্তর গঠন: requirement, estimate, API, data, design, deep dive
2. Back-of-envelope QPS আর storage
3. Stateless app layer আর autoscaling
4. Caching: cache-aside, TTL, stampede, hot key
5. DB scaling ক্রম: index, replica, partitioning, sharding
6. Queue: at-least-once, idempotency, DLQ
7. REST API design আর pagination
8. Idempotency, outbox, saga
9. Observability, timeout, retry, degradation
10. URL shortener, rate limiter, flash sale

![অ্যানিমেশন: দ্রুত রিভিশন: System design-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-16-25.svg)
