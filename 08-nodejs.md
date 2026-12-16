# 8. Node.js for Senior Roles

![Node.js event loop phases](images/nodejs-event-loop.png)

## In simple words

- Node runs your JavaScript on one thread.
- Slow I/O runs in the background with libuv.
- Never do heavy work on that one thread.
- Use streams for big data. Keep memory flat.
- Handle every async error. Add a timeout to every call.

**Watch free videos:**
- [Node.js event loop explained](https://www.youtube.com/results?search_query=nodejs+event+loop+explained)
- [Node.js streams and backpressure](https://www.youtube.com/results?search_query=nodejs+streams+backpressure)
- [Node.js memory leak debugging](https://www.youtube.com/results?search_query=nodejs+memory+leak+debugging)

**Animation** (it loops by itself): the event loop moves through its phases one by one.

![Animated: the Node.js event loop phases](images/anim-event-loop.svg)

![Animated: In simple words](images/anim-sec-08-1.svg)

---

## Q1. Explain the Node.js event loop.

**Short answer:** Node runs JavaScript on one main thread and uses libuv for I/O. The event loop runs callbacks in phases: timers, pending callbacks, poll, check, close. Promises and `process.nextTick` run between them.

**Deep dive:**
- **Phases:**
  1. **timers:** `setTimeout` / `setInterval` due callbacks.
  2. **pending callbacks:** some system callbacks.
  3. **idle/prepare:** internal.
  4. **poll:** wait for I/O, run I/O callbacks. This is where it blocks when there is no work.
  5. **check:** `setImmediate`.
  6. **close callbacks:** `socket.on('close')`.
- **Microtasks:** `process.nextTick` queue runs before promises; promise microtasks run before the loop continues, and after each callback. Starving microtasks starves I/O.
- Timers are not exact; they run when the phase comes and the delay has passed.
- `setImmediate` runs in the check phase; `setTimeout(fn, 0)` runs in the timers phase. Their order depends on context.
- libuv gives a **thread pool** (default 4 threads, `UV_THREADPOOL_SIZE`) for file system, DNS (`dns.lookup`), crypto, and zlib. Slow fs work can exhaust it.

**What a senior answer adds:** Node is not "multi-threaded per request". It is single-threaded JS with async I/O. The risk is anything blocking that one thread.

![Animated: Q1. Explain the Node.js event loop.](images/anim-sec-08-2.svg)

---

## Q2. What blocks the event loop, and how do you handle CPU-heavy work?

**Short answer:** Synchronous code blocks the loop: `fs.readFileSync`, long `JSON.parse`, big crypto, regex, tight loops, synchronous DB drivers. Move CPU work to `worker_threads`, a child process, or a background job queue.

**Deep dive:**
- Symptoms of blocking: high latency for all requests, event loop lag, timeouts, low CPU or one core pinned, health checks failing.
- Measure lag with `perf_hooks.monitorEventLoopDelay()` or `@clinic/doctor`. Track p99 lag as a metric.
- Fixes:
  - Use async APIs (`fs.promises`, async DB drivers).
  - `worker_threads` for CPU work in the same process; share memory with `SharedArrayBuffer`, message passing for data.
  - Split large JSON/stream parsing; cache regex compilation; avoid catastrophic backtracking regex.
  - Native addons or a separate service in Go/Python/Rust.
  - Offload non-urgent work to a queue (BullMQ on Redis, SQS, RabbitMQ).
- `cluster` or multiple pods use more cores, but each process still has one loop. Scaling out does not fix a single-request CPU spike.

**Scenario — "API latency spikes every 10 minutes":**
1. Check event loop lag and GC metrics around the spike.
2. Look for cron jobs / `setInterval` tasks doing heavy work in-process.
3. Look for a cache refresh, analytics aggregation, or huge report generation.
4. Move that task to a worker or queue. Add metrics that identify which task blocked.

![Animated: Q2. What blocks the event loop, and how do you handle CPU-heavy work?](images/anim-sec-08-3.svg)

---

## Q3. Explain the Node.js module system and CommonJS vs ESM.

**Short answer:** CommonJS (`require`, `module.exports`) loads synchronously and gives a mutable exports object. ESM (`import`/`export`) is standard JavaScript, statically analyzable, and supports top-level await. Modern projects should prefer ESM.

**Deep dive:**
- CommonJS caches modules after first load. Circular requires return a partial object.
- ESM has live bindings, is asynchronous in the loader, and resolves files by URL with strict paths/extensions.
- Interop: ESM can import CJS (default import gets `module.exports`). CJS cannot `require()` async ESM in older versions (Node 22+ adds some sync ESM support via `require(esm)`).
- `__dirname` and `require` do not exist in ESM; use `import.meta.url` and `createRequire`.
- `"type": "module"` in `package.json` selects ESM for `.js`; `.mjs` and `.cjs` force the type.
- Dual publishing is painful. Publish ESM where possible, or ship both builds with an `exports` map.

![Animated: Q3. Explain the Node.js module system and CommonJS vs ESM.](images/anim-sec-08-4.svg)

---

## Q4. How do promises, async/await, and error handling work in Node?

**Short answer:** `async` functions always return a promise. `await` pauses that function, not the thread. Unhandled rejections and uncaught exceptions can crash the process.

**Deep dive:**
- Use `try/catch` around `await`. For non-awaited promises, attach `.catch()` or use `Promise.allSettled`.
- `Promise.all` fails fast on the first rejection. `Promise.allSettled` waits for all. `Promise.any` resolves on first success.
- Avoid `await` inside loops for independent calls — it serializes them. Use `Promise.all` with a concurrency limit (p-limit) for large batches.
- Guard against **unhandled rejection**: log it, and set a policy. In Node 15+ the default is to crash. That is often correct; recover by restart (process manager / Kubernetes).
- `uncaughtException` leaves the process in an unknown state. Log, flush, and exit. Do not continue serving.
- `process.on('unhandledRejection')` is for logging and metrics; add a supervisor that restarts the process.
- Always add timeouts to network calls: `AbortSignal.timeout(ms)` with `fetch`.

![Animated: Q4. How do promises, async/await, and error handling work in Node?](images/anim-sec-08-5.svg)

---

## Q5. How do streams and backpressure work?

**Short answer:** Streams process data in chunks instead of loading everything into memory. Backpressure is the mechanism that slows the producer when the consumer is slower.

**Deep dive:**
- Stream types: Readable, Writable, Duplex, Transform. `stream.pipeline()` handles errors and cleanup — prefer it to `.pipe()`.
- `write()` returns `false` when the internal buffer is full. Respect `drain` before writing more (when using manual write loops).
- `highWaterMark` controls buffer size (default 16 KB for binary, 16 objects for object mode).
- `for await (const chunk of readable)` is the cleanest consumer and handles backpressure automatically.
- Use streams for file uploads/downloads, large CSV/JSON exports, log shipping, proxies. Do not buffer multi-GB files into memory.
- Object mode is convenient but costs memory and CPU; cap batch sizes.
- Many HTTP layer issues come from piping without handling errors or aborted clients. Always listen to `aborted`/`error` and destroy resources.

**Scenario — "memory spikes when exporting a large report":**
1. The code builds one big array/string or uses `.then` on buffered data.
2. Replace with a Readable stream from the DB cursor, a Transform that formats rows, and `pipeline` to the response.
3. Set `Content-Type`/`Content-Disposition`, and handle client disconnect to stop the query.
4. Test with a large dataset and watch RSS stay flat.

![Animated: Q5. How do streams and backpressure work?](images/anim-sec-08-6.svg)

---

## Q6. cluster vs worker_threads vs child_process — when to use each?

| Tool | What it gives | Use for |
|------|----------------|---------|
| `cluster` | Multiple processes sharing a server port | Scaling HTTP on multiple CPU cores |
| `worker_threads` | Threads inside one process with message passing | CPU-heavy JS in the same service |
| `child_process` | Separate OS process (`fork`, `spawn`) | Running external binaries or isolated jobs |

**Deep dive:**
- `cluster` distributes connections round-robin (unless `SCHED_NONE`). Each worker has its own memory, event loop, and no shared state. Sessions must live in Redis or sticky sessions.
- In containers, running multiple replicas is usually better than `cluster`; the orchestrator scales and restarts them.
- `worker_threads` start cost is small but not free; reuse a pool (piscina) instead of one worker per request.
- Workers cannot share regular JS objects; use `postMessage`, transferable `ArrayBuffer`, or `SharedArrayBuffer`.
- `child_process.fork` is another Node process with an IPC channel; heavier than a worker thread.

![Animated: Q6. cluster vs worker_threads vs child_process — when to use each?](images/anim-sec-08-7.svg)

---

## Q7. How do you write middleware and error handling in Express/Fastify/Nest?

**Short answer:** Middleware is a chain of functions `(req, res, next)`. Call `next(err)` to reach the error handler. Register the error handler last. Validate input at the boundary.

**Deep dive:**
- Order matters: logging/metrics → security headers → body parser (with size limit) → auth → validation → route → 404 → error handler.
- Express 4 does not catch rejected promises in async handlers for you. Wrap with `asyncHandler` or use Express 5, which forwards rejected promises to error middleware.
- Error handler signature has 4 args: `(err, req, res, next)`. Map known errors to status codes; never leak stack traces or SQL errors to clients.
- Central error model: typed application errors (NotFound, Validation, Conflict), a `code` field, consistent JSON shape.
- Use a schema validator (Zod, Joi, class-validator) to validate params, body, and env vars at startup.
- Security baseline: `helmet`, CORS allowlist, rate limiting, body size limits, `express.json({ limit: '1mb' })`, avoid `eval`, parameterized queries, and `npm audit`/lockfile review.
- Suppress `X-Powered-By`, use HTTPS, and set secure cookie flags.

![Animated: Q7. How do you write middleware and error handling in Express/Fastify/Nest?](images/anim-sec-08-8.svg)

---

## Q8. How do you handle auth, sessions, and security in Node APIs?

**Short answer:** Use proven libraries and standards. Hash passwords with bcrypt/argon2. Prefer short-lived access tokens + refresh tokens, or server sessions in Redis. Enforce authorization on the server for every request.

**Deep dive:**
- **Passwords:** `argon2` or `bcrypt` with a proper cost. Never invent crypto.
- **JWT:** stateless, but hard to revoke. Keep access tokens short (minutes). Store refresh tokens securely (httpOnly, Secure, SameSite cookie) with rotation and reuse detection. Verify `alg`, `iss`, `aud`, `exp`. Never trust `role` from the client.
- **Sessions:** server-side session in Redis, cookie with `httpOnly`, `Secure`, `SameSite=Lax/Strict`. Easy to revoke.
- **Authorization:** check ownership and role per resource. Avoid IDOR (using the user-supplied ID without checking access).
- **Injection:** ORM/query parameters, never string-concatenate SQL. Escape output.
- **Dependencies:** lockfile, `npm audit`, minimal packages, check supply-chain scripts. Avoid installing unknown packages.
- **Prototype pollution:** reject `__proto__`, `constructor`, `prototype` keys in user input or use `Object.create(null)`/Map.
- Rate limit login and expensive endpoints. Log auth failures with request ID.

![Animated: Q8. How do you handle auth, sessions, and security in Node APIs?](images/anim-sec-08-9.svg)

---

## Q9. How do you diagnose memory leaks and high CPU in Node?

**Short answer:** Capture heap snapshots and compare, or profile CPU with `--cpu-prof` / `clinic`. Watch event loop lag and GC. Common leaks are global caches, growing arrays/maps, listeners never removed, and closures holding request data.

**Deep dive:**
- Heap snapshots: `node --inspect`, Chrome DevTools, take two snapshots 5 minutes apart under load, compare retained size.
- `process.memoryUsage()` RSS vs heapUsed: RSS growth with flat heap can be Buffers or native memory.
- CPU: `--cpu-prof` flame graph, `perf`, or `clinic flame`. Look for synchronous hot functions.
- Event loop lag: `perf_hooks.monitorEventLoopDelay` histogram.
- Leak causes:
  - Unbounded Map/array cache → use LRU + TTL.
  - Event listeners added per request → remove on close.
  - Closures or timers holding large payloads.
  - Unbounded concurrent promises / queue.
  - Native addon leaks.
- Fix, then verify with a soak test: run load for hours and check that heap returns to baseline after GC.

![Animated: Q9. How do you diagnose memory leaks and high CPU in Node?](images/anim-sec-08-10.svg)

---

## Q10. Scenario: a Node API returns 502/504 in production. Walk through the response.

**Answer structure:**
1. 502 means the proxy could not get a valid response from Node. 504 means Node took too long.
2. Check process health: is the app running, restarting, or OOM-killed? Check `dmesg`, container events, exit code 137.
3. Check logs for uncaught exceptions / unhandled rejections.
4. Check event loop lag and CPU around the incident. A blocked loop looks like a timeout to the proxy.
5. Check downstream calls: DB pool exhausted, external API hanging without a timeout.
6. Immediate mitigation: restart, scale out, roll back the last deploy, raise proxy timeout only if the app is just slow.
7. Root cause and prevention: add timeouts everywhere, pool sizing, event loop lag metric, memory limit + alert, graceful shutdown on SIGTERM (`server.close()` then exit).

![Animated: Q10. Scenario: a Node API returns 502/504 in production. Walk through the response.](images/anim-sec-08-11.svg)

---

## Q11. How do you keep secrets and configuration safe in a Node.js app?

**Short answer:** Load config from environment variables at startup, validate it once, and read secrets from a secret manager in production. Never commit `.env` files, never hard-code keys, and never log them.

**Deep dive:**
- Validate config at boot with a schema (for example `zod` or `envalid`). Fail fast when a required var is missing.
- Keep `.env` in `.gitignore`. Commit `.env.example` with names only, no real values.
- In production, use the platform's secret store (AWS Secrets Manager, Vault) and inject at runtime.
- Separate config per environment (dev, staging, prod). Do not share prod keys with dev.
- Rotate secrets on a schedule and after leaks. Support two active keys during rotation.
- Redact secrets in logs and error reports (`authorization`, cookies, tokens).
- Remember: config in client bundles is public. Anything in `NEXT_PUBLIC_*` ships to the browser.

![Animated: Q11. How do you keep secrets and configuration safe in a Node.js app?](images/anim-sec-08-13.svg)

---

## Quick revision: top 10 Node.js questions

1. Event loop phases and microtasks
2. Blocking the event loop and fixes
3. `worker_threads` vs `cluster` vs `child_process`
4. Streams, `pipeline`, backpressure
5. CommonJS vs ESM
6. Promise error handling and unhandled rejections
7. Middleware order and Express error handling
8. JWT vs sessions, token revocation
9. Memory leak diagnosis with heap snapshots
10. Event loop lag and 502/504 debugging

![Animated: Quick revision: top 10 Node.js questions](images/anim-sec-08-12.svg)
