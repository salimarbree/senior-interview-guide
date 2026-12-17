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

## Easy example: A visitor opens a blog post in Django

**Short answer:** One request passes small layers. The URL picks a view, the view asks the model, the template fills the HTML, and Django sends the response.

**Step-by-step flow:**
1. The browser sends `GET /posts/1`.
2. `urls.py` matches the path and picks a view.
3. The view reads the post id and calls the model.
4. The ORM runs `SELECT` and the database returns one row.
5. The template fills the HTML with the post title and body.
6. Django sends `200 OK` with the HTML page.

```python
# urls.py
urlpatterns = [path("posts/<int:pk>", views.post_detail)]

# views.py
def post_detail(request, pk):
    post = get_object_or_404(Post, pk=pk)
    return render(request, "post_detail.html", {"post": post})
```

![Animated flow: a Django request from browser to response](images/anim-easy-09.svg)

**Why it works:**
- Each layer has one job, so it is easy to test and replace.
- `get_object_or_404` returns a clean 404 for a missing post.
- Keep the view thin. Put complex rules in a service function.
- In an interview: "The URL layer routes, the view coordinates, the model owns data, and the template renders."

![Animated: Easy example: A visitor opens a blog post in Django](images/anim-sec-09-16.svg)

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

## Q12. What is a Django model and a migration?

**Short answer:** A model is a Python class that maps to a database table. A migration is a versioned file that describes one schema change. `makemigrations` writes the change; `migrate` applies it.

**Easy example:**
```python
class Post(models.Model):
    title = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
```
```bash
python manage.py makemigrations
python manage.py migrate
```

**Deep dive:**
- One model maps to one table by default. Each field maps to a column.
- `makemigrations` compares your models with the migration history. `migrate` runs the SQL.
- Commit migration files with the code. Never edit a migration that was already applied.
- Use `showmigrations` and `sqlmigrate` to inspect what will run.
- Data migrations backfill data. Keep them in a separate migration from schema changes.
- `admin.site.register(Post)` gives you a quick CRUD screen for the model.

![Animated: Q12. What is a Django model and a migration?](images/anim-sec-09-14.svg)

---

## Q13. What is the difference between a Django project and a Django app? How do you organize settings?

**Short answer:** A project holds the global settings and root URLs. An app is one reusable feature with its own models, views, and tests. Split settings by environment and read secrets from environment variables.

**Easy example:**
```text
config/
  settings/
    base.py
    dev.py
    prod.py
    __init__.py
blog/
  models.py
  views.py
  urls.py
  tests/
```
```bash
DJANGO_SETTINGS_MODULE=config.settings.prod python manage.py runserver
```

**Deep dive:**
- `INSTALLED_APPS` lists the active apps. One app per domain keeps changes small.
- `base.py` holds shared settings. `dev.py` and `prod.py` override only what differs.
- Read secrets and hosts from env vars, never from git.
- In production set `DEBUG=False`, a real `ALLOWED_HOSTS`, and secure cookie flags.
- Apps should not import each other's internals. Call a service function or use a signal carefully.

![Animated: Q13. What is the difference between a Django project and a Django app? How do you organize](images/anim-sec-09-15.svg)

---

## Q14. What is the difference between function-based views and class-based views in Django?

**Short answer:** A function-based view (FBV) is a plain function that takes a request and returns a response. A class-based view (CBV) groups HTTP methods into class methods and adds reusable mixins, with more indirection.

**Easy example:**
```python
def post_list(request):        # FBV
    posts = Post.objects.all()
    return render(request, "posts.html", {"posts": posts})

from django.views import View
class PostList(View):          # CBV
    def get(self, request):
        posts = Post.objects.all()
        return render(request, "posts.html", {"posts": posts})
```

**Deep dive:**
- FBVs are direct and easy to trace for small or unusual views.
- CBVs reduce code for common CRUD: `ListView`, `DetailView`, `CreateView`.
- CBV flow is `dispatch()` -> method by HTTP verb. That extra step can confuse new readers.
- Use `LoginRequiredMixin` or `@login_required` to enforce auth.
- Mixins are powerful but too many layers hide behavior. Keep CBV classes small.
- Pick one style for a project, or define clear rules for when to use each.

![Animated: Q14. What is the difference between function-based views and class-based views in Django?](images/anim-sec-09-19.svg)

---

## Q15. How does Django protect against CSRF?

**Short answer:** CSRF is when another site makes the browser send a state-changing request with the user's cookies. Django checks a secret token on POST, PUT, PATCH, and DELETE. Another site cannot read the token, so the request fails.

**Easy example:**
```html
<form method="post">
  {% csrf_token %}
  <input name="title">
  <button type="submit">Save</button>
</form>
```
For JavaScript requests, read the `csrftoken` cookie and send the `X-CSRFToken` header.

**Deep dive:**
- Keep `CsrfViewMiddleware` enabled. Django sets the `csrftoken` cookie, default `SameSite=Lax`.
- GET requests must never change state. CSRF protects unsafe methods only.
- Do not use `@csrf_exempt` on cookie-authenticated views. Token-auth APIs do not need CSRF.
- A missing or wrong token returns 403.
- In a single-page app, send the cookie value in the `X-CSRFToken` header and keep credentials on.
- Rotate the CSRF token on login.

![Animated: Q15. How does Django protect against CSRF?](images/anim-sec-09-17.svg)

---

## Q16. How do you serve static and media files in Django?

**Short answer:** Static files are CSS, JS, and images made by developers. Media files are uploads from users. In development Django can serve them. In production use Nginx, WhiteNoise, or object storage like S3.

**Easy example:**
```bash
python manage.py collectstatic --noinput
```
```nginx
location /static/ { alias /srv/app/staticfiles/; }
location /media/  { alias /srv/app/media/; }
```

**Deep dive:**
- `STATIC_ROOT` is the folder for `collectstatic` output. `STATIC_URL` is the public URL prefix.
- Django's built-in serving works only with `DEBUG=True`. It is slow and not safe for production.
- WhiteNoise is a simple option for small apps served directly by Gunicorn/Uvicorn.
- Put user uploads in object storage with signed URLs. Do not serve them from the app process.
- Validate upload size, type, and permissions. Store them outside the code folder.
- Set long cache headers for versioned static files.

![Animated: Q16. How do you serve static and media files in Django?](images/anim-sec-09-18.svg)

---

## Q17. How does Django's auth system work, and how do you use a custom user model?

**Short answer:** Django's auth app provides users, groups, permissions, sessions, and secure password hashing. For a new project, set `AUTH_USER_MODEL` to a custom user model before the first migration. Use `request.user` and server-side permission checks.

**Easy example:**
```python
class User(AbstractUser):
    phone = models.CharField(max_length=20, blank=True)

# settings.py
AUTH_USER_MODEL = "accounts.User"
```
```python
@login_required
def profile(request):
    return render(request, "profile.html", {"user": request.user})
```

**Deep dive:**
- Set the custom user model at project start. Switching later in production is painful.
- Use `has_perm()` and group permissions for role checks. Check ownership for each object too.
- Staff and superuser flags are different from normal permissions.
- Password hashing is built in. Never store passwords yourself.
- Use secure session cookie settings: `Secure`, `HttpOnly`, and `SameSite`.
- In DRF, use token, JWT, or session auth on every endpoint. Default to locked unless a view is public.

![Animated: Q17. How does Django's auth system work, and how do you use a custom user model?](images/anim-sec-09-25.svg)

---

## Q18. What is a Django Form and ModelForm, and how do you validate input?

**Short answer:** A Form validates and cleans user input and can render HTML fields. A ModelForm builds its fields from a model and saves the result. Use forms for HTML pages and DRF serializers for JSON APIs.

**Easy example:**
```python
class PostForm(forms.ModelForm):
    class Meta:
        model = Post
        fields = ["title", "body"]

    def clean_title(self):
        title = self.cleaned_data["title"]
        if len(title) < 3:
            raise forms.ValidationError("Title is too short")
        return title
```

**Deep dive:**
- Always call `form.is_valid()` before reading `form.cleaned_data`.
- List fields explicitly. Do not use `fields = "__all__"` for user-facing forms.
- `clean_<field>` validates one field. `clean()` checks fields together.
- A form needs a CSRF token when rendered in HTML.
- Use formsets for multiple objects in one submit.
- Keep business rules in services or model methods; the view should stay thin.

![Animated: Q18. What is a Django Form and ModelForm, and how do you validate input?](images/anim-sec-09-20.svg)

---

## Q19. What is the difference between null=True and blank=True on a model field?

**Short answer:** `null=True` lets the database store NULL in that column. `blank=True` lets a form submit an empty value. They control different layers and are separate. For text fields, prefer `blank=True` without `null=True` and store an empty string.

**Easy example:**
```python
bio = models.TextField(blank=True)                          # empty string allowed
published_at = models.DateTimeField(null=True, blank=True)  # may be missing in DB and forms
```

**Deep dive:**
- Using `null=True` on `CharField` or `TextField` creates two kinds of "no value": NULL and `""`.
- Use `null=True` for dates, numbers, and foreign keys when "missing" is a real state.
- A form field without `blank=True` is required, even if the database allows NULL.
- Queries: `filter(published_at__isnull=True)`.
- Set a default instead of NULL when a value always makes sense.
- Changing `null` later needs a migration that may lock the table.

![Animated: Q19. What is the difference between null=True and blank=True on a model field?](images/anim-sec-09-21.svg)

---

## Q20. What does on_delete do on a ForeignKey?

**Short answer:** `on_delete` says what happens to child rows when the parent row is deleted. `CASCADE` deletes the children. `PROTECT` blocks the delete. `SET_NULL` sets the link to NULL, and needs `null=True`. Pick it on purpose, because cascade can erase important data.

**Easy example:**
```python
class Comment(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey("User", on_delete=models.SET_NULL, null=True)
```

**Deep dive:**
- `CASCADE` fits children owned by the parent, like comments on a post.
- `PROTECT` fits records that must not lose history, like invoices.
- `SET_NULL` keeps the child row and clears the link.
- `DO_NOTHING` skips ORM handling. Only use it if a database constraint covers it.
- Large cascades can delete thousands of rows and hold locks. Think about size.
- For soft deletes, do not delete the parent at all.
- Test delete behavior in a test; do not learn it in production.

![Animated: Q20. What does on_delete do on a ForeignKey?](images/anim-sec-09-22.svg)

---

## Q21. How do you paginate and filter a Django queryset or API?

**Short answer:** Slice an ordered queryset for pages. Always add `order_by`. Use `Paginator` for HTML pages, or DRF pagination classes for APIs. Filter and sort in the database, not with Python loops.

**Easy example:**
```python
qs = Post.objects.filter(published=True).order_by("-created_at")
paginator = Paginator(qs, 10)
page = paginator.get_page(request.GET.get("page"))
```

**Deep dive:**
- No `order_by` means pages can repeat or skip rows.
- Deep `OFFSET` gets slower on big tables. Use cursor pagination for large feeds.
- Cap the page size from the client. Reject `limit=100000`.
- Index the columns you filter and sort on.
- Apply `select_related` and `prefetch_related` before you slice.
- Return metadata: total count, next and previous links, or next cursor.
- Count on huge tables can be slow. Offer an estimate or cursor-based total.

![Animated: Q21. How do you paginate and filter a Django queryset or API?](images/anim-sec-09-23.svg)

---

## Q22. What is a Django management command?

**Short answer:** A management command is a custom `python manage.py <name>` script stored in `app/management/commands/<name>.py`. Use it for data fixes, imports, and scheduled jobs. Keep the logic in a service function and test it.

**Easy example:**
```python
from django.core.management.base import BaseCommand
from django.contrib.sessions.models import Session
from django.utils import timezone

class Command(BaseCommand):
    help = "Delete expired sessions"

    def handle(self, *args, **options):
        deleted, _ = Session.objects.filter(expire_date__lt=timezone.now()).delete()
        self.stdout.write(f"deleted {deleted}")
```

**Deep dive:**
- Add options with `add_arguments()`. Use a `--dry-run` flag for data fixes.
- Make the command safe to run twice. It should be idempotent.
- Wrap data changes in `transaction.atomic()`.
- Schedule with cron, a systemd timer, or a Kubernetes CronJob.
- Return a non-zero exit code on failure so the scheduler sees it.
- Test with `call_command("my_command", ...)` against a test database.
- Do not put the main logic in `handle()`. Put it in a reusable service.

![Animated: Q22. What is a Django management command?](images/anim-sec-09-24.svg)

---

## Q23. What is Django middleware, and how do you write one?

**Short answer:** Middleware wraps every request and response. Request code runs before the view, response code runs after it. Use it for request IDs, logging, timing, and headers. Keep it fast and do not put business logic there.

**Easy example:**
```python
import uuid

class RequestIdMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.request_id = uuid.uuid4().hex
        response = self.get_response(request)
        response["X-Request-ID"] = request.request_id
        return response
```

**Deep dive:**
- `MIDDLEWARE` runs top to bottom on the request, bottom to top on the response.
- `__init__` runs once at startup. `__call__` runs for every request.
- Order matters: an auth or session middleware must run before one that reads `request.user`.
- Avoid database queries in middleware on every request.
- Write the class once and test it with a small request factory.
- Use a view decorator for logic that only some views need.
- Middleware can change the response or return a new one early.

![Animated: Q23. What is Django middleware, and how do you write one?](images/anim-sec-09-31.svg)

---

## Q24. How do you write custom template tags and filters in Django?

**Short answer:** A filter changes a value in a template. A tag adds a small piece of template logic. Put them in `app/templatetags/mytags.py`, register with `Library()`, then use `{% load mytags %}`. Keep templates simple.

**Easy example:**
```python
# app/templatetags/mytags.py
from django import template
register = template.Library()

@register.filter
def bdt(value):
    return f"{value:,.2f} BDT"
```
```html
{% load mytags %}
{{ order.total|bdt }}
```

**Deep dive:**
- `@register.simple_tag` returns a value. `@register.inclusion_tag` renders a small template.
- Do not call the database from a template filter. Pass data from the view.
- `mark_safe` turns off escaping. Use it only on HTML you built and trust.
- Restart the dev server after adding a new templatetags module.
- Test with `render_to_string` or `Template(...).render(...)`.
- If the template needs complex conditions or math, prepare the values in Python.

![Animated: Q24. How do you write custom template tags and filters in Django?](images/anim-sec-09-26.svg)

---

## Q25. How do you send email in Django?

**Short answer:** Use `django.core.mail` (`send_mail`, `EmailMessage`) or `EmailMultiAlternatives` for HTML mail. Set `EMAIL_BACKEND` per environment. Do not send mail inside the request path when it can be slow; use a queue. In tests, use the locmem backend and inspect `mail.outbox`.

**Easy example:**
```python
from django.core.mail import send_mail

send_mail(
    "Welcome",
    "Hello from our app!",
    None,  # uses DEFAULT_FROM_EMAIL
    ["user@example.com"],
)
```
```python
from django.core import mail
# in a test
assert len(mail.outbox) == 1
assert mail.outbox[0].subject == "Welcome"
```

**Deep dive:**
- In development use the console or file backend. In production use SES, SendGrid, or another provider.
- Set `DEFAULT_FROM_EMAIL` and a reply-to address.
- HTML mail needs `EmailMultiAlternatives` with a plain-text fallback.
- Mail providers rate-limit and fail. Add timeouts and retries in a background job.
- Configure SPF, DKIM, and DMARC so mail is not marked spam.
- Do not log email bodies that contain tokens or personal data.
- Sending should be idempotent per task, so a retry does not spam the user.

![Animated: Q25. How do you send email in Django?](images/anim-sec-09-27.svg)

---

## Q26. How do you customize the Django admin?

**Short answer:** The Django admin gives a CRUD screen for staff users. Customize it with `list_display`, `search_fields`, `list_filter`, `readonly_fields`, inlines, and custom actions. Use it for staff and operations, not as your customer-facing app.

**Easy example:**
```python
@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ("title", "published", "created_at")
    search_fields = ("title",)
    list_filter = ("published",)
    readonly_fields = ("created_at",)
    list_select_related = True
```

**Deep dive:**
- Admins are users with `is_staff`. Superusers have all permissions.
- `list_select_related` avoids N+1 queries in the admin list page.
- Add inlines to edit related child objects on one page.
- Custom actions can bulk-update selected rows.
- Do not show secrets, hashes, or full personal data by default.
- The admin history records changes, which helps audit.
- On huge tables, pagination and filters must use indexes.

![Animated: Q26. How do you customize the Django admin?](images/anim-sec-09-28.svg)

---

## Q27. How do you search and filter data in Django?

**Short answer:** Filter dialect querysets with validated parameters using `filter()`, `Q` objects for OR, and `icontains` for simple search. For real search use PostgreSQL full-text search or a search engine. Do not filter rows in Python.

**Easy example:**
```python
from django.db.models import Q

qs = Post.objects.all()
q = request.GET.get("q", "").strip()
if q:
    qs = qs.filter(Q(title__icontains=q) | Q(body__icontains=q))
author = request.GET.get("author")
if author and author.isdigit():
    qs = qs.filter(author_id=int(author))
qs = qs.order_by("-created_at")[:20]
```

**Deep dive:**
- Whitelist filter fields. Do not pass raw query params into keyword arguments blindly.
- Parse numbers and dates carefully. Bad input should return `400`, not a `500`.
- `icontains` on a large table is slow. Add a trigram or full-text index.
- Postgres full-text search handles stemming and ranking with `SearchVector` and `SearchQuery`.
- Index the columns you filter and sort on.
- `django-filter` adds clean filter forms for views and DRF.
- Always limit the result size and paginate.

![Animated: Q27. How do you search and filter data in Django?](images/anim-sec-09-29.svg)

---

## Q28. How do you handle URLs, reverse(), and redirects in Django?

**Short answer:** Give every URL pattern a name. Build links with `reverse()`, `reverse_lazy()`, or `{% url %}`. Use `redirect()` in views. Avoid hardcoded URLs, because they break when paths change.

**Easy example:**
```python
# urls.py
path("posts/<int:pk>/", views.post_detail, name="post_detail")

# views.py
from django.shortcuts import redirect, reverse
return redirect(reverse("post_detail", args=[post.id]))
```
```html
<a href="{% url 'post_detail' post.id %}">Read</a>
```

**Deep dive:**
- Use `reverse_lazy` in class attributes and model redirect rules, where URLs may not be loaded yet.
- Give models a `get_absolute_url()` method. It is the standard way to link one object.
- After a form `POST`, redirect so a refresh does not submit twice.
- Validate the `next` parameter from the request. Do not allow redirects to other sites.
- `301` is a permanent redirect. Browsers cache it for a long time. Use `302` for temporary moves.
- Use namespaces (`app_name`) when several apps define routes.
- Tests should call `reverse()`, not hardcoded paths.

![Animated: Q28. How do you handle URLs, reverse(), and redirects in Django?](images/anim-sec-09-30.svg)

---

## Q29. What is the difference between filter() and get()?

**Short answer:** `filter()` returns a QuerySet. It can hold zero, one, or many rows. `get()` returns one object, or raises `DoesNotExist` if none and `MultipleObjectsReturned` if more than one. Use `get()` when exactly one row is guaranteed. Use `filter()` for lists.

**Easy example:**
```python
from django.shortcuts import get_object_or_404

post = Post.objects.get(pk=5)                 # one object or raises
recent = Post.objects.filter(published=True)  # QuerySet, may be empty
post = Post.objects.filter(pk=5).first()      # object or None
post = get_object_or_404(Post, pk=5)          # 404 in views
```

**Deep dive:**
- `get()` on a non-unique field can raise `MultipleObjectsReturned` because of bad data or a race.
- `filter()` is lazy. No query runs until you iterate, slice, or call `len()` or `exists()`.
- `filter(...).first()` gives one row or `None`. It is safer than `[0]`, which raises `IndexError`.
- In API views, catch `DoesNotExist` and return `404`, or use `get_object_or_404`.
- `get()` with an indexed unique column is fast.
- Never use `get()` inside a loop. Fetch a set with `filter()` and map it in Python.

![Animated: Q29. What is the difference between filter() and get()?](images/anim-sec-09-37.svg)

---

## Q30. What is the difference between PUT and PATCH in a Django REST API?

**Short answer:** `PUT` replaces the whole resource. You send all fields, and a missing field gets its default or is cleared. `PATCH` changes only the fields you send. In DRF, `PATCH` uses the same serializer with `partial=True`.

**Easy example:**
```python
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer

# PUT   /users/5/  {"name": "Ravi", "email": "r@x.com", "city": "Dhaka"}
# PATCH /users/5/  {"city": "Sylhet"}
```

**Deep dive:**
- DRF handles `PUT` with `partial=False`, so all required fields must be present.
- `PATCH` validates and saves only the sent fields.
- Both methods must apply the same validation rules.
- A `PUT` that leaves out a field with a default resets that field. Tell clients this in the API docs.
- Use `PATCH` for an edit screen that changes one field. Use `PUT` for a full sync from a client that holds the whole object.
- Both are unsafe methods. CSRF checks apply with cookie auth, and retries should be safe, so make the endpoint idempotent.
- Missing resource returns `404`. Invalid fields return `400` with field errors.

![Animated: Q30. What is the difference between PUT and PATCH in a Django REST API?](images/anim-sec-09-32.svg)

---

## Q31. What is the difference between ForeignKey, OneToOneField, and ManyToManyField?

**Short answer:** `ForeignKey` is many-to-one: many rows point to one row (many posts to one author). `OneToOneField` is one-to-one: one row links to exactly one other row (one user to one profile). `ManyToManyField` is many-to-many: many rows link to many rows (posts and tags).

**Easy example:**
```python
class Author(models.Model):
    name = models.CharField(max_length=100)

class Profile(models.Model):
    author = models.OneToOneField(Author, on_delete=models.CASCADE)

class Tag(models.Model):
    name = models.CharField(max_length=50)

class Post(models.Model):
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="posts")
    tags = models.ManyToManyField(Tag, related_name="posts")
```

**Deep dive:**
- A `ForeignKey` is stored as an `author_id` column on the child table. A `OneToOneField` is a `ForeignKey` with a unique constraint.
- Reverse access: `author.posts.all()` and `author.profile`. Use `related_name` to set the reverse name.
- A `ForeignKey` with `unique=True` acts like a one-to-one. Use `OneToOneField` to show the intent.
- `ManyToManyField` creates a hidden join table. Use `through=` when the link needs extra fields like `created_at`.
- Prefetch many-to-many relations to avoid N+1 queries.
- `on_delete` is required for `ForeignKey` and `OneToOneField`. For many-to-many, a delete only removes the link rows.
- If the link is optional, use `null=True` on the field. Do not add a separate boolean flag.

![Animated: Q31. What is the difference between ForeignKey, OneToOneField, and ManyToManyField?](images/anim-sec-09-33.svg)

---

## Q32. What is the difference between SimpleTestCase, TestCase, and TransactionTestCase?

**Short answer:** `SimpleTestCase` is for tests that do not use the database. `TestCase` wraps each test in a transaction and rolls it back, so tests are fast and isolated. `TransactionTestCase` flushes the database between tests and allows real commits. It is slower. Use it for transaction and concurrency tests.

**Easy example:**
```python
from django.test import SimpleTestCase, TestCase, TransactionTestCase

class SlugTests(SimpleTestCase):
    def test_slug(self):
        self.assertEqual(slugify("Hello World"), "hello-world")

class PostTests(TestCase):
    def test_create(self):
        Post.objects.create(title="Hi")
        self.assertEqual(Post.objects.count(), 1)

class CommitTests(TransactionTestCase):
    def test_after_commit(self): ...
```

**Deep dive:**
- In `TestCase`, `transaction.on_commit()` callbacks do not run inside the test because the outer transaction never commits. Use `captureOnCommitCallbacks` or `TransactionTestCase` to test them.
- `TransactionTestCase` is slower because it clears tables and resets sequences after each test.
- `TestCase` tests must not depend on exact auto-increment ids.
- `SimpleTestCase` blocks database queries. A query in the test raises an error, so unit tests stay fast.
- Most tests should use `TestCase`. Use `TransactionTestCase` only for commit behavior, `select_for_update`, or threads.
- Keep each test independent. Create its data in the test or in `setUpTestData`.

![Animated: Q32. What is the difference between SimpleTestCase, TestCase, and TransactionTestCase?](images/anim-sec-09-34.svg)

---

## Q33. What is the difference between bulk_create() and create() in a loop?

**Short answer:** A loop of `create()` or `save()` runs one query per object. `bulk_create()` inserts many rows in one statement, or a few batches. It skips `save()` and signals, so you must set fields and defaults yourself.

**Easy example:**
```python
# slow: one query per row
for name in names:
    Tag.objects.create(name=name)

# fast: one query, or a few batches
Tag.objects.bulk_create(
    [Tag(name=name) for name in names],
    batch_size=500,
)
```

**Deep dive:**
- Signals such as `post_save` do not fire for `bulk_create`, `bulk_update`, or `queryset.update()`.
- `save()` is not called. Fields with `auto_now_add=True` need to be set by hand, or use a default.
- `ignore_conflicts=True` skips rows that break a unique constraint. Check what your database supports.
- Big lists hit parameter limits. Set a `batch_size` around 500 to 1000.
- `bulk_update(objs, ["field"])` updates many rows. The objects must already have primary keys.
- Newer Django fills primary keys on PostgreSQL and SQLite. Older versions and some backends do not.
- Wrap the call in `transaction.atomic()` so a failure does not leave half the rows.
- For one or two rows, `create()` is clearer. Do not optimize too early.

![Animated: Q33. What is the difference between bulk_create() and create() in a loop?](images/anim-sec-09-35.svg)

---

## Q34. What is the difference between values(), values_list(), and model instances?

**Short answer:** `values()` returns a list of dictionaries for the chosen columns. `values_list()` returns tuples, or single values with `flat=True`. Model instances are full Python objects with methods. Use `values()` and `values_list()` for read-only lists and exports.

**Easy example:**
```python
Post.objects.values("id", "title")
# [{"id": 1, "title": "Hello"}, ...]

Post.objects.values_list("id", "title")
# [(1, "Hello"), ...]

Post.objects.values_list("title", flat=True)
# ["Hello", ...]
```

**Deep dive:**
- A `values()` query skips model creation, so it uses less memory and CPU. It also skips model methods and `get_absolute_url()`.
- `values_list("id", "title", named=True)` gives rows with `row.id` and `row.title`.
- `only()` and `defer()` give real model instances with fewer columns loaded. That is the middle ground.
- `values("author__name")` follows the relation in one JOIN, so it avoids N+1 queries.
- For large exports, add `.iterator()` so rows stream instead of loading all at once.
- Templates expect attributes, not dict keys. Do not mix both styles in one view.
- For API responses, DRF serializers are usually clearer than raw dicts.

![Animated: Q34. What is the difference between values(), values_list(), and model instances?](images/anim-sec-09-36.svg)

---

## Q35. What is the difference between annotate() and aggregate()?

**Short answer:** `annotate()` adds a computed value to each row and returns a QuerySet. `aggregate()` reduces the whole QuerySet to one dict, such as a total or average. Use `annotate()` for per-row numbers and `aggregate()` for one summary.

**Easy example:**
```python
from django.db.models import Count, Sum

# per row: annotate adds a field to every author
authors = Author.objects.annotate(post_count=Count("posts"))
for a in authors:
    print(a.name, a.post_count)

# whole queryset: aggregate returns one dict
total = Order.objects.aggregate(revenue=Sum("total"))
print(total["revenue"])
```

**Deep dive:**
- With `annotate(Count("posts"))`, Django groups by the author's fields. Two annotations on different relations can multiply rows and counts. Use `distinct=True` or separate queries.
- `aggregate()` runs one query and returns `{"revenue": Decimal("...")}`. `Sum` returns `None` for an empty queryset, so handle that.
- `Count("posts", filter=Q(posts__published=True))` counts only matching rows. This is a conditional aggregate.
- You can filter on an annotated value: `filter(post_count__gte=5)` after the annotation.
- `aggregate` cannot sort rows. Use `annotate` when you need to order by the computed value.
- `annotate` with `values()` groups by those values, like `values("author").annotate(total=Sum("amount"))`.
- Use `Subquery` when you need a value from one specific related row.

![Animated: Q35. What is the difference between annotate() and aggregate()?](images/anim-sec-09-54.svg)

---

## Q36. What are F expressions, and when should you use them?

**Short answer:** `F("field")` refers to a column in the database, not a Python value. Use it to update or compare a column using its current value in one query, which avoids race conditions. It also lets you order or annotate using another column.

**Easy example:**
```python
from django.db.models import F

# atomic decrement in the database: no lost updates
Product.objects.filter(pk=pk).update(stock=F("stock") - 1)

# compare two columns
Product.objects.filter(stock__lt=F("min_stock"))

# order by a computed value
Product.objects.order_by(F("price") - F("discount"))
```

**Deep dive:**
- Without `F`, you read a value into Python, change it, and write it back. Two requests can overwrite each other. `F` does the math inside the SQL statement.
- `F` works in `filter`, `update`, `annotate`, `order_by`, and `values`.
- After `update()`, the Python object in memory is stale. Refresh it with `refresh_from_db()`.
- Do not assign an `F` expression to a model attribute and call `save()` unless you refresh first. Use `update()` for atomic changes.
- For a nullable field, use `Coalesce(F("field"), 0)` so null does not break the math.
- Add a database `CheckConstraint` (for example, `stock >= 0`) so the value cannot go negative.
- `F` plus `save()` works in newer Django, but `update()` is clearer about running one query.

![Animated: Q36. What are F expressions, and when should you use them?](images/anim-sec-09-38.svg)

---

## Q37. How do you use Q objects for complex lookups?

**Short answer:** A `Q` object holds a filter condition. Combine conditions with `&` (AND), `|` (OR), and `~` (NOT). Pass the combined object to `filter()`, `exclude()`, or `annotate(filter=...)`. This lets you build dynamic filters that a plain `filter(a=1, b=2)` cannot.

**Easy example:**
```python
from django.db.models import Q

qs = Post.objects.filter(
    Q(title__icontains="django") | Q(body__icontains="django")
)
qs = qs.filter(~Q(status="deleted"))

# dynamic list of OR conditions
terms = ["python", "django"]
condition = Q()
for term in terms:
    condition |= Q(title__icontains=term)
qs = Post.objects.filter(condition)
```

**Deep dive:**
- Keyword arguments in `filter()` always join with AND. Use `Q` for OR and NOT.
- `exclude(Q(a=1) | Q(b=2))` means NOT (a=1 OR b=2). Check the De Morgan result and write tests.
- An empty `Q()` matches everything. Start with `condition = Q()` and OR into it for optional terms.
- Operator precedence matters. `A & (B | C)` is not the same as `A & B | C`. Use parentheses.
- `Q` inside `Count("posts", filter=Q(...))` does conditional aggregation.
- A large OR list makes long SQL. Use a search index or a separate lookup for many terms.
- Combine `Q` with whitelisted field names only. Never put raw query parameter names into `filter()`.

![Animated: Q37. How do you use Q objects for complex lookups?](images/anim-sec-09-39.svg)

---

## Q38. How do you use Subquery, OuterRef, and Exists?

**Short answer:** `Subquery` puts a value from another query into an `annotate()`. `OuterRef` refers to the outer row's field inside that subquery. `Exists` checks whether a related row exists without loading it. Use them for "latest row per parent" and "has at least one" questions in one query.

**Easy example:**
```python
from django.db.models import OuterRef, Subquery, Exists

latest = Comment.objects.filter(post=OuterRef("pk")).order_by("-created_at")

posts = Post.objects.annotate(
    latest_comment=Subquery(latest.values("text")[:1]),
    has_comments=Exists(Comment.objects.filter(post=OuterRef("pk"))),
)
```

**Deep dive:**
- A `Subquery` must return one column and at most one row. Slice it to `[:1]` with an `order_by`.
- `OuterRef` only works inside a subquery or `Exists`. It points to the outer queryset row.
- `Exists` is cheaper than `Count(...) > 0` because it stops at the first match.
- Subqueries run in the database. This is often much faster than a loop calling `post.comments.last()`.
- Use `select_related` and `prefetch_related` for full related objects. Use subqueries for one scalar value or a flag.
- A correlated subquery can be slow on huge tables without an index on the relation column.
- Test the query count and look at the query plan on real data.

![Animated: Q38. How do you use Subquery, OuterRef, and Exists?](images/anim-sec-09-40.svg)

---

## Q39. What is the difference between exists(), count(), len(qs), and bool(qs)?

**Short answer:** `exists()` asks the database for a yes/no answer with a cheap `SELECT 1 ... LIMIT 1`. `count()` runs `SELECT COUNT(*)`. `len(qs)` loads all rows into memory and counts them. `bool(qs)` may load all rows too. Use `exists()` for "is there any" and `count()` only if you need the number.

**Easy example:**
```python
if Post.objects.filter(author=user).exists():     # cheap
    ...

total = Post.objects.filter(author=user).count()  # one COUNT query
```

**Deep dive:**
- `exists()` does not fetch rows. It is the best check before creating a duplicate.
- `count()` on a huge table can be slow in PostgreSQL. For pagination, consider showing an estimate instead of an exact total.
- `len(qs)` evaluates the whole QuerySet and stores all rows in its result cache. `qs.count()` does not fill that cache.
- Once a QuerySet is evaluated, `len(qs)` and `bool(qs)` use the cached list and make no new query.
- `bool(qs)` cannot use `LIMIT 1`; it fetches all rows. Do not use it for an existence check.
- In templates, `{% if posts %}` calls `bool()` and loads rows. In a view, use `exists()` or pass a small list.
- If you need the count and the rows, evaluate once and use `len()`.

![Animated: Q39. What is the difference between exists(), count(), len(qs), and bool(qs)?](images/anim-sec-09-41.svg)

---

## Q40. How do you process a large queryset without loading it into memory?

**Short answer:** Use `.iterator()` with a chunk size to stream rows instead of building a full list. For exports, write chunks and flush regularly. Never call `list(qs)` or loop over a million rows when memory is limited.

**Easy example:**
```python
from django.http import StreamingHttpResponse

def export_orders(request):
    qs = (Order.objects.select_related("user")
          .only("id", "total", "user__email").order_by("id"))

    def rows():
        for order in qs.iterator(chunk_size=2000):
            yield f"{order.id},{order.total},{order.user.email}\n"

    return StreamingHttpResponse(rows(), content_type="text/csv")
```

**Deep dive:**
- A normal QuerySet caches every row in Python memory. `.iterator(chunk_size=2000)` fetches in batches and releases them.
- Use `.only()` or `.values_list()` with `.iterator()` to avoid loading unused columns.
- `prefetch_related` with `iterator()` works per chunk. Test the query count and memory use.
- `StreamingHttpResponse` sends chunks to the client. Keep the request time and open connection in mind.
- Use a management command or background job for large exports. A web request should not run for minutes.
- Order by a unique key when paging manually (`id > last_id LIMIT 1000`) instead of `OFFSET`, which gets slower on deep pages.
- Check memory with `tracemalloc` or Django Debug Toolbar before and after the change.

![Animated: Q40. How do you process a large queryset without loading it into memory?](images/anim-sec-09-42.svg)

---

## Q41. When do you use get_or_create, update_or_create, and bulk_update?

**Short answer:** `get_or_create()` fetches a row or creates it. `update_or_create()` fetches, updates, or creates. Both run extra queries and are not atomic under high concurrency unless they rely on a unique constraint. `bulk_update()` updates many objects you already have, in a few queries.

**Easy example:**
```python
profile, created = Profile.objects.get_or_create(
    user=user, defaults={"timezone": "Asia/Dhaka"},
)

Post.objects.bulk_update(posts, ["title", "published"], batch_size=500)

Profile.objects.update_or_create(user=user, defaults={"timezone": "UTC"})
```

**Deep dive:**
- `get_or_create` does a `SELECT` then an `INSERT`, so two concurrent requests can both try to insert. A unique constraint makes one fail, and Django handles the retry path.
- `defaults` is used only on create. It is ignored on get.
- `update_or_create` locks the row briefly with `select_for_update` inside `atomic()`. That adds database work.
- Use `bulk_update` for existing objects with primary keys. It does not call `save()` or fire signals.
- `bulk_update` writes only the fields you list. Other fields stay as they are in the database.
- For high-volume upserts, find existing rows, `bulk_create` the new ones, and `bulk_update` the changed ones.
- Wrap related operations in `transaction.atomic()` so all or nothing succeeds.

![Animated: Q41. When do you use get_or_create, update_or_create, and bulk_update?](images/anim-sec-09-43.svg)

---

## Q42. When do you use raw SQL in Django, and how do you do it safely?

**Short answer:** Use the ORM for normal reads and writes. Use raw SQL for database features the ORM does not cover well: complex CTEs, window functions, or a tuned bulk query. Always use parameter placeholders (`%s`), never string formatting with user input.

**Easy example:**
```python
from django.db import connection

with connection.cursor() as cursor:
    cursor.execute(
        "SELECT id, title FROM posts WHERE author_id = %s AND published = %s",
        [author_id, True],
    )
    rows = cursor.fetchall()

# model-level raw query still returns model instances
posts = Post.objects.raw(
    "SELECT * FROM posts WHERE title LIKE %s", ["%" + prefix + "%"]
)
```

**Deep dive:**
- The cursor API returns tuples, not model instances. Map them to dicts or a named tuple.
- `%s` placeholders pass values separately from the SQL, so the driver escapes them. Never use f-strings or `%` formatting with user input.
- `Post.objects.raw()` returns a RawQuerySet. It supports model methods but not `filter()` after the call.
- Check the query plan with `EXPLAIN` and measure before you choose raw SQL.
- Raw SQL ties code to one database. Document it and keep it small.
- Use `transaction.atomic()` around writes. Do not keep cursors open longer than needed.
- Test raw queries like any other code, including filtering and invalid input.

![Animated: Q42. When do you use raw SQL in Django, and how do you do it safely?](images/anim-sec-09-44.svg)

---

## Q43. What do you set in a model's Meta class?

**Short answer:** `Meta` holds model-level options that are not fields: default ordering, table name, indexes, and constraints. Use it to add a default sort, a unique rule, or a composite index. Keep business logic out of it.

**Easy example:**
```python
class Post(models.Model):
    title = models.CharField(max_length=200)
    slug = models.SlugField()
    published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["published", "created_at"])]
        constraints = [
            models.UniqueConstraint(fields=["slug"], name="uniq_post_slug"),
        ]
```

**Deep dive:**
- `ordering` adds `ORDER BY` to every query. It costs work and can break after `.values()` or aggregation. Do not set it if unused.
- `indexes` creates indexes through migrations. Add one for columns you filter and sort by together.
- `UniqueConstraint` and `CheckConstraint` enforce rules in the database, not just in Python code.
- `db_table` changes the table name. Keep the default unless a legacy table requires it.
- `verbose_name` and `verbose_name_plural` change the admin labels.
- `get_latest_by` is used by `latest()` and `earliest()`.
- Changing constraints and indexes needs a migration. Test on a copy of production data.

![Animated: Q43. What do you set in a model's Meta class?](images/anim-sec-09-45.svg)

---

## Q44. How do you add and check a database index in Django?

**Short answer:** Add `db_index=True` on a field or a `Meta.indexes` entry for a composite index. Create a migration and apply it. Do not guess: run `queryset.explain()` or `EXPLAIN ANALYZE` to see if the database uses the index.

**Easy example:**
```python
class Order(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    status = models.CharField(max_length=20, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["user", "-created_at"], name="order_user_recent_idx"),
        ]

print(Order.objects.filter(user=user).order_by("-created_at")[:20].explain())
```

**Deep dive:**
- An index helps `WHERE`, `JOIN`, and `ORDER BY` on the same columns. It slows writes and takes disk space.
- Column order in a composite index matters. Equality columns first, then range or sort columns.
- `ForeignKey` columns already have an index. Do not add another one.
- Low-cardinality columns (like a boolean) rarely help alone. A composite index with a date often does.
- In `explain()`, look for an "Index Scan" or "Bitmap Index Scan" instead of "Seq Scan" on a large table.
- For a large existing table, create indexes with `AddIndexConcurrently` (`CREATE INDEX CONCURRENTLY`) outside a transaction, so writes are not blocked.
- Drop indexes that no query uses. They cost writes and maintenance.

![Animated: Q44. How do you add and check a database index in Django?](images/anim-sec-09-46.svg)

---

## Q45. How do you store and query JSON with JSONField?

**Short answer:** `models.JSONField` stores a JSON document in one column. It works on PostgreSQL (`jsonb`) and SQLite. Use it for flexible extra data, not for fields you filter and join often. Query it with key lookups, and keep core fields as normal columns.

**Easy example:**
```python
class Event(models.Model):
    name = models.CharField(max_length=100)
    payload = models.JSONField(default=dict)

Event.objects.create(name="click", payload={"page": "/home", "device": "mobile"})

Event.objects.filter(payload__page="/home")
Event.objects.filter(payload__device="mobile")
```

**Deep dive:**
- Core fields that you filter or sort by should be real columns with indexes. JSON key lookups can use a GIN index.
- `default=dict` is a callable, so each row gets its own dict. Never use `default={}`.
- Key lookups use `payload__key=value`. For numeric values, compare with the right type.
- Add a GIN index for heavy JSON filtering: `GinIndex(fields=["payload"])` in `Meta.indexes` (PostgreSQL).
- Validate the shape on write with a serializer, form, or Pydantic. `JSONField` accepts any valid JSON.
- On PostgreSQL, `jsonb` supports contains, has_key, and has_any_keys lookups.
- Store plain JSON, not a JSON string. `json.dumps()` in the field makes it a string and breaks lookups.
- Schema changes are harder in JSON. Document keys and add a version field.

![Animated: Q45. How do you store and query JSON with JSONField?](images/anim-sec-09-47.svg)

---

## Q46. How do you write nested serializers with create() and update() in DRF?

**Short answer:** For related writes, use a nested serializer and implement `create()` and `update()` on the parent serializer. `ModelSerializer` handles flat models automatically, but nested writable fields need your code. Use `transaction.atomic()` so a failure does not leave half the data.

**Easy example:**
```python
class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["product", "quantity"]

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)

    class Meta:
        model = Order
        fields = ["id", "customer", "items"]

    def create(self, validated_data):
        items = validated_data.pop("items")
        order = Order.objects.create(**validated_data)
        OrderItem.objects.bulk_create(
            [OrderItem(order=order, **item) for item in items]
        )
        return order
```

**Deep dive:**
- `items = OrderItemSerializer(many=True)` is read-only for writes until you write `create()` and `update()`.
- Separate input and output serializers when the shapes differ. This keeps the API contract clear.
- For update, match items by id and update or delete the rest. Do not delete and recreate blindly; it breaks foreign keys.
- Validate rules across items: check stock for all items before creating any.
- Use `transaction.atomic()` around writes that touch several models.
- `partial=True` on update passes a partial payload. Your code must handle missing fields.
- Return errors with field paths so the client knows which item failed.

![Animated: Q46. How do you write nested serializers with create() and update() in DRF?](images/anim-sec-09-48.svg)

---

## Q47. What is the difference between a custom Manager and a custom QuerySet?

**Short answer:** A QuerySet is a chainable query object. A Manager is the entry point on the model (`Post.objects`). Put reusable filter logic in a custom QuerySet and attach it through a Manager. Then `Post.objects.published()` can be chained with `.filter()` and `.order_by()`.

**Easy example:**
```python
class PublishedQuerySet(models.QuerySet):
    def published(self):
        return self.filter(published=True)

    def recent(self):
        return self.order_by("-created_at")

class PublishedManager(models.Manager.from_queryset(PublishedQuerySet)):
    pass

class Post(models.Model):
    published = models.BooleanField(default=False)
    objects = PublishedManager()

Post.objects.published().recent()[:10]
```

**Deep dive:**
- `from_queryset()` adds all QuerySet methods to the Manager, so chains work.
- A plain Manager method can return a QuerySet too, but QuerySet methods chain with each other naturally.
- Use a custom Manager for soft delete: `objects = ActiveManager()` hides deleted rows, and `all_objects = models.Manager()` shows all.
- Managers are accessed on the class (`Post.objects`), not on an instance.
- Default managers affect related objects and the admin. Test admin and `_base_manager` behavior.
- `prefetch_related` and `select_related` can be added inside a QuerySet method.
- Do not hide heavy queries in manager methods. The name should say what the query does.

![Animated: Q47. What is the difference between a custom Manager and a custom QuerySet?](images/anim-sec-09-49.svg)

---

## Q48. How do you handle CORS and CSRF when the frontend is on a different site?

**Short answer:** CORS lets another origin read your API responses. CSRF protects cookie-authenticated writes from other sites. If the API uses token auth (JWT in the `Authorization` header), CSRF is not needed but CORS must allow the frontend origin. If the API uses cookie sessions, you need both: correct CORS with credentials and the CSRF token.

**Easy example:**
```python
# settings.py
INSTALLED_APPS += ["corsheaders"]
MIDDLEWARE.insert(1, "corsheaders.middleware.CorsMiddleware")

CORS_ALLOWED_ORIGINS = ["https://app.example.com"]
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = ["https://app.example.com"]
```
```js
// fetch from the other origin with cookies
fetch("https://api.example.com/orders", { credentials: "include" });
```

**Deep dive:**
- `Access-Control-Allow-Origin` must be the exact origin, not `*`, when `credentials: "include"` is used.
- `CorsMiddleware` must be above `CommonMiddleware` and `WhiteNoise` (if present), so it sees responses early.
- Preflight `OPTIONS` requests need `Content-Type` and `Authorization` in `Access-Control-Allow-Headers`.
- Keep `CORS_ALLOW_ALL_ORIGINS = False` in production. Allow only known origins.
- With cookie auth, the frontend reads the `csrftoken` cookie and sends `X-CSRFToken` on unsafe methods.
- `SameSite=Lax` or `Strict` blocks most cross-site POST cookies, but do not rely on it alone.
- CORS is a browser rule, not authentication. Server-side permissions still decide every request.

![Animated: Q48. How do you handle CORS and CSRF when the frontend is on a different site?](images/anim-sec-09-50.svg)

---

## Q49. How do you add throttling to a Django REST API?

**Short answer:** DRF has built-in throttle classes. Set default rates in `DEFAULT_THROTTLE_CLASSES` and `DEFAULT_THROTTLE_RATES`, or set them per view. For anonymous users use `AnonRateThrottle`, for logged-in users use `UserRateThrottle`. Use a shared cache (Redis) so all servers count the same user.

**Easy example:**
```python
REST_FRAMEWORK = {
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "20/min",
        "user": "100/min",
        "login": "5/min",
    },
}

class LoginView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"
```

**Deep dive:**
- The default throttle uses the cache backend. LocMemCache counts per process; use Redis or Memcached with several workers.
- Rates use "n/period", where period is second, minute, hour, or day. There is no built-in "n per 10 seconds".
- Custom throttle classes override `get_cache_key()` and `allow_request()` for token or IP-based limits.
- Put stricter limits on login, OTP, and password reset to slow brute force.
- Throttled requests return `429` with a `Retry-After` header.
- A user behind a shared IP shares the anonymous limit. Use user or API key limits when logged in.
- Throttling is not a replacement for server-level rate limits. Add a coarse limit at the proxy.

![Animated: Q49. How do you add throttling to a Django REST API?](images/anim-sec-09-51.svg)

---

## Q50. How do you debug a 500 error in a Django app in production?

**Short answer:** Read the application logs and the error tracker first (Sentry or similar). Set `DEBUG=False` and configure `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, and error reporting. Reproduce with the same input in staging, fix the cause, and add a test. Never turn on `DEBUG=True` in production.

**Easy example:**
```python
# settings/prod.py
DEBUG = False
ALLOWED_HOSTS = ["api.example.com"]

LOGGING = {
    "version": 1,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"django.request": {"handlers": ["console"], "level": "ERROR"}},
}
```

**Deep dive:**
- Django logs unhandled exceptions to the `django.request` logger at ERROR level. Check the full traceback in your log system.
- A 500 can come from the proxy (Nginx 502), a worker timeout, or a database error. Check all three layers.
- Use a request id in logs and error reports so one request can be traced across services.
- Capture the request path, method, user id (not sensitive data), and deploy version.
- Common causes: missing migration, a `None` where an object was expected, a permission bug, a third-party API timeout.
- Reproduce with the exact payload. Add a regression test for that payload.
- For intermittent errors, check error rate by time and deploy. A new release is a prime suspect.
- Return a safe JSON error to API clients. Do not leak stack traces or SQL.

![Animated: Q50. How do you debug a 500 error in a Django app in production?](images/anim-sec-09-52.svg)

---

## Q51. How do you handle time zones in Django?

**Short answer:** Set `USE_TZ = True` and keep timestamps in UTC in the database. Set `TIME_ZONE` to the default display zone (usually UTC). Convert to the user's zone at display time with `timezone.localtime()` or the template `timezone` tag. Store the user's own time zone in their profile.

**Easy example:**
```python
# settings.py
USE_TZ = True
TIME_ZONE = "UTC"

from zoneinfo import ZoneInfo
from django.utils import timezone

now = timezone.now()              # aware UTC datetime
local = timezone.localtime(now, ZoneInfo("Asia/Dhaka"))
```
```html
{% load tz %}
{{ post.created_at|timezone:"Asia/Dhaka"|date:"d M Y, H:i" }}
```

**Deep dive:**
- `USE_TZ = True` makes `timezone.now()` return an aware UTC datetime. Keep it on.
- Never store naive datetimes. Use `timezone.now()`, not `datetime.now()` or `datetime.utcnow()`.
- Use `DateTimeField` for an instant and `DateField` for a birthday or billing day.
- `timezone.localtime()` converts to the current zone. With a user zone, pass `ZoneInfo(user.timezone)`.
- `__date` lookups depend on the current time zone. Set the timezone in the query or convert in Python first.
- Templates with `{% load tz %}` and `|timezone:"..."` format correctly for each user.
- DST transitions can duplicate or skip local times. Schedule jobs in UTC and store the user's zone separately.
- Test with a fixed `now` and at least one non-UTC zone like `Asia/Dhaka` or `America/New_York`.

![Animated: Q51. How do you handle time zones in Django?](images/anim-sec-09-53.svg)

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
