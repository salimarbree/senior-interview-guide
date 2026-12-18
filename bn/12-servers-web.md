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
