# 14. FastAPI for Senior Roles

![FastAPI request flow](images/fastapi-flow.png)

**Animation** (it loops by itself): a request moves through Uvicorn, dependencies, Pydantic validation, and the endpoint. The response goes back as JSON.

![Animated: FastAPI request flow](images/anim-fastapi-flow.svg)

## In simple words

- FastAPI is a Python web framework for APIs. It is built on Starlette (web) and Pydantic (data).
- You write types on inputs. FastAPI checks them and returns a clear 422 error on bad input.
- `Depends()` shares common logic: auth, DB sessions, settings.
- Use `async def` with async libraries. Use plain `def` with sync libraries.
- One blocking call inside `async def` stops every request on that worker.
- Run it with Uvicorn workers behind Nginx. Add timeouts and health checks.

**Watch free videos:**
- [FastAPI tutorial for beginners](https://www.youtube.com/results?search_query=fastapi+tutorial+for+beginners)
- [FastAPI async and dependencies](https://www.youtube.com/results?search_query=fastapi+async+dependencies+explained)
- [FastAPI with SQLAlchemy and PostgreSQL](https://www.youtube.com/results?search_query=fastapi+sqlalchemy+postgresql+tutorial)

![Animated: In simple words](images/anim-sec-14-1.svg)

---

## Easy example: Sign up and send a welcome email

**Short answer:** Validate the body, save the user, and return the response fast. Send the slow welcome email in a background task after the response.

**Step-by-step flow:**
1. Client sends `POST /signup` with email and password.
2. Pydantic checks the fields. Bad input returns `422` before your code runs.
3. The endpoint hashes the password and saves the user to the database.
4. It adds `send_welcome_email(email)` as a background task.
5. FastAPI returns `201` with the new user. The email runs after the reply.

```python
from fastapi import BackgroundTasks

@app.post("/signup", status_code=201, response_model=UserOut)
def signup(body: SignupIn, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    user = create_user(db, body.email, hash_password(body.password))
    tasks.add_task(send_welcome_email, user.email)
    return user
```

![Animated flow: validate signup, save user, background email, response](images/anim-easy-14.svg)

**Why it works:**
- The user does not wait for the email service.
- Background tasks use the same process. For heavy or retryable jobs, use a queue like Celery or RQ.
- Validation happens before your endpoint, so the handler gets clean data.
- In an interview: "Keep the response path short. Move slow side effects to a queue or background task."

![Animated: Easy example: Sign up and send a welcome email](images/anim-sec-14-18.svg)

---

## Q1. What is FastAPI, and how does it compare with Django and Flask?

**Short answer:** FastAPI is a modern ASGI framework for APIs. Django is a full battery-included framework (admin, ORM, templates). Flask is a small WSGI framework. FastAPI gives async support, automatic validation, and OpenAPI docs by default.

| | FastAPI | Django | Flask |
|-|---------|--------|-------|
| Interface | ASGI (async, WebSockets) | WSGI by default, ASGI optional | WSGI |
| Validation | Pydantic models | Forms / DRF serializers | Manual or extensions |
| Docs | OpenAPI at `/docs` | DRF + drf-spectacular | Extensions |
| Admin, ORM | No built-in | Yes | Extensions (SQLAlchemy) |
| Best for | APIs, async I/O, ML services | Full web apps and admin | Small services |

**Deep dive:**
- FastAPI is built on **Starlette** (routing, middleware, requests) and **Pydantic** (validation and serialization).
- Dependency injection via `Depends()` is the core pattern for auth, DB sessions, and config.
- It is not tied to a database. Use SQLAlchemy 2 (async), SQLModel, or raw drivers (asyncpg).
- Use Django when you need admin, auth, and an ORM out of the box. Use FastAPI for focused HTTP APIs with high I/O concurrency.

![Animated: Q1. What is FastAPI, and how does it compare with Django and Flask?](images/anim-sec-14-2.svg)

---

## Q2. How do path, query, and body parameters work, and how does validation work?

**Short answer:** You declare parameters with types and defaults. FastAPI reads them from the path, query string, or body, validates them with Pydantic, and rejects bad input with status 422 before your function runs.

**Deep dive:**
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
- Simple types in the signature are path/query params. A Pydantic model is the JSON body.
- Use `Annotated[UserIn, Body()]` and `Annotated[int, Query(gt=0)]` for modern style.
- Put shared limits in Pydantic models, not in manual `if` checks.
- Validation errors return 422 with a list of fields and reasons. That is free and consistent.
- Still validate business rules in the service layer: uniqueness, permissions, state transitions.
- Keep request and response models separate. Do not return DB models directly.

![Animated: Q2. How do path, query, and body parameters work, and how does validation work?](images/anim-sec-14-3.svg)

---

## Q3. What is a response model, and why does it matter?

**Short answer:** `response_model` (or the return type) defines what goes out. FastAPI filters fields that are not in the model, checks the shape, and documents it in OpenAPI. This prevents leaking password hashes or internal fields.

**Deep dive:**
```python
class UserOut(BaseModel):
    id: int
    email: str
    model_config = {"from_attributes": True}  # read from ORM object

@router.get("/users/{user_id}", response_model=UserOut)
async def get_user(user_id: int): ...
```
- If the endpoint returns extra fields, they are removed. If it misses a required field, you get a server error. Both are useful safety checks.
- Set status codes with `status_code=` (201 on create, 204 on delete with no body).
- Use `response_model_exclude_none=True` only when the client expects optional fields to be absent.
- Version response models when you need to keep old clients working.
- Document errors: `responses={404: {"description": "Not found"}}`.

![Animated: Q3. What is a response model, and why does it matter?](images/anim-sec-14-4.svg)

---

## Q4. How does dependency injection work with `Depends`?

**Short answer:** `Depends(fn)` calls `fn` before the endpoint and passes the result. Dependencies can depend on other dependencies. Use `yield` to clean up after the response, like closing a DB session.

**Deep dive:**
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
- Dependencies are cached per request by default. Use `use_cache=False` when you need a fresh call.
- `Security(get_current_user, scopes=["admin"])` adds role checks and OAuth2 scopes.
- Cleanup code after `yield` runs even on errors. Keep it small: rollback/commit policy, close files.
- Do not commit inside `get_db` automatically for every request. Commit in the service after the full unit of work.
- Class dependencies (`Depends(ServiceClass)`) keep handlers small and testable.

![Animated: Q4. How does dependency injection work with Depends?](images/anim-sec-14-5.svg)

---

## Q5. `async def` vs `def` endpoints: which do you use?

**Short answer:** Use `async def` only when every call inside is async. Use plain `def` for sync libraries; FastAPI runs it in a thread pool. A blocking call inside `async def` blocks the event loop for all requests on that worker.

**Deep dive:**
- `async def` runs on the event loop: good for `asyncpg`, `httpx.AsyncClient`, async Redis, high concurrency.
- `def` runs in AnyIO's thread pool (default 40 threads per worker). Good for `requests`, `psycopg2`, heavy sync SDKs.
- Common bug: `async def` endpoint calling `requests.get()` or `time.sleep()`. One slow call stops every task.
- Quick fix for a single blocking call: `await asyncio.to_thread(blocking_fn, arg)` or `run_in_threadpool(...)`.
- Do not mix sync `def` dependencies that need async clients. Use the same style across the call path.
- Protect async endpoints with timeouts: `async with asyncio.timeout(5): ...`.
- CPU-heavy work (PDF, image, big math) belongs in a process pool or a background worker, not in any endpoint.

![Animated: Q5. async def vs def endpoints: which do you use?](images/anim-sec-14-6.svg)

---

## Q6. How do you use SQLAlchemy with FastAPI?

**Short answer:** Create an async engine and session factory once at startup. Give each request its own session through a yield dependency. Use `selectinload` or `joinedload` to avoid N+1. Keep transactions short and explicit.

**Deep dive:**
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
- Pool sizing: `pool_size × workers` must stay under Postgres `max_connections`. Use PgBouncer for many instances.
- Eager loading:
```python
stmt = select(Order).options(selectinload(Order.items)).where(Order.user_id == uid)
```
- Avoid lazy loading in async code. It raises errors or triggers hidden queries. Load relations explicitly.
- Never hold a session across an external call or a long operation. That keeps a connection busy.
- Use `Base.metadata` with Alembic migrations; never create tables on app start in production.

![Animated: Q6. How do you use SQLAlchemy with FastAPI?](images/anim-sec-14-7.svg)

---

## Q7. How do you do authentication and authorization in FastAPI?

**Short answer:** Use OAuth2 password flow for login, return a short-lived JWT access token and a refresh token. Verify the JWT in a dependency, load the user, then check role and ownership in the endpoint or service. Use API keys or mTLS for service-to-service calls.

**Deep dive:**
- Password hashing: Argon2 (`argon2-cffi`) or bcrypt. Never plain SHA-256.
- JWT check: verify signature, `alg` (allowlist `HS256`/`RS256`), `exp`, `iss`, `aud`. Use a library (`pyjwt`, `python-jose`), not hand-written base64.
- Scopes and roles: `oauth2_scheme` + `Security(..., scopes=["orders:write"])` for coarse checks. Check ownership per resource for real authorization (no IDOR).
- Refresh tokens: store hashed in the DB/Redis, rotate on use, revoke on logout or theft. Access tokens stay short (5 to 15 minutes).
- API keys for internal services: hash keys in the DB, allow revoke/rotate, rate limit per key.
- Never trust `user_id` or `role` from the request body. Take the user from the verified token/session.
- Add rate limiting on login and password reset. Return the same error for wrong user and wrong password.

![Animated: Q7. How do you do authentication and authorization in FastAPI?](images/anim-sec-14-8.svg)

---

## Q8. How do you handle errors and validation responses?

**Short answer:** Raise `HTTPException` for client or business errors. Add exception handlers for a consistent JSON shape. Log unexpected errors with a request ID and return 500 without internal details.

**Deep dive:**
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
- Validation errors (422) can be reshaped with a handler for `RequestValidationError`.
- Never return raw exception text or SQL errors to clients. Log them on the server.
- One error format for the whole API: `{"error": {"code": "...", "message": "..."}}`.
- Map database errors: unique violation → 409, not found → 404, deadlock/timeout → retry or 503.
- Send 5xx alerts to monitoring. Do not alert on every 4xx.

![Animated: Q8. How do you handle errors and validation responses?](images/anim-sec-14-9.svg)

---

## Q9. Middleware, CORS, and background tasks: what belongs where?

**Short answer:** Middleware wraps every request (request ID, timing, security headers, CORS). Background tasks run after the response for small, fast jobs. Real long or retryable work belongs in a queue like Celery or RQ.

**Deep dive:**
- CORS: use `CORSMiddleware` with an explicit origin list. Do not use `allow_origins=["*"]` with credentials.
- Middleware runs in reverse order on the response. Keep it light; do not call the DB in middleware unless required.
- `@app.middleware("http")` adds headers, times requests, logs status and latency. Attach a request ID and pass it through logs.
- BackgroundTasks: good for an audit log or a small email send after returning. Not durable: if the worker crashes, the task is lost.
- Celery/RQ/Arq: durable queue with retries, backoff, and monitoring. Use it for emails, exports, image work, webhooks.
- Dispatch after commit (`on_commit` or explicit call after `commit()`), so the job never runs for rolled-back data.
- Streaming responses (`StreamingResponse`) for SSE and large files. Keep the generator short and handle client disconnect.

![Animated: Q9. Middleware, CORS, and background tasks: what belongs where?](images/anim-sec-14-10.svg)

---

## Q10. How do you test a FastAPI app?

**Short answer:** Use pytest with `TestClient` (or `httpx.AsyncClient` + ASGITransport). Override dependencies for auth/DB. Test against a real Postgres in CI. Cover validation errors, auth, and business rules.

**Deep dive:**
```python
def test_create_order_forbids_other_user(client, other_user_token):
    r = client.post("/orders", json={"item_id": 1},
                    headers={"Authorization": f"Bearer {other_user_token}"})
    assert r.status_code == 403

def test_bad_input_returns_422(client):
    r = client.post("/users", json={"email": "not-an-email", "age": 10})
    assert r.status_code == 422
```
- `app.dependency_overrides[get_db] = override_get_db` gives a test session.
- For async tests, use `httpx.AsyncClient(transport=ASGITransport(app=app))` or `pytest-asyncio`.
- Test the OpenAPI contract: response keys and status codes should stay stable.
- Use a test database with real constraints; SQLite hides Postgres behaviors (locks, JSONB, arrays).
- Run unit tests on services without HTTP, and fewer end-to-end tests through the API.

![Animated: Q10. How do you test a FastAPI app?](images/anim-sec-14-11.svg)

---

## Q11. How do you run FastAPI in production?

**Short answer:** Run multiple workers with Gunicorn + `UvicornWorker` (or Uvicorn `--workers`) behind Nginx. Add health checks, DB pooling, timeouts, structured logs, and metrics. Never run `--reload` in production.

**Deep dive:**
- Workers: start with `(2 × CPU) + 1` for async workers, tune with load tests. Set memory limits and recycle after N requests if needed.
- Health: `/health/live` checks the process; `/health/ready` checks the DB and critical dependencies.
- Graceful shutdown: handle SIGTERM, stop accepting new requests, finish in-flight ones (align with the proxy timeout).
- Timeouts: proxy timeout > worker timeout > DB/external call timeouts.
- Logging: JSON logs with request ID, route, status, duration. Use middleware plus OpenTelemetry for traces.
- Metrics: p95/p99 latency, error rate, in-flight requests, DB pool wait, event loop lag.
- Config: Pydantic Settings from env vars at startup; fail fast on missing values. No secrets in code.

![Animated: Q11. How do you run FastAPI in production?](images/anim-sec-14-12.svg)

---

## Q12. Scenario: one FastAPI endpoint is slow and drags the whole API down. How do you debug it?

**Answer structure:**
1. Confirm the scope: one route or all routes? All routes slow means the worker loop is blocked or the DB is saturated.
2. Check whether the endpoint is `async def` but calls sync code (`requests`, sync DB driver, `time.sleep`, heavy file I/O). Move to `def` or `to_thread`, or switch to an async driver.
3. Profile: log per-step timings (DB, external calls, serialization). Use `py-spy` on a worker to see what the process is doing.
4. Check the DB: slow query, missing index, N+1 queries (count per request), pool exhaustion.
5. Check external calls: missing timeout, slow upstream, retries piling up.
6. Immediate mitigation: add timeout, scale workers, disable the heavy feature, roll back.
7. Prevent: add latency metrics and alert on p95, load test the route, add a query-count test.

![Animated: Q12. Scenario: one FastAPI endpoint is slow and drags the whole API down. How do you debug](images/anim-sec-14-13.svg)

---

## Q13. How do you handle file uploads and streaming responses in FastAPI?

**Short answer:** Use `UploadFile` for uploads, check size and content type, and store files in object storage. Use `StreamingResponse` for large output. Do not read huge files into memory.

**Deep dive:**
- `UploadFile` spools to disk after a threshold and gives async `read()`. `File()` fields are parsed by the framework.
- Enforce a maximum size before reading the whole file. Check extension and magic bytes, not only `content_type`.
- Store with a random key in S3 or similar. Serve through a signed URL or a controlled endpoint.
- Use `StreamingResponse` with a generator for large exports (CSV, logs). Set `Content-Disposition` and correct media type.
- For uploads to another service, stream the file instead of buffering it.
- Set timeouts and clean up temp files. Reject files that fail scanning.
- Test with large files and bad types, not only small happy-path uploads.

![Animated: Q13. How do you handle file uploads and streaming responses in FastAPI?](images/anim-sec-14-15.svg)

---

## Q14. How do you add pagination, filtering, and sorting to a FastAPI endpoint?

**Short answer:** Use query parameters with safe defaults and limits, validate them with `Query`, filter and sort in SQL, and return the items plus metadata (total, limit, next cursor).

**Easy example:**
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

**Deep dive:**
- `Query(ge=1, le=100)` stops huge pages and negative offsets. Use `max_length` on search strings too.
- Whitelist sort fields with `Literal` or a mapping to columns. Never put raw input into `ORDER BY`.
- For large tables use keyset pagination (`after_id` or `after_created_at`). Deep `OFFSET` gets slower and slower.
- Return a shape like `{items, total, limit, offset}` or `{items, next_cursor}`.
- Build filters as a list of ORM conditions. Avoid `LIKE '%term%'` on large unindexed columns.

![Animated: Q14. How do you add pagination, filtering, and sorting to a FastAPI endpoint?](images/anim-sec-14-16.svg)

---

## Q15. How do you structure a FastAPI project with routers and services?

**Short answer:** Split by domain. Each router holds HTTP paths and input validation. Services hold business rules. Models hold database tables. `main.py` only wires everything together.

**Easy example:**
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

**Deep dive:**
- `router = APIRouter(prefix="/users", tags=["users"])`. Include it in `main.py` with one line.
- The router depends on `get_db` and the service. It does not contain business logic.
- Tests import `create_app()`, then override `get_db` for a test database.
- Put shared exceptions and handlers in one module so error responses look the same everywhere.
- Keep imports one direction: router -> service -> model. This avoids circular imports.

![Animated: Q15. How do you structure a FastAPI project with routers and services?](images/anim-sec-14-17.svg)

---

## Q16. How do you add a health check endpoint in FastAPI?

**Short answer:** Add a small endpoint that returns `200` when the app can serve traffic. Keep a liveness check free of external calls, and a readiness check that tests dependencies like the database. Keep both fast and cheap.

**Easy example:**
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

**Deep dive:**
- A liveness check should not depend on the database. If it does, a database outage restarts the app again and again.
- A readiness check can call the database or cache and return `503` when a dependency is down.
- Do not run expensive queries or auth on health checks. The load balancer calls them often.
- Do not expose secrets or internal versions in the public response.
- Cache dependency checks for a second or two when traffic is high.
- Test the endpoint in your monitoring and deploy scripts.

![Animated: Q16. How do you add a health check endpoint in FastAPI?](images/anim-sec-14-21.svg)

---

## Q17. What are the OpenAPI docs and Swagger UI in FastAPI?

**Short answer:** FastAPI builds an OpenAPI schema from your routes, type hints, and Pydantic models. `/docs` serves Swagger UI, `/redoc` serves ReDoc, and `/openapi.json` is the schema. You can add titles, tags, summaries, and examples.

**Easy example:**
```python
app = FastAPI(title="Orders API", version="1.0.0")

@app.get("/orders/{order_id}", tags=["orders"], summary="Get one order")
def get_order(order_id: int):
    ...
```

**Deep dive:**
- `response_model` shapes the docs and the actual response.
- Use `tags` to group endpoints and `summary` for a short title.
- Add examples with `Field(examples=[...])` or `Body(examples={...})`.
- Disable or protect `/docs` in production if your API is internal.
- Clients can be generated from `/openapi.json`. That keeps client code in sync.
- The docs are a contract. Update them when an endpoint changes.

![Animated: Q17. What are the OpenAPI docs and Swagger UI in FastAPI?](images/anim-sec-14-19.svg)

---

## Q18. When do you use BackgroundTasks vs Celery or RQ?

**Short answer:** `BackgroundTasks` runs after the response in the same FastAPI process. Use it for small, fast, non-critical work. Celery or RQ runs jobs in separate worker processes with retries and queues. Use them for slow, heavy, or critical work.

**Easy example:** Use `BackgroundTasks` for a welcome email in a small app. Use Celery for video conversion, payment retries, or scheduled reports.

**Deep dive:**
- A `BackgroundTask` can be lost if the process restarts. There is no retry or visibility.
- Celery needs a broker like Redis or RabbitMQ, worker processes, and monitoring like Flower.
- Make background tasks idempotent. A task can run more than once.
- Do not reuse a database session from the request inside a later task. Open a fresh session.
- Pick by duration, reliability needs, and expected load.
- Queue jobs for anything a user pays for or waits for.

![Animated: Q18. When do you use BackgroundTasks vs Celery or RQ?](images/anim-sec-14-20.svg)

---

## Quick revision: top 10 FastAPI questions

1. FastAPI vs Django vs Flask
2. Path/query/body params and Pydantic validation
3. Response models and field filtering
4. `Depends` and yield cleanup
5. `async def` vs `def`, blocking calls
6. SQLAlchemy async sessions and N+1
7. OAuth2 password flow, JWT, scopes
8. Error handlers and consistent error shape
9. Middleware, CORS, BackgroundTasks vs Celery
10. Testing with dependency overrides and production workers

![Animated: Quick revision: top 10 FastAPI questions](images/anim-sec-14-14.svg)
