# ৯. Django (সিনিয়র রোল)

![Django request lifecycle](../images/django-request.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): একটি request Nginx → Gunicorn → middleware → view → ORM → database হয়ে ফেরে।

![অ্যানিমেশন: Django request lifecycle](../images/anim-django-request.svg)

## সহজ কথায়

- Django request নেয়, middleware চালায়, URL বাছে, view ডাকে।
- View পাতলা রাখুন। Business rule service function-এ দিন।
- ORM database-এর সাথে কথা বলে। `select_related()` আর `prefetch_related()` দিয়ে N+1 এড়ান।
- একাধিক ধাপের write একটি transaction-এ মুড়ুন।
- Migration ছোট আর backward compatible রাখুন।
- ধীর কাজ Celery-র মতো background worker-এ পাঠান।

**ফ্রি ভিডিও দেখুন:**
- [Django request and response cycle](https://www.youtube.com/results?search_query=django+request+response+cycle)
- [Django ORM select_related and prefetch_related](https://www.youtube.com/results?search_query=django+orm+select_related+prefetch_related)
- [Django deployment with Gunicorn and Nginx](https://www.youtube.com/results?search_query=django+deployment+gunicorn+nginx)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-09-1.svg)

---

## সহজ উদাহরণ: Django-তে একজন দর্শক একটি blog post খুলে

**ছোট উত্তর:** একটি request ছোট কয়েকটি স্তর পার হয়। URL view বাছে, view model-কে জিজ্ঞেস করে, template HTML ভরে, Django response পাঠায়।

**ধাপে ধাপে:**
1. ব্রাউজার `GET /posts/1` পাঠায়।
2. `urls.py` path মিলিয়ে view বাছে।
3. View post id পড়ে model ডাকে।
4. ORM `SELECT` চালায় আর database একটি row দেয়।
5. Template post-এর title আর body দিয়ে HTML ভরে।
6. Django `200 OK` সহ HTML page পাঠায়।

```python
# urls.py
urlpatterns = [path("posts/<int:pk>", views.post_detail)]

# views.py
def post_detail(request, pk):
    post = get_object_or_404(Post, pk=pk)
    return render(request, "post_detail.html", {"post": post})
```

![চলমান ফ্লো: ব্রাউজার থেকে response পর্যন্ত একটি Django request](../images/anim-bn-09.svg)

**কী হচ্ছে:** প্রতিটি স্তরের একটি কাজ, তাই টেস্ট আর বদলানো সহজ।

**কেন হচ্ছে:** `get_object_or_404` অনুপস্থিত post-এ পরিষ্কার 404 দেয়।

**ইন্টারভিউ টিপ:** বলুন, "URL স্তর route করে, view সমন্বয় করে, model ডাটার মালিক, template রেন্ডার করে।"

![অ্যানিমেশন: সহজ উদাহরণ: Django-তে একজন দর্শক একটি blog post খুলে](../images/anim-bn-sec-09-2.svg)

---

## প্রশ্ন ১. Django request lifecycle ব্যাখ্যা করুন।

**ছোট উত্তর:** Request → WSGI/ASGI server → middleware (request) → URL resolver → view (বা DRF) → middleware (response) → response। ফেরার পথে middleware উল্টো ক্রমে চলে।

**বিস্তারিত:**
- WSGI (sync) বা ASGI (async, WebSocket) সার্ভার আর Django-র মাঝের ইন্টারফেস। Gunicorn/uWSGI WSGI worker চালায়; Uvicorn/Daphne ASGI।
- **Middleware chain:** security → session → common → CSRF → auth → messages → custom। Request উপর থেকে নিচে, response নিচ থেকে উপরে।
- **URL resolver:** path-কে view-তে মেলায়; `include()` URLconf নেস্ট করে; `reverse()` URL বানায়।
- **View:** function বা class-based (`View`, `TemplateView`, `ListView`)। DRF authentication, permission, throttling, parsing, serialization যোগ করে।
- **Template:** সার্ভারে রেন্ডার হয়; context processor শেয়ার করা ডাটা যোগ করে।
- **Signal** model save/delete-এর আশপাশে চলে; বাধ্য না করলে request-এর ভেতরেই চলে।
- **Response:** streaming response, `StreamingHttpResponse`, বা file response।

**সিনিয়র উত্তর:** Logic কোথায় রাখবেন: পাতলা view, business rule-এ service, ডাটা access-এ model manager/queryset, ধীর কাজে background worker।

![অ্যানিমেশন: প্রশ্ন ১. Django request lifecycle ব্যাখ্যা করুন।](../images/anim-bn-sec-09-3.svg)

---

## প্রশ্ন ২. ORM দিয়ে N+1 query কীভাবে ঠিক করবেন?

**ছোট উত্তর:** Forward FK/one-to-one-এ `select_related` (SQL JOIN)। Many-to-many আর reverse relation-এ `prefetch_related` (আলাদা query + Python join)। Column সীমিত করতে `.only()`/`.defer()`।

**বিস্তারিত:**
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
- N+1 ধরুন: `assertNumQueries`, Django Debug Toolbar, `django-silk`, বা প্রতি request-এ query count log।
- Model instance না দরকার হলে `.values()`/`.values_list()` দ্রুততর।
- বড় queryset-এ সব row cache এড়াতে `iterator()`।
- Loop-এ `update_or_create` ধীর; `bulk_create`/`bulk_update` (`batch_size` সহ) দিয়ে batch।

![অ্যানিমেশন: প্রশ্ন ২. ORM দিয়ে N+1 query কীভাবে ঠিক করবেন?](../images/anim-bn-sec-09-4.svg)

---

## প্রশ্ন ৩. Django-তে transaction আর concurrency কীভাবে কাজ করে?

**ছোট উত্তর:** Block-কে transaction-এ মুড়তে `transaction.atomic()`। Row লক করতে `select_for_update`। Atomic increment-এ `F()` expression। Transaction ছোট রাখুন।

**বিস্তারিত:**
- `ATOMIC_REQUESTS=True` প্রতি request transaction-এ মুড়ে। সুবিধাজনক কিন্তু connection আর lock বেশি সময় ধরে; নির্দিষ্ট কাজের চারপাশে স্পষ্ট `atomic()` ভালো।
- **Lost update:** দুটি request `balance=100` পড়ে, দুটোই `100 - 10` লেখে। সমাধান: `User.objects.filter(pk=u.pk).update(balance=F("balance") - 10)` বা `atomic()`-র ভেতরে `select_for_update()`।
- Queue আর lock wait এড়াতে `select_for_update(nowait=True, skip_locked=True)`।
- `transaction.on_commit(fn)` side effect (email, Celery task, webhook) শুধু commit-এর পরে চালায়। নাহলে task commit-এর আগে বা rollback হলেও চলতে পারে।
- `IntegrityError` atomic block-এর বাইরে ধরুন (ভেতরে transaction ভেঙে যায়)।
- Deadlock: একই ক্রমে row লক করুন; ছোট সীমিত loop-এ deadlock-এ retry।
- Duplicate ঠেকাতে idempotency: unique constraint + `get_or_create`/`update_or_create`, বা idempotency-key table।

**Scenario — "ইউজার double-click করলে duplicate order":**
1. Request-এ DB unique constraint বা idempotency key।
2. `atomic()`-র ভেতরে create করুন, `IntegrityError` ধরুন, বিদ্যমান order ফেরত দিন।
3. Client-এ বাটনও disable করুন, কিন্তু client-এ কখনো নির্ভর করবেন না।
4. Payment call-এ provider-এর idempotency key।

![অ্যানিমেশন: প্রশ্ন ৩. Django-তে transaction আর concurrency কীভাবে কাজ করে?](../images/anim-bn-sec-09-5.svg)

---

## প্রশ্ন ৪. Zero-downtime migration কীভাবে করবেন?

**ছোট উত্তর:** Migration backward compatible রাখুন। ধাপে deploy: nullable column যোগ → দুটোই লেখা code deploy → backfill → read বদল → পরে পুরোনো column বাদ। বড় table-এ দীর্ঘ lock এড়ান।

**বিস্তারিত:**
- **Expand–contract:**
  1. নতুন nullable field/index যোগ করুন (পুরোনো Postgres-এ default rewrite নেই; Postgres 11+ constant default-এ দ্রুত)।
  2. পুরোনো + নতুন লেখা আর পুরোনো পড়া code deploy।
  3. Batch-এ backfill (management command/job), এক বিশাল UPDATE নয়।
  4. নতুন পড়া code deploy।
  5. পরে release-এ পুরোনো field বাদ।
- বড় table: `CREATE INDEX CONCURRENTLY` (`AddIndexConcurrentMixin` বা `atomic = False` সহ raw migration), constraint `NOT VALID` তারপর `VALIDATE CONSTRAINT`।
- Column rename পুরোনো আর নতুন code-এ একসাথে ভাঙে। Expand–contract ব্যবহার করুন।
- Migration এক job/pod থেকে app rollout-এর আগে চালান, প্রতি replica startup-এ নয় (race আর lock)।
- Production-আকারের কপিতে migration restore সবসময় টেস্ট করুন।
- CI-তে `makemigrations --check`, যাতে অনুপস্থিত migration build fail করে।

![অ্যানিমেশন: প্রশ্ন ৪. Zero-downtime migration কীভাবে করবেন?](../images/anim-bn-sec-09-6.svg)

---

## প্রশ্ন ৫. Django REST Framework দিয়ে API কীভাবে বানাবেন আর সুরক্ষিত করবেন?

**ছোট উত্তর:** Validation আর output-এ serializer, CRUD-তে ViewSet/router, প্রতি view-এ স্পষ্ট permission, সামঞ্জস্যপূর্ণ error আকার। Auth: same-site admin-এ session, API-তে JWT বা token। দামি endpoint throttle করুন।

**বিস্তারিত:**
- **Serializer:** input validate, output-এ `to_representation`, সম্পর্কিত ডাটায় nested serializer। ভুল করে model field প্রকাশ এড়ান (`exclude = "__all__"` anti-pattern)।
- **Permission:** `IsAuthenticated`, object-level `has_object_permission` (ownership check)। ডিফল্টে deny; প্রতি action-এ allow।
- **Auth:** DRF token/JWT (`simplejwt`) বা session। JWT-এ refresh আর revocation strategy (blacklist বা ছোট TTL)।
- **Pagination:** admin-এ limit-offset, বড়/high-churn table-এ cursor।
- **Filtering/sorting:** শুধু allowlist field (`django-filter`), কাঁচা query param SQL-এ নয়।
- **Security:** session auth-এ CSRF, HTTPS, `ALLOWED_HOSTS`, `SECURE_*` setting, CORS allowlist, password validator, rate limiting, prod-এ debug নয়, admin audit।
- **Performance:** queryset-এ `select_related`/`prefetch_related`, `SerializerMethodField` অল্প, list endpoint cache।
- **API versioning:** URL বা header; deprecation window পর্যন্ত পুরোনো version রাখুন।

![অ্যানিমেশন: প্রশ্ন ৫. Django REST Framework দিয়ে API কীভাবে বানাবেন আর সুরক্ষিত করবেন?](../images/anim-bn-sec-09-7.svg)

---

## প্রশ্ন ৬. Django signal নিয়ে সিনিয়রের কী জানা উচিত?

**ছোট উত্তর:** Signal sender-কে receiver থেকে decouple করে, কিন্তু control flow লুকায়। অল্প ব্যবহার করুন। `post_save` বর্তমান transaction-এ চলে আর commit-এর আগে চলতে পারে। স্পষ্ট service call বা `transaction.on_commit` পছন্দ করুন।

**বিস্তারিত:**
- সাধারণ signal: `pre_save`/`post_save`, `pre_delete`/`post_delete`, `m2m_changed`।
- সমস্যা: টেস্ট কঠিন, admin/script/fixture সহ প্রতিটি save-এ চলে, receiver একই model save করলে loop, আর `bulk_create`/`queryset.update()` signal **চালায় না**।
- ব্যবহার করতেই হলে: receiver ছোট, idempotent, শর্ত দিয়ে guard (`created=`)। ভারী কাজ `on_commit` দিয়ে Celery-তে।
- Signal-এর বদলে স্পষ্ট service function যা write আর side effect দুটোই করে। পড়া আর টেস্ট সহজ।
- Audit-এ `django-simple-history` বা database trigger signal-এর চেয়ে পরিষ্কার।

![অ্যানিমেশন: প্রশ্ন ৬. Django signal নিয়ে সিনিয়রের কী জানা উচিত?](../images/anim-bn-sec-09-8.svg)

---

## প্রশ্ন ৭. Django-তে caching কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** দামি স্তর cache করুন: template fragment, queryset, বা পূর্ণ response। Redis/Memcached। সবসময় versioned key বা TTL দিয়ে invalidate করুন। Per-user ডাটা আর cache stampede থেকে সাবধান।

**বিস্তারিত:**
- Cache স্তর: per-site (middleware), per-view (`cache_page`), low-level (`cache.get/set`), template fragment।
- Key: version বা `updated_at` epoch রাখুন, যাতে write নিজেই invalidate করে: `f"product:{id}:v{version}"`।
- Write-এ `on_commit` বা model/cache helper-এ version bump দিয়ে invalidate।
- Personalized বা permission-sensitive response **cache করবেন না**; auth cookie-তে vary করুন বা বাদ দিন।
- **Stampede:** expiry-র পরে অনেক request একসাথে miss করে। `cache.add` lock বা stale-while-revalidate।
- ফল cache করার আগে `select_related`/prefetch করুন, যাতে আধা-লোড object cache না হয়।
- একাধিক pod-এ in-process memory cache per pod আর অসামঞ্জস্যপূর্ণ। শেয়ার করা Redis।
- Cache performance tool, correctness tool নয়। DB সত্যের উৎস।

![অ্যানিমেশন: প্রশ্ন ৭. Django-তে caching কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-09-9.svg)

---

## প্রশ্ন ৮. Production-এ Django কীভাবে চালাবেন?

**ছোট উত্তর:** Nginx-এর পেছনে Gunicorn (sync/gevent worker) বা Uvicorn worker। Static file WhiteNoise/object storage/CDN দিয়ে, Django দিয়ে নয়। Postgres managed বা tuned। Cache/session-এ Redis। Background job-এ Celery। Setting env var থেকে।

**বিস্তারিত:**
- Worker: sync worker-এ `workers ≈ 2 * CPU + 1`; gevent-এ কম worker আর অনেক greenlet। Leak কমাতে worker memory limit (`--max-requests`)।
- Persistent DB connection-এ `CONN_MAX_AGE` + `CONN_HEALTH_CHECKS`; বা PgBouncer। বেশি worker × connection Postgres শেষ করে দিতে পারে।
- Build-এ `collectstatic`, Nginx/S3/CDN থেকে serve।
- `DEBUG=False`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, সঠিক `SECURE_PROXY_SSL_HEADER`।
- Health check endpoint: DB check `manage.py check --database default` বা হালকা view; DB না পৌঁছালে readiness fail।
- Graceful shutdown: Gunicorn SIGTERM সামলায়; termination grace period worker timeout-এর চেয়ে বড় রাখুন।
- Background কাজ: Celery + Redis/RabbitMQ, idempotent task, `acks_late`, backoff সহ retry, `on_commit` dispatch, result expiry। লম্বা কাজে web process নয়।
- Async: Django async view (4.1+) আর ASGI সমর্থন করে। ORM call তখনো sync, `sync_to_async`/`async_to_sync` সাবধানে নাব্যবহার। যেখানে লাভ আছে শুধু সেখানে async।

![অ্যানিমেশন: প্রশ্ন ৮. Production-এ Django কীভাবে চালাবেন?](../images/anim-bn-sec-09-10.svg)

---

## প্রশ্ন ৯. Django প্রজেক্ট কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Django test runner বা pytest-django। Service/form/serializer-এ unit test, আসল test database দিয়ে view/API-তে integration test, আর permission ও edge case-এর test।

**বিস্তারিত:**
- `TestCase` (প্রতি test-এ transaction rollback) বা transaction/on_commit টেস্টে `TransactionTestCase`। `pytest-django` fixture আর marker দেয়।
- Factory/fixture: বৈধ ডাটার জন্য `factory_boy` বা model factory। ন্যূনতম আর স্পষ্ট রাখুন।
- API test: DRF `APIClient`, anonymous, owner, অন্য user, admin-এর status, payload আকার, permission যাচাই।
- `assertNumQueries` দিয়ে query count লক করুন আর regression ঠেকান।
- External HTTP `responses`/`respx`, সময় `freezegun`, কিছু test-এ task eager mode দিয়ে mock।
- Coverage গাইড, লক্ষ্য নয়। গুরুত্বপূর্ণ: auth, টাকা, ডাটা integrity, state transition।
- CI-তে production-এর মতো DB engine-এ টেস্ট (Postgres, SQLite নয়)।

![অ্যানিমেশন: প্রশ্ন ৯. Django প্রজেক্ট কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-09-11.svg)

---

## প্রশ্ন ১০. Scenario: একটি Django endpoint শুধু কিছু ইউজারের জন্য ধীর। কারণ কীভাবে খুঁজবেন?

**উত্তরের গঠন:**
1. ধীর ইউজারের ডাটা দিয়ে reproduce করুন। Query count আর timing তুলনা (Debug Toolbar/silk/Sentry performance)।
2. N+1 দেখুন: ডাটা বাড়লে query count বাড়ে। `select_related`/`prefetch_related` দিয়ে ঠিক করুন।
3. Filter/order করা field-এ index নেই কি না দেখুন। `EXPLAIN ANALYZE` দিয়ে যাচাই।
4. ভারী Python দেখুন: বড় template render, বড় nested object serialize, প্রতি row-এ `SerializerMethodField`-এ হিসাব।
5. Cache hit rate আর per-user cache key দেখুন।
6. DB contention দেখুন: lock, লম্বা transaction, connection pool saturation।
7. ঠিক করে আগে/পরে timing + query count test দিয়ে যাচাই। গুরুত্বপূর্ণ হলে performance budget test।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: একটি Django endpoint শুধু কিছু ইউজারের জন্য ধীর। কারণ কীভাব](../images/anim-bn-sec-09-12.svg)

---

## প্রশ্ন ১১. Django-তে background job আর scheduled task কীভাবে চালাবেন?

**ছোট উত্তর:** Redis বা RabbitMQ broker সহ Celery, RQ, বা Dramatiq-এর মতো task queue। Database commit-এর পরে task enqueue করুন, task idempotent করুন, backoff সহ retry দিন।

**বিস্তারিত:**
- `transaction.on_commit(lambda: my_task.delay(id))` ডাকুন। নাহলে row দৃশ্যমান হওয়ার আগে worker চলতে পারে।
- পূর্ণ object নয়, ID পাঠান। Worker DB থেকে নতুন ডাটা লোড করে।
- Task idempotent করুন: unique key বা status check, যাতে retry দুবার charge বা send না করে।
- `acks_late`, retry limit, dead-letter queue দিন। Queue দৈর্ঘ্য আর task সময় মনিটর করুন।
- Periodic job-এ Celery Beat বা আলাদা scheduler। একটিই scheduler instance চালান।
- Task ছোট আর সংক্ষিপ্ত রাখুন। লম্বা job ধাপ বা chain-এ ভাগ করুন।
- Task সরাসরি সাধারণ Python function হিসেবে টেস্ট করুন; broker শুধু প্রান্তে mock করুন।

![অ্যানিমেশন: প্রশ্ন ১১. Django-তে background job আর scheduled task কীভাবে চালাবেন?](../images/anim-bn-sec-09-13.svg)

---

## প্রশ্ন ১২. Django model আর migration কী?

**ছোট উত্তর:** Model হলো Python class যা database table-এ map করে। Migration হলো versioned ফাইল যা একটি schema পরিবর্তন বর্ণনা করে। `makemigrations` পরিবর্তন লেখে; `migrate` প্রয়োগ করে।

**উদাহরণ:**
```python
class Post(models.Model):
    title = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
```
```bash
python manage.py makemigrations
python manage.py migrate
```

**বিস্তারিত:**
- একটি model ডিফল্টে একটি table-এ map করে। প্রতি field একটি column।
- `makemigrations` আপনার model-কে migration history-র সাথে তুলনা করে। `migrate` SQL চালায়।
- Applied migration কখনো edit করবেন না; code-এর সাথে migration ফাইল commit করুন।
- `showmigrations` আর `sqlmigrate` দিয়ে কী চলবে দেখুন।
- Data migration ডাটা backfill করে। Schema পরিবর্তন থেকে আলাদা migration-এ রাখুন।
- `admin.site.register(Post)` দ্রুত CRUD স্ক্রিন দেয়।

![অ্যানিমেশন: প্রশ্ন ১২. Django model আর migration কী?](../images/anim-bn-sec-09-14.svg)

---

## প্রশ্ন ১৩. Django project আর app-এর পার্থক্য? Setting কীভাবে সাজাবেন?

**ছোট উত্তর:** Project গ্লোবাল setting আর root URL ধরে। App হলো একটি পুনর্ব্যবহারযোগ্য feature, নিজের model, view, test সহ। Environment অনুযায়ী setting ভাগ করুন আর secret env var থেকে পড়ুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `INSTALLED_APPS` সক্রিয় app তালিকা দেয়। প্রতি domain-এ এক app পরিবর্তন ছোট রাখে।
- `base.py` শেয়ার করা setting ধরে। `dev.py` আর `prod.py` শুধু আলাদা অংশ override করে।
- Secret আর host env var থেকে পড়ুন, git থেকে কখনো নয়।
- Production-এ `DEBUG=False`, আসল `ALLOWED_HOSTS`, secure cookie flag।
- App একটির internal অন্য App import করবে না। Service function ডাকুন বা সাবধানে signal।

![অ্যানিমেশন: প্রশ্ন ১৩. Django project আর app-এর পার্থক্য? Setting কীভাবে সাজাবেন?](../images/anim-bn-sec-09-15.svg)

---

## প্রশ্ন ১৪. Django-তে function-based view আর class-based view-এর পার্থক্য?

**ছোট উত্তর:** Function-based view (FBV) সরল function যা request নেয় আর response ফেরত দেয়। Class-based view (CBV) HTTP method-গুলোকে class method-এ ভাগ করে আর পুনর্ব্যবহারযোগ্য mixin যোগ করে, বেশি indirection সহ।

**উদাহরণ:**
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

**বিস্তারিত:**
- FBV সরাসরি আর ছোট বা অস্বাভাবিক view-এ trace করা সহজ।
- CBV সাধারণ CRUD-র code কমায়: `ListView`, `DetailView`, `CreateView`।
- CBV flow `dispatch()` → HTTP verb অনুযায়ী method। এই বাড়তি ধাপ নতুন পাঠককে বিভ্রান্ত করতে পারে।
- Auth বাধ্যতামূলক করতে `LoginRequiredMixin` বা `@login_required`।
- Mixin শক্তিশালী কিন্তু বেশি স্তর আচরণ লুকায়। CBV class ছোট রাখুন।
- প্রজেক্টে এক রীতি বাছুন, বা কখন কোনটি ব্যবহার করবেন তার স্পষ্ট নিয়ম দিন।

![অ্যানিমেশন: প্রশ্ন ১৪. Django-তে function-based view আর class-based view-এর পার্থক্য?](../images/anim-bn-sec-09-16.svg)

---

## প্রশ্ন ১৫. Django CSRF থেকে কীভাবে রক্ষা করে?

**ছোট উত্তর:** CSRF হলো অন্য সাইটকে ইউজারের cookie দিয়ে state বদলানো request পাঠাতে বাধ্য করা। Django POST, PUT, PATCH, DELETE-এ গোপন token যাচাই করে। অন্য সাইট token পড়তে পারে না, তাই request ব্যর্থ হয়।

**উদাহরণ:**
```html
<form method="post">
  {% csrf_token %}
  <input name="title">
  <button type="submit">Save</button>
</form>
```
JavaScript request-এ `csrftoken` cookie পড়ে `X-CSRFToken` header পাঠান।

**বিস্তারিত:**
- `CsrfViewMiddleware` চালু রাখুন। Django `csrftoken` cookie সেট করে, ডিফল্ট `SameSite=Lax`।
- GET request কখনো state বদলাবে না। CSRF শুধু unsafe method রক্ষা করে।
- Cookie-auth view-এ `@csrf_exempt` দেবেন না। Token-auth API-তে CSRF লাগে না।
- Token অনুপস্থিত বা ভুল হলে 403।
- SPA-তে cookie মান `X-CSRFToken` header-এ পাঠান আর credential চালু রাখুন।
- Login-এ CSRF token rotate করুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Django CSRF থেকে কীভাবে রক্ষা করে?](../images/anim-bn-sec-09-17.svg)

---

## প্রশ্ন ১৬. Django-তে static আর media ফাইল কীভাবে serve করবেন?

**ছোট উত্তর:** Static ফাইল ডেভেলপারের CSS, JS, image। Media ফাইল ইউজারের upload। Development-এ Django serve করতে পারে। Production-এ Nginx, WhiteNoise, বা S3-র মতো object storage।

**উদাহরণ:**
```bash
python manage.py collectstatic --noinput
```
```nginx
location /static/ { alias /srv/app/staticfiles/; }
location /media/  { alias /srv/app/media/; }
```

**বিস্তারিত:**
- `STATIC_ROOT` হলো `collectstatic`-এর output ফোল্ডার। `STATIC_URL` public URL prefix।
- Django-র built-in serving শুধু `DEBUG=True`-তে চলে। ধীর আর production-এ নিরাপদ নয়।
- WhiteNoise ছোট অ্যাপের জন্য সরল, সরাসরি Gunicorn/Uvicorn থেকে serve।
- ইউজার upload signed URL সহ object storage-এ দিন। App process থেকে serve করবেন না।
- Upload আকার, type, permission যাচাই করুন। Code ফোল্ডারের বাইরে রাখুন।
- Versioned static ফাইলে দীর্ঘ cache header।

![অ্যানিমেশন: প্রশ্ন ১৬. Django-তে static আর media ফাইল কীভাবে serve করবেন?](../images/anim-bn-sec-09-18.svg)

---

## প্রশ্ন ১৭. Django-র auth system কীভাবে কাজ করে, custom user model কীভাবে?

**ছোট উত্তর:** Django-র auth app user, group, permission, session, secure password hashing দেয়। নতুন প্রজেক্টে প্রথম migration-এর আগেই `AUTH_USER_MODEL` custom user model-এ সেট করুন। `request.user` আর server-side permission check ব্যবহার করুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- প্রজেক্ট শুরুতেই custom user model সেট করুন। Production-এ পরে বদলানো কঠিন।
- Role check-এ `has_perm()` আর group permission। প্রতি object-এ ownership-ও দেখুন।
- Staff আর superuser flag সাধারণ permission থেকে আলাদা।
- Password hashing built-in। নিজে কখনো password store করবেন না।
- Secure session cookie setting: `Secure`, `HttpOnly`, `SameSite`।
- DRF-এ প্রতি endpoint-এ token, JWT, বা session auth। View public না হলে ডিফল্টে locked।

![অ্যানিমেশন: প্রশ্ন ১৭. Django-র auth system কীভাবে কাজ করে, custom user model কীভাবে?](../images/anim-bn-sec-09-19.svg)

---

## প্রশ্ন ১৮. Django Form আর ModelForm কী, input কীভাবে validate করবেন?

**ছোট উত্তর:** Form ইউজার input validate আর পরিষ্কার করে এবং HTML field রেন্ডার করতে পারে। ModelForm model থেকে field বানায় আর ফল save করে। HTML page-এ form, JSON API-তে DRF serializer।

**উদাহরণ:**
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

**বিস্তারিত:**
- `form.cleaned_data` পড়ার আগে সবসময় `form.is_valid()` ডাকুন।
- Field স্পষ্ট তালিকা করুন। User-facing form-এ `fields = "__all__"` নয়।
- `clean_<field>` একটি field যাচাই করে। `clean()` সব field একসাথে।
- HTML-এ রেন্ডার করলে form-এ CSRF token দরকার।
- এক submit-এ অনেক object-এ formset।
- Business rule service বা model method-এ রাখুন; view পাতলা থাকুক।

![অ্যানিমেশন: প্রশ্ন ১৮. Django Form আর ModelForm কী, input কীভাবে validate করবেন?](../images/anim-bn-sec-09-20.svg)

---

## প্রশ্ন ১৯. Model field-এ null=True আর blank=True-র পার্থক্য?

**ছোট উত্তর:** `null=True` database-কে সেই column-এ NULL রাখতে দেয়। `blank=True` form-কে খালি মান submit করতে দেয়। এরা আলাদা স্তর নিয়ন্ত্রণ করে আর আলাদা। Text field-এ `null=True` ছাড়া `blank=True` আর খালি string রাখুন।

**উদাহরণ:**
```python
bio = models.TextField(blank=True)                          # empty string allowed
published_at = models.DateTimeField(null=True, blank=True)  # may be missing in DB and forms
```

**বিস্তারিত:**
- `CharField` বা `TextField`-এ `null=True` "কোনো মান নেই"-র দুই রূপ বানায়: NULL আর `""`।
- তারিখ, সংখ্যা, foreign key-তে "অনুপস্থিত" আসল অবস্থা হলে `null=True`।
- `blank=True` ছাড়া form field বাধ্যতামূলক, যদিও database NULL নেয়।
- Query: `filter(published_at__isnull=True)`।
- মান সবসময় অর্থবহ হলে NULL-এর বদলে default।
- পরে `null` বদলালে migration লাগে যা table লক করতে পারে।

![অ্যানিমেশন: প্রশ্ন ১৯. Model field-এ null=True আর blank=True-র পার্থক্য?](../images/anim-bn-sec-09-21.svg)

---

## প্রশ্ন ২০. ForeignKey-তে on_delete কী করে?

**ছোট উত্তর:** `on_delete` বলে parent row মুছলে child row-এ কী হবে। `CASCADE` child মুছে দেয়। `PROTECT` মুছতে বাধা দেয়। `SET_NULL` link NULL করে, এর জন্য `null=True` লাগে। উদ্দেশ্য করে বাছুন, কারণ cascade গুরুত্বপূর্ণ ডাটা মুছতে পারে।

**উদাহরণ:**
```python
class Comment(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey("User", on_delete=models.SET_NULL, null=True)
```

**বিস্তারিত:**
- `CASCADE` parent-এর মালিকানাধীন child-এ মানায়, যেমন post-এর comment।
- `PROTECT` ইতিহাস হারানো চলবে না এমন record-এ, যেমন invoice।
- `SET_NULL` child row রাখে আর link মুছে দেয়।
- `DO_NOTHING` ORM handling বাদ দেয়। Database constraint থাকলে তবেই।
- বড় cascade হাজার row মুছে lock ধরে রাখতে পারে। আকার ভাবুন।
- Soft delete-এ parent আদৌ মুছবেন না।
- Delete আচরণ টেস্টে দেখুন; production-এ শিখবেন না।

![অ্যানিমেশন: প্রশ্ন ২০. ForeignKey-তে on_delete কী করে?](../images/anim-bn-sec-09-22.svg)

---

## প্রশ্ন ২১. Django queryset বা API কীভাবে paginate আর filter করবেন?

**ছোট উত্তর:** Page-এর জন্য order করা queryset slice করুন। সবসময় `order_by` দিন। HTML page-এ `Paginator`, API-তে DRF pagination class। Python loop নয়, database-এ filter আর sort।

**উদাহরণ:**
```python
qs = Post.objects.filter(published=True).order_by("-created_at")
paginator = Paginator(qs, 10)
page = paginator.get_page(request.GET.get("page"))
```

**বিস্তারিত:**
- `order_by` না থাকলে page row repeat বা skip করতে পারে।
- বড় table-এ গভীর `OFFSET` ধীর। বড় feed-এ cursor pagination।
- Client থেকে page size সীমিত করুন। `limit=100000` বাতিল করুন।
- Filter আর sort করা column-এ index দিন।
- Slice করার আগে `select_related` আর `prefetch_related`।
- Metadata ফেরত দিন: মোট count, next/previous link, বা next cursor।
- বিশাল table-এ count ধীর হতে পারে। অনুমান বা cursor-ভিত্তিক total দিন।

![অ্যানিমেশন: প্রশ্ন ২১. Django queryset বা API কীভাবে paginate আর filter করবেন?](../images/anim-bn-sec-09-23.svg)

---

## প্রশ্ন ২২. Django management command কী?

**ছোট উত্তর:** Management command হলো `app/management/commands/<name>.py`-এ রাখা কাস্টম `python manage.py <name>` script। ডাটা ঠিক করা, import, scheduled job-এ ব্যবহার করুন। Logic service function-এ রাখুন আর টেস্ট করুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `add_arguments()` দিয়ে option যোগ করুন। ডাটা ঠিক করতে `--dry-run` flag।
- Command দুবার চলা নিরাপদ করুন। Idempotent হতে হবে।
- ডাটা পরিবর্তন `transaction.atomic()`-এ মুড়ুন।
- Cron, systemd timer, বা Kubernetes CronJob দিয়ে schedule করুন।
- ব্যর্থতায় non-zero exit code দিন, যাতে scheduler দেখে।
- Test database-এ `call_command("my_command", ...)` দিয়ে টেস্ট করুন।
- মূল logic `handle()`-এ রাখবেন না। পুনর্ব্যবহারযোগ্য service-এ রাখুন।

![অ্যানিমেশন: প্রশ্ন ২২. Django management command কী?](../images/anim-bn-sec-09-24.svg)

---

## প্রশ্ন ২৩. Django middleware কী, নিজের middleware কীভাবে লিখবেন?

**ছোট উত্তর:** Middleware প্রতিটি request আর response মুড়ে। Request code view-এর আগে, response code পরে চলে। Request ID, logging, timing, header-এ ব্যবহার করুন। দ্রুত রাখুন আর business logic রাখবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- `MIDDLEWARE` request-এ উপর থেকে নিচে, response-এ নিচ থেকে উপরে চলে।
- `__init__` startup-এ একবার। `__call__` প্রতি request-এ।
- ক্রম গুরুত্বপূর্ণ: auth বা session middleware `request.user` পড়া middleware-এর আগে।
- প্রতি request-এ middleware-এ database query এড়ান।
- Class একবার লিখে ছোট request factory দিয়ে টেস্ট করুন।
- শুধু কিছু view-এ দরকারি logic-এ view decorator।
- Middleware response বদলাতে বা আগেই নতুন response দিতে পারে।

![অ্যানিমেশন: প্রশ্ন ২৩. Django middleware কী, নিজের middleware কীভাবে লিখবেন?](../images/anim-bn-sec-09-25.svg)

---

## প্রশ্ন ২৪. Django-তে custom template tag আর filter কীভাবে?

**ছোট উত্তর:** Filter template-এ মান বদলায়। Tag ছোট template logic যোগ করে। `app/templatetags/mytags.py`-এ রাখুন, `Library()` দিয়ে register করুন, তারপর `{% load mytags %}`। Template সরল রাখুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `@register.simple_tag` মান ফেরত দেয়। `@register.inclusion_tag` ছোট template রেন্ডার করে।
- Template filter থেকে database ডাকবেন না। View থেকে ডাটা পাঠান।
- `mark_safe` escaping বন্ধ করে। নিজের বানানো আর বিশ্বস্ত HTML-এ তবেই।
- নতুন templatetags module যোগ করলে dev server restart করুন।
- `render_to_string` বা `Template(...).render(...)` দিয়ে টেস্ট করুন।
- Template-এ জটিল শর্ত বা হিসাব লাগলে Python-এ মান তৈরি করুন।

![অ্যানিমেশন: প্রশ্ন ২৪. Django-তে custom template tag আর filter কীভাবে?](../images/anim-bn-sec-09-26.svg)

---

## প্রশ্ন ২৫. Django-তে email কীভাবে পাঠাবেন?

**ছোট উত্তর:** `django.core.mail` (`send_mail`, `EmailMessage`) বা HTML mail-এ `EmailMultiAlternatives`। প্রতি environment-এ `EMAIL_BACKEND` সেট করুন। ধীর হতে পারে এমন mail request path-এ পাঠাবেন না; queue ব্যবহার করুন। টেস্টে locmem backend আর `mail.outbox` দেখুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- Development-এ console বা file backend। Production-এ SES, SendGrid, বা অন্য provider।
- `DEFAULT_FROM_EMAIL` আর reply-to ঠিক করুন।
- HTML mail-এ plain-text fallback সহ `EmailMultiAlternatives`।
- Mail provider rate limit করে আর ব্যর্থ হয়। Background job-এ timeout আর retry।
- SPF, DKIM, DMARC কনফিগার করুন, যাতে mail spam না হয়।
- Token বা ব্যক্তিগত ডাটা থাকা email body log করবেন না।
- প্রতি task-এ sending idempotent, যাতে retry ইউজারকে spam না করে।

![অ্যানিমেশন: প্রশ্ন ২৫. Django-তে email কীভাবে পাঠাবেন?](../images/anim-bn-sec-09-27.svg)

---

## প্রশ্ন ২৬. Django admin কীভাবে কাস্টমাইজ করবেন?

**ছোট উত্তর:** Django admin staff ইউজারকে CRUD স্ক্রিন দেয়। `list_display`, `search_fields`, `list_filter`, `readonly_fields`, inline, custom action দিয়ে কাস্টমাইজ করুন। Staff আর operations-এ ব্যবহার করুন, customer-facing অ্যাপ হিসেবে নয়।

**উদাহরণ:**
```python
@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ("title", "published", "created_at")
    search_fields = ("title",)
    list_filter = ("published",)
    readonly_fields = ("created_at",)
    list_select_related = True
```

**বিস্তারিত:**
- Admin হলো `is_staff` থাকা ইউজার। Superuser সব permission পায়।
- `list_select_related` admin list page-এ N+1 এড়ায়।
- এক page-এ সম্পর্কিত child edit করতে inline।
- Custom action নির্বাচিত row bulk update করতে পারে।
- ডিফল্টে secret, hash, বা পূর্ণ ব্যক্তিগত ডাটা দেখাবেন না।
- Admin history পরিবর্তন রেকর্ড করে, audit-এ সাহায্য করে।
- বড় table-এ pagination আর filter index ব্যবহার করতে হবে।

![অ্যানিমেশন: প্রশ্ন ২৬. Django admin কীভাবে কাস্টমাইজ করবেন?](../images/anim-bn-sec-09-28.svg)

---

## প্রশ্ন ২৭. Django-তে ডাটা কীভাবে search আর filter করবেন?

**ছোট উত্তর:** যাচাই করা parameter দিয়ে queryset filter করুন, OR-এ `Q` object, সরল search-এ `icontains`। আসল search-এ PostgreSQL full-text search বা search engine। Python-এ row filter করবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- Filter field allowlist করুন। কাঁচা query param অন্ধভাবে keyword argument-এ পাঠাবেন না।
- সংখ্যা আর তারিখ সাবধানে parse করুন। খারাপ input `400` দেবে, `500` নয়।
- বড় table-এ `icontains` ধীর। Trigram বা full-text index দিন।
- Postgres full-text search `SearchVector` আর `SearchQuery` দিয়ে stemming আর ranking সামলায়।
- Filter আর sort করা column-এ index দিন।
- `django-filter` view আর DRF-এ পরিষ্কার filter form যোগ করে।
- সবসময় ফল আকার সীমিত করুন আর paginate করুন।

![অ্যানিমেশন: প্রশ্ন ২৭. Django-তে ডাটা কীভাবে search আর filter করবেন?](../images/anim-bn-sec-09-29.svg)

---

## প্রশ্ন ২৮. Django-তে URL, reverse(), আর redirect কীভাবে?

**ছোট উত্তর:** প্রতিটি URL pattern-এ নাম দিন। `reverse()`, `reverse_lazy()`, বা `{% url %}` দিয়ে link বানান। View-এ `redirect()`। Hardcoded URL এড়ান, কারণ path বদলালে ভাঙে।

**উদাহরণ:**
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

**বিস্তারিত:**
- Class attribute আর model redirect rule-এ `reverse_lazy`, যেখানে URL এখনো লোড না হতে পারে।
- Model-এ `get_absolute_url()` দিন। একটি object link করার standard উপায়।
- Form `POST`-এর পরে redirect করুন, যাতে refresh দুবার submit না করে।
- Request-এর `next` parameter যাচাই করুন। অন্য সাইটে redirect দেবেন না।
- `301` স্থায়ী redirect, ব্রাউজার দীর্ঘ cache করে। অস্থায়ী সরানোয় `302`।
- কয়েক app route দিলে namespace (`app_name`)।
- টেস্টে hardcoded path নয়, `reverse()` ডাকুন।

![অ্যানিমেশন: প্রশ্ন ২৮. Django-তে URL, reverse(), আর redirect কীভাবে?](../images/anim-bn-sec-09-30.svg)

---

## প্রশ্ন ২৯. filter() আর get()-এর পার্থক্য?

**ছোট উত্তর:** `filter()` QuerySet ফেরত দেয়। শূন্য, এক, বা অনেক row থাকতে পারে। `get()` একটি object দেয়, না থাকলে `DoesNotExist` আর একাধিক হলে `MultipleObjectsReturned` throw করে। ঠিক একটি row নিশ্চিত হলে `get()`, তালিকায় `filter()`।

**উদাহরণ:**
```python
from django.shortcuts import get_object_or_404

post = Post.objects.get(pk=5)                 # one object or raises
recent = Post.objects.filter(published=True)  # QuerySet, may be empty
post = Post.objects.filter(pk=5).first()      # object or None
post = get_object_or_404(Post, pk=5)          # 404 in views
```

**বিস্তারিত:**
- Non-unique field-এ `get()` খারাপ ডাটা বা race-এ `MultipleObjectsReturned` throw করতে পারে।
- `filter()` lazy। Iterate, slice, `len()` বা `exists()` না করা পর্যন্ত query চলে না।
- `filter(...).first()` একটি row বা `None`। `[0]`-এর চেয়ে নিরাপদ, যা `IndexError` throw করে।
- API view-এ `DoesNotExist` ধরে `404`, বা `get_object_or_404`।
- Index করা unique column-এ `get()` দ্রুত।
- Loop-এ কখনো `get()` নয়। `filter()` দিয়ে set আনুন আর Python-এ map করুন।

![অ্যানিমেশন: প্রশ্ন ২৯. filter() আর get()-এর পার্থক্য?](../images/anim-bn-sec-09-31.svg)

---

## প্রশ্ন ৩০. Django REST API-তে PUT আর PATCH-এর পার্থক্য?

**ছোট উত্তর:** `PUT` পুরো resource বদলায়। সব field পাঠাতে হয়, অনুপস্থিত field default পায় বা মুছে যায়। `PATCH` শুধু পাঠানো field বদলায়। DRF-এ `PATCH` একই serializer-এ `partial=True` ব্যবহার করে।

**উদাহরণ:**
```python
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer

# PUT   /users/5/  {"name": "Ravi", "email": "r@x.com", "city": "Dhaka"}
# PATCH /users/5/  {"city": "Sylhet"}
```

**বিস্তারিত:**
- DRF `PUT`-কে `partial=False`-এ সামলায়, তাই সব দরকারি field থাকতে হবে।
- `PATCH` শুধু পাঠানো field validate আর save করে।
- দুটি method-এ একই validation নিয়ম।
- Default থাকা field বাদ দিলে `PUT` সেটি reset করে। API doc-এ client-কে জানান।
- একটি field বদলানো edit screen-এ `PATCH`। পুরো object ধরা client-এর পূর্ণ sync-এ `PUT`।
- দুটোই unsafe method। Cookie auth-এ CSRF লাগে, আর retry নিরাপদ হতে endpoint idempotent করুন।
- Resource না থাকলে `404`, ভুল field-এ field error সহ `400`।

![অ্যানিমেশন: প্রশ্ন ৩০. Django REST API-তে PUT আর PATCH-এর পার্থক্য?](../images/anim-bn-sec-09-32.svg)

---

## প্রশ্ন ৩১. ForeignKey, OneToOneField, আর ManyToManyField-এর পার্থক্য?

**ছোট উত্তর:** `ForeignKey` many-to-one: অনেক row একটি row-তে দেখায় (অনেক post এক author)। `OneToOneField` one-to-one: একটি row ঠিক একটি row-এর সাথে (এক user এক profile)। `ManyToManyField` many-to-many: অনেক row অনেক row-তে (post আর tag)।

**উদাহরণ:**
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

**বিস্তারিত:**
- `ForeignKey` child table-এ `author_id` column হিসেবে থাকে। `OneToOneField` হলো unique constraint সহ `ForeignKey`।
- Reverse access: `author.posts.all()` আর `author.profile`। Reverse নাম সেট করতে `related_name`।
- `unique=True` সহ `ForeignKey` one-to-one-এর মতো। উদ্দেশ্য দেখাতে `OneToOneField`।
- `ManyToManyField` লুকানো join table বানায়। Link-এ `created_at`-এর মতো বাড়তি field লাগলে `through=`।
- N+1 এড়াতে many-to-many prefetch করুন।
- `ForeignKey` আর `OneToOneField`-এ `on_delete` বাধ্যতামূলক। Many-to-many-তে delete শুধু link row মুছে দেয়।
- Link optional হলে field-এ `null=True`। আলাদা boolean flag নয়।

![অ্যানিমেশন: প্রশ্ন ৩১. ForeignKey, OneToOneField, আর ManyToManyField-এর পার্থক্য?](../images/anim-bn-sec-09-33.svg)

---

## প্রশ্ন ৩২. SimpleTestCase, TestCase, আর TransactionTestCase-এর পার্থক্য?

**ছোট উত্তর:** `SimpleTestCase` database ব্যবহার করে না এমন টেস্টে। `TestCase` প্রতি test-কে transaction-এ মুড়ে rollback করে, তাই দ্রুত আর আলাদা। `TransactionTestCase` test-এর মাঝে database flush করে আর আসল commit দেয়। ধীর। Transaction আর concurrency টেস্টে ব্যবহার করুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `TestCase`-এ outer transaction commit না হওয়ায় `transaction.on_commit()` callback টেস্টের ভেতরে চলে না। টেস্ট করতে `captureOnCommitCallbacks` বা `TransactionTestCase`।
- `TransactionTestCase` ধীর, কারণ প্রতি test-এর পরে table পরিষ্কার করে আর sequence reset করে।
- `TestCase` টেস্টে সঠিক auto-increment id-তে নির্ভর করবেন না।
- `SimpleTestCase` database query ব্লক করে। Query error দেয়, তাই unit test দ্রুত থাকে।
- বেশিরভাগ টেস্ট `TestCase`-এ। `TransactionTestCase` শুধু commit আচরণ, `select_for_update`, বা thread-এ।
- প্রতি টেস্ট স্বাধীন রাখুন। ডাটা টেস্টে বা `setUpTestData`-তে বানান।

![অ্যানিমেশন: প্রশ্ন ৩২. SimpleTestCase, TestCase, আর TransactionTestCase-এর পার্থক্য?](../images/anim-bn-sec-09-34.svg)

---

## প্রশ্ন ৩৩. bulk_create() আর loop-এ create()-এর পার্থক্য?

**ছোট উত্তর:** `create()` বা `save()`-এর loop প্রতি object-এ একটি query চালায়। `bulk_create()` একটি statement বা কয়েক batch-এ অনেক row insert করে। এটি `save()` আর signal বাদ দেয়, তাই field আর default নিজে সেট করতে হবে।

**উদাহরণ:**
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

**বিস্তারিত:**
- `bulk_create`, `bulk_update`, বা `queryset.update()`-এ `post_save`-এর মতো signal চলে না।
- `save()` ডাকে না। `auto_now_add=True` field হাতে সেট করতে হবে, বা default।
- `ignore_conflicts=True` unique constraint ভাঙা row বাদ দেয়। Database সমর্থন দেখুন।
- বড় তালিকা parameter limit ছোঁয়। `batch_size` প্রায় ৫০০–১০০০।
- `bulk_update(objs, ["field"])` অনেক row update করে। Object-এ primary key আগে থেকেই থাকতে হবে।
- নতুন Django PostgreSQL আর SQLite-এ primary key ভরে দেয়। পুরোনো version আর কিছু backend দেয় না।
- `transaction.atomic()`-এ মুড়ুন, যাতে ব্যর্থতায় আধা row না থাকে।
- এক-দুই row-এ `create()` পরিষ্কার। আগে থেকে optimize করবেন না।

![অ্যানিমেশন: প্রশ্ন ৩৩. bulk_create() আর loop-এ create()-এর পার্থক্য?](../images/anim-bn-sec-09-35.svg)

---

## প্রশ্ন ৩৪. values(), values_list(), আর model instance-এর পার্থক্য?

**ছোট উত্তর:** `values()` বাছা column-এর dictionary-র তালিকা দেয়। `values_list()` tuple, বা `flat=True` দিয়ে একক মান দেয়। Model instance পূর্ণ Python object, method সহ। Read-only তালিকা আর export-এ `values()` আর `values_list()`।

**উদাহরণ:**
```python
Post.objects.values("id", "title")
# [{"id": 1, "title": "Hello"}, ...]

Post.objects.values_list("id", "title")
# [(1, "Hello"), ...]

Post.objects.values_list("title", flat=True)
# ["Hello", ...]
```

**বিস্তারিত:**
- `values()` query model তৈরি বাদ দেয়, তাই memory আর CPU কম। Model method আর `get_absolute_url()`-ও বাদ।
- `values_list("id", "title", named=True)` row-এ `row.id` আর `row.title` দেয়।
- `only()` আর `defer()` কম column লোড করা আসল model instance দেয়। মাঝামাঝি পথ।
- `values("author__name")` একটি JOIN-এ relation অনুসরণ করে, তাই N+1 এড়ায়।
- বড় export-এ `.iterator()` যোগ করুন, যাতে row stream হয়, একসাথে সব না।
- Template attribute চায়, dict key নয়। এক view-এ দুটি রীতি মেশাবেন না।
- API response-এ কাঁচা dict-এর চেয়ে DRF serializer সাধারণত পরিষ্কার।

![অ্যানিমেশন: প্রশ্ন ৩৪. values(), values_list(), আর model instance-এর পার্থক্য?](../images/anim-bn-sec-09-36.svg)

---

## প্রশ্ন ৩৫. annotate() আর aggregate()-এর পার্থক্য?

**ছোট উত্তর:** `annotate()` প্রতি row-এ হিসাব করা মান যোগ করে আর QuerySet দেয়। `aggregate()` পুরো QuerySet-কে একটি dict-এ নামায়, যেমন total বা average। প্রতি row-এর সংখ্যায় `annotate()`, এক সারসংক্ষেপে `aggregate()`।

**উদাহরণ:**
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

**বিস্তারিত:**
- `annotate(Count("posts"))`-এ Django author-এর field দিয়ে group করে। আলাদা relation-এ দুটি annotation row আর count গুণ করতে পারে। `distinct=True` বা আলাদা query।
- `aggregate()` একটি query চালায় আর `{"revenue": Decimal("...")}` দেয়। খালি queryset-এ `Sum` `None` দেয়, সামলান।
- `Count("posts", filter=Q(posts__published=True))` শুধু মেলা row গোনে। শর্তসাপেক্ষ aggregate।
- Annotation-এর পরে `filter(post_count__gte=5)` দিয়ে annotate করা মান filter করা যায়।
- `aggregate` row sort করতে পারে না। হিসাব করা মান দিয়ে order করতে `annotate`।
- `values()` সহ `annotate` সেই মান দিয়ে group করে, যেমন `values("author").annotate(total=Sum("amount"))`।
- নির্দিষ্ট একটি সম্পর্কিত row থেকে মান লাগলে `Subquery`।

![অ্যানিমেশন: প্রশ্ন ৩৫. annotate() আর aggregate()-এর পার্থক্য?](../images/anim-bn-sec-09-37.svg)

---

## প্রশ্ন ৩৬. F expression কী, কখন ব্যবহার করবেন?

**ছোট উত্তর:** `F("field")` Python মান নয়, database-এর একটি column বোঝায়। একটি query-এ তার বর্তমান মান দিয়ে column update বা তুলনা করতে ব্যবহার করুন, যা race condition এড়ায়। অন্য column দিয়ে order বা annotate-ও করা যায়।

**উদাহরণ:**
```python
from django.db.models import F

# atomic decrement in the database: no lost updates
Product.objects.filter(pk=pk).update(stock=F("stock") - 1)

# compare two columns
Product.objects.filter(stock__lt=F("min_stock"))

# order by a computed value
Product.objects.order_by(F("price") - F("discount"))
```

**বিস্তারিত:**
- `F` ছাড়া Python-এ মান পড়ে, বদলে আবার লেখেন। দুটি request একে অন্যকে overwrite করতে পারে। `F` হিসাব SQL statement-এর ভেতরে করে।
- `F` `filter`, `update`, `annotate`, `order_by`, `values`-এ কাজ করে।
- `update()`-এর পরে memory-র Python object পুরোনো। `refresh_from_db()` দিয়ে refresh করুন।
- আগে refresh না করে model attribute-এ `F` expression বসিয়ে `save()` করবেন না। Atomic পরিবর্তনে `update()`।
- Nullable field-এ `Coalesce(F("field"), 0)` ব্যবহার করুন, যাতে null হিসাব না ভাঙে।
- Database `CheckConstraint` (যেমন `stock >= 0`) দিন, যাতে মান ঋণাত্মক না হয়।
- নতুন Django-তে `F` + `save()` কাজ করে, কিন্তু `update()` এক query চালানোর বিষয়ে পরিষ্কার।

![অ্যানিমেশন: প্রশ্ন ৩৬. F expression কী, কখন ব্যবহার করবেন?](../images/anim-bn-sec-09-38.svg)

---

## প্রশ্ন ৩৭. জটিল lookup-এ Q object কীভাবে?

**ছোট উত্তর:** `Q` object একটি filter শর্ত ধরে। `&` (AND), `|` (OR), `~` (NOT) দিয়ে শর্ত মেলান। মেলানো object `filter()`, `exclude()`, বা `annotate(filter=...)`-এ দিন। এতে গতিশীল filter বানানো যায়, যা সরল `filter(a=1, b=2)` পারে না।

**উদাহরণ:**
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

**বিস্তারিত:**
- `filter()`-এর keyword argument সবসময় AND-এ জোড়ে। OR আর NOT-এ `Q`।
- `exclude(Q(a=1) | Q(b=2))` মানে NOT (a=1 OR b=2)। De Morgan ফল যাচাই করে টেস্ট লিখুন।
- খালি `Q()` সব মেলায়। Optional term-এ `condition = Q()` দিয়ে শুরু করে OR করুন।
- Operator precedence গুরুত্বপূর্ণ। `A & (B | C)` আর `A & B | C` এক নয়। বন্ধনী ব্যবহার করুন।
- `Count("posts", filter=Q(...))`-এ `Q` শর্তসাপেক্ষ aggregation করে।
- বড় OR তালিকা লম্বা SQL বানায়। অনেক term-এ search index বা আলাদা lookup।
- `Q`-কে শুধু allowlist করা field name-এর সাথে মেলান। কাঁচা query parameter নাম `filter()`-এ কখনো নয়।

![অ্যানিমেশন: প্রশ্ন ৩৭. জটিল lookup-এ Q object কীভাবে?](../images/anim-bn-sec-09-39.svg)

---

## প্রশ্ন ৩৮. Subquery, OuterRef, আর Exists কীভাবে?

**ছোট উত্তর:** `Subquery` অন্য query-র মান `annotate()`-এ বসায়। `OuterRef` সেই subquery-র ভেতরে বাইরের row-র field বোঝায়। `Exists` সম্পর্কিত row লোড না করে আছে কি না দেখে। "প্রতি parent-এ সর্বশেষ row" আর "অন্তত একটি আছে কি" প্রশ্নে এক query-এ ব্যবহার করুন।

**উদাহরণ:**
```python
from django.db.models import OuterRef, Subquery, Exists

latest = Comment.objects.filter(post=OuterRef("pk")).order_by("-created_at")

posts = Post.objects.annotate(
    latest_comment=Subquery(latest.values("text")[:1]),
    has_comments=Exists(Comment.objects.filter(post=OuterRef("pk"))),
)
```

**বিস্তারিত:**
- `Subquery`-কে এক column আর সর্বোচ্চ একটি row ফেরত দিতে হবে। `order_by` দিয়ে `[:1]` slice করুন।
- `OuterRef` শুধু subquery বা `Exists`-এর ভেতরে। বাইরের queryset row-কে বোঝায়।
- `Exists` `Count(...) > 0`-এর চেয়ে সস্তা, কারণ প্রথম মেলায় থামে।
- Subquery database-এ চলে। Loop-এ `post.comments.last()` ডাকার চেয়ে প্রায়ই অনেক দ্রুত।
- পূর্ণ সম্পর্কিত object-এ `select_related` আর `prefetch_related`। একটি scalar মান বা flag-এ subquery।
- Relation column-এ index না থাকলে বড় table-এ correlated subquery ধীর হতে পারে।
- Query count টেস্ট করুন আর আসল ডাটায় query plan দেখুন।

![অ্যানিমেশন: প্রশ্ন ৩৮. Subquery, OuterRef, আর Exists কীভাবে?](../images/anim-bn-sec-09-40.svg)

---

## প্রশ্ন ৩৯. exists(), count(), len(qs), আর bool(qs)-এর পার্থক্য?

**ছোট উত্তর:** `exists()` সস্তা `SELECT 1 ... LIMIT 1` দিয়ে database-কে হ্যাঁ/না জিজ্ঞেস করে। `count()` `SELECT COUNT(*)` চালায়। `len(qs)` সব row memory-তে লোড করে গোনে। `bool(qs)`-ও সব row লোড করতে পারে। "কিছু আছে কি"-তে `exists()`, সংখ্যা লাগলেই `count()`।

**উদাহরণ:**
```python
if Post.objects.filter(author=user).exists():     # cheap
    ...

total = Post.objects.filter(author=user).count()  # one COUNT query
```

**বিস্তারিত:**
- `exists()` row আনে না। Duplicate বানানোর আগে সবচেয়ে ভালো check।
- বড় table-এ PostgreSQL-এ `count()` ধীর হতে পারে। Pagination-এ সঠিক total-এর বদলে অনুমান।
- `len(qs)` পুরো QuerySet মূল্যায়ন করে আর সব row result cache-এ রাখে। `qs.count()` সেই cache ভরে না।
- একবার QuerySet মূল্যায়িত হলে `len(qs)` আর `bool(qs)` cached list ব্যবহার করে, নতুন query চালায় না।
- `bool(qs)` `LIMIT 1` ব্যবহার করতে পারে না; সব row আনে। Existence check-এ ব্যবহার করবেন না।
- Template-এ `{% if posts %}` `bool()` ডাকে আর row লোড করে। View-এ `exists()` বা ছোট তালিকা পাঠান।
- Count আর row দুটোই লাগলে একবার মূল্যায়ন করে `len()`।

![অ্যানিমেশন: প্রশ্ন ৩৯. exists(), count(), len(qs), আর bool(qs)-এর পার্থক্য?](../images/anim-bn-sec-09-41.svg)

---

## প্রশ্ন ৪০. বড় queryset memory-তে না নিয়ে কীভাবে প্রসেস করবেন?

**ছোট উত্তর:** পূর্ণ তালিকা না বানিয়ে row stream করতে chunk size সহ `.iterator()`। Export-এ chunk লিখে নিয়মিত flush করুন। Memory সীমিত হলে `list(qs)` ডাকবেন না বা দশ লক্ষ row-এ loop করবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- সাধারণ QuerySet প্রতি row Python memory-তে cache করে। `.iterator(chunk_size=2000)` batch-এ আনে আর ছাড়ে।
- অব্যবহৃত column এড়াতে `.only()` বা `.values_list()` সহ `.iterator()`।
- `prefetch_related` সহ `iterator()` প্রতি chunk-এ কাজ করে। Query count আর memory টেস্ট করুন।
- `StreamingHttpResponse` client-কে chunk পাঠায়। Request সময় আর খোলা connection মনে রাখুন।
- বড় export-এ management command বা background job। Web request মিনিট ধরে চলা উচিত নয়।
- হাতে paging-এ unique key দিয়ে order করুন (`id > last_id LIMIT 1000`), `OFFSET` নয়, যা গভীরে ধীর।
- বদলের আগে-পরে `tracemalloc` বা Django Debug Toolbar দিয়ে memory দেখুন।

![অ্যানিমেশন: প্রশ্ন ৪০. বড় queryset memory-তে না নিয়ে কীভাবে প্রসেস করবেন?](../images/anim-bn-sec-09-42.svg)

---

## প্রশ্ন ৪১. get_or_create, update_or_create, আর bulk_update কখন?

**ছোট উত্তর:** `get_or_create()` row আনে বা বানায়। `update_or_create()` আনে, update করে, বা বানায়। দুটোই বাড়তি query চালায় আর unique constraint-এ না টেকলে বেশি concurrency-তে atomic নয়। `bulk_update()` আগে থেকে থাকা অনেক object কয়েক query-তে update করে।

**উদাহরণ:**
```python
profile, created = Profile.objects.get_or_create(
    user=user, defaults={"timezone": "Asia/Dhaka"},
)

Post.objects.bulk_update(posts, ["title", "published"], batch_size=500)

Profile.objects.update_or_create(user=user, defaults={"timezone": "UTC"})
```

**বিস্তারিত:**
- `get_or_create` একটি `SELECT` তারপর `INSERT` করে, তাই দুটি concurrent request দুটোই insert করতে পারে। Unique constraint একটিকে ব্যর্থ করে, আর Django retry পথ সামলায়।
- `defaults` শুধু create-এ। Get-এ উপেক্ষিত।
- `update_or_create` `atomic()`-র ভেতরে `select_for_update` দিয়ে row অল্প লক করে। বাড়তি database কাজ।
- Primary key থাকা বিদ্যমান object-এ `bulk_update`। `save()` ডাকে না বা signal চালায় না।
- `bulk_update` শুধু তালিকার field লেখে। অন্য field database-এ যেমন আছে থাক।
- বেশি volume upsert-এ বিদ্যমান row খুঁজে, নতুন `bulk_create`, বদলানো `bulk_update`।
- সম্পর্কিত কাজ `transaction.atomic()`-এ মুড়ুন, যাতে সব বা কিছুই সফল হয়।

![অ্যানিমেশন: প্রশ্ন ৪১. get_or_create, update_or_create, আর bulk_update কখন?](../images/anim-bn-sec-09-43.svg)

---

## প্রশ্ন ৪২. Django-তে raw SQL কখন, নিরাপদে কীভাবে?

**ছোট উত্তর:** সাধারণ read/write-এ ORM। Database feature যেখানে ORM ভালো কভার করে না সেখানে raw SQL: জটিল CTE, window function, বা tuned bulk query। সবসময় parameter placeholder (`%s`), user input দিয়ে string formatting কখনো নয়।

**উদাহরণ:**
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

**বিস্তারিত:**
- Cursor API tuple দেয়, model instance নয়। Dict বা named tuple-এ map করুন।
- `%s` placeholder মান SQL থেকে আলাদা পাঠায়, তাই driver escape করে। User input-এ f-string বা `%` formatting কখনো নয়।
- `Post.objects.raw()` RawQuerySet দেয়। Model method সমর্থন করে, কিন্তু call-এর পরে `filter()` নয়।
- Raw SQL বাছার আগে `EXPLAIN` দিয়ে query plan দেখুন আর মাপুন।
- Raw SQL code-কে এক database-এ বাঁধে। Document করুন আর ছোট রাখুন।
- Write-এর চারপাশে `transaction.atomic()`। Cursor দরকারের চেয়ে বেশি খোলা রাখবেন না।
- অন্য code-এর মতো raw query টেস্ট করুন, filter আর invalid input সহ।

![অ্যানিমেশন: প্রশ্ন ৪২. Django-তে raw SQL কখন, নিরাপদে কীভাবে?](../images/anim-bn-sec-09-44.svg)

---

## প্রশ্ন ৪৩. Model-এর Meta class-এ কী সেট করবেন?

**ছোট উত্তর:** `Meta` model-level option ধরে যা field নয়: default ordering, table নাম, index, constraint। Default sort, unique নিয়ম, বা composite index যোগ করতে ব্যবহার করুন। এতে business logic রাখবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- `ordering` প্রতি query-তে `ORDER BY` যোগ করে। খরচ করে আর `.values()` বা aggregation-এর পরে ভাঙতে পারে। দরকার না হলে সেট করবেন না।
- `indexes` migration দিয়ে index বানায়। একসাথে filter আর sort করা column-এ একটি দিন।
- `UniqueConstraint` আর `CheckConstraint` নিয়ম database-এ প্রয়োগ করে, শুধু Python code-এ নয়।
- `db_table` table নাম বদলায়। Legacy table না দরকার হলে default রাখুন।
- `verbose_name` আর `verbose_name_plural` admin label বদলায়।
- `get_latest_by` `latest()` আর `earliest()` ব্যবহার করে।
- Constraint আর index বদলালে migration লাগে। Production ডাটার কপিতে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ৪৩. Model-এর Meta class-এ কী সেট করবেন?](../images/anim-bn-sec-09-45.svg)

---

## প্রশ্ন ৪৪. Django-তে database index কীভাবে যোগ আর যাচাই করবেন?

**ছোট উত্তর:** Field-এ `db_index=True` বা composite index-এ `Meta.indexes` entry। Migration বানিয়ে apply করুন। অনুমান নয়: database index ব্যবহার করছে কি না দেখতে `queryset.explain()` বা `EXPLAIN ANALYZE`।

**উদাহরণ:**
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

**বিস্তারিত:**
- Index একই column-এ `WHERE`, `JOIN`, `ORDER BY`-এ সাহায্য করে। Write ধীর করে আর disk নেয়।
- Composite index-এ column ক্রম গুরুত্বপূর্ণ। আগে equality column, তারপর range বা sort column।
- `ForeignKey` column-এ আগেই index আছে। আরেকটি যোগ করবেন না।
- কম-cardinality column (যেমন boolean) একা প্রায়ই কাজে দেয় না। তারিখসহ composite index প্রায়ই দেয়।
- `explain()`-এ বড় table-এ "Seq Scan"-এর বদলে "Index Scan" বা "Bitmap Index Scan" দেখুন।
- বড় বিদ্যমান table-এ `AddIndexConcurrently` (`CREATE INDEX CONCURRENTLY`) transaction-এর বাইরে, যাতে write ব্লক না হয়।
- কোনো query ব্যবহার না করা index বাদ দিন। Write আর maintenance খরচ করে।

![অ্যানিমেশন: প্রশ্ন ৪৪. Django-তে database index কীভাবে যোগ আর যাচাই করবেন?](../images/anim-bn-sec-09-46.svg)

---

## প্রশ্ন ৪৫. JSONField দিয়ে JSON কীভাবে রাখবেন আর query করবেন?

**ছোট উত্তর:** `models.JSONField` এক column-এ JSON document রাখে। PostgreSQL (`jsonb`) আর SQLite-এ চলে। নমনীয় বাড়তি ডাটায় ব্যবহার করুন, প্রায়ই filter বা join করা field-এ নয়। Key lookup দিয়ে query করুন, মূল field সাধারণ column রাখুন।

**উদাহরণ:**
```python
class Event(models.Model):
    name = models.CharField(max_length=100)
    payload = models.JSONField(default=dict)

Event.objects.create(name="click", payload={"page": "/home", "device": "mobile"})

Event.objects.filter(payload__page="/home")
Event.objects.filter(payload__device="mobile")
```

**বিস্তারিত:**
- Filter বা sort করা মূল field index সহ আসল column। JSON key lookup GIN index ব্যবহার করতে পারে।
- `default=dict` callable, তাই প্রতি row আলাদা dict পায়। `default={}` কখনো নয়।
- Key lookup `payload__key=value`। সংখ্যার মানে সঠিক type দিয়ে তুলনা।
- ভারী JSON filtering-এ GIN index: `Meta.indexes`-এ `GinIndex(fields=["payload"])` (PostgreSQL)।
- Write-এ serializer, form, বা Pydantic দিয়ে আকার validate করুন। `JSONField` যেকোনো বৈধ JSON নেয়।
- PostgreSQL-এ `jsonb` contains, has_key, has_any_keys lookup সমর্থন করে।
- সাধারণ JSON রাখুন, JSON string নয়। Field-এ `json.dumps()` দিলে string হয়ে lookup ভাঙে।
- JSON-এ schema বদল কঠিন। Key document করুন আর version field দিন।

![অ্যানিমেশন: প্রশ্ন ৪৫. JSONField দিয়ে JSON কীভাবে রাখবেন আর query করবেন?](../images/anim-bn-sec-09-47.svg)

---

## প্রশ্ন ৪৬. DRF-এ nested serializer-এ create() আর update() কীভাবে?

**ছোট উত্তর:** সম্পর্কিত write-এ nested serializer ব্যবহার করে parent serializer-এ `create()` আর `update()` লিখুন। `ModelSerializer` সমতল model স্বয়ংক্রিয়ভাবে সামলায়, কিন্তু nested writable field-এ আপনার code লাগে। ব্যর্থতায় আধা ডাটা না থাকতে `transaction.atomic()`।

**উদাহরণ:**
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

**বিস্তারিত:**
- `items = OrderItemSerializer(many=True)` write-এ read-only থাকে, যতক্ষণ `create()` আর `update()` না লেখেন।
- আকার আলাদা হলে input আর output serializer আলাদা করুন। API চুক্তি স্পষ্ট থাকে।
- Update-এ id দিয়ে item মেলান আর বাকি update বা delete করুন। অন্ধভাবে delete করে আবার বানাবেন না; foreign key ভাঙে।
- Item জুড়ে নিয়ম validate করুন: কিছু বানানোর আগে সব item-এ stock দেখুন।
- কয়েক model ছোঁয়া write-এ `transaction.atomic()`।
- Update-এ `partial=True` আংশিক payload দেয়। Code-এ missing field সামলাতে হবে।
- Field path সহ error দিন, যাতে client জানে কোন item ব্যর্থ।

![অ্যানিমেশন: প্রশ্ন ৪৬. DRF-এ nested serializer-এ create() আর update() কীভাবে?](../images/anim-bn-sec-09-48.svg)

---

## প্রশ্ন ৪৭. Custom Manager আর custom QuerySet-এর পার্থক্য?

**ছোট উত্তর:** QuerySet chain করা যায় এমন query object। Manager model-এর entry point (`Post.objects`)। পুনর্ব্যবহারযোগ্য filter logic custom QuerySet-এ রেখে Manager দিয়ে জুড়ুন। তখন `Post.objects.published()` `.filter()` আর `.order_by()`-তে chain করা যায়।

**উদাহরণ:**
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

**বিস্তারিত:**
- `from_queryset()` সব QuerySet method Manager-এ যোগ করে, তাই chain কাজ করে।
- সরল Manager method-ও QuerySet ফেরত দিতে পারে, কিন্তু QuerySet method একে অন্যকে স্বাভাবিকভাবে chain করে।
- Soft delete-এ custom Manager: `objects = ActiveManager()` মুছে যাওয়া row লুকায়, `all_objects = models.Manager()` সব দেখায়।
- Manager class-এ (`Post.objects`), instance-এ নয়।
- Default manager সম্পর্কিত object আর admin-কে প্রভাবিত করে। Admin আর `_base_manager` আচরণ টেস্ট করুন।
- `prefetch_related` আর `select_related` QuerySet method-এ যোগ করা যায়।
- Manager method-এ ভারী query লুকাবেন না। নামেই query কী করে তা বলা উচিত।

![অ্যানিমেশন: প্রশ্ন ৪৭. Custom Manager আর custom QuerySet-এর পার্থক্য?](../images/anim-bn-sec-09-49.svg)

---

## প্রশ্ন ৪৮. Frontend আলাদা সাইটে হলে CORS আর CSRF কীভাবে?

**ছোট উত্তর:** CORS অন্য origin-কে API response পড়তে দেয়। CSRF cookie-auth write-কে অন্য সাইট থেকে রক্ষা করে। API token auth (header-এ JWT) ব্যবহার করলে CSRF লাগে না, কিন্তু CORS-এ frontend origin allow করতে হবে। Cookie session হলে দুটোই লাগে: credential সহ সঠিক CORS আর CSRF token।

**উদাহরণ:**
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

**বিস্তারিত:**
- `credentials: "include"`-এ `Access-Control-Allow-Origin` ঠিক origin হতে হবে, `*` নয়।
- `CorsMiddleware` `CommonMiddleware` আর WhiteNoise-এর উপরে (থাকলে), যাতে response আগে দেখে।
- Preflight `OPTIONS`-এ `Access-Control-Allow-Headers`-এ `Content-Type` আর `Authorization` দরকার।
- Production-এ `CORS_ALLOW_ALL_ORIGINS = False`। শুধু জানা origin।
- Cookie auth-এ frontend `csrftoken` cookie পড়ে unsafe method-এ `X-CSRFToken` পাঠায়।
- `SameSite=Lax` বা `Strict` বেশিরভাগ cross-site POST cookie ব্লক করে, কিন্তু একা নির্ভর করবেন না।
- CORS ব্রাউজারের নিয়ম, authentication নয়। Server-side permission-ই প্রতি request ঠিক করে।

![অ্যানিমেশন: প্রশ্ন ৪৮. Frontend আলাদা সাইটে হলে CORS আর CSRF কীভাবে?](../images/anim-bn-sec-09-50.svg)

---

## প্রশ্ন ৪৯. Django REST API-তে throttling কীভাবে যোগ করবেন?

**ছোট উত্তর:** DRF-এ built-in throttle class আছে। `DEFAULT_THROTTLE_CLASSES` আর `DEFAULT_THROTTLE_RATES`-এ default rate, বা প্রতি view-এ সেট করুন। Anonymous-এ `AnonRateThrottle`, logged-in-এ `UserRateThrottle`। শেয়ার করা cache (Redis) দিন, যাতে সব server একই user গোনে।

**উদাহরণ:**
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

**বিস্তারিত:**
- ডিফল্ট throttle cache backend ব্যবহার করে। LocMemCache per process গোনে; কয়েক worker-এ Redis বা Memcached।
- Rate "n/period", যেখানে period second, minute, hour, বা day। "n per 10 seconds" built-in নেই।
- Custom throttle class token বা IP limit-এ `get_cache_key()` আর `allow_request()` override করে।
- Brute force ধীর করতে login, OTP, password reset-এ কঠোর limit।
- Throttled request `Retry-After` header সহ `429` দেয়।
- শেয়ার করা IP-র পেছনের ইউজার anonymous limit ভাগ করে। Logged in হলে user বা API key limit।
- Throttling server-level rate limit-এর বদল নয়। Proxy-তে মোটা limit যোগ করুন।

![অ্যানিমেশন: প্রশ্ন ৪৯. Django REST API-তে throttling কীভাবে যোগ করবেন?](../images/anim-bn-sec-09-51.svg)

---

## প্রশ্ন ৫০. Production-এ Django অ্যাপে 500 error কীভাবে debug করবেন?

**ছোট উত্তর:** আগে application log আর error tracker (Sentry বা সমতুল্য) পড়ুন। `DEBUG=False` সেট করুন আর `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, error reporting কনফিগার করুন। Staging-এ একই input দিয়ে reproduce করুন, কারণ ঠিক করুন, টেস্ট যোগ করুন। Production-এ কখনো `DEBUG=True` করবেন না।

**উদাহরণ:**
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

**বিস্তারিত:**
- Django unhandled exception `django.request` logger-এ ERROR স্তরে log করে। Log system-এ পূর্ণ traceback দেখুন।
- 500 proxy (Nginx 502), worker timeout, বা database error থেকে আসতে পারে। তিন স্তরই দেখুন।
- Log আর error report-এ request id দিন, যাতে এক request service জুড়ে trace হয়।
- Request path, method, user id (সংবেদনশীল ডাটা নয়), deploy version ধরে রাখুন।
- সাধারণ কারণ: অনুপস্থিত migration, object প্রত্যাশায় `None`, permission বাগ, third-party API timeout।
- ঠিক payload দিয়ে reproduce করুন। সেই payload-এর regression test যোগ করুন।
- মাঝে মাঝে error হলে সময় আর deploy অনুযায়ী error rate দেখুন। নতুন release প্রধান সন্দেহভাজন।
- API client-কে নিরাপদ JSON error দিন। Stack trace বা SQL ফাঁস করবেন না।

![অ্যানিমেশন: প্রশ্ন ৫০. Production-এ Django অ্যাপে 500 error কীভাবে debug করবেন?](../images/anim-bn-sec-09-52.svg)

---

## প্রশ্ন ৫১. Django-তে time zone কীভাবে সামলাবেন?

**ছোট উত্তর:** `USE_TZ = True` সেট করুন আর database-এ timestamp UTC-তে রাখুন। `TIME_ZONE` ডিফল্ট display zone (সাধারণত UTC) ঠিক করে। Display সময়ে `timezone.localtime()` বা template `timezone` tag দিয়ে ইউজারের zone-এ বদলান। ইউজারের নিজের time zone profile-এ রাখুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `USE_TZ = True` `timezone.now()`-কে aware UTC datetime ফেরত দেয়। চালু রাখুন।
- Naive datetime কখনো store করবেন না। `datetime.now()` বা `datetime.utcnow()` নয়, `timezone.now()`।
- Instant-এ `DateTimeField`, জন্মদিন বা billing দিনে `DateField`।
- `timezone.localtime()` বর্তমান zone-এ বদলায়। ইউজার zone-এ `ZoneInfo(user.timezone)` দিন।
- `__date` lookup বর্তমান time zone-এর উপর নির্ভর করে। Query-তে timezone সেট করুন বা আগে Python-এ বদলান।
- `{% load tz %}` আর `|timezone:"..."` সহ template প্রতি ইউজারের জন্য সঠিক format করে।
- DST পরিবর্তন local সময় duplicate বা skip করতে পারে। Job UTC-তে schedule করুন আর ইউজারের zone আলাদা রাখুন।
- নির্দিষ্ট `now` আর অন্তত একটি non-UTC zone (যেমন `Asia/Dhaka` বা `America/New_York`) দিয়ে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ৫১. Django-তে time zone কীভাবে সামলাবেন?](../images/anim-bn-sec-09-53.svg)

---

## দ্রুত রিভিশন: Django-র সেরা ১০ প্রশ্ন

1. Request lifecycle আর middleware ক্রম
2. `select_related` বনাম `prefetch_related`, N+1 সনাক্তকরণ
3. `transaction.atomic`, `select_for_update`, `F()` expression
4. `on_commit` আর commit-এর পরে side effect
5. Zero-downtime expand–contract migration
6. DRF serializer, permission, throttling
7. Signal-এর ঝুঁকি আর ভালো বিকল্প
8. Cache key, invalidation, stampede
9. Gunicorn worker, DB connection, Celery
10. আসল ডাটা দিয়ে ধীর endpoint debug

![অ্যানিমেশন: দ্রুত রিভিশন: Django-র সেরা ১০ প্রশ্ন](../images/anim-bn-sec-09-54.svg)
