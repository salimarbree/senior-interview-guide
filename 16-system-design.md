# 16. System Design and API Design for Senior Roles

![A simple scalable web architecture](images/system-design-basic.png)

## In simple words

- A design answer starts with questions: who uses it, what must it do, what can be slow, what must never fail.
- Estimate traffic and data size before you pick tools.
- Keep app servers stateless. Put shared state in a database or Redis.
- Cache reads. Queue slow writes. Copy reads to replicas.
- Every new component adds a failure mode, a timeout, and a cost.
- Name the trade-off. There is no perfect design, only a fit for the limits.

**Watch free videos:**
- [System design basics for interviews](https://www.youtube.com/results?search_query=system+design+interview+basics)
- [Design a URL shortener](https://www.youtube.com/results?search_query=design+url+shortener+system+design)
- [REST API design best practices](https://www.youtube.com/results?search_query=rest+api+design+best+practices)

**Animation** (it loops by itself): a load balancer spreads requests over healthy servers. When one server fails its health check, traffic moves to the others.

![Animated: load balancer, health check, and failover](images/anim-load-balancer.svg)

![Animated: In simple words](images/anim-sec-16-1.svg)

---

## Easy example: Open a short URL

**Short answer:** The redirect path is short. Check the cache first, read the database only on a miss, then send a redirect to the long URL.

**Step-by-step flow:**
1. The browser sends `GET /abc123`.
2. A CDN or load balancer picks a healthy app server.
3. The app asks Redis for `short:abc123`.
4. Hit: Redis returns the long URL in about 1 ms. No database call.
5. Miss: the app reads the database, stores the result in Redis with a TTL.
6. The app sends `301 Location: <long URL>`.

```text
GET /abc123 -> Redis GET short:abc123
  hit  -> 301 Location: https://example.com/very/long/page
  miss -> DB SELECT -> Redis SET (TTL 1h) -> 301
```

![Animated flow: open a short URL with cache hit and miss](images/anim-easy-16.svg)

**Why it works:**
- Reads are much more common than writes, so a cache removes most database load.
- A TTL keeps the cache small and lets old links expire.
- The redirect path has no external calls and no heavy work.
- In an interview: "Cache hot reads, keep the hot path short, and make cold reads still work."

![Animated: Easy example: Open a short URL](images/anim-sec-16-18.svg)

---

## Q1. How do you structure a system design interview answer?

**Short answer:** Clarify requirements → rough estimates → API and data model → high-level architecture → deep dive on the hard part → trade-offs and failure handling.

**Deep dive:**
1. **Requirements (3 to 5 minutes):**
   - Functional: core actions (shorten URL, redirect, analytics).
   - Non-functional: scale (users, QPS, data size), latency target, availability, consistency, cost.
   - Out of scope: say what you will not design.
2. **Estimates:** read/write ratio, requests per second (average and peak), storage per year, bandwidth.
3. **API:** 3 to 5 key endpoints with request and response shapes.
4. **Data model:** main entities, keys, indexes, how data is accessed.
5. **High-level design:** draw the boxes: client, LB, app, cache, DB, queue, workers, storage.
6. **Deep dive:** the interviewer picks the interesting part (hot keys, ranking, dedupe, consistency).
7. **Reliability and trade-offs:** timeouts, retries, idempotency, monitoring, what breaks first.

**What a senior answer adds:** You ask good questions, write numbers, state assumptions, and choose the simplest design that meets the target.

![Animated: Q1. How do you structure a system design interview answer?](images/anim-sec-16-2.svg)

---

## Q2. How do you make capacity estimates?

**Short answer:** Use round numbers and powers of ten. Average QPS ≈ daily active users × actions per user / 86,400. Peak is 2 to 5 times average. Storage = rows per day × row size × retention.

**Deep dive:**
- Example: 10 million DAU, 5 reads and 0.5 writes per user per day.
  - Reads: 50M/day ÷ 86,400 ≈ 580 QPS average; peak ≈ 2,000 QPS.
  - Writes: 5M/day ≈ 60 QPS average; peak ≈ 200 QPS.
- Storage: 5M rows/day × 500 bytes ≈ 2.5 GB/day → ~1 TB/year before indexes and replicas. Indexes can add 30 to 100%.
- Bandwidth: peak QPS × average response size (e.g., 2,000 × 20 KB = 40 MB/s).
- Say the assumptions out loud. Interviewers care about the method, not exact numbers.
- Use estimates to choose: one Postgres handles thousands of QPS if queries are indexed and cached. You rarely need sharding at small scale.

![Animated: Q2. How do you make capacity estimates?](images/anim-sec-16-3.svg)

---

## Q3. How do you scale the application layer?

**Short answer:** Make app instances stateless and run several behind a load balancer. Store sessions in Redis or cookies, files in object storage, and share no in-memory state. Then scale horizontally by adding instances.

**Deep dive:**
- Stateless app rules:
  - No local sessions, no local uploads, no in-memory caches that assume one instance.
  - Background jobs are idempotent and can run on any worker.
  - Configuration comes from env vars or a config service.
- Load balancer: L7 for HTTP (routing, TLS, retries, health checks). Health checks remove bad instances.
- Autoscaling signals: CPU, request rate, queue depth, latency. Scale up fast, scale down slowly to avoid flapping.
- Sticky sessions are a warning sign. If you need them, store session state in a shared store.
- Deployment: rolling updates with readiness checks and graceful shutdown. Keep old and new versions compatible.
- Single points of failure: LB, database, Redis. Use managed HA options or replicas.

![Animated: Q3. How do you scale the application layer?](images/anim-sec-16-4.svg)

---

## Q4. How do you design caching?

**Short answer:** Cache data that is read often and changes rarely. Use cache-aside with TTL plus explicit invalidation on writes. Watch for stampede, hot keys, and stale data. Cache is for speed, not correctness.

**Deep dive:**
- Pattern: read cache → miss → read DB → write cache with TTL.
- Invalidation: delete or update the key after a DB write. Version keys (`product:42:v7`) when updates are complex.
- TTL: add jitter so keys do not all expire at once.
- Stampede: many requests miss at the same time and hit the DB. Fix with a lock (`SET NX`), single-flight, or stale-while-revalidate.
- Hot key: one key gets huge traffic (a celebrity post). Add a local cache, split the key with random suffixes, or replicate the value.
- Do not cache: private data without a user key, permissions-sensitive responses, or data that must be fresh (balances).
- CDN for static assets and public GET responses. Invalidate by content hash or purge API.
- Measure hit rate and cache latency. A cache with a 40% hit rate adds complexity for little gain.

![Animated: Q4. How do you design caching?](images/anim-sec-16-5.svg)

---

## Q5. How do you scale the database?

**Short answer:** In order: indexes and better queries → connection pooling → caching → read replicas → partitioning and archiving → sharding last. Write scaling is much harder than read scaling.

**Deep dive:**
- **Indexes and queries:** fix N+1, add the right composite indexes, avoid wide scans, paginate.
- **Pooling:** PgBouncer or app pools sized correctly. Too many connections can bring down Postgres.
- **Read replicas:** route read-only queries there. Handle replication lag with read-your-writes for recent updates.
- **Partitioning:** time-based partitions for events/logs; drop old partitions to delete fast.
- **Archiving:** move cold data out of the hot table.
- **Sharding:** split by tenant/user. Needs a routing layer, cross-shard query strategy, and a plan for resharding. Only after single-node limits are real.
- **Write patterns:** batch writes, queue writes, avoid hot counters (use sharded counters or Redis).
- **Multi-region:** active-passive with failover is simpler than active-active. Active-active needs conflict handling.

![Animated: Q5. How do you scale the database?](images/anim-sec-16-6.svg)

---

## Q6. When and how do you use queues and async processing?

**Short answer:** Use a queue to move slow work off the request path and to absorb traffic spikes. The API writes a message and returns fast. Workers process it with retries and idempotency. Add a dead-letter queue for failures.

**Deep dive:**
- Good candidates: emails, notifications, exports, image/video processing, webhooks, third-party sync, analytics.
- Flow: API → DB transaction (save job row or outbox) → publish → queue → workers → update state.
- Delivery is usually at-least-once. Make consumers idempotent with a unique job or business key.
- Retries: exponential backoff with jitter, max attempts, then dead-letter queue with an alert and a replay tool.
- Visibility timeout: long jobs need heartbeats or lease extension, or the message gets delivered twice.
- Backpressure: if the queue grows, alert on depth and age. Do not let it grow for days.
- Ordering: partitions by key (user_id, order_id) if order matters. Do not assume global order.
- Duplicate suppression: unique constraint or idempotency table in the consumer.

![Animated: Q6. When and how do you use queues and async processing?](images/anim-sec-16-7.svg)

---

## Q7. What makes a good REST API design?

**Short answer:** Use nouns for resources and HTTP methods for actions. Return correct status codes. Version the API. Validate input. Use cursor pagination. Support idempotency keys for unsafe retries. Keep errors consistent and documented.

**Deep dive:**
```http
GET    /v1/orders?cursor=abc&limit=20
POST   /v1/orders            Idempotency-Key: 7f3c...
GET    /v1/orders/{id}
PATCH  /v1/orders/{id}       (partial update)
DELETE /v1/orders/{id}
```
- Status codes: 200/201/204 success; 400 bad request; 401 unauthenticated; 403 forbidden; 404 not found; 409 conflict; 422 validation; 429 rate limit; 500/503 server side.
- Errors: stable shape `{"error": {"code": "...", "message": "...", "details": [...]}}`.
- Validation: reject unknown fields or document behavior. Enforce limits on body size.
- Filtering/sorting: allowlist field names. Do not pass raw SQL fragments.
- Versioning: URL path (`/v1`) is simple and visible. Keep old versions for a deprecation window.
- Idempotency: `POST` retries need an idempotency key stored with the response. Return the same response on retry.
- Rate limits: return 429 with `Retry-After` and rate limit headers.
- Docs: OpenAPI generated from code or kept in sync. Test the contract.

![Animated: Q7. What makes a good REST API design?](images/anim-sec-16-8.svg)

---

## Q8. Explain idempotency, outbox, and saga in one answer.

**Short answer:** Idempotency makes a retry safe. The outbox pattern makes a DB write and a message publish atomic. A saga coordinates a multi-service operation with local transactions and compensations.

**Deep dive:**
- **Idempotency:** the client sends a unique key. The server stores key → result. A retry with the same key returns the stored result without running the work again. Essential for payments and queue consumers.
- **Outbox:** in one DB transaction write the business row and an `outbox` row. A relay reads new outbox rows and publishes them to Kafka/SQS. Solves the dual-write problem (DB commits, publish fails, or the reverse).
- **Saga:** split a distributed transaction into local transactions. Each step has a compensating action. Choreography (events) or orchestration (a coordinator). Example: create order → reserve stock → charge card; if charge fails, release stock and cancel the order.
- Avoid distributed locks and two-phase commit across services when a saga works. Design each step to be retried.
- Track state transitions explicitly so the system can recover after a crash.

![Animated: Q8. Explain idempotency, outbox, and saga in one answer.](images/anim-sec-16-9.svg)

---

## Q9. How do you design for observability and reliability from day one?

**Short answer:** Define what "healthy" means (SLOs). Add metrics, structured logs, and traces. Set timeouts, bounded retries, circuit breakers, and rate limits. Plan for graceful degradation and alerts that a human can act on.

**Deep dive:**
- SLOs: e.g., 99.9% of redirects succeed under 100 ms over 30 days. Error budget frames reliability work.
- Metrics: request rate, error rate, latency percentiles, saturation (CPU, memory, DB connections, queue depth).
- Logs: JSON with request/trace ID, user or tenant ID (hashed if private), route, status, duration.
- Traces: one trace across API → DB → queue → worker. Find the slow hop.
- Timeouts: every call. Gateway timeout > service timeout > dependency timeout.
- Retries: only idempotent calls, with backoff and jitter, a cap, and a budget. Retrying during overload makes it worse.
- Circuit breaker: fail fast when a dependency is down; allow a probe after cool-down.
- Graceful degradation: serve cached data, hide non-critical features, queue writes, return 503 with `Retry-After`.
- Runbooks: every alert links to what to check and how to mitigate.

![Animated: Q9. How do you design for observability and reliability from day one?](images/anim-sec-16-10.svg)

---

## Q10. Design a URL shortener. Walk through it.

**Answer structure:**
1. **Requirements:** create short link, redirect, basic click counts. Read-heavy (100:1). Low latency redirect. Links never expire by default.
2. **Estimates:** 100M new links/month, 10B redirects/month. Writes ≈ 40 QPS, reads ≈ 4,000 QPS average, peak ≈ 12,000 QPS.
3. **API:**
   - `POST /v1/links {long_url, custom_alias?} → {short_url}`
   - `GET /{code} → 301/302 Location: long_url`
   - `GET /v1/links/{code}/stats`
4. **Code generation:** Base62 of a counter or random 6 to 7 chars. Random needs a uniqueness check or unique index. Base62(7) gives 3.5 trillion codes.
5. **Data model:** `links(code PK, long_url, owner_id, created_at, expires_at)`, `clicks(link_id, ts, ...)` or aggregate counters.
6. **Read path:** CDN/cache (Redis) for code → URL. Cache misses query the DB by primary key. 302 vs 301: 301 is cached by browsers (less analytics), 302 allows tracking.
7. **Write path:** insert with unique constraint; on conflict, retry new code or return 409 for custom alias.
8. **Analytics:** do not update a DB counter on every redirect. Publish click events to a queue and aggregate asynchronously.
9. **Scale:** stateless redirect service, Redis cache for hot links, read replicas, sharded counter if needed. Multi-region read replicas for fast redirects.
10. **Abuse:** rate limit creation, check malicious URLs, block preview bots if needed.

![Animated: Q10. Design a URL shortener. Walk through it.](images/anim-sec-16-11.svg)

---

## Q11. Design a rate limiter. What algorithm and where does it run?

**Answer structure:**
1. **Goal:** limit requests per key (user, API key, IP) per window. Return 429 with `Retry-After` and remaining quota headers.
2. **Algorithms:**
   - Fixed window: simple, allows bursts at window edges.
   - Sliding window log: accurate, more memory.
   - Sliding window counter: good balance.
   - Token bucket: allows bursts up to bucket size, refill at a steady rate. Common choice.
3. **Storage:** Redis with atomic Lua script or `INCR` + `EXPIRE`. Key: `rl:{route}:{identity}:{window}`.
4. **Placement:** at the edge (Nginx/API gateway) for cheap protection; inside the service for per-tenant business limits. Both is fine.
5. **Redis down:** fail open (allow, log) or fail closed (block) depends on risk. For abuse protection, fail open is common; for paid quota, fail closed or use a local fallback.
6. **Multi-region:** per-region Redis allows temporary overshoot. Global exact limits need a central store or coordination.
7. **Test:** bursts, window edge, clock skew, many keys, and Redis latency.

![Animated: Q11. Design a rate limiter. What algorithm and where does it run?](images/anim-sec-16-12.svg)

---

## Q12. Scenario: a flash sale causes 10,000 requests for 100 items. How do you prevent overselling and crashes?

**Answer structure:**
1. **Oversell prevention:** do not read stock and write stock in the app. Use an atomic DB update:
```sql
UPDATE products SET stock = stock - 1
WHERE id = $1 AND stock > 0
RETURNING stock;
```
   Zero rows updated means sold out. Or reserve in Redis with a Lua script, then confirm in the DB.
2. **Collapse demand:** queue purchase requests and process them in order; return "you are in line" with a poll or push. Buffer with a queue or virtual waiting room.
3. **Cache reads:** product pages and stock display from cache/CDN. Do not hit the DB for every page view.
4. **Rate limit per user:** one purchase attempt at a time, idempotency key per checkout to stop double orders.
5. **Protect the DB:** connection pool limits, statement timeouts, retry on deadlock, and a short transaction with no external calls inside.
6. **Reserve, then pay:** hold stock with an expiry (e.g., 10 minutes). Release the hold if payment does not finish. This prevents long locks while waiting for a payment provider.
7. **Degrade:** disable recommendations, analytics, and non-critical features. Shed load with 429/503 rather than falling over.
8. **After:** replay queue metrics, count orders vs stock, and check for duplicate orders. Test the flow with a load test before the next sale.

![Animated: Q12. Scenario: a flash sale causes 10,000 requests for 100 items. How do you prevent overs](images/anim-sec-16-13.svg)

---

## Q13. How do you design a rate limiter?

**Short answer:** Use a token bucket or sliding-window counter keyed by user, API key, or IP. Store counters in Redis and update them atomically with a Lua script. Return 429 with `Retry-After`, and decide if the limiter fails open or closed.

**Deep dive:**
- Token bucket allows bursts up to bucket size and refills at a steady rate. Sliding window counter is simple and fair enough for most APIs.
- Fixed window has a boundary burst: 100 requests at 0:59 and 100 at 1:00 pass a 100/min limit.
- Use per-route and per-user keys, plus a global limit to protect the service.
- An atomic Redis script avoids race conditions between read and increment. Set TTL so old keys expire.
- Return `429 Too Many Requests` with `Retry-After` and rate-limit headers.
- If Redis is down, choose fail-open (allow traffic, risk overload) or fail-closed (block traffic, risk outage). Match the business.
- Enforce at the gateway or middleware, not in each handler. Test with burst traffic.

![Animated: Q13. How do you design a rate limiter?](images/anim-sec-16-15.svg)

---

## Q14. What is a CDN, and how does it speed up a global app?

**Short answer:** A CDN is a network of edge servers close to users. Edge servers cache static files and sometimes API responses, so requests travel a short distance instead of reaching your origin server.

**Easy example:** A user in Dhaka asks for `app.js`. The Dhaka edge has a cached copy and answers in about 20 ms. Without a CDN, the request goes to the US origin and takes about 200 ms.

**Deep dive:**
- Cache hashed static files for a long time: `Cache-Control: public, max-age=31536000, immutable`.
- HTML and API responses need short TTLs, `stale-while-revalidate`, or a purge after deploy.
- Do not cache personalized responses at the edge. Check cookies, auth headers, and `Vary`.
- The cache key is usually host + path + query. Ignore tracking params only when it is safe.
- A CDN also gives TLS termination, DDoS protection, and WAF rules at the edge.
- The risk is stale content. Version file names and keep a purge path ready.

![Animated: Q14. What is a CDN, and how does it speed up a global app?](images/anim-sec-16-16.svg)

---

## Q15. What is vertical vs horizontal scaling?

**Short answer:** Vertical scaling makes one machine bigger: more CPU, memory, or disk. Horizontal scaling adds more machines. Vertical is simple and has a ceiling. Horizontal needs stateless services and a load balancer.

**Easy example:** The database is slow, so you move it to a larger plan (vertical). Web traffic grows, so you add three app servers behind a load balancer (horizontal).

**Deep dive:**
- Vertical: no code change, one failure point, and a hard maximum size. Cost rises faster at the top.
- Horizontal: gives high availability and elastic capacity. It needs shared sessions in Redis, central logs, and no local uploads.
- Scale reads with replicas. Scaling writes needs sharding, which adds a lot of complexity.
- Autoscale on CPU, latency, or queue depth. Set a minimum instance count for sudden spikes.
- Start simple. Scale out only when a measured limit needs it.
- In an interview: name the trade-off. Vertical buys time. Horizontal buys capacity and uptime.

![Animated: Q15. What is vertical vs horizontal scaling?](images/anim-sec-16-17.svg)

---

## Q16. How do you design a simple notification system?

**Short answer:** Accept the request, store it, and queue it. Workers send it through email, push, or SMS with retries. Track status, honor user preferences, deduplicate, rate limit, and use templates.

**Easy example:** An `OrderPaid` event arrives. The API checks user preferences and writes a `pending` notification row. It publishes a job. A worker calls the email provider. On failure it retries with backoff, then marks `failed` and alerts.

**Deep dive:**
- Do not send notifications in the request path. Queue them after the main action commits.
- Each channel has its own limits, costs, and failure modes. Isolate workers per channel.
- Use an idempotency key per event, user, and channel to stop duplicate sends.
- Store the rendered payload and provider response for audit.
- Respect quiet hours, unsubscribes, and preferences before you queue.
- Monitor queue lag, send rate, bounce rate, and failure rate.

![Animated: Q16. How do you design a simple notification system?](images/anim-sec-16-21.svg)

---

## Q17. What is a single point of failure, and how do you remove it?

**Short answer:** A single point of failure (SPOF) is one component whose failure stops the system. Examples: one server, one database, one disk, one DNS provider, one region. Remove it with redundancy, failover, health checks, and backups.

**Easy example:** One app server becomes two app servers in different zones behind a load balancer. One database gets a standby replica with automatic failover. One disk gets backups and RAID.

**Deep dive:**
- Redundancy must be independent: different zone, power, and network path.
- A backup is not high availability. You need failover and tested recovery too.
- The load balancer, DNS, and shared Redis can become SPOFs if you forget them.
- Test failover on purpose. An untested standby is a guess.
- Ask "what happens if this box dies right now?" for every box in the diagram.
- More redundancy adds cost. Match the protection to the business need.

![Animated: Q17. What is a single point of failure, and how do you remove it?](images/anim-sec-16-19.svg)

---

## Q18. How do you build a leaderboard with Redis?

**Short answer:** Use a Redis sorted set per board. `ZADD` adds a score, `ZREVRANGE` returns the top players, and `ZREVRANK` returns one player's rank. These operations are fast, O(log N).

**Easy example:**
```redis
ZADD leaderboard 1200 player:42
ZINCRBY leaderboard 50 player:42
ZREVRANGE leaderboard 0 9 WITHSCORES   # top 10
ZREVRANK leaderboard player:42         # 0-based rank
```

**Deep dive:**
- Equal scores are ordered by member name (`player:42`), so ties are stable.
- Millions of players fit in memory. One set per season, region, or game mode is easy.
- Redis is a cache. Rebuild the board from the database if Redis restarts without persistence.
- Update the database at the same time or asynchronously. Redis should not be the only copy of scores.
- Use separate keys per board and set an expiry on old seasons.
- Watch memory for very large sets and avoid scanning the whole set.

![Animated: Q18. How do you build a leaderboard with Redis?](images/anim-sec-16-20.svg)

---

## Quick revision: top 10 system design questions

1. Answer structure: requirements, estimates, API, data, design, deep dive
2. Back-of-envelope QPS and storage
3. Stateless app layer and autoscaling
4. Caching: cache-aside, TTL, stampede, hot keys
5. DB scaling order: indexes, replicas, partitioning, sharding
6. Queues: at-least-once, idempotency, DLQ
7. REST API design and pagination
8. Idempotency, outbox, saga
9. Observability, timeouts, retries, degradation
10. URL shortener, rate limiter, flash sale

![Animated: Quick revision: top 10 system design questions](images/anim-sec-16-14.svg)
