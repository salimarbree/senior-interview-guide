# ৮. Node.js (সিনিয়র রোল)

![Node.js event loop phase](../images/nodejs-event-loop.png)

## সহজ কথায়

- Node আপনার JavaScript এক thread-এ চালায়।
- ধীর I/O libuv দিয়ে background-এ চলে।
- সেই এক thread-এ কখনো ভারী কাজ করবেন না।
- বড় ডাটায় stream ব্যবহার করুন। Memory সমান রাখুন।
- প্রতিটি async error সামলান। প্রতিটি call-এ timeout দিন।

**ফ্রি ভিডিও দেখুন:**
- [Node.js event loop explained](https://www.youtube.com/results?search_query=nodejs+event+loop+explained)
- [Node.js streams and backpressure](https://www.youtube.com/results?search_query=nodejs+streams+backpressure)
- [Node.js memory leak debugging](https://www.youtube.com/results?search_query=nodejs+memory+leak+debugging)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): event loop একে একে তার phase পার হয়।

![অ্যানিমেশন: Node.js event loop phase](../images/anim-event-loop.svg)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-08-1.svg)

---

## সহজ উদাহরণ: Node.js-এ ২ GB ফাইল নিরাপদে পড়া

**ছোট উত্তর:** পুরো ফাইল memory-তে পড়বেন না। ছোট chunk-এ পড়ুন আর প্রতিটি chunk লিখুন।

**ধাপে ধাপে:**
1. `fs.createReadStream` দিয়ে ফাইল খুলুন।
2. Stream ছোট chunk দেয়, যেমন ৬৪ KB।
3. `pipeline` দিয়ে প্রতিটি chunk write stream-এ পাঠান।
4. Writer ধীর হলে backpressure reader থামায়।
5. Memory কম থাকে আর ফাইল নিরাপদে কপি হয়।

```js
const fs = require("node:fs");
const { pipeline } = require("node:stream/promises");

await pipeline(
  fs.createReadStream("big.log"),
  fs.createWriteStream("big.copy.log")
);
```

![চলমান ফ্লো: ছোট chunk-এ ২ GB ফাইল পড়া](../images/anim-bn-08.svg)

**কী হচ্ছে:** `fs.readFile` পুরো ২ GB memory-তে নেয় আর process crash করতে পারে। Stream ফাইল যত বড়ই হোক প্রায় এক chunk memory নেয়।

**কেন হচ্ছে:** `pipeline` backpressure, error আর দুটি stream বন্ধ করা সামলায়।

**ইন্টারভিউ টিপ:** বলুন, "বড় বা অজানা আকারের ডাটায় stream আর pipeline। Backpressure memory রক্ষা করে।"

![অ্যানিমেশন: সহজ উদাহরণ: Node.js-এ ২ GB ফাইল নিরাপদে পড়া](../images/anim-bn-sec-08-2.svg)

---

## প্রশ্ন ১. Node.js event loop ব্যাখ্যা করুন।

**ছোট উত্তর:** Node এক main thread-এ JavaScript চালায় আর I/O-তে libuv ব্যবহার করে। Event loop phase-এ callback চালায়: timer, pending callback, poll, check, close। Promise আর `process.nextTick` এগুলোর মাঝে চলে।

**বিস্তারিত:**
- **Phase:**
  1. **timers:** `setTimeout`/`setInterval`-এর সময় হওয়া callback।
  2. **pending callbacks:** কিছু system callback।
  3. **idle/prepare:** internal।
  4. **poll:** I/O-র অপেক্ষা, I/O callback চালায়। কাজ না থাকলে এখানে ব্লক করে।
  5. **check:** `setImmediate`।
  6. **close callbacks:** `socket.on('close')`।
- **Microtask:** `process.nextTick` queue promise-এর আগে; promise microtask loop চলার আগে আর প্রতি callback-এর পরে চলে। Microtask starvation I/O-কেও starvation করে।
- Timer নিখুঁত নয়; phase আসে আর delay পার হলে চলে।
- `setImmediate` check phase-এ; `setTimeout(fn, 0)` timers phase-এ। ক্রম context-নির্ভর।
- libuv **thread pool** দেয় (ডিফল্ট ৪ thread, `UV_THREADPOOL_SIZE`) file system, DNS (`dns.lookup`), crypto, zlib-এ। ধীর fs কাজ এটা শেষ করে দিতে পারে।

**সিনিয়র উত্তর:** Node "প্রতি request-এ multi-threaded" নয়। এটি async I/O সহ single-threaded JS। ঝুঁকি হলো সেই এক thread ব্লক করা।

![অ্যানিমেশন: প্রশ্ন ১. Node.js event loop ব্যাখ্যা করুন।](../images/anim-bn-sec-08-3.svg)

---

## প্রশ্ন ২. Event loop কী ব্লক করে, CPU-heavy কাজ কীভাবে সামলাবেন?

**ছোট উত্তর:** Sync code loop ব্লক করে: `fs.readFileSync`, লম্বা `JSON.parse`, বড় crypto, regex, tight loop, sync DB driver। CPU কাজ `worker_threads`, child process, বা background job queue-তে নিন।

**বিস্তারিত:**
- Blocking-এর লক্ষণ: সব request-এ উচ্চ latency, event loop lag, timeout, কম CPU বা এক core pinned, health check ব্যর্থ।
- `perf_hooks.monitorEventLoopDelay()` বা `@clinic/doctor` দিয়ে lag মাপুন। p99 lag metric করুন।
- সমাধান:
  - Async API (`fs.promises`, async DB driver)।
  - একই process-এ CPU কাজে `worker_threads`; `SharedArrayBuffer` দিয়ে memory শেয়ার, ডাটায় message passing।
  - বড় JSON ভাগ/stream parse; regex compile cache; catastrophic backtracking regex এড়ান।
  - Native addon বা Go/Python/Rust-এ আলাদা service।
  - অগুরুত্বপূর্ণ কাজ queue-তে (Redis-এ BullMQ, SQS, RabbitMQ)।
- `cluster` বা একাধিক pod বেশি core ব্যবহার করে, কিন্তু প্রতি process-এ একটি loop। Scale out এক request-এর CPU spike ঠিক করে না।

**Scenario — "প্রতি ১০ মিনিটে API latency spike":**
1. Spike-এর আশপাশে event loop lag আর GC metric দেখুন।
2. Process-এ ভারী কাজ করা cron/`setInterval` খুঁজুন।
3. Cache refresh, analytics aggregation, বা বিশাল report generation দেখুন।
4. সেই task worker বা queue-তে নিন। কোন task ব্লক করল তা দেখানো metric দিন।

![অ্যানিমেশন: প্রশ্ন ২. Event loop কী ব্লক করে, CPU-heavy কাজ কীভাবে সামলাবেন?](../images/anim-bn-sec-08-4.svg)

---

## প্রশ্ন ৩. Node.js module system আর CommonJS বনাম ESM ব্যাখ্যা করুন।

**ছোট উত্তর:** CommonJS (`require`, `module.exports`) sync load করে আর mutable exports object দেয়। ESM (`import`/`export`) standard JavaScript, static analyze করা যায়, top-level await সমর্থন করে। আধুনিক প্রজেক্টে ESM পছন্দ করুন।

**বিস্তারিত:**
- CommonJS প্রথম load-এর পরে module cache করে। Circular require আংশিক object দেয়।
- ESM-এ live binding, loader async, URL দিয়ে ফাইল resolve, কঠোর path/extension।
- Interop: ESM CJS import করতে পারে (default import `module.exports` পায়)। পুরোনো version-এ CJS async ESM `require()` করতে পারে না (Node 22+ `require(esm)` দিয়ে কিছু sync ESM সমর্থন)।
- ESM-এ `__dirname` আর `require` নেই; `import.meta.url` আর `createRequire`।
- `package.json`-এ `"type": "module"` `.js`-এ ESM বাছে; `.mjs` আর `.cjs` type বাধ্যতামূলক করে।
- Dual publishing কঠিন। সম্ভব হলে ESM publish করুন, বা `exports` map দিয়ে দুটো build দিন।

![অ্যানিমেশন: প্রশ্ন ৩. Node.js module system আর CommonJS বনাম ESM ব্যাখ্যা করুন।](../images/anim-bn-sec-08-5.svg)

---

## প্রশ্ন ৪. Node-এ promise, async/await আর error handling কীভাবে কাজ করে?

**ছোট উত্তর:** `async` function সবসময় promise দেয়। `await` সেই function থামায়, thread নয়। Unhandled rejection আর uncaught exception process crash করতে পারে।

**বিস্তারিত:**
- `await`-এর চারপাশে `try/catch`। Await না করা promise-এ `.catch()` বা `Promise.allSettled`।
- `Promise.all` প্রথম rejection-এ fail করে। `Promise.allSettled` সবের অপেক্ষা করে। `Promise.any` প্রথম সফলতায় resolve করে।
- স্বাধীন call-এ loop-এর ভেতরে `await` এড়ান — সেটি serial করে। বড় batch-এ concurrency limit (p-limit) সহ `Promise.all`।
- **Unhandled rejection** থেকে বাঁচুন: log করুন, policy ঠিক করুন। Node 15+ ডিফল্টে crash করে। প্রায়ই সেটি ঠিক; process manager/Kubernetes restart-এ recover।
- `uncaughtException` process-কে অজানা অবস্থায় রাখে। Log, flush, exit। Serving চালিয়ে যাবেন না।
- `process.on('unhandledRejection')` log আর metric-এর জন্য; restart করার supervisor দিন।
- Network call-এ সবসময় timeout: `fetch`-এ `AbortSignal.timeout(ms)`।

![অ্যানিমেশন: প্রশ্ন ৪. Node-এ promise, async/await আর error handling কীভাবে কাজ করে?](../images/anim-bn-sec-08-6.svg)

---

## প্রশ্ন ৫. Stream আর backpressure কীভাবে কাজ করে?

**ছোট উত্তর:** Stream পুরো ডাটা memory-তে না নিয়ে chunk-এ প্রসেস করে। Backpressure সেই ব্যবস্থা যা consumer ধীর হলে producer-কে ধীর করে।

**বিস্তারিত:**
- Stream ধরন: Readable, Writable, Duplex, Transform। `stream.pipeline()` error আর cleanup সামলায় — `.pipe()`-এর চেয়ে পছন্দ করুন।
- Internal buffer ভরে গেলে `write()` `false` দেয়। হাতে write loop-এ আরও লেখার আগে `drain`-এর অপেক্ষা করুন।
- `highWaterMark` buffer আকার ঠিক করে (binary-তে ডিফল্ট ১৬ KB, object mode-এ ১৬ object)।
- `for await (const chunk of readable)` সবচেয়ে পরিষ্কার consumer আর backpressure স্বয়ংক্রিয়ভাবে সামলায়।
- File upload/download, বড় CSV/JSON export, log shipping, proxy-তে stream। Multi-GB ফাইল memory-তে buffer করবেন না।
- Object mode সুবিধাজনক কিন্তু memory আর CPU খায়; batch আকার সীমিত করুন।
- অনেক HTTP সমস্যা error বা aborted client না সামলে pipe করা থেকে আসে। `aborted`/`error` শুনুন আর resource destroy করুন।

**Scenario — "বড় report export-এ memory spike":**
1. Code এক বিশাল array/string বানায় বা buffered ডাটায় `.then` করে।
2. DB cursor থেকে Readable stream, row format করা Transform, আর response-এ `pipeline`।
3. `Content-Type`/`Content-Disposition` দিন, client disconnect-এ query থামান।
4. বড় dataset দিয়ে টেস্ট করুন আর RSS সমান থাকতে দেখুন।

![অ্যানিমেশন: প্রশ্ন ৫. Stream আর backpressure কীভাবে কাজ করে?](../images/anim-bn-sec-08-7.svg)

---

## প্রশ্ন ৬. cluster বনাম worker_threads বনাম child_process — কখন কোনটি?

| Tool | যা দেয় | ব্যবহার |
|------|--------|---------|
| `cluster` | এক server port শেয়ার করা কয়েক process | অনেক CPU core-এ HTTP scale |
| `worker_threads` | এক process-এর ভেতরে message passing সহ thread | একই service-এ CPU-heavy JS |
| `child_process` | আলাদা OS process (`fork`, `spawn`) | External binary বা isolated job |

**বিস্তারিত:**
- `cluster` connection round-robin-এ ভাগ করে (`SCHED_NONE` না হলে)। প্রতি worker-এর নিজের memory, event loop, shared state নেই। Session Redis বা sticky session-এ।
- Container-এ একাধিক replica চালানো সাধারণত `cluster`-এর চেয়ে ভালো; orchestrator scale আর restart করে।
- `worker_threads` start খরচ ছোট কিন্তু ফ্রি নয়; প্রতি request-এ এক worker নয়, pool (piscina)।
- Worker সাধারণ JS object শেয়ার করতে পারে না; `postMessage`, transferable `ArrayBuffer`, বা `SharedArrayBuffer`।
- `child_process.fork` IPC channel সহ আরেক Node process; worker thread-এর চেয়ে ভারী।

![অ্যানিমেশন: প্রশ্ন ৬. cluster বনাম worker_threads বনাম child_process — কখন কোনটি?](../images/anim-bn-sec-08-8.svg)

---

## প্রশ্ন ৭. Express/Fastify/Nest-এ middleware আর error handling কীভাবে?

**ছোট উত্তর:** Middleware হলো `(req, res, next)` function-এর chain। Error handler-এ পৌঁছাতে `next(err)`। Error handler শেষে register করুন। Boundary-তে input validate করুন।

**বিস্তারিত:**
- ক্রম গুরুত্বপূর্ণ: logging/metrics → security header → body parser (size limit সহ) → auth → validation → route → 404 → error handler।
- Express 4 async handler-এর rejected promise নিজে ধরে না। `asyncHandler` দিয়ে মুড়ুন বা Express 5, যা rejected promise error middleware-এ পাঠায়।
- Error handler signature-এ ৪ argument: `(err, req, res, next)`। পরিচিত error-কে status code-এ map করুন; client-কে stack trace বা SQL error কখনো নয়।
- কেন্দ্রীয় error model: typed application error (NotFound, Validation, Conflict), `code` field, সামঞ্জস্যপূর্ণ JSON আকার।
- Schema validator (Zod, Joi, class-validator) দিয়ে param, body, startup-এ env var validate করুন।
- Security baseline: `helmet`, CORS allowlist, rate limiting, body size limit, `express.json({ limit: '1mb' })`, `eval` এড়ান, parameterized query, `npm audit`/lockfile review।
- `X-Powered-By` বন্ধ, HTTPS, secure cookie flag।

![অ্যানিমেশন: প্রশ্ন ৭. Express/Fastify/Nest-এ middleware আর error handling কীভাবে?](../images/anim-bn-sec-08-9.svg)

---

## প্রশ্ন ৮. Node API-তে auth, session আর security কীভাবে?

**ছোট উত্তর:** প্রমাণিত library আর standard ব্যবহার করুন। Password bcrypt/argon2 দিয়ে hash। স্বল্প আয়ুর access token + refresh token, বা Redis-এ server session। প্রতিটি request-এ সার্ভারে authorization প্রয়োগ করুন।

**বিস্তারিত:**
- **Password:** সঠিক cost সহ `argon2` বা `bcrypt`। Crypto নিজে বানাবেন না।
- **JWT:** stateless, কিন্তু revoke কঠিন। Access token ছোট (মিনিট)। Refresh token নিরাপদে রাখুন (httpOnly, Secure, SameSite cookie) rotation আর reuse detection সহ। `alg`, `iss`, `aud`, `exp` যাচাই। Client-এর `role` কখনো বিশ্বাস করবেন না।
- **Session:** Redis-এ server-side session, cookie-তে `httpOnly`, `Secure`, `SameSite=Lax/Strict`। Revoke সহজ।
- **Authorization:** প্রতি resource-এ ownership আর role দেখুন। IDOR এড়ান (access না দেখে user-supplied ID ব্যবহার)।
- **Injection:** ORM/query parameter, কখনো SQL string concatenate নয়। Output escape।
- **Dependency:** lockfile, `npm audit`, ন্যূনতম package, supply-chain script দেখুন। অজানা package install এড়ান।
- **Prototype pollution:** user input-এ `__proto__`, `constructor`, `prototype` key বাতিল করুন বা `Object.create(null)`/Map।
- Login আর দামি endpoint rate limit করুন। Auth failure request ID সহ log করুন।

![অ্যানিমেশন: প্রশ্ন ৮. Node API-তে auth, session আর security কীভাবে?](../images/anim-bn-sec-08-10.svg)

---

## প্রশ্ন ৯. Node-এ memory leak আর high CPU কীভাবে diagnose করবেন?

**ছোট উত্তর:** Heap snapshot নিয়ে তুলনা করুন, বা `--cpu-prof`/`clinic` দিয়ে CPU profile। Event loop lag আর GC দেখুন। সাধারণ leak: global cache, বাড়ন্ত array/map, কখনো না সরানো listener, request ডাটা ধরা closure।

**বিস্তারিত:**
- Heap snapshot: `node --inspect`, Chrome DevTools, load-এ ৫ মিনিট ব্যবধানে দুটি snapshot নিয়ে retained size তুলনা।
- `process.memoryUsage()` RSS বনাম heapUsed: heap সমান রেখে RSS বাড়া Buffer বা native memory।
- CPU: `--cpu-prof` flame graph, `perf`, বা `clinic flame`। Sync hot function খুঁজুন।
- Event loop lag: `perf_hooks.monitorEventLoopDelay` histogram।
- Leak কারণ:
  - অসীম Map/array cache → LRU + TTL।
  - প্রতি request-এ event listener → close-এ সরান।
  - বড় payload ধরা closure বা timer।
  - অসীম concurrent promise/queue।
  - Native addon leak।
- ঠিক করে soak test দিয়ে যাচাই: ঘণ্টার পর ঘণ্টা load চালিয়ে GC-র পরে heap baseline-এ ফেরে কি না দেখুন।

![অ্যানিমেশন: প্রশ্ন ৯. Node-এ memory leak আর high CPU কীভাবে diagnose করবেন?](../images/anim-bn-sec-08-11.svg)

---

## প্রশ্ন ১০. Scenario: production-এ Node API 502/504 দিচ্ছে। ধাপে ধাপে বলুন।

**উত্তরের গঠন:**
1. 502 মানে proxy Node থেকে বৈধ response পায়নি। 504 মানে Node খুব সময় নিয়েছে।
2. Process health দেখুন: অ্যাপ চলছে, restart হচ্ছে, না OOM-killed? `dmesg`, container event, exit code 137।
3. Log-এ uncaught exception / unhandled rejection দেখুন।
4. Incident-এর আশপাশে event loop lag আর CPU দেখুন। ব্লক হওয়া loop proxy-র কাছে timeout দেখায়।
5. Downstream call দেখুন: DB pool শেষ, timeout ছাড়া external API ঝুলছে।
6. তাৎক্ষণিক প্রশমন: restart, scale out, শেষ deploy rollback, অ্যাপ শুধু ধীর হলে তবেই proxy timeout বাড়ান।
7. মূল কারণ ও প্রতিরোধ: সব জায়গায় timeout, pool sizing, event loop lag metric, memory limit + alert, SIGTERM-এ graceful shutdown (`server.close()` তারপর exit)।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: production-এ Node API 502/504 দিচ্ছে। ধাপে ধাপে বলুন।](../images/anim-bn-sec-08-12.svg)

---

## প্রশ্ন ১১. Node.js অ্যাপে secret আর config নিরাপদে কীভাবে রাখবেন?

**ছোট উত্তর:** Startup-এ env var থেকে config লোড করুন, একবার validate করুন, production-এ secret manager থেকে secret নিন। `.env` কখনো commit নয়, key hard-code নয়, log নয়।

**বিস্তারিত:**
- Boot-এ schema (যেমন `zod` বা `envalid`) দিয়ে config validate করুন। দরকারি var না থাকলে দ্রুত fail।
- `.env` `.gitignore`-এ। `.env.example` শুধু নাম সহ commit করুন, আসল মান ছাড়া।
- Production-এ platform-এর secret store (AWS Secrets Manager, Vault) থেকে runtime-এ inject।
- প্রতি environment-এ আলাদা config (dev, staging, prod)। Prod key dev-এ শেয়ার করবেন না।
- নির্দিষ্ট সময়ে আর ফাঁসের পরে secret rotate করুন। Rotation-এ দুটি সক্রিয় key সমর্থন করুন।
- Log আর error report-এ secret redact করুন (`authorization`, cookie, token)।
- মনে রাখুন: client bundle-এর config public। `NEXT_PUBLIC_*`-এ যা আছে ব্রাউজারে যায়।

![অ্যানিমেশন: প্রশ্ন ১১. Node.js অ্যাপে secret আর config নিরাপদে কীভাবে রাখবেন?](../images/anim-bn-sec-08-13.svg)

---

## প্রশ্ন ১২. npm versioning কীভাবে কাজ করে, dependencies আর devDependencies-এর পার্থক্য?

**ছোট উত্তর:** Package semantic versioning ব্যবহার করে: `MAJOR.MINOR.PATCH`। `dependencies` runtime-এ দরকার। `devDependencies` শুধু build আর test-এ। `package-lock.json` commit করুন, যাতে প্রতি install একই হয়।

**উদাহরণ:**
```json
{
  "dependencies": { "express": "^4.19.2" },
  "devDependencies": { "jest": "^29.7.0" }
}
```
- `npm ci` lock file থেকে ঠিক version install করে। CI-তে ব্যবহার করুন।
- `npm ci --omit=dev` production image-এ শুধু runtime dependency install করে।

**বিস্তারিত:**
- `^4.19.2` যেকোনো `4.x.x`। `~4.19.2` যেকোনো `4.19.x`। Exact version শুধু সেই version।
- `MAJOR` পরিবর্তন code ভাঙতে পারে। Upgrade-এর আগে changelog পড়ুন।
- `npm audit`, Dependabot, বা Renovate পরিচিত দুর্বলতা খুঁজে ঠিক করতে সাহায্য করে।
- Transitive dependency-র নিরাপদ version জোর করতে `package.json`-এ `overrides`।
- অ্যাপে lock file ঐচ্ছিক নয়। Machine আর CI জুড়ে build পুনরাবৃত্তিযোগ্য রাখে।

![অ্যানিমেশন: প্রশ্ন ১২. npm versioning কীভাবে কাজ করে, dependencies আর devDependencies-এর পার](../images/anim-bn-sec-08-14.svg)

---

## প্রশ্ন ১৩. CORS কী, Express API-তে কীভাবে সামলাবেন?

**ছোট উত্তর:** CORS ব্রাউজারের নিয়ম। Server অনুমতি না দিলে এক origin-এর পাতা অন্য origin-এর response পড়তে ব্লক করে। Server preflight `OPTIONS` request-এর উত্তর দেয় আর `Access-Control-Allow-Origin` ও সম্পর্কিত header পাঠায়।

**উদাহরণ:**
```js
const cors = require("cors");
app.use(cors({
  origin: "https://app.example.com",
  credentials: true,
}));
```

**বিস্তারিত:**
- Origin = scheme + host + port। `http://localhost:3000` আর `http://localhost:4000` আলাদা origin।
- সরল GET preflight এড়াতে পারে। JSON body, custom header, PUT, DELETE preflight ঘটায়।
- Cookie (`credentials: true`) থাকলে server একটি নির্দিষ্ট origin পাঠাবে, `*` নয়।
- CORS শুধু ব্রাউজার রক্ষা করে। Script আর server তখনো API ডাকতে পারে, তাই auth লাগবে।
- Error প্রায়ই ব্রাউজার console-এ "blocked by CORS policy" দেখায়, দৃশ্যমান status code ছাড়া।
- অনুমোদিত origin তালিকা স্পষ্ট রাখুন। Production-এ প্রতিটি origin reflect করবেন না।

![অ্যানিমেশন: প্রশ্ন ১৩. CORS কী, Express API-তে কীভাবে সামলাবেন?](../images/anim-bn-sec-08-15.svg)

---

## প্রশ্ন ১৪. Node.js-এ Buffer কী?

**ছোট উত্তর:** `Buffer` কাঁচা byte-এর নির্দিষ্ট আকারের block। Node stream, file, socket, আর image বা network protocol-এর মতো binary ডাটায় buffer ব্যবহার করে। এটি JavaScript array নয়, resize করা যায় না।

**উদাহরণ:**
```js
const buf = Buffer.from("hello", "utf8");
buf.toString("utf8");   // "hello"
buf.length;              // 5

const out = Buffer.alloc(4);
buf.copy(out, 0, 0, 4);
```

**বিস্তারিত:**
- `Buffer.from` string, array, বা অন্য buffer থেকে বানায়। `Buffer.alloc` শূন্য ভরা buffer বানায়।
- `Buffer.allocUnsafe` দ্রুত কিন্তু পুরোনো memory থাকতে পারে। ভরার আগে কখনো পাঠাবেন না।
- String আর buffer-এর মধ্যে বদলাতে সবসময় encoding দিন।
- Buffer memory V8 heap-এর বাইরে। Heap snapshot দেখাতে পারে না। `process.memoryUsage()` দেখুন।
- Stream-এর chunk জোড়াতে `Buffer.concat`।
- Binary protocol-এ `DataView` বা typed array হাতে byte হিসাবের চেয়ে পরিষ্কার।

![অ্যানিমেশন: প্রশ্ন ১৪. Node.js-এ Buffer কী?](../images/anim-bn-sec-08-16.svg)

---

## প্রশ্ন ১৫. Node-এর built-in http module দিয়ে সরল HTTP server কীভাবে?

**ছোট উত্তর:** Handler সহ `http.createServer` ডাকুন। Method আর URL দেখুন, status আর header লিখুন, body সহ `res.end()`। ছোট server বা শেখার জন্য framework লাগে না।

**উদাহরণ:**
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

**বিস্তারিত:**
- `req` body-র readable stream। `res` reply-র writable stream।
- এখানে routing, parsing, validation হাতে। Express-এর মতো framework এসব tool যোগ করে।
- Size limit সহ chunk-এ request body পড়ুন। `Content-Length` অন্ধভাবে বিশ্বাস করবেন না।
- প্রতিটি response-এ status code আর `Content-Type` দিন।
- Production-এ request timeout, graceful shutdown, error handling দরকার।
- টেস্টে port 0-এ start করুন আর test-এর পরে server বন্ধ করুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Node-এর built-in http module দিয়ে সরল HTTP server কীভাবে?](../images/anim-bn-sec-08-17.svg)

---

## প্রশ্ন ১৬. process.nextTick, setImmediate আর setTimeout-এর পার্থক্য?

**ছোট উত্তর:** `process.nextTick` বর্তমান কাজের পরে, promise callback-এর আগে চলে। `setImmediate` I/O polling-এর পরে check phase-এ চলে। `setTimeout(fn, 0)` timers phase-এ, ন্যূনতম delay সহ চলে।

**উদাহরণ:**
```js
setTimeout(() => console.log("timeout"), 0);
setImmediate(() => console.log("immediate"));
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
// sync, nextTick, promise, then timeout/immediate (order of last two varies)
```

**বিস্তারিত:**
- nextTick queue promise microtask queue-র আগে চলে, দুটোই timer-এর আগে।
- Recursive `nextTick` event loop starvation করে I/O ব্লক করতে পারে। I/O ছাড়তে `setImmediate`।
- `setTimeout(fn, 0)` প্রায় ১ ms-এ clamp হয়, আর `setImmediate`-এর সাথে ক্রম context-নির্ভর।
- `queueMicrotask` Node-specific আচরণ ছাড়া microtask queue-তে callback যোগ করে।
- সঠিকতার জন্য সূক্ষ্ম timer ক্রমে নির্ভর করবেন না। স্পষ্ট sequencing বা promise।

![অ্যানিমেশন: প্রশ্ন ১৬. process.nextTick, setImmediate আর setTimeout-এর পার্থক্য?](../images/anim-bn-sec-08-18.svg)

---

## প্রশ্ন ১৭. Node.js-এ log কীভাবে করবেন?

**ছোট উত্তর:** অনেক `console.log`-এর বদলে pino বা winston-এর মতো structured logger। প্রতি event-এ এক লাইন: level, সময়, request ID, route, status, duration। Password, token, বা পূর্ণ request body কখনো নয়।

**উদাহরণ:**
```js
const pino = require("pino");
const log = pino({ level: process.env.LOG_LEVEL || "info" });

log.info({ reqId, route: "/orders", status: 200, ms: 12 }, "request done");
log.error({ err }, "order failed");
```

**বিস্তারিত:**
- Boundary-তে log করুন: আসা request, বেরিয়ে যাওয়া call, error, shutdown।
- প্রতি request-এ child logger, যাতে প্রতিটি লাইনে request ID থাকে।
- `authorization` আর `cookie`-র মতো header redact করুন।
- Error stack সহ log করুন, কিন্তু secret বা user ডাটা নয়।
- Production-এ JSON, local development-এ পড়ার মতো output।
- Container-এ stdout-এ log করুন। ধীর sync file write দিয়ে event loop ব্লক করবেন না।
- প্রতি environment-এ log level ঠিক করুন আর log searchable রাখুন।

![অ্যানিমেশন: প্রশ্ন ১৭. Node.js-এ log কীভাবে করবেন?](../images/anim-bn-sec-08-19.svg)

---

## প্রশ্ন ১৮. fetch আর অন্য HTTP call-এ timeout কীভাবে দেবেন?

**ছোট উত্তর:** `fetch`-এর ডিফল্ট timeout নেই। ধীর request বাতিল করতে `AbortController` বা `AbortSignal.timeout(ms)`। Signal fetch আর cancellation সমর্থন করা অন্য async কাজে পাঠান।

**উদাহরণ:**
```js
const res = await fetch(url, { signal: AbortSignal.timeout(3000) });

// cancel when a user leaves the page too
const controller = new AbortController();
req.on("close", () => controller.abort());
const res2 = await fetch(url, { signal: controller.signal });
```

**বিস্তারিত:**
- অন্য service-তে প্রতিটি call-এ timeout দরকার। ঝুলে থাকা call memory আর socket ধরে রাখে।
- Abort error network error থেকে আলাদা ধরুন। অর্থ আলাদা।
- Timeout-এ শুধু safe বা idempotent request retry করুন, backoff আর jitter সহ।
- Request-এর signal downstream call-এ পাঠান, যাতে cancellation প্রবাহিত হয়।
- Driver signal সমর্থন করলে DB query-ও abort করুন।
- লম্বা request-এ প্রতি call নয়, পুরো request-এর timeout budget দিন।

![অ্যানিমেশন: প্রশ্ন ১৮. fetch আর অন্য HTTP call-এ timeout কীভাবে দেবেন?](../images/anim-bn-sec-08-20.svg)

---

## প্রশ্ন ১৯. Node.js server-এ graceful shutdown কীভাবে?

**ছোট উত্তর:** SIGTERM বা SIGINT-এ নতুন connection নেওয়া বন্ধ, চলমান request শেষ, DB আর cache connection বন্ধ, তারপর exit। Force-exit deadline দিন। Orchestrator SIGKILL-এর আগে SIGTERM পাঠায়।

**উদাহরণ:**
```js
process.on("SIGTERM", () => {
  server.close(async () => {
    await db.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
});
```

**বিস্তারিত:**
- `server.close()` নতুন connection থামায়। Keep-alive connection দেরি করাতে পারে, তাই idle socket বন্ধ করুন।
- আগে readiness fail করুন, যাতে load balancer নতুন traffic না পাঠায়।
- Force-exit timer orchestrator kill timeout-এর চেয়ে ছোট হতে হবে।
- Resource একবার বন্ধ করুন। Cleanup দুবার চলা থেকে রক্ষা করুন।
- Shutdown আর cleanup ব্যর্থতা log করুন।
- SIGTERM কখনো ignore করবেন না। প্রতি deploy hard kill হয়ে যায়।
- চলমান request দিয়ে shutdown পথ টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৯. Node.js server-এ graceful shutdown কীভাবে?](../images/anim-bn-sec-08-21.svg)

---

## প্রশ্ন ২০. Node.js API-তে input কীভাবে validate করবেন?

**ছোট উত্তর:** Boundary-তে প্রতিটি external input validate আর parse করুন: body, query, param, header। zod বা joi-র মতো schema library। খারাপ type আগেই বাতিল করুন, validation business logic থেকে আলাদা রাখুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- TypeScript type runtime-এ মুছে যায়। HTTP, file, queue থেকে আসল input validate করুন।
- স্পষ্ট field error সহ `400` বা `422`।
- Field-এর নিরাপদ allowlist বাছুন। `req.body` সরাসরি update-এ পাঠাবেন না।
- String length, number range, enum value, array আকার দেখুন।
- Pagination limit-এ query param-ও validate করুন।
- Edge-এ validate করুন আর domain check service layer-এ রাখুন।

![অ্যানিমেশন: প্রশ্ন ২০. Node.js API-তে input কীভাবে validate করবেন?](../images/anim-bn-sec-08-22.svg)

---

## প্রশ্ন ২১. Node.js API কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Test runner (Jest, Vitest, বা `node:test`) আর supertest দিয়ে HTTP layer দিয়ে টেস্ট করুন। Port listen না করে Express app import করুন। Test database ব্যবহার করুন আর শুধু external service mock করুন।

**উদাহরণ:**
```js
const request = require("supertest");
const app = require("../app");

test("GET /health returns 200", async () => {
  const res = await request(app).get("/health");
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ ok: true });
});
```

**বিস্তারিত:**
- `app.js`-কে `server.js` থেকে আলাদা রাখুন। Test app import করে; production server start করে।
- সফলতা, validation error, auth failure, not-found, আর একটি আসল dependency failure টেস্ট করুন।
- Test database বা প্রতি test-এ transaction rollback।
- `afterAll`-এ DB pool আর server বন্ধ করুন, যাতে runner পরিষ্কার exit করে।
- টেস্টে আসল third-party API ডাকবেন না। Fake বা interceptor।
- প্রতি test-এ এক behavior। ব্যর্থ test বলে দেবে কী ভেঙেছে।

![অ্যানিমেশন: প্রশ্ন ২১. Node.js API কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-08-23.svg)

---

## প্রশ্ন ২২. EventEmitter কী, কীভাবে কাজ করে?

**ছোট উত্তর:** `EventEmitter` এক process-এর জন্য Node-এর built-in event helper। `emit(name, data)` ডাকলে registered listener ক্রমে চলে। অ্যাপের অংশ decouple করতে কাজে লাগে, কিন্তু listener leak করলে সহজে ভাঙে।

**উদাহরণ:**
```js
const { EventEmitter } = require("node:events");
const bus = new EventEmitter();

bus.on("order.paid", (order) => console.log("send email", order.id));
bus.once("order.paid", (order) => console.log("first payment only", order.id));

bus.emit("order.paid", { id: 7 });
```

**বিস্তারিত:**
- `emit`-এ listener sync চলে। ধীর কাজ event loop ব্লক করে; queue-তে পাঠান।
- `once()` প্রথম call-এর পরে নিজেকে সরায়। `off()` listener সরায়।
- Close আর disconnect-এ listener সরালে memory leak আর max-listeners warning এড়ায়।
- Listener ছাড়া `error` event throw করে process crash করতে পারে।
- EventEmitter শুধু in-process। অন্য service-এ Kafka, Redis, বা broker।
- আসল event-এ transaction + outbox মেলান। DB commit-এর আগে emit করবেন না।

![অ্যানিমেশন: প্রশ্ন ২২. EventEmitter কী, কীভাবে কাজ করে?](../images/anim-bn-sec-08-24.svg)

---

## প্রশ্ন ২৩. peerDependencies কী, কখন ব্যবহার করবেন?

**ছোট উত্তর:** `dependencies` package-এর user-দের জন্য install হয়। `devDependencies` শুধু development আর test-এ। `peerDependencies` host project-কে package দিতে বলে, যেমন component library-র জন্য React। npm v7+ peer স্বয়ংক্রিয়ভাবে install করে।

**উদাহরণ:**
```json
{
  "name": "my-react-button",
  "peerDependencies": { "react": ">=18" },
  "devDependencies": { "react": "^18.3.0" }
}
```

**বিস্তারিত:**
- Plugin core library-কে peer ঘোষণা করে, যাতে অ্যাপে এক শেয়ার করা কপি থাকে।
- React বা core library-র দুটি আলাদা কপি অদ্ভুত বাগ বানায়।
- Local dev আর test-এর জন্য peer package `devDependencies`-এও দিন।
- Peer optional করতে `peerDependenciesMeta`।
- Missing বা invalid peer দেখতে `npm ls`।
- অ্যাপে সাধারণত `dependencies`। Library আর plugin host framework-এ peer।
- Conflicting peer warning বা error দেয়। Ignore না করে version ঠিক করুন।

![অ্যানিমেশন: প্রশ্ন ২৩. peerDependencies কী, কখন ব্যবহার করবেন?](../images/anim-bn-sec-08-25.svg)

---

## প্রশ্ন ২৪. Node.js API-তে file upload কীভাবে?

**ছোট উত্তর:** multer-এর মতো library দিয়ে `multipart/form-data` নিন। File size, count, অনুমোদিত type সীমিত করুন। File name বা extension বিশ্বাস করবেন না। Object storage বা code path-এর বাইরে ফোল্ডারে রাখুন।

**উদাহরণ:**
```js
const multer = require("multer");
const upload = multer({ dest: "tmp/", limits: { fileSize: 5 * 1024 * 1024 } });

app.post("/upload", upload.single("file"), (req, res) => {
  res.json({ file: req.file.filename, size: req.file.size });
});
```

**বিস্তারিত:**
- শুধু নাম নয়, file byte থেকে আসল content type দেখুন।
- Random file name বানান। ইউজারের path সরাসরি ব্যবহার করবেন না।
- Express, Nginx, বা API gateway-তেও body আর file limit দিন।
- Production-এ presigned URL দিয়ে সরাসরি S3-তে upload।
- অন্য ইউজার download-এর আগে malware scan করুন।
- Main domain থেকে user-uploaded HTML কখনো serve করবেন না।
- Temp ফাইল আর ব্যর্থ upload পরিষ্কার করুন।

![অ্যানিমেশন: প্রশ্ন ২৪. Node.js API-তে file upload কীভাবে?](../images/anim-bn-sec-08-26.svg)

---

## প্রশ্ন ২৫. fs-এর sync, callback আর promise API-র পার্থক্য?

**ছোট উত্তর:** Sync `fs` method event loop ব্লক করে। Callback method async কিন্তু পুরোনো রীতি। `fs.promises` async/await দেয় আর server-এ সাধারণ পছন্দ। Sync শুধু startup বা ছোট script-এ।

**উদাহরণ:**
```js
const fs = require("node:fs/promises");

const text = await fs.readFile("config.json", "utf8");
await fs.writeFile("out.txt", "hello\n");
await fs.mkdir("data", { recursive: true });
```

**বিস্তারিত:**
- `fs.readFileSync` disk কাজের সময় server-এর প্রতিটি request থামায়।
- Request handler-এ `fs.promises` আর `await`।
- বড় ফাইলে stream। ১ GB ফাইল memory-তে পড়বেন না।
- স্বাধীন read `Promise.all` দিয়ে parallel।
- `ENOENT` আর permission error স্পষ্ট response দিয়ে সামলান।
- Atomic write-এ একই ফোল্ডারে temp ফাইল লিখে rename করুন।
- একই call-এ callback আর promise API মেশাবেন না। এক রীতি বাছুন।

![অ্যানিমেশন: প্রশ্ন ২৫. fs-এর sync, callback আর promise API-র পার্থক্য?](../images/anim-bn-sec-08-27.svg)

---

## প্রশ্ন ২৬. Express-এ rate limiting কীভাবে যোগ করবেন?

**ছোট উত্তর:** Time window-এ প্রতি key (IP, user, API key) request সীমিত করুন। Middleware আর একাধিক server থাকলে Redis-এর মতো shared store। `Retry-After` আর rate-limit header সহ `429`।

**উদাহরণ:**
```js
const rateLimit = require("express-rate-limit");

app.use("/api", rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
}));
```

**বিস্তারিত:**
- ডিফল্ট memory store per process। কয়েক Node instance প্রত্যেকে পূর্ণ limit দেয়।
- Multi-instance অ্যাপে Redis store।
- Proxy-র পেছনে `app.set("trust proxy", 1)` দিন, যাতে client IP ঠিক থাকে। প্রতিটি forwarded header অন্ধভাবে বিশ্বাস করবেন না।
- Login, signup, OTP, password reset-এ কঠোর limit।
- Logged-in API-তে শুধু IP নয়, user বা API key অনুযায়ী limit।
- Redis ডাউন হলে কী হবে ঠিক করুন: fail open না fail closed।
- সস্তা সুরক্ষায় gateway বা web server-এ মোটা limit।

![অ্যানিমেশন: প্রশ্ন ২৬. Express-এ rate limiting কীভাবে যোগ করবেন?](../images/anim-bn-sec-08-28.svg)

---

## প্রশ্ন ২৭. Node.js-এ WebSocket কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** WebSocket real-time ডাটায় এক দীর্ঘ দুইমুখী connection রাখে। সরল server-এ `ws` library, বা reconnect, room, fallback-এ Socket.IO। Handshake-এ authenticate করুন, প্রতিটি message validate করুন, scaling পরিকল্পনা করুন।

**উদাহরণ:**
```js
const { WebSocketServer } = require("ws");

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (ws, req) => {
  ws.on("message", (msg) => ws.send("echo: " + msg));
});
```

**বিস্তারিত:**
- WebSocket connection stateful। একাধিক server-এ sticky session বা shared pub/sub layer।
- Socket.IO Redis adapter দিয়ে node জুড়ে scale করে।
- মৃত connection সরাতে ping/pong heartbeat।
- Connect-এ auth দেখুন। প্রথম message থেকে user id নেবেন না।
- Message আকার আর আকার validate করুন। Chatty client rate limit করুন।
- Close আর error event শুনে subscription পরিষ্কার করুন।
- একমুখী update-এ Server-Sent Events বা polling সরল হতে পারে।

![অ্যানিমেশন: প্রশ্ন ২৭. Node.js-এ WebSocket কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-08-29.svg)

---

## প্রশ্ন ২৮. Node.js-এ scheduled job কীভাবে চালাবেন?

**ছোট উত্তর:** `node-cron` বা `setInterval` এক process-এ চলে, কিন্তু process-এর সাথে মরে আর প্রতি replica-তে repeat হয়। নির্ভরযোগ্য job-এ BullMQ-র repeatable job, বা Kubernetes CronJob-এর মতো platform scheduler। প্রতিটি job idempotent করুন আর ব্যর্থতায় alert দিন।

**উদাহরণ:**
```js
const cron = require("node-cron");

cron.schedule("0 2 * * *", async () => {
  await sendDailyReport();
}, { timezone: "UTC" });
```

**বিস্তারিত:**
- Job interval-এর চেয়ে বেশি চললে `setInterval` overlap করতে পারে। Guard দিন।
- তিন API replica-তে in-process cron তিনবার চলে। Lock বা এক scheduler।
- Queue retry, backoff, ব্যর্থ job-এর visibility দেয়।
- Job দুবার চলা নিরাপদ হতে হবে। Idempotency key বা status check।
- Timezone ইচ্ছা করে দিন। Local time + DST miss বা double run ঘটায়।
- লম্বা job worker process-এ, web server-এ নয়।
- শেষ সফল সময় মনিটর করুন আর job দেরি বা ব্যর্থ হলে alert।

![অ্যানিমেশন: প্রশ্ন ২৮. Node.js-এ scheduled job কীভাবে চালাবেন?](../images/anim-bn-sec-08-30.svg)

---

## প্রশ্ন ২৯. `==` আর `===`-এর পার্থক্য?

**ছোট উত্তর:** `==` তুলনার আগে type বদলায়। `"5" == 5` true। `===` কোনো conversion ছাড়া মান আর type দেখে। `"5" === 5` false। ডিফল্টে `===` আর `!==`।

**উদাহরণ:**
```js
"5" == 5            // true   (string converted to number)
"5" === 5           // false  (different types)
0 == false          // true
0 === false         // false
null == undefined   // true
null === undefined  // false
NaN === NaN         // false  (use Number.isNaN)
```

**বিস্তারিত:**
- `==`-এ অনেক conversion নিয়ম। মনে রাখা কঠিন আর বাগ ঘটায়।
- `===` predictable, তাই code review সহজ।
- `Object.is` `NaN` আর `-0`-এ `===` থেকে আলাদা। খুব কম দরকার।
- `eqeqeq` নিয়মের linter `===` বাধ্যতামূলক করে।
- `x == null` পরিচিত shortcut, যা `null` আর `undefined` দুটোই মেলায়। ইচ্ছা করে তবেই।
- Object আর array দুটি operator-এ reference দিয়ে তুলনা করে। দেখতে সমান দুটি array সমান নয়।

![অ্যানিমেশন: প্রশ্ন ২৯. == আর ===-এর পার্থক্য?](../images/anim-bn-sec-08-31.svg)

---

## প্রশ্ন ৩০. null আর undefined-এর পার্থক্য?

**ছোট উত্তর:** `undefined` মানে "মান দেওয়া হয়নি": অনুপস্থিত property, unset variable, বা return ছাড়া function। `null` ডেভেলপার ইচ্ছা করে দেওয়া খালি মান। দুটোই falsy।

**উদাহরণ:**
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

**বিস্তারিত:**
- JSON-এ `null` আছে, `undefined` নেই। `JSON.stringify({ a: undefined })` key বাদ দেয়।
- Argument ছাড়া function parameter `undefined`। Default parameter `undefined` বদলায়, `null` নয়।
- `??` (nullish coalescing) শুধু `null` আর `undefined`-এ fallback। `||` প্রতিটি falsy মানে।
- `return` ছাড়া function `undefined` দেয়।
- API-তে এক নিয়ম বাছুন: "জানা খালি"-তে `null`, "সেট করা হয়নি"-তে field বাদ।
- ভুল করে দরকারি মানে `undefined` পাঠাবেন না। Boundary-তে input validate করুন।

![অ্যানিমেশন: প্রশ্ন ৩০. null আর undefined-এর পার্থক্য?](../images/anim-bn-sec-08-32.svg)

---

## প্রশ্ন ৩১. var, let আর const-এর পার্থক্য?

**ছোট উত্তর:** `var` function-scoped আর hoisted। নতুন code-এ এড়ান। `let` block-scoped আর বদলানো যায়। `const` block-scoped আর আবার assign করা যায় না। `const` object-এর ভেতর বদলানো যায়।

**উদাহরণ:**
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

**বিস্তারিত:**
- `var` declaration hoist হয় আর function-এর শুরুতে `undefined` হয়।
- `let` আর `const` নিজের লাইনের আগে "temporal dead zone"-এ থাকে। আগে পড়লে throw।
- ডিফল্টে `const`, মান বদলালে `let`, `var` শুধু পুরোনো code-এ।
- Block scope loop আর conditional-এ মানায়। Variable বাইরে leak ঠেকায়।
- `const` শুধু নাম লক করে। অগভীর read-only object-এ `Object.freeze()`।
- CommonJS-এ top-level `var` module-scoped। ESM-এ top-level `let` আর `const` module-scoped।

![অ্যানিমেশন: প্রশ্ন ৩১. var, let আর const-এর পার্থক্য?](../images/anim-bn-sec-08-33.svg)

---

## প্রশ্ন ৩২. call, apply আর bind-এর পার্থক্য?

**ছোট উত্তর:** তিনটিই function-এর `this` মান ঠিক করে। `call` এখনই argument তালিকা দিয়ে চালায়। `apply` এখনই argument array দিয়ে চালায়। `bind` `this` স্থির করা নতুন function দেয়, পরে ডাকা যায়।

**উদাহরণ:**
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

**বিস্তারিত:**
- Arrow function `this` উপেক্ষা করে। `call`, `apply`, `bind` তাদের `this` সেট করতে পারে না।
- `bind` নতুন function বানায়। Hot loop-এ ডাকবেন না।
- Bound `this` পরে বদলানো যায় না। কিছু argument আগেই স্থির করা যায়।
- `apply` spread argument-এর পুরোনো রীতি। আধুনিক code `Math.max(...arr)`।
- Method callback হিসেবে পাঠালে `bind` `this` রাখে। Event handler-এ দরকারি।
- Callback হিসেবে class method-এ constructor-এ bind করুন বা arrow-function field।
- নতুন code-এ সরল function পরিষ্কার হলে method ধার করতে `call`/`apply` নয়।

![অ্যানিমেশন: প্রশ্ন ৩২. call, apply আর bind-এর পার্থক্য?](../images/anim-bn-sec-08-34.svg)

---

## প্রশ্ন ৩৩. map() আর forEach()-এর পার্থক্য?

**ছোট উত্তর:** `map()` callback-এর ফল থেকে একই দৈর্ঘ্যের নতুন array দেয়। `forEach()` `undefined` দেয় আর শুধু logging-এর মতো side effect-এ। বদলানো মান দরকার হলে `map()`।

**উদাহরণ:**
```js
const nums = [1, 2, 3];
const doubled = nums.map(n => n * 2);   // [2, 4, 6]
const out = nums.forEach(n => console.log(n)); // logs; out is undefined
```

**বিস্তারিত:**
- `map()` `filter()` আর `reduce()`-র সাথে chain করা যায়। `forEach` নয়।
- কোনোটিই আগে থামে না। আগে থামতে `some`, `every`, বা `find`।
- `forEach` async callback-এর promise উপেক্ষা করে। `await` করা যায় না। `for...of` + `await`, বা `map` + `Promise.all`।
- `map()`-এর ভেতরে source array বদলাবেন না।
- Callback `(value, index, array)` পায়।
- `forEach` শুধু নাম side effect দেখালে, যেমন `saveAll`।

![অ্যানিমেশন: প্রশ্ন ৩৩. map() আর forEach()-এর পার্থক্য?](../images/anim-bn-sec-08-35.svg)

---

## প্রশ্ন ৩৪. for...in আর for...of-এর পার্থক্য?

**ছোট উত্তর:** `for...in` property নাম (key) নিয়ে চলে, inherited সহ। `for...of` iterable-এর মান নিয়ে চলে: array, string, Map, Set, generator। Array-তে `for...of`। সাধারণ object-এ `Object.keys` বা `Object.entries`।

**উদাহরণ:**
```js
const arr = ["a", "b"];
for (const i in arr) console.log(i);   // "0", "1" (index strings)
for (const v of arr) console.log(v);   // "a", "b"

const obj = { name: "Ravi", age: 30 };
for (const [key, value] of Object.entries(obj)) {
  console.log(key, value);
}
```

**বিস্তারিত:**
- Array-তে `for...in` ব্যবহার করবেন না। String key দেয় আর inherited property থাকতে পারে।
- `for...of` iterator protocol মেনে চলে। String (code point ধরে), Map, Set, Node stream-এ চলে।
- সাধারণ object iterable নয়। `Object.keys`, `Object.values`, বা `Object.entries` দিয়ে বদলান।
- `for...of` `break`, `continue`, `await`-এ চলে।
- Own property দেখতে `Object.hasOwn(obj, key)`।
- Logic-এ `for...in`-এর ক্রমে নির্ভর করবেন না।

![অ্যানিমেশন: প্রশ্ন ৩৪. for...in আর for...of-এর পার্থক্য?](../images/anim-bn-sec-08-36.svg)

---

## প্রশ্ন ৩৫. Node.js-এ V8 garbage collection কীভাবে কাজ করে?

**ছোট উত্তর:** V8 heap-এ object বানায় আর unreachable object মুক্ত করে। নতুন স্বল্পজীবী object-এ young generation (scavenger GC), দীর্ঘজীবী object-এ old generation (mark-sweep-compact)। GC background thread-এ চলে, কিন্তু main thread-কে অল্প pause করতে পারে।

**উদাহরণ:**
```bash
node --max-old-space-size=1024 app.js   # cap old space at 1024 MB
```
```js
// check memory from code
console.log(process.memoryUsage());
// { rss, heapTotal, heapUsed, external, arrayBuffers }
```

**বিস্তারিত:**
- Root হলো global variable, stack, সক্রিয় closure। কোনো root পৌঁছাতে পারলে object জীবিত।
- নতুন object "new space"-এ শুরু। দুটি half-space পালাক্রমে কপি হয়। বেঁচে যাওয়া object old space-এ যায়।
- Old space ভরে গেলে mark-sweep-compact চলে। এটাই pause হিসেবে দেখা ধীর GC।
- `heapUsed` আপনার object-এর V8 heap। `rss`-এ Buffer আর native memory। Buffer leak `rss`-এ দেখায়, `heapUsed`-এ নয়।
- Memory leak সাধারণত কখনো না যাওয়া reference: global cache, বাড়ন্ত array, ভুলে যাওয়া listener, বা closure ধরা timer।
- 64-bit-এ ডিফল্ট old-space প্রায় ২ GB। বাড়ানো আসল ডাটা চাহিদায় সাহায্য করে, leak-এ নয়।
- `--inspect` আর Chrome DevTools heap snapshot, বা `clinic`/`heapdump` দিয়ে object কী ধরে আছে খুঁজুন।

![অ্যানিমেশন: প্রশ্ন ৩৫. Node.js-এ V8 garbage collection কীভাবে কাজ করে?](../images/anim-bn-sec-08-37.svg)

---

## প্রশ্ন ৩৬. Node.js-এ তারিখ আর timezone কীভাবে সামলাবেন?

**ছোট উত্তর:** Timestamp UTC-তে রাখুন আর পাঠান, সাধারণত ISO 8601 string। Instant-এ `Date`, timezone আর formatting-এ `luxon` বা `dayjs`। ইউজারের timezone setting-এ রাখুন, server-এর নয়। Server-এর local timezone-এ কখনো নির্ভর করবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- `new Date()` সময়ের একটি instant। `new Date("2026-12-17")` (শুধু তারিখ) UTC midnight, আর `new Date(2026, 11, 17)` local time। এতে এক দিন এদিক-ওদিক বাগ হয়।
- `toISOString()` সবসময় UTC। `toString()` server-এর local zone। `toString()` parse করবেন না।
- `Intl.DateTimeFormat` library ছাড়াই timezone-এ format করে। "এই zone-এ দুই মাস যোগ" ধাঁচের date math পারে না।
- Offset ছাড়া timestamp অস্পষ্ট। API input-এ offset বা `Z` বাধ্যতামূলক।
- PostgreSQL `timestamptz` বা UTC-তে timestamp রাখুন, ইউজারের zone আলাদা column-এ।
- DST একটি ঘণ্টা বাদ বা repeat করতে পারে। Job UTC-তে বা নিয়ম বানানো timezone library দিয়ে schedule করুন।
- Server-এ `TZ=UTC` দিন, যাতে log আর ভুল করে local-time code মেলে।

![অ্যানিমেশন: প্রশ্ন ৩৬. Node.js-এ তারিখ আর timezone কীভাবে সামলাবেন?](../images/anim-bn-sec-08-38.svg)

---

## প্রশ্ন ৩৭. Password, token আর encryption-এ crypto module কীভাবে?

**ছোট উত্তর:** Password ধীর, salted algorithm যেমন `scrypt` বা `argon2` দিয়ে hash করুন। Token `crypto.randomBytes()` দিয়ে বানান। Secret `crypto.timingSafeEqual()` দিয়ে তুলনা করুন। ডাটা AES-256-GCM-এর মতো authenticated mode-এ encrypt করুন। Crypto নিজে বানাবেন না, password-এ MD5/SHA-1 নয়।

**উদাহরণ:**
```js
const crypto = require("node:crypto");

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  return salt.toString("hex") + ":" + key.toString("hex");
}

const token = crypto.randomBytes(32).toString("base64url");   // safe token
```

**বিস্তারিত:**
- প্রতি password-এ অনন্য random salt। Salt একটি rainbow table দিয়ে অনেক password ভাঙা থামায়।
- `scryptSync` অল্প সময় event loop ব্লক করে। সেই খরচই উদ্দেশ্য। Request handler-এ async `crypto.scrypt`, cost tune করুন যাতে এক hash প্রায় ১০০–৩০০ ms নেয়।
- `timingSafeEqual`-এ সমান দৈর্ঘ্যের buffer লাগে। দৈর্ঘ্য আলাদা হলে আগে দুটো hash করুন।
- `randomBytes` cryptographically secure। `Math.random()` নয়, token-এ কখনো ব্যবহার করবেন না।
- AES-GCM (বা ChaCha20-Poly1305) গোপনীয়তা আর tamper detection দেয়। IV, auth tag, ciphertext রাখুন। একই key-তে IV কখনো পুনর্ব্যবহার নয়।
- Password-এ শুধু hashing, encryption নয়। মূল password কখনো দরকার নেই।
- Key secret manager বা KMS-এ, code বা repo-তে নয়।

![অ্যানিমেশন: প্রশ্ন ৩৭. Password, token আর encryption-এ crypto module কীভাবে?](../images/anim-bn-sec-08-39.svg)

---

## প্রশ্ন ৩৮. package.json আর package-lock.json-এর পার্থক্য?

**ছোট উত্তর:** `package.json` নাম, script, আর অনুমোদিত dependency version ঘোষণা করে। `package-lock.json` প্রতিটি installed package-এর ঠিক version আর download URL রাখে, indirect সহ। দুটোই commit করুন। CI আর production-এ lockfile যা বলে ঠিক তা install করতে `npm ci`।

**উদাহরণ:**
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

**বিস্তারিত:**
- `^4.19.2` 5.0.0-র নিচে update দেয়। Lockfile ঠিক resolved version pin করে।
- `~4.19.2` শুধু patch update, 4.20.0-র নিচে। Exact version একটি version দেয়।
- `npm ci` আগে `node_modules` মুছে দেয় আর `package.json` আর lockfile না মিললে fail করে।
- `package-lock.json` হাতে edit করবেন না। Conflict `npm install` চালিয়ে commit করে মিটান।
- টিমে lockfile conflict "works on my machine" বাগ ঘটায়। সবসময় lockfile commit করুন।
- `npm audit` lockfile পড়ে দুর্বল package রিপোর্ট করে।
- Library-তে `dependencies`-এ exact pin duplicate install ঘটাতে পারে। সেখানে semver range, নিজের অ্যাপে lockfile।

![অ্যানিমেশন: প্রশ্ন ৩৮. package.json আর package-lock.json-এর পার্থক্য?](../images/anim-bn-sec-08-40.svg)

---

## প্রশ্ন ৩৯. Node API-তে cursor আর offset pagination কীভাবে?

**ছোট উত্তর:** Offset pagination `LIMIT ? OFFSET ?` আর page number ব্যবহার করে। সহজ, কিন্তু গভীর page-এ ধীর আর row সরে যেতে পারে। Cursor pagination স্থির sort key (সাধারণত created_at + id) আর "এই cursor-এর পরে" filter ব্যবহার করে। Infinite scroll-এ স্থির আর দ্রুত।

**উদাহরণ:**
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

**বিস্তারিত:**
- Offset প্রতিটি আগের row-এর কাজ বাদ দেয়, তাই `OFFSET 100000` ধীর। মোট count-ও খরচ যোগ করে।
- Cursor-এ unique tie-breaker দরকার। `created_at`-এ `id` যোগ করুন, যাতে সমান timestamp row বাদ না পড়ে বা repeat না করে।
- Cursor "page 7-এ লাফ" দিতে পারে না। Admin table-এ offset, feed-এ cursor।
- Cursor-কে base64 JSON করুন, যাতে client তার আকারে নির্ভর না করে। Server-এ validate করুন।
- Sort order cursor filter-এর সাথে মিলতে হবে আর `(created_at, id)`-তে index ব্যবহার করতে হবে।
- `limit` সীমিত করুন (যেমন সর্বোচ্চ ১০০)। শেষ page-এ `nextCursor: null`।
- Deletion offset page সরায়। Cursor এড়ায়।

![অ্যানিমেশন: প্রশ্ন ৩৯. Node API-তে cursor আর offset pagination কীভাবে?](../images/anim-bn-sec-08-41.svg)

---

## প্রশ্ন ৪০. POST endpoint idempotent কীভাবে বানাবেন?

**ছোট উত্তর:** প্রতিটি request-এ idempotency key দিন (client থেকে UUID)। Server সেই key-র ফল রাখে। একই key-তে retry প্রথম ফল দেয়, duplicate বানায় না। Database-এ unique constraint দিন, যাতে দুটি concurrent retry দুটোই সফল না হয়।

**উদাহরণ:**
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

**বিস্তারিত:**
- Key insert-এ unique index (`INSERT ... ON CONFLICT DO NOTHING`)। Read-then-write race করতে পারে।
- শুধু id নয়, status code আর response body সেভ করুন। Retry একই উত্তর পাবে।
- Key-তে scope (user বা API key) আর expiry (যেমন ২৪ ঘণ্টা)।
- প্রথম request এখনো চললে `409` দিন বা অপেক্ষা করুন। Side effect দুবার চালাবেন না।
- Payment provider call-ও নিজের idempotency key দিয়ে idempotent করুন।
- Timeout-এর পরে retry-তে একই key। নতুন user action নতুন key।
- `GET`, `PUT`, `DELETE` ডিজাইনে idempotent হওয়া উচিত। যাচাই করুন।

![অ্যানিমেশন: প্রশ্ন ৪০. POST endpoint idempotent কীভাবে বানাবেন?](../images/anim-bn-sec-08-42.svg)

---

## প্রশ্ন ৪১. Exponential backoff আর jitter দিয়ে failed network call কীভাবে retry করবেন?

**ছোট উত্তর:** শুধু সাময়িক ব্যর্থতা retry করুন: timeout, connection error, `429`, আর `5xx` যেখানে operation repeat করা নিরাপদ। প্রতি ব্যর্থতায় বেশি অপেক্ষা (exponential backoff) আর ছোট random যোগ (jitter), যাতে অনেক client একই সময়ে retry না করে। সীমার পরে থামুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `400`, `401`, `403`, `404`, `422` কখনো retry নয়। Request ঠিক করুন।
- `POST` repeat করা নিরাপদ হতে হবে। Idempotency key, বা যোগ করার পরেই retry।
- `429` আর `503`-এ `Retry-After` header মানুন।
- Retry storm সংগ্রামরত service-কে নামিয়ে রাখতে পারে। Jitter retry ছড়ায়, circuit breaker কিছুক্ষণ থামায়।
- `p-retry`-র মতো library আর `AbortController` দিয়ে মোট timeout। Retry request-কে অনন্তকাল ঝুলতে দেবেন না।
- প্রতি retry attempt number আর delay সহ log করুন, metric-এ retry গুনুন।
- Request-এর ভেতরে retry latency বাড়ায়। লম্বা কাজে নিজের retry policy সহ queue।

![অ্যানিমেশন: প্রশ্ন ৪১. Exponential backoff আর jitter দিয়ে failed network call কীভাবে retry ](../images/anim-bn-sec-08-43.svg)

---

## প্রশ্ন ৪২. Node.js-এ pg দিয়ে PostgreSQL connection pool কীভাবে?

**ছোট উত্তর:** পুরো process-এর জন্য এক pool, প্রতি request-এ client নয়। Pool অল্প connection পুনর্ব্যবহার করে। Connection limit আর timeout দিন, pool error সামলান। সবসময় client ছাড়ুন আর parameterized query।

**উদাহরণ:**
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

**বিস্তারিত:**
- একক statement-এ `pool.query()`। Transaction-এ `try/finally`-তে `pool.connect()` আর `client.release()`।
- প্রতি process-এ এক pool। ৪ Node worker আর `max: 10` হলে ৪০ connection। মোট database limit-এর নিচে রাখুন।
- `idleTimeoutMillis` অব্যবহৃত connection বন্ধ করে। `connectionTimeoutMillis` pool ব্যস্ত হলে দ্রুত fail করে।
- Parameterized query (`$1`) SQL injection ঠেকায়। String template দিয়ে SQL কখনো নয়।
- Idle client error-এ `pool.on("error")` শুনুন, নাহলে process crash হতে পারে।
- ব্যস্ত pool-এ queue latency বাড়ায়। Timeout দিন আর pool saturated হলে alert।
- Unique নামের prepared statement pool ফুলাতে পারে। সাধারণ query প্রায়ই ঠিক।

![অ্যানিমেশন: প্রশ্ন ৪২. Node.js-এ pg দিয়ে PostgreSQL connection pool কীভাবে?](../images/anim-bn-sec-08-44.svg)

---

## প্রশ্ন ৪৩. Node.js-এ Redis দিয়ে API response কীভাবে cache করবেন?

**ছোট উত্তর:** Database-এর আগে Redis দেখুন। Miss হলে ফল হিসাব করুন, TTL সহ রাখুন, ফেরত দিন। স্পষ্ট key pattern ব্যবহার করুন আর ডাটা বদলালে key মুছুন বা refresh করুন। User আর permission key-তে না থাকলে per-user ডাটা cache করবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- প্রতিটি key-তে TTL দিন। Expiry ছাড়া cache পুরোনো ডাটা চিরকাল রাখে।
- Write-এ invalidate: update-এর পরে `await redis.del("product:" + id)`, বা key-তে version।
- Cache hit serialize করা সস্তা হতে হবে। বিশাল response আর JSON parse query-র চেয়ে দামি হতে পারে।
- জনপ্রিয় key expire হলে অনেক request একসাথে DB-তে পড়ে — stampede। ছোট lock বা stale-while-revalidate।
- Redis ব্যর্থতা সামলান: log করুন আর DB-তে fallback। পুরো request fail করবেন না।
- Cache lookup-এর আগে auth check। এক ইউজারের cached response অন্যকে কখনো নয়।
- Cache hit/miss metric দিন। কম hit rate মানে TTL বা key design ভুল।

![অ্যানিমেশন: প্রশ্ন ৪৩. Node.js-এ Redis দিয়ে API response কীভাবে cache করবেন?](../images/anim-bn-sec-08-45.svg)

---

## প্রশ্ন ৪৪. BullMQ দিয়ে background job worker কীভাবে?

**ছোট উত্তর:** BullMQ Redis ব্যবহার করে। Producer queue-তে job যোগ করে। আলাদা worker process retry, timeout, concurrency limit সহ job চালায়। API সাথে সাথে ফেরে আর worker email, image resize, বা report-এর মতো ধীর কাজ করে।

**উদাহরণ:**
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

**বিস্তারিত:**
- Redis AOF বা snapshot দিয়ে persist করতে হবে। Job শেষ বা expire না হওয়া পর্যন্ত Redis-এ থাকে।
- Job idempotent হতে হবে। Side effect-এর পরে আর job done mark করার আগে worker crash হতে পারে, তাই job আবার চলে।
- সব attempt-এর পরে ব্যর্থ job failed set-এ থাকে। Dead-letter queue বা alert দিন।
- `concurrency` আর rate limit দিন, যাতে worker DB বা email provider overload না করে।
- Scheduled কাজে API process-এ `setTimeout` নয়, delayed job।
- Queue দৈর্ঘ্য আর job বয়স মনিটর করুন। বাড়ন্ত queue মানে worker কম বা ধীর।
- Job data-তে secret বা বিশাল ফাইল নয়। Id বা file key রাখুন।

![অ্যানিমেশন: প্রশ্ন ৪৪. BullMQ দিয়ে background job worker কীভাবে?](../images/anim-bn-sec-08-46.svg)

---

## প্রশ্ন ৪৫. অবিশ্বস্ত JSON নিরাপদে কীভাবে parse করবেন?

**ছোট উত্তর:** Parse-এর আগে body size সীমিত করুন, `JSON.parse()` `try/catch`-এ মুড়ুন, আর Zod-এর মতো schema library দিয়ে আকার validate করুন। JSON-এ `eval()` বা `new Function()` নয়। `JSON.parse`-এর ফলকে প্রত্যাশিত field বা type আছে ধরে নেবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- বড় JSON string parse-এর সময় event loop ব্লক করে। Proxy আর Express-এ size limit দিন।
- খারাপ input-এ `JSON.parse` `SyntaxError` throw করে। সবসময় ধরুন আর `400` দিন।
- `JSON.parse` `__proto__`-কে own key বানায়, কিন্তু parsed object অন্য object-এ merge করলে prototype pollution হতে পারে। Key validate করুন, অবিশ্বস্ত object deep-merge করবেন না।
- `JSON.stringify` BigInt আর circular object-এ throw করে। স্পষ্টভাবে সামলান।
- 2^53-এর উপরে সংখ্যা precision হারায়। বড় id string হিসেবে পাঠান।
- বিশেষ ক্ষেত্রে reviver আর আকার check-এ schema library। ডাটা অবিশ্বস্ত হলে দুটোই।
- `eval` code চালায়। JSON পড়তে কখনো ব্যবহার করবেন না।

![অ্যানিমেশন: প্রশ্ন ৪৫. অবিশ্বস্ত JSON নিরাপদে কীভাবে parse করবেন?](../images/anim-bn-sec-08-47.svg)

---

## প্রশ্ন ৪৬. exec, execFile, spawn আর fork-এর পার্থক্য?

**ছোট উত্তর:** `exec` shell দিয়ে command চালায় আর output buffer করে। `execFile` shell ছাড়া argument list দিয়ে সরাসরি ফাইল চালায়। `spawn` process শুরু করে output stream করে। `fork` আরেক Node.js process শুরু করে message-এর IPC channel যোগ করে। অবিশ্বস্ত input-এ argument array সহ `execFile` বা `spawn`।

**উদাহরণ:**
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

**বিস্তারিত:**
- `exec` string shell-এ পাঠায়, তাই `;`, `&&`, backtick কাজ করে। সুবিধাজনক আর বিপজ্জনক। `exec` string-এ user input কখনো নয়।
- `exec` সব stdout আর stderr memory-তে buffer করে, ডিফল্ট max buffer ১ MB। বড় output fail করে, `maxBuffer` বাড়ান বা `spawn`।
- `execFile`-এ shell overhead নেই আর argument আলাদা থাকে। নিরাপদ সরল পছন্দ।
- `spawn` stdout/stderr-এ stream দেয়, দীর্ঘ process-এ চলে। `error`, `close`, backpressure সামলান।
- `fork` Node module-এর জন্য, parent-এর সাথে `send()` আর `"message"` event-এ কথা বলে। Shell binary-তে নয়।
- Timeout দিন আর শুরু করা child process kill করুন। Orphan deploy-এর পরে চলতে পারে।
- Exit code আর stderr দেখুন। অ-শূন্য exit মানে ব্যর্থতা।

![অ্যানিমেশন: প্রশ্ন ৪৬. exec, execFile, spawn আর fork-এর পার্থক্য?](../images/anim-bn-sec-08-48.svg)

---

## প্রশ্ন ৪৭. AsyncLocalStorage কী, request context-এ কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** `AsyncLocalStorage` বর্তমান async call chain-এ মান রাখে: request, তার await, timer, callback। প্রতি function-এ parameter না বাড়িয়ে log-এ request id বা user পাঠাতে ব্যবহার করুন। প্রতি request-এ `run()` দিয়ে নতুন context-এ ঢুকুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `als.run(store, fn)` `fn` আর তার শুরু করা সবকিছু সেই store দিয়ে চালায়। Parallel request আলাদা থাকে।
- ভেতরে তৈরি promise আর timer context উত্তরাধিকার পায়। এক request-এর মান অন্য request-এ leak করে না।
- `als.getStore()` ব্যবহার করুন আর missing মান optional ধরুন। Code request-এর বাইরে চলতে পারে, যেমন startup বা test।
- `AsyncLocalStorage`-এর অল্প overhead। Request boundary-তে, প্রতি object-এ নয়।
- Store-এ বড় object বা mutable shared state রাখবেন না। ছোট context object সেরা।
- Logging, tracing, per-request database client-এ Node-এর standard অংশ।
- Callback আর promise-এ চলে। `EventEmitter` listener-এর context listener কোথায় তৈরি তার উপর নির্ভর করে, তাই টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ৪৭. AsyncLocalStorage কী, request context-এ কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-08-49.svg)

---

## প্রশ্ন ৪৮. path দিয়ে file path নিরাপদে কীভাবে?

**ছোট উত্তর:** Base ফোল্ডারের ভেতরে path বানাতে `path.join()`, absolute path পেতে `path.resolve()`। ইউজার-দেওয়া file name-এ `path.basename()` আর ফল অনুমোদিত ফোল্ডারে আছে কি না দেখুন। কাঁচা request input কখনো `fs`-এ path হিসেবে দেবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- `path.join("a", "../b")` normalize হয়ে `"b"`। `path.resolve` absolute path দেয় আর `..` resolve করে।
- Path traversal (`../../etc/passwd`, বা encoded `%2e%2e`) সাধারণ আক্রমণ। চূড়ান্ত resolved path base ফোল্ডারে আছে কি না দেখুন।
- শুধু `startsWith(base)` অনিরাপদ: `/data/uploads-evil` `/data/uploads` দিয়ে শুরু হয়। Path separator যোগ করুন।
- Windows-এ drive letter আর casing-ও দেখুন। `path` module বর্তমান OS-এর separator সামলায়।
- ESM-এ module ফোল্ডার পেতে `import.meta.dirname` (Node 20.11+) বা `fileURLToPath(import.meta.url)`।
- হাতে `"/"` দিয়ে path জোড়বেন না। `path.join`।
- Disk-এ file name generated id বা sanitized নাম। আসল display নাম database-এ রাখুন।

![অ্যানিমেশন: প্রশ্ন ৪৮. path দিয়ে file path নিরাপদে কীভাবে?](../images/anim-bn-sec-08-50.svg)

---

## প্রশ্ন ৪৯. zlib দিয়ে API response কীভাবে compress করবেন?

**ছোট উত্তর:** Compression JSON আর HTML-এর মতো text response-এর network byte কমায়। Express-এ `compression` middleware, যা `zlib` ব্যবহার করে। প্রায় ১ KB-এর বেশি response-এ চালু করুন আর image/video-র মতো আগেই compressed type বাদ দিন।

**উদাহরণ:**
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

**বিস্তারিত:**
- Client `Accept-Encoding: gzip, br` পাঠায়। Server `Content-Encoding` আর `Vary: Accept-Encoding` দেয়।
- gzip ব্যাপক সমর্থিত। Brotli (`br`) text-এ ছোট output দেয়, বেশি CPU খরচে।
- ছোট response compress করবেন না। Header আর CPU খরচ বাঁচানো byte-র চেয়ে বেশি হতে পারে।
- JPEG, PNG, MP4, ZIP compress করবেন না। আগেই compressed।
- Compression Node event loop-এ CPU খায়। বড় payload আর বেশি traffic-এ Nginx বা CDN-এ সরান।
- Secret আর user input মেশানো response-এ compression বন্ধ করুন, BREACH আক্রমণের কারণে।
- `curl --compressed -w` বা browser DevTools দিয়ে আসল আকার আর সময় দেখুন।

![অ্যানিমেশন: প্রশ্ন ৪৯. zlib দিয়ে API response কীভাবে compress করবেন?](../images/anim-bn-sec-08-51.svg)

---

## প্রশ্ন ৫০. Query string-এ URL আর URLSearchParams কীভাবে?

**ছোট উত্তর:** `new URL()` পূর্ণ URL আর তার অংশ parse করে। `searchParams` স্বয়ংক্রিয় encoding সহ query parameter পড়ে, যোগ করে, সেট করে, মুছে। হাতে string জোড়ার বদলে `URLSearchParams` দিয়ে query string বানান। Relative URL-এ `"http://localhost"`-এর মতো base দিন।

**উদাহরণ:**
```js
const url = new URL(req.originalUrl, "http://localhost");
console.log(url.pathname);                // "/search"
console.log(url.searchParams.get("q"));   // "node js"
console.log(url.searchParams.get("page") ?? "1");

const params = new URLSearchParams({ page: "2", limit: "20" });
console.log(params.toString());           // "page=2&limit=20"
```

**বিস্তারিত:**
- `searchParams` space, `&`, `=`, Unicode encoding সামলায়। হাতে string জোড়া এগুলোতে ভাঙে।
- `url.searchParams.getAll("tag")` repeat key দেয়। `get()` শুধু প্রথমটি।
- `URL` `hostname`, `port`, `hash`, `origin`-ও দেয়। Regex দিয়ে URL parse করবেন না।
- `URLSearchParams` object value-কে string করে। Array-তে বারবার `append()`।
- Query param সবসময় string। সংখ্যা নিজে parse করুন আর অনুমোদিত মান দেখুন।
- Redirect-এ যাচাই করা URL থেকে শুধু path নিন। ইউজার input-এর host-এ redirect করবেন না (open redirect)।
- অবৈধ URL-এ `new URL()` `TypeError` throw করে। নিজে না বানানো input-এ `try/catch`।

![অ্যানিমেশন: প্রশ্ন ৫০. Query string-এ URL আর URLSearchParams কীভাবে?](../images/anim-bn-sec-08-52.svg)

---

## প্রশ্ন ৫১. Node.js service থেকে email কীভাবে পাঠাবেন?

**ছোট উত্তর:** SMTP provider-এর সাথে Nodemailer বা provider-এর SDK। Request handler-এর ভেতরে নয়, background job থেকে email পাঠান। Timeout আর retry দিন, টেস্টে আসল email-এর বদলে fake transport।

**উদাহরণ:**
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

**বিস্তারিত:**
- SES, SendGrid, Mailgun, Postmark-এর মতো provider deliverability tool দেয়। SMTP সাধারণ fallback।
- SPF, DKIM, DMARC DNS record দিন। না থাকলে mail spam-এ যায়।
- Plain-text আর HTML দুটো version পাঠান। কিছু client HTML ব্লক করে।
- Email ধীর আর ব্যর্থ হতে পারে। Send queue-তে (BullMQ), backoff দিয়ে retry, আর idempotent করুন যাতে retry দুবার না পাঠায়।
- পূর্ণ email body বা reset link log করবেন না। তাতে secret আর personal ডাটা থাকে।
- টেস্টে fake sender inject করুন বা test transport। টেস্ট থেকে আসল mail কখনো নয়।
- Marketing mail-এ bounce আর complaint সামলান, unsubscribe link দিন।

![অ্যানিমেশন: প্রশ্ন ৫১. Node.js service থেকে email কীভাবে পাঠাবেন?](../images/anim-bn-sec-08-53.svg)

---

## দ্রুত রিভিশন: Node.js-এর সেরা ১০ প্রশ্ন

1. Event loop phase আর microtask
2. Event loop ব্লক করা আর সমাধান
3. `worker_threads` বনাম `cluster` বনাম `child_process`
4. Stream, `pipeline`, backpressure
5. CommonJS বনাম ESM
6. Promise error handling আর unhandled rejection
7. Middleware ক্রম আর Express error handling
8. JWT বনাম session, token revocation
9. Heap snapshot দিয়ে memory leak diagnosis
10. Event loop lag আর 502/504 debug

![অ্যানিমেশন: দ্রুত রিভিশন: Node.js-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-08-54.svg)
