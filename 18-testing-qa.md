# 18. Testing and QA for Senior Roles

![The test pyramid and test types](images/testing-pyramid.png)

**Animation** (it loops by itself): write a failing test, make it pass with simple code, then refactor while the tests stay green.

![Animated: TDD loop, red, green, refactor](images/anim-tdd-loop.svg)

## In simple words

- Many fast unit tests, some integration tests, few slow end-to-end tests.
- A test should check behavior, not private details of the code.
- Tests must be able to fail. If a test never fails, it checks nothing.
- A flaky test is a bug. Do not just re-run it.
- Mock at the edge (network, time, DB), not your own logic.
- Fast, reliable CI tests are what let a team deploy many times a day.

**Watch free videos:**
- [Testing pyramid explained](https://www.youtube.com/results?search_query=testing+pyramid+explained)
- [Unit vs integration vs end to end tests](https://www.youtube.com/results?search_query=unit+vs+integration+vs+e2e+tests)
- [How to write good tests](https://www.youtube.com/results?search_query=how+to+write+good+unit+tests)

![Animated: In simple words](images/anim-sec-18-1.svg)

---

## Easy example: Test an API endpoint with a real test DB

**Short answer:** Arrange the data, act with one request, assert the response, then clean up. Run the test against a real test database, not a fake.

**Step-by-step flow:**
1. Open the test database and start a transaction.
2. Arrange: insert one user and one post.
3. Act: call `client.get("/posts/1")`.
4. Assert: status is `200`, and the JSON has the post title.
5. Cleanup: roll back the transaction. The database is clean again.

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

![Animated flow: setup, arrange, act, assert, rollback](images/anim-easy-18.svg)

**Why it works:**
- The test proves the route, validation, query, and JSON shape work together.
- Rollback removes setup cost and keeps tests independent.
- One behavior per test makes a failure easy to understand.
- In an interview: "I test through the API with a real database, and mock only external services."

![Animated: Easy example: Test an API endpoint with a real test DB](images/anim-sec-18-17.svg)

---

## Q1. Explain the test pyramid and the main test types.

**Short answer:** Unit tests check one small piece fast. Integration tests check parts together with real DB/HTTP. End-to-end tests drive the whole app like a user. Keep many unit tests, fewer integration tests, and only a few E2E tests because they are slow and fragile.

**Deep dive:**
- **Unit test:** one function or class, no network, no real DB, runs in milliseconds.
- **Integration test:** app + real Postgres/Redis via containers (Testcontainers), real migrations, real SQL. Slower but catches wiring bugs.
- **End-to-end (E2E):** browser or full API flow. Small number of critical paths: login, checkout, signup.
- **Contract test:** checks that service A and service B agree on the API shape, without running both together.
- **Smoke test:** quick check after deploy that the app is alive and the main page works.
- Shape of the pyramid: wide bottom (many unit), narrow top (few E2E). Some teams use a "testing trophy": integration is the biggest layer.
- If E2E tests are your main safety net, the suite will be slow and flaky. Add tests lower down.

![Animated: Q1. Explain the test pyramid and the main test types.](images/anim-sec-18-2.svg)

---

## Q2. What makes a good test?

**Short answer:** It is fast, deterministic, independent, and tests one behavior. It has a clear name. It sets up only the data it needs. It fails with a message that tells you what broke.

**Deep dive:**
- **Arrange–Act–Assert:** set up, do one action, check one result.
- One logical assertion group per test. Do not test five things in one test.
- Name the behavior: `test_rejects_expired_token`, not `test_auth_2`.
- No shared mutable state between tests. Each test creates its own data (factory/builder).
- No order dependency. Every test must pass alone and in any order.
- Deterministic time: inject a clock or freeze time. Do not use `sleep(2)`.
- Deterministic IDs: use factories or seeded random data.
- Test public behavior, not private helpers. If you test private internals, refactoring breaks tests without real bugs.
- Prefer testing through the public interface (HTTP endpoint, service method), not internal fields.
- A good test documents the requirement. When it fails, the name tells you which rule broke.

![Animated: Q2. What makes a good test?](images/anim-sec-18-3.svg)

---

## Q3. What should you mock, and what should you not mock?

**Short answer:** Mock what you do not own or what is slow and unpredictable: third-party APIs, email, payments, time. Do not mock your own business logic. Use a real database in integration tests, ideally in a container.

**Deep dive:**
- **Good to fake:** external HTTP APIs (Stripe, email), clock, random numbers, file system downloads, message broker when not under test.
- **Bad to mock:** your own classes, the ORM, the framework routing, SQL behavior. Mocked SQL hides real bugs like N+1 or constraint failures.
- **Fakes are better than mocks:** a fake repository in memory, a fake queue with a list. Mocks lock the test to exact call order.
- **Verify behavior, not calls:** with a mock you often assert "it called send_email once". That is fine for an external side effect, but not as the only check.
- Use contract tests or recorded fixtures for third-party APIs. Record real responses once, replay them.
- For time: pass a clock function or use `freezegun`/`@sinonjs/fake-timers`.
- In Python: `pytest` fixtures, `responses`/`respx` for HTTP, `monkeypatch` for small patches.
- In Node: `vitest`/`jest` with `msw` for HTTP mocks, `Testcontainers` for a real Postgres.
- Too many mocks is a warning sign: the code has too many hard dependencies. Inject them.

![Animated: Q3. What should you mock, and what should you not mock?](images/anim-sec-18-4.svg)

---

## Q4. How do you test a database-backed API?

**Short answer:** Run a real database (container) in tests, run migrations once, wrap each test in a transaction that rolls back, and create only the data you need per test. Test the API or service layer, and check the data that was written.

**Deep dive:**
- Use Testcontainers or a CI service container for Postgres/MySQL/Redis. Same engine and version as production.
- Start DB once per test session (image pull is slow). Migrate once. Truncate or rollback between tests.
- Per-test data factories with override options. Avoid one giant fixture JSON for the whole suite.
- Parallel runs: separate schema or separate DB per worker.
- Verify side effects: row created, status changed, event sent to an outbox table.
- Test constraints too: duplicate email must fail, foreign key must fail.
- Test transactions: rollback on error, retry on serialization failure.
- Test with production-like settings: strict SQL mode, not SQLite when production is Postgres.
- Keep integration tests under a few minutes. Split them from unit tests (separate marker/tag) so local unit runs stay fast.

![Animated: Q4. How do you test a database-backed API?](images/anim-sec-18-5.svg)

---

## Q5. What is TDD, and when is it useful outside of writing tests?

**Short answer:** TDD is: write a failing test, write the smallest code to pass, then refactor. It is not a rule for every change. It gives the best value on complex logic, bug fixes, and code with hard-to-guess requirements.

**Deep dive:**
- Red → green → refactor. Do not skip the refactor step.
- **Bug fix:** first write a test that reproduces the bug. It should fail. Then fix. The bug cannot return.
- **Complex logic:** pricing rules, permissions, date math, state machines. TDD forces small steps and clear interfaces.
- **Hard to test = bad design:** if a unit needs ten mocks, the dependencies are tangled. TDD exposes this early.
- **When TDD is awkward:** UI layout, exploratory prototypes, glue code. Use it where the cost is low.
- Exploratory code: write tests after you understand the shape. Do not force TDD on a prototype.
- Legacy code: add a characterization test around current behavior before changing it.
- TDD is a design tool. Good tests push you toward small functions with clear inputs.

![Animated: Q5. What is TDD, and when is it useful outside of writing tests?](images/anim-sec-18-6.svg)

---

## Q6. What causes flaky tests, and how do you fix them?

**Short answer:** Flaky tests come from time, ordering, shared state, async waits, network, and randomness. Fix the root cause with explicit waits, deterministic data, and isolation. Do not add retries to hide it.

**Deep dive:**
- **Fixed sleeps:** `sleep(2)` is too short on slow CI and too slow everywhere. Wait for a condition with a timeout (poll until element visible).
- **Async timing:** UI tests wait for the real state (network idle, element visible), not a fixed delay.
- **Shared state:** tests touching the same user/row in parallel. Give each test unique IDs or isolate DB per worker.
- **Order dependency:** test B passes only after test A. Run tests in random order to find this.
- **Time and timezone:** tests that assume "today" or local timezone. Freeze time, use UTC.
- **Randomness and UUIDs:** assert on shape/constraints, not exact values. Seed random.
- **Network:** real third-party calls. Mock them.
- **Animations:** disable animations in E2E, wait for stable elements.
- **Quarantine:** remove a flaky test from the blocking suite, fix it or delete it. Track flaky rate as a metric.
- Never accept "just re-run CI". Re-runs hide real race conditions.

![Animated: Q6. What causes flaky tests, and how do you fix them?](images/anim-sec-18-7.svg)

---

## Q7. What is the difference between code coverage and test quality?

**Short answer:** Coverage measures which lines ran in tests. It does not measure whether the test checks the right result. High coverage with weak assertions is common. Use coverage to find untested code, not as a target to hit.

**Deep dive:**
- **Line coverage:** executed lines. **Branch coverage:** both sides of `if`. **Mutation coverage:** change the code slightly and see if a test fails. Mutation testing measures assertion strength best (slow, run on critical modules).
- 100% coverage tests that code does not crash. That is not the same as correct.
- Low coverage on critical code (auth, payments, billing) is a real risk. High coverage on generated code is noise.
- A PR that lowers coverage in core modules: ask for tests. Do not fail builds on one global percentage.
- Prefer testing behavior and edge cases: empty input, zero, very large values, error paths, concurrency.
- Look for untested error branches. Happy path tests are easy and common.
- Require tests for bug fixes and new features in critical modules. Keep the rule simple.

![Animated: Q7. What is the difference between code coverage and test quality?](images/anim-sec-18-8.svg)

---

## Q8. How do you test async code, background jobs, and messages?

**Short answer:** Wait for the job or message to finish with a bounded wait. Use real queues in integration tests or in-memory fakes in unit tests. Make tests wait for the side effect, not for a timeout. Reset the fake queue between tests.

**Deep dive:**
- Background jobs:
  - Unit test the job function directly with plain data.
  - Integration test: enqueue, run worker inline or wait for broker ack, then assert DB/state.
  - For long jobs, split logic into small testable steps. Test the step, not the whole pipeline.
- Message consumers (Kafka, SQS):
  - Fake broker in unit tests (in-memory list).
  - Integration test with a real broker container for group/offset behavior when it matters.
  - Test duplicate delivery: the handler must be idempotent. Send the same message twice and check one result.
  - Test failure: poison message goes to retry/DLQ, not an infinite loop.
- Async HTTP code (asyncio/Node):
  - `await` the task and assert. Use `asyncio.wait_for` with a timeout so tests do not hang.
  - Check that errors are caught, not logged and swallowed.
  - Use `httpx.AsyncClient` + ASGI transport in FastAPI tests; no real socket needed.
- Never assert "something happened later" with `sleep`. Poll with a timeout and clear error message.

![Animated: Q8. How do you test async code, background jobs, and messages?](images/anim-sec-18-9.svg)

---

## Q9. How do you run tests in CI fast and reliably?

**Short answer:** Split unit and integration tests. Run them in parallel. Cache dependencies. Fail fast on lint/type check. On slow suites, run only affected tests per change when possible, and run the full suite before merge or nightly.

**Deep dive:**
- Order in CI: lint → type check → unit → integration → build image → E2E on a preview environment.
- Cache: package manager cache, Docker layer cache. Do not cache test results.
- Parallelize: split tests across shards by timing data (e.g. 4 shards). Keep tests balanced.
- Unit tests should finish in seconds locally. If not, find the slow setup (DB per test, heavy imports).
- Make test DB startup shared per session or per worker.
- Isolate E2E: one preview environment per PR or per merge queue. Share nothing.
- Retries: only for infra errors with a clear cap, and report retried tests as a warning.
- Artifacts on failure: screenshots, video, logs, request IDs. Debugging from logs alone is slow.
- Pre-commit hooks for fast checks (format, lint, unit tests on changed files). CI is the source of truth.
- Keep a test dashboard. Track duration, flaky rate, failure reasons.

![Animated: Q9. How do you run tests in CI fast and reliably?](images/anim-sec-18-10.svg)

---

## Q10. Scenario: the test suite takes 45 minutes, and people skip it. What do you do?

**Answer structure:**
1. Measure first: find the slowest tests and slowest phases (DB startup, migrations, E2E, dependency install).
2. Split by type: unit (fast, run on every push), integration (run on PR), E2E (critical paths only, run on preview env).
3. Cut E2E: keep only top user journeys. Move checks down to integration or unit layers.
4. Fix isolation: DB per worker, rollback per test, parallel shards.
5. Cache dependencies and images. Run lint and type check in parallel with tests.
6. Run only tests related to changed files in pre-push; keep the full suite before merge or nightly.
7. Set a budget: PR suite under 10 minutes. Alert when it grows past it.
8. Report the result: shorter pipeline, fewer skipped runs, same or better bug detection.

![Animated: Q10. Scenario: the test suite takes 45 minutes, and people skip it. What do you do?](images/anim-sec-18-11.svg)

---

## Q11. Scenario: production has a bug that tests did not catch. What now?

**Answer structure:**
1. Reproduce it in a test or local environment. Capture the exact input and state.
2. Write a failing test that matches the production bug. Confirm it fails for the same reason.
3. Fix the root cause, not just the symptom.
4. Confirm the test passes, and that it failed before the fix.
5. Ask why the tests missed it: missing case, mocked layer hid the bug, environment differs (DB version, timezone, config), or race condition.
6. Close that gap: add the missing case to the suite, fix or reduce the wrong mock, add a contract/integration test.
7. If a process gap caused it, add a small guard: migration check, config validation, smoke test after deploy.
8. Share a short postmortem: cause, fix, test added, prevention.

![Animated: Q11. Scenario: production has a bug that tests did not catch. What now?](images/anim-sec-18-12.svg)

---

## Q12. How do you test time, randomness, and external APIs?

**Short answer:** Inject clocks and randomness so tests control them. Freeze time for date logic, seed random generators, replace external HTTP with a fake server, and replace sleeps with event-based waits.

**Deep dive:**
- Wrap `datetime.now()` in a small module or pass a `clock` dependency. Use `freezegun` or `time-machine` in Python, or fake timers in JS.
- Test around midnight, month ends, leap years, and DST changes.
- Inject a random seed or a generator function; property tests with a fixed seed reproduce failures.
- For third-party APIs, use a local fake server that returns real contract shapes.
- Add one contract test against the provider's sandbox on a schedule to catch API changes.
- Never depend on the real internet in unit tests. Mark slow sandbox tests separately.
- Replace `sleep(5)` with the code's own signal. That avoids slow, flaky tests.

![Animated: Q12. How do you test time, randomness, and external APIs?](images/anim-sec-18-14.svg)

---

## Q13. What are test fixtures and factories, and why do they help?

**Short answer:** A fixture is reusable setup a test needs, like a DB connection or app client. A factory is a function that builds a valid test object with defaults. Tests set only the fields that matter to them.

**Easy example:**
```python
def make_user(email="a@example.com", role="member"):
    return User(email=email, role=role)

def test_admin_can_delete(make_admin, client):
    admin = make_admin()
    res = client.delete(f"/users/{admin.id}")
    assert res.status_code == 204
```

**Deep dive:**
- Follow Arrange, Act, Assert. Put the setup in a fixture or factory, not in the test body.
- Give factories valid defaults. Each test overrides only the relevant fields.
- Pytest fixtures use `yield` for teardown. Keep function scope for mutable data.
- Django has `factory_boy`. Jest and Vitest have `beforeEach` and helper functions.
- Do not share mutable global data between tests. It creates hidden order dependence.
- Too much fixture magic hides logic. Keep setup small and readable.

![Animated: Q13. What are test fixtures and factories, and why do they help?](images/anim-sec-18-15.svg)

---

## Q14. How do you test a webhook receiver?

**Short answer:** Send requests signed with a test secret. Assert the handler processes them, returns `200` fast, and is idempotent for retries. Also test bad signatures, replay, and duplicate delivery.

**Easy example:**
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

**Deep dive:**
- Verify the signature over the raw body, not parsed JSON. Use a constant-time compare.
- Reject old timestamps to stop replay attacks.
- Return `2xx` quickly, then process the event in a background job.
- Store `event_id` with a unique constraint. A duplicate is acknowledged but skipped.
- Test unknown event types, duplicate event IDs, and invalid signatures.
- Log the event id and status. Alert on repeated failures.

![Animated: Q14. How do you test a webhook receiver?](images/anim-sec-18-16.svg)

---

## Q15. What is snapshot testing, and when is it a bad fit?

**Short answer:** A snapshot test saves output and fails when it changes. It is fast for small, stable UI or serialized data. It is a bad fit for large trees that change often, because people update snapshots without reading the diff.

**Easy example:**
```js
expect(render(<Badge label="New" />)).toMatchSnapshot();
```
Keep the snapshot small. Review the diff on every pull request.

**Deep dive:**
- A snapshot records what the code did, not what it should do. Add explicit assertions for important behavior.
- Large UI snapshots fail on unrelated markup changes. That trains people to press update.
- Never snapshot timestamps, random IDs, or animations.
- Use inline snapshots for tiny outputs so the expected value sits near the test.
- Update with `-u` only on purpose, and read the diff.
- Delete snapshots for removed components.

![Animated: Q15. What is snapshot testing, and when is it a bad fit?](images/anim-sec-18-20.svg)

---

## Q16. What is test isolation, and why does test order matter?

**Short answer:** Each test must set up its own data and pass alone, in any order, and with other tests. Shared mutable state creates hidden order dependence and flaky failures.

**Easy example:** Roll back the database transaction after each test. Use a unique email per test. Reset mocks in `beforeEach`. Never let test one depend on a user created by test two.

**Deep dive:**
- Parallel runners amplify state leaks. A test that passes alone can fail in a full run.
- Freeze time and seed random data when the test needs them.
- Clean up environment variables and temp files.
- Do not share a mutable singleton client without reset.
- Use factories to create only the data the test needs.
- If a suite fails only in a certain order, find the leak. Do not make the runner use one worker.

![Animated: Q16. What is test isolation, and why does test order matter?](images/anim-sec-18-18.svg)

---

## Q17. How do you test file uploads?

**Short answer:** Send a small multipart request with a test file, call the endpoint, and assert status, metadata, and stored bytes. Also test rejection cases: too big, wrong type, bad filename, and no file.

**Easy example:**
```python
files = {"file": ("photo.png", b"\x89PNG...", "image/png")}
res = client.post("/upload", files=files)
assert res.status_code == 201
assert res.json()["size"] == len(b"\x89PNG...")
```

**Deep dive:**
- Use a temp folder or a fake object store in tests. Clean up after.
- Check the file type from content, not only the filename extension.
- Test a path traversal name like `../../secret.txt`.
- Test the size limit at the exact boundary, just under and just over.
- Test an empty file and a duplicate filename.
- Add tests for missing auth and for virus scan failures.

![Animated: Q17. How do you test file uploads?](images/anim-sec-18-19.svg)

---

## Quick revision: top 10 testing questions

1. Test pyramid: unit, integration, E2E
2. Properties of a good test
3. Mock external edges, not own logic
4. Real DB in integration tests, rollback per test
5. TDD red-green-refactor and bug fixes
6. Flaky tests: causes and fixes
7. Coverage vs assertion quality
8. Async code, jobs, queues, idempotency
9. Fast CI: split, cache, parallel, budget
10. Bug in production: reproduce, fix, close the gap

![Animated: Quick revision: top 10 testing questions](images/anim-sec-18-13.svg)
