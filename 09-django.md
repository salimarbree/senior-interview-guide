# 9. Django for Senior Roles

![Django request lifecycle](images/django-request.png)

**Animation** (it loops by itself): a request moves from Nginx to Gunicorn, middleware, view, ORM, and the database. The response comes back the same way.

![Animated: Django request lifecycle](images/anim-django-request.svg)

## In simple words

- Django takes a request, runs middleware, picks a URL, and calls a view.
- Keep views thin. Put business rules in service functions.
- The ORM talks to the database. Avoid N+1 queries with `select_related()` and `prefetch_related()`.
- Wrap multi-step writes in one transaction.
- Make migrations small and backward compatible.
- Send slow work to a background worker like Celery.

**Watch free videos:**
- [Django request and response cycle](https://www.youtube.com/results?search_query=django+request+response+cycle)
- [Django ORM select_related and prefetch_related](https://www.youtube.com/results?search_query=django+orm+select_related+prefetch_related)
- [Django deployment with Gunicorn and Nginx](https://www.youtube.com/results?search_query=django+deployment+gunicorn+nginx)

![Animated: In simple words](images/anim-sec-09-1.svg)

---

## Q1. Explain the Django request lifecycle.

**Short answer:** Request → WSGI/ASGI server → middleware (request) → URL resolver → view (or DRF) → middleware (response) → response. Middleware runs in reverse order on the way out.

**Deep dive:**
- WSGI (sync) or ASGI (async, WebSockets) is the interface between the server and Django. Gunicorn/uWSGI run WSGI workers; Uvicorn/Daphne serve ASGI.
- **Middleware chain:** security → session → common → CSRF → auth → messages → custom. Process request top-down, response bottom-up.
- **URL resolver:** matches path to a view; include() nests URLconf; `reverse()` builds URLs.
- **View:** function or class-based (`View`, `TemplateView`, `ListView`). DRF wraps with authentication, permissions, throttling, parsing, serialization.
- **Templates:** rendered on the server; context processors add shared data.
- **Signals** fire around model save/delete; they run inside the request unless you offload.
- **Response:** streaming responses, `StreamingHttpResponse`, or file responses.

**What a senior answer adds:** Where you put logic: thin views, services for business rules, model managers/querysets for data access, background workers for slow work.

![Animated: Q1. Explain the Django request lifecycle.](images/anim-sec-09-2.svg)

---

## Q2. How do you fix N+1 queries with the ORM?

**Short answer:** `select_related` for forward FK/one-to-one (SQL JOIN). `prefetch_related` for many-to-many and reverse relations (separate query + Python join). Use `.only()`/`.defer()` to limit columns.

**Deep dive:**
```python
# N+1: one query per author
books = Book.objects.all()
for b in books:
    print(b.author.name)

# 1 query with JOIN (FK / O2O)
books = Book.objects.select_related("author")

# 2 queries total (M2M / reverse FK)
books = Book.objects.prefetch_related("tags", "reviews")

# Prefetch with filtering to avoid loading everything
from django.db.models import Prefetch
books = Book.objects.prefetch_related(
    Prefetch("reviews", queryset=Review.objects.filter(approved=True), to_attr="approved_reviews")
)
```
- Detect N+1: `assertNumQueries`, Django Debug Toolbar, `django-silk`, or log query counts per request.
- `.values()` / `.values_list()` are faster when you don't need model instances.
- `iterator()` for large querysets to avoid caching all rows.
- `update_or_create` in loops is slow; batch with `bulk_create`/`bulk_update` (with `batch_size`).

![Animated: Q2. How do you fix N+1 queries with the ORM?](images/anim-sec-09-3.svg)

---

## Q3. How do transactions and concurrency work in Django?

**Short answer:** Use `transaction.atomic()` to wrap a block in a transaction. Lock rows with `select_for_update`. Use `F()` expressions for atomic increments. Keep transactions short.

**Deep dive:**
- `ATOMIC_REQUESTS=True` wraps each request in a transaction. Convenient but holds connections and locks longer; prefer explicit `atomic()` around specific work.
- **Lost update:** two requests read `balance=100`, both write `100 - 10`. Fix: `User.objects.filter(pk=u.pk).update(balance=F("balance") - 10)` or `select_for_update()` inside `atomic()`.
- `select_for_update(nowait=True, skip_locked=True)` for queues and avoiding lock waits.
- `transaction.on_commit(fn)` runs side effects (emails, Celery tasks, webhooks) only after commit. Without it, a task may run before the transaction commits or even when it rolls back.
- Catch `IntegrityError` outside the atomic block (inside it, the transaction is broken).
- Deadlocks: lock rows in a consistent order; retry on deadlock in a small bounded loop.
- Idempotency for duplicates: unique constraint + `get_or_create`/`update_or_create`, or an idempotency-key table.

**Scenario — "duplicate orders when users double-click":**
1. DB unique constraint or idempotency key on the request.
2. Create inside `atomic()`, catch `IntegrityError`, return the existing order.
3. Disable the button client-side too, but never rely on the client.
4. For payment calls, use the provider's idempotency key.

![Animated: Q3. How do transactions and concurrency work in Django?](images/anim-sec-09-4.svg)

---

## Q4. How do you do zero-downtime migrations?

**Short answer:** Make migrations backward compatible. Deploy in steps: add nullable column → deploy code that writes both → backfill → switch reads → drop old column later. Avoid long locks on big tables.

**Deep dive:**
- **Expand–contract**:
  1. Add new nullable field/index (no default rewrite on old Postgres; on Postgres 11+ adding a column with a constant default is fast).
  2. Deploy code that writes old + new and reads old.
  3. Backfill in batches (management command/job), not one huge UPDATE.
  4. Deploy code that reads new.
  5. Remove old field in a later release.
- Big tables: `CREATE INDEX CONCURRENTLY` (use `AddIndexConcurrentMixin` or a raw migration with `atomic = False`), add constraints `NOT VALID` then `VALIDATE CONSTRAINT`.
- Renaming a column is a breaking change for old and new code at the same time. Use expand–contract instead.
- Run migrations from a single job/pod before app rollout, not from every replica at startup (race conditions and locks).
- Always test a restore of migrations on a production-sized copy.
- `makemigrations --check` in CI so missing migrations fail the build.

![Animated: Q4. How do you do zero-downtime migrations?](images/anim-sec-09-5.svg)

---

## Q5. How do you build and secure an API with Django REST Framework?

**Short answer:** Use serializers for validation and output, ViewSets/routers for CRUD, explicit permissions per view, and a consistent error shape. Authentication: session for same-site admin, JWT or token for APIs. Throttle expensive endpoints.

**Deep dive:**
- **Serializers:** validate input, `to_representation` for output, nested serializers for related data. Avoid exposing model fields by accident (`exclude = "__all__"` anti-pattern).
- **Permissions:** `IsAuthenticated`, object-level `has_object_permission` (ownership checks). Default to deny; allow per action.
- **Auth:** DRF token/JWT (`simplejwt`) or session. JWT needs refresh handling and revocation strategy (blacklist or short TTL).
- **Pagination:** limit-offset for admin, cursor pagination for large/high-churn tables.
- **Filtering/sorting:** allowlisted fields only (`django-filter`), never raw query params into SQL.
- **Security:** CSRF for session auth, HTTPS, `ALLOWED_HOSTS`, `SECURE_*` settings, CORS allowlist, password validators, rate limiting, no debug in prod, audit admin.
- **Performance:** `select_related`/`prefetch_related` in queryset, `SerializerMethodField` sparingly, cache list endpoints.
- **API versioning:** URL or header versioning; keep old versions alive for a deprecation window.

![Animated: Q5. How do you build and secure an API with Django REST Framework?](images/anim-sec-09-6.svg)

---

## Q6. What should a senior know about Django signals?

**Short answer:** Signals decouple senders from receivers, but they hide control flow. Use them sparingly. `post_save` runs inside the current transaction and can run before commit. Prefer explicit service calls or `transaction.on_commit`.

**Deep dive:**
- Common signals: `pre_save`/`post_save`, `pre_delete`/`post_delete`, `m2m_changed`.
- Problems: hard to test, fires on every save including admin/scripts/fixtures, can cause loops if a receiver saves the same model, and `bulk_create`/`queryset.update()` do **not** fire signals.
- If you must: keep receivers small, idempotent, and guard with conditions (`created=`). Offload heavy work to Celery with `on_commit`.
- Replace signals with an explicit service function that does the write plus side effects. Easier to read and test.
- For auditing, `django-simple-history` or a database trigger can be cleaner than signals.

![Animated: Q6. What should a senior know about Django signals?](images/anim-sec-09-7.svg)

---

## Q7. How do you use caching in Django?

**Short answer:** Cache the expensive layer: template fragments, querysets, or full responses. Use Redis/Memcached. Always invalidate by versioned keys or TTL. Beware of per-user data and cache stampede.

**Deep dive:**
- Cache levels: per-site (middleware), per-view (`cache_page`), low-level (`cache.get/set`), template fragment.
- Keys: include a version or `updated_at` epoch in the key so writes auto-invalidate: `f"product:{id}:v{version}"`.
- Invalidate on write with `on_commit` or a version bump in the model/cache helper.
- **Don't cache** personalized or permission-sensitive responses; vary on auth cookie or skip.
- **Stampede:** many requests miss at once after expiry. Use `cache.add` lock or stale-while-revalidate.
- Use `select_related`/prefetch before caching the result to avoid caching a half-loaded object.
- Deployment with multiple pods: in-process memory cache is per pod and inconsistent. Use shared Redis.
- Cache is a performance tool, not a correctness tool. The DB is the source of truth.

![Animated: Q7. How do you use caching in Django?](images/anim-sec-09-8.svg)

---

## Q8. How do you run Django in production?

**Short answer:** Gunicorn (sync/gevent workers) or Uvicorn workers behind Nginx. Static files via WhiteNoise/object storage/CDN, not Django. Postgres managed or tuned. Redis for cache/sessions. Celery for background jobs. Settings from env vars.

**Deep dive:**
- Workers: `workers ≈ 2 * CPU + 1` for sync workers; with gevent use fewer workers and many greenlets. Worker memory limit (`--max-requests`) to mitigate leaks.
- `CONN_MAX_AGE` + `CONN_HEALTH_CHECKS` for persistent DB connections; or PgBouncer. Too many workers × connections can exhaust Postgres.
- `collectstatic` at build time, serve from Nginx/S3/CDN.
- `DEBUG=False`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, proper `SECURE_PROXY_SSL_HEADER`.
- Health check endpoint: DB check via `manage.py check --database default` or a lightweight view; readiness should fail if DB is unreachable.
- Graceful shutdown: Gunicorn handles SIGTERM; set termination grace period longer than worker timeout.
- Background work: Celery + Redis/RabbitMQ, idempotent tasks, `acks_late`, retries with backoff, `on_commit` dispatch, result expiry. Avoid using the web process for long jobs.
- Async: Django supports async views (4.1+) and ASGI. ORM calls are still sync unless using `sync_to_async`/`async_to_sync` carefully. Use async only where it pays off.

![Animated: Q8. How do you run Django in production?](images/anim-sec-09-9.svg)

---

## Q9. How do you test a Django project?

**Short answer:** Django test runner or pytest-django. Unit tests for services/forms/serializers, integration tests for views/API with a real test database, and tests for permissions and edge cases.

**Deep dive:**
- Use `TestCase` (transaction rollback per test) or `TransactionTestCase` when testing transactions/on_commit. `pytest-django` gives fixtures and markers.
- Factory/fixtures: `factory_boy` or model factories for valid data. Keep them minimal and explicit.
- API tests: DRF `APIClient`, verify status, payload shape, and permissions for anonymous, owner, other user, admin.
- `assertNumQueries` to lock in query counts and prevent regressions.
- Mock external HTTP with `responses`/`respx`, time with `freezegun`, tasks with eager mode in some tests.
- Coverage is a guide, not a target. Important: auth, money, data integrity, and state transitions.
- Run tests in CI against the same DB engine as production (Postgres, not SQLite).

![Animated: Q9. How do you test a Django project?](images/anim-sec-09-10.svg)

---

## Q10. Scenario: a Django endpoint is slow only for some users. How do you find the cause?

**Answer structure:**
1. Reproduce with the slow user's data. Compare query counts and timings (Debug Toolbar/silk/Sentry performance).
2. Check N+1: query count grows with data size. Fix with `select_related`/`prefetch_related`.
3. Check for missing index on filtered/ordered fields. Verify with `EXPLAIN ANALYZE`.
4. Check heavy Python: rendering large templates, serializing large nested objects, calculating in a `SerializerMethodField` per row.
5. Check cache hit rate and per-user cache keys.
6. Check DB contention: locks, long transactions, connection pool saturation.
7. Fix and verify with timing before/after + query count test. Add a performance budget test if it matters.

![Animated: Q10. Scenario: a Django endpoint is slow only for some users. How do you find the cause?](images/anim-sec-09-11.svg)

---

## Q11. How do you run background jobs and scheduled tasks in Django?

**Short answer:** Use a task queue such as Celery, RQ, or Dramatiq with Redis or RabbitMQ as the broker. Enqueue tasks after the database commit, make tasks idempotent, and add retries with backoff.

**Deep dive:**
- Call `transaction.on_commit(lambda: my_task.delay(id))`. Otherwise the worker may run before the row is visible.
- Pass IDs, not full objects. The worker reloads fresh data from the database.
- Make tasks idempotent: use a unique key or status check so a retry does not double-charge or double-send.
- Set `acks_late`, retry limits, and a dead-letter queue. Monitor queue length and task duration.
- Use Celery Beat or a separate scheduler for periodic jobs. Run only one scheduler instance.
- Keep tasks small and short. Split long jobs into steps or chains.
- Test tasks directly as normal Python functions; mock the broker only at the edges.

![Animated: Q11. How do you run background jobs and scheduled tasks in Django?](images/anim-sec-09-13.svg)

---

## Quick revision: top 10 Django questions

1. Request lifecycle and middleware order
2. `select_related` vs `prefetch_related`, N+1 detection
3. `transaction.atomic`, `select_for_update`, `F()` expressions
4. `on_commit` and side effects after commit
5. Zero-downtime expand–contract migrations
6. DRF serializers, permissions, throttling
7. Signals pitfalls and better alternatives
8. Caching keys, invalidation, stampede
9. Gunicorn workers, DB connections, Celery
10. Debugging a slow endpoint with real data

![Animated: Quick revision: top 10 Django questions](images/anim-sec-09-12.svg)
