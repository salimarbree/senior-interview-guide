# ১৮. Testing ও QA (সিনিয়র রোল)

![Test pyramid আর test ধরন](../images/testing-pyramid.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): ব্যর্থ test লিখুন, সহজ code দিয়ে পাস করান, তারপর test সবুজ রেখে refactor করুন।

![অ্যানিমেশন: TDD লুপ, red, green, refactor](../images/anim-tdd-loop.svg)

## সহজ কথায়

- অনেক দ্রুত unit test, কিছু integration test, অল্প ধীর end-to-end test।
- Test behavior দেখবে, code-এর private খুঁটিনাটি নয়।
- Test ব্যর্থ হতে পারতে হবে। কখনো ব্যর্থ না হলে কিছুই দেখে না।
- Flaky test একটি বাগ। শুধু আবার চালাবেন না।
- Edge-এ mock করুন (নেটওয়ার্ক, সময়, DB), নিজের logic-এ নয়।
- দ্রুত, নির্ভরযোগ্য CI test-ই টিমকে দিনে অনেকবার deploy করতে দেয়।

**ফ্রি ভিডিও দেখুন:**
- [Testing pyramid explained](https://www.youtube.com/results?search_query=testing+pyramid+explained)
- [Unit vs integration vs end to end tests](https://www.youtube.com/results?search_query=unit+vs+integration+vs+e2e+tests)
- [How to write good tests](https://www.youtube.com/results?search_query=how+to+write+good+unit+tests)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-18-1.svg)

---

## সহজ উদাহরণ: আসল test DB দিয়ে API endpoint টেস্ট

**ছোট উত্তর:** ডাটা সাজান, একটি request দিয়ে কাজ করুন, response assert করুন, তারপর পরিষ্কার করুন। Fake নয়, আসল test database-এ টেস্ট চালান।

**ধাপে ধাপে:**
1. Test database খুলে transaction শুরু করুন।
2. Arrange: একজন user আর একটি post ঢোকান।
3. Act: `client.get("/posts/1")` ডাকুন।
4. Assert: status `200`, আর JSON-এ post title আছে।
5. Cleanup: transaction rollback করুন। Database আবার পরিষ্কার।

```python
def test_get_post(client, db):
    post = Post(title="Hello")
    db.add(post)
    db.flush()

    res = client.get(f"/posts/{post.id}")

    assert res.status_code == 200
    assert res.json()["title"] == "Hello"
    db.rollback()
```

![চলমান ফ্লো: setup, arrange, act, assert, rollback](../images/anim-bn-18.svg)

**কী হচ্ছে:** Test প্রমাণ করে route, validation, query আর JSON আকার একসাথে কাজ করে।

**কেন হচ্ছে:** Rollback setup খরচ কমায় আর test স্বাধীন রাখে। প্রতি test-এ এক behavior থাকলে ব্যর্থতা বোঝা সহজ।

**ইন্টারভিউ টিপ:** বলুন, "আমি আসল database দিয়ে API দিয়ে টেস্ট করি, শুধু external service mock করি।"

![অ্যানিমেশন: সহজ উদাহরণ: আসল test DB দিয়ে API endpoint টেস্ট](../images/anim-bn-sec-18-2.svg)

---

## প্রশ্ন ১. Test pyramid আর মূল test ধরন ব্যাখ্যা করুন।

**ছোট উত্তর:** Unit test দ্রুত একটি ছোট অংশ দেখে। Integration test আসল DB/HTTP দিয়ে অংশগুলো একসাথে দেখে। End-to-end test পুরো অ্যাপকে ইউজারের মতো চালায়। অনেক unit, কম integration, আর অল্প E2E রাখুন, কারণ সেগুলো ধীর আর ভঙ্গুর।

**বিস্তারিত:**
- **Unit test:** একটি function বা class, নেটওয়ার্ক নেই, আসল DB নেই, মিলিসেকেন্ডে চলে।
- **Integration test:** অ্যাপ + আসল Postgres/Redis container (Testcontainers), আসল migration, আসল SQL। ধীর, কিন্তু wiring বাগ ধরে।
- **End-to-end (E2E):** ব্রাউজার বা পূর্ণ API flow। অল্প গুরুত্বপূর্ণ পথ: login, checkout, signup।
- **Contract test:** service A আর B API আকারে একমত কি না দেখে, দুটো একসাথে না চালিয়ে।
- **Smoke test:** deploy-এর পরে দ্রুত দেখে অ্যাপ জীবিত আর মূল পাতা কাজ করে।
- Pyramid আকার: নিচে চওড়া (অনেক unit), উপরে সরু (অল্প E2E)। কিছু টিম "testing trophy" ব্যবহার করে: integration সবচেয়ে বড় স্তর।
- E2E-ই মূল সুরক্ষা হলে suite ধীর আর flaky হবে। নিচের স্তরে test বাড়ান।

![অ্যানিমেশন: প্রশ্ন ১. Test pyramid আর মূল test ধরন ব্যাখ্যা করুন।](../images/anim-bn-sec-18-3.svg)

---

## প্রশ্ন ২. ভালো test-এর বৈশিষ্ট্য কী?

**ছোট উত্তর:** দ্রুত, নির্ধারিত, স্বাধীন, আর একটি behavior দেখে। নাম পরিষ্কার। শুধু দরকারি ডাটা সাজায়। ব্যর্থ হলে message বলে কী ভেঙেছে।

**বিস্তারিত:**
- **Arrange–Act–Assert:** সাজান, একটি কাজ, একটি ফল দেখুন।
- প্রতি test-এ এক logical assertion group। এক test-এ পাঁচটা জিনিস নয়।
- Behavior-এর নাম দিন: `test_rejects_expired_token`, `test_auth_2` নয়।
- Test-এর মধ্যে শেয়ার করা mutable state নয়। প্রতি test নিজের ডাটা বানায় (factory/builder)।
- Order dependency নয়। প্রতিটি test একা আর যেকোনো ক্রমে পাস করবে।
- নির্ধারিত সময়: clock inject করুন বা সময় freeze করুন। `sleep(2)` নয়।
- নির্ধারিত ID: factory বা seeded random ডাটা।
- Public behavior টেস্ট করুন, private helper নয়। Private internals টেস্ট করলে refactor-এ আসল বাগ ছাড়াই test ভাঙে।
- Public interface (HTTP endpoint, service method) দিয়ে টেস্ট করুন, internal field নয়।
- ভালো test requirement document করে। ব্যর্থ হলে নাম বলে কোন নিয়ম ভেঙেছে।

![অ্যানিমেশন: প্রশ্ন ২. ভালো test-এর বৈশিষ্ট্য কী?](../images/anim-bn-sec-18-4.svg)

---

## প্রশ্ন ৩. কী mock করবেন, কী করবেন না?

**ছোট উত্তর:** যা আপনার নয় বা ধীর ও অনিশ্চিত তা mock করুন: third-party API, email, payment, সময়। নিজের business logic mock করবেন না। Integration test-এ আসল database ব্যবহার করুন, আদর্শভাবে container-এ।

**বিস্তারিত:**
- **Fake করা ভালো:** external HTTP API (Stripe, email), clock, random number, file download, test না করা message broker।
- **Mock করা খারাপ:** নিজের class, ORM, framework routing, SQL আচরণ। Mocked SQL N+1 বা constraint ব্যর্থতার মতো আসল বাগ লুকায়।
- **Fake mock-এর চেয়ে ভালো:** memory-তে fake repository, list দিয়ে fake queue। Mock test-কে ঠিক call order-এ বেঁধে ফেলে।
- **Behavior দেখুন, call নয়:** mock দিয়ে প্রায়ই "send_email একবার ডেকেছে" assert করেন। External side effect-এ ঠিক, কিন্তু একমাত্র check নয়।
- Third-party API-তে contract test বা recorded fixture। আসল response একবার record করে replay করুন।
- সময়ের জন্য clock function দিন বা `freezegun`/`@sinonjs/fake-timers`।
- Python: `pytest` fixture, HTTP-তে `responses`/`respx`, ছোট patch-এ `monkeypatch`।
- Node: `vitest`/`jest` সাথে HTTP mock-এ `msw`, আসল Postgres-এ `Testcontainers`।
- অনেক mock সতর্কতার চিহ্ন: code-এ অনেক hard dependency। Inject করুন।

![অ্যানিমেশন: প্রশ্ন ৩. কী mock করবেন, কী করবেন না?](../images/anim-bn-sec-18-5.svg)

---

## প্রশ্ন ৪. Database-backed API কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Test-এ আসল database (container) চালান, migration একবার চালান, প্রতি test-কে rollback হওয়া transaction-এ মুড়ুন, আর প্রতি test-এ শুধু দরকারি ডাটা বানান। API বা service layer টেস্ট করুন, আর লেখা ডাটা দেখুন।

**বিস্তারিত:**
- Postgres/MySQL/Redis-এ Testcontainers বা CI service container। Production-এর মতো একই engine আর version।
- Test session-এ একবার DB চালু করুন (image pull ধীর)। একবার migrate করুন। Test-এর মধ্যে truncate বা rollback।
- Override option সহ per-test data factory। পুরো suite-এ এক বিশাল fixture JSON নয়।
- Parallel run: প্রতি worker-এ আলাদা schema বা আলাদা DB।
- Side effect দেখুন: row তৈরি, status বদল, outbox table-এ event।
- Constraint-ও টেস্ট করুন: duplicate email ব্যর্থ হবে, foreign key ব্যর্থ হবে।
- Transaction টেস্ট করুন: error-এ rollback, serialization failure-এ retry।
- Production-এর মতো setting-এ টেস্ট করুন: strict SQL mode; production Postgres হলে SQLite নয়।
- Integration test কয়েক মিনিটের মধ্যে রাখুন। Unit test থেকে আলাদা করুন (আলাদা marker/tag), যাতে local unit run দ্রুত থাকে।

![অ্যানিমেশন: প্রশ্ন ৪. Database-backed API কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-18-6.svg)

---

## প্রশ্ন ৫. TDD কী, আর test লেখার বাইরে কখন কাজে লাগে?

**ছোট উত্তর:** TDD হলো: ব্যর্থ test লিখুন, পাস করার সবচেয়ে ছোট code লিখুন, তারপর refactor করুন। প্রতিটি পরিবর্তনের নিয়ম নয়। জটিল logic, বাগ fix, আর অনুমান কঠিন requirement-এ সবচেয়ে বেশি কাজে লাগে।

**বিস্তারিত:**
- Red → green → refactor। Refactor ধাপ বাদ দেবেন না।
- **বাগ fix:** আগে বাগ reproduce করা test লিখুন। সেটি ব্যর্থ হবে। তারপর fix। বাগ আর ফিরতে পারবে না।
- **জটিল logic:** pricing rule, permission, date math, state machine। TDD ছোট ধাপ আর পরিষ্কার interface চাপায়।
- **টেস্ট কঠিন = খারাপ design:** এক unit-এ দশ mock লাগলে dependency জট পাকানো। TDD আগেই দেখায়।
- **TDD অস্বস্তিকর যেখানে:** UI layout, exploratory prototype, glue code। যেখানে খরচ কম সেখানে ব্যবহার করুন।
- Exploratory code: আকার বুঝে test লিখুন। Prototype-এ TDD চাপাবেন না।
- Legacy code: বদলানোর আগে বর্তমান behavior-এর চারপাশে characterization test দিন।
- TDD design tool। ভালো test ছোট function আর পরিষ্কার input-এর দিকে ঠেলে।

![অ্যানিমেশন: প্রশ্ন ৫. TDD কী, আর test লেখার বাইরে কখন কাজে লাগে?](../images/anim-bn-sec-18-7.svg)

---

## প্রশ্ন ৬. Flaky test-এর কারণ কী, আর কীভাবে ঠিক করবেন?

**ছোট উত্তর:** Flaky test আসে সময়, ক্রম, শেয়ার করা state, async wait, নেটওয়ার্ক আর randomness থেকে। স্পষ্ট wait, নির্ধারিত ডাটা আর isolation দিয়ে মূল কারণ ঠিক করুন। লুকাতে retry যোগ করবেন না।

**বিস্তারিত:**
- **Fixed sleep:** `sleep(2)` ধীর CI-তে কম আর সব জায়গায় বেশি। timeout সহ condition-এর অপেক্ষা করুন (element দৃশ্যমান হওয়া পর্যন্ত poll)।
- **Async timing:** UI test আসল state-এর অপেক্ষা করে (network idle, element visible), fixed delay নয়।
- **Shared state:** parallel-এ একই user/row ছোঁয়া test। প্রতি test-এ অনন্য ID বা প্রতি worker-এ আলাদা DB।
- **Order dependency:** test B শুধু test A-র পরে পাস করে। Random order-এ চালিয়ে ধরুন।
- **সময় আর timezone:** "আজ" বা local timezone ধরে নেওয়া test। সময় freeze করুন, UTC ব্যবহার করুন।
- **Randomness আর UUID:** নির্দিষ্ট মান নয়, আকার/constraint assert করুন। Random seed করুন।
- **নেটওয়ার্ক:** আসল third-party call। Mock করুন।
- **Animation:** E2E-তে animation বন্ধ করুন, স্থির element-এর অপেক্ষা করুন।
- **Quarantine:** flaky test blocking suite থেকে সরান, ঠিক করুন বা মুছুন। Flaky rate metric করুন।
- "শুধু CI আবার চালাও" কখনো মানবেন না। Re-run আসল race condition লুকায়।

![অ্যানিমেশন: প্রশ্ন ৬. Flaky test-এর কারণ কী, আর কীভাবে ঠিক করবেন?](../images/anim-bn-sec-18-8.svg)

---

## প্রশ্ন ৭. Code coverage আর test quality-র পার্থক্য?

**ছোট উত্তর:** Coverage মাপে test-এ কোন লাইন চলেছে। Test সঠিক ফল দেখছে কি না মাপে না। দুর্বল assertion সহ উচ্চ coverage সাধারণ। Coverage দিয়ে untested code খুঁজুন, লক্ষ্য বানিয়ে নয়।

**বিস্তারিত:**
- **Line coverage:** চলা লাইন। **Branch coverage:** `if`-এর দুই দিক। **Mutation coverage:** code সামান্য বদলে দেখুন test ব্যর্থ হয় কি না। Mutation testing assertion শক্তি সবচেয়ে ভালো মাপে (ধীর, গুরুত্বপূর্ণ module-এ চালান)।
- ১০০% coverage মানে code crash করে না। সঠিক মানে নয়।
- গুরুত্বপূর্ণ code (auth, payment, billing)-এ কম coverage আসল ঝুঁকি। Generated code-এ বেশি coverage শুধু শব্দ।
- Core module-এ coverage কমানো PR: test চান। একটি global শতাংশে build fail করবেন না।
- Behavior আর edge case টেস্ট করুন: খালি input, শূন্য, খুব বড় মান, error path, concurrency।
- Untested error branch খুঁজুন। Happy path test সহজ আর সাধারণ।
- বাগ fix আর গুরুত্বপূর্ণ module-এ নতুন feature-এ test বাধ্যতামূলক করুন। নিয়ম সহজ রাখুন।

![অ্যানিমেশন: প্রশ্ন ৭. Code coverage আর test quality-র পার্থক্য?](../images/anim-bn-sec-18-9.svg)

---

## প্রশ্ন ৮. Async code, background job আর message কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** সীমিত wait দিয়ে job বা message শেষ হওয়ার অপেক্ষা করুন। Integration test-এ আসল queue বা unit test-এ in-memory fake। Test side effect-এর অপেক্ষা করবে, timeout নয়। Test-এর মধ্যে fake queue reset করুন।

**বিস্তারিত:**
- Background job:
  - Job function সরাসরি plain ডাটা দিয়ে unit test করুন।
  - Integration test: enqueue, worker inline চালান বা broker ack-এর অপেক্ষা, তারপর DB/state assert।
  - লম্বা job: logic-কে ছোট টেস্টযোগ্য ধাপে ভাগ করুন। পুরো pipeline নয়, ধাপ টেস্ট করুন।
- Message consumer (Kafka, SQS):
  - Unit test-এ fake broker (in-memory list)।
  - দরকার হলে আসল broker container দিয়ে group/offset আচরণ integration test।
  - Duplicate delivery টেস্ট করুন: handler idempotent হতে হবে। একই message দুবার পাঠিয়ে একটি ফল দেখুন।
  - Failure টেস্ট: poison message retry/DLQ-তে যায়, অসীম লুপে নয়।
- Async HTTP code (asyncio/Node):
  - Task `await` করে assert করুন। Test যাতে ঝুলে না থাকে `asyncio.wait_for` দিয়ে timeout।
  - Error ধরা পড়ছে কি না দেখুন, log করে গিলে ফেলা নয়।
  - FastAPI test-এ `httpx.AsyncClient` + ASGI transport; আসল socket দরকার নেই।
- `sleep` দিয়ে "পরে কিছু হয়েছে" কখনো assert করবেন না। Timeout আর পরিষ্কার error message দিয়ে poll করুন।

![অ্যানিমেশন: প্রশ্ন ৮. Async code, background job আর message কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-18-10.svg)

---

## প্রশ্ন ৯. CI-তে test দ্রুত আর নির্ভরযোগ্যভাবে কীভাবে চালাবেন?

**ছোট উত্তর:** Unit আর integration test ভাগ করুন। Parallel চালান। Dependency cache করুন। Lint/type check-এ দ্রুত fail। ধীর suite-এ সম্ভব হলে পরিবর্তন অনুযায়ী শুধু প্রভাবিত test চালান, আর merge বা nightly-তে পূর্ণ suite।

**বিস্তারিত:**
- CI-তে ক্রম: lint → type check → unit → integration → image build → preview environment-এ E2E।
- Cache: package manager cache, Docker layer cache। Test ফল cache করবেন না।
- Parallel: timing ডাটা দিয়ে shard-এ test ভাগ করুন (যেমন ৪ shard)। Test ভারসাম্য রাখুন।
- Unit test locally সেকেন্ডে শেষ হবে। না হলে ধীর setup খুঁজুন (প্রতি test-এ DB, ভারী import)।
- Test DB startup session বা worker অনুযায়ী শেয়ার করুন।
- E2E আলাদা করুন: প্রতি PR বা merge queue-তে একটি preview environment। কিছু শেয়ার নয়।
- Retry: শুধু infra error-এ স্পষ্ট cap সহ, আর retried test warning হিসেবে দেখান।
- ব্যর্থতায় artifact: screenshot, video, log, request ID। শুধু log দেখে debug ধীর।
- দ্রুত check-এ pre-commit hook (format, lint, বদলানো ফাইলের unit test)। CI-ই সত্যের উৎস।
- Test dashboard রাখুন। Duration, flaky rate, failure কারণ দেখুন।

![অ্যানিমেশন: প্রশ্ন ৯. CI-তে test দ্রুত আর নির্ভরযোগ্যভাবে কীভাবে চালাবেন?](../images/anim-bn-sec-18-11.svg)

---

## প্রশ্ন ১০. Scenario: test suite-এ ৪৫ মিনিট লাগে, মানুষ এড়িয়ে যায়। কী করবেন?

**উত্তরের গঠন:**
1. আগে মাপুন: সবচেয়ে ধীর test আর ধীর ধাপ (DB startup, migration, E2E, dependency install)।
2. ধরন অনুযায়ী ভাগ: unit (দ্রুত, প্রতি push-এ), integration (PR-এ), E2E (শুধু গুরুত্বপূর্ণ পথ, preview env-এ)।
3. E2E কমান: শুধু উপরের user journey রাখুন। Check নিচের integration বা unit স্তরে নামান।
4. Isolation ঠিক করুন: প্রতি worker-এ DB, প্রতি test-এ rollback, parallel shard।
5. Dependency আর image cache করুন। Lint আর type check test-এর সাথে parallel চালান।
6. Pre-push-এ শুধু বদলানো ফাইলের প্রাসঙ্গিক test; merge বা nightly-তে পূর্ণ suite।
7. Budget দিন: PR suite ১০ মিনিটের নিচে। বাড়লে alert।
8. ফল জানান: ছোট pipeline, কম skipped run, একই বা ভালো বাগ ধরা।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: test suite-এ ৪৫ মিনিট লাগে, মানুষ এড়িয়ে যায়। কী করবেন?](../images/anim-bn-sec-18-12.svg)

---

## প্রশ্ন ১১. Scenario: production-এ বাগ আছে যা test ধরেনি। এখন কী?

**উত্তরের গঠন:**
1. Test বা local environment-এ reproduce করুন। আসল input আর state ধরুন।
2. Production বাগের সাথে মেলা ব্যর্থ test লিখুন। একই কারণে ব্যর্থ হচ্ছে কি না নিশ্চিত করুন।
3. শুধু উপসর্গ নয়, মূল কারণ ঠিক করুন।
4. Test পাস করছে, আর fix-এর আগে ব্যর্থ ছিল কি না নিশ্চিত করুন।
5. জিজ্ঞাসা করুন test কেন মিস করল: case নেই, mocked layer বাগ লুকিয়েছে, environment আলাদা (DB version, timezone, config), বা race condition।
6. সেই ফাঁক বন্ধ করুন: missing case যোগ করুন, ভুল mock ঠিক বা কমান, contract/integration test দিন।
7. প্রক্রিয়ার ফাঁক হলে ছোট guard দিন: migration check, config validation, deploy-এর পরে smoke test।
8. ছোট postmortem শেয়ার করুন: কারণ, fix, যোগ করা test, প্রতিরোধ।

![অ্যানিমেশন: প্রশ্ন ১১. Scenario: production-এ বাগ আছে যা test ধরেনি। এখন কী?](../images/anim-bn-sec-18-13.svg)

---

## প্রশ্ন ১২. সময়, randomness আর external API কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Clock আর randomness inject করুন, যাতে test নিয়ন্ত্রণ করে। Date logic-এ সময় freeze করুন, random generator seed করুন, external HTTP fake server দিয়ে বদলান, আর sleep-এর বদলে event-based wait।

**বিস্তারিত:**
- `datetime.now()`-কে ছোট module-এ মুড়ুন বা `clock` dependency দিন। Python-এ `freezegun` বা `time-machine`, JS-এ fake timer।
- মধ্যরাত, মাসের শেষ, leap year, DST পরিবর্তনের আশপাশে টেস্ট করুন।
- Random seed বা generator function inject করুন; fixed seed সহ property test ব্যর্থতা reproduce করে।
- Third-party API-তে আসল contract আকার ফেরত দেওয়া local fake server।
- নির্দিষ্ট সময়ে provider sandbox-এ একটি contract test দিন, API বদল ধরতে।
- Unit test-এ আসল ইন্টারনেটে নির্ভর করবেন না। ধীর sandbox test আলাদা mark করুন।
- `sleep(5)`-এর বদলে code-এর নিজের signal-এর অপেক্ষা করুন। ধীর, flaky test এড়ায়।

![অ্যানিমেশন: প্রশ্ন ১২. সময়, randomness আর external API কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-18-14.svg)

---

## প্রশ্ন ১৩. Test fixture আর factory কী, আর কেন সাহায্য করে?

**ছোট উত্তর:** Fixture হলো test-এর দরকারি পুনর্ব্যবহারযোগ্য setup, যেমন DB connection বা app client। Factory হলো default সহ বৈধ test object বানানো function। Test শুধু দরকারি field সেট করে।

**উদাহরণ:**
```python
def make_user(email="a@example.com", role="member"):
    return User(email=email, role=role)

def test_admin_can_delete(make_admin, client):
    admin = make_admin()
    res = client.delete(f"/users/{admin.id}")
    assert res.status_code == 204
```

**বিস্তারিত:**
- Arrange, Act, Assert মানুন। Setup fixture বা factory-তে, test body-তে নয়।
- Factory-তে বৈধ default দিন। প্রতি test শুধু প্রাসঙ্গিক field override করে।
- Pytest fixture teardown-এ `yield` ব্যবহার করে। Mutable ডাটায় function scope।
- Django-তে `factory_boy`। Jest আর Vitest-এ `beforeEach` আর helper function।
- Test-এর মধ্যে mutable global ডাটা শেয়ার করবেন না। লুকানো order dependence হয়।
- বেশি fixture magic logic লুকায়। Setup ছোট আর পড়ার মতো রাখুন।

![অ্যানিমেশন: প্রশ্ন ১৩. Test fixture আর factory কী, আর কেন সাহায্য করে?](../images/anim-bn-sec-18-15.svg)

---

## প্রশ্ন ১৪. Webhook receiver কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Test secret দিয়ে signed request পাঠান। Handler প্রসেস করে, দ্রুত `200` দেয়, আর retry-তে idempotent কি না দেখুন। খারাপ signature, replay, duplicate delivery-ও টেস্ট করুন।

**উদাহরণ:**
```python
def test_webhook(client):
    body = b'{"id":"evt_1","type":"paid"}'
    sig = sign(body, secret)
    headers = {"X-Sig": sig}

    r1 = client.post("/webhooks/pay", content=body, headers=headers)
    r2 = client.post("/webhooks/pay", content=body, headers=headers)

    assert r1.status_code == 200
    assert r2.status_code == 200  # duplicate is acknowledged
    assert count_processed("evt_1") == 1
```

**বিস্তারিত:**
- Parse করা JSON নয়, কাঁচা body-র উপর signature যাচাই করুন। Constant-time compare।
- পুরোনো timestamp বাতিল করুন, replay আক্রমণ ঠেকাতে।
- দ্রুত `2xx` দিন, তারপর background job-এ event প্রসেস করুন।
- Unique constraint সহ `event_id` রাখুন। Duplicate acknowledge হয় কিন্তু বাদ পড়ে।
- অজানা event type, duplicate event ID, ভুল signature টেস্ট করুন।
- Event ID আর status log করুন। বারবার ব্যর্থতায় alert।

![অ্যানিমেশন: প্রশ্ন ১৪. Webhook receiver কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-18-16.svg)

---

## প্রশ্ন ১৫. Snapshot testing কী, আর কখন খারাপ?

**ছোট উত্তর:** Snapshot test output সেভ করে, বদলালে ব্যর্থ হয়। ছোট, স্থির UI বা serialized ডাটায় দ্রুত। ঘন ঘন বদলানো বড় tree-তে খারাপ, কারণ মানুষ diff না পড়েই snapshot update করে।

**উদাহরণ:**
```js
expect(render(<Badge label="New" />)).toMatchSnapshot();
```
Snapshot ছোট রাখুন। প্রতি pull request-এ diff দেখুন।

**বিস্তারিত:**
- Snapshot code কী করল তা রাখে, কী করা উচিত তা নয়। গুরুত্বপূর্ণ behavior-এ স্পষ্ট assertion দিন।
- বড় UI snapshot অসম্পর্কিত markup বদলালে ব্যর্থ হয়। এতে মানুষ update চাপতে শেখে।
- Timestamp, random ID, বা animation কখনো snapshot করবেন না।
- ছোট output-এ inline snapshot ব্যবহার করুন, যাতে প্রত্যাশিত মান test-এর কাছে থাকে।
- `-u` দিয়ে শুধু ইচ্ছা করে update করুন, আর diff পড়ুন।
- মুছে ফেলা component-এর snapshot মুছুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Snapshot testing কী, আর কখন খারাপ?](../images/anim-bn-sec-18-17.svg)

---

## প্রশ্ন ১৬. Test isolation কী, আর test order কেন গুরুত্বপূর্ণ?

**ছোট উত্তর:** প্রতিটি test নিজের ডাটা সাজাবে আর একা, যেকোনো ক্রমে, অন্য test-এর সাথে পাস করবে। শেয়ার করা mutable state লুকানো order dependence আর flaky ব্যর্থতা বানায়।

**উদাহরণ:** প্রতি test-এর পরে DB transaction rollback করুন। প্রতি test-এ অনন্য email। `beforeEach`-এ mock reset। test one কখনো test two-র বানানো user-এর উপর নির্ভর করবে না।

**বিস্তারিত:**
- Parallel runner state leak বাড়ায়। একা পাস করা test পূর্ণ run-এ ব্যর্থ হতে পারে।
- দরকারে সময় freeze আর random ডাটা seed করুন।
- Environment variable আর temp ফাইল পরিষ্কার করুন।
- Reset ছাড়া mutable singleton client শেয়ার করবেন না।
- Factory দিয়ে শুধু দরকারি ডাটা বানান।
- Suite শুধু নির্দিষ্ট ক্রমে ব্যর্থ হলে leak খুঁজুন। Runner-কে এক worker-এ বাঁধবেন না।

![অ্যানিমেশন: প্রশ্ন ১৬. Test isolation কী, আর test order কেন গুরুত্বপূর্ণ?](../images/anim-bn-sec-18-18.svg)

---

## প্রশ্ন ১৭. File upload কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Test ফাইল দিয়ে ছোট multipart request পাঠান, endpoint ডাকুন, status, metadata আর সংরক্ষিত byte assert করুন। বাতিলের case-ও টেস্ট করুন: খুব বড়, ভুল type, খারাপ filename, ফাইল নেই।

**উদাহরণ:**
```python
files = {"file": ("photo.png", b"\x89PNG...", "image/png")}
res = client.post("/upload", files=files)
assert res.status_code == 201
assert res.json()["size"] == len(b"\x89PNG...")
```

**বিস্তারিত:**
- Test-এ temp folder বা fake object store। পরে পরিষ্কার করুন।
- শুধু extension নয়, কনটেন্ট থেকে file type দেখুন।
- `../../secret.txt`-এর মতো path traversal নাম টেস্ট করুন।
- Size limit ঠিক সীমায়, একটু নিচে আর একটু উপরে টেস্ট করুন।
- খালি ফাইল আর duplicate filename টেস্ট করুন।
- Auth নেই আর virus scan ব্যর্থতার টেস্ট দিন।

![অ্যানিমেশন: প্রশ্ন ১৭. File upload কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-18-19.svg)

---

## অতিরিক্ত প্রশ্ন ১: Test-এ timezone সমস্যা কীভাবে এড়াবেন?

**ছোট উত্তর:** সবসময় UTC-তে সংরক্ষণ আর হিসাব করুন, শুধু দেখানোর সময় local timezone-এ বদলান। Test-এ সময় freeze করুন আর DST/মধ্যরাতের কিনারা টেস্ট করুন।

**বিস্তারিত:**
- `datetime.now()` নয়, timezone-aware `datetime.now(timezone.utc)`।
- DB-তে `timestamptz` ব্যবহার করুন।
- "আজ" ধরে নেওয়া test CI-তে অন্য দিনে ব্যর্থ হতে পারে।
- DST পরিবর্তনের দিনে এক ঘণ্টা যোগ/বিয়োগের হিসাব টেস্ট করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Test-এ timezone সমস্যা কীভাবে এড়াবেন?](../images/anim-bn-sec-18-20.svg)

---

## অতিরিক্ত প্রশ্ন ২: Contract testing কীভাবে কাজ করে?

**ছোট উত্তর:** Consumer আর provider API আকার নিয়ে চুক্তি রাখে। Consumer test প্রত্যাশিত request/response সংরক্ষণ করে; provider সেই চুক্তির বিরুদ্ধে টেস্ট করে। দুটো service একসাথে না চালিয়েও integration ভাঙা ধরা পড়ে।

**বিস্তারিত:**
- Pact-এর মতো tool consumer-driven contract বানায়।
- Provider চুক্তি পাস না করলে deploy আটকান।
- Schema validation (OpenAPI/JSON Schema) হালকা বিকল্প।
- Contract test E2E-র পূর্ণ খরচ ছাড়াই API ভাঙা ধরে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Contract testing কীভাবে কাজ করে?](../images/anim-bn-sec-18-21.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Test-এ database migration কীভাবে সামলাবেন?

**ছোট উত্তর:** Test DB-তে production-এর মতো একই migration চালান, একবার per session। Schema হাতে বানাবেন না। Migration টেস্ট করুন: খালি DB থেকে চালালে কাজ করে, আর আগের version থেকে আপগ্রেডও কাজ করে।

**বিস্তারিত:**
- Migration ইতিহাস production-এর সাথে মেলান।
- Test-এ `create_all` নয়, আসল migration চালান, যাতে migration বাগ ধরা পড়ে।
- Rollback/forward compatibility টেস্ট করুন।
- ধীর migration থাকলে test session-এ একবার চালিয়ে snapshot/template DB ব্যবহার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Test-এ database migration কীভাবে সামলাবেন?](../images/anim-bn-sec-18-22.svg)

---

## Scenario প্রশ্ন

**"CI-তে test পাস, local-এ ব্যর্থ।"**
- Environment আলাদা: DB version, timezone, env var।
- Test order বা শেয়ার করা state।
- Dependency version lock করুন, container দিয়ে একই environment।

**"Bug fix-এর পরে test যোগ করলাম, কিন্তু কখনো ব্যর্থ হয় না।"**
- Test আসল bug reproduce করছে কি না দেখুন।
- Fix-এর আগে test ব্যর্থ হচ্ছে কি না যাচাই করুন।
- Assertion সঠিক ফল দেখছে কি না দেখুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-18-23.svg)

---

## দ্রুত রিভিশন: Testing-এর সেরা ১০ প্রশ্ন

1. Test pyramid: unit, integration, E2E
2. ভালো test-এর বৈশিষ্ট্য
3. External edge mock করুন, নিজের logic নয়
4. Integration test-এ আসল DB, প্রতি test-এ rollback
5. TDD red-green-refactor আর বাগ fix
6. Flaky test: কারণ আর সমাধান
7. Coverage বনাম assertion quality
8. Async code, job, queue, idempotency
9. দ্রুত CI: ভাগ, cache, parallel, budget
10. Production বাগ: reproduce, fix, ফাঁক বন্ধ

![অ্যানিমেশন: দ্রুত রিভিশন: Testing-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-18-24.svg)
