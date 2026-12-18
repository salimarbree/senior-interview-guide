# ৭. Python (সিনিয়র রোল)

![Python concurrency: thread, asyncio, process](../images/python-gil.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): thread একটি CPU core শেয়ার করে আর CPU কাজ একবারে একটি চালায়। Process অনেক core-এ সমান্তরালে CPU কাজ চালায়।

![অ্যানিমেশন: GIL, thread, asyncio আর process](../images/anim-python-concurrency.svg)

## সহজ কথায়

- Python এক process-এ একবারে এক লাইন কোড চালায়। সেই lock-ই **GIL**।
- নেটওয়ার্ক বা disk-এর অপেক্ষা? **thread** বা **asyncio**।
- ভারী হিসাব বা ডাটা? **process**, বা NumPy-র মতো দ্রুত library।
- ছোট নিয়ম বড় বাগ ঠেকায়: mutable default argument নয়, `with` দিয়ে ফাইল বন্ধ, type hint।
- আগে মাপুন। ধীর অংশ ঠিক করুন। আবার মাপুন।

**ফ্রি ভিডিও দেখুন:**
- [Python GIL explained](https://www.youtube.com/results?search_query=python+gil+explained)
- [Python asyncio for beginners](https://www.youtube.com/results?search_query=python+asyncio+tutorial)
- [Python garbage collection explained](https://www.youtube.com/results?search_query=python+garbage+collection+explained)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-07-1.svg)

---

## সহজ উদাহরণ: Python-এ তিনটি web page আনা

**ছোট উত্তর:** নেটওয়ার্ক থেকে তিনটি page দরকার। লাইনে অপেক্ষা করবেন না। তিনটিই একসাথে চান।

**ধাপে ধাপে:**
1. `httpx.AsyncClient` দিয়ে একটি URL আনার async function বানান।
2. `asyncio.gather(...)` দিয়ে তিনটি call একসাথে শুরু করুন।
3. প্রতিটি call request পাঠায়, তারপর নেটওয়ার্কে অপেক্ষা করে।
4. একটি অপেক্ষা করলে অন্য দুটোও পাঠায় আর অপেক্ষা করে।
5. সব উত্তর প্রায় ১ সেকেন্ডে একই ক্রমে আসে।

```python
import asyncio
import httpx

async def main():
    urls = ["https://example.com", "https://example.org", "https://example.net"]
    async with httpx.AsyncClient() as client:
        pages = await asyncio.gather(*(client.get(u) for u in urls))
    print([p.status_code for p in pages])

asyncio.run(main())
```

![চলমান ফ্লো: তিনটি web page একসাথে আনা](../images/anim-bn-07.svg)

**কী হচ্ছে:** একটি একটি করে: ৩ request × ১ সেকেন্ড = ৩ সেকেন্ড। একসাথে: সবচেয়ে ধীর request-এর সময়, প্রায় ১ সেকেন্ড।

**কেন হচ্ছে:** `requests` event loop ব্লক করে; `httpx` বা `aiohttp` async call ব্যবহার করুন।

**ইন্টারভিউ টিপ:** বলুন, "এটি I/O-bound কাজ, তাই call গুলো concurrent চালাই। CPU-bound কাজে process দরকার।"

![অ্যানিমেশন: সহজ উদাহরণ: Python-এ তিনটি web page আনা](../images/anim-bn-sec-07-2.svg)

---

## প্রশ্ন ১. GIL কী, আর concurrency-তে কীভাবে প্রভাব ফেলে?

**ছোট উত্তর:** Global Interpreter Lock একসাথে শুধু এক thread-কে Python bytecode চালাতে দেয়। I/O-bound কাজে thread ভালো, কারণ I/O-তে lock ছাড়া হয়। CPU-bound কাজে multiprocessing বা lock ছাড়া native code।

**বিস্তারিত:**
- GIL CPython-এর internal object (reference count, dict) রক্ষা করে। এটি CPython-এর implementation detail, ভাষার নিয়ম নয়।
- Bytecode interval-এর পরে thread switch হয় (`sys.getswitchinterval()`, ডিফল্ট ৫ ms)। GIL না ছাড়া লম্বা C call সব thread ব্লক করে।
- Thread I/O-তে মানায়: HTTP call, DB query, file read। ব্লক হওয়া thread OS-এ অপেক্ষার সময় GIL ছাড়ে।
- CPU কাজের বিকল্প: `multiprocessing`, `ProcessPoolExecutor`, C extension (NumPy GIL ছাড়ে), বা আলাদা service।
- `asyncio` এক thread-এ cooperative concurrency। প্রতি task কম memory-তে উচ্চ I/O concurrency দেয়।
- Python 3.13+-এ **experimental free-threaded build** (GIL নেই)। ডিফল্ট নয়, অনেক extension প্রস্তুত নয়। সমাধান হয়ে গেছে বলার আগে সাবধান।

**সিনিয়র উত্তর:** Workload দেখে model বাছুন: সরল I/O-তে thread, উচ্চ-concurrency network I/O-তে asyncio, CPU-তে process। খরচ বলুন: process-এ serialization (pickle) আর বেশি memory লাগে।

![অ্যানিমেশন: প্রশ্ন ১. GIL কী, আর concurrency-তে কীভাবে প্রভাব ফেলে?](../images/anim-bn-sec-07-3.svg)

---

## প্রশ্ন ২. Mutable বনাম immutable object, আর ক্লাসিক Python ফাঁদ

**ছোট উত্তর:** `int`, `str`, `tuple` immutable। `list`, `dict`, `set` mutable। Object পাঠানো মানে reference পাঠানো। Function mutable argument বদলাতে পারে, কিন্তু caller-এর নাম rebind করতে পারে না।

**বিস্তারিত — সাধারণ ফাঁদ:**
```python
# 1. Mutable default argument is created once
def add(item, bucket=[]):        # BUG: shared across calls
    bucket.append(item)
    return bucket

def add(item, bucket=None):      # FIX
    if bucket is None:
        bucket = []

# 2. Late binding in closures/loops
funcs = [lambda: i for i in range(3)]
[f() for f in funcs]             # [2, 2, 2]
funcs = [lambda i=i: i for i in range(3)]   # [0, 1, 2]

# 3. == vs is
a = [1, 2]; b = [1, 2]
a == b      # True  (value)
a is b      # False (identity)
# Use `is` only for None, True, False, sentinels.

# 4. Shallow copy
row = [[0] * 2] * 3              # same inner list repeated
grid = [[0] * 2 for _ in range(3)]   # FIX
import copy; deep = copy.deepcopy(x)

# 5. Mutating a dict/list while iterating raises RuntimeError
for k in list(d.keys()): ...     # FIX: iterate a copy
```
- Tuple immutable, কিন্তু mutable item রাখতে পারে (`t = ([1],)`)।
- Hash key immutable হতে হবে (বা অন্তত স্থির hash)।

![অ্যানিমেশন: প্রশ্ন ২. Mutable বনাম immutable object, আর ক্লাসিক Python ফাঁদ](../images/anim-bn-sec-07-4.svg)

---

## প্রশ্ন ৩. Decorator, generator, context manager আর comprehension ব্যাখ্যা করুন।

**ছোট উত্তর:** পুনর্ব্যবহারযোগ্য আচরণের Python tool: decorator function মোড়ে, generator অলসভাবে মান দেয়, context manager cleanup নিশ্চিত করে, comprehension এক expression-এ collection বানায়।

**বিস্তারিত:**
- **Decorator:** function নিয়ে নতুন callable দেয় এমন callable। `__name__` আর `__doc__` রাখতে সবসময় `functools.wraps`। Argument সহ decorator একটি factory।
- **Generator:** `yield` থাকা function। থামে আর আবার চলে, তাই stream-এ O(1) memory। `yield from` delegate করে। Generator একবার ব্যবহারযোগ্য।
- **Context manager:** `__enter__` / `__exit__` বা `@contextmanager`। Lock, file, DB transaction, timing-এ। Exception-এও `__exit__` চলে। Exception গিলতে চাইলে তবেই `__exit__` থেকে `True`।
- **Comprehension বনাম generator expression:** `[x for x in ...]` memory-তে list বানায়; `(x for x in ...)` অলস। `sum`, `any`, বা pipeline-এ পাঠালে generator।
- **Async:** async resource-এ `async with` আর `async for`।

```python
from contextlib import contextmanager
@contextmanager
def timed(label):
    t = time.perf_counter()
    try:
        yield
    finally:
        print(label, time.perf_counter() - t)
```

![অ্যানিমেশন: প্রশ্ন ৩. Decorator, generator, context manager আর comprehension ব্যাখ্যা করুন।](../images/anim-bn-sec-07-5.svg)

---

## প্রশ্ন ৪. asyncio বনাম thread বনাম multiprocessing: কীভাবে বাছবেন?

| Model | ভালো যেখানে | খরচ |
|-------|--------------|------|
| asyncio | হাজারো concurrent network I/O task | পুরো call path async হতে হবে; একটি blocking call সব task থামায় |
| Thread | sync code-এ I/O call, সরল parallelism | GIL CPU সীমিত করে; shared state-এ lock |
| Process | CPU-bound কাজ | প্রতি process memory, pickle overhead, IPC জটিলতা |

**বিস্তারিত:**
- asyncio-তে blocking call (`requests.get`, `time.sleep`, ভারী CPU) event loop জমিয়ে দেয়। Async library (`httpx`, `aiohttp`, `asyncpg`) বা blocking code-এ `await asyncio.to_thread(fn)`।
- asyncio থেকে process pool-এ CPU কাজ: `loop.run_in_executor(process_pool, fn, arg)`।
- Linux-এ `multiprocessing` ডিফল্টে `fork` (দ্রুত, কিন্তু thread-এ অনিরাপদ); `spawn` নিরাপদ আর Windows/macOS-এ বাধ্যতামূলক। নতুন code-এ `spawn`।
- Shared state: এক task-এর ভেতরে asyncio-তে lock লাগে না, কিন্তু `await` point জুড়ে shared dict interleave হতে পারে। Thread আর process-এ lock/queue।
- Cancellation: asyncio task বাতিল করা যায়; `CancelledError` cleanup করে আবার raise করুন।

![অ্যানিমেশন: প্রশ্ন ৪. asyncio বনাম thread বনাম multiprocessing: কীভাবে বাছবেন?](../images/anim-bn-sec-07-6.svg)

---

## প্রশ্ন ৫. Python memory আর garbage collection কীভাবে সামলায়?

**ছোট উত্তর:** CPython-এর মূল পদ্ধতি reference counting, সাথে reference cycle-এর জন্য cyclic garbage collector।

**বিস্তারিত:**
- প্রতিটি object-এর refcount। শূন্য হলে সাথে সাথে মুক্ত হয়।
- Cycle (নিজেকে ধরা list, parent/child link) refcount মুক্ত করে না। Cyclic GC generation (gen0/1/2) দিয়ে খুঁজে।
- ডায়াগনোসিসে `gc.collect()`, `gc.get_objects()`, `sys.getsizeof`, `tracemalloc`, `objgraph`।
- লম্বা চলা service-এ leak সাধারণত: কখনো expire না হওয়া global cache, বাড়ন্ত list, বড় object ধরা circular reference, বড় ডাটা ধরা closure, বা C extension।
- Weak reference (`weakref`) object জীবিত না রেখেই cache-কে pointer দিতে দেয়।
- Memory fragmentation: Python সবসময় মুক্ত arena OS-কে ফেরায় না। Object মরার পরও peak RSS বেশি থাকতে পারে।

**Scenario — "worker RSS বেড়ে OOM":**
1. `tracemalloc`/`memray` বা `gc` stats দিয়ে সময়ের সাথে দেখুন।
2. অসীম cache, global registry, global-এ রাখা request state দেখুন।
3. `__del__` সহ cycle বানানো object, আর অমীমিত cycle দেখুন।
4. সমাধান: সীমিত cache (maxsize সহ LRU), `weakref`, per-request state পরিষ্কার, দরকারে worker tune/restart।

![অ্যানিমেশন: প্রশ্ন ৫. Python memory আর garbage collection কীভাবে সামলায়?](../images/anim-bn-sec-07-7.svg)

---

## প্রশ্ন ৬. সিনিয়র Python-এ কোন typing feature ব্যবহার করবেন?

**ছোট উত্তর:** Type hint runtime-এর আগে বাগ ধরে, contract document করে, tooling উন্নত করে। `typing`, `dataclasses`, `Enum`, আর boundary-তে runtime validation।

**বিস্তারিত:**
- আধুনিক syntax (3.10+): `list[int]`, `dict[str, int]`, `X | None`, `TypeAlias`, `Literal`।
- Structural typing-এ `Protocol`, dict আকারে `TypedDict`, পুনর্ব্যবহারযোগ্য type-এ `Generic`।
- `@dataclass` (`slots=True`, immutable value object-এ `frozen=True`) boilerplate কমায়।
- Type hint **runtime-ে প্রয়োগ হয় না**। External input (JSON, request, env var) Pydantic বা হাতে validation layer দিয়ে validate করুন।
- CI-তে কঠোর type checker (`mypy`, `pyright`)। Gradual typing: নতুন আর বদলানো code-এ type দিন।
- `Any` escape hatch এড়ান। সত্যিই অজানা হলে `object` বা union।

![অ্যানিমেশন: প্রশ্ন ৬. সিনিয়র Python-এ কোন typing feature ব্যবহার করবেন?](../images/anim-bn-sec-07-8.svg)

---

## প্রশ্ন ৭. Production Python প্রজেক্ট কীভাবে সাজাবেন আর dependency কীভাবে সামলাবেন?

**ছোট উত্তর:** প্রতি প্রজেক্টে virtual environment, lock file দিয়ে dependency pin, code-কে layer-এ ভাগ (API, service, repository)। Config environment variable-এ।

**বিস্তারিত:**
- Tool: lock file-এ `uv` বা `poetry`/PDM, `pip-tools`, বা hash সহ সাধারণ `requirements.txt`। System interpreter-এ global package install করবেন না।
- গঠন: `app/api` (transport), `app/services` (business logic), `app/models` (domain/DB), `app/tasks` (background job), `tests/`।
- Config: 12-factor, startup-এ env var একবার পড়ুন, validate করুন, দরকারি না থাকলে দ্রুত fail।
- Log: structured JSON, প্রতি request-এ এক request ID, `print` নয়।
- Dependency:purity: স্বয়ংক্রিয় update, CVE audit, ন্যূনতম dependency tree।
- Reproducibility: dev আর prod-এ একই Python version (Docker image), Git-এ lock file।

![অ্যানিমেশন: প্রশ্ন ৭. Production Python প্রজেক্ট কীভাবে সাজাবেন আর dependency কীভাবে সামলাবে](../images/anim-bn-sec-07-9.svg)

---

## প্রশ্ন ৮. Python code কীভাবে টেস্ট আর profile করবেন?

**ছোট উত্তর:** Fixture আর parametrization সহ টেস্টে `pytest`। CPU-তে `cProfile`/`py-spy`, memory-তে `tracemalloc`/`memray`।

**বিস্তারিত:**
- **টেস্ট:** pure logic-এ unit test, query-তে আসল DB (container) দিয়ে integration test, অল্প end-to-end API test। শুধু boundary-তে (network, clock, third-party) mock।
- **Fixture:** প্রতি test/session setup আর teardown। Env var-এ `monkeypatch`। ডাটা বানাতে `factory_boy` বা fixture।
- **Async test:** `pytest-asyncio` বা `anyio`।
- **Profiling:** call খরচে `cProfile`, restart ছাড়া চলমান process profile-এ `py-spy`, hot line-এ `line_profiler`।
- **Benchmark:** `pytest-benchmark`, আগে আর পরে সংখ্যা দিয়ে তুলনা।
- **সাধারণ Python performance লাভ:** N+1 call এড়ান, I/O batch করুন, pure function cache করুন, list/dict/set ঠিক ব্যবহার করুন, অনেক ছোট object-এ `__slots__`, control flow-এ অতিরিক্ত exception এড়ান।

![অ্যানিমেশন: প্রশ্ন ৮. Python code কীভাবে টেস্ট আর profile করবেন?](../images/anim-bn-sec-07-10.svg)

---

## প্রশ্ন ৯. Descriptor, MRO, ABC আর mixin সংক্ষেপে ব্যাখ্যা করুন।

**ছোট উত্তর:** MRO হলো Python যে ক্রমে base class খোঁজে। Descriptor attribute access নিয়ন্ত্রণ করে এমন object। ABC interface ঠিক করে। Mixin এক আচরণ যোগ করা ছোট class।

**বিস্তারিত:**
- **MRO:** C3 linearization। `Child.__mro__`। `super()` MRO মেনে চলে, তাই প্রতিটি class `super()` ডাকলে cooperative multiple inheritance কাজ করে।
- **Descriptor:** `__get__`, `__set__`, `__delete__` বাস্তবায়ন করে। `property`, `classmethod`, `staticmethod`, Django model field descriptor। Framework কীভাবে attribute hook করে বুঝতে জানা দরকার।
- **ABC:** `abc.ABC` + `@abstractmethod` অসম্পূর্ণ class instantiate করছে না। Plugin interface-এ কাজে লাগে।
- **Mixin:** ছোট, এক কাজের, সম্ভব হলে stateless রাখুন। বেশি mixin MRO debug কঠিন করে।
- গভীর inheritance এড়ান। সম্পর্ক সত্যিই "is-a" না হলে composition।

![অ্যানিমেশন: প্রশ্ন ৯. Descriptor, MRO, ABC আর mixin সংক্ষেপে ব্যাখ্যা করুন।](../images/anim-bn-sec-07-11.svg)

---

## প্রশ্ন ১০. Scenario: async service load-এ থেমে যাচ্ছে। কীভাবে debug করবেন?

**উত্তরের গঠন:**
1. Symptom নিশ্চিত করুন: latency spike কিন্তু CPU কম, বা CPU pinned।
2. CPU pinned → event loop-এ blocking CPU task চলছে। `py-spy` দিয়ে profile করুন।
3. CPU কম আর latency বেশি → sync call (`requests`, DB driver, `time.sleep`) loop ব্লক করছে, বা অপ্রত্যাশিত `await` queue বাড়ছে।
4. asyncio debug mode (`PYTHONASYNCIODEBUG=1`) চালু করে ধীর callback (>১০০ ms) দেখুন।
5. Connection pool limit দেখুন: concurrency-র চেয়ে ছোট DB/HTTP pool অপেক্ষা করায়।
6. সমাধান: async driver, blocking call `to_thread`-এ, `asyncio.Semaphore` দিয়ে concurrency সীমিত, timeout (`asyncio.wait_for`), circuit breaker।
7. প্রতিরোধ: event loop lag metric, বাস্তব concurrency দিয়ে load test।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: async service load-এ থেমে যাচ্ছে। কীভাবে debug করবেন?](../images/anim-bn-sec-07-12.svg)

---

## প্রশ্ন ১১. Python-এ তারিখ, সময় আর timezone কীভাবে সামলাবেন?

**ছোট উত্তর:** Timestamp UTC-তে রাখুন, timezone-aware `datetime` ব্যবহার করুন, শুধু edge-এ ইউজারের local time-এ বদলান। Standard library-র `zoneinfo`। Naive datetime বা `datetime.utcnow()` কখনো নয়।

**বিস্তারিত:**
- `datetime.now(timezone.utc)` aware। `datetime.utcnow()` naive দেয় আর Python 3.12+-এ deprecated।
- DB-তে UTC রাখুন (Postgres-এ `timestamptz`)। API layer বা UI-তে বদলান।
- "2026-03-01"-এর মতো তারিখ timestamp নয়। জন্মদিন আর billing day-এ `date`, `datetime` নয়।
- DST পরিবর্তনে local ঘণ্টা হারাতে বা দুবার আসতে পারে। UTC-তে হিসাব করুন, তারপর display-এ format।
- API-তে ISO 8601 (`2026-03-01T10:00:00Z`), `fromisoformat` দিয়ে parse।
- Job UTC-তে schedule করুন, ইউজারের zone-এ map করুন। DST পরিবর্তনের তারিখে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১১. Python-এ তারিখ, সময় আর timezone কীভাবে সামলাবেন?](../images/anim-bn-sec-07-13.svg)

---

## প্রশ্ন ১২. `*args` আর extra keyword argument কীভাবে কাজ করে, কখন ব্যবহার করবেন?

**ছোট উত্তর:** `*args` বাড়তি positional argument tuple-এ জমায়। `**kwargs` বাড়তি keyword argument dict-এ জমায়। Wrapper আর নমনীয় function-এ, অস্পষ্ট design লুকাতে নয়।

**উদাহরণ:**
```python
def log_call(func):
    def wrapper(*args, **kwargs):
        print("calling", func.__name__)
        return func(*args, **kwargs)
    return wrapper

@log_call
def add(a, b):
    return a + b

add(2, 3)  # 5
```

**বিস্তারিত:**
- পূর্ণ parameter ক্রম: `def f(a, b=1, *args, key=None, **kwargs)`।
- Call-এ unpack: `f(*items)` আর `f(**settings)`।
- `*`-এর পরের argument keyword-only। Call site পরিষ্কার করে।
- Type hint চলে: `*args: int`, `**kwargs: str`।
- `**kwargs` অন্ধভাবে এমন function-এ পাঠাবেন না যা key নেয় না।

![অ্যানিমেশন: প্রশ্ন ১২. *args আর extra keyword argument কীভাবে কাজ করে, কখন ব্যবহার করবেন?](../images/anim-bn-sec-07-14.svg)

---

## প্রশ্ন ১৩. Python-এ exception কীভাবে সামলাবেন?

**ছোট উত্তর:** শুধু যে error সামলাতে পারেন তা ধরুন। কাঁচা `except:` কখনো নয়। `finally` বা `with` দিয়ে cleanup, আর `raise ... from err` দিয়ে মূল কারণ রাখুন।

**উদাহরণ:**
```python
try:
    user = users[user_id]
except KeyError as err:
    raise NotFound(f"user {user_id}") from err
```

**বিস্তারিত:**
- সবচেয়ে নির্দিষ্ট `except` আগে। যেসব error থেকে recover করা যায় সেগুলোর জন্য এক handler।
- কাঁচা `except:` `KeyboardInterrupt` আর `SystemExit`-ও ধরে। Top-level boundary-তে তবেই `Exception`।
- Error না হলে `else` চলে। `finally` সবসময়: ফাইল বন্ধ, lock ছাড়া।
- Resource-এ `with`, প্রত্যাশিত error-এ `contextlib.suppress(FileNotFoundError)`।
- Boundary-তে error একবার log করুন। প্রতি layer-এ একই error log করে raise করবেন না।
- Domain error-এর custom exception, API client-এর জন্য স্থির error code।

![অ্যানিমেশন: প্রশ্ন ১৩. Python-এ exception কীভাবে সামলাবেন?](../images/anim-bn-sec-07-15.svg)

---

## প্রশ্ন ১৪. list, tuple, set আর dict-এর পার্থক্য, কখন কোনটি?

**ছোট উত্তর:** list ক্রমবদ্ধ, mutable, duplicate রাখে। tuple ক্রমবদ্ধ, immutable। set অনন্য item রাখে আর দ্রুত membership দেয়। dict key থেকে value-তে মেলায় আর key দিয়ে দ্রুত lookup দেয়।

**উদাহরণ:**
```python
items = [1, 2, 2]          # list: keep order, allow duplicates
point = (3, 4)             # tuple: fixed record, can be a dict key
tags = {"a", "b"}          # set: unique items, fast `in`
scores = {"ana": 10}       # dict: lookup by key
```

**বিস্তারিত:**
- Access pattern দেখে বাছুন: ক্রমে list, dedupe আর membership-এ set, keyed lookup-এ dict, স্থির record বা dict key-তে tuple।
- `x in list` O(n)। `x in set` আর `key in dict` গড়ে O(1)।
- list, dict, set mutable হওয়ায় dict key বা set item নয়। tuple হতে পারে, যদি ভেতরের সব hashable।
- স্থির মান গ্রুপের return type-এ `tuple` ভালো।
- Set unordered। ক্রমে নয়, membership আর গণিতে।
- List কপি ডিফল্টে shallow। Nested item শেয়ার থাকে।

![অ্যানিমেশন: প্রশ্ন ১৪. list, tuple, set আর dict-এর পার্থক্য, কখন কোনটি?](../images/anim-bn-sec-07-16.svg)

---

## প্রশ্ন ১৫. Dataclass কী, কখন ব্যবহার করবেন?

**ছোট উত্তর:** `@dataclass` মূলত ডাটা ধরা class-এর `__init__`, `__repr__`, `__eq__` বানায়। Type hint, default, আর `frozen=True`-র মতো option দিন।

**উদাহরণ:**
```python
from dataclasses import dataclass, field

@dataclass(frozen=True)
class Order:
    user_id: int
    items: list[str] = field(default_factory=list)
    paid: bool = False

order = Order(user_id=7, items=["book"])
```

**বিস্তারিত:**
- Mutable default-এ `field(default_factory=list)`। সাধারণ `= []` সব instance শেয়ার করত।
- Dataclass runtime-এ type validate করে না। Check-এ `__post_init__`, বা external input parse-এ Pydantic।
- `frozen=True` instance read-only করে আর field hashable হলে hashable।
- `asdict()` আর `astuple()` সাধারণ container দেয়। `slots=True` memory বাঁচায়।
- Equality field তুলনা করে। `__repr__` debug-এ সাহায্য করে।
- পরিষ্কার ডাটা record-এ dataclass। আধুনিক দেখাতে প্রতিটি dict বদলাবেন না।

![অ্যানিমেশন: প্রশ্ন ১৫. Dataclass কী, কখন ব্যবহার করবেন?](../images/anim-bn-sec-07-17.svg)

---

## প্রশ্ন ১৬. Python-এ ফাইল নিরাপদে কীভাবে পড়া-লেখা করবেন?

**ছোট উত্তর:** `with` block-এর ভেতরে `open()`, সবসময় `encoding="utf-8"`। Path-এ `pathlib.Path`। গুরুত্বপূর্ণ লেখায় temp ফাইলে লিখে rename।

**উদাহরণ:**
```python
from pathlib import Path

p = Path("data/notes.txt")
text = p.read_text(encoding="utf-8")

with p.open("a", encoding="utf-8") as f:
    f.write("new line\n")
```

**বিস্তারিত:**
- Error হলেও `with` ফাইল বন্ধ করে। Leaked file handle open-file limit ছুঁতে পারে।
- Mode `w` ফাইল truncate করে। `a` শেষে যোগ করে। `rb`/`wb` bytes।
- বড় ফাইলে পুরো না পড়ে লাইন ধরে লুপ করুন।
- CSV-তে `newline=""`।
- Atomic write: একই ফোল্ডারে temp ফাইল, flush, তারপর `os.replace(tmp, target)`।
- `pathlib` cross-platform path সামলায়। `+` দিয়ে path বানাবেন না।

![অ্যানিমেশন: প্রশ্ন ১৬. Python-এ ফাইল নিরাপদে কীভাবে পড়া-লেখা করবেন?](../images/anim-bn-sec-07-18.svg)

---

## প্রশ্ন ১৭. Iterable আর iterator-এর পার্থক্য?

**ছোট উত্তর:** Iterable `__iter__` দিয়ে iterator দিতে পারে। Iterator বর্তমান অবস্থান রাখে আর `__next__` দিয়ে পরের item দেয়, শেষে `StopIteration`। List iterable; `iter(list)` iterator দেয়।

**উদাহরণ:**
```python
nums = [1, 2, 3]
it = iter(nums)
next(it)   # 1
next(it)   # 2
for x in nums:   # for calls iter() and next() for you
    print(x)
```

**বিস্তারিত:**
- `for` loop একবার `iter()` ডাকে, তারপর `StopIteration` পর্যন্ত `next()`।
- Generator iterator। একবার ব্যবহারযোগ্য: loop শেষে খালি।
- Iterator `__iter__` থেকে নিজেকে দেয়।
- Custom iterator `__iter__` আর `__next__` বাস্তবায়ন করে।
- `enumerate`, `zip`, `itertools` list নয়, iterator দেয়।
- File object লাইনের iterator। তাই বড় ফাইলে লুপ কম memory নেয়।

![অ্যানিমেশন: প্রশ্ন ১৭. Iterable আর iterator-এর পার্থক্য?](../images/anim-bn-sec-07-19.svg)

---

## প্রশ্ন ১৮. `__str__` আর `__repr__`-এর পার্থক্য?

**ছোট উত্তর:** `__repr__` developer আর debugging-এর জন্য: পরিষ্কার, নিখুঁত মান, আদর্শভাবে object পুনর্গঠনযোগ্য। `__str__` ইউজারের জন্য: পড়ার মতো টেক্সট। `__str__` না থাকলে `print()` `__repr__`-এ ফেরে।

**উদাহরণ:**
```python
class Order:
    def __init__(self, id, total):
        self.id, self.total = id, total
    def __repr__(self):
        return f"Order(id={self.id}, total={self.total})"
    def __str__(self):
        return f"Order #{self.id}: {self.total} BDT"

print(Order(7, 500))   # Order #7: 500 BDT
Order(7, 500)          # Order(id=7, total=500)
```

**বিস্তারিত:**
- List আর dict print করলেও item-এর `__repr__` দেখায়।
- f-string-এ `{value!r}` `__repr__`, `{value!s}` `__str__`।
- `%s` log-এ `__str__`। দুটোতেই secret রাখবেন না।
- বড় object-এ `__repr__` ছোট রাখুন।
- Dataclass কাজের `__repr__` বানায়।
- একটাই method হলে ভালো `__repr__` আগে যোগ করুন।

![অ্যানিমেশন: প্রশ্ন ১৮. __str__ আর __repr__-এর পার্থক্য?](../images/anim-bn-sec-07-20.svg)

---

## প্রশ্ন ১৯. @property, @classmethod আর @staticmethod কী?

**ছোট উত্তর:** `@property` method-কে attribute করে। `@classmethod` class (`cls`) পায় আর বিকল্প constructor-এ ব্যবহৃত হয়। `@staticmethod` class বা instance পায় না; helper-কে class-এ রাখে।

**উদাহরণ:**
```python
class User:
    def __init__(self, email):
        self.email = email

    @classmethod
    def from_dict(cls, data):
        return cls(data["email"])

    @property
    def domain(self):
        return self.email.split("@")[1]

    @staticmethod
    def looks_like_email(text):
        return "@" in text

user = User.from_dict({"email": "ana@example.com"})
print(user.domain)                    # example.com
print(User.looks_like_email("ana@example.com"))
```

**বিস্তারিত:**
- `@property` attribute-এর মতো পড়া যায়। লেখা দরকার হলে `@name.setter`।
- Property-তে ধীর I/O রাখবেন না। Attribute পড়া সস্তা লাগা উচিত।
- Classmethod `cls` ব্যবহার করে, তাই subclass সঠিক type ফেরত পায়।
- Staticmethod class state ব্যবহার করে না। Module function-ও হতে পারত।
- `from_dict` বা `from_json` factory classmethod।
- সব method কে classmethod বা staticmethod বানাবেন না। মানায় সেখানে।

![অ্যানিমেশন: প্রশ্ন ১৯. @property, @classmethod আর @staticmethod কী?](../images/anim-bn-sec-07-21.svg)

---

## প্রশ্ন ২০. Monkey patching কী, কেন ঝুঁকিপূর্ণ?

**ছোট উত্তর:** Runtime-এ module বা class attribute বদলানো। টেস্টে mock-এ ব্যবহৃত হয়। Production code-এ ঝুঁকিপূর্ণ: আচরণ লুকায়, import order-এ নির্ভর করে, library upgrade-এ ভাঙতে পারে।

**উদাহরণ:**
```python
from unittest.mock import patch

with patch("app.services.time.now", return_value=fixed_now):
    run_job()
```
নাম যেখানে খোঁজা হয় সেখানে patch করুন, যেখানে define হয়েছে সেখানে নয়।

**বিস্তারিত:**
- টেস্টে import করা নাম patch করুন, যেমন `app.services.now`, `time.now` নয়।
- সবসময় মূল মান ফেরান। Context manager এটা করে।
- Global patch-এর চেয়ে pure function আর dependency injection।
- Import order গুরুত্বপূর্ণ: module আগে function কপি করলে source patch প্রভাব করে না।
- Thread আর async task অর্ধ-প্যাচড state দেখতে পারে। চলমান server-এ এড়ান।
- কিছু library import-এ standard module patch করে। Dependency কী বদলায় জানুন।

![অ্যানিমেশন: প্রশ্ন ২০. Monkey patching কী, কেন ঝুঁকিপূর্ণ?](../images/anim-bn-sec-07-22.svg)

---

## প্রশ্ন ২১. Python-এ log কীভাবে করবেন?

**ছোট উত্তর:** `print` নয়, `logging` module। Startup-এ একবার configure: level, format, handler। Request ID আর key-value সহ দরকারি event log করুন। Password, token, পূর্ণ secret কখনো নয়।

**উদাহরণ:**
```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
log = logging.getLogger(__name__)

log.info("order paid", extra={"order_id": 42})
```

**বিস্তারিত:**
- Level: DEBUG, INFO, WARNING, ERROR, CRITICAL। অর্থসহ ব্যবহার করুন।
- Container stdout-এ log করবে, যাতে platform সংগ্রহ করে।
- Library logger যোগ করবে, handler app configure করবে।
- `except` block-এ stack trace সহ `log.exception()`।
- JSON log production-এ খোঁজা সহজ। Request আর user ID যোগ করুন।
- File handler-এ rotation দিন, যাতে disk ভরে না যায়।
- `basicConfig()` শুধু একবার, app entry point-এ।

![অ্যানিমেশন: প্রশ্ন ২১. Python-এ log কীভাবে করবেন?](../images/anim-bn-sec-07-23.svg)

---

## প্রশ্ন ২২. list.sort() আর sorted()-এর পার্থক্য, key কীভাবে কাজ করে?

**ছোট উত্তর:** `list.sort()` list-কে জায়গায় sort করে `None` দেয়। `sorted()` নতুন sorted list দেয় আর যেকোনো iterable-এ চলে। `key=` sort করার মান হিসাব করে, item বদলায় না।

**উদাহরণ:**
```python
users = [{"name": "Ana", "age": 30}, {"name": "Bo", "age": 25}]

by_age = sorted(users, key=lambda u: u["age"])
users.sort(key=lambda u: u["name"], reverse=True)
```

**বিস্তারিত:**
- `sorted()` যেকোনো iterable, tuple আর generator সহ।
- Sort স্থির: সমান key-র item আগের ক্রম রাখে।
- কয়েক field-এ tuple key: `key=lambda u: (u["age"], u["name"])`।
- `operator.itemgetter` আর `attrgetter` lambda-র চেয়ে দ্রুত আর পরিষ্কার।
- Key function প্রতি item-এ একবার চলে, সরল রাখুন।
- `reverse=True` উল্টো। দ্বিতীয় sort প্রথমটা মুছে দিলে দুবার sort নয়।
- `int` আর `str`-এর মতো mixed type sort করলে `TypeError`।

![অ্যানিমেশন: প্রশ্ন ২২. list.sort() আর sorted()-এর পার্থক্য, key কীভাবে কাজ করে?](../images/anim-bn-sec-07-24.svg)

---

## প্রশ্ন ২৩. functools.lru_cache দিয়ে function result কীভাবে cache করবেন?

**ছোট উত্তর:** `@lru_cache` argument মান দিয়ে result মনে রাখে, তাই বারবার call তাৎক্ষণিক। Pure, দামি function-এ। Result সময়ের সাথে বদলালে বা cache অনেক ডাটা ধরে রাখলে এড়ান।

**উদাহরণ:**
```python
from functools import lru_cache

@lru_cache(maxsize=1000)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

fib(50)              # fast after warm-up
fib.cache_info()     # hits, misses, size
fib.cache_clear()    # clear between tests
```

**বিস্তারিত:**
- Argument hashable হতে হবে। List আর dict argument ব্যর্থ।
- `@cache` অসীম cache। `lru_cache(maxsize=...)` memory সীমিত করে।
- দীর্ঘজীবী object-এর method `self` সহ cache করবেন না; cache reference ধরে রেখে leak করে।
- Cache এক process-এ। কয়েক worker শেয়ার করে না।
- ডাটা বদলালে `cachetools` বা Redis-এ TTL cache।
- টেস্টে cache পরিষ্কার করুন, যাতে test পরস্পর নির্ভর না করে।
- Async function-এ সরাসরি `lru_cache` নয়। Async-aware cache।

![অ্যানিমেশন: প্রশ্ন ২৩. functools.lru_cache দিয়ে function result কীভাবে cache করবেন?](../images/anim-bn-sec-07-25.svg)

---

## প্রশ্ন ২৪. `__slots__` কী, কখন সাহায্য করে?

**ছোট উত্তর:** `__slots__` class-এর অনুমোদিত attribute নাম তালিকা করে। Per-instance `__dict__` সরায়, তাই অনেক ছোট object কম memory নেয় আর attribute access দ্রুত হতে পারে। নতুন attribute যোগও বন্ধ করে।

**উদাহরণ:**
```python
class Point:
    __slots__ = ("x", "y")

    def __init__(self, x, y):
        self.x = x
        self.y = y

p = Point(1, 2)
# p.z = 3  # AttributeError
```

**বিস্তারিত:**
- `__slots__` ছাড়া প্রতিটি instance একটি dict বহন করে। কোটি object দ্রুত যোগ হয়।
- `__slots__`-এ `__dict__` না থাকলে যেকোনো নতুন attribute যোগ করা যায় না।
- অ-খালি slot সহ দুটি class-এর multiple inheritance conflict করতে পারে।
- Weak reference দরকার হলে slot-এ `"__weakref__"`।
- Python 3.10+-এ `@dataclass(slots=True)`।
- আগে মাপুন। `sys.getsizeof` আর `tracemalloc` আসল লাভ দেখায়।
- সব class-এ slots নয়। অনেক ছোট ডাটা object-এ।

![অ্যানিমেশন: প্রশ্ন ২৪. __slots__ কী, কখন সাহায্য করে?](../images/anim-bn-sec-07-26.svg)

---

## প্রশ্ন ২৫. Pickling কী, কেন সাবধান থাকবেন?

**ছোট উত্তর:** Pickle Python object-কে byte-এ বদলায় আর ফেরায়। Pickle load করলে যেকোনো code চলতে পারে, তাই অবিশ্বস্ত source থেকে কখনো unpickle নয়। API আর শেয়ার ডাটায় JSON। Pickle শুধু বিশ্বস্ত internal cache বা multiprocessing-এ।

**উদাহরণ:**
```python
import pickle

data = pickle.dumps({"user_id": 1, "role": "admin"})
obj = pickle.loads(data)

# NEVER do this with input from a user or the network:
# pickle.loads(untrusted_bytes)
```

**বিস্তারিত:**
- Pickle অনেক Python type সমর্থন করে, কিন্তু Python-specific। অন্য ভাষা পড়তে পারে না।
- দূষিত pickle load-এ function ডাকতে পারে। Executable code ধরে নিন।
- Load-এ class definition importable হতে হবে। Renamed module পুরোনো pickle ভাঙে।
- Lambda আর local class picklable নয়।
- `multiprocessing` argument আর result পাঠাতে pickle ব্যবহার করে। মান সরল রাখুন।
- Public API আর queue-তে JSON, Protobuf, বা Avro সাথে validation।

![অ্যানিমেশন: প্রশ্ন ২৫. Pickling কী, কেন সাবধান থাকবেন?](../images/anim-bn-sec-07-27.svg)

---

## প্রশ্ন ২৬. assert আর raise-এর পার্থক্য?

**ছোট উত্তর:** `assert` developer-এর internal অনুমান দেখে। `-O` দিয়ে চালালে Python assert সরিয়ে দেয়। `raise` আসল error handling, সবসময় চলে। User input, auth check, file check-এ `assert` কখনো নয়।

**উদাহরণ:**
```python
assert len(items) > 0   # internal invariant while developing

if amount < 0:
    raise ValueError("amount must be positive")  # real validation
```

**বিস্তারিত:**
- `python -O script.py` সব `assert` সরায়। Validation check উবে যেত।
- Runtime validation-এ `if ...: raise ValueError(...)`।
- Domain error-এ custom exception, যেমন `InsufficientStock`।
- টেস্টে আর invariant document-এ assert ঠিক।
- Assert-এ message দিন: `assert x > 0, f"x was {x}"`।
- Type checker narrowing-এ assert ব্যবহার করে। Typed code-এ ভালো ব্যবহার।

![অ্যানিমেশন: প্রশ্ন ২৬. assert আর raise-এর পার্থক্য?](../images/anim-bn-sec-07-28.svg)

---

## প্রশ্ন ২৭. সক্রিয় loop-এ itertools কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** `itertools` loop-এর অলস building block দেয়: `islice`, `chain`, `groupby`, `count`, `cycle`, `product`, `combinations`। একবারে একটি item দেয় আর memory কম রাখে।

**উদাহরণ:**
```python
from itertools import islice, chain, groupby, count

evens = islice(count(0, 2), 5)     # 0, 2, 4, 6, 8
all_rows = chain(rows_a, rows_b)

orders = sorted(orders, key=lambda o: o["user_id"])
for user_id, group in groupby(orders, key=lambda o: o["user_id"]):
    print(user_id, list(group))
```

**বিস্তারিত:**
- `groupby` শুধু পাশাপাশি item দল করে। আগে একই key-তে sort করুন।
- `islice` অসীম iterator থেকে প্রথম N item নেয়।
- `chain` কয়েক iterable মেলায়, combined list না বানিয়ে।
- `combinations` আর `permutations` খুব দ্রুত বাড়ে। Input আকার সীমিত করুন।
- অলস iterator একবারই consume করা যায়। আবার iterate দরকার হলে tবেই list।
- Chunk-এ `batched` (Python 3.12+) বা `islice`।

![অ্যানিমেশন: প্রশ্ন ২৭. সক্রিয় loop-এ itertools কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-07-29.svg)

---

## প্রশ্ন ২৮. argparse দিয়ে command-line script কীভাবে লিখবেন?

**ছোট উত্তর:** `argparse` positional আর optional argument পড়ে, type আর choice দেখে, `--help` বানায়। হাতে `sys.argv` না পড়ে `parse_args()`।

**উদাহরণ:**
```python
import argparse

parser = argparse.ArgumentParser(description="Import users")
parser.add_argument("path")
parser.add_argument("--dry-run", action="store_true")
parser.add_argument("--limit", type=int, default=100)
args = parser.parse_args()

print(args.path, args.dry_run, args.limit)
```

**বিস্তারিত:**
- `type=int` বদলায় আর খারাপ মান বাতিল করে।
- `choices=["dev", "prod"]` অনুমোদিত মান সীমিত করে। `required=True` option বাধ্যতামূলক।
- `action="store_true"` boolean flag।
- Subcommand-এ `add_subparsers()`, যেমন `tool import` আর `tool export`।
- Error-এ অ-শূন্য code দিয়ে exit করুন, যাতে script আর cron ব্যর্থতা দেখে।
- Logic `argv=None` নেওয়া function-এ রাখুন, টেস্ট list দিয়ে ডাকতে পারে।
- CLI argument থেকে log-এ secret বা token কখনো নয়।

![অ্যানিমেশন: প্রশ্ন ২৮. argparse দিয়ে command-line script কীভাবে লিখবেন?](../images/anim-bn-sec-07-30.svg)

---

## প্রশ্ন ২৯. `==` আর `is`-এর পার্থক্য?

**ছোট উত্তর:** `==` মান তুলনা করে আর `__eq__` ডাকে। `is` identity দেখে: দুটি নাম একই object-এ pointer করে। `None`, `True`, `False`-এ `is`। মানে `==`।

**উদাহরণ:**
```python
a = [1, 2]
b = [1, 2]
a == b   # True  (same values)
a is b   # False (two separate lists)

c = a
a is c   # True  (same object)

x = None
if x is None:    # correct
    ...
```

**বিস্তারিত:**
- `is` বদলানো যায় না। Class `__eq__` দিয়ে `==` বদলাতে পারে।
- ছোট int আর ছোট string একই object হিসেবে cache হতে পারে। তার উপর নির্ভর করবেন না।
- দুই সমান list আলাদা object। একটি বদলালে অন্য থাকে না।
- `None` দেখতে `x is None` বা `x is not None`। `x == None` নয়।
- `is` দ্রুত, কিন্তু শুধু বলে দুটি নাম একই object কি না।
- Set member আর dict key hash আর `==` ব্যবহার করে, `is` নয়।

![অ্যানিমেশন: প্রশ্ন ২৯. == আর is-এর পার্থক্য?](../images/anim-bn-sec-07-31.svg)

---

## প্রশ্ন ৩০. `=` আর `==`-এর পার্থক্য?

**ছোট উত্তর:** `=` নামে মান রাখে। `==` দুটি মান তুলনা করে `True` বা `False` দেয়। Python-এ `if`-এর ভেতরে একক `=` syntax error।

**উদাহরণ:**
```python
a = 5             # assignment
print(a == 5)     # True  (comparison)
print(a == 6)     # False

if (n := len(items)) > 10:   # := assigns inside an expression (3.8+)
    print("many items:", n)
```

**বিস্তারিত:**
- Python `if a = 5:` অনুমোদন করে না। C বা JavaScript-এর মতো নয়, `SyntaxError`।
- `a = b = 0` দুটি নাম একই object-এ pointer করে। List হলে দুটি নাম শেয়ার করে।
- Built-in type-এ `==` bool দেয়। Custom `__eq__` অন্য কিছু দিতে পারে, কঠোর bool দরকারে `bool(...)`।
- `!=` মানে "সমান নয়"।
- `:=` (walrus operator) expression-এ assign করে, একবার হিসাব করে test করা যায়।
- "সমান" বোঝাতে `=` লিখবেন না। সেটি assign করে।

![অ্যানিমেশন: প্রশ্ন ৩০. = আর ==-এর পার্থক্য?](../images/anim-bn-sec-07-32.svg)

---

## প্রশ্ন ৩১. Shallow copy আর deep copy-র পার্থক্য?

**ছোট উত্তর:** Shallow copy নতুন বাইরের container বানায়, কিন্তু nested object শেয়ার থাকে। Deep copy container আর সব nested object কপি করে। Nested item বদলাতে হলে `copy.deepcopy()`।

**উদাহরণ:**
```python
import copy

a = {"tags": ["python"]}
shallow = a.copy()         # or copy.copy(a)
deep = copy.deepcopy(a)

a["tags"].append("django")
print(shallow["tags"])   # ['python', 'django']  shared list
print(deep["tags"])      # ['python']            separate list
```

**বিস্তারিত:**
- `list(x)`, `x[:]`, `dict(x)`, আর `x.copy()` shallow।
- String, int-এর মতো immutable item-এ deep copy লাগে না। শেয়ার করা নিরাপদ।
- `deepcopy` ধীর আর বড় object-এ বেশি memory।
- `deepcopy` memo table দিয়ে circular reference সামলায়।
- Class `__copy__` আর `__deepcopy__` দিয়ে আচরণ নিয়ন্ত্রণ করে।
- শেয়ার করা config-এর ভালো সমাধান প্রায়ই একেবারে না বদলানো।

![অ্যানিমেশন: প্রশ্ন ৩১. Shallow copy আর deep copy-র পার্থক্য?](../images/anim-bn-sec-07-33.svg)

---

## প্রশ্ন ৩২. `isinstance()` আর `type()`-এর পার্থক্য?

**ছোট উত্তর:** `isinstance(obj, Base)` type আর সব base class দেখে, তাই inheritance-এ কাজ করে। `type(obj) is Base` শুধু ঠিক class দেখে। সাধারণ check-এ `isinstance()`। ঠিক একটি class মেলাতে হলে `type()`।

**উদাহরণ:**
```python
class Animal: ...
class Dog(Animal): ...

d = Dog()
isinstance(d, Animal)     # True  (inheritance)
type(d) is Animal         # False (exact class)
type(d) is Dog            # True
```

**বিস্তারিত:**
- কয়েক type-এ tuple দিন: `isinstance(x, (int, float))`।
- `isinstance` abstract base class-এও চলে, যেমন `collections.abc.Mapping`।
- `type()` কঠোর check-এ। যেমন `isinstance(True, int)` `True`, কারণ `bool` `int`-এর subclass।
- `isinstance` metaclass-এর `__instancecheck__` মেনে চলে। Framework virtual subclass-এ ব্যবহার করে।
- Type-এ লম্বা `if/elif` chain এড়ান। Polymorphism বা `functools.singledispatch`।
- `None`-এ `x is None`, type check নয়।

![অ্যানিমেশন: প্রশ্ন ৩২. isinstance() আর type()-এর পার্থক্য?](../images/anim-bn-sec-07-34.svg)

---

## প্রশ্ন ৩৩. `json.loads()` আর `json.load()`-এর পার্থক্য?

**ছোট উত্তর:** `json.loads()` string বা bytes থেকে JSON পড়ে। `json.load()` file object থেকে পড়ে। আউটপুট জোড়া একই: `dumps()` string দেয়, `dump()` file-এ লেখে।

**উদাহরণ:**
```python
import json

data = json.loads('{"name": "Ravi", "age": 30}')  # from a string

with open("data.json", encoding="utf-8") as f:
    data = json.load(f)                              # from a file

text = json.dumps(data, indent=2)                    # to a string
with open("out.json", "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)                     # to a file
```

**বিস্তারিত:**
- "s" মানে "string": `loads` আর `dumps`। "s" নেই মানে file-like object: `load` আর `dump`।
- JSON ফাইল খুলতে সবসময় `encoding="utf-8"`।
- খারাপ JSON `json.JSONDecodeError` দেয়, যা `ValueError`-র subclass।
- `ensure_ascii=False` বাংলা আর অন্য non-English টেক্সট পড়ার মতো রাখে।
- JSON-এ `datetime`, `set`, `tuple`, `bytes` নেই। আগে বদলান।
- খুব বড় JSON ফাইল `ijson`-এর মতো library দিয়ে stream করুন।
- Web API-তে হাতে `dumps` না ডেকে framework-এর JSON response দিন।

![অ্যানিমেশন: প্রশ্ন ৩৩. json.loads() আর json.load()-এর পার্থক্য?](../images/anim-bn-sec-07-35.svg)

---

## প্রশ্ন ৩৪. `if x:` আর `if x is not None:`-এর পার্থক্য?

**ছোট উত্তর:** `if x:` truthiness দেখে। `None`, `False`, `0`, `""`, `[]`, `{}`, `set()`-এ false। `if x is not None:` শুধু `None` দেখে। `0` বা `""` বৈধ হলে স্পষ্ট check।

**উদাহরণ:**
```python
def set_limit(limit):
    if limit is not None:      # 0 is a valid limit
        print("limit =", limit)
    if limit:                  # skips 0
        print("truthy")

set_limit(0)                   # prints: limit = 0
```

**বিস্তারিত:**
- Optional মানে `is not None` নিরাপদ check।
- "খালি" আর "অনুপস্থিত" একই অর্থ হলে `if items:` ঠিক।
- Class `__bool__` বা `__len__` দিয়ে truthiness বদলাতে পারে।
- "দেওয়া হয়নি"-তে `None`, "দেওয়া কিন্তু খালি"-তে `[]`। আলাদা অর্থে আলাদা check।
- Type checker `is not None`-এ narrow করে, truthiness-এ নাও করতে পারে।
- `x == None` নয়। `x is None`।

![অ্যানিমেশন: প্রশ্ন ৩৪. if x: আর if x is not None:-এর পার্থক্য?](../images/anim-bn-sec-07-36.svg)

---

## প্রশ্ন ৩৫. Cyclic GC generation কীভাবে ব্যবহার করে, কখন tune করবেন?

**ছোট উত্তর:** CPython reference counting দিয়ে বেশিরভাগ object সাথে সাথে মুক্ত করে। Reference cycle-এর জন্য cyclic collector তিন generation-এ object দেখে: নতুন object ঘন ঘন, পুরোনো কম। বেশিরভাগ অ্যাপে tune লাগে না। লম্বা service-এ pause বা memory বাড়া কমাতে কখনো tune।

**উদাহরণ:**
```python
import gc

print(gc.get_threshold())   # (700, 10, 10) by default
print(gc.get_count())       # current counts per generation

gc.collect()                # full collection now
gc.freeze()                 # move startup objects out of future scans (3.7+)
```

**বিস্তারিত:**
- Refcount শূন্য হলে object মুক্ত। Cycle (দুটি object একে অন্যকে pointer) মুক্ত করতে পারে না।
- Threshold 0 (700) ছাড়ালে generation 0 scan হয়। বেঁচে যাওয়া object generation 1, পরে 2-এ যায়।
- `gc.collect()` কত unreachable object মুক্ত করল ফেরত দেয়।
- Startup-এ ডাটা লোডের পরে `gc.freeze()` সেই object scan থেকে সরায়, তাই কম scan।
- কিছু টিম ছোট, allocation-ভারী hot path-এ `gc.disable()`, পরে `gc.enable()`। গতি বাড়তে পারে, memory-ও বাড়তে পারে। আগে মাপুন।
- `__del__` সহ object collection দেরি করতে পারে। Cleanup-এ `__del__` এড়ান। `with` block।
- `gc.get_stats()` আর `tracemalloc`/`py-spy` দিয়ে pause আর count দেখুন।

![অ্যানিমেশন: প্রশ্ন ৩৫. Cyclic GC generation কীভাবে ব্যবহার করে, কখন tune করবেন?](../images/anim-bn-sec-07-37.svg)

---

## প্রশ্ন ৩৬. `__init__` আর `__new__`-এর পার্থক্য?

**ছোট উত্তর:** `__new__` instance বানায়। `__init__` তৈরি হওয়ার পরে সাজায়। `__new__` override প্রায়ই লাগে না। Immutable type (`int`, `str`, `tuple`) subclass করলে বা বিদ্যমান instance ফেরত দিতে চাইলে।

**উদাহরণ:**
```python
class User:
    def __new__(cls, *args, **kwargs):
        print('creating the object')
        return super().__new__(cls)

    def __init__(self, name):
        print('setting up the object')
        self.name = name

u = User('Ravi')
# creating the object
# setting up the object
```

**বিস্তারিত:**
- `__new__` কার্যত static method। `cls` নেয় আর instance দেয়।
- `__init__` instance নেয় আর `None` দেয়। অন্য কিছু দিলে `TypeError`।
- `__new__` `cls`-এর instance নয় এমন object দিলে `__init__` চলে না।
- প্রতি class call-এ `__init__` চলে। `__new__` cache করে একই instance দিতে পারে, যেমন singleton।
- Immutable subclass-এ মান `__new__`-এ সেট করুন: `return super().__new__(cls, value)`।
- `__new__` সরল রাখুন। বেশিরভাগ logic `__init__` বা factory classmethod-এ।

![অ্যানিমেশন: প্রশ্ন ৩৬. __init__ আর __new__-এর পার্থক্য?](../images/anim-bn-sec-07-38.svg)

---

## প্রশ্ন ৩৭. `__eq__` আর `__hash__` dict key আর set-এ একসাথে কীভাবে কাজ করে?

**ছোট উত্তর:** `__eq__` ঠিক করে দুটি object সমান কি না। `__hash__` integer hash দেয় যা dict আর set bucket খুঁজতে ব্যবহার করে। সমান object-এর hash একই হতে হবে। Dict key বা set item hash collection-এ থাকাকালে বদলানো যাবে না।

**উদাহরণ:**
```python
class UserKey:
    __slots__ = ('id',)

    def __init__(self, id):
        self.id = id

    def __eq__(self, other):
        return isinstance(other, UserKey) and self.id == other.id

    def __hash__(self):
        return hash(self.id)

seen = {UserKey(1)}
print(UserKey(1) in seen)   # True
```

**বিস্তারিত:**
- `__eq__` define করে `__hash__` না করলে Python `__hash__ = None` করে, object hashable নয়।
- Hash collision ঠিক। Dict bucket-এ equality দেখে। অনেক collision lookup ধীর করে।
- Value-based equality-তে `id(obj)` hash কখনো নয়।
- Field equality প্রভাবিত করে এমন mutable object dict key নয়।
- `dataclass(frozen=True)` বিনামূল্যে `__eq__` আর `__hash__` দেয়। Mutable dataclass hashable নয়।
- অজানা type-এ `__eq__` থেকে `NotImplemented` ফেরত দিন, যাতে Python অন্য দিক চেষ্টা করে।
- String hash process জুড়ে randomized। `hash()` মান store করবেন না।

![অ্যানিমেশন: প্রশ্ন ৩৭. __eq__ আর __hash__ dict key আর set-এ একসাথে কীভাবে কাজ করে?](../images/anim-bn-sec-07-39.svg)

---

## প্রশ্ন ৩৮. Weak reference (`weakref`) কী, কখন ব্যবহার করবেন?

**ছোট উত্তর:** Weak reference object-কে garbage collection থেকে আটকায় না। কোনো strong reference না থাকলে object মুক্ত হয় আর weak reference `None` দেয়। Cache, observer, back-link-এ যেখানে object জীবিত রাখা উচিত নয়।

**উদাহরণ:**
```python
import weakref

class Item: ...

item = Item()
ref = weakref.ref(item)
print(ref())    # the object
del item
print(ref())    # None

cache = weakref.WeakValueDictionary()
cache['x'] = Item()
# the entry disappears when nothing else holds the object
```

**বিস্তারিত:**
- সাধারণ reference object জীবিত রাখে। Weak reference refcount বাড়ায় না।
- `WeakKeyDictionary` আর `WeakValueDictionary` key বা value মুক্ত হলে entry সরায়।
- `weakref.finalize(obj, fn)` object collected হলে cleanup চালায়। `__del__`-এর চেয়ে নিরাপদ।
- সব object weak reference সমর্থন করে না। `int`, `str`, `tuple` করে না। Class-এ `__slots__`-এ `__weakref__` লাগে।
- Instance cache-এ ভালো: instance key, হিসাব করা মান value।
- Cleanup timing-এ ভরসা করবেন না। GC যেকোনো সময় চলতে পারে।
- Cache-এ weak reference memory কমায়, কিন্তু মান হারাতে পারে। গুরুত্বপূর্ণ ডাটায় `lru_cache` limit।

![অ্যানিমেশন: প্রশ্ন ৩৮. Weak reference (weakref) কী, কখন ব্যবহার করবেন?](../images/anim-bn-sec-07-40.svg)

---

## প্রশ্ন ৩৯. `__call__` কী, callable object কীভাবে কাজ করে?

**ছোট উত্তর:** `__call__` method থাকা object function-এর মতো ডাকা যায়। এতে object-এ state রেখে callback হিসেবে ব্যবহার করা যায়। Function-এ configuration বা call-এর মধ্যে স্মৃতি দরকার হলে।

**উদাহরণ:**
```python
class Multiplier:
    def __init__(self, factor):
        self.factor = factor
        self.calls = 0

    def __call__(self, value):
        self.calls += 1
        return value * self.factor

double = Multiplier(2)
print(double(5))         # 10
print(double.calls)      # 1
print(callable(double))  # True
```

**বিস্তারিত:**
- Type-এ `__call__` থাকলে `callable(obj)` `True`।
- Class-ও callable। Class ডাকলে `__new__` তারপর `__init__`।
- Function, method, class, callable object সব callback হিসেবে চলে।
- `__call__` সহ object closure বা `functools.partial` ছাড়াই configuration ধরতে পারে।
- ডিফল্টে object callable বানাবেন না। Code কী করে লুকাতে পারে। স্পষ্ট method নাম প্রায়ই ভালো।
- ছোট ক্ষেত্রে `functools.partial` আর closure সরল। আসল state আর test-এ callable class।
- Type hint-এ `typing.Callable[[int], int]` বা `__call__` সহ `Protocol`।

![অ্যানিমেশন: প্রশ্ন ৩৯. __call__ কী, callable object কীভাবে কাজ করে?](../images/anim-bn-sec-07-41.svg)

---

## প্রশ্ন ৪০. `functools.partial` কী, কখন lambda-র চেয়ে ভালো?

**ছোট উত্তর:** `partial(fn, ...)` কিছু argument স্থির করা নতুন function বানায়। Callback-এ lambda-র চেয়ে পরিষ্কার আর মূল function-এর নাম-ডক রাখে। স্থির argument ছাড়া ছোট expression-এ lambda।

**উদাহরণ:**
```python
from functools import partial

def request(url, method='GET', timeout=5):
    ...

get = partial(request, method='GET')
slow_get = partial(request, timeout=30)
get('https://api.example.com/users')
```

**বিস্তারিত:**
- `partial` positional আর keyword argument স্থির করে। নতুন argument স্থিরগুলোর পরে যোগ হয়।
- `map`, `sorted(key=...)`, বাড়তি argument নেওয়া callback-এ কাজে লাগে।
- এক লাইনের expression-এ lambda ঠিক, যেমন `key=lambda u: u['age']`।
- Lambda picklable নয়। Top-level function সহ `partial` picklable, multiprocessing-এ দরকারি।
- `partial` wrapped function-এর reference রাখে। লম্বা handler-এ request ডাটা ধরতে ব্যবহার করবেন না।
- `partial` function ডাকে না। Result ডাকবেন।
- মান হিসাব বা local state লাগলে closure ভালো।

![অ্যানিমেশন: প্রশ্ন ৪০. functools.partial কী, কখন lambda-র চেয়ে ভালো?](../images/anim-bn-sec-07-42.svg)

---

## প্রশ্ন ৪১. Counter, defaultdict, deque আর OrderedDict কী কাজে?

**ছোট উত্তর:** `Counter` item গোনে। `defaultdict` অনুপস্থিত key-তে default মান বানায়। `deque` দ্রুত queue বা stack, দুই প্রান্তে O(1) append/pop। `OrderedDict` ক্রম-নির্দিষ্ট method সহ dict, শেষ ব্যবহৃত ক্রম মনে রাখে।

**উদাহরণ:**
```python
from collections import Counter, defaultdict, deque

counts = Counter(['a', 'b', 'a'])
print(counts.most_common(1))     # [('a', 2)]

by_city = defaultdict(list)
by_city['Dhaka'].append('Ravi')  # no KeyError

queue = deque([1, 2])
queue.append(3)      # right side
queue.popleft()      # left side -> 1
```

**বিস্তারিত:**
- `Counter` যোগ-বিয়োগ, `update()`, `most_common()` সমর্থন করে।
- সরল counter চাইলে `defaultdict(int)`।
- ব্যর্থ হওয়া উচিত lookup-এ `defaultdict` নয়। Missing key বাগ হলে সাধারণ dict।
- `list.pop(0)` O(n)। Queue আর sliding window-এ `deque`।
- `deque(maxlen=3)` শুধু নতুন item রাখে। ছোট history-তে ভালো।
- Python 3.7+ সাধারণ `dict` insertion order রাখে। `OrderedDict`-এ `move_to_end()` আর `popitem(last=False)`, ছোট LRU cache-এ সাহায্য করে।
- `Counter` key hashable হতে হবে। Nested list ব্যর্থ।

![অ্যানিমেশন: প্রশ্ন ৪১. Counter, defaultdict, deque আর OrderedDict কী কাজে?](../images/anim-bn-sec-07-43.svg)

---

## প্রশ্ন ৪২. Pydantic দিয়ে external ডাটা validate কীভাবে, dataclass থেকে আলাদা কী?

**ছোট উত্তর:** Pydantic runtime-এ input validate আর বদলায় আর পরিষ্কার error দেয়। Dataclass শুধু field আর type hint দল করে; দেখে না। API, config, message boundary-তে Pydantic। বিশ্বস্ত internal ডাটায় dataclass।

**উদাহরণ:**
```python
from pydantic import BaseModel, Field, ValidationError

class User(BaseModel):
    name: str
    age: int = Field(ge=0, le=120)

try:
    user = User(name='Ravi', age='30')   # '30' becomes 30
    print(user.age)                      # 30
    User(name='Ravi', age=-1)            # ValidationError
except ValidationError as e:
    print(e.errors())
```

**বিস্তারিত:**
- Pydantic v2 type দেখে Rust-backed core-এ, তাই দ্রুত।
- Nested model, list, default, `field_validator` দিয়ে custom check সমর্থন করে।
- `model_dump()` model-কে dict করে। `model_validate()` dict থেকে পড়ে।
- Dataclass হালকা আর runtime library লাগে না। Internal domain object আর test ডাটায়।
- Pydantic authorization বা database constraint বদলায় না। প্রতি trust boundary-তে আবার validate।
- FastAPI-তে request body আর query param স্বয়ংক্রিয়ভাবে Pydantic ব্যবহার করে।
- Input model-এ `Any` field এড়ান। কাজের check বাদ পড়ে।

![অ্যানিমেশন: প্রশ্ন ৪২. Pydantic দিয়ে external ডাটা validate কীভাবে, dataclass থেকে আলাদা কী](../images/anim-bn-sec-07-44.svg)

---

## প্রশ্ন ৪৩. pytest fixture আর parametrized test কীভাবে লিখবেন?

**ছোট উত্তর:** Fixture test-এর জন্য ডাটা বা resource তৈরি করে। pytest নাম দিয়ে inject করে আর test-এর পরে cleanup করে। `@pytest.mark.parametrize` একই test কয়েক input-এ চালায়। Fixture ছোট রাখুন আর অনেক ফাইল ব্যবহার করলে `conftest.py`-এ।

**উদাহরণ:**
```python
import pytest

@pytest.fixture
def user():
    return {'name': 'Ravi', 'role': 'admin'}

@pytest.mark.parametrize('role,allowed', [
    ('admin', True),
    ('guest', False),
])
def test_can_edit(user, role, allowed):
    user['role'] = role
    assert (role == 'admin') is allowed
```

**বিস্তারিত:**
- Fixture-এ `yield` test-এর পরে teardown চালায়। ফাইল, server, database row-এ।
- Scope: `function` (ডিফল্ট), `class`, `module`, `session`। Session fixture একবার তৈরি হয়ে শেয়ার হয়।
- `conftest.py` শেয়ার করা fixture রাখে। অন্য test ফাইল থেকে fixture import করবেন না।
- `@pytest.mark.parametrize` প্রতি case আলাদা test হিসেবে দেখায়, নিজের ফলসহ।
- Temp ফাইলে `tmp_path`, env var-এ `monkeypatch.setenv`।
- ধীর test-এ `@pytest.mark.slow`, দ্রুত local run-এ skip।
- Test নাম behavior বলবে, যেমন `test_rejects_negative_amount`।

![অ্যানিমেশন: প্রশ্ন ৪৩. pytest fixture আর parametrized test কীভাবে লিখবেন?](../images/anim-bn-sec-07-45.svg)

---

## প্রশ্ন ৪৪. টেস্টে dependency isolate করতে unittest.mock কীভাবে?

**ছোট উত্তর:** Email sender, payment client, HTTP call-এর মতো external dependency বদলাতে `Mock`। `patch` test-এর সময় attribute বদলে পরে ফেরায়। নাম যেখানে ব্যবহৃত সেখানে patch করুন, যেখানে define সেখানে নয়। Dependency কীভাবে ডাকা হলো assert করুন।

**উদাহরণ:**
```python
from unittest.mock import patch

def register(email, send):
    send(email, 'Welcome')
    return 'ok'

def test_register_sends_email():
    with patch('__main__.send') as fake_send:
        assert register('a@b.com', fake_send) == 'ok'
        fake_send.assert_called_once_with('a@b.com', 'Welcome')
```

**বিস্তারিত:**
- যেখানে code নাম খোঁজে সেখানে patch করুন। `app/service.py`-এ `from app.mail import send` থাকলে `app.service.send` patch করুন।
- `Mock` যেকোনো call নেয় আর record করে। `spec=` আসল object-এর attribute-এ সীমিত করে, তাই typo ব্যর্থ।
- `MagicMock` `__enter__`, `__len__`-এর মতো magic method সমর্থন করে।
- আচরণ নিয়ন্ত্রণে `return_value` বা `side_effect` (ফলের list বা exception)।
- `assert_called_once_with`, `assert_not_called`, `call_args_list` আচরণ দেখে।
- জটিল collaborator-এ in-memory fake ভালো। Mock test-কে implementation detail-এ বাঁধে।
- Built-in বা `datetime` চওড়াভাবে patch করবেন না। ছোট wrapper বা clock inject করুন।

![অ্যানিমেশন: প্রশ্ন ৪৪. টেস্টে dependency isolate করতে unittest.mock কীভাবে?](../images/anim-bn-sec-07-46.svg)

---

## প্রশ্ন ৪৫. subprocess দিয়ে external command নিরাপদে কীভাবে চালাবেন?

**ছোট উত্তর:** Argument-এর list সহ `subprocess.run()`, `shell=False` (ডিফল্ট)। অবিশ্বস্ত input shell command string-এ জুড়বেন না। Timeout দিন, return code দেখুন, output ধরুন। শুধু বিশ্বস্ত স্থির command-এ shell feature দরকার হলে `shell=True`।

**উদাহরণ:**
```python
import subprocess

result = subprocess.run(
    ['ping', '-c', '1', 'example.com'],
    capture_output=True,
    text=True,
    timeout=5,
)
if result.returncode != 0:
    print('failed:', result.stderr)
print(result.stdout)
```

**বিস্তারিত:**
- List argumentে কোনো shell input parse করে না। Space আর `;` argument-এর অংশ থাকে। Command injection ঠেকায়।
- ইউজার input সহ `shell=True` গুরুতর security ঝুঁকি। এড়ান।
- `timeout=` `subprocess.TimeoutExpired` তোলে। Child চলতে পারে, ধরতেন তারপর kill করুন।
- `check=True` অ-শূন্য exit-এ `CalledProcessError` তোলে।
- `text=True` output টেক্সট decode করে। না দিলে bytes।
- Streaming বা দীর্ঘ process-এ তবেই `subprocess.Popen`। পূর্ণ pipe-এ deadlock এড়াতে `communicate()`।
- Secret environment বা file দিয়ে দিন, দৃশ্যমান command argument-এ নয়।

![অ্যানিমেশন: প্রশ্ন ৪৫. subprocess দিয়ে external command নিরাপদে কীভাবে চালাবেন?](../images/anim-bn-sec-07-47.svg)

---

## প্রশ্ন ৪৬. `re` দিয়ে পরিষ্কার আর নিরাপদ regex কীভাবে লিখবেন?

**ছোট উত্তর:** Pattern-এ raw string (`r'...'`)। অনেকবার ব্যবহার করলে একবার compile। সঠিক function: `match` শুরুতে anchor করে, `search` যেকোনো জায়গায় খোঁজে, `fullmatch` পুরো string মেলাতে হবে। পড়ার মতো code-এ group-এ নাম দিন।

**উদাহরণ:**
```python
import re

DATE = re.compile(r'(?P<year>\d{4})-(?P<month>\d{2})-(?P<day>\d{2})')
m = DATE.fullmatch('2026-12-17')
if m:
    print(m.group('year'), m.group('month'), m.group('day'))

print(re.findall(r'\d+', 'a1 b22'))   # ['1', '22']
```

**বিস্তারিত:**
- `re.match` শুরুতে anchor করে। `re.search` প্রথম ম্যাচ খোঁজে। পুরো input validate-এ `fullmatch` সেরা।
- `findall` string বা tuple দেয়। `finditer` অবস্থান আর group সহ match object দেয়।
- সবসময় raw string: `r'\d+'`, `'\\d+'` নয়।
- অবিশ্বস্ত টেক্সট pattern-এ বসানোর আগে `re.escape()`।
- Catastrophic backtracking এড়ান: `(a+)+`-র মতো nested quantifier বড় input-এ ঝুলতে পারে। সরল pattern আর length limit।
- Input-এ length আর limit validate করুন। Security সিদ্ধান্তে HTML, JSON, email parse-এ regex নয়।
- `re.VERBOSE` জটিল pattern comment সহ কয়েক লাইনে ভাগ করে।

![অ্যানিমেশন: প্রশ্ন ৪৬. re দিয়ে পরিষ্কার আর নিরাপদ regex কীভাবে লিখবেন?](../images/anim-bn-sec-07-48.svg)

---

## প্রশ্ন ৪৭. অনেক string-এ `"".join()` `+`-এর চেয়ে দ্রুত কেন?

**ছোট উত্তর:** String immutable, তাই প্রতিটি `+` নতুন string বানায় আর দুটি অংশ কপি করে। `"".join(parts)` মোট আকার একবার মাপে আর প্রতিটি অংশ একবার কপি করে। অনেক string-এর loop-এ `join` অনেক দ্রুত আর কম memory।

**উদাহরণ:**
```python
names = ['a', 'b', 'c']

# O(n^2) copying for many items
out = ''
for name in names:
    out += name

# O(n), one allocation
out = ''.join(names)
```

**বিস্তারিত:**
- প্রতিটি `out += name` নতুন string বানায়। খরচ `out`-এর দৈর্ঘ্যের সাথে বাড়ে, তাই loop quadratic।
- CPython কিছু in-place append-এ ছোট optimization করে, কিন্তু তার উপর নির্ভর করবেন না। `join` predictable।
- `join` string-এর list চায়। আগে সংখ্যা বদলান: `','.join(str(x) for x in ids)`।
- শুধু concatenation নয় এমন output-এ `io.StringIO` আর loop-এ `write()`।
- Bytes-এ `b''.join(parts)` একই লাভ। Buffer-এ string `join` নয়।
- বড় list-এ একই নিয়ম অন্য ভাষাতেও।

![অ্যানিমেশন: প্রশ্ন ৪৭. অনেক string-এ "".join() +-এর চেয়ে দ্রুত কেন?](../images/anim-bn-sec-07-49.svg)

---

## প্রশ্ন ৪৮. contextvars কী, threading.local থেকে আলাদা কী?

**ছোট উত্তর:** `contextvars.ContextVar` বর্তমান execution context-এর মান রাখে। প্রতি request আর প্রতি asyncio task নিজের মান দেখে। `threading.local` প্রতি thread-এ মান রাখে, তাই asyncio-তে এক thread শেয়ার করা task আলাদা রাখে না।

**উদাহরণ:**
```python
import asyncio
from contextvars import ContextVar

request_id = ContextVar('request_id', default='none')

def handle():
    print(request_id.get())

request_id.set('req-123')   # set for this context
handle()                    # req-123

# a new task copies the context at creation
task = asyncio.create_task(handle())
```

**বিস্তারিত:**
- প্রতিটি asyncio task বর্তমান context-এর কপি দিয়ে শুরু। Child task caller-এর মান পায়।
- `ContextVar.set()` token দেয়। `finally`-এ `reset(token)` দিয়ে পুরোনো মান ফেরান।
- Middleware প্রতি request-এ একবার request id বা current user সেট করে। Logging তখন argument না পাঠিয়ে যেকোনো জায়গা থেকে পড়ে।
- `threading.local` ক্লাসিক thread-per-request server-এ মানায়। asyncio-তে অনেক task এক thread শেয়ার করে, তাই মান leak করে।
- Child task-এর ভেতরের পরিবর্তন parent context-এ ফেরে না।
- Global config-এ contextvars নয়। Per-request আর per-task ডাটায়।
- Django আর Flask-এ request object বা `ContextVar` সেট করা middleware। Raw request object background কাজে পাঠাবেন না।

![অ্যানিমেশন: প্রশ্ন ৪৮. contextvars কী, threading.local থেকে আলাদা কী?](../images/anim-bn-sec-07-50.svg)

---

## প্রশ্ন ৪৯. State আর constant-এ Enum কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** `Enum` নির্দিষ্ট নামযুক্ত মানের সেট ঠিক করে। State, role, status-এ কাঁচা string-এর বদলে ব্যবহার করুন। Typo ঠেকায় আর অনুমোদিত মান সীমিত করে। DB আর JSON-এ রাখা মানের জন্য `StrEnum` ভালো।

**উদাহরণ:**
```python
from enum import StrEnum

class OrderStatus(StrEnum):
    NEW = 'new'
    PAID = 'paid'
    SHIPPED = 'shipped'

def ship(order):
    if order.status != OrderStatus.PAID:
        raise ValueError(f'cannot ship from {order.status}')
    order.status = OrderStatus.SHIPPED

print(OrderStatus.PAID == 'paid')   # True (StrEnum)
print(list(OrderStatus))            # all members
```

**বিস্তারিত:**
- Enum member singleton। `Status.PAID is Status.PAID` সবসময় true।
- `StrEnum` আর `IntEnum` মানের সাথে সমান তুলনা হয়, JSON আর SQL-এ সাহায্য করে।
- Form বা API-র choice বানাতে `list(Status)` iterate করুন।
- মান নিজে গুরুত্বপূর্ণ না হলে `auto()` স্বয়ংক্রিয়ভাবে মান দেয়।
- DB-তে মান store করলে member নাম হেলাফেলা বদলাবেন না। Migration plan রাখুন।
- অনুমতিতে bitwise combination-এ `IntFlag` আর `Flag`।
- Input validate করতে `OrderStatus(value)` ধরে `ValueError` ধরুন।

![অ্যানিমেশন: প্রশ্ন ৪৯. State আর constant-এ Enum কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-07-51.svg)

---

## প্রশ্ন ৫০. Cleanup-এ `del obj`, `__del__` আর `with` block-এর পার্থক্য?

**ছোট উত্তর:** `del obj` নাম সরিয়ে refcount কমায়। Object সাথে সাথে বা পরে মুক্ত হতে পারে, অন্য reference থাকলে একেবারেই নয়। `__del__` finalizer, object collected হলে চলে; নিজে ডাকবেন না। `with` block জ্ঞাত সময়ে cleanup চালায়, error হলেও।

**উদাহরণ:**
```python
with open('data.txt', encoding='utf-8') as f:
    data = f.read()
# the file is closed here, at a known point

f = open('other.txt', encoding='utf-8')
del f        # drops this name only; close time depends on GC
# never call f.__del__() by hand
```

**বিস্তারিত:**
- File, lock, connection-এ `with` (context manager)। Block শেষে cleanup।
- `del name` শুধু একটি reference মুছে। অন্য reference object জীবিত রাখে।
- CPython শেষ reference যাওয়ার পরে প্রায়ই object মুক্ত করে, কিন্তু সেটি implementation detail। অন্য Python implementation-এ নির্ভর করবেন না।
- `__del__` shutdown-এ, GC pass-এ, বা কখনোই চলতে পারে। Global না থাকলে ব্যর্থও হতে পারে।
- GC timing-এ নির্ভর করবে না এমন cleanup-এ `weakref.finalize` বা `contextlib.ExitStack`।
- নিজের resource-এ `__enter__`/`__exit__` (বা `@contextmanager`)।
- Payment flush-এর মতো গুরুত্বপূর্ণ cleanup `__del__`-এ নয়।

![অ্যানিমেশন: প্রশ্ন ৫০. Cleanup-এ del obj, __del__ আর with block-এর পার্থক্য?](../images/anim-bn-sec-07-52.svg)

---

## দ্রুত রিভিশন: Python-এর সেরা ১০ প্রশ্ন

1. GIL আর কখন গুরুত্বপূর্ণ
2. asyncio বনাম thread বনাম process
3. Mutable default আর late binding
4. Generator আর অলস হিসাব
5. Context manager আর exception-এ cleanup
6. Reference counting বনাম cyclic GC, leak diagnosis
7. Type hint বনাম runtime validation
8. `functools.wraps` সহ decorator
9. MRO আর `super()`
10. ধীর বা থেমে যাওয়া service profile

![অ্যানিমেশন: দ্রুত রিভিশন: Python-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-07-53.svg)
