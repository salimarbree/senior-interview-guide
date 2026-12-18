# ১৪. FastAPI (সিনিয়র রোল)

![FastAPI request flow](../images/fastapi-flow.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): একটি request Uvicorn, dependency, Pydantic validation আর endpoint পার হয়। Response JSON হয়ে ফেরে।

![অ্যানিমেশন: FastAPI request flow](../images/anim-fastapi-flow.svg)

## সহজ কথায়

- FastAPI API-র জন্য Python web framework। এটি Starlette (web) আর Pydantic (ডাটা)-র উপর তৈরি।
- Input-এ type লিখুন। FastAPI সেগুলো দেখে আর ভুল input-এ পরিষ্কার 422 error দেয়।
- `Depends()` সাধারণ logic শেয়ার করে: auth, DB session, settings।
- Async library-তে `async def`। Sync library-তে সাধারণ `def`।
- `async def`-এর ভেতরে একটি blocking call ওই worker-এর সব request থামায়।
- Nginx-এর পেছনে Uvicorn worker দিয়ে চালান। Timeout আর health check দিন।

**ফ্রি ভিডিও দেখুন:**
- [FastAPI tutorial for beginners](https://www.youtube.com/results?search_query=fastapi+tutorial+for+beginners)
- [FastAPI async and dependencies](https://www.youtube.com/results?search_query=fastapi+async+dependencies+explained)
- [FastAPI with SQLAlchemy and PostgreSQL](https://www.youtube.com/results?search_query=fastapi+sqlalchemy+postgresql+tutorial)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-14-1.svg)

---

## সহজ উদাহরণ: Sign up আর welcome email পাঠানো

**ছোট উত্তর:** Body validate করুন, ইউজার সেভ করুন, আর দ্রুত response দিন। ধীর welcome email response-এর পরে background task-এ পাঠান।

**ধাপে ধাপে:**
1. Client email আর password দিয়ে `POST /signup` পাঠায়।
2. Pydantic field দেখে। ভুল input আপনার code চলার আগেই `422` দেয়।
3. Endpoint password hash করে ইউজার DB-তে সেভ করে।
4. `send_welcome_email(email)` background task হিসেবে যোগ করে।
5. FastAPI নতুন ইউজারসহ `201` দেয়। Email reply-এর পরে চলে।

```python
from fastapi import BackgroundTasks

@app.post("/signup", status_code=201, response_model=UserOut)
def signup(body: SignupIn, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    user = create_user(db, body.email, hash_password(body.password))
    tasks.add_task(send_welcome_email, user.email)
    return user
```

![চলমান ফ্লো: signup validate, ইউজার সেভ, background email, response](../images/anim-bn-14.svg)

**কী হচ্ছে:** ইউজার email service-এর অপেক্ষা করে না।

**কেন হচ্ছে:** Background task একই process ব্যবহার করে। ভারী বা retry দরকারি কাজে Celery বা RQ-র মতো queue।

**ইন্টারভিউ টিপ:** বলুন, "Response path ছোট রাখুন। ধীর side effect queue বা background task-এ নিন।"

![অ্যানিমেশন: সহজ উদাহরণ: Sign up আর welcome email পাঠানো](../images/anim-bn-sec-14-2.svg)

---

## প্রশ্ন ১. FastAPI কী, আর Django ও Flask-এর সাথে তুলনা?

**ছোট উত্তর:** FastAPI API-র জন্য আধুনিক ASGI framework। Django পূর্ণ framework (admin, ORM, template)। Flask ছোট WSGI framework। FastAPI ডিফল্টে async, স্বয়ংক্রিয় validation আর OpenAPI doc দেয়।

| | FastAPI | Django | Flask |
|-|---------|--------|-------|
| Interface | ASGI (async, WebSocket) | ডিফল্টে WSGI, ASGI ঐচ্ছিক | WSGI |
| Validation | Pydantic model | Form / DRF serializer | হাতে বা extension |
| Docs | `/docs`-এ OpenAPI | DRF + drf-spectacular | Extension |
| Admin, ORM | বিল্ট-ইন নেই | আছে | Extension (SQLAlchemy) |
| ভালো যেখানে | API, async I/O, ML service | পূর্ণ web app আর admin | ছোট service |

**বিস্তারিত:**
- FastAPI **Starlette** (routing, middleware, request) আর **Pydantic** (validation, serialization)-র উপর।
- `Depends()` দিয়ে dependency injection auth, DB session, config-এর মূল প্যাটার্ন।
- ডাটাবেসের সাথে বাঁধা নয়। SQLAlchemy 2 (async), SQLModel, বা raw driver (asyncpg)।
- Admin, auth, ORM বিল্ট-ইন চাইলে Django। উচ্চ I/O concurrency সহ ফোকাসড HTTP API-তে FastAPI।

![অ্যানিমেশন: প্রশ্ন ১. FastAPI কী, আর Django ও Flask-এর সাথে তুলনা?](../images/anim-bn-sec-14-3.svg)

---

## প্রশ্ন ২. Path, query আর body parameter কীভাবে কাজ করে, আর validation কীভাবে?

**ছোট উত্তর:** Type আর default দিয়ে parameter ঘোষণা করুন। FastAPI সেগুলো path, query string, বা body থেকে পড়ে, Pydantic দিয়ে validate করে, আর ভুল input function চলার আগেই 422 দিয়ে বাতিল করে।

**বিস্তারিত:**
```python
from fastapi import APIRouter, Query, Path
from pydantic import BaseModel, Field, EmailStr

class UserIn(BaseModel):
    email: EmailStr
    age: int = Field(ge=18, le=120)
    name: str = Field(min_length=1, max_length=80)

@router.post("/users/{user_id}", status_code=201)
async def create_user(
    user_id: int = Path(gt=0),
    notify: bool = Query(default=True),
    payload: UserIn = ...,
):
    ...
```
- Signature-এর simple type path/query param। Pydantic model JSON body।
- আধুনিক রীতিতে `Annotated[UserIn, Body()]` আর `Annotated[int, Query(gt=0)]`।
- শেয়ার করা limit Pydantic model-এ দিন, হাতে `if` check নয়।
- Validation error 422 দেয় field আর কারণের তালিকাসহ। ফ্রি আর সামঞ্জস্যপূর্ণ।
- Business rule (unique, permission, state transition) service layer-এ validate করুন।
- Request আর response model আলাদা রাখুন। DB model সরাসরি ফেরত দেবেন না।

![অ্যানিমেশন: প্রশ্ন ২. Path, query আর body parameter কীভাবে কাজ করে, আর validation কীভাবে?](../images/anim-bn-sec-14-4.svg)

---

## প্রশ্ন ৩. Response model কী, আর কেন গুরুত্বপূর্ণ?

**ছোট উত্তর:** `response_model` (বা return type) ঠিক করে কী বেরোবে। FastAPI model-এ নেই এমন field বাদ দেয়, আকার দেখে, আর OpenAPI-তে document করে। এতে password hash বা internal field ফাঁস ঠেকায়।

**বিস্তারিত:**
```python
class UserOut(BaseModel):
    id: int
    email: str
    model_config = {"from_attributes": True}  # read from ORM object

@router.get("/users/{user_id}", response_model=UserOut)
async def get_user(user_id: int): ...
```
- Endpoint বাড়তি field দিলে সেগুলো বাদ যায়। দরকারি field না দিলে server error। দুটোই দরকারি নিরাপত্তা check।
- `status_code=` দিয়ে status ঠিক করুন (create-এ 201, body ছাড়া delete-এ 204)।
- Client optional field অনুপস্থিত আশা করলে তবেই `response_model_exclude_none=True`।
- পুরোনো client চালু রাখতে response model version করুন।
- Error document করুন: `responses={404: {"description": "Not found"}}`।

![অ্যানিমেশন: প্রশ্ন ৩. Response model কী, আর কেন গুরুত্বপূর্ণ?](../images/anim-bn-sec-14-5.svg)

---

## প্রশ্ন ৪. `Depends` দিয়ে dependency injection কীভাবে কাজ করে?

**ছোট উত্তর:** `Depends(fn)` endpoint-এর আগে `fn` ডাকে আর ফল দেয়। Dependency অন্য dependency-র উপর নির্ভর করতে পারে। Response-এর পরে cleanup-এ `yield` ব্যবহার করুন, যেমন DB session বন্ধ।

**বিস্তারিত:**
```python
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/token")

async def get_db():
    async with SessionLocal() as session:
        yield session

async def get_current_user(
    token: str = Depends(oauth2),
    db: AsyncSession = Depends(get_db),
) -> User:
    user = await decode_and_load_user(token, db)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    return user

@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    return user
```
- Dependency ডিফল্টে প্রতি request-এ cache হয়। নতুন call দরকারে `use_cache=False`।
- `Security(get_current_user, scopes=["admin"])` role check আর OAuth2 scope যোগ করে।
- `yield`-এর পরের cleanup error হলেও চলে। ছোট রাখুন: rollback/commit নীতি, ফাইল বন্ধ।
- প্রতি request-এ `get_db`-তে স্বয়ংক্রিয় commit করবেন না। পূর্ণ কাজ শেষে service-এ commit করুন।
- Class dependency (`Depends(ServiceClass)`) handler ছোট আর টেস্টযোগ্য রাখে।

![অ্যানিমেশন: প্রশ্ন ৪. Depends দিয়ে dependency injection কীভাবে কাজ করে?](../images/anim-bn-sec-14-6.svg)

---

## প্রশ্ন ৫. `async def` বনাম `def` endpoint: কোনটি ব্যবহার করবেন?

**ছোট উত্তর:** ভেতরের সব call async হলেই `async def`। Sync library-তে সাধারণ `def`; FastAPI সেটি thread pool-এ চালায়। `async def`-এর ভেতরে blocking call ওই worker-এর সব request-এর event loop ব্লক করে।

**বিস্তারিত:**
- `async def` event loop-এ চলে: `asyncpg`, `httpx.AsyncClient`, async Redis, উচ্চ concurrency-তে ভালো।
- `def` AnyIO-র thread pool-এ চলে (প্রতি worker-এ ডিফল্ট ৪০ thread)। `requests`, `psycopg2`, ভারী sync SDK-তে ভালো।
- সাধারণ বাগ: `async def` endpoint-এ `requests.get()` বা `time.sleep()`। একটি ধীর call সব task থামায়।
- একটি blocking call-এর দ্রুত সমাধান: `await asyncio.to_thread(blocking_fn, arg)` বা `run_in_threadpool(...)`।
- Async client দরকারি sync `def` dependency মেশাবেন না। পুরো call path-এ একই রীতি।
- Async endpoint-এ timeout দিন: `async with asyncio.timeout(5): ...`।
- ভারী CPU কাজ (PDF, image, বড় হিসাব) process pool বা background worker-এ, endpoint-এ নয়।

![অ্যানিমেশন: প্রশ্ন ৫. async def বনাম def endpoint: কোনটি ব্যবহার করবেন?](../images/anim-bn-sec-14-7.svg)

---

## প্রশ্ন ৬. FastAPI-র সাথে SQLAlchemy কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** Startup-এ একবার async engine আর session factory বানান। Yield dependency দিয়ে প্রতি request-কে নিজের session দিন। N+1 এড়াতে `selectinload` বা `joinedload`। Transaction ছোট আর স্পষ্ট রাখুন।

**বিস্তারিত:**
```python
engine = create_async_engine(settings.db_url, pool_size=10, max_overflow=5)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

# Service function
async def create_order(db: AsyncSession, user_id: int, items: list[ItemIn]) -> Order:
    order = Order(user_id=user_id)
    db.add(order)
    await db.flush()                       # get order.id
    for it in items:
        db.add(OrderItem(order_id=order.id, ...))
    await db.commit()
    return order
```
- Pool sizing: `pool_size × workers` Postgres `max_connections`-এর নিচে থাকতে হবে। অনেক instance-এ PgBouncer।
- Eager loading:
```python
stmt = select(Order).options(selectinload(Order.items)).where(Order.user_id == uid)
```
- Async code-এ lazy loading এড়ান। Error দেয় বা লুকানো query চালায়। Relation স্পষ্টভাবে load করুন।
- External call বা লম্বা কাজের সময় session ধরে রাখবেন না। Connection ব্যস্ত থাকে।
- Alembic migration-এ `Base.metadata`; production-এ app start-এ table বানাবেন না।

![অ্যানিমেশন: প্রশ্ন ৬. FastAPI-র সাথে SQLAlchemy কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-14-8.svg)

---

## প্রশ্ন ৭. FastAPI-তে authentication আর authorization কীভাবে করবেন?

**ছোট উত্তর:** Login-এ OAuth2 password flow, ছোট আয়ুর JWT access token আর refresh token দিন। Dependency-তে JWT যাচাই করুন, ইউজার load করুন, তারপর endpoint বা service-এ role আর ownership দেখুন। Service-to-service call-এ API key বা mTLS।

**বিস্তারিত:**
- Password hashing: Argon2 (`argon2-cffi`) বা bcrypt। কখনো plain SHA-256 নয়।
- JWT check: signature, `alg` (allowlist `HS256`/`RS256`), `exp`, `iss`, `aud` যাচাই করুন। হাতে base64 নয়, library (`pyjwt`, `python-jose`)।
- Scope আর role: মোটা check-এ `oauth2_scheme` + `Security(..., scopes=["orders:write"])`। আসল authorization-এ প্রতি resource-এর ownership দেখুন (IDOR নয়)।
- Refresh token: DB/Redis-এ hash করে রাখুন, ব্যবহারে rotate করুন, logout বা চুরিতে revoke করুন। Access token ছোট (৫–১৫ মিনিট)।
- Internal service-এর API key: DB-তে hash, revoke/rotate, প্রতি key-তে rate limit।
- Request body-র `user_id` বা `role` বিশ্বাস করবেন না। যাচাই করা token/session থেকে ইউজার নিন।
- Login আর password reset-এ rate limiting দিন। ভুল ইউজার আর ভুল password-এ একই error দিন।

![অ্যানিমেশন: প্রশ্ন ৭. FastAPI-তে authentication আর authorization কীভাবে করবেন?](../images/anim-bn-sec-14-9.svg)

---

## প্রশ্ন ৮. Error আর validation response কীভাবে সামলাবেন?

**ছোট উত্তর:** Client বা business error-এ `HTTPException` raise করুন। সামঞ্জস্যপূর্ণ JSON আকারের জন্য exception handler দিন। অপ্রত্যাশিত error request ID সহ log করুন আর ভেতরের বিবরণ ছাড়া 500 দিন।

**বিস্তারিত:**
```python
class NotFound(Exception): ...

@app.exception_handler(NotFound)
async def not_found_handler(request, exc):
    return JSONResponse(status_code=404, content={"error": {"code": "not_found", "message": str(exc)}})

@router.get("/orders/{order_id}")
async def get_order(order_id: int, db=Depends(get_db)):
    order = await orders.get(db, order_id)
    if order is None:
        raise NotFound("Order not found")
    return order
```
- Validation error (422) `RequestValidationError` handler দিয়ে নতুন আকারে দেওয়া যায়।
- Client-কে কখনো raw exception বা SQL error দেবেন না। সার্ভারে log করুন।
- পুরো API-তে এক error আকার: `{"error": {"code": "...", "message": "..."}}`।
- DB error মেলান: unique violation → 409, not found → 404, deadlock/timeout → retry বা 503।
- 5xx alert monitoring-এ পাঠান। প্রতিটি 4xx-এ alert নয়।

![অ্যানিমেশন: প্রশ্ন ৮. Error আর validation response কীভাবে সামলাবেন?](../images/anim-bn-sec-14-10.svg)

---

## প্রশ্ন ৯. Middleware, CORS আর background task: কোনটা কোথায়?

**ছোট উত্তর:** Middleware প্রতিটি request মোড়ে (request ID, timing, security header, CORS)। Background task response-এর পরে ছোট, দ্রুত কাজ চালায়। আসল লম্বা বা retry দরকারি কাজ Celery বা RQ-র মতো queue-তে।

**বিস্তারিত:**
- CORS: স্পষ্ট origin তালিকাসহ `CORSMiddleware`। Credential-এর সাথে `allow_origins=["*"]` নয়।
- Response-এ middleware উল্টো ক্রমে চলে। হালকা রাখুন; দরকার ছাড়া middleware-এ DB ডাকবেন না।
- `@app.middleware("http")` header যোগ করে, সময় মাপে, status আর latency log করে। Request ID জুড়ে log-এ পাঠান।
- BackgroundTasks: audit log বা ছোট email-এ ভালো। টেকসই নয়: worker crash করলে task হারায়।
- Celery/RQ/Arq: retry, backoff, monitoring সহ টেকসই queue। Email, export, image, webhook-এ ব্যবহার করুন।
- Commit-এর পরে dispatch করুন (`on_commit` বা `commit()`-এর পরে স্পষ্ট call), যাতে rollback হওয়া ডাটার job না চলে।
- SSE আর বড় ফাইলে streaming response (`StreamingResponse`)। Generator ছোট রাখুন আর client disconnect সামলান।

![অ্যানিমেশন: প্রশ্ন ৯. Middleware, CORS আর background task: কোনটা কোথায়?](../images/anim-bn-sec-14-11.svg)

---

## প্রশ্ন ১০. FastAPI অ্যাপ কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** pytest-এর সাথে `TestClient` (বা `httpx.AsyncClient` + ASGITransport)। Auth/DB-র dependency override করুন। CI-তে আসল Postgres-এ টেস্ট করুন। Validation error, auth আর business rule কভার করুন।

**বিস্তারিত:**
```python
def test_create_order_forbids_other_user(client, other_user_token):
    r = client.post("/orders", json={"item_id": 1},
                    headers={"Authorization": f"Bearer {other_user_token}"})
    assert r.status_code == 403

def test_bad_input_returns_422(client):
    r = client.post("/users", json={"email": "not-an-email", "age": 10})
    assert r.status_code == 422
```
- `app.dependency_overrides[get_db] = override_get_db` টেস্ট session দেয়।
- Async টেস্টে `httpx.AsyncClient(transport=ASGITransport(app=app))` বা `pytest-asyncio`।
- OpenAPI contract টেস্ট করুন: response key আর status code স্থির থাকুক।
- আসল constraint সহ টেস্ট DB ব্যবহার করুন; SQLite Postgres আচরণ (lock, JSONB, array) লুকায়।
- Service-এর unit test HTTP ছাড়া, আর কম end-to-end টেস্ট API দিয়ে।

![অ্যানিমেশন: প্রশ্ন ১০. FastAPI অ্যাপ কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-14-12.svg)

---

## প্রশ্ন ১১. Production-এ FastAPI কীভাবে চালাবেন?

**ছোট উত্তর:** Nginx-এর পেছনে Gunicorn + `UvicornWorker` (বা Uvicorn `--workers`) দিয়ে একাধিক worker। Health check, DB pooling, timeout, structured log আর metric দিন। Production-এ কখনো `--reload` নয়।

**বিস্তারিত:**
- Worker: async worker-এ `(2 × CPU) + 1` দিয়ে শুরু, load test দিয়ে tune করুন। Memory limit দিন আর দরকারে N request পরে recycle।
- Health: `/health/live` process দেখে; `/health/ready` DB আর গুরুত্বপূর্ণ dependency দেখে।
- Graceful shutdown: SIGTERM সামলান, নতুন request নেওয়া বন্ধ, চলমান শেষ (proxy timeout-এর সাথে মেলান)।
- Timeout: proxy timeout > worker timeout > DB/external call timeout।
- Logging: request ID, route, status, duration সহ JSON log। Middleware আর trace-এ OpenTelemetry।
- Metric: p95/p99 latency, error rate, in-flight request, DB pool wait, event loop lag।
- Config: startup-এ env var থেকে Pydantic Settings; মান না থাকলে দ্রুত fail। Code-এ secret নয়।

![অ্যানিমেশন: প্রশ্ন ১১. Production-এ FastAPI কীভাবে চালাবেন?](../images/anim-bn-sec-14-13.svg)

---

## প্রশ্ন ১২. Scenario: একটি FastAPI endpoint ধীর, পুরো API টেনে নামাচ্ছে। কীভাবে debug করবেন?

**উত্তরের গঠন:**
1. পরিধি নিশ্চিত করুন: একটি route না সব? সব ধীর মানে worker loop ব্লক বা DB saturated।
2. Endpoint `async def` কিন্তু sync code (`requests`, sync DB driver, `time.sleep`, ভারী file I/O) ডাকছে কি না দেখুন। `def` বা `to_thread`-এ নিন, বা async driver।
3. Profile: প্রতি ধাপের সময় log করুন (DB, external call, serialization)। Worker-এ `py-spy` দিয়ে process কী করছে দেখুন।
4. DB দেখুন: ধীর query, missing index, N+1 (প্রতি request-এ query সংখ্যা), pool exhaustion।
5. External call দেখুন: timeout নেই, ধীর upstream, retry জমছে।
6. তাৎক্ষণিক প্রশমন: timeout দিন, worker বাড়ান, ভারী feature বন্ধ করুন, rollback।
7. প্রতিরোধ: latency metric আর p95-তে alert, route load test, query-count test।

![অ্যানিমেশন: প্রশ্ন ১২. Scenario: একটি FastAPI endpoint ধীর, পুরো API টেনে নামাচ্ছে। কীভাবে d](../images/anim-bn-sec-14-14.svg)

---

## প্রশ্ন ১৩. FastAPI-তে file upload আর streaming response কীভাবে?

**ছোট উত্তর:** Upload-এ `UploadFile`, size আর content type দেখুন, ফাইল object storage-এ রাখুন। বড় output-এ `StreamingResponse`। বিশাল ফাইল memory-তে পড়বেন না।

**বিস্তারিত:**
- `UploadFile` threshold-এর পরে disk-এ spool করে আর async `read()` দেয়। `File()` field framework parse করে।
- পুরো ফাইল পড়ার আগে সর্বোচ্চ size ঠিক করুন। শুধু `content_type` নয়, extension আর magic byte দেখুন।
- S3 বা অনুরূপে random key দিয়ে রাখুন। Signed URL বা নিয়ন্ত্রিত endpoint দিয়ে দিন।
- বড় export (CSV, log)-এ generator সহ `StreamingResponse`। `Content-Disposition` আর সঠিক media type দিন।
- অন্য service-এ upload-এ buffer না করে stream করুন।
- Timeout দিন আর temp ফাইল পরিষ্কার করুন। Scan ব্যর্থ ফাইল বাতিল করুন।
- শুধু ছোট happy-path নয়, বড় ফাইল আর খারাপ type দিয়ে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৩. FastAPI-তে file upload আর streaming response কীভাবে?](../images/anim-bn-sec-14-15.svg)

---

## প্রশ্ন ১৪. FastAPI endpoint-এ pagination, filtering আর sorting কীভাবে যোগ করবেন?

**ছোট উত্তর:** নিরাপদ default আর limit সহ query parameter, `Query` দিয়ে validate, SQL-এ filter আর sort, আর item-এর সাথে metadata (total, limit, next cursor) ফেরত দিন।

**উদাহরণ:**
```python
from typing import Literal
from fastapi import Query

@app.get("/posts")
def list_posts(
    q: str | None = None,
    sort: Literal["new", "top"] = "new",
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    ...
```

**বিস্তারিত:**
- `Query(ge=1, le=100)` বিশাল page আর negative offset ঠেকায়। Search string-এ `max_length` দিন।
- `Literal` বা column mapping দিয়ে sort field whitelist করুন। `ORDER BY`-তে কাঁচা input কখনো নয়।
- বড় table-এ keyset pagination (`after_id` বা `after_created_at`)। গভীর `OFFSET` ক্রমে ধীর হয়।
- `{items, total, limit, offset}` বা `{items, next_cursor}` আকারে ফেরত দিন।
- Filter ORM condition-এর তালিকা হিসেবে বানান। বড় unindexed column-এ `LIKE '%term%'` এড়ান।

![অ্যানিমেশন: প্রশ্ন ১৪. FastAPI endpoint-এ pagination, filtering আর sorting কীভাবে যোগ করবেন?](../images/anim-bn-sec-14-16.svg)

---

## প্রশ্ন ১৫. Router আর service দিয়ে FastAPI প্রজেক্ট কীভাবে সাজাবেন?

**ছোট উত্তর:** Domain অনুযায়ী ভাগ করুন। প্রতিটি router HTTP path আর input validation রাখে। Service business rule রাখে। Model DB table রাখে। `main.py` শুধু সব জোড়ে।

**উদাহরণ:**
```text
app/
  main.py        # create_app(), include_router
  db.py          # engine, SessionLocal, get_db
  users/
    router.py    # /users endpoints
    schemas.py   # Pydantic models
    models.py    # SQLAlchemy model
    service.py   # business logic
```

**বিস্তারিত:**
- `router = APIRouter(prefix="/users", tags=["users"])`। `main.py`-তে এক লাইনে include করুন।
- Router `get_db` আর service-এর উপর নির্ভর করে। এতে business logic থাকে না।
- টেস্ট `create_app()` import করে, তারপর টেস্ট DB-র জন্য `get_db` override করে।
- শেয়ার করা exception আর handler এক module-এ রাখুন, যাতে error response সব জায়গায় একই দেখায়।
- Import এক দিকে রাখুন: router -> service -> model। Circular import এড়ায়।

![অ্যানিমেশন: প্রশ্ন ১৫. Router আর service দিয়ে FastAPI প্রজেক্ট কীভাবে সাজাবেন?](../images/anim-bn-sec-14-17.svg)

---

## প্রশ্ন ১৬. FastAPI-তে health check endpoint কীভাবে যোগ করবেন?

**ছোট উত্তর:** ছোট endpoint দিন যা অ্যাপ traffic দিতে পারলে `200` দেয়। Liveness check-এ external call রাখবেন না, আর readiness check-এ DB-র মতো dependency দেখুন। দুটোই দ্রুত আর সস্তা রাখুন।

**উদাহরণ:**
```python
from fastapi import Depends
from sqlalchemy import text

@app.get("/health/live")
def live():
    return {"status": "ok"}

@app.get("/health/ready")
def ready(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ready"}
```

**বিস্তারিত:**
- Liveness DB-র উপর নির্ভর করলে DB outage-এ অ্যাপ বারবার restart হবে।
- Readiness DB বা cache ডেকে dependency ডাউন হলে `503` দিতে পারে।
- Health check-এ দামি query বা auth নয়। Load balancer এগুলো ঘন ঘন ডাকে।
- Public response-এ secret বা internal version দেখাবেন না।
- Traffic বেশি হলে dependency check এক-দুই সেকেন্ড cache করুন।
- Monitoring আর deploy script-এ endpoint টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৬. FastAPI-তে health check endpoint কীভাবে যোগ করবেন?](../images/anim-bn-sec-14-18.svg)

---

## প্রশ্ন ১৭. FastAPI-তে OpenAPI doc আর Swagger UI কী?

**ছোট উত্তর:** FastAPI route, type hint আর Pydantic model থেকে OpenAPI schema বানায়। `/docs` Swagger UI, `/redoc` ReDoc, `/openapi.json` schema দেয়। Title, tag, summary আর example যোগ করা যায়।

**উদাহরণ:**
```python
app = FastAPI(title="Orders API", version="1.0.0")

@app.get("/orders/{order_id}", tags=["orders"], summary="Get one order")
def get_order(order_id: int):
    ...
```

**বিস্তারিত:**
- `response_model` doc আর আসল response দুটোই ঠিক করে।
- `tags` দিয়ে endpoint দল করুন আর `summary` দিয়ে ছোট শিরোনাম।
- `Field(examples=[...])` বা `Body(examples={...})` দিয়ে example দিন।
- API internal হলে production-এ `/docs` বন্ধ বা সুরক্ষিত করুন।
- `/openapi.json` থেকে client generate করা যায়। Client code sync থাকে।
- Doc একটি contract। Endpoint বদলালে doc আপডেট করুন।

![অ্যানিমেশন: প্রশ্ন ১৭. FastAPI-তে OpenAPI doc আর Swagger UI কী?](../images/anim-bn-sec-14-19.svg)

---

## প্রশ্ন ১৮. BackgroundTasks বনাম Celery বা RQ কখন?

**ছোট উত্তর:** `BackgroundTasks` response-এর পরে একই FastAPI process-এ চলে। ছোট, দ্রুত, অগুরুত্বপূর্ণ কাজে। Celery বা RQ আলাদা worker process-এ retry আর queue সহ চালায়। ধীর, ভারী বা গুরুত্বপূর্ণ কাজে।

**উদাহরণ:** ছোট অ্যাপে welcome email-এ `BackgroundTasks`। Video conversion, payment retry, বা scheduled report-এ Celery।

**বিস্তারিত:**
- Process restart হলে `BackgroundTask` হারাতে পারে। Retry বা visibility নেই।
- Celery-তে Redis/RabbitMQ-র মতো broker, worker process, আর Flower-এর মতো monitoring দরকার।
- Background task idempotent করুন। Task একাধিকবার চলতে পারে।
- Request-এর DB session পরে task-এ আবার ব্যবহার করবেন না। নতুন session খুলুন।
- সময়, নির্ভরযোগ্যতা আর প্রত্যাশিত load দেখে বাছুন।
- ইউজার যার জন্য টাকা দেয় বা অপেক্ষা করে, তা queue-তে দিন।

![অ্যানিমেশন: প্রশ্ন ১৮. BackgroundTasks বনাম Celery বা RQ কখন?](../images/anim-bn-sec-14-20.svg)

---

## অতিরিক্ত প্রশ্ন ১: FastAPI-তে rate limiting কীভাবে করবেন?

**ছোট উত্তর:** Redis-এ counter বা token bucket দিয়ে প্রতি IP/user/key-তে limit দিন। Middleware বা dependency-তে চেক করুন। Limit ছাড়ালে `429` সাথে `Retry-After` দিন।

**বিস্তারিত:**
- Login, OTP, password reset-এ কড়া limit।
- `slowapi` বা API gateway/Nginx-এ limit।
- Distributed instance-এ Redis-ই শেয়ার করা counter।
- Limit key-তে user ID বা API key ব্যবহার করুন, শুধু IP নয় (NAT-এ সবাই এক IP)।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: FastAPI-তে rate limiting কীভাবে করবেন?](../images/anim-bn-sec-14-21.svg)

---

## অতিরিক্ত প্রশ্ন ২: FastAPI-তে CORS সমস্যা কীভাবে ঠিক করবেন?

**ছোট উত্তর:** `CORSMiddleware` যোগ করুন আর `allow_origins`-এ স্পষ্ট frontend origin দিন। Credential পাঠালে `allow_credentials=True` আর `*` একসাথে নয়। Preflight `OPTIONS` framework সামলায়।

**বিস্তারিত:**
- Origin scheme+host+port মিলতে হবে (trailing slash ছাড়া)।
- Custom header পাঠালে `allow_headers`-এ সেগুলো দিন।
- Cookie auth-এ `SameSite` আর CORS দুটোই দেখুন।
- Error response-এও CORS header থাকতে হবে, নাহলে ব্রাউজার আসল error লুকায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: FastAPI-তে CORS সমস্যা কীভাবে ঠিক করবেন?](../images/anim-bn-sec-14-22.svg)

---

## অতিরিক্ত প্রশ্ন ৩: FastAPI-তে dependency override দিয়ে টেস্ট কীভাবে করবেন?

**ছোট উত্তর:** `app.dependency_overrides[get_db] = fake_db` সেট করুন, টেস্টের পরে পরিষ্কার করুন। এতে আসল DB বা auth ছাড়াই endpoint টেস্ট হয়।

**বিস্তারিত:**
- Fixture-এ override সেট আর teardown-এ `clear()`।
- Auth dependency override করে নির্দিষ্ট role/user দিন।
- Override শুধু টেস্টে; production code-এ নয়।
- আসল DB constraint-এর জন্য অন্তত কয়েকটি integration টেস্ট রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: FastAPI-তে dependency override দিয়ে টেস্ট কীভাবে করবেন?](../images/anim-bn-sec-14-23.svg)

---

## Scenario প্রশ্ন

**"FastAPI অ্যাপে হঠাৎ সব request ধীর, CPU কম।"**
- `async def`-এ blocking call (sync HTTP, `time.sleep`, sync DB) খুঁজুন।
- Thread pool বা DB pool শেষ হয়েছে কি না দেখুন।
- External API-তে timeout নেই কি না দেখুন।

**"422 error আসছে, কিন্তু field ঠিক আছে।"**
- Content-Type `application/json` কি না দেখুন।
- Pydantic model-এর type (int বনাম string) মেলান।
- Response body-র `detail` পড়ে আসল field দেখুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-14-24.svg)

---

## দ্রুত রিভিশন: FastAPI-র সেরা ১০ প্রশ্ন

1. FastAPI বনাম Django বনাম Flask
2. Path/query/body param আর Pydantic validation
3. Response model আর field filtering
4. `Depends` আর yield cleanup
5. `async def` বনাম `def`, blocking call
6. SQLAlchemy async session আর N+1
7. OAuth2 password flow, JWT, scope
8. Error handler আর সামঞ্জস্যপূর্ণ error আকার
9. Middleware, CORS, BackgroundTasks বনাম Celery
10. Dependency override দিয়ে টেস্ট আর production worker

![অ্যানিমেশন: দ্রুত রিভিশন: FastAPI-র সেরা ১০ প্রশ্ন](../images/anim-bn-sec-14-25.svg)
