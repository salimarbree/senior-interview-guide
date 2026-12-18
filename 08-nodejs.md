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

## Easy example: Read a 2 GB file safely in Node.js

**Short answer:** Do not read the whole file into memory. Read it in small chunks and write each chunk out.

**Step-by-step flow:**
1. Open the file with `fs.createReadStream`.
2. The stream gives you small chunks, for example 64 KB each.
3. Pass each chunk to a write stream with `pipeline`.
4. When the writer is slow, backpressure pauses the reader.
5. Memory stays low and the file is copied safely.

```js
const fs = require("node:fs");
const { pipeline } = require("node:stream/promises");

await pipeline(
  fs.createReadStream("big.log"),
  fs.createWriteStream("big.copy.log")
);
```

![Animated flow: reading a 2 GB file in small chunks](images/anim-easy-08.svg)

**Why it works:**
- `fs.readFile` loads the whole 2 GB into memory and can crash the process.
- A stream uses about one chunk of memory, no matter how big the file is.
- `pipeline` handles backpressure, errors, and closing both streams.
- In an interview: "Use streams and pipeline for large or unknown-size data. Backpressure protects memory."

![Animated: Easy example: Read a 2 GB file safely in Node.js](images/anim-sec-08-16.svg)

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

## Q12. How does npm versioning work, and what is the difference between dependencies and devDependencies?

**Short answer:** Packages use semantic versioning: `MAJOR.MINOR.PATCH`. `dependencies` are needed at runtime. `devDependencies` are needed only for build and tests. Commit `package-lock.json` so every install is the same.

**Easy example:**
```json
{
  "dependencies": { "express": "^4.19.2" },
  "devDependencies": { "jest": "^29.7.0" }
}
```
- `npm ci` installs the exact versions from the lock file. Use it in CI.
- `npm ci --omit=dev` installs only runtime dependencies for the production image.

**Deep dive:**
- `^4.19.2` allows any `4.x.x`. `~4.19.2` allows any `4.19.x`. An exact version allows only that version.
- A `MAJOR` change can break your code. Read the changelog before you upgrade.
- `npm audit`, Dependabot, or Renovate help you find and fix known vulnerabilities.
- Use `overrides` in `package.json` to force a safe version of a transitive dependency.
- Lock files are not optional in apps. They keep builds repeatable across machines and CI.

![Animated: Q12. How does npm versioning work, and what is the difference between dependencies and dev](images/anim-sec-08-14.svg)

---

## Q13. What is CORS, and how do you handle it in an Express API?

**Short answer:** CORS is a browser rule. It blocks a page from one origin from reading responses from another origin unless the server allows it. The server answers preflight `OPTIONS` requests and sends `Access-Control-Allow-Origin` and related headers.

**Easy example:**
```js
const cors = require("cors");
app.use(cors({
  origin: "https://app.example.com",
  credentials: true,
}));
```

**Deep dive:**
- Origin = scheme + host + port. `http://localhost:3000` and `http://localhost:4000` are different origins.
- Simple GET requests may skip the preflight. JSON bodies, custom headers, PUT, and DELETE trigger it.
- With cookies (`credentials: true`), the server must send one exact origin, not `*`.
- CORS protects browsers only. Scripts and servers can still call your API, so you still need auth.
- Errors often show as "blocked by CORS policy" in the browser console, with no visible status code.
- Keep the allowed origin list explicit. Do not reflect every origin in production.

![Animated: Q13. What is CORS, and how do you handle it in an Express API?](images/anim-sec-08-15.svg)

---

## Q14. What is a Buffer in Node.js?

**Short answer:** A `Buffer` is a fixed-size block of raw bytes. Node uses buffers for streams, files, sockets, and binary data like images or network protocols. It is not a JavaScript array and cannot be resized.

**Easy example:**
```js
const buf = Buffer.from("hello", "utf8");
buf.toString("utf8");   // "hello"
buf.length;              // 5

const out = Buffer.alloc(4);
buf.copy(out, 0, 0, 4);
```

**Deep dive:**
- `Buffer.from` creates a buffer from a string, array, or another buffer. `Buffer.alloc` creates a zero-filled buffer.
- `Buffer.allocUnsafe` is faster but can contain old memory. Never send it before you fill it.
- Always pass the encoding when you convert between a string and a buffer.
- Buffer memory sits outside the V8 heap. Heap snapshots may not show it. Check `process.memoryUsage()`.
- Use `Buffer.concat` to join chunks from a stream.
- For binary protocols, `DataView` or typed arrays can be clearer than manual byte math.

![Animated: Q14. What is a Buffer in Node.js?](images/anim-sec-08-19.svg)

---

## Q15. How do you create a simple HTTP server with Node's built-in http module?

**Short answer:** Call `http.createServer` with a handler. Check the method and URL, write a status and headers, and call `res.end()` with the body. You need no framework for a small server or for learning.

**Easy example:**
```js
const http = require("node:http");

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404).end();
});

server.listen(3000);
```

**Deep dive:**
- `req` is a readable stream for the body. `res` is a writable stream for the reply.
- Routing, parsing, and validation are manual here. Frameworks like Express add those tools.
- Read a request body in chunks with a size limit. Never trust `Content-Length` blindly.
- Set the status code and `Content-Type` on every response.
- Production needs request timeouts, graceful shutdown, and error handling.
- For tests, start on port 0 and close the server after the test.

![Animated: Q15. How do you create a simple HTTP server with Node's built-in http module?](images/anim-sec-08-17.svg)

---

## Q16. What is the difference between process.nextTick, setImmediate, and setTimeout?

**Short answer:** `process.nextTick` runs after the current operation, before promise callbacks. `setImmediate` runs in the check phase after I/O polling. `setTimeout(fn, 0)` runs in the timers phase, with a minimum delay.

**Easy example:**
```js
setTimeout(() => console.log("timeout"), 0);
setImmediate(() => console.log("immediate"));
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
// sync, nextTick, promise, then timeout/immediate (order of last two varies)
```

**Deep dive:**
- The nextTick queue runs before the promise microtask queue, and both run before timers.
- A recursive `nextTick` can starve the event loop and block I/O. Use `setImmediate` to yield to I/O.
- `setTimeout(fn, 0)` is clamped to about 1 ms, and its order with `setImmediate` can depend on context.
- `queueMicrotask` adds a callback to the microtask queue without Node-specific behavior.
- Do not depend on subtle timer order for correctness. Use explicit sequencing or promises.

![Animated: Q16. What is the difference between process.nextTick, setImmediate, and setTimeout?](images/anim-sec-08-18.svg)

---

## Q17. How do you do logging properly in Node.js?

**Short answer:** Use a structured logger like pino or winston instead of many `console.log` calls. Write one line per event with level, time, request ID, route, status, and duration. Never log passwords, tokens, or full request bodies.

**Easy example:**
```js
const pino = require("pino");
const log = pino({ level: process.env.LOG_LEVEL || "info" });

log.info({ reqId, route: "/orders", status: 200, ms: 12 }, "request done");
log.error({ err }, "order failed");
```

**Deep dive:**
- Log at boundaries: incoming requests, outgoing calls, errors, and shutdown.
- Use a child logger per request so every line carries the request ID.
- Redact headers like `authorization` and `cookie`.
- Log errors with the stack, but not secrets or user data.
- Use JSON in production and readable output in local development.
- Log to stdout in containers. Do not block the event loop with slow sync file writes.
- Set a log level per environment and keep logs searchable.

![Animated: Q17. How do you do logging properly in Node.js?](images/anim-sec-08-25.svg)

---

## Q18. How do you set timeouts for fetch and other HTTP calls?

**Short answer:** `fetch` has no default timeout. Use `AbortController` or `AbortSignal.timeout(ms)` to cancel a slow request. Pass the signal to fetch and to other async work that supports cancellation.

**Easy example:**
```js
const res = await fetch(url, { signal: AbortSignal.timeout(3000) });

// cancel when a user leaves the page too
const controller = new AbortController();
req.on("close", () => controller.abort());
const res2 = await fetch(url, { signal: controller.signal });
```

**Deep dive:**
- Every call to another service needs a timeout. A hanging call holds memory and sockets.
- Catch abort errors separately from network errors. They mean different things.
- On timeout, retry only safe or idempotent requests, with backoff and jitter.
- Pass the request's signal to downstream calls so cancellation flows through.
- Abort database queries too when the driver supports signals.
- For long requests, set a timeout budget for the whole request, not per call.

![Animated: Q18. How do you set timeouts for fetch and other HTTP calls?](images/anim-sec-08-20.svg)

---

## Q19. How do you handle graceful shutdown in a Node.js server?

**Short answer:** On SIGTERM or SIGINT, stop accepting new connections, finish in-flight requests, close database and cache connections, then exit. Set a force-exit deadline. Orchestrators send SIGTERM before SIGKILL.

**Easy example:**
```js
process.on("SIGTERM", () => {
  server.close(async () => {
    await db.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
});
```

**Deep dive:**
- `server.close()` stops new connections. Keep-alive connections can delay it, so close idle sockets.
- Make readiness fail first so the load balancer stops sending new traffic.
- The force-exit timer must be shorter than the orchestrator kill timeout.
- Close resources once. Guard against running cleanup twice.
- Log the shutdown and any failure during cleanup.
- Never ignore SIGTERM. That turns every deploy into a hard kill.
- Test the shutdown path with a real request in flight.

![Animated: Q19. How do you handle graceful shutdown in a Node.js server?](images/anim-sec-08-21.svg)

---

## Q20. How do you validate input in a Node.js API?

**Short answer:** Validate and parse every external input at the boundary: body, query, params, and headers. Use a schema library like zod or joi. Reject bad types early, and keep validation separate from business logic.

**Easy example:**
```js
const { z } = require("zod");
const CreateOrder = z.object({
  userId: z.number().int().positive(),
  items: z.array(z.string()).min(1),
});

const parsed = CreateOrder.safeParse(req.body);
if (!parsed.success) {
  return res.status(422).json({ errors: parsed.error.flatten() });
}
const order = await createOrder(parsed.data);
```

**Deep dive:**
- TypeScript types vanish at runtime. Validate real input from HTTP, files, and queues.
- Return `400` or `422` with clear field errors.
- Pick a safe allowlist of fields. Never pass `req.body` straight into an update.
- Check string length, number range, enum values, and array size.
- Validate query params for pagination limits too.
- Validate at the edge and keep domain checks in the service layer.

![Animated: Q20. How do you validate input in a Node.js API?](images/anim-sec-08-22.svg)

---

## Q21. How do you test a Node.js API?

**Short answer:** Test through the HTTP layer with a test runner (Jest, Vitest, or `node:test`) and supertest. Import the Express app without listening on a port. Use a test database and mock only external services.

**Easy example:**
```js
const request = require("supertest");
const app = require("../app");

test("GET /health returns 200", async () => {
  const res = await request(app).get("/health");
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ ok: true });
});
```

**Deep dive:**
- Keep `app.js` separate from `server.js`. Tests import the app; production starts the server.
- Test success, validation errors, auth failures, not-found, and one real dependency failure.
- Use a test database or transaction rollback per test.
- Close database pools and servers in `afterAll` so the runner exits cleanly.
- Do not call real third-party APIs in tests. Use fakes or interceptors.
- One behavior per test. A failing test should tell you what broke.

![Animated: Q21. How do you test a Node.js API?](images/anim-sec-08-23.svg)

---

## Q22. What is EventEmitter, and how does it work?

**Short answer:** `EventEmitter` is Node's built-in event helper for one process. Call `emit(name, data)` and registered listeners run in order. It is useful for decoupling parts of an app, but breaks easy if you leak listeners.

**Easy example:**
```js
const { EventEmitter } = require("node:events");
const bus = new EventEmitter();

bus.on("order.paid", (order) => console.log("send email", order.id));
bus.once("order.paid", (order) => console.log("first payment only", order.id));

bus.emit("order.paid", { id: 7 });
```

**Deep dive:**
- Listeners run synchronously on `emit`. Slow work blocks the event loop; push it to a queue.
- `once()` removes itself after the first call. `off()` removes a listener.
- Removing listeners on close and disconnect avoids memory leaks and the max-listeners warning.
- An `error` event with no listener throws and can crash the process.
- EventEmitter is in-process only. Other services need Kafka, Redis, or another broker.
- For real events, combine a transaction with an outbox. Do not emit before the database commit.

![Animated: Q22. What is EventEmitter, and how does it work?](images/anim-sec-08-24.svg)

---

## Q23. What are peerDependencies, and when do you use them?

**Short answer:** `dependencies` are installed for users of a package. `devDependencies` are only for development and tests. `peerDependencies` tell the host project to provide the package, for example React for a component library. npm v7+ installs peers automatically.

**Easy example:**
```json
{
  "name": "my-react-button",
  "peerDependencies": { "react": ">=18" },
  "devDependencies": { "react": "^18.3.0" }
}
```

**Deep dive:**
- Plugins declare the core library as a peer so the app has one shared copy.
- Two different copies of React or a core library cause strange bugs.
- Put the peer package in `devDependencies` too, for local dev and tests.
- Use `peerDependenciesMeta` to mark a peer as optional.
- Run `npm ls` to see missing or invalid peers.
- Apps usually use `dependencies`. Libraries and plugins use peers for the host framework.
- Conflicting peers show warnings or errors. Fix versions instead of ignoring them.

![Animated: Q23. What are peerDependencies, and when do you use them?](images/anim-sec-08-31.svg)

---

## Q24. How do you handle file uploads in a Node.js API?

**Short answer:** Accept `multipart/form-data` with a library like multer. Limit the file size, count, and allowed types. Do not trust the file name or extension. Store files in object storage or a folder outside the code path.

**Easy example:**
```js
const multer = require("multer");
const upload = multer({ dest: "tmp/", limits: { fileSize: 5 * 1024 * 1024 } });

app.post("/upload", upload.single("file"), (req, res) => {
  res.json({ file: req.file.filename, size: req.file.size });
});
```

**Deep dive:**
- Check the real content type from the file bytes, not only the name.
- Generate a random file name. Never use the user's path directly.
- Set a body and file limit in Express, Nginx, or the API gateway too.
- For production, upload directly to S3 with a presigned URL.
- Scan uploads for malware before other users download them.
- Never serve user-uploaded HTML from your main domain.
- Clean up temp files and failed uploads.

![Animated: Q24. How do you handle file uploads in a Node.js API?](images/anim-sec-08-26.svg)

---

## Q25. What is the difference between the sync, callback, and promises fs APIs?

**Short answer:** Sync `fs` methods block the event loop. Callback methods are async but older style. `fs.promises` gives async/await and is the usual choice inside servers. Use sync only at startup or in small scripts.

**Easy example:**
```js
const fs = require("node:fs/promises");

const text = await fs.readFile("config.json", "utf8");
await fs.writeFile("out.txt", "hello\n");
await fs.mkdir("data", { recursive: true });
```

**Deep dive:**
- `fs.readFileSync` stops every request on that server while the disk works.
- Use `fs.promises` in request handlers and `await` the result.
- Use streams for large files. Do not read a 1 GB file into memory.
- Run independent reads in parallel with `Promise.all`.
- Handle `ENOENT` and permission errors with clear responses.
- For atomic writes, write a temp file in the same folder and rename it.
- Do not mix callback and promise APIs on the same call. Pick one style.

![Animated: Q25. What is the difference between the sync, callback, and promises fs APIs?](images/anim-sec-08-27.svg)

---

## Q26. How do you add rate limiting in Express?

**Short answer:** Limit requests per key (IP, user, or API key) in a time window. Use middleware and a shared store like Redis when you have more than one server. Return `429` with `Retry-After` and rate-limit headers.

**Easy example:**
```js
const rateLimit = require("express-rate-limit");

app.use("/api", rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
}));
```

**Deep dive:**
- The default memory store is per process. Several Node instances each allow the full limit.
- Use a Redis store for multi-instance apps.
- Behind a proxy, set `app.set("trust proxy", 1)` so the client IP is correct. Do not trust every forwarded header blindly.
- Put stricter limits on login, signup, OTP, and password reset.
- For logged-in APIs, limit by user or API key, not only IP.
- Decide what happens when Redis is down: fail open or fail closed.
- Add a coarser limit at the gateway or web server for cheap protection.

![Animated: Q26. How do you add rate limiting in Express?](images/anim-sec-08-28.svg)

---

## Q27. How do you use WebSockets in Node.js?

**Short answer:** WebSockets keep one long-lived two-way connection for real-time data. Use the `ws` library for a simple server, or Socket.IO for reconnects, rooms, and fallbacks. Authenticate during the handshake, validate every message, and plan for scaling.

**Easy example:**
```js
const { WebSocketServer } = require("ws");

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (ws, req) => {
  ws.on("message", (msg) => ws.send("echo: " + msg));
});
```

**Deep dive:**
- WebSocket connections are stateful. Multiple servers need sticky sessions or a shared pub/sub layer.
- Socket.IO scales across nodes with the Redis adapter.
- Send ping/pong heartbeats to remove dead connections.
- Check auth on connect. Do not accept a user id from the first message.
- Validate message size and shape. Rate-limit chatty clients.
- Listen for close and error events and clean up subscriptions.
- For one-way updates, Server-Sent Events or polling can be simpler.

![Animated: Q27. How do you use WebSockets in Node.js?](images/anim-sec-08-29.svg)

---

## Q28. How do you run scheduled jobs in Node.js?

**Short answer:** `node-cron` or `setInterval` works for a single process, but it dies with the process and repeats on every replica. For reliable jobs use a queue such as BullMQ with repeatable jobs, or a platform scheduler such as a Kubernetes CronJob. Make every job idempotent and alert on failure.

**Easy example:**
```js
const cron = require("node-cron");

cron.schedule("0 2 * * *", async () => {
  await sendDailyReport();
}, { timezone: "UTC" });
```

**Deep dive:**
- `setInterval` can overlap if a job runs longer than the interval. Guard against it.
- With three API replicas, an in-process cron runs three times. Use a lock or one scheduler.
- A queue gives retries, backoff, and visibility for failed jobs.
- Jobs must be safe to run twice. Use an idempotency key or a status check.
- Set the timezone on purpose. Local time + DST causes missed or double runs.
- Run long jobs in a worker process, not the web server.
- Monitor last success time and alert when a job is late or failed.

![Animated: Q28. How do you run scheduled jobs in Node.js?](images/anim-sec-08-30.svg)

---

## Q29. What is the difference between == and ===?

**Short answer:** `==` converts types before it compares. `"5" == 5` is true. `===` compares value and type with no conversion. `"5" === 5` is false. Use `===` and `!==` by default.

**Easy example:**
```js
"5" == 5            // true   (string converted to number)
"5" === 5           // false  (different types)
0 == false          // true
0 === false         // false
null == undefined   // true
null === undefined  // false
NaN === NaN         // false  (use Number.isNaN)
```

**Deep dive:**
- `==` has many conversion rules. They are hard to remember and cause bugs.
- `===` is predictable, so the code is easier to review.
- `Object.is` differs from `===` for `NaN` and `-0`. It is rarely needed.
- Linters with the `eqeqeq` rule enforce `===`.
- `x == null` is a known shortcut that matches both `null` and `undefined`. Use it only on purpose.
- Objects and arrays compare by reference with both operators. Two equal-looking arrays are not equal.

![Animated: Q29. What is the difference between == and ===?](images/anim-sec-08-37.svg)

---

## Q30. What is the difference between null and undefined?

**Short answer:** `undefined` means "no value assigned": a missing property, an unset variable, or a function with no return. `null` is an explicit empty value that the developer sets. Both are falsy.

**Easy example:**
```js
let a;              // undefined
const b = null;     // null, set on purpose
const obj = {};
obj.missing         // undefined

typeof undefined    // "undefined"
typeof null         // "object"  (old bug kept for compatibility)

b ?? "default"      // "default" (null or undefined only)
b || "default"      // "default" (any falsy value, also 0 and "")
```

**Deep dive:**
- JSON has `null` but not `undefined`. `JSON.stringify({ a: undefined })` drops the key.
- A function parameter with no argument is `undefined`. Default parameters replace `undefined` but not `null`.
- `??` (nullish coalescing) falls back only for `null` and `undefined`. `||` falls back for every falsy value.
- A function with no `return` gives `undefined`.
- In an API, pick one rule: use `null` for "known empty", and omit the field for "not set".
- Do not pass `undefined` as a required value by mistake. Validate input at the boundary.

![Animated: Q30. What is the difference between null and undefined?](images/anim-sec-08-32.svg)

---

## Q31. What is the difference between var, let, and const?

**Short answer:** `var` is scoped to the function and hoisted. Avoid it in new code. `let` is scoped to the block and can change. `const` is scoped to the block and cannot be reassigned. A `const` object can still be changed inside.

**Easy example:**
```js
function demo() {
  if (true) {
    var a = 1;    // visible in the whole function
    let b = 2;    // only inside this block
    const c = 3;  // only inside this block, no reassignment
  }
  console.log(a); // 1
}

const user = { name: "A" };
user.name = "B";   // allowed
// user = {};      // TypeError
```

**Deep dive:**
- `var` declarations are hoisted and start as `undefined` at the top of the function.
- `let` and `const` sit in a "temporal dead zone" before their line runs. Reading them earlier throws.
- Use `const` by default, `let` when the value changes, and `var` only in old code.
- Block scope fits loops and conditionals. It prevents variables from leaking out.
- `const` locks only the name. Use `Object.freeze()` for a shallow read-only object.
- In CommonJS, top-level `var` is module-scoped. In ESM, top-level `let` and `const` are module-scoped.

![Animated: Q31. What is the difference between var, let, and const?](images/anim-sec-08-33.svg)

---

## Q32. What is the difference between call, apply, and bind?

**Short answer:** All three set the `this` value of a function. `call` runs the function now with arguments listed. `apply` runs it now with an array of arguments. `bind` returns a new function with `this` fixed, so you can call it later.

**Easy example:**
```js
function greet(greeting, name) {
  return `${greeting}, ${name} from ${this.city}`;
}
const user = { city: "Dhaka" };

greet.call(user, "Hi", "Ravi");      // "Hi, Ravi from Dhaka"
greet.apply(user, ["Hi", "Ravi"]);   // same
const bound = greet.bind(user, "Hi");
bound("Ravi");                         // call later
```

**Deep dive:**
- Arrow functions ignore `this`. `call`, `apply`, and `bind` cannot set it on them.
- `bind` makes a new function. Do not call it inside a hot loop.
- A bound `this` cannot be changed later. You can also preset some arguments.
- `apply` is old style for spread arguments. Modern code uses `Math.max(...arr)`.
- `bind` keeps `this` when you pass a method as a callback. This is useful for event handlers.
- For class methods used as callbacks, bind in the constructor or use an arrow-function field.
- Do not use `call`/`apply` to borrow methods in new code when a plain function is clearer.

![Animated: Q32. What is the difference between call, apply, and bind?](images/anim-sec-08-34.svg)

---

## Q33. What is the difference between map() and forEach()?

**Short answer:** `map()` returns a new array with the same length, built from the callback results. `forEach()` returns `undefined` and is only for side effects like logging. Use `map()` when you need the changed values.

**Easy example:**
```js
const nums = [1, 2, 3];
const doubled = nums.map(n => n * 2);   // [2, 4, 6]
const out = nums.forEach(n => console.log(n)); // logs; out is undefined
```

**Deep dive:**
- `map()` can be chained with `filter()` and `reduce()`. `forEach` cannot.
- Neither one stops early. Use `some`, `every`, or `find` for early exit.
- `forEach` ignores the promise from an `async` callback. You cannot `await` it. Use `for...of` with `await`, or `Promise.all` with `map`.
- Do not change the source array inside `map()`.
- Callbacks get `(value, index, array)`.
- Use `forEach` only when the name shows a side effect, like `saveAll`.

![Animated: Q33. What is the difference between map() and forEach()?](images/anim-sec-08-35.svg)

---

## Q34. What is the difference between for...in and for...of?

**Short answer:** `for...in` loops over property names (keys), including inherited ones. `for...of` loops over values from iterables: arrays, strings, Map, Set, and generators. Use `for...of` for arrays. Use `Object.keys` or `Object.entries` for plain objects.

**Easy example:**
```js
const arr = ["a", "b"];
for (const i in arr) console.log(i);   // "0", "1" (index strings)
for (const v of arr) console.log(v);   // "a", "b"

const obj = { name: "Ravi", age: 30 };
for (const [key, value] of Object.entries(obj)) {
  console.log(key, value);
}
```

**Deep dive:**
- Do not use `for...in` on arrays. It gives string keys and can include inherited properties.
- `for...of` follows the iterator protocol. It works on strings (by code point), Map, Set, and Node streams.
- Plain objects are not iterable. Convert them with `Object.keys`, `Object.values`, or `Object.entries`.
- `for...of` works with `break`, `continue`, and `await`.
- Use `Object.hasOwn(obj, key)` to check for an own property.
- Do not depend on the order of `for...in` for logic.

![Animated: Q34. What is the difference between for...in and for...of?](images/anim-sec-08-36.svg)

---

## Q35. How does V8 garbage collection work in Node.js?

**Short answer:** V8 allocates objects in a heap and frees those that are no longer reachable. It uses a young generation for new short-lived objects (scavenger GC) and an old generation for long-lived objects (mark-sweep-compact). GC runs on background threads but can still pause the main thread briefly.

**Easy example:**
```bash
node --max-old-space-size=1024 app.js   # cap old space at 1024 MB
```
```js
// check memory from code
console.log(process.memoryUsage());
// { rss, heapTotal, heapUsed, external, arrayBuffers }
```

**Deep dive:**
- Roots are global variables, the stack, and active closures. An object is alive if some root can reach it.
- New objects start in "new space". Two half-spaces are copied back and forth. Surviving objects move to old space.
- Old space runs mark-sweep-compact when it fills. This is the slow GC you see as a pause.
- `heapUsed` is the V8 heap your objects use. `rss` includes Buffer and native memory. A Buffer leak shows in `rss`, not `heapUsed`.
- A memory leak is usually a reference that never goes away: a global cache, an array that keeps growing, a forgotten listener, or a timer that holds a closure.
- Default old-space is often around 2 GB on 64-bit systems. Raising it helps a real data need, not a leak.
- Use `--inspect` and Chrome DevTools heap snapshots, or tools like `clinic` and `heapdump`, to find what holds objects.

![Animated: Q35. How does V8 garbage collection work in Node.js?](images/anim-sec-08-54.svg)

---

## Q36. How do you handle dates and time zones in Node.js?

**Short answer:** Store and send timestamps in UTC, usually as ISO 8601 strings. Use `Date` for instants and a library like `luxon` or `dayjs` for time zones and formatting. Keep the user's time zone as a setting, not the server's. Never depend on the server's local time zone.

**Easy example:**
```js
const now = new Date();
console.log(now.toISOString());   // "2026-12-17T10:30:00.000Z" (UTC)

// format in a specific time zone
console.log(new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  dateStyle: "medium",
  timeStyle: "short",
}).format(now));
```

**Deep dive:**
- `new Date()` is an instant in time. `new Date("2026-12-17")` (date only) is UTC midnight, while `new Date(2026, 11, 17)` uses local time. That causes off-by-one-day bugs.
- `toISOString()` is always UTC. `toString()` uses the server's local zone. Do not parse `toString()`.
- `Intl.DateTimeFormat` formats for a time zone without a library. It cannot do date math like "add two months in this zone".
- A timestamp with no offset is ambiguous. Require an offset or `Z` in API input.
- Store timestamps in PostgreSQL `timestamptz` or UTC, and keep the user's zone in a separate column.
- DST can skip or repeat an hour. Schedule jobs in UTC or with the timezone library that created the rule.
- Set `TZ=UTC` on servers so logs and accidental local-time code agree.

![Animated: Q36. How do you handle dates and time zones in Node.js?](images/anim-sec-08-38.svg)

---

## Q37. How do you use the crypto module for passwords, tokens, and encryption?

**Short answer:** Hash passwords with a slow, salted algorithm such as `scrypt` or `argon2`. Generate tokens with `crypto.randomBytes()`. Compare secrets with `crypto.timingSafeEqual()`. Encrypt data with an authenticated mode such as AES-256-GCM. Never invent your own crypto or use MD5/SHA-1 for passwords.

**Easy example:**
```js
const crypto = require("node:crypto");

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  return salt.toString("hex") + ":" + key.toString("hex");
}

const token = crypto.randomBytes(32).toString("base64url");   // safe token
```

**Deep dive:**
- Each password needs a unique random salt. Salt stops one rainbow table from cracking many passwords.
- `scryptSync` blocks the event loop for a short time. That cost is the point. Use `crypto.scrypt` async in request handlers, and tune the cost so one hash takes about 100 to 300 ms.
- `timingSafeEqual` needs equal-length buffers. Hash both values first if lengths differ.
- `randomBytes` is cryptographically secure. `Math.random()` is not, so never use it for tokens.
- AES-GCM (or ChaCha20-Poly1305) gives secrecy and tamper detection. Store the IV, auth tag, and ciphertext. Never reuse an IV with the same key.
- Passwords only need hashing, not encryption. You never need the original password.
- Keep keys in a secret manager or KMS, not in code or the repo.

![Animated: Q37. How do you use the crypto module for passwords, tokens, and encryption?](images/anim-sec-08-39.svg)

---

## Q38. What is the difference between package.json and package-lock.json?

**Short answer:** `package.json` declares the name, scripts, and allowed dependency versions. `package-lock.json` records the exact version and download URL of every installed package, including indirect ones. Commit both. Use `npm ci` in CI and production to install exactly what the lockfile says.

**Easy example:**
```json
// package.json
{
  "scripts": { "start": "node src/server.js", "test": "jest" },
  "dependencies": { "express": "^4.19.2" }
}
```
```bash
npm install   # updates package-lock.json when needed
npm ci        # clean install from the lockfile; faster and reproducible
```

**Deep dive:**
- `^4.19.2` allows updates below 5.0.0. The lockfile pins the exact resolved version.
- `~4.19.2` allows only patch updates, below 4.20.0. An exact version allows one version.
- `npm ci` deletes `node_modules` first and fails if `package.json` and the lockfile disagree.
- Do not edit `package-lock.json` by hand. Resolve conflicts by running `npm install` and committing the result.
- Lockfile conflicts in a team cause "works on my machine" bugs. Always commit the lockfile.
- `npm audit` reads the lockfile to report vulnerable packages.
- For libraries, exact pins in `dependencies` can cause duplicate installs. Use semver ranges there and the lockfile for your own app.

![Animated: Q38. What is the difference between package.json and package-lock.json?](images/anim-sec-08-40.svg)

---

## Q39. How do you implement cursor-based and offset pagination in a Node API?

**Short answer:** Offset pagination uses `LIMIT ? OFFSET ?` and a page number. It is easy, but it gets slower on deep pages and rows can shift. Cursor pagination uses a stable sort key (usually created_at plus id) and a "where after this cursor" filter. It is stable and fast for infinite scroll.

**Easy example:**
```js
// offset: GET /posts?page=3&limit=20
await db.query(
  "SELECT id, title, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2",
  [limit, (page - 1) * limit],
);

// cursor: GET /posts?limit=20&cursor=2026-12-01T10:00:00Z,123
await db.query(
  `SELECT id, title, created_at FROM posts
   WHERE (created_at, id) < ($1, $2)
   ORDER BY created_at DESC, id DESC LIMIT $3`,
  [cursorTime, cursorId, limit],
);
```

**Deep dive:**
- Offset pages skip work for every earlier row, so `OFFSET 100000` is slow. Total counts add cost too.
- A cursor needs a unique tie-breaker. Add `id` to `created_at` so equal timestamps do not skip or repeat rows.
- Cursor cannot "jump to page 7". Use offset for admin tables and cursor for feeds.
- Encode the cursor as base64 JSON so clients do not depend on its shape. Validate it on the server.
- The sort order must match the cursor filter and use an index on `(created_at, id)`.
- Cap `limit` (for example, max 100). Return `nextCursor: null` on the last page.
- Deletions shift offset pages. Cursor avoids that.

![Animated: Q39. How do you implement cursor-based and offset pagination in a Node API?](images/anim-sec-08-41.svg)

---

## Q40. How do you make a POST endpoint idempotent?

**Short answer:** Give each request an idempotency key (a UUID from the client). The server stores the result for that key. A retry with the same key returns the first result instead of creating a duplicate. Enforce a unique constraint in the database so two concurrent retries cannot both succeed.

**Easy example:**
```js
app.post("/payments", async (req, res) => {
  const key = req.get("Idempotency-Key");
  if (!key) return res.status(400).json({ error: "missing Idempotency-Key" });

  const existing = await store.get(key);
  if (existing) return res.status(existing.status).json(existing.body);

  const payment = await createPayment(req.body);
  await store.save(key, { status: 201, body: payment });
  res.status(201).json(payment);
});
```

**Deep dive:**
- The insert of the key must use a unique index (`INSERT ... ON CONFLICT DO NOTHING`). A read-then-write can race.
- Save the status code and response body, not just the id. A retry should get the same answer.
- Keys need a scope (user or API key) and an expiry (for example, 24 hours).
- If the first request is still running, return `409` or wait. Do not run the side effect twice.
- Make the payment provider call idempotent too, with its own idempotency key.
- Retries after a timeout need the same key. A new user action gets a new key.
- `GET`, `PUT`, and `DELETE` should already be idempotent by design. Check that.

![Animated: Q40. How do you make a POST endpoint idempotent?](images/anim-sec-08-42.svg)

---

## Q41. How do you retry failed network calls with exponential backoff and jitter?

**Short answer:** Retry only temporary failures: timeouts, connection errors, `429`, and `5xx` where the operation is safe to repeat. Wait longer after each failure (exponential backoff) and add a small random amount (jitter) so many clients do not retry at the same instant. Stop after a limit.

**Easy example:**
```js
async function withRetry(fn, { tries = 4, base = 200 } = {}) {
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === tries - 1 || !isRetryable(err)) throw err;
      const delay = base * 2 ** i;
      const jitter = Math.random() * delay;
      await new Promise(r => setTimeout(r, delay + jitter));
    }
  }
}
```

**Deep dive:**
- Never retry `400`, `401`, `403`, `404`, or `422`. Fix the request instead.
- A `POST` must be safe to repeat. Use an idempotency key, or retry only after you add one.
- Honor the `Retry-After` header on `429` and `503`.
- Retry storms can keep a struggling service down. Jitter spreads retries, and circuit breakers stop them for a while.
- Use a library like `p-retry` and a total timeout with `AbortController`. A retry must not hang the request forever.
- Log each retry with the attempt number and delay, and count retries in metrics.
- Retrying inside a request adds latency. For long operations, move to a queue with its own retry policy.

![Animated: Q41. How do you retry failed network calls with exponential backoff and jitter?](images/anim-sec-08-43.svg)

---

## Q42. How do you use a PostgreSQL connection pool with pg in Node.js?

**Short answer:** Create one pool for the whole process, not a client per request. The pool reuses a small set of connections. Set a connection limit and timeouts, and handle pool errors. Always release clients and use parameterized queries.

**Easy example:**
```js
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

const { rows } = await pool.query(
  "SELECT id, email FROM users WHERE id = $1",
  [userId],
);
```

**Deep dive:**
- Use `pool.query()` for single statements. Use `pool.connect()` and `client.release()` in a `try/finally` for transactions.
- One pool per process. With 4 Node workers and `max: 10`, you open up to 40 connections. Keep the total below the database limit.
- `idleTimeoutMillis` closes unused connections. `connectionTimeoutMillis` fails fast when the pool is busy.
- Parameterized queries (`$1`) prevent SQL injection. Never build SQL with string templates.
- Listen to `pool.on("error")` for idle client errors, or the process can crash.
- Queueing behind a busy pool adds latency. Add a timeout and alert when the pool is saturated.
- Prepared statements with unique names can bloat the pool. Plain queries are usually fine.

![Animated: Q42. How do you use a PostgreSQL connection pool with pg in Node.js?](images/anim-sec-08-44.svg)

---

## Q43. How do you cache API responses in Node.js with Redis?

**Short answer:** Check Redis before the database. On a miss, compute the result, store it with a TTL, and return it. Use a clear key pattern and delete or refresh keys when data changes. Do not cache per-user data unless the key includes the user and permissions.

**Easy example:**
```js
const key = `product:${id}`;

async function getProduct(id) {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const product = await db.findProduct(id);
  if (product) await redis.set(key, JSON.stringify(product), { EX: 300 });
  return product;
}
```

**Deep dive:**
- Set a TTL on every key. A cache without expiry holds stale data forever.
- Invalidate on write: `await redis.del("product:" + id)` after an update, or use a version in the key.
- Cache hits must be cheap to serialize. Huge responses and JSON parsing can cost more than the query.
- A stampede happens when a popular key expires and many requests hit the database at once. Use a short lock or stale-while-revalidate.
- Handle Redis failure: log it and fall back to the database. Do not fail the whole request.
- Put auth checks before the cache lookup. Never serve one user's cached response to another.
- Add cache hit/miss metrics. A low hit rate means the TTL or key design is wrong.

![Animated: Q43. How do you cache API responses in Node.js with Redis?](images/anim-sec-08-45.svg)

---

## Q44. How do you build a background job worker with BullMQ?

**Short answer:** BullMQ uses Redis. A producer adds a job to a queue. A separate worker process takes jobs and runs them with retries, timeouts, and concurrency limits. The API returns at once and the worker does slow work like email, image resizing, or reports.

**Easy example:**
```js
// producer (in the API)
const { Queue } = require("bullmq");
const emailQueue = new Queue("email", { connection: redis });
await emailQueue.add("welcome", { userId: 5 }, {
  attempts: 3,
  backoff: { type: "exponential", delay: 2000 },
});

// worker (separate process)
const { Worker } = require("bullmq");
new Worker("email", async job => {
  await sendEmail(job.data.userId);
}, { connection: redis, concurrency: 5 });
```

**Deep dive:**
- Redis must persist with AOF or snapshots. Jobs live in Redis until they finish or expire.
- Jobs must be idempotent. A worker can crash after the side effect and before marking the job done, so the job runs again.
- A failed job after all attempts stays in the failed set. Add a dead-letter queue or an alert.
- Use `concurrency` and rate limits so workers do not overload a database or email provider.
- Use delayed jobs for scheduled work instead of `setTimeout` in the API process.
- Monitor queue length and job age. A growing queue means workers are too few or too slow.
- Never put secrets or huge files in job data. Store an id or a file key.

![Animated: Q44. How do you build a background job worker with BullMQ?](images/anim-sec-08-46.svg)

---

## Q45. How do you parse untrusted JSON safely?

**Short answer:** Limit the body size before parsing, wrap `JSON.parse()` in `try/catch`, and validate the shape with a schema library like Zod. Do not use `eval()` or `new Function()` for JSON. Do not trust `JSON.parse` output to have the fields or types you expect.

**Easy example:**
```js
const { z } = require("zod");

const UserSchema = z.object({
  name: z.string().min(1).max(100),
  age: z.number().int().min(0).max(120),
});

app.use(express.json({ limit: "100kb" }));

let data;
try {
  data = UserSchema.parse(JSON.parse(req.body ?? "{}"));
} catch {
  return res.status(400).json({ error: "invalid JSON" });
}
```

**Deep dive:**
- Large JSON strings block the event loop while parsing. Set a size limit at the proxy and in Express.
- `JSON.parse` throws `SyntaxError` on bad input. Always catch it and return `400`.
- `JSON.parse` creates `__proto__` as an own key, but merging parsed objects into others can cause prototype pollution. Validate keys, and do not deep-merge untrusted objects.
- `JSON.stringify` throws on BigInt and on circular objects. Handle them explicitly.
- Numbers lose precision above 2^53. Send large ids as strings.
- Use a reviver for special cases and a schema library for shape checks. Do both when data is untrusted.
- `eval` executes code. Never use it to read JSON.

![Animated: Q45. How do you parse untrusted JSON safely?](images/anim-sec-08-47.svg)

---

## Q46. What is the difference between exec, execFile, spawn, and fork?

**Short answer:** `exec` runs a command through a shell and buffers the output. `execFile` runs a file directly with an argument list, without a shell. `spawn` starts a process and streams output. `fork` starts another Node.js process and adds an IPC channel for messages. For untrusted input, use `execFile` or `spawn` with an argument array.

**Easy example:**
```js
const { execFile } = require("node:child_process");

execFile("git", ["log", "-n", "5"], (err, stdout) => {
  if (err) return console.error(err);
  console.log(stdout);
});

// or promises
const { promisify } = require("node:util");
const run = promisify(execFile);
const { stdout } = await run("git", ["status"]);
```

**Deep dive:**
- `exec` passes the string to a shell, so `;`, `&&`, and backticks work. That is convenient and dangerous. Never put user input in an `exec` string.
- `exec` buffers all stdout and stderr in memory with a default max buffer of 1 MB. Large output fails unless you raise `maxBuffer` or use `spawn`.
- `execFile` has no shell overhead and keeps arguments separate. It is the safest simple choice.
- `spawn` gives streams for stdout and stderr, and works for long-running processes. Handle `error`, `close`, and backpressure.
- `fork` is for Node modules that communicate with the parent using `send()` and `"message"` events. It is not for shell binaries.
- Set a timeout and kill child processes you start. Orphans can keep running after a deploy.
- Check exit codes and stderr. A process that exits non-zero is a failure.

![Animated: Q46. What is the difference between exec, execFile, spawn, and fork?](images/anim-sec-08-48.svg)

---

## Q47. What is AsyncLocalStorage, and how do you use it for request context?

**Short answer:** `AsyncLocalStorage` stores a value for the current async call chain: the request, its awaits, timers, and callbacks. Use it to pass a request id or user through logs without adding parameters to every function. Enter a new context for each request with `run()`.

**Easy example:**
```js
const { AsyncLocalStorage } = require("node:async_hooks");
const crypto = require("node:crypto");
const als = new AsyncLocalStorage();

app.use((req, res, next) => {
  const requestId = req.get("x-request-id") || crypto.randomUUID();
  als.run({ requestId }, next);
});

function log(message) {
  const store = als.getStore();
  console.log(JSON.stringify({ requestId: store?.requestId, message }));
}
```

**Deep dive:**
- `als.run(store, fn)` runs `fn` and everything it starts with that store. Parallel requests stay isolated.
- Contexts are inherited by promises and timers created inside. Values set in one request do not leak to another.
- Use `als.getStore()` and treat a missing value as optional. Code can run outside a request, such as at startup or in tests.
- `AsyncLocalStorage` has a small overhead. Use it at the request boundary, not for every object.
- Do not store large objects or mutable shared state in the store. A small context object is best.
- It is a standard part of Node for logging, tracing, and per-request database clients.
- Works with callbacks and promises. Context for `EventEmitter` listeners depends on where the listener was created, so test it.

![Animated: Q47. What is AsyncLocalStorage, and how do you use it for request context?](images/anim-sec-08-49.svg)

---

## Q48. How do you work with file paths safely using path?

**Short answer:** Use `path.join()` to build paths inside a base folder and `path.resolve()` to get an absolute path. For user-supplied file names, use `path.basename()` and check the result stays inside the allowed folder. Never pass raw request input to `fs` as a path.

**Easy example:**
```js
const path = require("node:path");

const base = path.resolve("uploads");

function safePath(filename) {
  const name = path.basename(filename);
  const full = path.resolve(base, name);
  if (!full.startsWith(base + path.sep)) {
    throw new Error("invalid path");
  }
  return full;
}
```

**Deep dive:**
- `path.join("a", "../b")` normalizes to `"b"`. `path.resolve` returns an absolute path and resolves `..`.
- Path traversal (`../../etc/passwd`, or encoded `%2e%2e`) is a common attack. Check the final resolved path is inside the base folder.
- `startsWith(base)` alone is unsafe: `/data/uploads-evil` starts with `/data/uploads`. Add the path separator.
- On Windows, also check drive letters and casing. The `path` module handles separators for the current OS.
- In ESM, use `import.meta.dirname` (Node 20.11+) or `fileURLToPath(import.meta.url)` to find the module folder.
- Do not join paths with `"/"` by hand. Use `path.join`.
- File names on disk should be generated ids or sanitized names. Keep original display names in the database.

![Animated: Q48. How do you work with file paths safely using path?](images/anim-sec-08-50.svg)

---

## Q49. How do you compress API responses with zlib?

**Short answer:** Compression cuts network bytes for text responses such as JSON and HTML. Express has `compression` middleware, which uses `zlib`. Enable it for responses above about 1 KB and skip already compressed types like images and videos.

**Easy example:**
```js
const compression = require("compression");
app.use(compression({
  threshold: 1024,              // only compress bodies larger than 1 KB
  filter: (req, res) => {
    if (req.headers["x-no-compression"]) return false;
    return compression.filter(req, res);
  },
}));
```

**Deep dive:**
- The client sends `Accept-Encoding: gzip, br`. The server sets `Content-Encoding` and `Vary: Accept-Encoding`.
- gzip is widely supported. Brotli (`br`) gives smaller output for text at a higher CPU cost.
- Do not compress small responses. Headers and CPU work can cost more than the saved bytes.
- Do not compress JPEG, PNG, MP4, or ZIP files. They are already compressed.
- Compression uses CPU on the Node event loop. Large payloads and high traffic may need to offload it to Nginx or the CDN.
- Disable compression for responses that mix secrets with user input, because of the BREACH attack.
- Check the real size and time with `curl --compressed -w` or browser DevTools.

![Animated: Q49. How do you compress API responses with zlib?](images/anim-sec-08-51.svg)

---

## Q50. How do you use URL and URLSearchParams for query strings?

**Short answer:** `new URL()` parses a full URL and its parts. `searchParams` reads, adds, sets, and deletes query parameters with automatic encoding. Build query strings with `URLSearchParams` instead of joining strings by hand. For relative URLs, pass a base like `"http://localhost"`.

**Easy example:**
```js
const url = new URL(req.originalUrl, "http://localhost");
console.log(url.pathname);                // "/search"
console.log(url.searchParams.get("q"));   // "node js"
console.log(url.searchParams.get("page") ?? "1");

const params = new URLSearchParams({ page: "2", limit: "20" });
console.log(params.toString());           // "page=2&limit=20"
```

**Deep dive:**
- `searchParams` handles spaces, `&`, `=`, and Unicode encoding. Manual string joins break on these.
- `url.searchParams.getAll("tag")` returns repeated keys. `get()` returns only the first.
- `URL` also gives `hostname`, `port`, `hash`, and `origin`. Do not parse URLs with regex.
- `URLSearchParams` converts object values to strings. Use repeated `append()` for arrays.
- Query params are always strings. Parse numbers yourself and check the allowed values.
- For redirects, read only the path from a validated URL. Do not redirect to a host from user input (open redirect).
- `new URL()` throws `TypeError` on an invalid URL. Wrap it in `try/catch` for input you did not build.

![Animated: Q50. How do you use URL and URLSearchParams for query strings?](images/anim-sec-08-52.svg)

---

## Q51. How do you send email from a Node.js service?

**Short answer:** Use a library like Nodemailer with an SMTP provider, or the provider's SDK. Send email from a background job, not inside the request handler. Set timeouts and retries, and in tests use a fake transport instead of real email.

**Easy example:**
```js
const nodemailer = require("nodemailer");

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

await transport.sendMail({
  from: "App <no-reply@example.com>",
  to: "user@example.com",
  subject: "Welcome",
  text: "Hello from our app!",
});
```

**Deep dive:**
- Providers such as SES, SendGrid, Mailgun, and Postmark give deliverability tools. SMTP is the common fallback.
- Set SPF, DKIM, and DMARC DNS records. Without them, mail lands in spam.
- Send a plain-text version and an HTML version. Some clients block HTML.
- Emails are slow and can fail. Put the send in a queue (BullMQ), retry with backoff, and make it idempotent so a retry does not send twice.
- Do not log full email bodies or reset links. They contain secrets and personal data.
- In tests, inject a fake sender or use a test transport. Never send real mail from tests.
- Handle bounces and complaints for marketing mail, and provide an unsubscribe link.

![Animated: Q51. How do you send email from a Node.js service?](images/anim-sec-08-53.svg)

---

## Q52. How do you handle graceful shutdown in Node.js?

**Short answer:** On `SIGTERM`, stop accepting new connections, let in-flight requests finish, close DB and queue connections, then exit. Add a hard timeout so a stuck request cannot keep the process alive forever. In Kubernetes, also fail the readiness check first so traffic drains.

**Easy example:**
```js
const server = app.listen(3000);
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log({ signal }, "shutting down");

  server.close(async (err) => {
    if (err) console.error(err);
    await pool.end();
    await redis.quit();
    process.exit(err ? 1 : 0);
  });

  setTimeout(() => {
    console.error("forced exit after timeout");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
```

**Deep dive:**
- `server.close()` stops new connections but waits for active requests. Keep-alive idle sockets can delay it; call `server.closeIdleConnections()` on modern Node.
- Close resources in reverse order of use: HTTP server, queue worker, DB pool, Redis, logger flush.
- A hard timeout must be shorter than the orchestrator grace period (`terminationGracePeriodSeconds`).
- Do not call `process.exit()` before async cleanup finishes. Use `await` or the close callback.
- Background workers should finish or release the current job, not ack a job they did not complete.
- Test shutdown by sending `kill -TERM <pid>` and checking logs and exit code.

**Senior point:** A deploy that kills the process with `SIGKILL` loses in-flight requests. Make shutdown fast, idempotent, and observable, and alert when the forced timeout fires.

![Animated: Q52. How do you handle graceful shutdown in Node.js?](images/anim-sec-08-62.svg)

---

## Q53. How do you add rate limiting to a Node.js API?

**Short answer:** Count requests per key (IP, user, or API key) in a shared store such as Redis, and reject over the limit with HTTP 429 and a `Retry-After` header. Use a sliding window or token bucket for smoother limits. Apply stricter limits to login, signup, and password reset.

**Easy example:**
```js
import { RateLimiterRedis } from "rate-limiter-flexible";

const limiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "rl",
  points: 100,          // requests
  duration: 60,         // per 60 seconds
  blockDuration: 60,
});

app.use(async (req, res, next) => {
  try {
    await limiter.consume(req.ip);
    next();
  } catch (rej) {
    res.set("Retry-After", Math.ceil((rej.msBeforeNext || 1000) / 1000));
    res.status(429).json({ error: "Too many requests" });
  }
});
```

**Deep dive:**
- In-memory counters break with more than one instance. Use Redis or another shared store.
- Fixed windows allow bursts at the boundary. Sliding window or token bucket is smoother.
- Behind a proxy, read the real client IP from a trusted header only. Do not trust `X-Forwarded-For` from the public internet.
- Rate limit by user ID when logged in, and by IP for anonymous traffic. Add a separate limit per API key for partners.
- Return `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` headers if clients need them.
- Rate limiting is not a DDoS fix. Use a CDN or WAF for large attacks.

**Senior point:** Make the limiter fail open or closed on purpose. For login, fail closed and add account lockout plus audit logs. For read APIs, fail open with a metric so a Redis outage does not take the whole API down.

![Animated: Q53. How do you add rate limiting to a Node.js API?](images/anim-sec-08-55.svg)

---

## Q54. How do you test a Node.js API with node:test and Supertest?

**Short answer:** Use the built-in `node:test` runner and `assert`, and call the Express app with Supertest so you test routes without opening a real port. Use a test database or transaction rollback, and mock external services. Test success, validation errors, auth failures, and one edge case per route.

**Easy example:**
```js
import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";

test("GET /health returns ok", async () => {
  const res = await request(app).get("/health").expect(200);
  assert.equal(res.body.status, "ok");
});

test("POST /orders rejects a missing item", async () => {
  const res = await request(app).post("/orders").send({ qty: 1 }).expect(400);
  assert.match(res.body.error, /item/i);
});
```

**Deep dive:**
- Export `app` separately from `server.listen()` so tests can import it without binding a port.
- Use a separate test database and reset it between tests, or wrap each test in a transaction.
- Mock email, payment, and third-party HTTP with a fake server or library such as MSW/nock. Never call real services in tests.
- Test the contract: status code, body shape, and important headers. Do not assert on full error messages that change often.
- Run tests with `node --test` and enable coverage with `--experimental-test-coverage` on modern Node.
- For integration tests, start dependencies with Docker Compose and wait for health checks before tests.

**Senior point:** A test that passes only with a shared, dirty database is a flaky test. Isolate data per test, seed only what the test needs, and keep the suite fast enough to run on every pull request.

![Animated: Q54. How do you test a Node.js API with node:test and Supertest?](images/anim-sec-08-56.svg)

---

## Q55. How do you handle file uploads safely in Node.js?

**Short answer:** Accept uploads with a size limit, check the real file type from content (not just the extension), store files outside the web root or in object storage, and generate a new random file name. Never trust the client's file name or MIME type. Scan or sandbox untrusted files.

**Easy example:**
```js
import multer from "multer";
import crypto from "node:crypto";
import path from "node:path";

const upload = multer({
  storage: multer.diskStorage({
    destination: "/var/app/uploads",
    filename: (req, file, cb) => cb(null, crypto.randomUUID()),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "application/pdf"].includes(file.mimetype);
    cb(ok ? null : new Error("Unsupported file type"), ok);
  },
});

app.post("/avatar", upload.single("avatar"), async (req, res) => {
  // Also check magic bytes with file-type before trusting mimetype.
  res.json({ id: path.basename(req.file.filename) });
});
```

**Deep dive:**
- Check magic bytes with a library such as `file-type`. The MIME header from the browser is easy to fake.
- Store uploads in S3 or another object store with a private bucket. Serve them through signed URLs or a controlled proxy.
- Set a hard size limit at the proxy (Nginx `client_max_body_size`) and in the app.
- Use a random name and keep the original name only as metadata. Reject names with `..` or path separators.
- Images can be processed with a library that strips metadata and limits dimensions. PDFs and archives need a sandbox or scanner.
- Clean up orphan files and set a retention policy.

**Senior point:** An upload endpoint is an attack surface. Treat every file as hostile: limit size, validate content, isolate storage, and never execute or serve it from the same origin without care.

![Animated: Q55. How do you handle file uploads safely in Node.js?](images/anim-sec-08-57.svg)

---

## Q56. When do you use worker_threads in Node.js, and how do you use a pool?

**Short answer:** Use `worker_threads` for CPU-heavy work that would block the event loop: image resizing, PDF generation, encryption, large JSON parsing, or compression. Create a small pool of workers, send jobs to them, and keep the main thread free for I/O.

**Easy example:**
```js
// worker.js
import { parentPort } from "node:worker_threads";
import { createHash } from "node:crypto";

parentPort.on("message", ({ id, data }) => {
  const hash = createHash("sha256").update(data).digest("hex");
  parentPort.postMessage({ id, hash });
});
```
```js
// main.js
import { Worker } from "node:worker_threads";

function runJob(data) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.js", import.meta.url));
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.postMessage({ data });
  });
}
```

**Deep dive:**
- A worker has its own event loop and memory. Data is copied or transferred; use `SharedArrayBuffer` only when you really need shared memory.
- Creating a worker per request is expensive. Use a pool (for example `piscina`) with a queue and a concurrency limit.
- `worker_threads` are for CPU work inside one process. Use `cluster` to use multiple CPU cores for HTTP servers, and `child_process` to run external programs.
- A worker crash should not crash the server. Handle `error` and `exit` events and replace the worker.
- Set a timeout per job and limit the queue size so memory does not grow without bound.
- For heavy background jobs, a separate worker service with a queue is often simpler to scale.

**Senior point:** Measure first. If the event loop lag is low, a worker adds complexity for no gain. If lag is high and CPU is pegged, move the CPU work out of the request path.

![Animated: Q56. When do you use worker_threads in Node.js, and how do you use a pool?](images/anim-sec-08-58.svg)

---

## Q57. How do you make a POST endpoint idempotent?

**Short answer:** Let the client send an `Idempotency-Key` header. Store the key with the request hash and the response in Redis or the database. On a retry with the same key, return the saved response instead of doing the work again. Use a unique constraint so two concurrent requests cannot both create the order.

**Easy example:**
```js
app.post("/payments", async (req, res) => {
  const key = req.get("Idempotency-Key");
  if (!key) return res.status(400).json({ error: "Idempotency-Key required" });

  const cached = await redis.get(`idem:${key}`);
  if (cached) return res.status(200).json(JSON.parse(cached));

  const result = await db.transaction(async (tx) => {
    const existing = await tx.payments.findByKey(key);
    if (existing) return existing;
    const payment = await chargeCard(req.body);
    return tx.payments.insert({ key, ...payment });
  });

  await redis.set(`idem:${key}`, JSON.stringify(result), "EX", 86400);
  res.status(201).json(result);
});
```

**Deep dive:**
- The key must be unique per client and per operation. A UUID from the client is fine.
- Store the request hash and reject the same key with a different body (HTTP 409 or 422).
- The database unique index is the real guarantee. Redis alone can lose data on restart.
- Keep the saved response for a limited time (for example 24 hours) and clean it up.
- For payment providers, also pass the idempotency key to the provider API.
- Return the same status code and body on a retry so the client sees a stable result.

**Senior point:** Retries happen on mobile networks, load balancers, and queue consumers. Design every create or charge endpoint to be safe to call twice, and test a duplicate request in parallel.

![Animated: Q57. How do you make a POST endpoint idempotent?](images/anim-sec-08-59.svg)

---

## Q58. How do you use transactions with pg in Node.js?

**Short answer:** Check out one client from the pool with `pool.connect()`, run `BEGIN`, do all queries on that same client, then `COMMIT` or `ROLLBACK` in a `try/catch/finally`, and always call `client.release()`. Never run transaction queries on the pool directly, because each query may use a different connection.

**Easy example:**
```js
async function transfer(fromId, toId, amount) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "UPDATE accounts SET balance = balance - $1 WHERE id = $2",
      [amount, fromId]
    );
    await client.query(
      "UPDATE accounts SET balance = balance + $1 WHERE id = $2",
      [amount, toId]
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
```

**Deep dive:**
- Use parameterized queries (`$1`, `$2`) to prevent SQL injection.
- Keep transactions short. Do not call external APIs or send email inside a transaction.
- Set a statement timeout and lock timeout so a stuck query does not hold locks forever.
- Use `SELECT ... FOR UPDATE` when you read a row and then update it, to avoid lost updates.
- For retries on serialization failures, use a retry loop with backoff.
- `client.release(true)` destroys a broken connection instead of returning it to the pool.

**Senior point:** A transaction is a correctness tool, not a performance tool. Know the isolation level you need, and test concurrent requests against the same row.

![Animated: Q58. How do you use transactions with pg in Node.js?](images/anim-sec-08-60.svg)

---

## Q59. How do you add structured logging and request IDs in Node.js?

**Short answer:** Use a logger such as Pino to write JSON logs with a level, timestamp, request ID, route, status, and duration. Create a request ID at the edge (or read a trusted one), put it in `AsyncLocalStorage`, and return it in the `x-request-id` response header. Redact secrets and personal data.

**Easy example:**
```js
import pino from "pino";
import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";

const log = pino({ redact: ["req.headers.authorization", "password", "token"] });
const als = new AsyncLocalStorage();

app.use((req, res, next) => {
  const requestId = req.get("x-request-id") || randomUUID();
  res.set("x-request-id", requestId);
  als.run({ requestId }, () => {
    const start = Date.now();
    res.on("finish", () => {
      log.info({ requestId, method: req.method, url: req.url, status: res.statusCode, ms: Date.now() - start }, "request");
    });
    next();
  });
});
```

**Deep dive:**
- Log one line per request in production, not many lines. JSON logs are easy to search and ship to Loki, Elasticsearch, or CloudWatch.
- Never log passwords, tokens, cookies, full card numbers, or full request bodies with personal data.
- Use log levels with meaning: `error` for failures that need action, `warn` for recoverable issues, `info` for business events, `debug` for local work.
- Pass the request ID to downstream services in a header so you can trace one request across services.
- Log errors with stack and context, but avoid duplicate logs in both middleware and the error handler.
- Use sampling for high-volume debug logs.

**Senior point:** Logs are for operators, not for debugging only. Make every error log answer: what failed, for which user or request, and what to do next.

![Animated: Q59. How do you add structured logging and request IDs in Node.js?](images/anim-sec-08-61.svg)

---

## Q60. How do you process large files with streams in Node.js?

**Short answer:** Do not read a large file into memory with `fs.readFile`. Use `fs.createReadStream` and `fs.createWriteStream` with `stream.pipeline`, or `readline` for line-by-line work. `pipeline` handles errors and closes streams, and streams apply backpressure so a fast reader cannot flood a slow writer.

**Easy example:**
```js
import { createReadStream, createWriteStream } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import readline from "node:readline";

// Compress a 5 GB log file with constant memory
await pipeline(
  createReadStream("/var/log/app.log"),
  createGzip(),
  createWriteStream("/var/log/app.log.gz")
);

// Count error lines without loading the whole file
const rl = readline.createInterface({ input: createReadStream("/var/log/app.log"), crlfDelay: Infinity });
let errors = 0;
for await (const line of rl) {
  if (line.includes(" ERROR ")) errors++;
}
```

**Deep dive:**
- Use `pipeline()` from `node:stream/promises` instead of `.pipe()`. `pipe()` does not forward errors or clean up all streams by default.
- Streams work in chunks (usually 64 KB). `highWaterMark` controls the buffer size.
- For CSV, use a streaming parser such as `csv-parse`; do not split on newlines, because quoted fields can contain newlines.
- For HTTP downloads, stream the response to a temp file, then rename after a complete download. Never trust `Content-Length` alone.
- Backpressure means the writer says "slow down". If you ignore `write()` returning `false`, memory grows.
- Always handle `error` and remove listeners on abort.

**Senior point:** A 2 GB `readFile` can crash a container with a 512 MB limit. Stream large files and set a size cap at the proxy and in the app.

![Animated: Q60. How do you process large files with streams in Node.js?](images/anim-sec-08-70.svg)

---

## Q61. How do you handle cookies and sessions securely in Express?

**Short answer:** Use `httpOnly`, `secure`, and `sameSite` on session cookies. Store sessions in a shared store such as Redis, not in memory. Regenerate the session ID on login, destroy it on logout, and set an expiry. Add CSRF protection for cookie-based forms and APIs.

**Easy example:**
```js
import session from "express-session";
import RedisStore from "connect-redis";

app.set("trust proxy", 1); // only behind a trusted proxy
app.use(session({
  name: "sid",
  secret: process.env.SESSION_SECRET,
  store: new RedisStore({ client: redis }),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 7,
  },
}));
```

**Deep dive:**
- `httpOnly` stops JavaScript from reading the cookie, which limits XSS damage. `secure` sends it only over HTTPS.
- `sameSite=lax` blocks most cross-site POSTs. Use `strict` for high-risk admin areas, and add a CSRF token for state-changing forms.
- In-memory sessions are lost on restart and break with multiple processes. Use Redis or a database.
- Regenerate the session after login to prevent session fixation: `req.session.regenerate(...)`.
- Do not store large objects in the session. Store a user ID and load the user from the DB.
- Rotate the session secret with care; old sessions become invalid if you change it without a plan.

**Senior point:** Cookies are credentials. Treat them like passwords: no logging, short lifetime for admin sessions, and invalidate all sessions on password change or logout everywhere.

![Animated: Q61. How do you handle cookies and sessions securely in Express?](images/anim-sec-08-63.svg)

---

## Q62. How do you cache data in a Node.js API without stale or stampede bugs?

**Short answer:** Use HTTP cache headers for public responses, an in-memory LRU for per-process hot data, and Redis for shared cache. Use the cache-aside pattern: read from cache, on miss load from the DB, write to cache with a TTL. Protect the DB from a cache stampede with a lock or single-flight.

**Easy example:**
```js
async function getProduct(id) {
  const key = `product:${id}`;
  const hit = await redis.get(key);
  if (hit) return JSON.parse(hit);

  // Single-flight: only one request loads this key at a time
  const lock = await redis.set(`${key}:lock`, "1", "NX", "EX", 10);
  if (!lock) {
    await new Promise((r) => setTimeout(r, 100));
    return getProduct(id);
  }
  try {
    const product = await db.products.findById(id);
    await redis.set(key, JSON.stringify(product), "EX", 300);
    return product;
  } finally {
    await redis.del(`${key}:lock`);
  }
}
```

**Deep dive:**
- Cache-aside is simple: the app controls reads and writes. Write-through updates cache on every write. Pick one and stay consistent.
- TTL plus random jitter avoids many keys expiring at the same moment.
- Invalidate by key when data changes; do not wait for TTL on critical writes.
- Cache only serializable data and define a version in the key (`v2:product:1`) so a shape change does not break old entries.
- For public GET responses, `Cache-Control: public, max-age=60, stale-while-revalidate=30` lets a CDN serve stale content while refreshing.
- In-memory cache is per instance. Do not use it for data that must be shared across pods.
- Monitor hit rate, memory, and evictions. A cache with low hit rate is just extra complexity.

**Senior point:** Cache invalidation is a correctness problem. Decide what stale data is acceptable for each endpoint, and never cache a user-specific response under a shared key.

![Animated: Q62. How do you cache data in a Node.js API without stale or stampede bugs?](images/anim-sec-08-64.svg)

---

## Q63. How do you validate configuration at startup in Node.js?

**Short answer:** Read env vars once in a config module, validate them with a schema (Zod, envalid, or manual checks), and fail fast on startup if something is missing or invalid. Do not scatter `process.env.X` through the codebase. Keep secrets out of logs and use different values per environment.

**Easy example:**
```js
import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:", parsed.error.issues.map((i) => i.path.join(".")));
  process.exit(1);
}
export const config = parsed.data;
```

**Deep dive:**
- Fail at boot, not on the first request at 3 a.m. A missing `DATABASE_URL` should stop the process before it takes traffic.
- `z.coerce.number()` turns the string `"3000"` into a number, and the schema enforces ranges.
- In production, load env vars from the platform or a secret manager, not from a committed `.env` file.
- Do not log the whole config object; secret values end up in logs.
- Set defaults only for safe development values, never for secrets.
- Test config validation in CI so a missing variable fails before deploy.

**Senior point:** The config schema is documentation of what the service needs. Keep it in one file next to the code, and review it when you add a new dependency or feature.

![Animated: Q63. How do you validate configuration at startup in Node.js?](images/anim-sec-08-65.svg)

---

## Q64. How do you handle uncaught errors in a Node.js process?

**Short answer:** Handle expected errors where they happen with `try/catch` and an Express error handler. Add `process.on("uncaughtException")` and `process.on("unhandledRejection")` to log the error and exit cleanly, not to continue running with a broken state. Use a process manager or orchestrator to restart the process.

**Easy example:**
```js
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandled rejection");
  process.exit(1);
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "uncaught exception");
  process.exit(1);
});

app.use((err, req, res, next) => {
  const requestId = req.id;
  logger.error({ err, requestId }, "request failed");
  if (res.headersSent) return next(err);
  res.status(500).json({ error: "Internal server error", requestId });
});
```

**Deep dive:**
- After an uncaught exception, the process state may be corrupt. Logging and exiting is safer than continuing.
- Always return a generic message to clients. Do not send `err.stack` in production.
- `express-async-errors` or Express 5 forwards async handler rejections to the error handler. In older Express, wrap async handlers or use a helper.
- Mark operational errors (validation, not found, upstream timeout) as 4xx/5xx with clear codes, and log unexpected errors with full stack.
- Exit with a non-zero code on fatal errors so the supervisor restarts and alerts.
- Do not call `process.exit()` inside a request after sending a response if background cleanup is still running; use graceful shutdown.

**Senior point:** Crash-only design is healthy if restarts are fast and safe. The danger is swallowing errors and returning 200 while data is half-written.

![Animated: Q64. How do you handle uncaught errors in a Node.js process?](images/anim-sec-08-66.svg)

---

## Q65. How do you design pagination for a Node.js API?

**Short answer:** Use cursor pagination for large or changing tables: return `items`, `nextCursor`, and `hasMore`. Use offset pagination only for small, stable admin tables where users need page numbers. Always cap `limit` (for example max 100), and sort by an indexed unique column.

**Easy example:**
```js
app.get("/orders", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const cursor = req.query.cursor ? new Date(req.query.cursor) : null;

  const rows = await db.query(
    `SELECT id, created_at, total FROM orders
     WHERE ($1::timestamptz IS NULL OR created_at < $1)
     ORDER BY created_at DESC, id DESC
     LIMIT $2`,
    [cursor, limit + 1]
  );

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? page[page.length - 1].created_at.toISOString() : null;
  res.json({ items: page, nextCursor, hasMore });
});
```

**Deep dive:**
- Offset pagination (`LIMIT 20 OFFSET 10000`) gets slower as the page grows and can skip or repeat rows when data changes.
- A cursor should encode all sort columns, such as `(created_at, id)`, to break ties.
- Return a cursor that is opaque to clients, for example base64 of the sort values. Do not let clients pass raw SQL.
- Add the same filter to the count query, or skip total count when it is expensive; many UIs only need "Load more".
- Validate `limit` and cursor format. A bad cursor should return 400, not a database error.
- Add an index that matches the filter and sort order.

**Senior point:** Pagination is part of the API contract. Document the cursor shape, keep it stable across versions, and test the first page, last page, and an empty result.

![Animated: Q65. How do you design pagination for a Node.js API?](images/anim-sec-08-67.svg)

---

## Q66. How do you call external APIs safely from Node.js?

**Short answer:** Set a timeout on every call, limit retries with backoff and jitter, and only retry idempotent requests. Use a circuit breaker for a failing dependency, validate the response, and log latency and status. Never let an external call hang a request handler forever.

**Easy example:**
```js
async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function callWithRetry(url, options, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetchWithTimeout(url, options);
    } catch (err) {
      lastErr = err;
      const delay = Math.min(2000, 200 * 2 ** i) + Math.random() * 100;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}
```

**Deep dive:**
- `fetch` has no default timeout. Always pass an `AbortSignal`.
- Retry on network errors, 429, and 5xx, not on 400 or 401. For 429, respect `Retry-After`.
- The circuit breaker opens after repeated failures, fails fast for a cool-down, then tests one request.
- Validate the response with Zod or a schema. An upstream change should be a clear error, not `undefined` in your code.
- Run independent calls in parallel with `Promise.allSettled` and handle partial failure.
- Log the dependency name, status, latency, and retry count, but never log auth headers.

**Senior point:** Every external dependency is a source of latency and failure. Give it a timeout budget, a fallback or cached value when possible, and an alert when its error rate rises.

![Animated: Q66. How do you call external APIs safely from Node.js?](images/anim-sec-08-68.svg)

---

## Q67. How do you improve the security of a Node.js service?

**Short answer:** Set security headers with Helmet, validate all input, use parameterized queries, run as a non-root user, keep dependencies patched, rate limit auth endpoints, and never put secrets in code. Avoid `eval` and dynamic `require` on user input, and guard against prototype pollution.

**Easy example:**
```js
import helmet from "helmet";
import rateLimit from "express-rate-limit";

app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use("/login", rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true }));

// Validate input and allow only known fields
const body = CreateUser.safeParse(req.body);
if (!body.success) return res.status(400).json({ error: "Invalid input" });
```

**Deep dive:**
- Helmet sets headers such as CSP, `X-Content-Type-Options`, and HSTS (when HTTPS is on).
- Use `npm audit --omit=dev` and a lockfile in CI. Review major upgrades instead of blind `npm audit fix`.
- Parameterized SQL prevents injection. For MongoDB, reject keys starting with `$` or containing `.` in query objects when they come from users.
- Prototype pollution: avoid deep merge on raw user objects, and check `Object.prototype.hasOwnProperty.call(obj, key)` before using untrusted keys.
- Run containers as a non-root user, mount the filesystem read-only when possible, and do not expose the database to the internet.
- Keep secrets in env or a secret manager, not in source, logs, or error messages.
- Add `cors` with an allowed-origin list; do not use `*` with credentials.

**Senior point:** Security is layered: input validation, auth checks, least privilege, patched dependencies, and monitoring. One missing layer should not expose the whole service.

![Animated: Q67. How do you improve the security of a Node.js service?](images/anim-sec-08-69.svg)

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
