# ৬. অন্যান্য বিষয়: Linux, Networking, Observability, Reliability

## সহজ উদাহরণ: ধীর API খুঁজে বের করা (মেট্রিক, লগ, ট্রেস)

**ছোট উত্তর:** অ্যালার্ট থেকে শুরু করুন। মেট্রিকে দেখুন কোন এন্ডপয়েন্ট ধীর, ট্রেসে দেখুন কোন ধাপ ধীর, লগে দেখুন কেন ধীর। ঠিক করার পর একই মেট্রিকে যাচাই করুন।

**ধাপে ধাপে:**
1. অ্যালার্ট ওঠে: p95 লেটেন্সি ২ সেকেন্ডের বেশি।
2. ড্যাশবোর্ডে দেখা যায় `GET /orders` ধীর।
3. ট্রেসে ধীর স্প্যান: ডাটাবেস কোয়েরি ১.৮ সেকেন্ড নিয়েছে।
4. রিকোয়েস্ট আইডি দিয়ে লগ ফিল্টার করলে আসল কোয়েরি দেখা যায়।
5. ইনডেক্স বা ক্যাশ যোগ করে ডিপ্লয় করা হয়।
6. p95 আবার ২০০ ms হয়, অ্যালার্ট বন্ধ হয়।

![চলমান ফ্লো: অ্যালার্ট, মেট্রিক, ট্রেস, লগ, ফিক্স, যাচাই](../images/anim-bn-06.svg)

**কী হচ্ছে:** প্রথমে পুরো সিস্টেমের সংখ্যা দেখা হচ্ছে, তারপর একটি রিকোয়েস্টের ভেতরের ধাপ, শেষে সেই ধাপের বিস্তারিত কারণ।

**কেন হচ্ছে:** মেট্রিক বলে কোথায় সমস্যা, ট্রেস বলে কোন ধাপে সময় যাচ্ছে, আর লগ বলে ঠিক কী ভুল হচ্ছে। এভাবে অনুমান না করে প্রমাণে পৌঁছানো যায়।

**ইন্টারভিউ টিপ:** বলুন, "মেট্রিক → ট্রেস → লগ ক্রমে সমস্যা সংকুচিত করি, তারপর একই মেট্রিকে ফিক্স যাচাই করি।"

![অ্যানিমেশন: সহজ উদাহরণ: ধীর API খুঁজে বের করা (মেট্রিক, লগ, ট্রেস)](../images/anim-bn-sec-06-1.svg)

---

## প্রশ্ন ৬৯. জানা দরকার এমন Linux কমান্ড।

```bash
# Process ও resource
ps aux --sort=-%mem | head
top / htop
lsof -i :8080          # কোন প্রক্রিয়া port-এ listen করছে
ss -tulpn              # listening socket
strace -p <pid>        # process-এর system call
df -h / du -sh *       # disk ব্যবহার
free -m                # memory
iostat -x 1            # disk I/O
vmstat 1               # CPU/memory/IO সারসংক্ষেপ

# Log ও file
journalctl -u nginx -f
tail -f /var/log/app.log
grep -i error app.log | tail -50

# Signal
kill -15 <pid>   # SIGTERM — graceful
kill -9 <pid>    # SIGKILL — জোরপূর্বক
```

- **Load average:** ১/৫/১৫ মিনিটের runnable ও uninterruptible.task-এর গড়। CPU কম কিন্তু load বেশি হলে প্রায়ই disk বা IO wait।
- **File descriptor:** `Too many open files` → `ulimit -n`, `lsof -p <pid> | wc -l`। Socket/file বন্ধ না করলে leak।
- **Zombie process:** শেষ হয়েছে কিন্তু parent সংগ্রহ করেনি। `ps`-এ state `Z`; parent ঠিক করুন বা restart।

![অ্যানিমেশন: প্রশ্ন ৬৯. জানা দরকার এমন Linux কমান্ড।](../images/anim-bn-sec-06-2.svg)

---

## প্রশ্ন ৭০. Backend engineer-এর জন্য Networking।

- **TCP handshake:** SYN → SYN-ACK → ACK। Data-র আগে এক round trip। Keep-alive connection এটা এড়ায়। TLS 1.3-ও handshake কমায়।
- **DNS:** নাম থেকে IP। Failover-এ TTL গুরুত্বপূর্ণ। `dig`, `nslookup`। `resolv.conf`-এ nameserver ও search domain।
- **Port ও socket:** listening socket connection নেয়; প্রতিটি connection ৪-টুপল (src IP, src port, dst IP, dst port)। অনেক ছোট connection খুললে `TIME_WAIT` বাড়ে। Connection pool ব্যবহার করুন।
- **HTTP status:** 2xx সফল, 3xx redirect, 4xx client (400, 401, 403, 404, 409, 429), 5xx server (500, 502, 503, 504)।
- **Load balancer:** L4 (TCP) IP/port দেখে — দ্রুত, content দেখে না। L7 (HTTP) host/path/header দেখে, TLS terminate করে, retry/timeout/sticky session দিতে পারে।
- **Reverse proxy বনাম forward proxy:** reverse proxy server-এর সামনে (nginx, Envoy); forward proxy client-এর সামনে।
- **CDN:** static content user-এর কাছে cache করে। Image, JS, CSS-এ ভালো; ব্যক্তিগত API-তে কম।
- **Idempotency:** GET/PUT/DELETE idempotent; POST নয়, যদি না idempotency key দেন।

![অ্যানিমেশন: প্রশ্ন ৭০. Backend engineer-এর জন্য Networking।](../images/anim-bn-sec-06-3.svg)

---

## প্রশ্ন ৭১. Reliability pattern: timeout, retry, circuit breaker, bulkhead।

- **Timeout:** প্রতিটি network call-এ দরকার। না থাকলে ধীর dependency thread শেষ করে সার্ভিস down করে (cascading failure)। Gateway timeout downstream timeout-এর চেয়ে বড় রাখুন।
- **Retry:** শুধু idempotent operation বা idempotency key সহ। Jitter সহ exponential backoff:
  ```
  delay = min(cap, base * 2^attempt) * random(0.5, 1.0)
  ```
  Max attempt রাখুন। Backoff ছাড়া retry overload বাড়ায়।
- **Circuit breaker:** failure rate সীমা ছাড়ালে circuit খুলে দ্রুত fail করে; cool-down-এর পরে half-open হয়ে অল্প request দিয়ে try করে। State: closed → open → half-open → closed/open। মরা service-এ চাপ কমায়, thread বাঁচায়।
- **Bulkhead:** dependency বা tenant অনুযায়ী আলাদা pool, যাতে এক ধীর dependency সব thread না নেয়।
- **Rate limiting:** token bucket (burst allow), leaky bucket (মসৃণ)। API-তে Redis sliding window। 429 + `Retry-After`।
- **Queue-based load leveling:** service-এর মাঝে queue; burst-এ consumer overload হয় না। বিনিময়ে latency বাড়ে।

![অ্যানিমেশন: প্রশ্ন ৭১. Reliability pattern: timeout, retry, circuit breaker, bulkhead।](../images/anim-bn-sec-06-4.svg)

---

## প্রশ্ন ৭২. Observability: metrics, logs, traces।

- **Metrics:** সস্তা সংখ্যাসূচক time series। Prometheus সংগ্রহ করে, Grafana দেখায়। Alert ও trend-এ ভালো।
- **Logs:** বিস্তারিত event। estrutura JSON, trace/request ID সহ। ELK/Loki/cloud। খরচ খেয়াল রাখুন।
- **Traces:** এক request একাধিক service জুড়ে, span-এ ভাগ। OpenTelemetry emit করে, Jaeger/Tempo রাখে। ধীর ধাপ খুঁজতে ভালো।

**RED (request-driven service):** Rate (req/s), Errors, Duration (p50, p95, p99)।

**USE (resource):** Utilization, Saturation, Errors — CPU, memory, disk, network।

**Golden signals (Google SRE):** latency, traffic, errors, saturation।

**Alert নিয়ম:**
- User অনুভব করে এমন symptom-এ alert (error rate, latency, availability)। প্রতিটি metric spike-এ নয় (CPU 80% dashboard warning, page নয়)।
- SLO alert-এ multi-window burn rate।
- প্রতিটি alert-এ runbook ও action থাকতে হবে। Alert noise নিয়মিত কমান।

![অ্যানিমেশন: প্রশ্ন ৭২. Observability: metrics, logs, traces।](../images/anim-bn-sec-06-5.svg)

---

## প্রশ্ন ৭৩. Production-এ ধীর API কীভাবে debug করবেন?

1. **প্রভাব:** কোন endpoint, কত user, কখন থেকে, সাম্প্রতিক deploy বা config change?
2. **Dashboard:** error rate, latency percentile, saturation (CPU, memory, DB connection, thread pool)।
3. **তুলনা:** সব request নাকি একটি route? একটি region? একটি tenant?
4. **একটি ধীর request-এর trace:** ধীর span খুঁজুন — DB query, external call, cache miss, lock contention, GC pause।
5. **Dependency:** slow query log, missing index, N+1 query, Redis latency, queue backlog, third-party status।
6. **সাম্প্রতিক পরিবর্তন:** deploy, feature flag, traffic pattern, data growth।
7. **আগে mitigate:** rollback, scale out, ভারী feature বন্ধ, cache চালু, load shed। Service স্থির হলে root cause।
8. **প্রতিরোধ:** alert/SLO, bottleneck test, load test।

**সাধারণ কারণ:**
- DB: missing index, table scan, lock, connection pool শেষ।
- App: thread pool ছোট, request path-এ sync call, memory leak/GC, retry storm।
- Cache: expiry-র পরে stampede, কম hit rate, বড় key।
- Network/DNS: timeout, DNS latency, প্রতি request-এ TLS handshake (keep-alive নেই)।

![অ্যানিমেশন: প্রশ্ন ৭৩. Production-এ ধীর API কীভাবে debug করবেন?](../images/anim-bn-sec-06-6.svg)

---

## প্রশ্ন ৭৪. CAP theorem ও consistency model।

- **CAP:** network partition-এ distributed system-কে consistency বা availability একটিকে বাছতে হয়। Partition সহ্য করা বাধ্যতামূলক।
- **CP:** partition-এ write আটকে দেয় (quorum database)।
- **AP:** write নেয়, পরে reconcile করে (Cassandra, DynamoDB default)।
- Two-phase commit strong consistency দেয়, কিন্তু coordinator fail হলে আটকে যায়।
- **PACELC:** partition থাকলে C বনাম A; নাহলে latency বনাম consistency।

**Consistency শব্দ:**
- Strong: read সর্বশেষ write দেখে।
- Eventual: replica সময়ের সাথে এক হয়।
- Read-your-writes: নিজের লেখা নিজে দেখে।
- Monotonic reads: নতুন data-র পরে পুরোনো দেখে না।
- Quorum: write W + read R > N হলে overlap নিশ্চিত। সাধারণত N=3, W=2, R=2।

**Saga pattern:** microservice জুড়ে লম্বা business transaction ছোট local transaction-এর সিরিজ; fail হলে compensating action। Choreography (event) বা orchestration (coordinator)। Distributed lock-এর চেয়ে ভালো।

**Outbox pattern:** একই DB transaction-এ business row ও outbox event row লেখে। একটি relay outbox Kafka-তে পাঠায়। Dual-write সমস্যা (DB লেখা হয়েছে, Kafka fail) সমাধান করে।

**Idempotency:** প্রতিটি retry নিরাপদ করুন idempotency key দিয়ে, ফলাফল store করুন। Payment ও at-least-once pipeline-এ বাধ্যতামূলক।

![অ্যানিমেশন: প্রশ্ন ৭৪. CAP theorem ও consistency model।](../images/anim-bn-sec-06-7.svg)

---

## প্রশ্ন ৭৫. Cloud basics।

- **Availability zone:** region-এর ভেতরে আলাদা data center। High availability-তে ৩ AZ-তে deploy করুন।
- **Managed বনাম self-hosted:** নিয়ন্ত্রণ বনাম পরিচালনা খরচ। জোরালো কারণ না থাকলে managed ব্যবহার করুন।
- **Auto Scaling Group:** একই VM-এর দল, load balancer সহ; অসুস্থ instance বদলায়।
- **Object storage (S3):** টেকসই, সস্তা — backup, static asset, data lake। Database-এর filesystem নয়।
- **IAM:** least privilege, দীর্ঘদিনের key নয় role, service-প্রতি policy।
- **খরচ:** instance right-size, autoscale, steady load-এ savings plan, budget ও alert, idle resource মুছুন।

![অ্যানিমেশন: প্রশ্ন ৭৫. Cloud basics।](../images/anim-bn-sec-06-8.svg)

---

## প্রশ্ন ৭৬. Behavioral প্রশ্ন (সিনিয়র রোল)।

**"একটি production incident-এর অভিজ্ঞতা বলুন।"**
STAR দিয়ে বলুন: Situation, Task, Action, Result। যোগ করুন: কীভাবে ধরলেন, কীভাবে mitigate করলেন, root cause, প্রতিরোধ। সংখ্যা দিন (কত মিনিট downtime, কত request, lag কত কমল)।

**"একজন সহকর্মীর সাথে কারিগরি সিদ্ধান্তে দ্বিমত হয়েছিলেন — বলুন।"**
Data দিয়ে যুক্তি দিন। শুনেছেন তা দেখান। সিদ্ধান্তের পরে টিমের সাথে একসাথে কাজ করেছেন তা দেখান।

**"Code review বা junior mentor কীভাবে করেন?"**
Style নয়, design ও trade-off দেখুন। সরাসরি উত্তর না দিয়ে প্রশ্ন করুন। স্পষ্ট ও কাজের উপযোগী feedback দিন।

**"Technical debt কীভাবে handle করেন?"**
দৃশ্যমান করুন, business risk-এর সাথে যুক্ত করুন, ছোট ছোট ধাপে ঠিক করুন, আগে/পরে মাপুন।

**"এই কোম্পানিতে কেন আসতে চান?"**
আপনার অভিজ্ঞতার সাথে তাদের stack ও সমস্যার মিল দেখান। সংক্ষেপে ও নির্দিষ্টভাবে বলুন।

![অ্যানিমেশন: প্রশ্ন ৭৬. Behavioral প্রশ্ন (সিনিয়র রোল)।](../images/anim-bn-sec-06-9.svg)

---

## অতিরিক্ত প্রশ্ন ১: Stack trace পড়ে দ্রুত bug কীভাবে খুঁজবেন?

**ছোট উত্তর:** Trace-এর উপরের লাইনটি exception যেখানে ঘটেছে সেটা দেখায়। তার নিচের frame-গুলো caller। আগে নিজের code-এর frame খুঁজুন, তারপর file, line আর value দেখুন।

**বিস্তারিত:**
- Exception-এর type আর message পড়ুন (`KeyError`, `NullPointerException`)। এরপর নিজের code-এর প্রথম frame খুঁজুন।
- Third-party library-র frame-এর আগের নিজের frame-ই সাধারণত event ঘটিয়েছে। Input বা data প্রায়ই আসল কারণ।
- Async বা threaded trace-এ `Caused by` অংশও পুরোটা পড়ুন।
- Local variable, argument আর log একসাথে মেলান। Line number deploy করা version-এর সাথে মিলিয়ে দেখুন।
- Bug-টি reproduce করে ছোট test লিখুন।
- Trace না থাকলে request id দিয়ে log খুঁজুন। Log-এ sensitive data দেবেন না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Stack trace পড়ে দ্রুত bug কীভাবে খুঁজবেন?](../images/anim-bn-sec-06-10.svg)

---

## অতিরিক্ত প্রশ্ন ২: Runbook কী, on-call টিমের কেন দরকার?

**ছোট উত্তর:** Runbook হলো alert বা incident-এর জন্য ধাপে ধাপে নির্দেশনা: symptom, check, সমাধান, escalate আর rollback। এটি on-call-এর চাপ কমায় আর সবাই একইভাবে কাজ করে।

**বিস্তারিত:**
- প্রতিটি alert-এর সাথে runbook link থাকবে (alert annotation-এ URL দিন)।
- শুরুতে impact আর severity, dashboard, log আর query-র link দিন।
- Diagnosis ধাপ: সম্ভাব্য কারণ, কী দেখবেন, স্বাভাবিক output কেমন।
- সমাধানের ধাপ: নিরাপদ mitigation, হুবহু কমান্ড, আর destructive কাজের warning ও approval।
- Escalation আর communication template দিন (status page, stakeholder)।
- Incident-এর পরে runbook update করুন। মাঝে মাঝে drill করুন; পুরোনো runbook ক্ষতিকর।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Runbook কী, on-call টিমের কেন দরকার?](../images/anim-bn-sec-06-11.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Process আর thread-এর পার্থক্য কী?

**ছোট উত্তর:** Process-এর নিজের address space আর resource থাকে। একাধিক thread একই process-এর memory share করে। Process আলাদা থাকে কিন্তু communicate করতে খরচ লাগে। Thread দ্রুত share করে, কিন্তু race condition-এর ঝুঁকি থাকে।

**বিস্তারিত:**
- এক process crash করলে অন্য process সাধারণত টিকে থাকে। Thread crash করলে পুরো process ব্যর্থ হতে পারে।
- Thread context switch সস্তা, process ভারী।
- Thread একই memory share করে, তাই lock বা synchronization দরকার। Deadlock আর race এড়ান।
- Process-এ communication: pipe, socket, shared memory, queue। Thread-এ shared variable বা queue।
- Python-এ GIL থাকায় CPU কাজে process (`multiprocessing`) ভালো; I/O-তে thread ভালো।
- Lua/Python-এ fork করা multithreaded process unsafe হতে পারে; `spawn` বা process pool ব্যবহার করুন।
- আধুনিক server-এ একাধিক process + async concurrency একসাথে চলে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Process আর thread-এর পার্থক্য কী?](../images/anim-bn-sec-06-12.svg)

---

## অতিরিক্ত প্রশ্ন ৪: File descriptor কী, "too many open files" মানে কী?

**ছোট উত্তর:** File descriptor হলো OS-এর কাছে খোলা file, socket বা pipe-এর integer handle। প্রতিটি process-এর একটা limit থাকে (`ulimit -n`)। Limit-এর বেশি খুললে "Too many open files" error আসে।

**উদাহরণ:**
```bash
ulimit -n
lsof -p <PID> | wc -l
```

**বিস্তারিত:**
- প্রতিটি HTTP connection বা socket, file, pipe আর epoll handle একটা descriptor নেয়। Leak হলে নতুন connection আসতে পারে না।
- Default soft limit 1024 অনেক server-এর জন্য কম। systemd unit-এ `LimitNOFILE` বাড়ান।
- Leak খুঁজুন: `/proc/<PID>/fd`, `lsof`; সময়ের সাথে সংখ্যা বাড়ছে কি না দেখুন।
- `finally` বা `with` দিয়ে সব file, stream আর socket বন্ধ করুন। Error path-এও close নিশ্চিত করুন।
- Reverse proxy-র idle timeout আর keepalive connection হিসাব করুন।
- `EMFILE` এলে connection pool, accept backlog আর idle connection limit দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: File descriptor কী, "too many open files" মানে কী?](../images/anim-bn-sec-06-13.svg)

---

## অতিরিক্ত প্রশ্ন ৫: Load average কী, কীভাবে পড়বেন?

**ছোট উত্তর:** Linux load average হলো গত ১, ৫ আর ১৫ মিনিটে CPU-তে চলতে অপেক্ষমাণ বা uninterruptible I/O-তে থাকা process-এর গড় সংখ্যা। CPU core-এর সংখ্যার উপরে গেলে সাধারণত system চাপে আছে। I/O wait বেশি হলে CPU খালি থেকেও load বেশি হতে পারে।

**উদাহরণ:**
```bash
uptime
nproc
cat /proc/loadavg
```

**বিস্তারিত:**
- `uptime` তিনটি মান দেখায়: 1, 5 আর 15 মিনিটের গড়।
- Load ≤ core সংখ্যা স্বাভাবিক। দীর্ঘসময় core-এর উপরে থাকলে request queue বাড়ে আর latency বাড়ে।
- Linux D-state (uninterruptible I/O) process-ও load-এ যোগ করে। তাই CPU কম ব্যবহার হলেও load বেশি হতে পারে।
- `top`, `mpstat` আর `iostat` দিয়ে user, sys, iowait আর steal দেখুন।
- Container-এ host-এর load নয়, নিজের CPU limit আর PSI (`/proc/pressure/cpu`) দেখুন।
- Autoscaling-এ CPU utilization আর load একসাথে দেখুন। একক sample নয়, time-series দেখুন।
- Build বা test-এর মতো সাময়িক spike আলাদা করুন; baseline বুঝে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: Load average কী, কীভাবে পড়বেন?](../images/anim-bn-sec-06-14.svg)

---

## দ্রুত রিভিশন: অনুশীলনের টপ ২০ প্রশ্ন

1. CI, continuous delivery ও continuous deployment-এর পার্থক্য
2. Blue-green, canary ও rolling-এর তুলনা
3. Image বনাম container; layer ও cache
4. ENTRYPOINT বনাম CMD
5. Multi-stage build ও image size
6. Container isolation: namespace ও cgroup
7. Kubernetes control plane component
8. Deployment, StatefulSet ও DaemonSet
9. Service type ও Ingress
10. Liveness, readiness ও startup probe
11. Request বনাম limit ও OOMKilled
12. `kubectl apply` flow / rolling update
13. Pending ও CrashLoopBackOff debug
14. Redis cache-aside ও stampede
15. Redis persistence: RDB বনাম AOF
16. Redis replication, Sentinel, Cluster
17. Kafka partition, key, consumer group
18. Kafka delivery semantics ও idempotent consumer
19. Kafka acks, ISR, min.insync.replicas
20. Timeout, jitter সহ retry, circuit breaker

![অ্যানিমেশন: দ্রুত রিভিশন: অনুশীলনের টপ ২০ প্রশ্ন](../images/anim-bn-sec-06-15.svg)
