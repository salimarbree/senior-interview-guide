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
