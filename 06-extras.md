# 6. Supporting Topics: Linux, Networking, Observability, Reliability

**Animation** (it loops by itself): one request makes a trace with spans, log lines, and metrics you can alert on.

![Animated: metrics, logs, and traces for one request](images/anim-observability.svg)

---

## Easy example: Debug a slow API with metrics, logs, and traces

**Short answer:** Start from the alert. Use metrics to find the slow endpoint, a trace to find the slow step, and logs to find the exact reason. Then fix it and confirm with the same numbers.

**Step-by-step flow:**
1. An alert fires: p95 latency is over 2 seconds.
2. The metrics dashboard shows one endpoint is slow, `GET /orders`.
3. A trace shows the slow span: the database query took 1.8 seconds.
4. Logs filtered by the request ID show the exact query and parameters.
5. The team adds an index or a cache and deploys the fix.
6. The p95 latency drops back to 200 ms and the alert clears.

```bash
# 1. Metric: which endpoint is slow?
# 2. Trace: which span took 1.8 s?
# 3. Log: the same request id in every service
kubectl logs deploy/api --since=10m | grep req-7f3a
```

![Animated flow: alert, metrics, trace, logs, fix, verify](images/anim-easy-06.svg)

**Why it works:**
- Metrics show where to look. They are cheap and always on.
- A trace follows one request across services and shows the slow span.
- Logs give the detail: query text, status, user, error.
- In an interview: "Metric says where, trace says which step, log says why. Then I verify the fix with the same metric."

![Animated: Easy example: Debug a slow API with metrics, logs, and traces](images/anim-sec-06-12.svg)

---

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

## Extra question 1: How do you read a stack trace and find the bug fast?

**Short answer:** Read the error type and message first. Then find the first line that is in your own code. Check the last "Caused by" error and the input values. Reproduce it before you change code.

**Easy example:**
```text
ERROR: NullPointerException at Checkout.applyCoupon(Checkout.java:42)
  at Checkout.submit(Checkout.java:18)
  at Api.handle(OrderController.java:61)
```
Line 42 in your code is the first useful place. The controller line is only the caller.

**Deep dive:**
- Read the exception type and message. `NullPointerException` means a missing value. `deadlock detected` means lock order.
- Skip library and framework frames at the top after the error. Find your package name.
- Check the last "Caused by" line. It is often the real database or network error.
- Match the stack trace with the log request ID and the input that triggered it.
- Write a failing test with that input before the fix.
- Search for the same pattern in other call sites after you find it.

![Animated: Extra question 1: How do you read a stack trace and find the bug fast?](images/anim-sec-06-10.svg)

---

## Extra question 2: What is a runbook, and why does an on-call team need one?

**Short answer:** A runbook is a short, tested guide for one alert or failure. It says what the alert means, the first checks, safe actions, and who to escalate to. Any on-call engineer can follow it at 3 a.m.

**Easy example:**
```text
Alert: api_error_rate > 5% for 5 min
1. Dashboard: which endpoint and status code?
2. Deploy in last 30 min? Roll back.
3. Check DB connections and slow queries.
4. Not fixed in 15 min? Page the service owner.
```

**Deep dive:**
- Start from the alert or symptom, then give 3 to 5 exact commands or links.
- Include a rollback step and a short "do not do this" list.
- State the escalation path and the time limit.
- Test the runbook in a game day. Stale commands are worse than no runbook.
- Update it in the postmortem after each incident.
- Treat it like code: keep it in version control and review changes.

![Animated: Extra question 2: What is a runbook, and why does an on-call team need one?](images/anim-sec-06-11.svg)

---

## Extra question 3: What is the difference between a process and a thread?

**Short answer:** A process has its own memory and resources. A thread is one execution path inside a process, and threads share the process memory. Processes are isolated; threads share state and need locks.

**Easy example:** A browser runs as processes with many threads for rendering, network, and garbage collection. Running `python app.py` starts a process. A crash in one process does not corrupt another process.

**Deep dive:**
- A process has a PID. A thread has a TID inside the process.
- Threads share heap memory, open files, and signals. Each thread has its own stack and registers.
- Shared memory is fast but needs locks or queues to avoid races.
- Processes talk through pipes, sockets, or shared memory. That is slower but safer.
- A fatal crash like a segfault kills the whole process and all its threads.
- Use threads for waiting on I/O. Use processes for CPU work and isolation.

![Animated: Extra question 3: What is the difference between a process and a thread?](images/anim-sec-06-15.svg)

---

## Extra question 4: What is a file descriptor, and what does "too many open files" mean?

**Short answer:** A file descriptor is a small number that points to an open file, socket, or pipe. Every open connection uses one. If a process leaks them, the limit is reached and new files or connections fail.

**Easy example:**
```bash
ulimit -n                    # current soft limit
ls -l /proc/<pid>/fd | wc -l # open descriptors for the process
lsof -p <pid> | wc -l
```

**Deep dive:**
- Each HTTP or database connection is a file descriptor too. A leak in connection handling shows up here.
- Check soft and hard limits. Set `LimitNOFILE` in systemd or ulimits in a container.
- Raise the limit only after you find why so many are open.
- `ss -s` shows a summary of sockets. `lsof -p <pid>` lists the files.
- A good server closes connections on every path, including errors.
- Also watch inotify watches and memory-mapped files, which use similar kernel limits.

![Animated: Extra question 4: What is a file descriptor, and what does "too many open files" mean?](images/anim-sec-06-13.svg)

---

## Extra question 5: What is load average, and how do you read it?

**Short answer:** Load average is the average number of tasks that are running or waiting to run over 1, 5, and 15 minutes. Compare it with the number of CPU cores. A sustained value above the core count means work is queuing.

**Easy example:** A 1-minute load of 6.5 on a 4-core server means demand is higher than capacity. A load of 1.2 on 4 cores is normal. Disk waits can raise load even when CPU is idle.

**Deep dive:**
- On Linux, load counts runnable tasks plus tasks waiting in uninterruptible I/O. High load can mean slow disk, not busy CPU.
- Read it with `uptime`, `cat /proc/loadavg`, or `top`.
- Check `iowait`, `steal`, and per-core CPU in `top` or `vmstat 1`.
- A container may show the host load average on older kernels. Check cgroup limits too.
- Load average is not a percentage and is not per core.
- Use it with latency, CPU, and disk metrics. Never alert on one number alone.

![Animated: Extra question 5: What is load average, and how do you read it?](images/anim-sec-06-14.svg)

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
