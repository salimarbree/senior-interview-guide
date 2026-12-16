# 6. Supporting Topics: Linux, Networking, Observability, Reliability

**Animation** (it loops by itself): one request makes a trace with spans, log lines, and metrics you can alert on.

![Animated: metrics, logs, and traces for one request](images/anim-observability.svg)

## Q71. Linux commands you should be able to explain.

```bash
# Processes and resources
ps aux --sort=-%mem | head
top / htop
lsof -i :8080          # what listens on a port
ss -tulpn              # listening sockets
strace -p <pid>        # system calls of a process
df -h / du -sh *       # disk usage
free -m                # memory
iostat -x 1            # disk I/O
vmstat 1               # CPU/memory/IO overview

# Logs and files
journalctl -u nginx -f
tail -f /var/log/app.log
grep -i error app.log | tail -50

# Signals
kill -15 <pid>   # SIGTERM graceful
kill -9 <pid>    # SIGKILL force
```

**Load average:** average runnable + uninterruptible tasks over 1/5/15 minutes. High load with low CPU often means disk or IO wait.

**File descriptors:** `Too many open files` → check `ulimit -n`, `lsof -p <pid> | wc -l`. Leaks happen when sockets/files are not closed.

**Zombie process:** finished but not reaped by its parent. Check `ps` state `Z`; fix the parent or restart it.

![Animated: Q71. Linux commands you should be able to explain.](images/anim-sec-06-1.svg)

---

## Q72. Networking basics for backend engineers.

**TCP handshake:** SYN → SYN-ACK → ACK. It adds one round trip before data. Keep-alive connections avoid it. TLS adds its own handshake (TLS 1.3 reduces it to one round trip).

**DNS:** resolves names to IPs. Cache TTL matters for failover. Check with `dig`, `nslookup`. `resolv.conf` lists nameservers and search domains.

**Ports and sockets:** a listening socket accepts connections; each connection is a 4-tuple (src IP, src port, dst IP, dst port). `TIME_WAIT` sockets accumulate when many short connections open and close. Use connection pooling.

**HTTP status classes:** 2xx success, 3xx redirect, 4xx client (400, 401, 403, 404, 409, 429), 5xx server (500, 502 bad gateway, 503 unavailable, 504 gateway timeout).

**Load balancers:**
- L4 (TCP): routes by IP/port. Fast, protocol-agnostic, cannot read URLs.
- L7 (HTTP): routes by host/path/header, terminates TLS, supports retries, timeouts, sticky sessions.

**Reverse proxy vs forward proxy:** reverse proxy sits in front of servers (nginx, Envoy). Forward proxy sits in front of clients.

**CDN:** caches static content near users. Good for images, JS, CSS; less useful for personalized APIs.

**Idempotency:** GET/PUT/DELETE are idempotent; POST is not unless you add an idempotency key.

![Animated: Q72. Networking basics for backend engineers.](images/anim-sec-06-2.svg)

---

## Q73. Reliability patterns: timeouts, retries, circuit breaker, bulkhead.

**Timeout:** every network call needs one. Without it, a slow dependency exhausts threads and takes down your service (cascading failure). Set timeouts across the call chain: a gateway timeout must be longer than downstream timeouts.

**Retry:** retry only idempotent operations or with idempotency keys. Use exponential backoff with jitter:
```
delay = min(cap, base * 2^attempt) * random(0.5, 1.0)
```
Add a max attempt count. Retrying without backoff makes overload worse.

**Circuit breaker:** when failure rate crosses a threshold, open the circuit and fail fast for a cool-down time. Then half-open and try a few requests. States: closed → open → half-open → closed/open. Prevents hammering a dead service and frees threads.

**Bulkhead:** isolate resource pools per dependency or tenant so one slow dependency cannot consume all threads/connections.

**Rate limiting:** token bucket (allows bursts), leaky bucket (smooths traffic). Common algorithm for APIs: sliding window counter in Redis. Return 429 with `Retry-After`.

**Queue-based load leveling:** put work on a queue between services so bursts do not overload consumers. Consumers process at their own pace. Trade-off: added latency.

![Animated: Q73. Reliability patterns: timeouts, retries, circuit breaker, bulkhead.](images/anim-sec-06-3.svg)

---

## Q74. Observability: metrics, logs, traces.

**Three pillars:**
- **Metrics:** cheap numeric time series. Prometheus collects them; Grafana shows them. Good for alerting and trends.
- **Logs:** detailed events. Structured JSON logs with trace/request IDs. Centralize in ELK, Loki, or a cloud service. Keep costs in mind.
- **Traces:** one request across services, split into spans. OpenTelemetry SDKs emit them; Jaeger/Tempo store them. Use for finding the slow hop.

**RED method (request-driven services):**
- Rate: requests per second.
- Errors: failed requests / total.
- Duration: latency distribution (p50, p95, p99).

**USE method (resources):**
- Utilization, Saturation, Errors for CPU, memory, disk, network.

**Golden signals (Google SRE):** latency, traffic, errors, saturation.

**Alerting rules:**
- Alert on symptoms users feel (high error rate, latency, availability), not on every metric spike (CPU 80% is a dashboard warning, not a page).
- Use multi-window burn rate for SLO alerts.
- Every alert needs a runbook and must be actionable. Reduce alert noise constantly.

![Animated: Q74. Observability: metrics, logs, traces.](images/anim-sec-06-4.svg)

---

## Q75. How do you debug a slow API in production?

Answer structure:
1. **Assess impact:** which endpoints, how many users, since when, any recent deploy or config change.
2. **Check dashboards:** error rate, latency percentiles, saturation (CPU, memory, DB connections, thread pools).
3. **Compare:** is it all requests or one route? One region? One tenant?
4. **Trace one slow request:** find the slow span: DB query, external call, cache miss, lock contention, GC pause.
5. **Check dependencies:** slow query logs, missing index, N+1 queries, Redis latency, queue backlog, third-party status.
6. **Check recent changes:** deploys, feature flags, traffic pattern, data growth.
7. **Mitigate first:** roll back, scale out, disable heavy feature, enable cache, shed load. Find root cause after service is stable.
8. **Prevent:** add alert/SLO, test the bottleneck, add load test for the scenario.

**Common causes to name:**
- DB: missing index, table scan, lock/blocking query, connection pool exhaustion.
- App: thread pool too small, synchronous call in request path, memory leak/GC, retry storm.
- Cache: stampede after expiry, low hit rate, large keys.
- Network/DNS: timeouts, DNS latency, TLS handshake per request (missing keep-alive).

![Animated: Q75. How do you debug a slow API in production?](images/anim-sec-06-5.svg)

---

## Q76. CAP theorem and consistency models.

**CAP:** during a network partition, a distributed system must choose consistency or availability. Partition tolerance is a fact, not a choice.
- CP: refuses writes during partition (databases with quorum).
- AP: accepts writes and reconciles later (Cassandra, DynamoDB default).
- Two-phase commit gives strong consistency but blocks on coordinator failure.
- **PACELC:** if partition, trade C or A; else, trade latency or consistency.

**Consistency terms:**
- Strong consistency: reads see the latest write.
- Eventual consistency: replicas converge over time.
- Read-your-writes: a user sees their own updates.
- Monotonic reads: never see older data after newer data.
- Quorum: write W + read R > N ensures overlap. Common N=3, W=2, R=2.

**Saga pattern:** a long business transaction across services is a sequence of local transactions with compensating actions on failure. Choreography (events) or orchestration (a coordinator). Better than distributed locks in microservices.

**Outbox pattern:** in one DB transaction write the business row and an outbox event row. A relay publishes outbox rows to Kafka. Solves the dual-write problem (DB write succeeds, Kafka publish fails).

**Idempotency:** make every retry safe with an idempotency key stored with the result. Essential for payments and any at-least-once pipeline.

![Animated: Q76. CAP theorem and consistency models.](images/anim-sec-06-6.svg)

---

## Q77. Cloud basics you may be asked about.

- **Availability zones:** separate data centers in a region. Deploy across 3 AZs for high availability.
- **Managed services vs self-hosted:** trade control for operational burden. Senior answer: use managed unless you have a strong reason.
- **Autoscaling groups:** groups of identical VMs with a load balancer; replace unhealthy instances.
- **Object storage (S3):** durable, cheap, good for backups, static assets, data lakes. Not a filesystem for a database.
- **IAM:** least privilege, roles instead of long-lived keys, policy per service.
- **Cost:** right-size instances, autoscale, use savings plans for steady load, set budgets and alerts, delete idle resources.

![Animated: Q77. Cloud basics you may be asked about.](images/anim-sec-06-7.svg)

---

## Q78. Behavioral questions for senior roles.

**"Tell me about a production incident you handled."**
Use STAR: Situation, Task, Action, Result. Add: how you detected it, how you mitigated, root cause, prevention. Quantify (downtime minutes, requests affected, lag reduced).

**"Tell me about a technical decision where you disagreed with someone."**
Show data-driven reasoning. Show you listened. Show you commit to the team decision once made.

**"How do you review code / mentor juniors?"**
Focus on design and trade-offs, not style. Ask questions instead of just giving answers. Give clear, actionable feedback.

**"How do you handle technical debt?"**
Make it visible, tie it to business risk, propose small incremental fixes, measure before/after.

**"Why do you want to work here?"**
Connect your experience to their stack and problems. Keep it short and specific.

![Animated: Q78. Behavioral questions for senior roles.](images/anim-sec-06-8.svg)

---

## Quick revision: top 20 questions to practice

1. CI vs continuous delivery vs continuous deployment
2. Blue-green vs canary vs rolling
3. Image vs container; layers and caching
4. ENTRYPOINT vs CMD
5. Multi-stage build and image size
6. Container isolation: namespaces and cgroups
7. Kubernetes control plane components
8. Deployment vs StatefulSet vs DaemonSet
9. Service types and Ingress
10. Liveness vs readiness vs startup probes
11. Requests vs limits and OOMKilled
12. `kubectl apply` flow / rolling update
13. Debug Pending and CrashLoopBackOff
14. Redis cache-aside and stampede
15. Redis persistence: RDB vs AOF
16. Redis replication, Sentinel, Cluster
17. Kafka partitions, keys, consumer groups
18. Kafka delivery semantics and idempotent consumers
19. Kafka acks, ISR, min.insync.replicas
20. Timeouts, retries with jitter, circuit breaker

![Animated: Quick revision: top 20 questions to practice](images/anim-sec-06-9.svg)
