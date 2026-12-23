# ১২. সার্ভার, ওয়েব সার্ভিং ও অপারেশন

![একটি ওয়েব request কীভাবে অ্যাপে পৌঁছায়](../images/server-request-path.png)

## সহজ কথায়

- Request যায় ব্রাউজার → proxy → অ্যাপ → ডাটাবেস → ফিরে আসে।
- Nginx সামনে থাকে। TLS, static ফাইল আর routing সামলায়।
- Gunicorn বা Uvicorn আপনার Python অ্যাপ চালায়।
- Health check আর পরিষ্কার stop (SIGTERM) zero downtime দেয়।
- প্রতিটি timeout পরের hop-এর চেয়ে বড় হতে হবে।
- 502 মানে অ্যাপে পৌঁছানো যাচ্ছে না। 504 মানে অ্যাপ খুব ধীর।

**ফ্রি ভিডিও দেখুন:**
- [How Nginx reverse proxy works](https://www.youtube.com/results?search_query=nginx+reverse+proxy+explained)
- [Gunicorn and Nginx for Django](https://www.youtube.com/results?search_query=gunicorn+nginx+django+deployment)
- [HTTP request lifecycle explained](https://www.youtube.com/results?search_query=http+request+lifecycle+explained)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): URL টাইপ করা থেকে পাতা দেখা পর্যন্ত ৬টি ধাপ।

![অ্যানিমেশন: ব্রাউজারে https://example.com খোলা](../images/anim-http-request.svg)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-12-1.svg)

---

## সহজ উদাহরণ: দুই সার্ভারে zero-downtime deploy

**ছোট উত্তর:** পুরোনো ভার্সনের পাশে নতুন ভার্সন চালু করুন। নতুনটি health check পাস করলে তবেই traffic বদলান। তারপর পুরোনোটি বন্ধ করুন।

**ধাপে ধাপে:**
1. Server v1 সব traffic সামলাচ্ছে আর সুস্থ।
2. অন্য port-এ server v2 চালু করুন। v1 তখনো ইউজার সামলাচ্ছে।
3. v2-তে `/health` ডাকুন। সে `200 OK` দেয়।
4. Proxy নতুন request v2-তে পাঠাতে শুরু করে।
5. v1 চলমান request শেষ করে, তারপর বন্ধ হয়।

```nginx
upstream app {
  server 127.0.0.1:8001;  # v1
  server 127.0.0.1:8002;  # v2, marked down until ready
}
```

![চলমান ফ্লো: নতুন ভার্সন চালু, health check, traffic বদল, পুরোনো drain](../images/anim-bn-12.svg)

**কী হচ্ছে:** ইউজার কখনো connection refused error দেখে না।

**কেন হচ্ছে:** Health check ব্যর্থ হলে কোনো ইউজার v2 দেখার আগেই deploy থামে। Graceful shutdown চলমান request শেষ করতে দেয়।

**ইন্টারভিউ টিপ:** বলুন, "নতুন চালু → health check → traffic বদল → পুরোনো drain।"

![অ্যানিমেশন: সহজ উদাহরণ: দুই সার্ভারে zero-downtime deploy](../images/anim-bn-sec-12-2.svg)

---

## প্রশ্ন ১. ব্রাউজার থেকে backend অ্যাপ পর্যন্ত একটি request ট্রেস করুন।

**ছোট উত্তর:** ব্রাউজার → DNS → TCP/TLS → load balancer/reverse proxy → application server → অ্যাপ code → ডাটাবেস/cache → একই পথে response।

**বিস্তারিত:**
1. **DNS:** hostname-কে IP-তে (CDN বা load balancer) বদলায়। TTL অনুযায়ী cache।
2. **TCP:** SYN/SYN-ACK/ACK। HTTP/3 UDP-তে QUIC ব্যবহার করে।
3. **TLS:** handshake আর certificate যাচাই (TLS 1.3 এক round trip)।
4. **HTTP request:** method, path, header, cookie, body।
5. **Edge/CDN/proxy:** TLS termination, caching, rate limiting, WAF, routing।
6. **App server:** WSGI/ASGI/HTTP-তে request পায়। Middleware, auth, routing, business logic।
7. **Data layer:** DB query (pooled connection), cache lookup, external API।
8. **Response:** status, header (`Cache-Control`, cookie, CORS), body। Keep-alive পরের request-এ connection আবার ব্যবহার করে।

**সিনিয়র উত্তর:** প্রতিটি hop-এ timeout আর failure mode আছে। Gateway timeout > app timeout > downstream timeout। Request ID দিন, যাতে log hop-এ hop মেলানো যায়।

![অ্যানিমেশন: প্রশ্ন ১. ব্রাউজার থেকে backend অ্যাপ পর্যন্ত একটি request ট্রেস করুন।](../images/anim-bn-sec-12-3.svg)

---

## প্রশ্ন ২. Reverse proxy কী, আর Nginx কী করে?

**ছোট উত্তর:** Reverse proxy অ্যাপ server-এর সামনে বসে client traffic পাঠায়। Nginx TLS terminate করে, static ফাইল দেয়, load-balance করে, ধীর client buffer করে, compress করে, rate-limit করে আর upstream রক্ষা করে।

**বিস্তারিত — সাধারণ config:**
```nginx
upstream api {
    server 10.0.0.11:8000;
    server 10.0.0.12:8000;
    keepalive 32;
}

server {
    listen 443 ssl http2;
    server_name api.example.com;

    ssl_certificate     /etc/letsencrypt/live/api.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;

    client_max_body_size 10m;
    gzip on;
    gzip_types application/json text/css application/javascript;

    location /static/ {
        alias /var/www/static/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        proxy_pass http://api;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
        proxy_connect_timeout 3s;
        proxy_read_timeout 30s;
        proxy_send_timeout 30s;
    }
}
```
- সবসময় `X-Forwarded-*` পাঠান; অ্যাপ সঠিক URL আর client IP পায় শুধু এগুলো দিয়ে, আর proxy header-কে বিশ্বাস করতে হবে।
- Upstream block-এ `keepalive` অ্যাপের সাথে connection জীবিত রাখে (`proxy_http_version 1.1` সহ)।
- `proxy_buffering` (ডিফল্ট on) ধীর client থেকে app worker বাঁচায়। Streaming/SSE response-এ বন্ধ করুন।
- Connection না ভেঙে config reload: `nginx -t && nginx -s reload`।
- Nginx event-driven; কয়েকটি worker অনেক concurrent connection সামলায়।

![অ্যানিমেশন: প্রশ্ন ২. Reverse proxy কী, আর Nginx কী করে?](../images/anim-bn-sec-12-4.svg)

---

## প্রশ্ন ৩. WSGI বনাম ASGI server কী, আর Gunicorn আর Uvicorn আলাদা কীভাবে?

**ছোট উত্তর:** WSGI হলো sync Python web interface (Gunicorn, uWSGI)। ASGI হলো async interface (Uvicorn, Hypercorn, Daphne), WebSocket-ও সমর্থন করে। Django ডিফল্টে WSGI; FastAPI/Starlette ASGI।

**বিস্তারিত:**
- **WSGI:** এক worker = একবারে এক request। Sync worker × worker process parallelism দেয়। Worker সূত্র: শুরুতে `(2 × CPU) + 1`, load test দিয়ে tune করুন।
- **Sync worker** blocking code পরিষ্কারভাবে চালায়। **Async worker** (gevent/eventlet) এক process-এ অনেক concurrent I/O সামলায়; monkey patching আর সতর্ক library দরকার।
- **ASGI:** HTTP/2, WebSocket, SSE, দীর্ঘ connection সমর্থন করে। Gunicorn-এর নিচে `uvicorn.workers.UvicornWorker` process management দেয়।
- Gunicorn master worker সামলায়, মৃত worker আবার চালায়, HUP-এ graceful reload করে, `--max-requests` দিয়ে memory recycle করে।
- FastAPI/Starlette-এর জন্য: `uvicorn app:app --workers 4`, বা ভালো process supervision-এর জন্য Gunicorn + Uvicorn worker।
- Gunicorn/Uvicorn সরাসরি ইন্টারনেটে খুলবেন না। সামনে Nginx/ALB দিন।
- Timeout: Gunicorn `--timeout` আটকে থাকা sync worker মারে; Uvicorn `--timeout-keep-alive` idle keep-alive সীমিত করে।

![অ্যানিমেশন: প্রশ্ন ৩. WSGI বনাম ASGI server কী, আর Gunicorn আর Uvicorn আলাদা কীভাবে?](../images/anim-bn-sec-12-5.svg)

---

## প্রশ্ন ৪. Zero downtime-এ deploy কীভাবে করবেন?

**ছোট উত্তর:** অন্তত দুটি instance চালান। Health-checked load balancer-এর পেছনে একবারে একটি deploy করুন। Migration backward compatible রাখুন। পুরোনো ভার্সন বন্ধ করার আগে connection drain করুন।

**বিস্তারিত:**
- Rolling deploy-এর ধাপ:
  1. নতুন image দিয়ে নতুন instance চালু করুন।
  2. Readiness-র অপেক্ষা করুন (অ্যাপ চালু, DB পৌঁছানো যায়, migration compatible)।
  3. Load balancer-এ যোগ করুন।
  4. একটি পুরোনো instance rotation থেকে সরান, চলমান request শেষ হওয়ার অপেক্ষা করুন (`terminationGracePeriodSeconds`, connection draining), তারপর বন্ধ করুন।
  5. পুনরাবৃত্তি করুন। উল্টো করে rollback।
- Health check: liveness (process জীবিত?) আর readiness (traffic দিতে পারবে?)। Dependency ডাউন বা instance drain হলে readiness ব্যর্থ হতে হবে।
- পুরোনো আর নতুন code একসাথে চলে → schema পরিবর্তন দুই দিকেই compatible হতে হবে (expand–contract)।
- Static asset: content-hashed filename, যাতে পুরোনো HTML rollout-এ পুরোনো asset লোড করতে পারে।
- WebSocket/লম্বা request: timeout দিয়ে drain করুন, বা client reconnect করুক। Blue-green তাৎক্ষণিক rollback দেয়, কিন্তু খরচ দ্বিগুণ।
- `kill -9` এড়ান। SIGTERM সামলান: নতুন request নেওয়া বন্ধ, চলমান শেষ, pool বন্ধ, exit।

![অ্যানিমেশন: প্রশ্ন ৪. Zero downtime-এ deploy কীভাবে করবেন?](../images/anim-bn-sec-12-6.svg)

---

## প্রশ্ন ৫. Linux সার্ভারে process আর service কীভাবে সামলাবেন?

**ছোট উত্তর:** Process supervisor (systemd, বা Kubernetes-এ orchestrator) দিয়ে অ্যাপ চালু, বন্ধ, restart করুন। Production-এ `nohup`-এ ভরসা করবেন না। আলাদা user দিন আর stdout/journald-এ log করুন।

**বিস্তারিত — systemd unit উদাহরণ:**
```ini
[Unit]
Description=My API
After=network.target

[Service]
User=app
WorkingDirectory=/srv/app
EnvironmentFile=/etc/myapp/env
ExecStart=/srv/app/venv/bin/gunicorn app.wsgi:application \
  --bind 127.0.0.1:8000 --workers 4 --timeout 30 \
  --access-logfile - --error-logfile -
Restart=on-failure
RestartSec=2
KillSignal=SIGTERM
TimeoutStopSec=30
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```
- `systemctl daemon-reload`, `systemctl restart myapp`, `journalctl -u myapp -f`।
- `Restart=on-failure` backoff সহ দ্রুত restart loop ঠেকায়।
- Non-root user হিসেবে চালান; least privilege; লেখার জায়গা সীমিত করুন।
- Log: stdout/stderr journald বা log collector-এ। ফাইল `logrotate` দিয়ে ঘোরান। Disk usage দেখুন — ভরা disk service ভাঙে।
- File descriptor limit: `Too many open files` দেখলে `LimitNOFILE` বাড়ান।
- Secret: `chmod 600` করা env ফাইল, বা secret manager। Image/code-এ secret বসাবেন না।

![অ্যানিমেশন: প্রশ্ন ৫. Linux সার্ভারে process আর service কীভাবে সামলাবেন?](../images/anim-bn-sec-12-7.svg)

---

## প্রশ্ন ৬. Load balancer আর health check কীভাবে কাজ করে?

**ছোট উত্তর:** Load balancer traffic সুস্থ backend-এ ছড়ায়। Health check অসুস্থ backend সরায়। Algorithm: round robin, least connections, IP hash। L7 (HTTP) path/host দেখে route আর retry করে; L4 (TCP) IP/port দেখে।

**বিস্তারিত:**
- **Algorithm:**
  - Round robin: সহজ; প্রতি request সমান খরচ।
  - Least connections: request-এর সময় আলাদা হলে ভালো।
  - IP hash / consistent hash: প্রতি client sticky; session-এ কাজে লাগে, NAT-এর পেছনে balance খারাপ।
  - Weighted: আলাদা instance size বা canary release-এ।
- **Health check সেটিং:** interval, timeout, healthy/unhealthy threshold। খুব আগ্রাসী → flapping আর ভুল removal। খুব ধীর → মৃত backend-এ traffic।
- শুধু TCP connect নয়, আসল readiness endpoint দেখুন যা গুরুত্বপূর্ণ dependency আর অ্যাপের অবস্থা যাচাই করে।
- Retry: শুধু idempotent request বা idempotency key সহ, আর সীমিত বার। Overload-এ retry load দ্বিগুণ করে।
- Cross-zone balancing, connection draining, slow start scaling আর deploy-এ সাহায্য করে।
- LB-তে TLS: কোথায় terminate হবে ঠিক করুন আর অ্যাপ যেন সঠিক client IP/proto header পায়।

![অ্যানিমেশন: প্রশ্ন ৬. Load balancer আর health check কীভাবে কাজ করে?](../images/anim-bn-sec-12-8.svg)

---

## প্রশ্ন ৭. TLS certificate আর security header কীভাবে সামলাবেন?

**ছোট উত্তর:** Load balancer বা Nginx-এ managed service বা Let's Encrypt-এর বৈধ certificate দিয়ে TLS terminate করুন। স্বয়ংক্রিয়ভাবে renew করুন আর expire-এর আগে alert দিন। HTTP-কে HTTPS-এ redirect করুন। Security header দিন।

**বিস্তারিত:**
- Certbot বা ACME client দিয়ে Let's Encrypt; timer দিয়ে renew আর server reload। Wildcard certificate-এ DNS-01 দরকার।
- HSTS: ছোট max-age দিয়ে শুরু করুন, সব জায়গায় HTTPS নিশ্চিত হলে বাড়ান। ফেরানো কঠিন।
- Security header:
  - `Content-Security-Policy`: script/style source সীমিত করে। Report-only mode-এ শুরু করুন।
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` বা CSP `frame-ancestors`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy`
- Cookie flag: `Secure`, `HttpOnly`, `SameSite`।
- CORS: origin-এর স্পষ্ট allowlist; যেকোনো `Origin` ফেরত দেবেন না। Preflight `OPTIONS` সামলাতে হবে।
- TLS config: TLS 1.2+, আধুনিক cipher, OCSP stapling, দুর্বল protocol বন্ধ।

![অ্যানিমেশন: প্রশ্ন ৭. TLS certificate আর security header কীভাবে সামলাবেন?](../images/anim-bn-sec-12-9.svg)

---

## প্রশ্ন ৮. Web application কীভাবে scale করবেন?

**ছোট উত্তর:** আগে vertical (বড় মেশিন), কারণ সহজ। দরকারে horizontal (আরও stateless instance)। State শেয়ার করা store-এ নিন (DB, Redis, object storage)। Cache, queue আর archive দিয়ে load কমান।

**বিস্তারিত:**
- Vertical: দ্রুত লাভ, কিন্তু মেশিনের সীমা আর single point of failure।
- Horizontal-এ stateless app instance দরকার: session Redis/cookie-তে, upload object storage-এ, local-only cache ধরে নয়, idempotent background job, sticky-session ছাড়া ডিজাইন।
- Bottleneck যে ক্রমে আসে: app CPU → DB → external call → storage/bandwidth। সব নয়, bottleneck-ই scale করুন।
- Read scaling: caching (memory, Redis, CDN), read replica, denormalized read model।
- Write scaling: queue, batching, partitioning/sharding, async processing।
- Rate limiting আর backpressure spike-এ সিস্টেম বাঁচায়। ভেঙে পড়ার বদলে দ্রুত 429/503 দিন।
- আগে/পরে মাপুন: throughput, p95/p99 latency, saturation, error rate। বাস্তব mix দিয়ে load test করুন।

![অ্যানিমেশন: প্রশ্ন ৮. Web application কীভাবে scale করবেন?](../images/anim-bn-sec-12-10.svg)

---

## প্রশ্ন ৯. Scenario: Nginx 502 Bad Gateway দিচ্ছে। কীভাবে debug করবেন?

**উত্তরের গঠন:**
1. 502 মানে Nginx upstream থেকে বৈধ response পায়নি।
2. Nginx error log দেখুন: `tail -f /var/log/nginx/error.log`। সাধারণত কারণ লেখা থাকে (connection refused, upstream timed out, prematurely closed, too big header)।
3. **Connection refused:** অ্যাপ crash করেছে বা listen করছে না। `systemctl status app`, `ss -tulpn | grep 8000`, অ্যাপ log দেখুন।
4. **Upstream timed out / 504:** অ্যাপ ধীর বা আটকে। Event loop lag/CPU/DB connection দেখুন।
5. **Worker killed:** OOM। `dmesg | tail`, `journalctl -k`, memory limit আর exit code 137 দেখুন।
6. **Connection reset / prematurely closed:** request-এর মাঝে অ্যাপ crash, বা Gunicorn আর Nginx-এর timeout mismatch। Timeout মেলান।
7. **Too many open files / listen backlog full:** `ulimit -n`, socket backlog আর limit দেখুন।
8. তাৎক্ষণিক প্রশমন: restart, scale out, rollback। তারপর মূল কারণ ঠিক করুন আর upstream error-এ alert দিন; readiness check দিন যাতে খারাপ instance rotation ছাড়ে।

![অ্যানিমেশন: প্রশ্ন ৯. Scenario: Nginx 502 Bad Gateway দিচ্ছে। কীভাবে debug করবেন?](../images/anim-bn-sec-12-11.svg)

---

## প্রশ্ন ১০. Scenario: সার্ভার ধীর আর CPU ১০০%। কী করবেন?

**উত্তরের গঠন:**
1. পরিধি নিশ্চিত করুন: একটি host না সব? একটি process না পুরো মেশিন? কখন থেকে? কোনো deploy বা traffic বদল?
2. `top -H` দিয়ে hot thread আর process খুঁজুন। Load average আর `iowait` দেখুন (`vmstat 1`)।
3. একটি process hot হলে profile করুন (`py-spy`, Node `--cpu-prof`, `perf`)। Hot loop, দামি serialization, regex, image processing, বা retry storm খুঁজুন।
4. অনেক app worker hot হলে: traffic spike, নতুন ভারী endpoint, বা খারাপ deploy। Baseline-এর সাথে তুলনা করুন।
5. GC pause আর memory pressure দেখুন: `free -m`, swap usage।
6. তাৎক্ষণিক প্রশমন: rollback, scale out, cache/CDN চালু, rate-limit বা load shed, আটকে থাকা process restart।
7. মূল কারণ ও প্রতিরোধ: load test, endpoint profile, CPU saturation আর p99 latency-তে alert, rate limit আর autoscaling।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: সার্ভার ধীর আর CPU ১০০%। কী করবেন?](../images/anim-bn-sec-12-12.svg)

---

## প্রশ্ন ১১. Static asset আর API-তে HTTP caching কীভাবে সেট করবেন?

**ছোট উত্তর:** Static asset-এ hash করা filename সহ লম্বা `Cache-Control` দিন। API-তে `ETag` বা `Last-Modified` দিয়ে revalidate করান। সামনে CDN বা shared cache দিন, আর private/authenticated response কখনো shared cache-এ cache করবেন না।

**বিস্তারিত:**
- Static ফাইল: নামে content hash থাকলে `Cache-Control: public, max-age=31536000, immutable`।
- HTML: `Cache-Control: no-cache` (revalidate) বা ছোট `max-age`, যাতে deploy দ্রুত দেখা যায়।
- API: `ETag` + `If-None-Match` কিছু না বদলালে 304 দেয়। Response বদলানো header-এ `Vary` দিন।
- `private` CDN আর proxy-কে ইউজার ডাটা cache করা থেকে ঠেকায়। `s-maxage` CDN-এর সময় আলাদা ঠিক করে।
- Response আলাদা হলে cache key-তে auth বা user identity রাখুন। এক ইউজারের response যেন অন্য ইউজারে না যায়।
- Deploy-এ renamed path-এর CDN cache purge করুন; পুরোনো hashed ফাইল কিছুদিন রাখুন।
- `curl -I` আর browser dev tool দিয়ে header ঠিক আছে কি না দেখুন।

![অ্যানিমেশন: প্রশ্ন ১১. Static asset আর API-তে HTTP caching কীভাবে সেট করবেন?](../images/anim-bn-sec-12-13.svg)

---

## প্রশ্ন ১২. HTTP/1.1, HTTP/2 আর HTTP/3-এর পার্থক্য?

**ছোট উত্তর:** HTTP/1.1 একটি connection-এ মোটামুটি একবারে এক request পাঠায়। HTTP/2 একটি TCP connection-এ অনেক request multiplex করে আর header compress করে। HTTP/3 QUIC (UDP)-তে চলে, তাই একটি packet হারালে কম request আটকায় আর connection দ্রুত হয়।

**উদাহরণ:** ব্রাউজার CDN-তে একটি connection খোলে। HTTP/2-তে সেই এক connection-এ HTML, CSS, JS আর ২০টি ছবি সমান্তরাল stream হিসেবে চায়।

**বিস্তারিত:**
- HTTP/1.1 TCP connection জীবিত রাখে, কিন্তু head-of-line blocking এড়াতে ব্রাউজার প্রতি host-এ প্রায় ৬টি connection খোলে।
- HTTP/2 binary frame আর HPACK header compression ব্যবহার করে। একটি ধীর stream TCP connection-এ সব stream আটকাতে পারে।
- HTTP/3 প্রতিটি stream QUIC-এ রাখে। একটি packet হারালে শুধু সেই stream ক্ষতিগ্রস্ত হয়। মোবাইল আর lossy নেটওয়ার্কে ভালো।
- HTTP/2 আর HTTP/3-এ HTTPS দরকার। TLS handshake-এ ALPN protocol বাছে।
- Nginx: `listen 443 ssl http2;` (নতুন version-এ `http2 on;`)। CDN সাধারণত HTTP/3 নিজেই চালু করে।

![অ্যানিমেশন: প্রশ্ন ১২. HTTP/1.1, HTTP/2 আর HTTP/3-এর পার্থক্য?](../images/anim-bn-sec-12-14.svg)

---

## প্রশ্ন ১৩. Linux সার্ভারে বেশি memory ব্যবহার কীভাবে debug করবেন?

**ছোট উত্তর:** কোন process memory নিচ্ছে খুঁজুন, সময়ের সাথে বাড়ছে কি না দেখুন, leak বা বড় request খুঁজুন। `ps`, `top`, `/proc` আর heap tool ব্যবহার করুন। তারপর process সীমিত করুন আর কারণ ঠিক করুন।

**উদাহরণ:**
```bash
ps aux --sort=-%mem | head
grep VmRSS /proc/<pid>/status
pmap -x <pid> | tail
dmesg -T | grep -i oom
```

**বিস্তারিত:**
- `free -h` host memory দেখায়। Container-এ cgroup limit-ও দেখুন।
- Leak load ছাড়াই বাড়ে। Spike বড় request বা batch job-এর পরে আসে। Page cache স্বাভাবিক আর reclaim হয়।
- `dmesg`-এ OOM killer log কোন process মেরেছে বলে দেয়।
- Node: `--inspect` আর heap snapshot। Python: `tracemalloc` বা `memray`। Java: heap dump।
- খোলা ফাইল আর connection-ও দেখুন: `lsof -p <pid> | wc -l`।
- systemd-এ `MemoryMax=` বা Kubernetes memory limit দিন। Restart সমস্যা লুকায়, তাই leak ঠিক করুন।

![অ্যানিমেশন: প্রশ্ন ১৩. Linux সার্ভারে বেশি memory ব্যবহার কীভাবে debug করবেন?](../images/anim-bn-sec-12-15.svg)

---

## প্রশ্ন ১৪. সবচেয়ে সাধারণ HTTP status code আর তাদের মানে?

**ছোট উত্তর:** 2xx সফলতা, 3xx redirect, 4xx client-এর ভুল, 5xx server-এর ভুল। ক্ষেত্র অনুযায়ী সঠিক code দিন, আর API client-এর জন্য সঠিক code ফেরত দিন।

**উদাহরণ:** `POST /orders` `201 Created` আর `Location` header দেয়। একই request একই idempotency key দিয়ে আবার এলে `200`। ভুল body `400` বা `422`। অজানা order `404`। বেশি request `429` সাথে `Retry-After`। Downstream ডাউন `502`, ধীর downstream `504`।

**বিস্তারিত:**
- 401 মানে লগইন নেই বা ভুল token। 403 মানে লগইন আছে কিন্তু অনুমতি নেই।
- 301 স্থায়ী redirect, ব্রাউজার cache করে। 302 আর 307 সাময়িক। 307 method আর body রাখে।
- 304 Not Modified `ETag` বা `Last-Modified` দিয়ে conditional caching সমর্থন করে।
- 409 Conflict ডুপ্লিকেট আর state conflict-এ। 422 প্রায়ই validation error-এ।
- 5xx শুধু safe বা idempotent request-এ retry করা নিরাপদ।
- পুরো API-তে একই error আকার রাখুন, যেমন `{code, message, details}`।

![অ্যানিমেশন: প্রশ্ন ১৪. সবচেয়ে সাধারণ HTTP status code আর তাদের মানে?](../images/anim-bn-sec-12-16.svg)

---

## প্রশ্ন ১৫. Sticky session কী, আর কেন এড়াবেন?

**ছোট উত্তর:** Sticky session load balancer-কে এক ইউজারের প্রতিটি request একই server-এ পাঠায়। যেসব অ্যাপ session state server memory-তে রাখে তাদের জন্য। Stateless server আর Redis/সigned cookie-তে session ভালো।

**উদাহরণ:** ইউজার লগইন করল, session ডাটা app-1-এর memory-তে গেল। Stickiness ছাড়া পরের request app-2-তে গিয়ে ইউজার লগআউট হয়ে যায়। Redis session store থাকলে যেকোনো server যেকোনো request সামলাতে পারে।

**বিস্তারিত:**
- Sticky session load অসম করে। Deploy আর scale-in session ধরা server-কে মেরে ফেলে।
- Cache hit কমে, কারণ asset/response প্রতি server-এ আলাদা।
- শুধু পুরোনো অ্যাপে ব্যবহার করুন যা দ্রুত বদলানো যায় না। Stickiness window ছোট রাখুন।
- আসল কারণ ঠিক করুন: session state শেয়ার করা store বা signed, encrypted cookie-তে নিন।
- Deploy-এ health check আর drain নিয়ম তখনো দরকার।
- একটি server মেরে দেখুন ইউজার লগইন থাকে কি না।

![অ্যানিমেশন: প্রশ্ন ১৫. Sticky session কী, আর কেন এড়াবেন?](../images/anim-bn-sec-12-17.svg)

---

## প্রশ্ন ১৬. Unix domain socket কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Unix domain socket হলো ফাইল path-এর মতো দেখতে স্থানীয় endpoint। দ্রুত আর নেটওয়ার্ক stack এড়ায়। Nginx থেকে Gunicorn, বা অ্যাপ থেকে স্থানীয় service বা Docker daemon-এর জন্য ব্যবহার করুন।

**উদাহরণ:**
```nginx
upstream app {
  server unix:/run/gunicorn.sock;
}
```
```bash
curl --unix-socket /var/run/docker.sock http://localhost/version
```

**বিস্তারিত:**
- TCP loopback-এর চেয়ে দ্রুত আর কম overhead।
- শুধু এক মেশিনে কাজ করে। দূরের client-এ TCP দরকার।
- ফাইল permission access নিয়ন্ত্রণ করে। Owner আর mode সেট করুন যাতে শুধু web server আর অ্যাপ ব্যবহার করতে পারে।
- Nginx-এর 502 মানে socket নেই, permission ভুল, বা অ্যাপ ডাউন।
- systemd socket বানিয়ে socket activation দিয়ে service-কে দিতে পারে।
- কিছু proxy আর worker সরাসরি Unix socket সমর্থন করে। নিজের server option দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৬. Unix domain socket কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-12-18.svg)

---

## অতিরিক্ত প্রশ্ন ১: `proxy_pass`-এ trailing slash-এর পার্থক্য কী?

**ছোট উত্তর:** `location /api/ { proxy_pass http://app/; }` — `/api/` বাদ দিয়ে বাকিটা পাঠায়। Trailing slash না থাকলে (`proxy_pass http://app;`) পুরো path পাঠায়। ভুল হলে 404 আসে।

**বিস্তারিত:**
- `/api/users` → `http://app/users` (slash সহ), বনাম `http://app/api/users` (slash ছাড়া)।
- Rewrite দরকার হলে স্পষ্ট নিয়ম লিখুন।
- `curl -v` দিয়ে আসল path যাচাই করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: proxy_pass-এ trailing slash-এর পার্থক্য কী?](../images/anim-bn-sec-12-19.svg)

---

## অতিরিক্ত প্রশ্ন ২: Gunicorn worker মরে গেলে কী হয়?

**ছোট উত্তর:** Gunicorn master মৃত worker আবার চালায়। কিন্তু বারবার মারা গেলে memory leak, timeout, বা crash বাগ আছে। Log দেখে কারণ ঠিক করুন।

**বিস্তারিত:**
- `--max-requests` আর `--max-requests-jitter` দিয়ে নিয়মিত recycle।
- `--timeout` আটকে থাকা worker মারে; log-এ "Worker timeout" দেখুন।
- OOM হলে exit code 137 আর `dmesg` দেখুন।
- Worker সংখ্যা CPU-র সাথে মেলান; বেশি worker memory চাপ বাড়ায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Gunicorn worker মরে গেলে কী হয়?](../images/anim-bn-sec-12-20.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Graceful shutdown-এ অ্যাপ কী করবে?

**ছোট উত্তর:** SIGTERM পেলে নতুন request নেওয়া বন্ধ, চলমান request শেষ, DB connection বন্ধ, তারপর exit। এর বেশি সময় লাগলে orchestrator SIGKILL দেয়।

**বিস্তারিত:**
- Readiness আগে fail করুন, যাতে load balancer traffic সরায়।
- `terminationGracePeriodSeconds` বা systemd `TimeoutStopSec` অ্যাপের সবচেয়ে ধীর request-এর চেয়ে বড় দিন।
- Background job চলমান থাকলে checkpoint করে থামুন।
- Queue consumer হলে message ack না করে ছাড়ুন, যাতে অন্য worker নেয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Graceful shutdown-এ অ্যাপ কী করবে?](../images/anim-bn-sec-12-21.svg)

---

## Scenario প্রশ্ন

**"Deploy-এর সময় ইউজার 502 দেখছে।"**
- নতুন instance readiness পাস করার আগেই traffic পাচ্ছে কি না দেখুন।
- পুরোনো instance drain না করেই বন্ধ হচ্ছে কি না দেখুন।
- App startup-এ DB connection ব্যর্থ হলে readiness fail করুন।
- Rollback করে আগে পরিষেবা ফেরান, তারপর কারণ ঠিক করুন।

**"API মাঝে মাঝে 504 দেয়, DB ধীর নয়।"**
- App worker saturation বা event loop block দেখুন।
- Slow external API call-এ timeout আছে কি না দেখুন।
- Nginx `proxy_read_timeout` আর app timeout মেলান।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-12-22.svg)

---

## অতিরিক্ত প্রশ্ন ৪: grep, awk আর sed-এর মানে কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** `grep` মানে "global regular expression print": প্যাটার্নের সাথে মিল থাকা লাইন খুঁজে বের করে। `awk`-এর নাম লেখকদের নাম থেকে (Aho, Weinberger, Kernighan): এটি কলাম বেছে নেয় আর ছোট হিসাব করে। `sed` মানে "stream editor": stream বা ফাইলের টেক্সট বদলায়। খোঁজার জন্য grep, কলাম পড়া আর যোগের জন্য awk, আর replace করার জন্য sed ব্যবহার করুন।

**উদাহরণ:**
```bash
grep -c ' 500 ' /var/log/nginx/access.log     # 500 রেসপন্স গণনা
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head   # টপ IP
sed -i.bak 's/old.example.com/new.example.com/g' /etc/nginx/nginx.conf   # replace করে ব্যাকআপ রাখুন
```

**কেন আর কখন:**
- দ্রুত খোঁজার জন্য `grep`: error code, user ID, বা অনেক ফাইলে একটা শব্দ (`-r`), লাইন নম্বরসহ (`-n`), না মেলা লাইন (`-v`), extended regex (`-E`), বা আশপাশের লাইন (`-C 2`)।
- উত্তর যখন কোনো কলামে, তখন `awk`: response time, size, গণনা, যোগফল। CSV-র জন্য `-F,`, প্রথম ঘরের জন্য `$1`, শেষ ঘরের জন্য `$NF`, সারি নম্বরের জন্য `NR`, আর যোগফলের জন্য `END { print sum }`।
- ফাইল বা pipeline-এ লাইন বদলাতে বা মুছতে `sed`। `s/old/new/g` একটি লাইনের সব মিল বদলায়। `-i.bak` ফাইল বদলে আগের ভার্সনের ব্যাকআপ রাখে। config এডিটের আগে `-i` ছাড়া টেস্ট করুন।

**সিনিয়র উত্তর:** `grep` টেক্সট খোঁজে, `awk` ঘর পড়ে, `sed` টেক্সট বদলায়। ব্যাকআপ আর `nginx -t`-এর মতো config টেস্ট ছাড়া live config-এ `sed` চালাবেন না। ছোট কমান্ডের pipeline দীর্ঘ shell script-এর চেয়ে সহজে debug হয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: grep, awk আর sed-এর মানে কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-12-30.svg)

---

## অতিরিক্ত প্রশ্ন ৫: টিউটোরিয়াল: grep আর awk দিয়ে Nginx access log কীভাবে পড়ব?

**ছোট উত্তর:** একটি log লাইন দেখতে এমন: `203.0.113.5 - - [18/Dec/2026:10:00:01 +0600] "GET /api/orders HTTP/1.1" 500 512`। প্রথম ঘর IP, request কোটেশনের ভেতরে, আর তার ঠিক পরেই status code। গণনার আগে ফরম্যাট যাচাই করুন।

**টিউটোরিয়াল:**
```bash
# ১. log ফরম্যাট দেখুন: ঘরগুলো কি space দিয়ে আলাদা? সময় কি [ ]-এর ভেতরে?
head -n 3 /var/log/nginx/access.log

# ২. grep দিয়ে 500 রেসপন্স গণনা
#    combined ফরম্যাটে status হলো $9, URL হলো $7, আর bytes হলো $10।
grep -c ' 500 ' /var/log/nginx/access.log

# ৩. টপ ১০টি IP
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -10

# ৪. টপ ১০টি ব্যর্থ URL (status 500)
awk '$9 == 500 {print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -10

# ৫. status 200-এর মোট response bytes
awk '$9 == 200 {sum += $10} END {printf "%.1f MB\n", sum/1024/1024}' /var/log/nginx/access.log

# ৬. প্রতি মিনিটে request (সময়ের ঘর ব্যবহার করে)
awk '{print substr($4, 2, 17)}' /var/log/nginx/access.log | sort | uniq -c | tail -20
```

**কেন আর কখন:**
- একটা শর্তের জন্য grep দ্রুত ("সব 500 লাইন দেখাও")। কিন্তু IP-ভিত্তিক গণনা, টপ URL বা যোগফল দরকার হলে এটি ধীর। awk ঘরগুলো পড়ে একবারেই হিসাব করে।
- `sort | uniq -c | sort -rn` একই মান বারবার এলে সেগুলোকে ক্রমে সাজায়। log দেখা কমান্ডের সাধারণ গড়ন এটাই।
- গণনায় ভরসা করার আগে সবসময় `head -n 3` চালান আর প্যাটার্ন `grep` দিয়ে যাচাই করুন। একটা বাড়তি কোট বা ভিন্ন log ফরম্যাট ভুল উত্তর দেয়।
- log যদি compressed হয়, `cat` আর `grep`-এর বদলে `zcat` বা `zgrep` ব্যবহার করুন: `zgrep -c ' 500 ' /var/log/nginx/access.log.1.gz`।

**সিনিয়র উত্তর:** ব্যস্ত production disk-এ peak time-এ ভারী scan চালাবেন না। আগে log কপি বা rotate করুন। দীর্ঘমেয়াদি প্রশ্নের জন্য Loki, Elasticsearch, বা OpenTelemetry-র মতো index tool ব্যবহার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: টিউটোরিয়াল: grep আর awk দিয়ে Nginx access log কীভাবে পড়ব?](../images/anim-bn-sec-12-24.svg)

---

## অতিরিক্ত প্রশ্ন ৬: Ubuntu-তে /etc মানে কী, আর "etc." মানে কী?

**ছোট উত্তর:** `/etc` হলো সিস্টেম config ফাইলের ডিরেক্টরি। এর পূর্ণরূপ "editable text configuration" (আধুনিক নাম; আগে ছিল "etcetera")। সাধারণ ইংরেজিতে "etc." মানে "ইত্যাদি" (et cetera)। `ls /etc`-এ path মানে config ফোল্ডার। `grep, awk, etc.`-এ "etc." মানে "এবং এ জাতীয় আরও tool"।

**উদাহরণ:**
```bash
ls /etc/nginx/            # Nginx config ফাইল
cat /etc/os-release       # Ubuntu ভার্সন
cat /etc/hosts            # লোকাল name -> IP ম্যাপ
sudo nano /etc/nginx/sites-available/default   # root অনুমতি নিয়ে এডিট
```

**কেন আর কখন:**
- `/etc`-এ থাকে এমন সেটিংস যা restart-এর পরও থাকে। `/var/log`-এ log, `/var/lib`-এ service data, `/run`-এ runtime ফাইল, `/home`-এ user ফাইল। অ্যাপের config সঠিক জায়গায় রাখুন, যাতে ব্যাকআপ আর permission পরিষ্কার থাকে।
- Config ফাইল editable text হওয়া ইচ্ছাকৃত: Git-এ দেখা যায়, diff করা যায়, Ansible বা ছোট script দিয়ে বদলানো যায়।
- এডিটের পর reload-এর আগে service টেস্ট করুন: `sudo nginx -t && sudo systemctl reload nginx`।

**সিনিয়র উত্তর:** secret manager বা সীমিত permission-এর environment ফাইল থাকলে `/etc`-এ সাদা টেক্সটে secret রাখবেন না। ফাইল ওখানে রাখতেই হলে mode `600` আর owner `root` দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৬: Ubuntu-তে /etc মানে কী, আর "etc." মানে কী?](../images/anim-bn-sec-12-25.svg)

---

## অতিরিক্ত প্রশ্ন ৭: Ubuntu সার্ভারের সাধারণ কমান্ডের নামের মানে কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** অনেক নাম কয়েকটি ইংরেজি শব্দের সংক্ষিপ্ত রূপ: `sudo` = substitute user do (root হিসেবে চালানো), `apt` = advanced package tool, `systemctl` = system control, `journalctl` = journal control, `chmod` = change mode, `chown` = change owner, `tail` = ফাইলের শেষ অংশ, `less` = টেক্সট পাতা ধরে পড়া, `ss` = socket statistics, `ps` = process status, `df` = disk free, `du` = disk usage, `curl` = client URL, `find` = ফাইল খোঁজা, আর `xargs` = execute arguments।

**উদাহরণ:**
```bash
sudo apt update && sudo apt install nginx     # প্যাকেজ ইনস্টল
systemctl status nginx                        # service চলছে কি?
journalctl -u nginx -n 50 --no-pager          # শেষ ৫০টি service log লাইন
chmod 640 /etc/nginx/nginx.conf               # owner rw, group r, অন্যরা কিছুই না
chown www-data:www-data /var/www/app          # ফাইল web user-কে দিন
ss -tulpn | grep :443                         # 443 পোর্টে কে শুনছে?
ps aux --sort=-%mem | head                    # বেশি memory ব্যবহারকারী process
df -h && du -sh /var/log/*                    # disk খালি জায়গা আর ফোল্ডারের আকার
curl -I http://localhost/health               # HTTP রেসপন্স দেখুন
```

**কেন আর কখন:**
- প্যাকেজ আর service: `apt` সফটওয়্যার ইনস্টল করে। `systemctl` service চালু, বন্ধ, enable আর চেক করে।
- Log আর process: `journalctl` systemd log পড়ে। `tail -f` live log দেখায়। `ps` আর `top` process দেখায়।
- ফাইল আর permission: `chmod` অনুমতি বদলায়। `chown` মালিক বদলায়। `find` নাম, আকার বা সময় দিয়ে ফাইল খোঁজে।
- নেটওয়ার্ক আর HTTP: `ss` খোলা পোর্ট আর socket দেখায়। `curl` ব্রাউজার ছাড়াই endpoint টেস্ট করে।
- সাহায্য: `man grep` বা `কমান্ড --help` প্রতিটি flag ব্যাখ্যা করে। ইন্টারনেট থেকে কমান্ড কপি করার আগে manual দেখুন।

**সিনিয়র উত্তর:** config বদলালে `systemctl reload` ব্যবহার করুন, আর দরকার হলেই কেবল `systemctl restart`। Restart খোলা connection কেটে দেয়; reload দেয় না। service কোনটি সমর্থন করে তা জেনে রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৭: Ubuntu সার্ভারের সাধারণ কমান্ডের নামের মানে কী, আর কখন ব্যবহা](../images/anim-bn-sec-12-26.svg)

---

## অতিরিক্ত প্রশ্ন ৮: find আর xargs একসাথে কীভাবে কাজ করে, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** `find` নাম, ধরন, আকার, সময় বা permission দিয়ে ফাইল খোঁজে। `xargs` standard input থেকে নামের তালিকা নিয়ে আরেকটি কমান্ডে argument হিসেবে পাঠায়। কমান্ডে ফাইলের নাম argument হিসেবে দরকার হলে, সাধারণ টেক্সট হিসেবে নয়, তখন দুটো একসাথে ব্যবহার করুন।

**উদাহরণ:**
```bash
# পুরোনো .log ফাইল খুঁজে gzip করুন
find /var/log/app -name '*.log' -mtime +7 -print0 | xargs -0 gzip

# যেসব ফাইলে একটি string আছে, শুধু নাম দেখান
find /srv/app -type f -name '*.js' -print0 | xargs -0 grep -l 'deprecated'

# ৩০ দিনের পুরোনো ফাইল মুছুন (আগে তালিকা দেখুন!)
find /tmp/uploads -type f -mtime +30
find /tmp/uploads -type f -mtime +30 -delete
```

**কেন আর কখন:**
- `find ... -print0 | xargs -0 ...` ফাইলের নামে space বা newline থাকলেও নিরাপদে কাজ করে। `-0` ছাড়া space থাকা নামে কমান্ড ভেঙে যায়।
- xargs দরকার না হলে `-exec ... {} +` ব্যবহার করুন: `find /srv/app -name '*.bak' -exec rm {} +`।
- কিছু মুছার বা বদলানোর আগে তালিকা print করুন। ছোট ফোল্ডারে আগে টেস্ট করুন।

**সিনিয়র উত্তর:** `xargs` আর ধ্বংসাত্মক কমান্ডে সাবধান থাকুন। একটা ভুল path ভুল ফাইল মুছে ফেলতে পারে। কড়া filter দিয়ে `-delete` বা `+` সহ `-exec` ব্যবহার করুন, আর কী বদলাল তার log রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৮: find আর xargs একসাথে কীভাবে কাজ করে, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-12-27.svg)

---

## অতিরিক্ত প্রশ্ন ৯: sed দিয়ে config ফাইলের টেক্সট কীভাবে নিরাপদে বদলাব?

**ছোট উত্তর:** আগে standard output-এ `sed` চালিয়ে টেস্ট করুন। তারপর `-i.bak` দিয়ে ফাইল এডিট করে ব্যাকআপ রাখুন। বিশেষ অক্ষর escape করুন, আর এমন প্যাটার্ন নিন যা খুব বেশি মিল ফেলবে না।

**উদাহরণ:**
```bash
# ১. পরিবর্তন দেখুন (কিছুই লেখা হয় না)
sed 's/worker_processes 1;/worker_processes auto;/' /etc/nginx/nginx.conf

# ২. জায়গাতেই এডিট করুন আর ব্যাকআপ ফাইল রাখুন
sudo sed -i.bak 's/worker_processes 1;/worker_processes auto;/' /etc/nginx/nginx.conf

# ৩. ফল দেখুন আর service টেস্ট করুন
grep worker_processes /etc/nginx/nginx.conf
sudo nginx -t && sudo systemctl reload nginx
```

**কেন আর কখন:**
- `s/old/new/g` প্রতি লাইনে সব মিল বদলায়; `s/old/new/` শুধু প্রথমটি। মিল সীমিত করতে লাইন নম্বর বা `^worker_processes`-এর মতো প্যাটার্ন দিন।
- `-i` ফাইলে লেখে। `-i.bak` ফাইলে লিখে আগের ভার্সনের `file.bak` সেভ করে।
- বড় বা গঠনগত এডিটে (JSON, YAML) আসল parser বা ফরম্যাট মানে এমন tool ব্যবহার করুন। `sed` কোট বা indentation ভেঙে দিতে পারে।

**সিনিয়র উত্তর:** production-এ config management tool বা রিভিউ করা commit দিয়ে বদলান, আর rollback সহজ রাখুন। `sed -i` এক সার্ভারে দ্রুত ঠিক করে, কিন্তু কোনো ইতিহাস রাখে না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৯: sed দিয়ে config ফাইলের টেক্সট কীভাবে নিরাপদে বদলাব?](../images/anim-bn-sec-12-28.svg)

---

## অতিরিক্ত প্রশ্ন ১০: pipe কেন ব্যবহার করি, আর `command1 | command2` কীভাবে পড়ব?

**ছোট উত্তর:** pipe `|` বাঁ দিকের কমান্ডের standard output ডান দিকের কমান্ডের standard input-এ পাঠায়। এতে ছোট একটা প্রশ্ন ধাপে ধাপে সাজানো যায়: লাইন দেখাও, কলাম নাও, সাজাও, গণনা করো, টপ ১০ দেখাও। প্রতিটি কমান্ড একটা কাজ করে।

**উদাহরণ:**
```bash
# কোন URL-এ সবচেয়ে বেশি 404 রেসপন্স?
awk '$9 == 404 {print $7}' /var/log/nginx/access.log \
  | sort | uniq -c | sort -rn | head -10

# status সহজে মেলানো গেলে আগে grep দিয়ে একই কাজ:
grep ' 404 ' /var/log/nginx/access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head
```

**কেন আর কখন:**
- pipe temporary ফাইল এড়ায় আর কমান্ড live রাখে: একটা ধাপ যোগ বা বাদ দিয়ে টেস্ট করা যায়।
- ডেটা বাঁ থেকে ডানে যায়। উত্তর ভুল হলে যেকোনো ধাপের পরে `head -n 20` দিয়ে দেখুন সেটা কী print করছে।
- মাঝখানে কপি রাখতে চাইলে `tee file`, আর শেষ ফল সেভ করতে চাইলে `> file` ব্যবহার করুন।

**সিনিয়র উত্তর:** pipeline ততটাই নির্ভরযোগ্য যতটা তার input। log ফরম্যাট আর exit status (`echo $?`) দেখুন। ভুল প্যাটার্ন খালি ফল দিতে পারে, যা দেখে মনে হয় "কোনো error নেই"।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১০: pipe কেন ব্যবহার করি, আর command1 | command2 কীভাবে পড়ব?](../images/anim-bn-sec-12-29.svg)

---

## অতিরিক্ত প্রশ্ন ১১: Linux ফাইল permission, chmod, chown আর umask কীভাবে কাজ করে?

**ছোট উত্তর:** প্রতি ফাইলের একজন owner, একটি group, আর তিন সেট permission থাকে: user, group, others। প্রতি সেটে আছে read (`r` = 4), write (`w` = 2), execute (`x` = 1)। `chmod` permission বদলায়, `chown` owner আর group বদলায়, আর `umask` ঠিক করে নতুন ফাইল কোন permission পাবে না।

**উদাহরণ:**
```bash
ls -l /var/www/app            # -rw-r--r-- 1 root root ...
chmod 644 app.js              # owner rw, group r, others r
chmod 755 deploy.sh           # script: owner rwx, others rx
chmod 600 .env                # secret: শুধু owner rw
chown -R www-data:www-data /var/www/app
umask                         # সাধারণত 0022: নতুন ফাইল 644, ফোল্ডার 755
```

**কেন আর কখন:**
- যতটা কম permission-এ কাজ চলে ততটাই দিন। Config আর app ফাইল সাধারণত `644`, script আর ফোল্ডার `755`, secret `600`।
- `chmod +x` সবাইকে execute দেয়। কে চালাতে পারবে নিয়ন্ত্রণ করতে `chmod 755` বা `chmod u+x` ব্যবহার করুন।
- `chown` root হিসেবে চালাতে হয়। Deploy-এর পর ভুল owner হলে 403 বা "permission denied" আসে।
- `ls -ld /var/www/app` ফোল্ডার দেখায়, ভেতরের ফাইল নয়। `namei -l /var/www/app/app.js` পুরো path-এর প্রতি permission দেখায়।

**সিনিয়র উত্তর:** দ্রুত ঠিক করতে কখনো পুরো system ফোল্ডারে `chmod 777` বা `chown -R` ব্যবহার করবেন না। কোন একটি ফাইল বা group ভুল, তা খুঁজে সেইটাই ঠিক করুন। Owner বদলানোর পর অ্যাপ টেস্ট করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১১: Linux ফাইল permission, chmod, chown আর umask কীভাবে কাজ করে?](../images/anim-bn-sec-12-40.svg)

---

## অতিরিক্ত প্রশ্ন ১২: systemd দিয়ে service কীভাবে সামলাবেন?

**ছোট উত্তর:** systemd unit ফাইল থেকে service চালায়, বেশিরভাগ থাকে `/etc/systemd/system/`-এ। `systemctl start`, `stop`, `restart`, `reload`, `enable`, `status` ব্যবহার করুন। Log পড়তে `journalctl -u <service>`। Unit ফাইল বদলালে `systemctl daemon-reload` চালান।

**উদাহরণ:**
```ini
# /etc/systemd/system/myapp.service
[Unit]
Description=My API
After=network.target

[Service]
User=www-data
WorkingDirectory=/srv/myapp
ExecStart=/srv/myapp/.venv/bin/gunicorn app:app -b 127.0.0.1:8000
Restart=on-failure
RestartSec=3
EnvironmentFile=/etc/myapp.env

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now myapp
systemctl status myapp
journalctl -u myapp -n 50 --no-pager
sudo systemctl reload-or-restart myapp
```

**কেন আর কখন:**
- সাধারণ background process reboot-এ মরে যায়। systemd service boot-এ চালু হয়, crash-এর পর আবার ওঠে, আর log journal-এ লেখে।
- অ্যাপ connection না কেটে config আবার পড়লে `reload`; binary বা unit বদলালে `restart`।
- `RestartSec`-সহ `Restart=on-failure` দ্রুত crash loop আটকায়।
- Reboot-এর পর কী ভাঙল তা `systemctl list-units --failed` দেখায়।

**সিনিয়র উত্তর:** `User=`-এ non-root user দিন আর লেখার path সীমিত রাখুন। Shutdown-এ connection শেষ করতে সময় লাগলে `TimeoutStopSec` সেট করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১২: systemd দিয়ে service কীভাবে সামলাবেন?](../images/anim-bn-sec-12-31.svg)

---

## অতিরিক্ত প্রশ্ন ১৩: cron আর systemd timer দিয়ে কাজ কীভাবে schedule করবেন?

**ছোট উত্তর:** cron সময়ের প্যাটার্ন অনুযায়ী crontab থেকে কমান্ড চালায়। একটি crontab লাইনে পাঁচটি সময়ের ঘর (`minute hour day month weekday`) আর তারপর কমান্ড থাকে। systemd timer একই কাজ করে, log journal-এ যায় আর নির্ভরতা নিয়ন্ত্রণ ভালো। নতুন কাজে আধুনিক Ubuntu-তে timer, আর সহজ এক-লাইন কাজে cron ব্যবহার করুন।

**উদাহরণ:**
```bash
crontab -e
# প্রতিদিন ০২:৩০-এ backup, output log-এ যোগ হবে
30 2 * * * /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1

# নিজের job দেখুন
crontab -l

# আগে একই user আর environment দিয়ে কমান্ড টেস্ট করুন
sudo -u backup /usr/local/bin/backup.sh
```
```ini
# /etc/systemd/system/backup.timer
[Unit]
Description=Daily backup

[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true

[Install]
WantedBy=timers.target
```

**কেন আর কখন:**
- cron সহজ আর আগে থেকেই আছে। নির্দিষ্ট সময়ে একটি কমান্ড দরকার হলে ব্যবহার করুন।
- Timer দেখতে সহজ (`journalctl -u backup`), মিস হওয়া job চালাতে পারে (`Persistent=true`), আর অন্য unit-এর উপর নির্ভর করতে পারে।
- cron-এর `PATH` ছোট। `/usr/bin/node`-এর মতো পূর্ণ path দিন আর crontab-এর উপরে variable সেট করুন।
- একই সময়ে দুবার চলা আটকাতে `flock`: `30 2 * * * flock -n /tmp/backup.lock /usr/local/bin/backup.sh`।
- `timedatectl` দিয়ে timezone দেখুন, আর job না চললে `grep CRON /var/log/syslog` বা `journalctl -u cron` দেখুন।

**সিনিয়র উত্তর:** Restore টেস্ট না করা পর্যন্ত backup আসল নয়। প্রতি রানের শুরু, শেষ আর আকার log করুন, আর fail বা বেশি দেরি হলে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৩: cron আর systemd timer দিয়ে কাজ কীভাবে schedule করবেন?](../images/anim-bn-sec-12-32.svg)

---

## অতিরিক্ত প্রশ্ন ১৪: সার্ভারে SSH নিরাপদে কীভাবে ব্যবহার করব?

**ছোট উত্তর:** Password নয়, key pair ব্যবহার করুন। Public key সার্ভারের `~/.ssh/authorized_keys`-এ রাখুন, private key শুধু নিজের মেশিনে রাখুন, আর `ssh user@host` দিয়ে ঢুকুন। Connection ব্যর্থ হলে `ssh -v` দেখুন, ফাইল কপি করতে `scp` বা `rsync` ব্যবহার করুন।

**উদাহরণ:**
```bash
# নিজের মেশিনে: key বানান (না থাকলে)
ssh-keygen -t ed25519 -C "you@example.com"

# Public key সার্ভারে কপি করুন
ssh-copy-id user@server.example.com

# ঢুকুন আর ফাইল কপি করুন
ssh user@server.example.com
scp ./build.tar.gz user@server.example.com:/tmp/
rsync -avz --dry-run ./dist/ user@server.example.com:/var/www/app/

# দূরের database port নিজের মেশিনে tunnel করুন
ssh -L 5433:127.0.0.1:5432 user@server.example.com
```

**কেন আর কখন:**
- Key password-এর চেয়ে অনেক কঠিন ভাঙা। ল্যাপটপ সুরক্ষিত রাখতে private key-তে passphrase দিন।
- `/etc/ssh/sshd_config`-এ `PasswordAuthentication no`, `PermitRootLogin no`, আর `AllowUsers deploy` দিন। বর্তমান session না বন্ধ করে নতুন টার্মিনালে টেস্ট করুন।
- `~/.ssh/config` দিয়ে সার্ভারকে ছোট নাম, user আর key দিন।
- `~/.ssh` (`700`) আর `authorized_keys` (`600`) permission দেখুন। খুব খোলা থাকলে sshd সেগুলো উপেক্ষা করে।
- Local port forward (`-L`) firewall port না খুলেই private service-এ পৌঁছানোর নিরাপদ উপায়।

**সিনিয়র উত্তর:** sshd config বদলালে `sudo sshd -t` চালিয়ে SSH reload করুন। একটা session খোলা রাখুন, যাতে ভুল config আপনাকে বাইরে আটকে না দেয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৪: সার্ভারে SSH নিরাপদে কীভাবে ব্যবহার করব?](../images/anim-bn-sec-12-33.svg)

---

## অতিরিক্ত প্রশ্ন ১৫: rsync আর tar দিয়ে ফাইল কীভাবে কপি আর backup করব?

**ছোট উত্তর:** `rsync` ফাইল কপি করে আর শুধু পার্থক্যটুকু পাঠায়। আগে `--dry-run`, তারপর সাধারণ sync-এ `-avz` ব্যবহার করুন। অনেক ফাইল এক archive-এ নিতে `tar` ব্যবহার করুন, যেমন `tar -czf backup.tar.gz /path/dir`।

**উদাহরণ:**
```bash
# Sync আগে দেখুন, তারপর চালান
rsync -av --dry-run /srv/app/ backup@backup.example.com:/backups/app/
rsync -avz --delete /srv/app/ backup@backup.example.com:/backups/app/

# ফোল্ডার archive করুন, log আর temp বাদ দিয়ে
tar -czf app-backup.tar.gz --exclude='*.log' --exclude='tmp/' -C /srv app

# খোলার আগে archive-এ কী আছে দেখুন
tar -tzf app-backup.tar.gz | head
```

**কেন আর কখন:**
- বারবার sync আর দূরের কপিতে rsync ভালো, কারণ অপরিবর্তিত ফাইল বাদ দেয়। `--delete` target-এ এমন ফাইল মুছেও দেয় যা source-এ নেই; সাবধানে ব্যবহার করুন।
- শেষের slash গুরুত্বপূর্ণ: `/srv/app/` ভেতরের অংশ কপি করে; `/srv/app` ফোল্ডারটাকেই কপি করে।
- এক ফাইলে archive করে রাখা বা সরাতে tar ভালো। `-czf` gzip ব্যবহার করে, `-xzf` খোলে, `-tzf` তালিকা দেখায়।
- Backup ছোট রাখতে secret, `node_modules`, log আর temp ফাইল বাদ দিন।

**সিনিয়র উত্তর:** অন্য disk বা সার্ভারে backup রাখুন, sensitive ডেটা থাকলে archive encrypt করুন, লেখার পর যাচাই করুন, আর মাঝে মাঝে restore টেস্ট করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৫: rsync আর tar দিয়ে ফাইল কীভাবে কপি আর backup করব?](../images/anim-bn-sec-12-34.svg)

---

## অতিরিক্ত প্রশ্ন ১৬: Ubuntu-তে network সমস্যা কীভাবে debug করব?

**ছোট উত্তর:** নিচ থেকে উপরে যান: interface ওঠা আছে কি, DNS ঠিক আছে কি, port খোলা কি, অ্যাপ উত্তর দেয় কি, আর firewall অনুমতি দেয় কি? একে একে `ip a`, `ping`, `dig`, `ss`, `curl -v`, আর `ufw status` ব্যবহার করুন।

**উদাহরণ:**
```bash
ip a                              # interface আর IP ঠিকানা
ip route                          # default gateway
ping -c 3 1.1.1.1                 # সাধারণ IP reachability
dig api.example.com +short        # DNS উত্তর
ss -tulpn | grep :443             # 443-এ কেউ শুনছে কি?
curl -v --max-time 5 http://127.0.0.1:8000/health   # অ্যাপের উত্তর
nc -zv api.example.com 443        # দূরের 443 port খোলা কি?
sudo ufw status verbose           # firewall নিয়ম
```

**কেন আর কখন:**
- `ping 1.1.1.1` ব্যর্থ হলে নেটওয়ার্ক বা gateway সমস্যা। নাম কাজ না করলে DNS সমস্যা।
- `127.0.0.1`-এ `curl` কাজ করলে কিন্তু public URL না করলে proxy, load balancer, বা firewall দেখুন।
- `ss -tulpn` লোকাল listening port দেখায়। `nc -zv host port` দূরের TCP port টেস্ট করে।
- `curl -v` DNS, connect, TLS, HTTP ধাপ দেখায়। শুধু header দরকার হলে `curl -I`।
- `traceroute` বা `mtr` দেখায় পথের কোথায় packet আটকায়।

**সিনিয়র উত্তর:** একবারে একটাই জিনিস বদলান আর নোট রাখুন। Firewall বা security group বদল আপনাকে আটকে দিতে পারে; reload-এর আগে নিয়ম দেখুন আর দ্বিতীয় access path রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৬: Ubuntu-তে network সমস্যা কীভাবে debug করব?](../images/anim-bn-sec-12-35.svg)

---

## অতিরিক্ত প্রশ্ন ১৭: Ubuntu-তে user, group আর sudo কীভাবে কাজ করে?

**ছোট উত্তর:** প্রত্যেক user-এর একটি UID, home ফোল্ডার, আর এক বা একাধিক group থাকে। Group মিলিত permission দেয়। `sudo` `/etc/sudoers` বা `/etc/sudoers.d/`-এর নিয়ম অনুযায়ী root হিসেবে কমান্ড চালাতে দেয়। root হয়ে ঢোকার বদলে sudo-সহ একটি নামকরা user ব্যবহার করুন।

**উদাহরণ:**
```bash
sudo adduser deploy                 # home ফোল্ডারসহ user বানান
sudo usermod -aG www-data deploy    # group-এ যোগ করুন (-a রাখুন!)
sudo usermod -aG sudo deploy        # sudo অনুমতি দিন
id deploy                           # uid, gid, group দেখুন
su - deploy                         # user বদলে তার environment নিন
sudo visudo -f /etc/sudoers.d/deploy
# deploy ALL=(ALL) NOPASSWD: /usr/bin/systemctl reload myapp
sudo -l -U deploy                   # deploy কী চালাতে পারবে দেখুন
```

**কেন আর কখন:**
- প্রতি service আর প্রতি মানুষের আলাদা user থাকলে log আর permission পরিষ্কার হয়।
- `usermod -G`-তে `-a` না দিলে বাকি সব group মুছে যায়। সবসময় `-aG` ব্যবহার করুন।
- sudo নিয়ম এডিট করতে `sudo visudo` ব্যবহার করুন: এটি syntax চেক করে আর ভাঙা sudo ফাইল আটকায়।
- Service user-কে যতটুকু দরকার ততটুকুই দিন। Web app root হিসেবে চালাবেন না।

**সিনিয়র উত্তর:** Group পরিবর্তন user-এর পরের login-এ কার্যকর হয়। নতুন ফোল্ডারে permission না মিললে `newgrp` ব্যবহার করুন বা logout করে আবার ঢুকুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৭: Ubuntu-তে user, group আর sudo কীভাবে কাজ করে?](../images/anim-bn-sec-12-36.svg)

---

## অতিরিক্ত প্রশ্ন ১৮: সার্ভারে disk, memory, CPU আর log কীভাবে monitor করব?

**ছোট উত্তর:** খালি disk-এর জন্য `df -h`, inode-এর জন্য `df -i`। বড় ফোল্ডার খুঁজতে `du -sh`। Memory-র জন্য `free -h`, CPU-র জন্য `top` বা `ps`, আর কারণে জন্য `journalctl` বা অ্যাপের log। ১০০%-এ পৌঁছানোর আগেই trend দেখুন।

**উদাহরণ:**
```bash
df -h && df -i                    # disk space আর inode ব্যবহার
du -xh /var 2>/dev/null | sort -rh | head -15   # /var-এর বড় ফোল্ডার
free -h                           # memory আর swap
top -b -n 1 | head -20            # বেশি CPU নেওয়া process একবার
ps aux --sort=-%cpu | head        # বেশি CPU নেওয়া process
iostat -xz 1 3                     # disk load (sysstat ইনস্টল করুন)
dmesg -T | tail -30               # kernel message, OOM kill
journalctl -p err -n 50 --no-pager
```

**কেন আর কখন:**
- Disk ভরা (`df -h` 100%) আর inode ভরা (`df -i` 100%) আলাদা দুটি সমস্যা। অনেক ছোট ফাইল bytes ভরার আগেই inode ভরিয়ে দিতে পারে।
- CPU কম কিন্তু `load average` বেশি মানে প্রায়ই disk wait বা আটকে থাকা I/O। `iostat` সেটা দেখায়।
- OOM kill `dmesg`-এ "Out of memory: Killed process" হিসেবে আসে। Exit code প্রায়ই 137।
- টেস্টের সময় live error দেখতে `tail -f /var/log/nginx/error.log`।

**সিনিয়র উত্তর:** Disk ৭০% আর memory ৮০%-এ alert দিন, আর log rotate করুন। Disk ভরে গেলে log আর database-ও থামে, ফলে আসল ভুলটি লুকিয়ে যায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৮: সার্ভারে disk, memory, CPU আর log কীভাবে monitor করব?](../images/anim-bn-sec-12-37.svg)

---

## অতিরিক্ত প্রশ্ন ১৯: Process, signal আর kill কীভাবে কাজ করে?

**ছোট উত্তর:** Process হলো চলা একটি program, যার একটি PID থাকে। Signal তাকে থামতে, reload হতে, বা অবস্থা জানাতে বলে। `kill -TERM <pid>` পরিষ্কারভাবে বন্ধ হতে বলে; `kill -KILL <pid>` সাথে সাথে থামায় আর অ্যাপ কিছু পরিষ্কার করতে পারে না। আগে TERM চেষ্টা করুন, আটকে গেলেই কেবল KILL।

**উদাহরণ:**
```bash
ps aux | grep gunicorn             # process খুঁজুন
pgrep -af gunicorn                 # PID আর পূর্ণ command line
kill -TERM 12345                   # পরিষ্কারভাবে থামান
kill -HUP 12345                    # অনেক daemon HUP-এ config reload করে
kill -KILL 12345                   # শেষ উপায়
sudo systemctl stop myapp          # systemd service-এ এটিই ভালো
```

**কেন আর কখন:**
- `TERM` অ্যাপকে request শেষ করতে, DB connection বন্ধ করতে, buffer লিখতে দেয়। `KILL` ডেটা হারাতে পারে।
- কিছু server log আবার খুলতে বা config reload করতে `HUP` ব্যবহার করে; অ্যাপের manual দেখুন।
- `SIGSTOP` আর `SIGCONT` debug-এর জন্য process থামায় আর আবার চালায়।
- Kill-এর পর `systemctl status` আর log দেখুন। `Restart=on-failure` থাকলে service আবার শুরু হতে পারে।

**সিনিয়র উত্তর:** শেয়ার করা সার্ভারে সাধারণ নাম নিয়ে `killall` বা `pkill` চালাবেন না। ঠিক PID লক্ষ্য করুন, আর কী থামাচ্ছেন তা `pgrep -af` দিয়ে দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৯: Process, signal আর kill কীভাবে কাজ করে?](../images/anim-bn-sec-12-38.svg)

---

## অতিরিক্ত প্রশ্ন ২০: Command line-এ JSON আর text data কীভাবে সামলাব?

**ছোট উত্তর:** JSON পড়তে আর ছাঁটতে `jq`, `jq` না থাকলে সুন্দর করে দেখাতে `python3 -m json.tool`, নির্দিষ্ট কলামে `cut`, গণনায় `sort` আর `uniq`, বাকিতে `awk` বা `sed` ব্যবহার করুন। প্রতিটি ধাপ `head` দিয়ে দেখুন।

**উদাহরণ:**
```bash
# API রেসপন্স সুন্দর করে দেখুন আর একটি ঘর পড়ুন
curl -s http://localhost:8000/api/health | jq .
curl -s http://localhost:8000/api/users | jq -r '.[] | select(.active == true) | .email'

# Array ছাঁটুন, সাজান, গণনা করুন
jq -r '.items[] | .status' data.json | sort | uniq -c | sort -rn

# jq ছাড়া সুন্দর করে দেখুন, বা python দিয়ে ঘর নিন
python3 -m json.tool data.json > /dev/null
python3 -c "import json; print(json.load(open('data.json'))['version'])"

# CSV-র প্রথম কলাম নিন (কোট থাকলে awk)
cut -d, -f1,3 users.csv | head
```

**কেন আর কখন:**
- `jq` JSON-কে টেক্সট নয়, ডেটা হিসেবে পড়ে। Raw string-এ `-r`, সুন্দর করতে `.`, array ঘুরতে `.[]`।
- `python3 -m json.tool` আগে থেকেই আছে আর service পড়ার আগে JSON syntax যাচাইয়ের সহজ উপায়।
- কোটের ভেতর comma থাকা CSV-তে `cut` নয়, আসল parser বা Python-এর `csv` module দরকার।
- Pipeline এক ধাপ করে বানান, প্রতি ধাপের পর `head` দিয়ে output দেখুন।

**সিনিয়র উত্তর:** `grep` দিয়ে JSON-এর গঠন অনুমান করবেন না; key-এর ক্রম বা escaping বদলালেই মিল ভেঙে যায়। `jq` বা নিজের ভাষার JSON parser ব্যবহার করুন, আর exit status দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২০: Command line-এ JSON আর text data কীভাবে সামলাব?](../images/anim-bn-sec-12-39.svg)

---

## অতিরিক্ত প্রশ্ন ২১: Environment variable আর PATH কী, আর কেন কমান্ড বলে "command not found"?

**ছোট উত্তর:** Environment variable হলো নাম আর মান, যেটা প্রতিটি child process পড়তে পারে, যেমন `PATH`, `HOME`, বা `DATABASE_URL`। `PATH` হলো ফোল্ডারের তালিকা, যেখানে shell কমান্ড খোঁজে। কমান্ড এমন ফোল্ডারে থাকলে যা `PATH`-এ নেই, shell বলে "command not found"।

**উদাহরণ:**
```bash
echo $PATH                       # shell যে ফোল্ডার খোঁজে
which node                       # কমান্ডের পূর্ণ path
export APP_ENV=production       # এই shell আর তার child-এর জন্য সেট করুন
env | sort | grep -E 'APP|PORT'  # variable দেখুন

# Service-এর জন্য variable এমন ফাইলে রাখুন যা শুধু root পড়তে পারে
sudo install -m 600 /dev/null /etc/myapp.env
# DATABASE_URL=postgres://app:pass@127.0.0.1:5432/app
sudo systemctl reload myapp
```

**কেন আর কখন:**
- প্রতি সার্ভারে বদলায় এমন config (DB URL, port, log level) environment ফাইলে রাখুন। Secret Git-এ রাখবেন না।
- cron বা systemd থেকে চালানো script তোমার `~/.bashrc` পড়ে না। Script বা unit ফাইলের ভেতরে path সেট করুন।
- "command not found" ঠিক করতে পূর্ণ path (`/usr/local/bin/node`) দিন, ফোল্ডার `PATH`-এ যোগ করুন, বা প্যাকেজ ইনস্টল করুন।
- ফাইলের permission `600` `.env` শুধু owner-এর পড়ার মতো রাখে।

**সিনিয়র উত্তর:** শেয়ার করা হোস্টে production secret কমান্ড লাইনে (`curl -H "Authorization: ..."` বা `export SECRET=...`) রাখবেন না: process list আর shell history তা দেখাতে পারে। সম্ভব হলে secret manager ব্যবহার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২১: Environment variable আর PATH কী, আর কেন কমান্ড বলে "command ](../images/anim-bn-sec-12-50.svg)

---

## অতিরিক্ত প্রশ্ন ২২: টিউটোরিয়াল: সার্ভারের কাজে নিরাপদ Bash script কীভাবে লিখব?

**ছোট উত্তর:** শুরুতে shebang আর কড়া option (`set -euo pipefail`) দিন। Variable কোট করুন (`"$VAR"`)। Argument আর দরকারি কমান্ড যাচাই করুন। পূর্ণ path ব্যবহার করুন। কী করছেন তার log রাখুন আর স্পষ্ট exit code দিন।

**উদাহরণ:**
```bash
#!/usr/bin/env bash
set -euo pipefail

LOG=/var/log/deploy.log
APP_DIR=/srv/app

exec >> "$LOG" 2>&1
log() { printf '%s %s\n' "$(date -Is)" "$*"; }

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <artifact-tar>" >&2
  exit 2
fi

archive=$1
[ -f "$archive" ] || { log "missing archive: $archive"; exit 1; }
command -v tar >/dev/null || { log "tar is not installed"; exit 1; }

log "start deploy from $archive"
tar -xzf "$archive" -C "$APP_DIR.new"
rsync -a --delete "$APP_DIR.new/" "$APP_DIR/"
sudo systemctl reload-or-restart myapp
log "deploy done"
```

**কেন আর কখন:**
- `set -e` প্রথম ব্যর্থ কমান্ডেই থামায়। `-u` সেট না করা variable-এ থামায়। `-o pipefail` যেকোনো ধাপ ব্যর্থ হলে পুরো pipeline ব্যর্থ করে।
- `"$var"` space আর খালি মান নিরাপদ রাখে। কোট ছাড়া `$var` space থাকা ফাইলের নাম ভাঙে।
- Timestamp-সহ log লিখুন, যাতে `journalctl`, Nginx, বা অ্যাপের log-এর সাথে ব্যর্থতা মেলাতে পারেন।
- Production-এর আগে `bash -n script.sh` (শুধু syntax) আর ছোট টেস্ট ফোল্ডারে টেস্ট করুন। ShellCheck-এর মতো tool সাধারণ ভুল ধরে।

**সিনিয়র উত্তর:** Script দুবার চালালেও নিরাপদ (idempotent) করুন। `[ -n "$DIR" ]`-এর মতো guard ছাড়া `rm -rf "$DIR"/*` ব্যবহার করবেন না। নতুন ভার্সন আলাদা ফোল্ডারে লিখে টেস্ট পাসের পরেই বদলান।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২২: টিউটোরিয়াল: সার্ভারের কাজে নিরাপদ Bash script কীভাবে লিখব?](../images/anim-bn-sec-12-41.svg)

---

## অতিরিক্ত প্রশ্ন ২৩: টিউটোরিয়াল: সার্ভারে curl দিয়ে HTTP API কীভাবে টেস্ট করব?

**ছোট উত্তর:** `curl` HTTP request পাঠায় আর response print করে। Header-এর জন্য `-i` বা `-I`, method-এর জন্য `-X`, header-এর জন্য `-H`, body-র জন্য `-d`, আর error status-এ ব্যর্থ হতে `--fail-with-body`। আগে localhost, তারপর public URL টেস্ট করুন।

**উদাহরণ:**
```bash
# Health endpoint দেখুন, local আর public
curl -fsS --max-time 5 http://127.0.0.1:8000/health
curl -fsS --max-time 5 https://api.example.com/health

# JSON POST করুন আর status code আর সময় দেখুন
curl -sS -o /tmp/out.json -w 'status=%{http_code} time=%{time_total}s\n' \
  -X POST https://api.example.com/orders \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"item":"book","qty":1}'
cat /tmp/out.json

# Redirect অনুসরণ, শুধু header, বা ছোট error-এ আবার চেষ্টা
curl -sSIL https://example.com
curl -sS --retry 3 --retry-delay 2 https://api.example.com/health
```

**কেন আর কখন:**
- `-v` DNS, TCP, TLS, আর HTTP বিস্তারিত দেখায়; ব্রাউজার বা proxy সাধারণ error দেখালে এটি কাজে লাগে।
- HTTP 4xx/5xx-এ `-f` ব্যর্থ হয়, যাতে shell script খারাপ status-এ থামে। Progress meter লুকিয়ে error দেখাতে `-sS`।
- `--max-time` দিন, যাতে আটকে থাকা request script বা health check আটকে না দেয়।
- Local (`127.0.0.1`) আর public ফল তুলনা করুন: local কাজ করলে কিন্তু public না করলে Nginx, load balancer, আর firewall দেখুন।
- `echo $?` দিয়ে exit code দেখুন: 6 হলো DNS, 7 connection refused, 28 timeout, 22 হলো `-f`-সহ HTTP error।

**সিনিয়র উত্তর:** URL-এ বা shell history-তে secret দেবেন না। সীমিত permission-এর ফাইল বা environment variable থেকে token পড়ুন, আর নিয়ন্ত্রিত টেস্টের বাইরে `-k` (TLS চেক বাদ) এড়ান।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৩: টিউটোরিয়াল: সার্ভারে curl দিয়ে HTTP API কীভাবে টেস্ট করব?](../images/anim-bn-sec-12-42.svg)

---

## অতিরিক্ত প্রশ্ন ২৪: Ubuntu-তে Nginx config আর log কীভাবে সামলাব?

**ছোট উত্তর:** Site সাধারণত `/etc/nginx/sites-available/`-এ থাকে আর `/etc/nginx/sites-enabled/`-এ link করা হয়। Config এডিট করে `sudo nginx -t` চালান, তারপর `sudo systemctl reload nginx`। Log থাকে `/var/log/nginx/access.log` আর `error.log`-এ।

**উদাহরণ:**
```bash
# Site চালু করুন আর default সরান
sudo ln -s /etc/nginx/sites-available/api /etc/nginx/sites-enabled/api
sudo rm /etc/nginx/sites-enabled/default

# Reload-এর আগে config টেস্ট করুন
sudo nginx -t
sudo systemctl reload nginx

# টেস্টের সময় error log দেখুন
sudo tail -f /var/log/nginx/error.log
# কোন config ফাইল load হচ্ছে দেখুন
sudo nginx -T | grep -n 'server_name'
```

**কেন আর কখন:**
- `nginx -t` traffic-এ যাওয়ার আগেই syntax error, নেই এমন ফাইল, আর ভুল upstream ধরে।
- `reload` চলমান connection না কেটে নতুন config লাগায়। Reload ব্যর্থ হলে বা binary বদলালে কেবল `restart`।
- প্রতিটি site-এর আলাদা ফাইল থাকলে Git diff আর review সহজ হয়। প্রতি অ্যাপের জন্য মূল `nginx.conf` এডিট করবেন না।
- Log-এ query string আর client IP থাকে। Abuse debug করার সময় user-agent আর request rate দেখুন।
- 502 মানে সাধারণত Nginx অ্যাপে পৌঁছাতে পারছে না (ভুল port, অ্যাপ বন্ধ, বা socket permission)। `error.log`-এ আসল লাইন দেখুন।

**সিনিয়র উত্তর:** Config পরিবর্তন version control-এ রাখুন আর টেস্টের পরেই reload করুন। Reload-এ ভাঙা config পুরোনো worker বাঁচিয়ে রাখে, কিন্তু ভাঙা restart পুরো site নামিয়ে দিতে পারে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৪: Ubuntu-তে Nginx config আর log কীভাবে সামলাব?](../images/anim-bn-sec-12-43.svg)

---

## অতিরিক্ত প্রশ্ন ২৫: Ubuntu-তে TLS certificate কীভাবে চেক আর renew করব?

**ছোট উত্তর:** বাইরে থেকে certificate chain আর expiry দেখতে `openssl s_client` বা `curl -vI` ব্যবহার করুন। Let's Encrypt-এর জন্য `sudo certbot certificates` আর `sudo certbot renew --dry-run`। Certbot cron/systemd timer-এ renew করে; expiry-র আগেই সেটা কাজ করে কিনা টেস্ট করুন।

**উদাহরণ:**
```bash
# সার্ভার যে certificate পাঠায় আর তার expiry দেখুন
echo | openssl s_client -servername api.example.com -connect api.example.com:443 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates

# পুরো chain আর hostname দেখুন
openssl s_client -connect api.example.com:443 -servername api.example.com -verify_return_error </dev/null

# Let's Encrypt অবস্থা আর dry-run renew
sudo certbot certificates
sudo certbot renew --dry-run
```

**কেন আর কখন:**
- সার্ভারে certificate ঠিক থাকলেও URL-এ ভুল হতে পারে, যদি DNS অন্য host-এ যায় বা load balancer TLS শেষ করে।
- Chain অসম্পূর্ণ হলে `-verify_return_error` ব্যর্থ হয়। Intermediate না থাকা ব্রাউজার warning-এর সাধারণ কারণ।
- `--dry-run` live cert না বদলে renewal টেস্ট করে। Schedule দেখতে `systemctl list-timers | grep certbot`।
- Renew-এর পর Nginx বা proxy reload করুন, যদি সেটি শুধু startup-এ cert পড়ে।

**সিনিয়র উত্তর:** Expiry-র ১৪–৩০ দিন আগে alert দিন আর সার্ভার rebuild-এর পর renewal timer চেক করুন। Config কপি করে timer না কপি করা নতুন সার্ভার পরের renewal তারিখে HTTPS হারাবে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৫: Ubuntu-তে TLS certificate কীভাবে চেক আর renew করব?](../images/anim-bn-sec-12-44.svg)

---

## অতিরিক্ত প্রশ্ন ২৬: Disk ভরে যাওয়া থেকে log কীভাবে আটকাব?

**ছোট উত্তর:** logrotate দিয়ে log rotate করুন আর systemd journal সীমিত রাখুন। অ্যাপের নিয়ম `/etc/logrotate.d/`-এ দেখুন, `logrotate -d` দিয়ে টেস্ট করুন, আর `sudo journalctl --vacuum-size=200M` চালান। `df` ভরা কিন্তু `du` কম দেখালে কোনো process মুছে ফেলা ফাইল খোলা রেখেছে: `sudo lsof +L1` দিয়ে খুঁজুন।

**উদাহরণ:**
```bash
# বড় log আর journal-এর আকার দেখুন
sudo du -xh /var/log | sort -rh | head
journalctl --disk-usage

# Journal ছোট করুন আর logrotate টেস্ট করুন
sudo journalctl --vacuum-size=200M
sudo logrotate -d /etc/logrotate.d/nginx      # dry run
sudo logrotate -f /etc/logrotate.d/nginx      # একবার জোর করে চালান
sudo rm -f /var/log/app.log.1                 # আগে ফাইলটি দেখুন!

# Disk ভরা কিন্তু du কম: মুছে ফেলা খোলা ফাইল খুঁজুন
sudo lsof +L1
```

**কেন আর কখন:**
- Rotation না থাকলে `access.log` আর অ্যাপের log বড় হয়ে disk ভরায়। `/etc/logrotate.d/myapp`-এ নিয়ম দিয়ে প্রতিদিন rotate, পুরোনো ফাইল gzip, ১৪ দিন রাখা, আর service reload করা যায়।
- Journal `/etc/systemd/journald.conf`-এ `SystemMaxUse=` দিয়ে সীমিত থাকে। `--vacuum-size` এখনই জায়গা খালি করে।
- Process মুছে ফেলা ফাইল খোলা রাখলে `sudo truncate -s 0 /proc/<pid>/fd/<fd>` দিয়ে খালি করুন বা service restart করুন।
- পরিষ্কারের পর `df -h` আর `df -i` দেখুন: সাময়িক সমাধান বেশিদিন disk ভরা সমস্যা ঠিক করে না।

**সিনিয়র উত্তর:** নতুন log রাখুন আর গুরুত্বপূর্ণ log rotation-এর আগে কেন্দ্রীয় store-এ পাঠান। Incident debug করার সময় log মুছবেন না; আগে কপি করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৬: Disk ভরে যাওয়া থেকে log কীভাবে আটকাব?](../images/anim-bn-sec-12-45.svg)

---

## অতিরিক্ত প্রশ্ন ২৭: tmux, nohup, বা systemd দিয়ে দীর্ঘ কাজ নিরাপদে কীভাবে চালাব?

**ছোট উত্তর:** Logout-এর পরও কাজ চলতে হলে tmux বা screen থেকে চালান, দ্রুত এক-বারের কাজে `nohup ... &`, আর আসল সার্ভার কাজে systemd service-এ রাখুন। আটকে যেতে পারে এমন কমান্ডে `timeout` দিন।

**উদাহরণ:**
```bash
# নামকরা tmux session শুরু করুন, Ctrl-b তারপর d দিয়ে detach
tmux new -s deploy
# ... কাজ চালান ... তারপর session-এর ভেতরে:
# Ctrl-b d

# আবার যুক্ত হোন বা session দেখুন
tmux ls
tmux attach -t deploy

# Logout-এর পর দ্রুত এক-বারের কাজ
nohup /usr/local/bin/import.sh > /var/log/import.log 2>&1 &

# আটকে থাকা কমান্ড ৩০ সেকেন্ড পরে থামান
timeout 30 curl -fsS https://api.example.com/report
```

**কেন আর কখন:**
- Disconnect-এ টার্মিনাল session শেষ হয়; সেই shell থেকে চালানো process SIGHUP পেয়ে মরতে পারে। tmux সেটাকে বাঁচিয়ে রাখে।
- tmux যৌথ debug-এও ভালো: দুজন একই session দেখতে পারে।
- Restart বা schedule দরকার হলে nohup-এর চেয়ে systemd service বা timer ভালো: log, restart, আর boot start দেয়।
- `timeout` script-কে নেটওয়ার্ক কলে চিরকাল আটকে থাকা থেকে বাঁচায়।

**সিনিয়র উত্তর:** tmux ছাড়া সাধারণ SSH session-এ কয়েক ঘণ্টার কাজ চালাবেন না। শুরুর আর শেষের সময়ও log করুন, যাতে বোঝা যায় কাজ চলছে নাকি কেটে গেছে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৭: tmux, nohup, বা systemd দিয়ে দীর্ঘ কাজ নিরাপদে কীভাবে চালাব](../images/anim-bn-sec-12-46.svg)

---

## অতিরিক্ত প্রশ্ন ২৮: ufw দিয়ে port নিরাপদে কীভাবে খুলব বা বন্ধ করব?

**ছোট উত্তর:** ufw হলো firewall নিয়মের সামনের অংশ। চালু করার আগে SSH allow করুন। তারপর দরকারি port কেবল allow করুন, যেমন `sudo ufw allow 80,443/tcp`, আর `sudo ufw status verbose` দিয়ে দেখুন। সম্ভব হলে নির্দিষ্ট IP থেকে allow করুন।

**উদাহরণ:**
```bash
sudo ufw status verbose
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH                 # এটা আগে করুন, নাহলে নিজে আটকে যেতে পারেন!
sudo ufw allow 80,443/tcp
sudo ufw allow from 203.0.113.10 to any port 5432 proto tcp
sudo ufw enable
sudo ufw status numbered
sudo ufw delete 3                      # দেখে নিয়ে ৩ নম্বর নিয়ম মুছুন
```

**কেন আর কখন:**
- কেবল সেই port খুলুন যেখানে কোনো service শুনছে। `ss -tulpn` দিয়ে দেখুন। Database port পুরো ইন্টারনেটের জন্য খুব কমই খোলা থাকা উচিত।
- `ufw enable`-এর আগে SSH allow করুন। নতুন নিয়ম দ্বিতীয় টার্মিনাল থেকে টেস্ট করার সময় বর্তমান session খোলা রাখুন।
- `delete`-এর আগে `ufw status numbered` দেখুন, আর প্রতিটি পরিবর্তনের পর নিয়ম পর্যালোচনা করুন।
- ক্লাউড সার্ভারে OS-এর বাইরেও security group বা firewall থাকে। Port ufw-তে allowed হয়ে সেখানে blocked থাকতে পারে, বা উল্টোটা।

**সিনিয়র উত্তর:** প্রতিটি খোলা port আর কেন খোলা তা নথিভুক্ত করুন। প্রতি কয়েক মাসে নিয়ম দেখুন; পুরোনো debug port নিরাপত্তার সাধারণ ফাঁক।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৮: ufw দিয়ে port নিরাপদে কীভাবে খুলব বা বন্ধ করব?](../images/anim-bn-sec-12-47.svg)

---

## অতিরিক্ত প্রশ্ন ২৯: Ubuntu-তে apt দিয়ে প্যাকেজ কীভাবে ইনস্টল, আপডেট আর যাচাই করব?

**ছোট উত্তর:** `apt update` প্যাকেজ index নতুন করে। `apt upgrade` নতুন ভার্সন ইনস্টল করে। `apt install` প্যাকেজ যোগ করে, `apt remove` বা `apt autoremove` সরায়। কী ইনস্টল আছে দেখতে `apt list --installed` বা `dpkg -l`, আর apt ইতিহাস `/var/log/apt/history.log`-এ।

**উদাহরণ:**
```bash
sudo apt update
apt list --upgradable
sudo apt upgrade -y
sudo apt install -y nginx ufw
sudo apt remove nginx
sudo apt autoremove --purge

# প্যাকেজ, তার ভার্সন, আর config ফাইল দেখুন
dpkg -l | grep nginx
dpkg -L nginx | head
dpkg -s nginx | grep -E 'Status|Version'
sudo tail -n 30 /var/log/apt/history.log
```

**কেন আর কখন:**
- Install-এর আগে `apt update` চালান; পুরোনো index পুরোনো ভার্সন দিতে পারে বা প্যাকেজ খুঁজে না পেতে পারে।
- `apt upgrade` সম্ভব হলে নিজের config ফাইল বদলায় না। নিজে এডিট করা ফাইলে পরিবর্তনের নোটিশ এলে পড়ে নিন।
- ঝুঁকিপূর্ণ upgrade-এর সময় প্যাকেজ আটকাতে `apt-mark hold <pkg>`, আর ছাড়তে `apt-mark unhold`।
- সার্ভারে নিরাপত্তা প্যাচের জন্য `unattended-upgrades` চালু করুন আর তার log পড়ুন। বড় upgrade আগে staging-এ টেস্ট করুন।

**সিনিয়র উত্তর:** কোন প্যাকেজ PPA বা নিজে বানানো `.deb` থেকে এসেছে জানুন। সেগুলো আপডেট নাও পেতে পারে বা distribution upgrade-এ ভেঙে যেতে পারে। Install তালিকা রাখুন, যাতে নতুন সার্ভার একইভাবে বানানো যায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২৯: Ubuntu-তে apt দিয়ে প্যাকেজ কীভাবে ইনস্টল, আপডেট আর যাচাই কর](../images/anim-bn-sec-12-48.svg)

---

## অতিরিক্ত প্রশ্ন ৩০: নতুন Ubuntu সার্ভারের checklist কী?

**ছোট উত্তর:** deploy user বানান, SSH key যোগ করুন, password আর root SSH login বন্ধ করুন, ufw সেট করুন, আপডেট ইনস্টল করুন, সময় sync আর স্বয়ংক্রিয় নিরাপত্তা আপডেট চালু করুন, log rotation সেট করুন, আর disk, memory আর অ্যাপের health check monitor করুন।

**উদাহরণ:**
```bash
# ১. পরিচয় আর আপডেট
sudo adduser deploy
sudo usermod -aG sudo deploy
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Asia/Dhaka

# ২. SSH কঠিন করা (এই session বন্ধ করার আগে দ্বিতীয় টার্মিনালে টেস্ট করুন!)
# /etc/ssh/sshd_config:
#   PasswordAuthentication no
#   PermitRootLogin no
#   AllowUsers deploy
sudo sshd -t && sudo systemctl reload ssh

# ৩. Firewall আর নিরাপত্তা প্যাচ
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
sudo apt install -y unattended-upgrades

# ৪. কী শুনছে আর কী চলছে দেখুন
sudo ss -tulpn
systemctl list-units --failed
```

**কেন আর কখন:**
- নামকরা user আর শুধু key দিয়ে SSH সবচেয়ে সহজ দুটি আক্রমণ পথ বন্ধ করে: password অনুমান আর root login।
- TLS, log, আর token-এর জন্য সময় sync দরকার। `timedatectl status`-এ synchronized দেখানো উচিত।
- Unattended upgrade ম্যানুয়াল সময়ের অপেক্ষা না করে পরিচিত নিরাপত্তা ফাঁক বন্ধ করে।
- Health check আর disk, memory-র alert ব্যবহারকারীর অভিযোগের আগেই সমস্যা ধরে।
- ধাপগুলো script বা runbook-এ লিখুন, যাতে পরের সার্ভারও একই হয়।

**সিনিয়র উত্তর:** SSH কঠিন করা আর নিজের একমাত্র session বন্ধ করা একই মিনিটে করবেন না। দ্বিতীয় টার্মিনাল থেকে টেস্ট করুন, console বা recovery পথ রাখুন, আর খোলা প্রতিটি port আর কারণ লিখে রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩০: নতুন Ubuntu সার্ভারের checklist কী?](../images/anim-bn-sec-12-49.svg)

---

## অতিরিক্ত প্রশ্ন ৩১: Ubuntu সার্ভারে DNS resolution সমস্যা কীভাবে debug করবেন?

**ছোট উত্তর:** `dig` বা `resolvectl query` দিয়ে দেখুন কোন resolver উত্তর দিয়েছে আর কী record এসেছে। systemd-resolved থাকলে `resolvectl status`, `/etc/resolv.conf` আর `/etc/hosts` দেখুন। ভুল DNS server netplan বা systemd-resolved config-এ ঠিক করুন, তারপর resolver restart করুন।

**উদাহরণ:**
```bash
dig example.com +short                   # default resolver-এর উত্তর
dig @1.1.1.1 example.com +short          # সরাসরি public resolver-কে জিজ্ঞাসা
resolvectl status | grep -A2 'DNS Servers'
resolvectl query api.internal
cat /etc/hosts                           # local name -> IP override
# /etc/netplan/50-cloud-init.yaml-এ nameserver ঠিক করার পর:
sudo netplan try
sudo systemctl restart systemd-resolved
```

**কেন আর কখন:**
- Default resolver আর `@1.1.1.1` তুলনা করুন। শুধু একটি fail করলে সমস্যা আপনার resolver বা নেটওয়ার্কে, ডোমেইনে নয়।
- `resolvectl query` DNS failure আর service না থাকা আলাদা করে দেখায়। Container-এর ভেতরে নাম `127.0.0.1`-এ resolve হওয়া সাধারণ ভুল।
- `/etc/hosts` DNS-কে হারায়। সেখানে পুরোনো একটি লাইন মাসের পর মাস আসল record লুকিয়ে রাখতে পারে।
- দেখুন `/etc/resolv.conf` stub `127.0.0.53` বা আসল nameserver-এ আছে কি না। Cloud-init ফাইল বদলে দিলে reboot-এ ঠিক ফিরে যায়।
- Internal নামের জন্য সঠিক search domain আর VPC DNS দরকার। যে server বা subnet fail করছে সেখান থেকেই টেস্ট করুন।

**সিনিয়র উত্তর:** Ubuntu-তে systemd-resolved থাকলে `/etc/resolv.conf` সরাসরি এডিট করবেন না, বদল হারিয়ে যাবে। netplan বা resolved drop-in ঠিক করুন, `netplan try` দিয়ে টেস্ট করুন, আর networking restart করার আগে দ্বিতীয় টার্মিনাল খোলা রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩১: Ubuntu সার্ভারে DNS resolution সমস্যা কীভাবে debug করবেন?](../images/anim-bn-sec-12-60.svg)

---

## অতিরিক্ত প্রশ্ন ৩২: Nginx-এ limit_req দিয়ে প্রতি client-এর request কীভাবে সীমিত করব?

**ছোট উত্তর:** `http` block-এ key আর rate সহ `limit_req_zone` ঘোষণা করুন, তারপর location-এ `limit_req zone=... burst=... nodelay;` দিন। সীমার বেশি request-এ ডিফল্টে `503` আসে; `limit_req_status 429` সেট করুন আর `Retry-After` ফেরান।

**উদাহরণ:**
```nginx
http {
  limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

  server {
    location /api/ {
      limit_req zone=api burst=20 nodelay;
      limit_req_status 429;
      add_header Retry-After 1 always;
      proxy_pass http://app;
    }
  }
}
```
```bash
sudo nginx -t && sudo systemctl reload nginx
for i in $(seq 1 40); do curl -s -o /dev/null -w '%{http_code}\n' http://localhost/api/ping; done
```

**কেন আর কখন:**
- `rate=10r/s` মানে প্রতি ১০০ ms-এ একটি request। `burst=20` ছোট spike নেয়; `nodelay` বাড়তি request queue না করে সাথে সাথে رد করে।
- `zone`-এর নাম আর memory (`10m`) সব worker জুড়ে শেয়ার হয় আর প্রায় ১৬০ হাজার আলাদা key ধরে।
- Load balancer বা CDN-এর পেছনে `$binary_remote_addr` হলো proxy-র IP। `real_ip_header` আর `set_real_ip_from` ব্যবহার করুন, নাহলে API token header-এ key দিন।
- আগে staging-এ টেস্ট করুন। খুব কম limit আসল user আটকায় আর সাধারণ page load-এ 429 দেয়।
- `/login` আর `/password-reset`-এ কড়া zone দিন, আর backstop হিসেবে একটি global zone রাখুন।

**সিনিয়র উত্তর:** Nginx rate limit edge বাঁচায়, business limit নয়। `Retry-After` দিয়ে client-কে retry করার নিয়ম জানান, limit হওয়া request log করুন, আর per-account limit-এর জন্য একই নীতি application-এও রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩২: Nginx-এ limit_req দিয়ে প্রতি client-এর request কীভাবে সীমিত](../images/anim-bn-sec-12-51.svg)

---

## অতিরিক্ত প্রশ্ন ৩৩: Nginx-এ HTTP 413 Request Entity Too Large কীভাবে ঠিক করব?

**ছোট উত্তর:** Nginx `client_max_body_size` দিয়ে request body সীমিত করে, ডিফল্ট `1m`। Upload location-এ এটি বাড়ান, application-এর limit-ও মেলান, আর বড় ফাইলের জন্য proxy timeout বাড়ান।

**উদাহরণ:**
```nginx
server {
  client_max_body_size 1m;        # পুরো সাইটের জন্য নিরাপদ ডিফল্ট

  location /upload/ {
    client_max_body_size 25m;
    proxy_request_buffering off;  # body সরাসরি app-এ stream হবে
    proxy_read_timeout 120s;
    proxy_send_timeout 120s;
    proxy_pass http://app;
  }
}
```
```bash
sudo nginx -t && sudo systemctl reload nginx
curl -i -F file=@big.zip http://localhost/upload/
tail -n 20 /var/log/nginx/error.log
```

**কেন আর কখন:**
- Browser 413 পায় কিন্তু app log-এ কিছু নেই মানে Nginx request app-এ পৌঁছানোর আগেই body رد করে দিয়েছে।
- `proxy_request_buffering off` দিলে upload সরাসরি app-এ stream হয়, Nginx-এ disk ও memory বাঁচে। App-কেও সেই size নিতে হবে।
- Application-এর limit-ও দেখুন (যেমন Gunicorn বা Django `DATA_UPLOAD_MAX_MEMORY_SIZE`)। Nginx আর app-এর সীমা একই হওয়া উচিত।
- খুব বড় ফাইলে app দিয়ে body না পাঠিয়ে presigned URL দিয়ে সরাসরি S3 বা object storage-এ upload করুন।
- App error page থেকে পরিষ্কার JSON error দিন, ডিফল্ট Nginx HTML নয়।

**সিনিয়র উত্তর:** Limit শুধু যেখানে দরকার সেখানেই বাড়ান, পুরো সাইটে `1000m` নয়। Upload policy-তে size limit রাখুন, app-এ content type আর size যাচাই করুন, আর ছোট global default রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৩: Nginx-এ HTTP 413 Request Entity Too Large কীভাবে ঠিক করব?](../images/anim-bn-sec-12-52.svg)

---

## অতিরিক্ত প্রশ্ন ৩৪: ব্যস্ত web server-এর open-file limit কীভাবে বাড়াব?

**ছোট উত্তর:** প্রতিটি connection আর log file একটি file descriptor নেয়। `ulimit -n` শেলের limit বদলায়, systemd service-এ unit file-এ `LimitNOFILE=` লাগে, আর kernel cap হলো `fs.file-max`। প্রতি service-এ limit বাড়ান, তারপর যাচাই করুন।

**উদাহরণ:**
```ini
# /etc/systemd/system/myapp.service
[Service]
LimitNOFILE=65535
```
```bash
ulimit -n
PID=$(pgrep -f gunicorn | head -1)
grep 'open files' /proc/$PID/limits
sudo lsof -p $PID | wc -l
sudo sysctl -w fs.file-max=200000                 # সাময়িক
echo 'fs.file-max=200000' | sudo tee /etc/sysctl.d/99-files.conf
sudo systemctl daemon-reload && sudo systemctl restart myapp
```

**কেন আর কখন:**
- App, Nginx বা systemd log-এ `Too many open files` মানে process soft limit ছুঁয়েছে। চাপে এটি 500 বা 502 error হিসেবে দেখায়।
- শেলের `ulimit -n` চলমান service বদলায় না। Unit-এ `LimitNOFILE` সেট করে restart করুন।
- Nginx-এ `nginx.conf`-এর `worker_rlimit_nofile` আর `events` block-এর `worker_connections` সেট করুন।
- দেখুন সংখ্যা বাড়ছে কি না। স্থির ৫,০০০ ঠিক আছে; প্রতি ঘণ্টায় ৫,০০০ বাড়লে সেটি leak।
- Memory-ও দেখুন। প্রতি descriptor kernel memory নেয়, তাই কারণ ছাড়া ১০ লাখ সেট করবেন না।

**সিনিয়র উত্তর:** Limit বাড়ানো leak লুকায়। সময়ের সাথে `lsof` দিয়ে মাপুন, না-বন্ধ file বা socket ঠিক করুন, আর আসল peak-এর একটু উপরে limit রেখে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৪: ব্যস্ত web server-এর open-file limit কীভাবে বাড়াব?](../images/anim-bn-sec-12-53.svg)

---

## অতিরিক্ত প্রশ্ন ৩৫: Linux সার্ভারে swap কীভাবে যোগ আর tune করব?

**ছোট উত্তর:** `fallocate` দিয়ে swap file বানান, `chmod 600` দিন, `mkswap` দিয়ে ফরম্যাট করুন, `swapon` দিয়ে চালু করুন, আর reboot-এ টিকতে `/etc/fstab`-এ লাইন দিন। তারপর `vm.swappiness` tune করুন আর OOM log দেখুন।

**উদাহরণ:**
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
sudo sysctl vm.swappiness=10
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swap.conf
sudo dmesg -T | grep -i 'out of memory\|killed process'
```

**কেন আর কখন:**
- ছোট সার্ভারে হঠাৎ OOM kill আটকায় swap, কিন্তু এটি disk-এ থাকে আর ধীর। Database বা ব্যস্ত cache-এর জন্য এটি বাড়তি RAM নয়।
- `dmesg` বা `journalctl -k`-এ `Out of memory: Killed process` এলে kernel swap ব্যবহার করেও একটি process মেরেছে। Leak করা process খুঁজুন।
- `vm.swappiness=10` অলস page বারবার swap করতে দেয় না। Desktop-এ ডিফল্ট 60 রেখে দিন।
- Cloud-এ ২ GB নেওয়ার আগে root volume যথেষ্ট বড় কি না দেখুন। Root disk ছোট হলে আলাদা swap volume নিন।
- Cloud VM-এ বড় swap বাড়তি disk খরচ দেয়। ভরসা করার আগে বড় instance-এর খরচের সাথে তুলনা করুন।

**সিনিয়র উত্তর:** Swap নিরাপত্তা জাল, capacity plan নয়। Memory leak ঠিক করুন বা instance বড় করুন, swap usage monitor করুন, আর `OOMScoreAdjust` সেট করুন যাতে kernel SSH বা database নয়, worker-কে মারে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৫: Linux সার্ভারে swap কীভাবে যোগ আর tune করব?](../images/anim-bn-sec-12-54.svg)

---

## অতিরিক্ত প্রশ্ন ৩৬: সার্ভারে high I/O wait-এর কারণ কীভাবে খুঁজব?

**ছোট উত্তর:** High `iowait` মানে CPU disk-এর অপেক্ষা করছে। সামগ্রিক চিত্রের জন্য `vmstat`, প্রতি disk-এর latency আর `%util`-এর জন্য `iostat -xz`, process-এর জন্য `iotop -oP`, আর space ও inode-এর জন্য `df -h` ও `df -i` ব্যবহার করুন।

**উদাহরণ:**
```bash
vmstat 1 5                        # wa column = iowait
iostat -xz 1 5                    # %util ১০০-র কাছে আর বেশি await মানে disk saturated
sudo iotop -oP                    # শুধু I/O করা process
df -h && df -i                    # space আর inode usage
sudo smartctl -a /dev/sda | grep -E 'Reallocated|Power_On|Wear'
sudo dmesg -T | grep -i 'I/O error\|ext4-fs error'
```

**কেন আর কখন:**
- `%util` ১০০%-এর কাছে আর `await` কয়েক ডজন ms মানে disk queue ভরা। CPU খালি থাকলেও app ধীর দেখায়।
- সাধারণ কারণ: missing index আর বড় scan, peak-এ backup বা `pg_dump`, log rotation, swap thrashing, বা ভরা disk।
- `df -h`-তে জায়গা থাকলেও `df -i` ১০০% হলে inode শেষ হয়ে যেতে পারে। লাখ লাখ session file এর পরিচিত কারণ।
- Cloud-এ volume type আর IOPS limit দেখুন। `gp2` disk burst credit-এ throttle হতে পারে।
- Disk error-এর জন্য `dmesg` পড়ুন। মরতে থাকা disk পুরো সার্ভারকে ধীর করতে পারে।

**সিনিয়র উত্তর:** সমস্যা disk-এ হলে CPU বাড়াবেন না। আগে শীর্ষ I/O process দেখুন, batch job replica-তে বা ফাঁকা সময়ে নিন, আর শুধু CPU নয়, disk latency আর free inode-এ alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৬: সার্ভারে high I/O wait-এর কারণ কীভাবে খুঁজব?](../images/anim-bn-sec-12-55.svg)

---

## অতিরিক্ত প্রশ্ন ৩৭: fail2ban দিয়ে SSH কীভাবে সুরক্ষিত করব?

**ছোট উত্তর:** fail2ban login log পড়ে বারবার ব্যর্থ IP ব্লক করে। এটি install করুন, `/etc/fail2ban/jail.local`-এ `sshd` jail চালু করুন, `maxretry`, `findtime`, `bantime` সেট করুন, আর admin IP-গুলো `ignoreip`-তে রেখে দিন।

**উদাহরণ:**
```ini
# /etc/fail2ban/jail.local
[sshd]
enabled = true
port = ssh
backend = systemd
maxretry = 4
findtime = 10m
bantime = 1h
ignoreip = 127.0.0.1/8 203.0.113.10
```
```bash
sudo apt install -y fail2ban
sudo systemctl enable --now fail2ban
sudo fail2ban-client status sshd
sudo fail2ban-client set sshd unbanip 198.51.100.7
sudo journalctl -u fail2ban -n 30 --no-pager
```

**কেন আর কখন:**
- খোলা SSH port-এ bot নিজে থেকেই password অনুমান করে। fail2ban কোলাহল কমায় আর আক্রমণ ধীর করে।
- Password login সম্ভব হলেই এটি কাজ করে। মূল নিয়ন্ত্রণ হিসেবে key-only SSH (`PasswordAuthentication no`) রাখুন; fail2ban দ্বিতীয় স্তর।
- jail চালু করার আগে অফিস বা VPN IP `ignoreip`-তে দিন, যাতে ভুলে নিজে আটকে না যান।
- journald থাকা Ubuntu-তে `backend = systemd` দিন। নাহলে jail পুরোনো log file পড়ে কিছুই ব্লক না করতে পারে।
- একদিন পর ban log দেখুন। এক subnet থেকে অনেক ban মানে SSH VPN-এ সীমিত করা দরকার।

**সিনিয়র উত্তর:** fail2ban key-only SSH আর firewall-এর বিকল্প নয়। দ্বিতীয় IP থেকে টেস্ট করুন, console বা recovery পথ রাখুন, আর ban সংখ্যা হঠাৎ বাড়লে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৭: fail2ban দিয়ে SSH কীভাবে সুরক্ষিত করব?](../images/anim-bn-sec-12-56.svg)

---

## অতিরিক্ত প্রশ্ন ৩৮: সার্ভারের সময় আর NTP sync কীভাবে চেক করব ও ঠিক করব?

**ছোট উত্তর:** TLS, log ক্রম, token expiry আর cron-এর জন্য সঠিক সময় লাগে। Ubuntu-তে `timedatectl` আর systemd-timesyncd বা chrony ব্যবহার করুন। `timedatectl status` আর `chronyc tracking` দিয়ে sync দেখুন, আর সার্ভার UTC-তে রাখুন।

**উদাহরণ:**
```bash
timedatectl status
sudo timedatectl set-timezone UTC
sudo timedatectl set-ntp true
systemctl status systemd-timesyncd --no-pager
# বেশি নিয়ন্ত্রণ আর নির্ভুলতার জন্য: chrony
sudo apt install -y chrony
chronyc tracking
chronyc sources -v
```

**কেন আর কখন:**
- অসংগতিপূর্ণ ঘড়ি TLS certificate যাচাই, OAuth token timestamp আর সার্ভারের মধ্যে log মেলানো ভাঙে।
- সার্ভার UTC-তে রাখুন আর user interface-এ local time-এ বদলান। Local time-এ চলা cron job-এ `CRON_TZ` বা timezone সহ timer দিন।
- `timedatectl status`-এ `System clock synchronized: yes` থাকা উচিত। `no` মানে NTP পৌঁছাচ্ছে না।
- কড়া firewall-এর পেছনে UDP port 123 outbound চেক করুন। কিছু cloud local time source দেয়।
- অনেকক্ষণ pause থেকে ফেরা VM-এর ঘড়ি সরে যেতে পারে। chrony বড় step দ্রুত ঠিক করে, কিন্তু jump অ্যাপে গোলমাল করতে পারে; `chronyc tracking`-এ `System time` offset দেখুন।

**সিনিয়র উত্তর:** Time sync زیرساختের বৈশিষ্ট্য, ছোটখাটো বিষয় নয়। Unsynchronized clock-এ alert দিন, log-এ UTC রাখুন, আর container-এর ভেতরের সময়ও দেখুন, কারণ container host-এর ঘড়ি শেয়ার করে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৮: সার্ভারের সময় আর NTP sync কীভাবে চেক করব ও ঠিক করব?](../images/anim-bn-sec-12-57.svg)

---

## অতিরিক্ত প্রশ্ন ৩৯: node_exporter আর Prometheus দিয়ে Linux সার্ভার কীভাবে monitor করব?

**ছোট উত্তর:** প্রতিটি সার্ভারে `node_exporter` চালান। এটি port `9100`-এ metric দেয়। Prometheus সেই endpoint scrape করে। Port `9100` private network-এ রাখুন, আর `up == 0`, disk space, memory, load আর I/O latency-তে alert দিন।

**উদাহরণ:**
```yaml
# monitoring server-এর prometheus.yml
scrape_configs:
  - job_name: servers
    static_configs:
      - targets: ['10.0.0.11:9100', '10.0.0.12:9100']
```
```bash
# প্রতিটি সার্ভারে
curl -s http://127.0.0.1:9100/metrics | head
sudo ufw allow from 10.0.0.5 to any port 9100 proto tcp
```
```promql
up{job="servers"} == 0
100 - (avg by(instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100) > 90
node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"} < 0.10
node_load1 > count by(instance) (node_cpu_seconds_total{mode="idle"}) * 2
```

**কেন আর কখন:**
- `node_exporter` ছোট read-only agent। এটি data রাখে না। Prometheus series রাখে আর alert rule হিসাব করে।
- User-এর সমস্যার symptom-এ alert দিন: host ডাউন (`up`), disk ভরে যাওয়া, memory কম, load বেশি, সময় unsynchronized।
- `9100` শুধু Prometheus server-এর জন্য খুলুন। ইন্টারনেটে খুলবেন না; metric version আর hostname দেখায়।
- Prometheus-এ প্রতি environment আর role-এর label দিন, যাতে alert সঠিক টিমে যায়।
- Host যোগ করার পর dashboard দেখুন। Target না থাকা প্রায়ই firewall বা ভুল port।

**সিনিয়র উত্তর:** Alert ছাড়া metric এমন গ্রাফ যা কেউ দেখে না। গুরুত্বপূর্ণ কয়েকটি page দিয়ে শুরু করুন (down, disk, memory, load), Prometheus-কে Alertmanager-এ জুড়ুন, আর মাসে কোলাহলপূর্ণ rule পরিষ্কার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩৯: node_exporter আর Prometheus দিয়ে Linux সার্ভার কীভাবে monit](../images/anim-bn-sec-12-58.svg)

---

## অতিরিক্ত প্রশ্ন ৪০: systemd service-এর CPU আর memory কীভাবে সীমিত করব?

**ছোট উত্তর:** Unit file-এ `CPUQuota`, `MemoryHigh`, `MemoryMax` আর `TasksMax` দিয়ে CPU, memory আর process সংখ্যা সীমিত করুন। একবারের কমান্ডে একই property সহ `systemd-run --scope` ব্যবহার করুন।

**উদাহরণ:**
```ini
# /etc/systemd/system/myapp.service
[Service]
User=www-data
ExecStart=/srv/myapp/.venv/bin/gunicorn app:app -b 127.0.0.1:8000
CPUQuota=150%
MemoryHigh=400M
MemoryMax=512M
TasksMax=200
OOMScoreAdjust=200
```
```bash
sudo systemctl daemon-reload
sudo systemctl restart myapp
systemctl show myapp -p CPUQuota -p MemoryHigh -p MemoryMax -p TasksMax
systemd-run --scope -p MemoryMax=300M -p CPUQuota=50% ./load-test.sh
```

**কেন আর কখন:**
- Limit না থাকলে এক leak বা runaway worker RAM বা CPU ভরে SSH, Nginx আর database-কে একই host-এ নামিয়ে দিতে পারে।
- `MemoryMax`-এ পৌঁছানোর আগেই `MemoryHigh` service-কে throttle করে। বাড়তে থাকলে kernel শুধু সেই service-কে মারে।
- `CPUQuota=150%` দিলে service দেড় core ব্যবহার করতে পারে। এতে কোলাহলপূর্ণ batch job web app-কে ক্ষুধার্ত করতে পারে না।
- `TasksMax` fork bomb আর leak করা thread pool থামায়।
- Limit bug-এর সমাধান নয়। Service প্রায়ই `MemoryMax` ছুঁলে leak খুঁজুন বা তথ্য দেখে limit বাড়ান।

**সিনিয়র উত্তর:** SSH আর kernel-এর জন্য জায়গা রাখুন। Database-এর মতো গুরুত্বপূর্ণ service-এ `OOMScoreAdjust` কম দিন আর batch worker-এ বেশি, আর service memory high watermark ছুঁলে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪০: systemd service-এর CPU আর memory কীভাবে সীমিত করব?](../images/anim-bn-sec-12-59.svg)

---

## দ্রুত রিভিশন: সার্ভারের সেরা ১০ প্রশ্ন

1. পূর্ণ request path আর timeout কোথায় বসবে
2. Reverse proxy-র দায়িত্ব আর Nginx config
3. WSGI বনাম ASGI; Gunicorn sync বনাম async worker
4. Zero-downtime rolling deploy আর draining
5. Health check: liveness বনাম readiness
6. systemd supervision, signal, log
7. Load balancer algorithm আর retry নিয়ম
8. TLS, HSTS, security header, CORS
9. Scaling: vertical বনাম horizontal, stateless ডিজাইন
10. 502/504 আর CPU saturation debug

![অ্যানিমেশন: দ্রুত রিভিশন: সার্ভারের সেরা ১০ প্রশ্ন](../images/anim-bn-sec-12-23.svg)
