# 12. Servers, Web Serving, and Operations

![How a web request reaches your app](images/server-request-path.png)

## In simple words

- A request goes browser → proxy → app → database → back.
- Nginx sits in front. It handles TLS, static files, and routing.
- Gunicorn or Uvicorn runs your Python app.
- Health checks and a clean stop (SIGTERM) give zero downtime.
- Each timeout must be longer than the next hop.
- 502 means the app is not reachable. 504 means the app is too slow.

**Watch free videos:**
- [How Nginx reverse proxy works](https://www.youtube.com/results?search_query=nginx+reverse+proxy+explained)
- [Gunicorn and Nginx for Django](https://www.youtube.com/results?search_query=gunicorn+nginx+django+deployment)
- [HTTP request lifecycle explained](https://www.youtube.com/results?search_query=http+request+lifecycle+explained)

**Animation** (it loops by itself): the 6 steps from typing a URL to seeing the page.

![Animated: opening https://example.com in a browser](images/anim-http-request.svg)

![Animated: In simple words](images/anim-sec-12-1.svg)

---

## Easy example: Zero-downtime deploy with two servers

**Short answer:** Start the new version next to the old one. Switch traffic only after the new one passes its health check. Then stop the old one.

**Step-by-step flow:**
1. Server v1 serves all traffic and is healthy.
2. Start server v2 on another port. v1 still serves users.
3. Call `/health` on v2. It answers `200 OK`.
4. The proxy starts sending new requests to v2.
5. v1 finishes in-flight requests, then stops.

```nginx
upstream app {
  server 127.0.0.1:8001;  # v1
  server 127.0.0.1:8002;  # v2, marked down until ready
}
```

![Animated flow: start new version, health check, switch, drain old](images/anim-easy-12.svg)

**Why it works:**
- Users never see a connection refused error.
- A failed health check stops the deploy before any user sees v2.
- Graceful shutdown lets in-flight requests finish.
- In an interview: "Start new -> health check -> switch traffic -> drain old."

![Animated: Easy example: Zero-downtime deploy with two servers](images/anim-sec-12-16.svg)

---

## Q1. Trace a request from the browser to a backend app.

**Short answer:** Browser → DNS → TCP/TLS → load balancer/reverse proxy → application server → app code → database/cache → response back the same path.

**Deep dive:**
1. **DNS:** resolves the hostname to an IP (CDN or load balancer). Cached by TTL.
2. **TCP:** SYN/SYN-ACK/ACK. HTTP/3 uses QUIC over UDP instead.
3. **TLS:** handshake and certificate check (TLS 1.3 is one round trip).
4. **HTTP request:** method, path, headers, cookies, body.
5. **Edge/CDN/proxy:** TLS termination, caching, rate limiting, WAF, routing.
6. **App server:** receives the request over WSGI/ASGI/HTTP. Middleware, auth, routing, business logic.
7. **Data layer:** DB queries (pooled connections), cache lookups, external APIs.
8. **Response:** status, headers (`Cache-Control`, cookies, CORS), body. Keep-alive reuses the connection for the next request.

**What a senior answer adds:** Each hop has timeouts and failure modes. Gateway timeout must exceed app timeout, which must exceed downstream timeouts. Add request IDs so logs can be correlated across hops.

![Animated: Q1. Trace a request from the browser to a backend app.](images/anim-sec-12-2.svg)

---

## Q2. What is a reverse proxy, and what does Nginx do?

**Short answer:** A reverse proxy sits in front of app servers and forwards client traffic. Nginx terminates TLS, serves static files, load-balances, buffers slow clients, compresses, rate-limits, and protects upstreams.

**Deep dive — typical config:**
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
- Always pass `X-Forwarded-*`; the app builds correct URLs and client IPs only with them, and must trust the proxy header.
- `keepalive` in the upstream block keeps connections to the app alive (with `proxy_http_version 1.1`).
- `proxy_buffering` (default on) frees app workers from slow clients. Disable it for streaming/SSE responses.
- Reload config without dropping connections: `nginx -t && nginx -s reload`.
- Nginx is event-driven; a few workers handle many concurrent connections.

![Animated: Q2. What is a reverse proxy, and what does Nginx do?](images/anim-sec-12-3.svg)

---

## Q3. What is a WSGI vs ASGI server, and how do Gunicorn and Uvicorn differ?

**Short answer:** WSGI is the sync Python web interface (Gunicorn, uWSGI). ASGI is the async interface (Uvicorn, Hypercorn, Daphne), also for WebSockets. Django is WSGI by default; FastAPI/Starlette are ASGI.

**Deep dive:**
- **WSGI:** one worker = one request at a time. Sync workers × workers processes give parallelism. Worker formula: `(2 × CPU) + 1` as a start, tune by load test.
- **Sync workers** call blocking code cleanly. **Async workers** (gevent/eventlet) handle many concurrent I/O calls in one process; require monkey patching and careful libraries.
- **ASGI:** supports HTTP/2, WebSockets, SSE, long-lived connections. Uvicorn with `uvicorn.workers.UvicornWorker` under Gunicorn gives process management.
- Gunicorn master manages workers, restarts dead ones, reloads gracefully on HUP, handles `--max-requests` to recycle memory.
- For FastAPI/Starlette: `uvicorn app:app --workers 4` or Gunicorn + Uvicorn workers for better process supervision.
- Never expose Gunicorn/Uvicorn directly to the internet. Put Nginx/ALB in front.
- Timeouts: Gunicorn `--timeout` kills stuck sync workers; Uvicorn `--timeout-keep-alive` bounds idle keep-alive.

![Animated: Q3. What is a WSGI vs ASGI server, and how do Gunicorn and Uvicorn differ?](images/anim-sec-12-4.svg)

---

## Q4. How do you deploy with zero downtime?

**Short answer:** Run at least two instances. Deploy one at a time behind a health-checked load balancer. Make migrations backward compatible. Drain connections before stopping the old version.

**Deep dive:**
- Steps for a rolling deploy:
  1. Start new instance with the new image.
  2. Wait for readiness (app started, DB reachable, migrations compatible).
  3. Add it to the load balancer.
  4. Remove one old instance from rotation, wait for in-flight requests to finish (`terminationGracePeriodSeconds`, connection draining), then stop it.
  5. Repeat. Roll back by reversing.
- Health checks: liveness (is the process alive) and readiness (can it serve traffic). Readiness must fail when dependencies are down or the instance is draining.
- Old and new code run at the same time → schema changes must be compatible in both directions (expand–contract).
- Static assets: content-hashed filenames so old HTML can still load old assets during rollout.
- WebSockets/long requests: drain with a timeout, or reconnect clients. Blue-green gives instant rollback but doubles cost.
- Avoid `kill -9`. Handle SIGTERM: stop accepting new requests, finish in-flight, close pools, exit.

![Animated: Q4. How do you deploy with zero downtime?](images/anim-sec-12-5.svg)

---

## Q5. How do you handle processes and services on a Linux server?

**Short answer:** Use a process supervisor (systemd, or the orchestrator in Kubernetes) to start, stop, and restart apps. Never rely on `nohup` in production. Use dedicated users and log to stdout/journald.

**Deep dive — systemd unit example:**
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
- `systemctl daemon-reload`, `systemctl restart myapp`, `journalctl -u myapp -f`.
- `Restart=on-failure` with backoff prevents tight restart loops.
- Run as a non-root user; least privilege; limit writable directories.
- Logs: stdout/stderr to journald or a log collector. Rotate files with `logrotate`. Watch disk usage — full disks break services.
- File descriptor limits: raise `LimitNOFILE` if you see `Too many open files`.
- Secrets: environment file with `chmod 600`, or a secret manager. Do not bake secrets into the image or code.

![Animated: Q5. How do you handle processes and services on a Linux server?](images/anim-sec-12-6.svg)

---

## Q6. How do load balancers and health checks work?

**Short answer:** A load balancer spreads traffic across healthy backends. Health checks remove unhealthy ones. Algorithms: round robin, least connections, IP hash. L7 (HTTP) can route by path/host and retry; L4 (TCP) routes by IP/port.

**Deep dive:**
- **Algorithms:**
  - Round robin: simple; equal cost per request.
  - Least connections: better when requests have different durations.
  - IP hash / consistent hash: sticky per client; useful for sessions, bad for balance when clients are behind NAT.
  - Weighted: for different instance sizes or during canary releases.
- **Health check settings:** interval, timeout, healthy/unhealthy threshold. Too aggressive → flapping and false removal. Too slow → traffic hits dead backends.
- Check a real readiness endpoint that verifies critical dependencies and app state, not just a TCP connect.
- Retries: retry only idempotent requests or with idempotency keys, and limit attempts. Retries on overload double the load.
- Cross-zone balancing, connection draining, and slow start help during scaling and deploys.
- TLS at the LB: decide where termination happens and ensure app gets the right client IP/proto headers.

![Animated: Q6. How do load balancers and health checks work?](images/anim-sec-12-7.svg)

---

## Q7. How do you handle TLS certificates and security headers?

**Short answer:** Terminate TLS at the load balancer or Nginx with a valid certificate from a managed service or Let's Encrypt. Renew automatically and alert before expiry. Redirect HTTP to HTTPS. Set security headers.

**Deep dive:**
- Let's Encrypt via Certbot or ACME clients; renew with a timer and reload the server. Wildcard certs need DNS-01.
- HSTS: start with a short max-age, then raise once HTTPS is proven everywhere. It is hard to undo.
- Security headers:
  - `Content-Security-Policy`: restricts script/style sources. Start in report-only mode.
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` or CSP `frame-ancestors`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy`
- Cookie flags: `Secure`, `HttpOnly`, `SameSite`.
- CORS: explicit allowlist of origins; do not reflect arbitrary `Origin`. Preflight `OPTIONS` must be handled.
- TLS config: TLS 1.2+, modern ciphers, OCSP stapling, disable weak protocols.

![Animated: Q7. How do you handle TLS certificates and security headers?](images/anim-sec-12-8.svg)

---

## Q8. How do you scale a web application?

**Short answer:** Scale vertically (bigger machine) first because it is simple. Scale horizontally (more stateless instances) when needed. Move state to shared stores (DB, Redis, object storage). Cache, queue, and archive to reduce load.

**Deep dive:**
- Vertical: quick win, limited by machine size and single point of failure.
- Horizontal needs stateless app instances: sessions in Redis/cookies, uploads in object storage, no local-only cache assumptions, idempotent background jobs, sticky-session-free design.
- Bottlenecks in order of encounter: app CPU → DB → external calls → storage/bandwidth. Scale the bottleneck, not everything.
- Read scaling: caching (memory, Redis, CDN), read replicas, denormalized read models.
- Write scaling: queues, batching, partitioning/sharding, async processing.
- Rate limiting and backpressure protect the system during spikes. Return 429/503 fast rather than collapsing.
- Measure before and after: throughput, p95/p99 latency, saturation, error rate. Do load tests with realistic mixes.

![Animated: Q8. How do you scale a web application?](images/anim-sec-12-9.svg)

---

## Q9. Scenario: Nginx returns 502 Bad Gateway. How do you debug it?

**Answer structure:**
1. 502 means Nginx got no valid response from the upstream.
2. Check Nginx error log: `tail -f /var/log/nginx/error.log`. It usually names the reason (connection refused, upstream timed out, prematurely closed, too big header).
3. **Connection refused:** app crashed or not listening. `systemctl status app`, `ss -tulpn | grep 8000`, check app logs.
4. **Upstream timed out / 504:** app slow or blocked. Check event loop lag/CPU/DB connections.
5. **Worker killed:** OOM. `dmesg | tail`, `journalctl -k`, check memory limits and exit code 137.
6. **Connection reset / prematurely closed:** app crashed mid-request or timeout mismatch between Gunicorn and Nginx. Align timeouts.
7. **Too many open files / listen backlog full:** check `ulimit -n`, socket backlog and limits.
8. Immediate mitigation: restart, scale out, roll back. Then fix the root cause and add alerts for upstream errors; add readiness checks so bad instances leave rotation.

![Animated: Q9. Scenario: Nginx returns 502 Bad Gateway. How do you debug it?](images/anim-sec-12-10.svg)

---

## Q10. Scenario: the server is slow and CPU is at 100%. What do you do?

**Answer structure:**
1. Confirm scope: one host or all? One process or the whole machine? Since when? Any deploy or traffic change?
2. Use `top -H` to find the hot threads and process. Check load average and `iowait` (`vmstat 1`).
3. If one process is hot: profile it (`py-spy`, Node `--cpu-prof`, `perf`). Look for a hot loop, expensive serialization, regex, image processing, or a retry storm.
4. If many app workers are hot: traffic spike, a new heavy endpoint, or a bad deploy. Compare with baseline.
5. Check for GC pauses and memory pressure: `free -m`, swap usage.
6. Immediate mitigation: roll back, scale out, enable cache/CDN, rate-limit or shed load, restart stuck processes.
7. Root cause and prevention: add load test, profile the endpoint, add alerting on CPU saturation and p99 latency, set rate limits and autoscaling.

![Animated: Q10. Scenario: the server is slow and CPU is at 100%. What do you do?](images/anim-sec-12-11.svg)

---

## Q11. How do you set HTTP caching for static assets and APIs?

**Short answer:** Give static assets long `Cache-Control` with hashed file names. Let APIs revalidate with `ETag` or `Last-Modified`. Put a CDN or shared cache in front, and never cache private or authenticated responses in shared caches.

**Deep dive:**
- Static files: `Cache-Control: public, max-age=31536000, immutable` when the name includes a content hash.
- HTML: `Cache-Control: no-cache` (revalidate) or a short `max-age` so deploys appear fast.
- APIs: `ETag` + `If-None-Match` returns 304 when nothing changed. Add `Vary` on headers that change the response.
- `private` stops CDN and proxy caching of user data. `s-maxage` sets CDN time separately.
- Cache keys must include auth or user identity when responses differ. Never let one user's response hit another user.
- Purge CDN cache on deploy for renamed paths; keep old hashed files for a while.
- Verify with `curl -I` and browser dev tools that headers are what you expect.

![Animated: Q11. How do you set HTTP caching for static assets and APIs?](images/anim-sec-12-13.svg)

---

## Q12. What is the difference between HTTP/1.1, HTTP/2, and HTTP/3?

**Short answer:** HTTP/1.1 sends roughly one request at a time on a connection. HTTP/2 multiplexes many requests over one TCP connection and compresses headers. HTTP/3 runs over QUIC (UDP), so a lost packet blocks fewer requests and connections set up faster.

**Easy example:** A browser opens one connection to a CDN. With HTTP/2 it asks for HTML, CSS, JS, and 20 images on that single connection as parallel streams.

**Deep dive:**
- HTTP/1.1 keeps the TCP connection alive, but browsers open about 6 connections per host to work around head-of-line blocking.
- HTTP/2 uses binary frames and HPACK header compression. One slow stream can still block all streams on the TCP connection.
- HTTP/3 puts each stream on QUIC. Loss of one packet affects only that stream. It works better on mobile and lossy networks.
- HTTP/2 and HTTP/3 need HTTPS. ALPN picks the protocol during the TLS handshake.
- Nginx: `listen 443 ssl http2;` (or `http2 on;` in newer versions). A CDN usually enables HTTP/3 for you.

![Animated: Q12. What is the difference between HTTP/1.1, HTTP/2, and HTTP/3?](images/anim-sec-12-14.svg)

---

## Q13. How do you debug high memory use on a Linux server?

**Short answer:** Find the process that uses the memory, check whether it grows over time, and look for a leak or a large request. Use `ps`, `top`, `/proc`, and a heap tool. Then limit the process and fix the cause.

**Easy example:**
```bash
ps aux --sort=-%mem | head
grep VmRSS /proc/<pid>/status
pmap -x <pid> | tail
dmesg -T | grep -i oom
```

**Deep dive:**
- `free -h` shows host memory. In a container, check the cgroup limit too.
- A leak grows without load. A spike follows a big request or batch job. Page cache is normal and can be reclaimed.
- The OOM killer log in `dmesg` names the process it killed.
- Node: `--inspect` and a heap snapshot. Python: `tracemalloc` or `memray`. Java: a heap dump.
- Check open files and connections too: `lsof -p <pid> | wc -l`.
- Set `MemoryMax=` in systemd or a Kubernetes memory limit. A restart hides the problem, so fix the leak.

![Animated: Q13. How do you debug high memory use on a Linux server?](images/anim-sec-12-15.svg)

---

## Q14. What are the most common HTTP status codes, and what do they mean?

**Short answer:** 2xx means success, 3xx means redirect, 4xx means the client has an error, and 5xx means the server has an error. Use the exact code that matches the case, and return the right code for API clients.

**Easy example:** `POST /orders` returns `201 Created` with a `Location` header. The same request repeats with the same idempotency key and returns `200`. A bad body returns `400` or `422`. An unknown order returns `404`. Too many requests returns `429` with `Retry-After`. A down upstream returns `502`, and a slow upstream returns `504`.

**Deep dive:**
- 401 means not logged in or a bad token. 403 means logged in but not allowed.
- 301 is a permanent redirect and browsers cache it. 302 and 307 are temporary. 307 keeps the method and body.
- 304 Not Modified supports conditional caching with `ETag` or `Last-Modified`.
- 409 Conflict fits duplicates and state conflicts. 422 often fits validation errors.
- 5xx errors are safe to retry only for safe or idempotent requests.
- Keep one error shape across the API, for example `{code, message, details}`.

![Animated: Q14. What are the most common HTTP status codes, and what do they mean?](images/anim-sec-12-19.svg)

---

## Q15. What are sticky sessions, and why should you avoid them?

**Short answer:** Sticky sessions make the load balancer send every request from one user to the same server. They work around apps that keep session state in server memory. Prefer stateless servers with sessions in Redis or signed cookies.

**Easy example:** The user logs in and session data lands in app-1 memory. Without stickiness the next request goes to app-2 and the user is logged out. With a Redis session store, every server can handle every request.

**Deep dive:**
- Sticky sessions cause uneven load. Deploys and scale-in kill the server that holds sessions.
- Cache hits drop, because assets or responses repeat per server.
- Only use them for legacy apps that cannot change soon. Keep the stickiness window short.
- Fix the real cause: move session state to a shared store or a signed, encrypted cookie.
- Health checks and drain rules still matter during deploys.
- Test by killing one server and checking that users stay logged in.

![Animated: Q15. What are sticky sessions, and why should you avoid them?](images/anim-sec-12-17.svg)

---

## Q16. What is a Unix domain socket, and when do you use it?

**Short answer:** A Unix domain socket is a local endpoint that looks like a file path. It is fast and skips the network stack. Use it for local apps like Nginx to Gunicorn, or an app to a local service or Docker daemon.

**Easy example:**
```nginx
upstream app {
  server unix:/run/gunicorn.sock;
}
```
```bash
curl --unix-socket /var/run/docker.sock http://localhost/version
```

**Deep dive:**
- It is faster than TCP loopback and has less overhead.
- It works on one machine only. Remote clients need TCP.
- File permissions control access. Set the owner and mode so only the web server and app can use it.
- A 502 from Nginx can mean the socket is missing, has wrong permissions, or the app is down.
- systemd can create the socket and pass it to the service with socket activation.
- Some proxies and workers support Unix sockets directly. Check your server options.

![Animated: Q16. What is a Unix domain socket, and when do you use it?](images/anim-sec-12-18.svg)

---

## Extra question 4: What do grep, awk, and sed mean, and when do you use them?

**Short answer:** `grep` means "global regular expression print": it finds lines that match a pattern. `awk` is named after its authors (Aho, Weinberger, and Kernighan): it picks columns and does small calculations. `sed` means "stream editor": it changes text in a stream or file. Use grep to search, awk to read fields and sum, and sed to replace.

**Easy example:**
```bash
grep -c ' 500 ' /var/log/nginx/access.log     # count 500 responses
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head   # top IPs
sed -i.bak 's/old.example.com/new.example.com/g' /etc/nginx/nginx.conf   # replace and keep a backup
```

**Why and when:**
- `grep` for a quick search: error codes, a user ID, or a word in many files (`-r`), with line numbers (`-n`), invert match (`-v`), extended regex (`-E`), or context lines (`-C 2`).
- `awk` when the answer is in a column: response times, sizes, counts, totals. Use `-F,` for CSV, `$1` for the first field, `$NF` for the last field, `NR` for the row number, and `END { print sum }` for a total.
- `sed` when you replace or delete lines in a file or in a pipeline. `s/old/new/g` replaces all matches on a line. `-i.bak` edits the file and writes a backup first. Test without `-i` before you edit a config file.

**Senior point:** `grep` finds text, `awk` reads fields, and `sed` changes text. Do not edit a live config file with `sed` without a backup and a config test such as `nginx -t`. Short commands in one pipeline are easier to debug than a long shell script.

![Animated: Extra question 4: What do grep, awk, and sed mean, and when do you use them?](images/anim-sec-12-26.svg)

---

## Extra question 5: Tutorial: how do I read an Nginx access log with grep and awk?

**Short answer:** A sample log line looks like `203.0.113.5 - - [18/Dec/2026:10:00:01 +0600] "GET /api/orders HTTP/1.1" 500 512`. The first field is the IP, the request is inside quotes, and the status code comes right after it. Check the format before you count.

**Tutorial:**
```bash
# 1. Check the log format: are fields space-separated? Is the time inside [ ]?
head -n 3 /var/log/nginx/access.log

# 2. Count 500 responses with grep
#    In combined format the status field is $9, the URL is $7, and bytes are $10.
grep -c ' 500 ' /var/log/nginx/access.log

# 3. Top 10 IPs
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -10

# 4. Top 10 failing URLs (status 500)
awk '$9 == 500 {print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -10

# 5. Sum response bytes for status 200
awk '$9 == 200 {sum += $10} END {printf "%.1f MB\n", sum/1024/1024}' /var/log/nginx/access.log

# 6. Requests per minute (use the time field)
awk '{print substr($4, 2, 17)}' /var/log/nginx/access.log | sort | uniq -c | tail -20
```

**Why and when:**
- Grep is fast for one condition ("show me all 500 lines"). It becomes slow when you need counts per IP, top URLs, or sums. Awk reads the fields and does the maths in one pass.
- `sort | uniq -c | sort -rn` turns repeated values into a ranked list. This is the standard shape of a log triage command.
- Always run `head -n 3` and test the pattern with `grep` before you trust a count. One extra quote or a different log format gives a wrong answer.
- If the log is compressed, use `zcat` or `zgrep` instead of `cat` and `grep`: `zgrep -c ' 500 ' /var/log/nginx/access.log.1.gz`.

**Senior point:** Do not run heavy scans on a busy production disk at peak time. Copy or rotate the log first. For long-term questions, use an index tool such as Loki, Elasticsearch, or OpenTelemetry.

![Animated: Extra question 5: Tutorial: how do I read an Nginx access log with grep and awk?](images/anim-sec-12-20.svg)

---

## Extra question 6: What does /etc mean in Ubuntu, and what does "etc." mean?

**Short answer:** `/etc` is the directory for system configuration files. It stands for "editable text configuration" (the modern name; historically "etcetera"). "etc." in normal English means "and so on" (et cetera). In `ls /etc`, the path means the config folder. In `grep, awk, etc.`, "etc." means "and other similar tools".

**Easy example:**
```bash
ls /etc/nginx/            # Nginx config files
cat /etc/os-release       # Ubuntu version
cat /etc/hosts            # local name -> IP map
sudo nano /etc/nginx/sites-available/default   # edit with root rights
```

**Why and when:**
- `/etc` holds settings that stay across restarts. `/var/log` holds logs. `/var/lib` holds service data. `/run` holds runtime files. `/home` holds user files. Put your app config in the right place so backups and permissions are clear.
- Config files are editable text on purpose: you can review them in Git, diff them, and change them with Ansible or a small script.
- After you edit, test the service before you reload: `sudo nginx -t && sudo systemctl reload nginx`.

**Senior point:** Do not store secrets in plain text in `/etc` when a secret manager or a permission-limited environment file is available. If a file must live there, set mode `600` and owner `root`.

![Animated: Extra question 6: What does /etc mean in Ubuntu, and what does "etc." mean?](images/anim-sec-12-21.svg)

---

## Extra question 7: What do common Ubuntu server command names mean, and when do you use them?

**Short answer:** Many names are short for a few English words: `sudo` = substitute user do (run as root), `apt` = advanced package tool, `systemctl` = system control, `journalctl` = journal control, `chmod` = change mode, `chown` = change owner, `tail` = end of a file, `less` = page through text, `ss` = socket statistics, `ps` = process status, `df` = disk free, `du` = disk usage, `curl` = client URL, `find` = find files, and `xargs` = execute arguments.

**Easy example:**
```bash
sudo apt update && sudo apt install nginx     # install a package
systemctl status nginx                        # is the service running?
journalctl -u nginx -n 50 --no-pager          # last 50 service log lines
chmod 640 /etc/nginx/nginx.conf               # owner rw, group r, others none
chown www-data:www-data /var/www/app          # give files to the web user
ss -tulpn | grep :443                         # who listens on port 443?
ps aux --sort=-%mem | head                    # top memory processes
df -h && du -sh /var/log/*                    # disk free and folder sizes
curl -I http://localhost/health               # check an HTTP response
```

**Why and when:**
- Package and service control: `apt` installs software. `systemctl` starts, stops, enables, and checks services.
- Logs and processes: `journalctl` reads systemd logs. `tail -f` follows a live log. `ps` and `top` show processes.
- Files and permissions: `chmod` changes permissions. `chown` changes the owner. `find` finds files by name, size, or age.
- Network and HTTP: `ss` shows open ports and sockets. `curl` tests an endpoint without a browser.
- Help: `man grep` or `command --help` explains every flag. Check the manual before you copy a command from the internet.

**Senior point:** Prefer `systemctl reload` for config changes, and use `systemctl restart` only when needed. A restart drops open connections; a reload does not. Know which one a service supports.

![Animated: Extra question 7: What do common Ubuntu server command names mean, and when do you use the](images/anim-sec-12-22.svg)

---

## Extra question 8: How do find and xargs work together, and when should you use them?

**Short answer:** `find` searches files by name, type, size, time, or permission. `xargs` takes a list of names from standard input and passes them as arguments to another command. Use them together when a command needs file names as arguments, not as raw text.

**Easy example:**
```bash
# Find old .log files and gzip them
find /var/log/app -name '*.log' -mtime +7 -print0 | xargs -0 gzip

# Find files that contain a string and show only the file names
find /srv/app -type f -name '*.js' -print0 | xargs -0 grep -l 'deprecated'

# Delete files older than 30 days (check the list first!)
find /tmp/uploads -type f -mtime +30
find /tmp/uploads -type f -mtime +30 -delete
```

**Why and when:**
- `find ... -print0 | xargs -0 ...` handles spaces and newlines in file names safely. Without `-0`, names with spaces break the command.
- Use `-exec ... {} +` when you do not need xargs: `find /srv/app -name '*.bak' -exec rm {} +`.
- Print the list before you delete or change anything. Test on a small folder first.

**Senior point:** Be careful with `xargs` and destructive commands. One wrong path can delete the wrong files. Prefer `-delete` with a tight filter or `-exec` with `+`, and keep a log of what changed.

![Animated: Extra question 8: How do find and xargs work together, and when should you use them?](images/anim-sec-12-23.svg)

---

## Extra question 9: How do I replace text in config files safely with sed?

**Short answer:** Test with `sed` to standard output first. Then use `-i.bak` to edit the file and keep a backup. Escape special characters, and use a pattern that cannot match too much.

**Easy example:**
```bash
# 1. Preview the change (nothing is written)
sed 's/worker_processes 1;/worker_processes auto;/' /etc/nginx/nginx.conf

# 2. Edit in place and keep a backup file
sudo sed -i.bak 's/worker_processes 1;/worker_processes auto;/' /etc/nginx/nginx.conf

# 3. Check the result and test the service
grep worker_processes /etc/nginx/nginx.conf
sudo nginx -t && sudo systemctl reload nginx
```

**Why and when:**
- `s/old/new/g` changes all matches on each line; `s/old/new/` changes only the first. Add a line number or a pattern like `^worker_processes` to limit the match.
- `-i` writes the file. `-i.bak` writes the file and saves `file.bak` with the old version.
- For big or structured edits (JSON, YAML), use a real parser or a tool that respects the format. `sed` can break quotes or indentation.

**Senior point:** In production, change with a config management tool or a reviewed commit, and keep rollback simple. `sed -i` can fix one server quickly, but it leaves no history.

![Animated: Extra question 9: How do I replace text in config files safely with sed?](images/anim-sec-12-24.svg)

---

## Extra question 10: Why do we use pipes, and how do we read a command like command1 | command2?

**Short answer:** A pipe `|` sends the standard output of the left command to the standard input of the right command. That lets you build a small question as a chain: show lines, pick columns, sort, count, show top 10. Each command does one job.

**Easy example:**
```bash
# Which URLs have the most 404 responses?
awk '$9 == 404 {print $7}' /var/log/nginx/access.log \
  | sort | uniq -c | sort -rn | head -10

# Same idea with grep first, when the status is easy to match:
grep ' 404 ' /var/log/nginx/access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head
```

**Why and when:**
- Pipes avoid temporary files and keep the command live: you can add or remove one step and test it.
- Data flows left to right. If the answer is wrong, add `head -n 20` after any step to see what it prints.
- Use `tee file` in the middle if you want to keep a copy, and `> file` at the end if you want to save the final result.

**Senior point:** A pipeline is only as reliable as its input. Check the log format and the exit status (`echo $?`). A mistyped pattern can give an empty result that looks like "no errors".

![Animated: Extra question 10: Why do we use pipes, and how do we read a command like command1 | comma](images/anim-sec-12-25.svg)

---

## Extra question 11: How do Linux file permissions, chmod, chown, and umask work?

**Short answer:** Every file has an owner, a group, and three permission sets: user, group, and others. Each set has read (`r` = 4), write (`w` = 2), and execute (`x` = 1). `chmod` changes permissions, `chown` changes owner and group, and `umask` sets the permissions that new files do not get.

**Easy example:**
```bash
ls -l /var/www/app            # -rw-r--r-- 1 root root ...
chmod 644 app.js              # owner rw, group r, others r
chmod 755 deploy.sh           # script: owner rwx, others rx
chmod 600 .env                # secret: owner rw only
chown -R www-data:www-data /var/www/app
umask                         # typical 0022: new files get 644, folders 755
```

**Why and when:**
- Use the smallest permission that works. Config and app files are usually `644`, scripts and folders `755`, and secrets `600`.
- `chmod +x` adds execute for everyone. Prefer `chmod 755` or `chmod u+x` so you control who can run it.
- `chown` must run as root. After a deploy, a wrong owner causes 403 or "permission denied" errors.
- `ls -ld /var/www/app` shows the folder, not its files. `namei -l /var/www/app/app.js` shows every permission on the path.

**Senior point:** Never use `chmod 777` or `chown -R` on a whole system folder to fix a quick error. Find the one file or group that is wrong, then fix that. Test the app after you change the owner.

![Animated: Extra question 11: How do Linux file permissions, chmod, chown, and umask work?](images/anim-sec-12-36.svg)

---

## Extra question 12: How do you manage services with systemd?

**Short answer:** systemd runs services from unit files, mostly in `/etc/systemd/system/`. Use `systemctl start`, `stop`, `restart`, `reload`, `enable`, and `status`. Use `journalctl -u <service>` to read its logs. Run `systemctl daemon-reload` after you change a unit file.

**Easy example:**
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

**Why and when:**
- A normal background process dies on reboot. A systemd service starts on boot, restarts after a crash, and writes logs to the journal.
- Use `reload` when the app re-reads config without dropping connections. Use `restart` when the binary or unit changed.
- `Restart=on-failure` with `RestartSec` prevents a tight crash loop.
- `systemctl list-units --failed` shows what is broken after a reboot.

**Senior point:** Set `User=` to a non-root user and limit write paths. Also set `TimeoutStopSec` when the app needs time to drain connections on shutdown.

![Animated: Extra question 12: How do you manage services with systemd?](images/anim-sec-12-27.svg)

---

## Extra question 13: How do you schedule jobs with cron and systemd timers?

**Short answer:** cron runs a command on a time pattern from a crontab. A crontab line has five time fields (`minute hour day month weekday`) and then the command. systemd timers do the same job with logs in the journal and better dependency control. Use timers for new work on modern Ubuntu, and cron for simple one-line jobs.

**Easy example:**
```bash
crontab -e
# Run backup every day at 02:30 and append output to a log
30 2 * * * /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1

# List your jobs
crontab -l

# Test the command with the same user and environment first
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

**Why and when:**
- cron is built in and short. Use it when you need one command at a fixed time.
- Timers are easier to observe (`journalctl -u backup`), can run missed jobs (`Persistent=true`), and can depend on other units.
- cron has a small `PATH`. Use full paths such as `/usr/bin/node` and set variables at the top of the crontab.
- Prevent overlap with `flock`: `30 2 * * * flock -n /tmp/backup.lock /usr/local/bin/backup.sh`.
- Check the timezone with `timedatectl`, and check `grep CRON /var/log/syslog` or `journalctl -u cron` when a job does not run.

**Senior point:** A backup is not real until you test a restore. Log the start, end, and size of every run, and alert when the job fails or runs too long.

![Animated: Extra question 13: How do you schedule jobs with cron and systemd timers?](images/anim-sec-12-28.svg)

---

## Extra question 14: How do I use SSH safely on a server?

**Short answer:** Use a key pair, not a password. Put the public key in `~/.ssh/authorized_keys` on the server, keep the private key on your machine only, and log in with `ssh user@host`. Use `ssh -v` when the connection fails, and `scp` or `rsync` to copy files over SSH.

**Easy example:**
```bash
# On your machine: create a key (if you do not have one)
ssh-keygen -t ed25519 -C "you@example.com"

# Copy the public key to the server
ssh-copy-id user@server.example.com

# Log in and copy a file
ssh user@server.example.com
scp ./build.tar.gz user@server.example.com:/tmp/
rsync -avz --dry-run ./dist/ user@server.example.com:/var/www/app/

# Tunnel a remote database port to your machine
ssh -L 5433:127.0.0.1:5432 user@server.example.com
```

**Why and when:**
- A key is much harder to brute force than a password. Set a passphrase on the private key to protect your laptop.
- In `/etc/ssh/sshd_config`, set `PasswordAuthentication no`, `PermitRootLogin no`, and `AllowUsers deploy`. Test with a new terminal before you close the current session.
- Use `~/.ssh/config` to give servers short names, a user, and a key.
- Check permission on `~/.ssh` (`700`) and `authorized_keys` (`600`). sshd ignores them if they are too open.
- A local port forward (`-L`) is a safe way to reach a private service without opening a firewall port.

**Senior point:** After you change sshd config, run `sudo sshd -t` and reload SSH. Keep one open session as a fallback so a bad config does not lock you out.

![Animated: Extra question 14: How do I use SSH safely on a server?](images/anim-sec-12-29.svg)

---

## Extra question 15: How do I copy and back up files with rsync and tar?

**Short answer:** `rsync` copies files and sends only the differences. Use `--dry-run` first, then `-avz` for a normal sync. Use `tar` to pack many files into one archive, such as `tar -czf backup.tar.gz /path/dir`.

**Easy example:**
```bash
# Preview a sync, then run it
rsync -av --dry-run /srv/app/ backup@backup.example.com:/backups/app/
rsync -avz --delete /srv/app/ backup@backup.example.com:/backups/app/

# Archive a folder and exclude logs and temp files
tar -czf app-backup.tar.gz --exclude='*.log' --exclude='tmp/' -C /srv app

# Check what is inside the archive before you unpack
tar -tzf app-backup.tar.gz | head
```

**Why and when:**
- rsync is good for repeated sync and remote copies because it skips files that did not change. `--delete` removes files at the target that are gone at the source; use it with care.
- The trailing slash matters: `/srv/app/` copies the contents; `/srv/app` copies the folder itself.
- tar is good for one-file archives to store or move. `-czf` uses gzip, `-xzf` unpacks, and `-tzf` lists the files.
- Exclude secrets, `node_modules`, logs, and temp files to keep backups small.

**Senior point:** Back up to a different disk or server, encrypt the archive when it has sensitive data, check the archive after writing it, and test a restore from time to time.

![Animated: Extra question 15: How do I copy and back up files with rsync and tar?](images/anim-sec-12-30.svg)

---

## Extra question 16: How do I debug network problems on Ubuntu?

**Short answer:** Work from the bottom up: is the interface up, is DNS right, is the port open, does the app answer, and does the firewall allow it? Use `ip a`, `ping`, `dig`, `ss`, `curl -v`, and `ufw status` one by one.

**Easy example:**
```bash
ip a                              # interfaces and IP addresses
ip route                          # default gateway
ping -c 3 1.1.1.1                 # basic IP reachability
dig api.example.com +short        # DNS answer
ss -tulpn | grep :443             # is anything listening on 443?
curl -v --max-time 5 http://127.0.0.1:8000/health   # app answer
nc -zv api.example.com 443        # is remote port 443 open?
sudo ufw status verbose           # firewall rules
```

**Why and when:**
- If `ping 1.1.1.1` fails, the network or gateway is the problem. If it works but the name fails, DNS is the problem.
- If `curl` to `127.0.0.1` works but the public URL fails, the proxy, load balancer, or firewall is the problem.
- `ss -tulpn` shows local listening ports. `nc -zv host port` tests a remote TCP port.
- Use `curl -v` to see DNS, connect, TLS, and HTTP steps. Use `curl -I` when you need only headers.
- `traceroute` or `mtr` shows where packets stop along the path.

**Senior point:** Change one thing at a time and keep notes. A firewall or security group change can lock you out; check the rule and keep a second access path before you reload it.

![Animated: Extra question 16: How do I debug network problems on Ubuntu?](images/anim-sec-12-31.svg)

---

## Extra question 17: How do users, groups, and sudo work in Ubuntu?

**Short answer:** A user has a UID, a home folder, and one or more groups. Groups give shared permissions. `sudo` lets a user run a command as root, based on rules in `/etc/sudoers` or `/etc/sudoers.d/`. Prefer a named user with sudo over logging in as root.

**Easy example:**
```bash
sudo adduser deploy                 # create a user with a home folder
sudo usermod -aG www-data deploy    # add to a group (keep -a!)
sudo usermod -aG sudo deploy        # allow sudo
id deploy                           # show uid, gid, groups
su - deploy                         # switch user with its environment
sudo visudo -f /etc/sudoers.d/deploy
# deploy ALL=(ALL) NOPASSWD: /usr/bin/systemctl reload myapp
sudo -l -U deploy                   # check what deploy may run
```

**Why and when:**
- A separate user for each service and each person makes logs and permissions clear.
- `usermod -G` without `-a` removes the user from all other groups. Always use `-aG`.
- Use `sudo visudo` to edit sudo rules: it checks syntax and prevents a broken sudo file.
- Give a service user the fewest permissions it needs. Do not run a web app as root.

**Senior point:** Group changes apply on the next login for that user. Use `newgrp` or log out and in again when a new folder permission still fails.

![Animated: Extra question 17: How do users, groups, and sudo work in Ubuntu?](images/anim-sec-12-32.svg)

---

## Extra question 18: How do I monitor disk, memory, CPU, and logs on a server?

**Short answer:** Use `df -h` for free disk space and `df -i` for inodes. Use `du -sh` to find large folders. Use `free -h` for memory, `top` or `ps` for CPU, and `journalctl` or the app log for the cause. Check trends before you are at 100%.

**Easy example:**
```bash
df -h && df -i                    # disk space and inode use
du -xh /var 2>/dev/null | sort -rh | head -15   # big folders under /var
free -h                           # memory and swap
top -b -n 1 | head -20            # top CPU processes once
ps aux --sort=-%cpu | head        # top CPU processes
iostat -xz 1 3                     # disk load (install sysstat)
dmesg -T | tail -30               # kernel messages, OOM kills
journalctl -p err -n 50 --no-pager
```

**Why and when:**
- Disk full (`df -h` 100%) and inode full (`df -i` 100%) are two different failures. Many small files can fill inodes before bytes.
- High `load average` with low CPU often means disk wait or blocked I/O. `iostat` shows it.
- OOM kills appear in `dmesg` as "Out of memory: Killed process". The exit code is often 137.
- `tail -f /var/log/nginx/error.log` shows live errors during a test.

**Senior point:** Set alerts at 70% disk and 80% memory, and rotate logs. A full disk also stops logs and databases, which hides the first error.

![Animated: Extra question 18: How do I monitor disk, memory, CPU, and logs on a server?](images/anim-sec-12-33.svg)

---

## Extra question 19: How do processes, signals, and kill work?

**Short answer:** A process is a running program with a PID. A signal tells it to stop, reload, or report state. `kill -TERM <pid>` asks it to shut down cleanly; `kill -KILL <pid>` stops it at once and the app cannot clean up. Try TERM first, and use KILL only when it is stuck.

**Easy example:**
```bash
ps aux | grep gunicorn             # find the process
pgrep -af gunicorn                 # PID and full command line
kill -TERM 12345                   # graceful stop
kill -HUP 12345                    # many daemons reload config on HUP
kill -KILL 12345                   # last resort
sudo systemctl stop myapp          # preferred for systemd services
```

**Why and when:**
- `TERM` lets the app finish requests, close DB connections, and flush buffers. `KILL` can lose data.
- `HUP` is used by some servers to reopen logs or reload config; check the app manual.
- `SIGSTOP` and `SIGCONT` pause and resume a process for debugging.
- After a kill, check `systemctl status` and the log. A service with `Restart=on-failure` may start again.

**Senior point:** Do not use `killall` or `pkill` with a common name on a shared server. Target the exact PID, and check what you are about to stop with `pgrep -af`.

![Animated: Extra question 19: How do processes, signals, and kill work?](images/anim-sec-12-34.svg)

---

## Extra question 20: How do I work with JSON and text data on the command line?

**Short answer:** Use `jq` to read and filter JSON, `python3 -m json.tool` to pretty-print JSON when `jq` is not installed, `cut` for fixed columns, `sort` and `uniq` for counts, and `awk` or `sed` for the rest. Test each step with `head`.

**Easy example:**
```bash
# Pretty-print and read one field from an API response
curl -s http://localhost:8000/api/health | jq .
curl -s http://localhost:8000/api/users | jq -r '.[] | select(.active == true) | .email'

# Filter an array, sort, and count
jq -r '.items[] | .status' data.json | sort | uniq -c | sort -rn

# Pretty-print without jq, or pick a field with python
python3 -m json.tool data.json > /dev/null
python3 -c "import json; print(json.load(open('data.json'))['version'])"

# Pick the first column from a CSV (use awk for quoted fields)
cut -d, -f1,3 users.csv | head
```

**Why and when:**
- `jq` reads JSON as data, not as text. Use `-r` for raw strings, `.` to pretty-print, and `.[]` to loop over an array.
- `python3 -m json.tool` is built in and a gentle way to check JSON syntax before a service reads it.
- CSV with quoted commas needs `awk -F,` with a proper parser or Python's `csv` module, not `cut`.
- Build the pipeline one command at a time and check the output with `head` after each step.

**Senior point:** Do not guess JSON shape with `grep`; a small key order or escaping change breaks the match. Use `jq` or the JSON parser of your language, and check the exit status.

![Animated: Extra question 20: How do I work with JSON and text data on the command line?](images/anim-sec-12-35.svg)

---

## Extra question 21: What are environment variables and PATH, and why does a command say "command not found"?

**Short answer:** An environment variable is a name and a value that every child process can read, such as `PATH`, `HOME`, or `DATABASE_URL`. `PATH` is a list of folders where the shell looks for a command. If a command is in a folder that is not in `PATH`, the shell says "command not found".

**Easy example:**
```bash
echo $PATH                       # folders the shell searches
which node                       # full path of a command
export APP_ENV=production       # set for this shell and its children
env | sort | grep -E 'APP|PORT'  # list variables

# For a service, put variables in a file that only root can read
sudo install -m 600 /dev/null /etc/myapp.env
# DATABASE_URL=postgres://app:pass@127.0.0.1:5432/app
sudo systemctl reload myapp
```

**Why and when:**
- Use environment files for config that changes per server (DB URL, port, log level). Keep secrets out of Git.
- A script run from cron or systemd does not load your `~/.bashrc`. Set the path inside the script or unit file.
- Fix "command not found" by using the full path (`/usr/local/bin/node`), adding the folder to `PATH`, or installing the package.
- File permission `600` keeps `.env` readable only by the owner.

**Senior point:** Do not put production secrets on the command line (`curl -H "Authorization: ..."` or `export SECRET=...`) on a shared host: the process list and shell history can show it. Use a secret manager when you can.

![Animated: Extra question 21: What are environment variables and PATH, and why does a command say "co](images/anim-sec-12-46.svg)

---

## Extra question 22: Tutorial: how do I write a safe Bash script for a server task?

**Short answer:** Start with a shebang and strict options (`set -euo pipefail`). Quote variables (`"$VAR"`). Check arguments and required commands. Use absolute paths. Log what you do and exit with a clear status code.

**Easy example:**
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

**Why and when:**
- `set -e` stops on the first failing command. `-u` stops on an unset variable. `-o pipefail` makes a pipeline fail if any step fails.
- `"$var"` keeps spaces and empty values safe. Unquoted `$var` breaks file names with spaces.
- Write logs with timestamps so you can match a failure with `journalctl`, Nginx, or the app log.
- Test with `bash -n script.sh` (syntax only) and with a small test folder before production. Tools like ShellCheck find common bugs.

**Senior point:** Make the script safe to run twice (idempotent). Do not use `rm -rf "$DIR"/*` without a guard such as `[ -n "$DIR" ]`. Write the new version to a separate folder and switch only after the test passes.

![Animated: Extra question 22: Tutorial: how do I write a safe Bash script for a server task?](images/anim-sec-12-37.svg)

---

## Extra question 23: Tutorial: how do I test an HTTP API with curl on a server?

**Short answer:** `curl` sends an HTTP request and prints the response. Use `-i` or `-I` for headers, `-X` for the method, `-H` for headers, `-d` for the body, and `--fail-with-body` when you want an error status to fail. Test localhost first, then the public URL.

**Easy example:**
```bash
# Check a health endpoint, local and public
curl -fsS --max-time 5 http://127.0.0.1:8000/health
curl -fsS --max-time 5 https://api.example.com/health

# POST JSON and show the status code and time
curl -sS -o /tmp/out.json -w 'status=%{http_code} time=%{time_total}s\n' \
  -X POST https://api.example.com/orders \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"item":"book","qty":1}'
cat /tmp/out.json

# Follow a redirect, show headers only, or retry on a short error
curl -sSIL https://example.com
curl -sS --retry 3 --retry-delay 2 https://api.example.com/health
```

**Why and when:**
- `-v` shows DNS, TCP, TLS, and HTTP details, which helps when a browser or proxy shows a generic error.
- `-f` fails on HTTP 4xx/5xx so a shell script stops on a bad status. Use `-sS` to hide the progress meter but still show errors.
- Use `--max-time` so a hung request does not block your script or health check.
- Compare local (`127.0.0.1`) and public results: if local works and public fails, check Nginx, the load balancer, and the firewall.
- Find the exit code with `echo $?`: 6 is DNS, 7 is connection refused, 28 is timeout, 22 is HTTP error with `-f`.

**Senior point:** Do not pass secrets in the URL or in shell history. Read tokens from a file or environment variable with limited permissions, and avoid `-k` (skip TLS check) outside a controlled test.

![Animated: Extra question 23: Tutorial: how do I test an HTTP API with curl on a server?](images/anim-sec-12-38.svg)

---

## Extra question 24: How do I manage Nginx config and logs on Ubuntu?

**Short answer:** Sites are usually in `/etc/nginx/sites-available/` and linked into `/etc/nginx/sites-enabled/`. Edit the config, run `sudo nginx -t`, then `sudo systemctl reload nginx`. Logs are in `/var/log/nginx/access.log` and `error.log`.

**Easy example:**
```bash
# Enable a site and remove the default
sudo ln -s /etc/nginx/sites-available/api /etc/nginx/sites-enabled/api
sudo rm /etc/nginx/sites-enabled/default

# Test the config before reload
sudo nginx -t
sudo systemctl reload nginx

# Follow the error log during a test
sudo tail -f /var/log/nginx/error.log
# Check which config files are loaded
sudo nginx -T | grep -n 'server_name'
```

**Why and when:**
- `nginx -t` catches syntax errors, missing files, and bad upstream blocks before they reach traffic.
- `reload` applies a new config without dropping active connections. Use `restart` only when reload fails or the binary changed.
- Each site gets its own file so Git diff and reviews are easy. Do not edit the main `nginx.conf` for every app.
- Logs contain the query string and client IP. Watch user-agent and request rate when you debug abuse.
- A 502 usually means Nginx cannot reach the app (wrong port, app down, or socket permission). Check `error.log` for the exact line.

**Senior point:** Keep config changes in version control and reload only after a test. A broken config on reload keeps the old worker alive, but a broken restart can take the whole site down.

![Animated: Extra question 24: How do I manage Nginx config and logs on Ubuntu?](images/anim-sec-12-39.svg)

---

## Extra question 25: How do I check a TLS certificate and renew it on Ubuntu?

**Short answer:** Use `openssl s_client` or `curl -vI` to check the certificate chain and expiry from outside. Use `sudo certbot certificates` and `sudo certbot renew --dry-run` for Let's Encrypt. Certbot renews in a cron/systemd timer; test that it works before the expiry date.

**Easy example:**
```bash
# Check the certificate the server sends and its expiry
echo | openssl s_client -servername api.example.com -connect api.example.com:443 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates

# Check the whole chain and hostname
openssl s_client -connect api.example.com:443 -servername api.example.com -verify_return_error </dev/null

# Let's Encrypt status and a dry-run renew
sudo certbot certificates
sudo certbot renew --dry-run
```

**Why and when:**
- The certificate can be valid on the server but wrong in the URL if DNS points to another host or the load balancer terminates TLS.
- `-verify_return_error` fails if the chain is incomplete. A missing intermediate is a common cause of browser warnings.
- `--dry-run` tests renewal without touching the live cert. Check `systemctl list-timers | grep certbot` to see the schedule.
- After renewal, reload Nginx or the proxy if it reads the cert only at startup.

**Senior point:** Alert on expiry 14–30 days before it happens and check the renewal timer after a server rebuild. A new server that copies config but not the timer will lose HTTPS on the next renewal date.

![Animated: Extra question 25: How do I check a TLS certificate and renew it on Ubuntu?](images/anim-sec-12-40.svg)

---

## Extra question 26: How do I stop logs from filling the disk?

**Short answer:** Rotate logs with logrotate and limit the systemd journal. Check `/etc/logrotate.d/` for app rules, test with `logrotate -d`, and run `sudo journalctl --vacuum-size=200M`. If `df` is full but `du` is small, a deleted file is still held open by a process: find it with `sudo lsof +L1`.

**Easy example:**
```bash
# See big logs and journal size
sudo du -xh /var/log | sort -rh | head
journalctl --disk-usage

# Shrink the journal and test logrotate
sudo journalctl --vacuum-size=200M
sudo logrotate -d /etc/logrotate.d/nginx      # dry run
sudo logrotate -f /etc/logrotate.d/nginx      # force one run
sudo rm -f /var/log/app.log.1                 # check the file first!

# Disk is full but du shows little: find open deleted files
sudo lsof +L1
```

**Why and when:**
- Without rotation, `access.log` and app logs grow until the disk is full. A rule in `/etc/logrotate.d/myapp` can rotate daily, gzip old files, keep 14 days, and reload the service.
- The journal is capped by `SystemMaxUse=` in `/etc/systemd/journald.conf`. `--vacuum-size` frees space now.
- If a process keeps a deleted file open, empty the file handle with `sudo truncate -s 0 /proc/<pid>/fd/<fd>` or restart the service.
- Check `df -h` and `df -i` after cleanup: short-term fixes do not solve a full disk for long.

**Senior point:** Keep the newest logs and ship important logs to a central store before rotation. Do not delete a log while you are debugging an incident; copy it first.

![Animated: Extra question 26: How do I stop logs from filling the disk?](images/anim-sec-12-41.svg)

---

## Extra question 27: How do I run a long job safely with tmux, nohup, or systemd?

**Short answer:** If a job must survive a logout, run it from tmux or screen, use `nohup ... &` for a quick one-off, or put it in a systemd service for a real server job. Use `timeout` to cap a command that may hang.

**Easy example:**
```bash
# Start a named tmux session and detach with Ctrl-b then d
tmux new -s deploy
# ... run the job ... then inside the session:
# Ctrl-b d

# Reattach or list sessions
tmux ls
tmux attach -t deploy

# Quick one-off after logout
nohup /usr/local/bin/import.sh > /var/log/import.log 2>&1 &

# Stop a hung command after 30 seconds
timeout 30 curl -fsS https://api.example.com/report
```

**Why and when:**
- A terminal session ends on disconnect; a process started from that shell may receive SIGHUP and die. tmux keeps it alive.
- tmux is also good for shared debugging: two people can view the same session.
- For jobs that must restart or schedule, a systemd service or timer is better than nohup: it gives logs, restart, and boot start.
- `timeout` prevents a script from waiting forever on a network call.

**Senior point:** Do not run a multi-hour job in a normal SSH session without tmux. Also log start and end times, so you can tell whether a job is still running or was cut off.

![Animated: Extra question 27: How do I run a long job safely with tmux, nohup, or systemd?](images/anim-sec-12-42.svg)

---

## Extra question 28: How do I open or close ports safely with ufw?

**Short answer:** ufw is a front end for firewall rules. Allow SSH before you enable it. Then allow only the ports you need, for example `sudo ufw allow 80,443/tcp`, and check with `sudo ufw status verbose`. Prefer allowing from a known IP when you can.

**Easy example:**
```bash
sudo ufw status verbose
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH                 # do this first, or you may lock yourself out!
sudo ufw allow 80,443/tcp
sudo ufw allow from 203.0.113.10 to any port 5432 proto tcp
sudo ufw enable
sudo ufw status numbered
sudo ufw delete 3                      # delete rule number 3 after checking
```

**Why and when:**
- Only open ports that a service listens on. Check with `ss -tulpn`. A database port should rarely be open to the whole internet.
- Allow SSH before `ufw enable`. Keep your current session open while you test a new rule from a second terminal.
- Use `ufw status numbered` before `delete`, and review rules after every change.
- A cloud server also has a security group or firewall outside the OS. A port can be allowed in ufw and still blocked there, or the reverse.

**Senior point:** Document each open port and why it is open. Review rules every few months; old debug ports are a common security gap.

![Animated: Extra question 28: How do I open or close ports safely with ufw?](images/anim-sec-12-43.svg)

---

## Extra question 29: How do I install, update, and audit packages with apt on Ubuntu?

**Short answer:** `apt update` refreshes the package index. `apt upgrade` installs newer versions. `apt install` adds a package, and `apt remove` or `apt autoremove` removes it. Check what is installed with `apt list --installed` or `dpkg -l`, and read the apt history in `/var/log/apt/history.log`.

**Easy example:**
```bash
sudo apt update
apt list --upgradable
sudo apt upgrade -y
sudo apt install -y nginx ufw
sudo apt remove nginx
sudo apt autoremove --purge

# Check a package, its version, and its config files
dpkg -l | grep nginx
dpkg -L nginx | head
dpkg -s nginx | grep -E 'Status|Version'
sudo tail -n 30 /var/log/apt/history.log
```

**Why and when:**
- Run `apt update` before install; an old index can install an old version or fail to find a package.
- `apt upgrade` keeps existing config files when possible. Read the prompt before you accept a change to a file you edited.
- Use `apt-mark hold <pkg>` to freeze a package during a risky upgrade, and `apt-mark unhold` to release it.
- On servers, enable `unattended-upgrades` for security patches and read its log. Test large upgrades on staging first.

**Senior point:** Know which packages came from a PPA or manual `.deb`. They may not get updates or may break on a distribution upgrade. Keep an install list so a new server can be rebuilt the same way.

![Animated: Extra question 29: How do I install, update, and audit packages with apt on Ubuntu?](images/anim-sec-12-44.svg)

---

## Extra question 30: What is your checklist for a new Ubuntu server?

**Short answer:** Create a deploy user, add SSH keys, disable password and root SSH login, set up ufw, install updates, enable time sync and unattended security updates, set log rotation, and monitor disk, memory, and the app health check.

**Easy example:**
```bash
# 1. Identity and updates
sudo adduser deploy
sudo usermod -aG sudo deploy
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Asia/Dhaka

# 2. SSH hardening (test in a second terminal before closing this one!)
# /etc/ssh/sshd_config:
#   PasswordAuthentication no
#   PermitRootLogin no
#   AllowUsers deploy
sudo sshd -t && sudo systemctl reload ssh

# 3. Firewall and security patches
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
sudo apt install -y unattended-upgrades

# 4. Check what is listening and what is running
sudo ss -tulpn
systemctl list-units --failed
```

**Why and when:**
- A named user plus key-only SSH removes the two easiest attack paths: password guessing and root login.
- Time sync matters for TLS, logs, and tokens. `timedatectl status` should show synchronized.
- Unattended upgrades close known security holes without waiting for a manual window.
- A health check and an alert on disk and memory catch problems before users report them.
- Write the steps in a script or runbook so the next server is the same.

**Senior point:** Do not harden SSH and close your only session in the same minute. Test from a second terminal, keep a console or recovery path, and write down every port you open and why.

![Animated: Extra question 30: What is your checklist for a new Ubuntu server?](images/anim-sec-12-45.svg)

---

## Extra question 31: How do you troubleshoot DNS resolution on an Ubuntu server?

**Short answer:** Use `dig` or `resolvectl query` to see which resolver answered and what record came back. On Ubuntu with systemd-resolved, check `resolvectl status`, `/etc/resolv.conf`, and `/etc/hosts`. Fix wrong DNS servers in netplan or systemd-resolved config, then restart the resolver.

**Easy example:**
```bash
dig example.com +short                   # answer from the default resolver
dig @1.1.1.1 example.com +short          # ask a public resolver directly
resolvectl status | grep -A2 'DNS Servers'
resolvectl query api.internal
cat /etc/hosts                           # local name -> IP overrides
# after fixing nameservers in /etc/netplan/50-cloud-init.yaml:
sudo netplan try
sudo systemctl restart systemd-resolved
```

**Why and when:**
- Compare the default resolver with `@1.1.1.1`. If only one fails, the problem is your resolver or network, not the domain.
- `resolvectl query` separates DNS failure from a missing service. A name that resolves to `127.0.0.1` inside a container is a common surprise.
- `/etc/hosts` wins over DNS. A stale line there can hide the real record for months.
- Check `/etc/resolv.conf` points to the stub `127.0.0.53` or your real nameservers. A file overwritten by cloud-init changes back after reboot.
- Internal names need the right search domain and VPC DNS. Test from the same server or subnet that fails.

**Senior point:** Do not edit `/etc/resolv.conf` directly on Ubuntu with systemd-resolved; the change is lost. Fix netplan or the resolved drop-in, test with `netplan try`, and keep a second terminal open before you restart networking.

![Animated: Extra question 31: How do you troubleshoot DNS resolution on an Ubuntu server?](images/anim-sec-12-56.svg)

---

## Extra question 32: How do you limit requests per client in Nginx with limit_req?

**Short answer:** Declare `limit_req_zone` in the `http` block with a key and a rate, then add `limit_req zone=... burst=... nodelay;` in the location. Requests over the limit get `503` by default; set `limit_req_status 429` and return `Retry-After`.

**Easy example:**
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

**Why and when:**
- `rate=10r/s` allows one request every 100 ms. `burst=20` absorbs a short spike; `nodelay` rejects excess requests at once instead of queueing them.
- The `zone` name and memory size (`10m`) are shared across workers and hold about 160k unique keys.
- Behind a load balancer or CDN, `$binary_remote_addr` is the proxy IP. Use `real_ip_header` and `set_real_ip_from`, or key on an API token header.
- Test in staging first. A low limit blocks real users and returns 429 during normal page loads.
- Add stricter zones for `/login` and `/password-reset`, and keep a global zone as a backstop.

**Senior point:** Nginx rate limiting protects the edge, not the business limit. Tell the client how to retry with `Retry-After`, log limited requests, and keep the same policy in the application for per-account limits.

![Animated: Extra question 32: How do you limit requests per client in Nginx with limit_req?](images/anim-sec-12-47.svg)

---

## Extra question 33: How do you fix HTTP 413 Request Entity Too Large in Nginx?

**Short answer:** Nginx limits request bodies with `client_max_body_size`, default `1m`. Raise it on the upload location, match the limit in the application, and increase proxy timeouts for large files.

**Easy example:**
```nginx
server {
  client_max_body_size 1m;        # safe default for the whole site

  location /upload/ {
    client_max_body_size 25m;
    proxy_request_buffering off;  # stream the body to the app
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

**Why and when:**
- If the browser gets 413 and the app log shows nothing, Nginx rejected the body before the request reached the app.
- With `proxy_request_buffering off`, the upload streams to the app and saves disk and memory on Nginx. The app must also accept the size.
- Check the application limit too (for example Gunicorn or Django `DATA_UPLOAD_MAX_MEMORY_SIZE`). Nginx and the app should agree.
- For very large files, upload directly to S3 or object storage with a presigned URL instead of passing the body through the app.
- Return a clear JSON error from your app error page, not the default Nginx HTML.

**Senior point:** Raise the limit only where you need it, never to `1000m` site-wide. Put the file size limit in the upload policy, validate content type and size in the app, and keep a small global default.

![Animated: Extra question 33: How do you fix HTTP 413 Request Entity Too Large in Nginx?](images/anim-sec-12-48.svg)

---

## Extra question 34: How do you raise open-file limits for a busy web server?

**Short answer:** Every connection and log file uses a file descriptor. `ulimit -n` changes the shell limit, systemd services need `LimitNOFILE=` in the unit file, and the kernel cap is `fs.file-max`. Raise limits per service, then verify.

**Easy example:**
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
sudo sysctl -w fs.file-max=200000                 # temporary
echo 'fs.file-max=200000' | sudo tee /etc/sysctl.d/99-files.conf
sudo systemctl daemon-reload && sudo systemctl restart myapp
```

**Why and when:**
- `Too many open files` in app, Nginx, or systemd logs usually means the process hit its soft limit. It shows up as 500 or 502 errors under load.
- A shell `ulimit -n` does not change a running service. Set `LimitNOFILE` in the unit, then restart it.
- For Nginx, set `worker_rlimit_nofile` in `nginx.conf` and `worker_connections` under the `events` block.
- Check if the count keeps growing. A steady 5,000 is fine; 5,000 rising every hour is a leak.
- Watch memory too. Each descriptor costs kernel memory, so avoid setting a million without reason.

**Senior point:** Raising the limit hides a leak. Measure with `lsof` over time, fix the unclosed file or socket, and set a limit just above the real peak with an alert.

![Animated: Extra question 34: How do you raise open-file limits for a busy web server?](images/anim-sec-12-49.svg)

---

## Extra question 35: How do you add and tune swap on a Linux server?

**Short answer:** Create a swap file with `fallocate`, protect it with `chmod 600`, format it with `mkswap`, enable it with `swapon`, and add an `/etc/fstab` line so it survives reboot. Then tune `vm.swappiness` and check the OOM logs.

**Easy example:**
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

**Why and when:**
- Swap stops a sudden OOM kill on a small server, but it is on disk and slow. It is not extra RAM for a database or a busy cache.
- If `dmesg` or `journalctl -k` shows `Out of memory: Killed process`, the kernel already used swap and picked a victim. Find the leaking process.
- `vm.swappiness=10` keeps the kernel from swapping idle pages aggressively. Keep the default 60 on a desktop.
- On cloud, check the root volume is large enough before you allocate 2 GB. Use a dedicated swap volume when the root disk is small.
- A large swap on a cloud VM adds disk cost. Compare that cost with a larger instance before you rely on it.

**Senior point:** Swap is a safety net, not a capacity plan. Fix the memory leak or resize the instance, monitor swap usage, and set `OOMScoreAdjust` so the kernel kills a worker, not SSH or the database.

![Animated: Extra question 35: How do you add and tune swap on a Linux server?](images/anim-sec-12-50.svg)

---

## Extra question 36: How do you find what causes high I/O wait on a server?

**Short answer:** High `iowait` means the CPU is waiting for disk. Use `vmstat` for the overall picture, `iostat -xz` for per-disk latency and `%util`, `iotop -oP` for the process, and `df -h` / `df -i` for space and inodes.

**Easy example:**
```bash
vmstat 1 5                        # wa column = iowait
iostat -xz 1 5                    # %util near 100 and high await = saturated disk
sudo iotop -oP                    # only processes doing I/O
df -h && df -i                    # space and inode usage
sudo smartctl -a /dev/sda | grep -E 'Reallocated|Power_On|Wear'
sudo dmesg -T | grep -i 'I/O error\|ext4-fs error'
```

**Why and when:**
- `%util` close to 100% and `await` in tens of milliseconds mean the disk queue is full. The app looks slow even when CPU is idle.
- Common causes: a missing index and large scans, backup or `pg_dump` at peak, log rotation, swap thrashing, or a full disk.
- Low free inodes (`df -i` at 100%) also causes problems even when `df -h` shows free space. Millions of session files are a classic cause.
- On cloud, check the volume type and IOPS limit. An `gp2` disk may be throttled by burst credits.
- Read `dmesg` for disk errors. A failing disk can slow the whole server before it dies.

**Senior point:** Do not add CPU when the problem is the disk. Look at the top I/O process first, move batch jobs to a replica or a quieter window, and alert on disk latency and free inodes, not only on CPU.

![Animated: Extra question 36: How do you find what causes high I/O wait on a server?](images/anim-sec-12-51.svg)

---

## Extra question 37: How do you protect SSH with fail2ban?

**Short answer:** fail2ban reads login logs and blocks IPs that fail repeatedly. Install it, enable the `sshd` jail in `/etc/fail2ban/jail.local`, set `maxretry`, `findtime`, and `bantime`, and whitelist your admin IPs with `ignoreip`.

**Easy example:**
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

**Why and when:**
- Automated bots guess passwords on every open SSH port. fail2ban cuts the noise and slows the attack.
- It only helps when password login is possible. Keep key-only SSH with `PasswordAuthentication no` as the main control; fail2ban is the second layer.
- Add your office or VPN IPs to `ignoreip` before you enable the jail, so a typo cannot lock you out.
- On Ubuntu with journald, use `backend = systemd`. Without it the jail may read an old log file and block nothing.
- Check the ban log after a day. Many bans from one subnet may mean you should restrict SSH to a VPN.

**Senior point:** fail2ban is not a substitute for key-only SSH and a firewall. Test it from a second IP, keep a console or recovery path, and alert when the ban count jumps.

![Animated: Extra question 37: How do you protect SSH with fail2ban?](images/anim-sec-12-52.svg)

---

## Extra question 38: How do you check and fix server time and NTP sync?

**Short answer:** Correct time is needed for TLS, log order, token expiry, and cron. On Ubuntu use `timedatectl` and systemd-timesyncd or chrony. Check sync with `timedatectl status` and `chronyc tracking`, and keep servers on UTC.

**Easy example:**
```bash
timedatectl status
sudo timedatectl set-timezone UTC
sudo timedatectl set-ntp true
systemctl status systemd-timesyncd --no-pager
# more control and better accuracy: chrony
sudo apt install -y chrony
chronyc tracking
chronyc sources -v
```

**Why and when:**
- An unsynced clock breaks TLS certificate checks, OAuth token timestamps, and log correlation between servers.
- Keep servers in UTC and convert to local time in the user interface. Cron jobs that must run at local time get a `CRON_TZ` line or a timer with a timezone.
- `timedatectl status` shows `System clock synchronized: yes`. A `no` means NTP is not reachable.
- Check UDP port 123 outbound if the server is behind a strict firewall. Some clouds provide a local time source.
- A VM that wakes from a long pause can drift. chrony corrects a large step quickly but jumps can confuse apps; watch `chronyc tracking` for `System time` offset.

**Senior point:** Time sync is an infrastructure feature, not a detail. Alert on unsynced clocks, keep UTC in logs, and check time inside containers too, since containers share the host clock.

![Animated: Extra question 38: How do you check and fix server time and NTP sync?](images/anim-sec-12-53.svg)

---

## Extra question 39: How do you monitor a Linux server with node_exporter and Prometheus?

**Short answer:** Run `node_exporter` on each server. It serves metrics on port `9100`. Prometheus scrapes those endpoints. Keep port `9100` on a private network, and alert on `up == 0`, disk space, memory, load, and I/O latency.

**Easy example:**
```yaml
# prometheus.yml on the monitoring server
scrape_configs:
  - job_name: servers
    static_configs:
      - targets: ['10.0.0.11:9100', '10.0.0.12:9100']
```
```bash
# on each server
curl -s http://127.0.0.1:9100/metrics | head
sudo ufw allow from 10.0.0.5 to any port 9100 proto tcp
```
```promql
up{job="servers"} == 0
100 - (avg by(instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100) > 90
node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"} < 0.10
node_load1 > count by(instance) (node_cpu_seconds_total{mode="idle"}) * 2
```

**Why and when:**
- `node_exporter` is a small read-only agent. It does not store data. Prometheus stores the series and evaluates alert rules.
- Alert on user-visible symptoms: host down (`up`), disk about to fill, memory low, load high, and time unsynchronized.
- Open `9100` only to the Prometheus server. Do not expose it to the internet; metrics reveal versions and hostnames.
- Add a label per environment and role in Prometheus so alerts route to the right team.
- Check the dashboard after you add a host. A missing target is often a firewall or wrong port.

**Senior point:** Metrics without alerts are a graph nobody watches. Start with a short list of pages that matter (down, disk, memory, load), connect Prometheus to Alertmanager, and review noisy rules every month.

![Animated: Extra question 39: How do you monitor a Linux server with node_exporter and Prometheus?](images/anim-sec-12-54.svg)

---

## Extra question 40: How do you limit CPU and memory for a systemd service?

**Short answer:** In the unit file set `CPUQuota`, `MemoryHigh`, `MemoryMax`, and `TasksMax` to cap CPU, memory, and process count. For a one-off command, use `systemd-run --scope` with the same properties.

**Easy example:**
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

**Why and when:**
- Without limits, one leaking or runaway worker can fill RAM or CPU and take down SSH, Nginx, and the database on the same host.
- `MemoryHigh` throttles the service before it hits the hard `MemoryMax`. The kernel then kills only that service if it keeps growing.
- `CPUQuota=150%` lets the service use one and a half cores. It stops a noisy batch job from starving the web app.
- `TasksMax` stops fork bombs and leaking thread pools.
- Limits are not a fix for a bug. If the service hits `MemoryMax` often, find the leak or raise the limit with data.

**Senior point:** Reserve headroom for SSH and the kernel. Set `OOMScoreAdjust` lower for critical services like the database and higher for batch workers, and alert when a service reaches its memory high watermark.

![Animated: Extra question 40: How do you limit CPU and memory for a systemd service?](images/anim-sec-12-55.svg)

---

## Quick revision: top 10 server questions

1. Full request path and where timeouts belong
2. Reverse proxy responsibilities and Nginx config basics
3. WSGI vs ASGI; Gunicorn sync vs async workers
4. Zero-downtime rolling deploy and draining
5. Health checks: liveness vs readiness
6. systemd supervision, signals, logs
7. Load balancer algorithms and retry rules
8. TLS, HSTS, security headers, CORS
9. Scaling: vertical vs horizontal, stateless design
10. Debugging 502/504 and CPU saturation

![Animated: Quick revision: top 10 server questions](images/anim-sec-12-12.svg)
