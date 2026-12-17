# 7. Python for Senior Roles

![Python concurrency: threads, asyncio, processes](images/python-gil.png)

**Animation** (it loops by itself): threads share one CPU core and run CPU tasks one at a time. Processes run CPU tasks in parallel on many cores.

![Animated: GIL, threads, asyncio, and processes](images/anim-python-concurrency.svg)

## In simple words

- Python runs one line of code at a time in one process. That lock is the **GIL**.
- Waiting for network or disk? Use **threads** or **asyncio**.
- Heavy math or data work? Use **processes**, or a fast library like NumPy.
- Small rules stop big bugs: no mutable default arguments, close files with `with`, use type hints.
- Measure first. Fix the slow part. Measure again.

**Watch free videos:**
- [Python GIL explained](https://www.youtube.com/results?search_query=python+gil+explained)
- [Python asyncio for beginners](https://www.youtube.com/results?search_query=python+asyncio+tutorial)
- [Python garbage collection explained](https://www.youtube.com/results?search_query=python+garbage+collection+explained)

![Animated: In simple words](images/anim-sec-07-1.svg)

---

## Easy example: Fetch three web pages in Python

**Short answer:** You need three pages from the network. Do not wait in a line. Ask for all three at the same time.

**Step-by-step flow:**
1. Define an async function that fetches one URL with `httpx.AsyncClient`.
2. Start all three calls together with `asyncio.gather(...)`.
3. Each call sends its request, then waits on the network.
4. While one call waits, the other two also send and wait.
5. All replies arrive in the same order in about 1 second.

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

![Animated flow: fetching three web pages at the same time](images/anim-easy-07.svg)

**Why it works:**
- One by one: 3 requests × 1 second = 3 seconds.
- Together: about 1 second, the time of the slowest request.
- Use `httpx` or `aiohttp` for async calls. `requests` blocks the event loop.
- In an interview: "This is I/O-bound work, so I run the calls concurrently. CPU-bound work needs processes."

![Animated: Easy example: Fetch three web pages in Python](images/anim-sec-07-16.svg)

---

## Q1. What is the GIL, and how does it affect concurrency?

**Short answer:** The Global Interpreter Lock lets only one thread run Python bytecode at a time. Threads are good for I/O-bound work because the lock is released during I/O. CPU-bound work needs multiprocessing or native code that releases the lock.

**Deep dive:**
- The GIL protects CPython's internal objects (reference counts, dicts). It is an implementation detail of CPython, not a language rule.
- A thread switch happens after a bytecode interval (`sys.getswitchinterval()`, default 5 ms). A long C call that does not release the GIL blocks all threads.
- Threads fit I/O: HTTP calls, DB queries, file reads. Each blocked thread releases the GIL while it waits on the OS.
- CPU work options: `multiprocessing`, `concurrent.futures.ProcessPoolExecutor`, C extensions (NumPy releases the GIL), or separate services.
- `asyncio` is single-threaded cooperative concurrency. It gives high I/O concurrency with low memory per task.
- Python 3.13+ ships an **experimental free-threaded build** with no GIL. It is not the default and many extensions are not ready. Be careful about claiming it is solved.

**What a senior answer adds:** Pick the model by workload: threads for simple I/O, asyncio for high-concurrency network I/O, processes for CPU. Say the cost: processes need serialization (pickle) and more memory.

![Animated: Q1. What is the GIL, and how does it affect concurrency?](images/anim-sec-07-2.svg)

---

## Q2. Explain mutable vs immutable objects, and the classic Python gotchas.

**Short answer:** `int`, `str`, `tuple` are immutable. `list`, `dict`, `set` are mutable. Passing an object passes a reference. A function can change a mutable argument but cannot rebind the caller's name.

**Deep dive — common traps:**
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
- Tuples are immutable but can contain mutable items (`t = ([1],)`).
- Hash keys must be immutable (or at least keep a stable hash).

![Animated: Q2. Explain mutable vs immutable objects, and the classic Python gotchas.](images/anim-sec-07-3.svg)

---

## Q3. Explain decorators, generators, context managers, and comprehensions.

**Short answer:** They are Python's tools for reusable behavior: decorators wrap functions, generators yield values lazily, context managers guarantee cleanup, comprehensions build collections in one expression.

**Deep dive:**
- **Decorator:** a callable that takes a function and returns a new callable. Always use `functools.wraps` to keep `__name__` and `__doc__`. Decorators with arguments are a factory that returns a decorator.
- **Generator:** any function with `yield`. It pauses and resumes, so it uses O(1) memory for streams. `yield from` delegates. Generators are single-use iterators.
- **Context manager:** `__enter__` / `__exit__` or `@contextmanager`. Use it for locks, files, DB transactions, timing. `__exit__` runs even on exception. Return `True` from `__exit__` only if you really want to swallow the exception.
- **Comprehension vs generator expression:** `[x for x in ...]` builds a list in memory; `(x for x in ...)` is lazy. Use a generator when you pass it to `sum`, `any`, or a pipeline.
- **`with` + async:** `async with` and `async for` for async resources.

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

![Animated: Q3. Explain decorators, generators, context managers, and comprehensions.](images/anim-sec-07-4.svg)

---

## Q4. asyncio vs threads vs multiprocessing: how do you choose?

| Model | Best for | Cost |
|-------|----------|------|
| asyncio | Thousands of concurrent network I/O tasks | Whole call path must be async; one blocking call stalls all tasks |
| Threads | I/O calls in sync code, simple parallelism | GIL limits CPU; shared state needs locks |
| Processes | CPU-bound work | Memory per process, pickle overhead, IPC complexity |

**Deep dive:**
- Inside asyncio, a blocking call (`requests.get`, `time.sleep`, heavy CPU) freezes the event loop. Use async libraries (`httpx`, `aiohttp`, `asyncpg`) or `await asyncio.to_thread(fn)` for blocking code.
- Run CPU work in a process pool from asyncio: `loop.run_in_executor(process_pool, fn, arg)`.
- `multiprocessing` on Linux defaults to `fork` (fast, but unsafe with threads); `spawn` is safer and required on Windows/macOS. Prefer `spawn` for new code.
- Shared state: asyncio needs no locks inside one task, but shared dicts across `await` points can still interleave. Threads and processes need locks/queues.
- Cancellation: asyncio tasks can be cancelled; always handle `CancelledError` with cleanup and re-raise.

![Animated: Q4. asyncio vs threads vs multiprocessing: how do you choose?](images/anim-sec-07-5.svg)

---

## Q5. How does Python manage memory and garbage collection?

**Short answer:** CPython uses reference counting as the main mechanism, plus a cyclic garbage collector for reference cycles.

**Deep dive:**
- Every object has a refcount. When it hits zero, the object is freed at once.
- Cycles (a list containing itself, parent/child links) are not freed by refcount. The cyclic GC finds them using generations (gen0/1/2).
- `gc.collect()`, `gc.get_objects()`, `sys.getsizeof`, `tracemalloc`, `objgraph` for diagnosis.
- Leaks in long-running services usually come from: global caches that never expire, growing lists, circular references holding large objects, closures capturing big data, or C extensions.
- Weak references (`weakref`) let a cache point to objects without keeping them alive.
- Memory fragmentation: Python does not always return freed arenas to the OS. Peak RSS can stay high even after objects die.

**Scenario — "worker RSS grows until OOM":**
1. Watch with `tracemalloc`/`memray` or `gc` stats over time.
2. Check unbounded caches, global registries, request-scoped state stored on globals.
3. Check for objects with `__del__` that create cycles, and for unresolved cycles.
4. Fix: bounded cache (LRU with maxsize), `weakref`, clear per-request state, tune/restart workers if needed.

![Animated: Q5. How does Python manage memory and garbage collection?](images/anim-sec-07-6.svg)

---

## Q6. What are the Python typing features a senior should use?

**Short answer:** Type hints catch bugs before runtime, document contracts, and improve tooling. Use `typing`, `dataclasses`, `Enum`, and runtime validation at boundaries.

**Deep dive:**
- Modern syntax (3.10+): `list[int]`, `dict[str, int]`, `X | None`, `TypeAlias`, `Literal`.
- `Protocol` for structural typing (duck typing with checks), `TypedDict` for dict shapes, `Generic` for reusable types.
- `@dataclass` (with `slots=True`, `frozen=True` for immutable value objects) removes boilerplate.
- Type hints are **not enforced at runtime**. Validate external input (JSON, requests, env vars) with Pydantic or a manual validation layer.
- Use a strict type checker in CI (`mypy`, `pyright`). Gradual typing: add types to new and changed code.
- Avoid `Any` as an escape hatch. Prefer `object` or a union when types are truly unknown.

![Animated: Q6. What are the Python typing features a senior should use?](images/anim-sec-07-7.svg)

---

## Q7. How do you structure a production Python project and manage dependencies?

**Short answer:** Use a virtual environment per project, pin dependencies with a lock file, and separate code into layers (API, service, repository). Keep configuration in environment variables.

**Deep dive:**
- Tools: `uv` or `poetry`/PDM for lock files, `pip-tools`, or plain `requirements.txt` with hashes. Never install global packages into the system interpreter.
- Structure: `app/api` (transport), `app/services` (business logic), `app/models` (domain/DB), `app/tasks` (background jobs), `tests/`.
- Config: 12-factor, read env vars once at startup, validate them, fail fast if a required one is missing.
- Logs: structured JSON, one request ID per request, no `print`.
- Dependency hygiene: automated updates, audit CVEs, minimal dependency tree.
- Reproducibility: same Python version in dev and prod (Docker image), lock file in Git.

![Animated: Q7. How do you structure a production Python project and manage dependencies?](images/anim-sec-07-8.svg)

---

## Q8. How do you test and profile Python code?

**Short answer:** Use `pytest` for tests with fixtures and parametrization. Use `cProfile`/`py-spy` for CPU and `tracemalloc`/`memray` for memory.

**Deep dive:**
- **Tests:** unit tests for pure logic, integration tests against real DB (containers) for queries, and a few end-to-end API tests. Mock only at boundaries (network, clock, third-party).
- **Fixtures:** set up and tear down per test/session. `monkeypatch` for env vars. `factory_boy` or fixtures to build data.
- **Async tests:** `pytest-asyncio` or `anyio`.
- **Profiling:** `cProfile` for call costs, `py-spy` to profile a running process without restart, `line_profiler` for hot lines.
- **Benchmarks:** `pytest-benchmark`, and compare before and after with numbers.
- **Common Python performance wins:** avoid N+1 calls, batch I/O, cache pure functions, use list/dict/set properly, use `__slots__` for many small objects, avoid excessive exception use for control flow.

![Animated: Q8. How do you test and profile Python code?](images/anim-sec-07-9.svg)

---

## Q9. Explain descriptors, MRO, ABCs, and mixins briefly.

**Short answer:** MRO is the order Python searches base classes. Descriptors are objects that control attribute access. ABCs define interfaces. Mixins are small classes that add one behavior.

**Deep dive:**
- **MRO:** C3 linearization. `Child.__mro__`. `super()` follows the MRO, so cooperative multiple inheritance works if every class calls `super()`.
- **Descriptors:** implement `__get__`, `__set__`, `__delete__`. `property`, `classmethod`, `staticmethod`, and Django model fields are descriptors. The main reason to know this is to understand how frameworks hook attributes.
- **ABCs:** `abc.ABC` + `@abstractmethod` prevent instantiating incomplete classes. Useful for plugin interfaces.
- **Mixins:** keep them small, single-purpose, and stateless where possible. Too many mixins makes debugging the MRO hard.
- Avoid deep inheritance. Prefer composition unless the relationship is truly "is-a".

![Animated: Q9. Explain descriptors, MRO, ABCs, and mixins briefly.](images/anim-sec-07-10.svg)

---

## Q10. Scenario: an async service stalls under load. How do you debug it?

**Answer structure:**
1. Confirm the symptom: latency spikes but CPU is low, or CPU is pinned.
2. If CPU is pinned → a blocking CPU task is running inside the event loop. Profile with `py-spy`.
3. If CPU is low and latency is high → a sync call (`requests`, DB driver, `time.sleep`) blocks the loop, or an unexpected `await` queue grows.
4. Turn on asyncio debug mode (`PYTHONASYNCIODEBUG=1`) to see slow callbacks (>100 ms).
5. Check connection pool limits: DB/HTTP pools smaller than concurrency cause waiting.
6. Fix: use async drivers, wrap blocking calls in `to_thread`, limit concurrency with `asyncio.Semaphore`, add timeouts (`asyncio.wait_for`), add a circuit breaker.
7. Prevent: add event loop lag metrics, load test with realistic concurrency.

![Animated: Q10. Scenario: an async service stalls under load. How do you debug it?](images/anim-sec-07-11.svg)

---

## Q11. How do you handle dates, times, and time zones in Python?

**Short answer:** Store timestamps in UTC, use timezone-aware `datetime` objects, and convert to the user's local time only at the edges. Use `zoneinfo` from the standard library. Never store naive datetimes or use `datetime.utcnow()`.

**Deep dive:**
- `datetime.now(timezone.utc)` is aware. `datetime.utcnow()` returns a naive datetime and is deprecated in Python 3.12+.
- Store UTC in the database (`timestamptz` in Postgres). Convert in the API layer or UI.
- A date like "2026-03-01" is not a timestamp. Use `date` for birthdays and billing days, not `datetime`.
- DST changes mean a local hour can be missing or repeated. Do arithmetic in UTC, then format for display.
- Use ISO 8601 in APIs (`2026-03-01T10:00:00Z`) and parse with `fromisoformat`.
- Schedule jobs in UTC, then map to the user's zone. Test around DST change dates.

![Animated: Q11. How do you handle dates, times, and time zones in Python?](images/anim-sec-07-13.svg)

---

## Q12. How do `*args` and extra keyword arguments work, and when should you use them?

**Short answer:** `*args` collects extra positional arguments into a tuple. `**kwargs` collects extra keyword arguments into a dict. Use them for wrappers and flexible functions, not to hide a vague design.

**Easy example:**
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

**Deep dive:**
- Full parameter order: `def f(a, b=1, *args, key=None, **kwargs)`.
- Unpack when calling: `f(*items)` and `f(**settings)`.
- Arguments after `*` are keyword-only. This makes call sites clearer.
- Type hints work: `*args: int`, `**kwargs: str`.
- Do not pass `**kwargs` blindly to a function that may not accept those keys.

![Animated: Q12. What are *args and kwargs, and when should you use them?](images/anim-sec-07-14.svg)

---

## Q13. How do you handle exceptions properly in Python?

**Short answer:** Catch only the errors you can handle. Never use a bare `except:`. Clean up with `finally` or `with`, and keep the original cause with `raise ... from err`.

**Easy example:**
```python
try:
    user = users[user_id]
except KeyError as err:
    raise NotFound(f"user {user_id}") from err
```

**Deep dive:**
- Put the most specific `except` first. Add one handler for each error you can recover from.
- Bare `except:` also catches `KeyboardInterrupt` and `SystemExit`. Catch `Exception` only at top-level boundaries.
- `else` runs when there is no error. `finally` always runs: close files, release locks.
- Prefer `with` for resources, and `contextlib.suppress(FileNotFoundError)` for expected errors.
- Log an error once, at the boundary. Do not log and re-raise the same error at every layer.
- Define custom exceptions for domain errors, and add a stable error code for API clients.

![Animated: Q13. How do you handle exceptions properly in Python?](images/anim-sec-07-15.svg)

---

## Q14. What is the difference between list, tuple, set, and dict, and when do you use each?

**Short answer:** A list is ordered and mutable and allows duplicates. A tuple is ordered and immutable. A set holds unique items and gives fast membership tests. A dict maps keys to values and gives fast lookup by key.

**Easy example:**
```python
items = [1, 2, 2]          # list: keep order, allow duplicates
point = (3, 4)             # tuple: fixed record, can be a dict key
tags = {"a", "b"}          # set: unique items, fast `in`
scores = {"ana": 10}       # dict: lookup by key
```

**Deep dive:**
- Choose by access pattern: list for a sequence, set for dedupe and membership, dict for keyed lookup, tuple for a fixed record or a dict key.
- `x in list` is O(n). `x in set` and `key in dict` are O(1) average.
- Lists, dicts, and sets cannot be dict keys or set items because they are mutable. Tuples can, if all items inside are hashable.
- `tuple` is a good return type for a fixed group of values.
- Sets are unordered. Use them for membership and math, not for order.
- Copying a list is shallow by default. Nested items are still shared.

![Animated: Q14. What is the difference between list, tuple, set, and dict, and when do you use each?](images/anim-sec-07-19.svg)

---

## Q15. What are dataclasses, and when do you use them?

**Short answer:** `@dataclass` generates `__init__`, `__repr__`, and `__eq__` for a class whose main job is holding data. You add type hints, defaults, and options like `frozen=True`.

**Easy example:**
```python
from dataclasses import dataclass, field

@dataclass(frozen=True)
class Order:
    user_id: int
    items: list[str] = field(default_factory=list)
    paid: bool = False

order = Order(user_id=7, items=["book"])
```

**Deep dive:**
- Use `field(default_factory=list)` for mutable defaults. A plain `= []` would be shared by all instances.
- Dataclasses do not validate types at runtime. Use `__post_init__` for checks, or Pydantic when you parse external input.
- `frozen=True` makes instances read-only and hashable when fields are hashable.
- `asdict()` and `astuple()` convert to plain containers. `slots=True` saves memory.
- Equality compares fields. `__repr__` helps debugging.
- Use a dataclass for clear data records. Do not replace every dict just to look modern.

![Animated: Q15. What are dataclasses, and when do you use them?](images/anim-sec-07-17.svg)

---

## Q16. How do you read and write files safely in Python?

**Short answer:** Use `open()` inside a `with` block and always set `encoding="utf-8"`. Use `pathlib.Path` for paths. For important writes, write to a temp file and rename it into place.

**Easy example:**
```python
from pathlib import Path

p = Path("data/notes.txt")
text = p.read_text(encoding="utf-8")

with p.open("a", encoding="utf-8") as f:
    f.write("new line\n")
```

**Deep dive:**
- `with` closes the file even when an error occurs. A leaked file handle can hit open-file limits.
- Mode `w` truncates the file. Mode `a` appends. Mode `rb`/`wb` reads and writes bytes.
- For big files, loop over the file object line by line instead of reading all of it.
- Use `newline=""` when you work with CSV files.
- An atomic write writes a temp file in the same folder, flushes, then calls `os.replace(tmp, target)`.
- `pathlib` handles joins and paths in a cross-platform way. Do not build paths with string `+`.

![Animated: Q16. How do you read and write files safely in Python?](images/anim-sec-07-18.svg)

---

## Q17. What is the difference between an iterable and an iterator in Python?

**Short answer:** An iterable can produce an iterator through `__iter__`. An iterator keeps its current position and returns the next item with `__next__`, then raises `StopIteration`. A list is iterable; `iter(list)` returns an iterator.

**Easy example:**
```python
nums = [1, 2, 3]
it = iter(nums)
next(it)   # 1
next(it)   # 2
for x in nums:   # for calls iter() and next() for you
    print(x)
```

**Deep dive:**
- A `for` loop calls `iter()` once, then `next()` until `StopIteration`.
- Generators are iterators. They are single-use: after the loop ends, they are empty.
- An iterator returns itself from `__iter__`.
- Custom iterators implement `__iter__` and `__next__`.
- `enumerate`, `zip`, and `itertools` return iterators, not lists.
- File objects are iterators over lines. That is why looping a big file uses little memory.

![Animated: Q17. What is the difference between an iterable and an iterator in Python?](images/anim-sec-07-25.svg)

---

## Q18. What is the difference between `__str__` and `__repr__`?

**Short answer:** `__repr__` is for developers and debugging: a clear, precise value, ideally one that recreates the object. `__str__` is for users: a readable text. If `__str__` is missing, `print()` falls back to `__repr__`.

**Easy example:**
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

**Deep dive:**
- Lists and dicts show the `__repr__` of their items, even when printed.
- In f-strings, `{value!r}` calls `__repr__` and `{value!s}` calls `__str__`.
- Logging with `%s` uses `__str__`. Keep secrets out of both methods.
- Keep `__repr__` short for large objects.
- Dataclasses generate a useful `__repr__` for you.
- If a class has only one method, a good `__repr__` is the first one to add.

![Animated: Q18. What is the difference between __str__ and __repr__?](images/anim-sec-07-20.svg)

---

## Q19. What are @property, @classmethod, and @staticmethod?

**Short answer:** `@property` turns a method into an attribute. `@classmethod` receives the class (`cls`) and is used for alternate constructors. `@staticmethod` receives neither class nor instance; it groups a helper with the class.

**Easy example:**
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

**Deep dive:**
- A `@property` is read like an attribute. Add `@name.setter` if you need writes.
- Do not put slow I/O in a property. Reading an attribute should feel cheap.
- A classmethod uses `cls`, so subclasses get the right type back.
- A staticmethod does not use class state. It could be a module function too.
- Use factories like `from_dict` or `from_json` as classmethods.
- Do not make every method a classmethod or staticmethod. Use them when they fit.

![Animated: Q19. What are @property, @classmethod, and @staticmethod?](images/anim-sec-07-21.svg)

---

## Q20. What is monkey patching, and why is it risky?

**Short answer:** Monkey patching replaces a module or class attribute at runtime. Tests use it for mocks. In production code it is risky: it hides behavior, depends on import order, and can break on library upgrades.

**Easy example:**
```python
from unittest.mock import patch

with patch("app.services.time.now", return_value=fixed_now):
    run_job()
```
Patch where the name is looked up, not where it was defined.

**Deep dive:**
- In tests, patch imported names like `app.services.now`, not `time.now`.
- Always restore the original value. Context managers do this for you.
- Prefer pure functions and dependency injection over global patches.
- Import order matters: if a module copied the function earlier, patching the source module has no effect.
- Threads and async tasks can see half-patched state. Avoid it in running servers.
- Some libraries patch standard modules on import. Know what your dependencies change.

![Animated: Q20. What is monkey patching, and why is it risky?](images/anim-sec-07-22.svg)

---

## Q21. How do you use logging properly in Python?

**Short answer:** Use the `logging` module, not `print`. Configure it once at startup: level, format, and handlers. Log useful events with request IDs and key-values. Never log passwords, tokens, or full secrets.

**Easy example:**
```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
log = logging.getLogger(__name__)

log.info("order paid", extra={"order_id": 42})
```

**Deep dive:**
- Levels: DEBUG, INFO, WARNING, ERROR, CRITICAL. Use them with meaning.
- Containers should log to stdout so the platform collects logs.
- Libraries should add a logger and let the app configure handlers.
- Use `log.exception()` inside an `except` block to include the stack trace.
- JSON logs are easier to search in production. Add request and user IDs.
- Set rotation for file handlers so logs do not fill the disk.
- Call `basicConfig()` only once, at the app entry point.

![Animated: Q21. How do you use logging properly in Python?](images/anim-sec-07-23.svg)

---

## Q22. What is the difference between list.sort() and sorted(), and how does key work?

**Short answer:** `list.sort()` sorts a list in place and returns `None`. `sorted()` returns a new sorted list and works on any iterable. The `key=` function computes the value to sort by, without changing the items.

**Easy example:**
```python
users = [{"name": "Ana", "age": 30}, {"name": "Bo", "age": 25}]

by_age = sorted(users, key=lambda u: u["age"])
users.sort(key=lambda u: u["name"], reverse=True)
```

**Deep dive:**
- `sorted()` accepts any iterable, including tuples and generators.
- Sorting is stable: items with equal keys keep their original order.
- Sort by several fields with a tuple key: `key=lambda u: (u["age"], u["name"])`.
- `operator.itemgetter` and `attrgetter` are faster and cleaner than lambdas.
- The key function runs once per item, so keep it simple.
- `reverse=True` sorts descending. Do not sort twice when the second sort erases the first.
- Sorting mixed types like `int` and `str` raises `TypeError`.

![Animated: Q22. What is the difference between list.sort() and sorted(), and how does key work?](images/anim-sec-07-24.svg)

---

## Q23. How do you cache function results with functools.lru_cache?

**Short answer:** `@lru_cache` remembers results by argument values, so a repeated call is instant. Use it on pure, expensive functions. Avoid it when results change over time or when caching keeps too much data.

**Easy example:**
```python
from functools import lru_cache

@lru_cache(maxsize=1000)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

fib(50)              # fast after warm-up
fib.cache_info()     # hits, misses, size
fib.cache_clear()    # clear between tests
```

**Deep dive:**
- Arguments must be hashable. Lists and dicts fail as arguments.
- `@cache` is an unbounded cache. `lru_cache(maxsize=...)` bounds memory.
- Do not cache methods on long-lived objects with `self`; the cache holds references and can leak memory.
- The cache lives in one process. Several workers do not share it.
- When data changes over time, use a TTL cache such as `cachetools` or cache in Redis.
- Clear caches in tests so tests do not depend on each other.
- Do not use `lru_cache` directly on async functions. Use an async-aware cache instead.

![Animated: Q23. How do you cache function results with functools.lru_cache?](images/anim-sec-07-31.svg)

---

## Q24. What is __slots__, and when does it help?

**Short answer:** `__slots__` lists the attribute names a class allows. It removes the per-instance `__dict__`, so many small objects use less memory and attribute access can be faster. It also stops new attributes from being added.

**Easy example:**
```python
class Point:
    __slots__ = ("x", "y")

    def __init__(self, x, y):
        self.x = x
        self.y = y

p = Point(1, 2)
# p.z = 3  # AttributeError
```

**Deep dive:**
- Without `__slots__`, every instance carries a dictionary. Millions of objects add up fast.
- You cannot add arbitrary new attributes unless `__slots__` includes `__dict__`.
- Multiple inheritance from two classes with non-empty slots can conflict.
- Add `"__weakref__"` to slots if you need weak references.
- Dataclasses support `@dataclass(slots=True)` in Python 3.10+.
- Measure first. `sys.getsizeof` and `tracemalloc` show the real gain.
- Do not add slots to every class. Use it for many small data objects.

![Animated: Q24. What is __slots__, and when does it help?](images/anim-sec-07-26.svg)

---

## Q25. What is pickling, and why should you be careful with it?

**Short answer:** Pickle turns Python objects into bytes and back. Loading a pickle can run arbitrary code, so never unpickle data from an untrusted source. Use JSON for APIs and shared data. Use pickle only for trusted internal caches or multiprocessing.

**Easy example:**
```python
import pickle

data = pickle.dumps({"user_id": 1, "role": "admin"})
obj = pickle.loads(data)

# NEVER do this with input from a user or the network:
# pickle.loads(untrusted_bytes)
```

**Deep dive:**
- Pickle supports many Python types, but it is Python-specific. Other languages cannot read it.
- A malicious pickle can call functions when it is loaded. Treat it like executable code.
- Class definitions must be importable when you load the pickle. A renamed module breaks old pickles.
- Lambdas and local classes cannot be pickled.
- `multiprocessing` uses pickle to send arguments and results. Keep those values simple.
- For public APIs and queues, use JSON, Protobuf, or Avro with validation.

![Animated: Q25. What is pickling, and why should you be careful with it?](images/anim-sec-07-27.svg)

---

## Q26. What is the difference between assert and raise?

**Short answer:** `assert` checks an internal assumption for developers. Python removes asserts when it runs with `-O`. `raise` is real error handling and always runs. Never use `assert` for user input, auth checks, or file checks.

**Easy example:**
```python
assert len(items) > 0   # internal invariant while developing

if amount < 0:
    raise ValueError("amount must be positive")  # real validation
```

**Deep dive:**
- `python -O script.py` strips all `assert` statements. A validation check would vanish.
- Use `if ...: raise ValueError(...)` for runtime validation.
- Define custom exceptions for domain errors, like `InsufficientStock`.
- Asserts are fine in tests and for documenting invariants.
- Give asserts a message: `assert x > 0, f"x was {x}"`.
- Type checkers use asserts for narrowing. That is a good use in typed code.

![Animated: Q26. What is the difference between assert and raise?](images/anim-sec-07-28.svg)

---

## Q27. How do you use itertools for efficient loops?

**Short answer:** `itertools` gives lazy building blocks for loops: `islice`, `chain`, `groupby`, `count`, `cycle`, `product`, `combinations`. They produce one item at a time and keep memory low.

**Easy example:**
```python
from itertools import islice, chain, groupby, count

evens = islice(count(0, 2), 5)     # 0, 2, 4, 6, 8
all_rows = chain(rows_a, rows_b)

orders = sorted(orders, key=lambda o: o["user_id"])
for user_id, group in groupby(orders, key=lambda o: o["user_id"]):
    print(user_id, list(group))
```

**Deep dive:**
- `groupby` only groups adjacent items. Sort by the same key first.
- `islice` takes the first N items from an infinite iterator.
- `chain` joins several iterables without building a combined list.
- Combined counts like `combinations` and `permutations` grow very fast. Limit input size.
- Lazy iterators can only be consumed once. Convert to a list only when you need to iterate again.
- Use `batched` (Python 3.12+) or `islice` for chunks.

![Animated: Q27. How do you use itertools for efficient loops?](images/anim-sec-07-29.svg)

---

## Q28. How do you write a command-line script with argparse?

**Short answer:** `argparse` reads positional and optional arguments, checks types and choices, and creates `--help`. Use `parse_args()` instead of reading `sys.argv` by hand.

**Easy example:**
```python
import argparse

parser = argparse.ArgumentParser(description="Import users")
parser.add_argument("path")
parser.add_argument("--dry-run", action="store_true")
parser.add_argument("--limit", type=int, default=100)
args = parser.parse_args()

print(args.path, args.dry_run, args.limit)
```

**Deep dive:**
- `type=int` converts and rejects bad values.
- `choices=["dev", "prod"]` limits allowed values. `required=True` marks an option as required.
- `action="store_true"` makes a boolean flag.
- Subcommands use `add_subparsers()` for tools like `tool import` and `tool export`.
- Exit with a non-zero code on errors so scripts and cron see the failure.
- Put logic in functions that take `argv=None`, so tests can call them with a list.
- Never print secrets or tokens to logs from CLI arguments.

![Animated: Q28. How do you write a command-line script with argparse?](images/anim-sec-07-30.svg)

---

## Q29. What is the difference between == and is?

**Short answer:** `==` compares values and calls `__eq__`. `is` checks identity: both names point to the same object. Use `is` for `None`, `True`, and `False`. Use `==` for values.

**Easy example:**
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

**Deep dive:**
- `is` cannot be changed. A class can change `==` by defining `__eq__`.
- Small ints and short strings may be cached as the same object. Do not depend on that.
- Two equal lists are separate objects. Change one, and the other does not change.
- Check for `None` with `x is None` or `x is not None`. Do not write `x == None`.
- `is` is faster, but it only tells you if both names point to the same object.
- Set members and dict keys use hash and `==`, not `is`.

![Animated: Q29. What is the difference between == and is?](images/anim-sec-07-37.svg)

---

## Q30. What is the difference between = and ==?

**Short answer:** `=` stores a value in a name. `==` compares two values and returns `True` or `False`. In Python, a single `=` inside an `if` is a syntax error.

**Easy example:**
```python
a = 5             # assignment
print(a == 5)     # True  (comparison)
print(a == 6)     # False

if (n := len(items)) > 10:   # := assigns inside an expression (3.8+)
    print("many items:", n)
```

**Deep dive:**
- Python does not allow `if a = 5:`. It raises `SyntaxError`, unlike C or JavaScript.
- `a = b = 0` points both names to the same object. With a list, both names share it.
- `==` returns a bool for built-in types. A custom `__eq__` can return something else, so use `bool(...)` if you need a strict bool.
- `!=` means "not equal".
- `:=` (the walrus operator) assigns inside an expression, so you can compute a value once and test it.
- Do not write `=` when you mean "equal". It assigns.

![Animated: Q30. What is the difference between = and ==?](images/anim-sec-07-32.svg)

---

## Q31. What is the difference between shallow copy and deep copy?

**Short answer:** A shallow copy makes a new outer container, but nested objects are still shared. A deep copy copies the container and all nested objects. Use `copy.deepcopy()` when you will change nested items.

**Easy example:**
```python
import copy

a = {"tags": ["python"]}
shallow = a.copy()         # or copy.copy(a)
deep = copy.deepcopy(a)

a["tags"].append("django")
print(shallow["tags"])   # ['python', 'django']  shared list
print(deep["tags"])      # ['python']            separate list
```

**Deep dive:**
- `list(x)`, `x[:]`, `dict(x)`, and `x.copy()` are shallow copies.
- Immutable items like strings and ints need no deep copy. Sharing them is safe.
- `deepcopy` is slower and uses more memory on large objects.
- `deepcopy` handles circular references with a memo table.
- A class can define `__copy__` and `__deepcopy__` to control the behavior.
- A better fix for shared config is often to not mutate it at all.

![Animated: Q31. What is the difference between shallow copy and deep copy?](images/anim-sec-07-33.svg)

---

## Q32. What is the difference between isinstance() and type()?

**Short answer:** `isinstance(obj, Base)` checks the type and all base classes, so it works with inheritance. `type(obj) is Base` checks the exact class only. Use `isinstance()` for normal checks. Use `type()` when you must match one exact class.

**Easy example:**
```python
class Animal: ...
class Dog(Animal): ...

d = Dog()
isinstance(d, Animal)     # True  (inheritance)
type(d) is Animal         # False (exact class)
type(d) is Dog            # True
```

**Deep dive:**
- Pass a tuple for several types: `isinstance(x, (int, float))`.
- `isinstance` also works with abstract base classes, like `collections.abc.Mapping`.
- `type()` is useful for strict checks. Example: `isinstance(True, int)` is `True` in Python because `bool` is a subclass of `int`.
- `isinstance` follows `__instancecheck__` on metaclasses. Frameworks use this for virtual subclasses.
- Avoid long `if/elif` chains on types. Use polymorphism or `functools.singledispatch`.
- For `None`, use `x is None`, not a type check.

![Animated: Q32. What is the difference between isinstance() and type()?](images/anim-sec-07-34.svg)

---

## Q33. What is the difference between json.loads() and json.load()?

**Short answer:** `json.loads()` reads JSON from a string or bytes. `json.load()` reads JSON from a file object. The output pair is the same: `dumps()` returns a string, and `dump()` writes to a file.

**Easy example:**
```python
import json

data = json.loads('{"name": "Ravi", "age": 30}')  # from a string

with open("data.json", encoding="utf-8") as f:
    data = json.load(f)                              # from a file

text = json.dumps(data, indent=2)                    # to a string
with open("out.json", "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)                     # to a file
```

**Deep dive:**
- The "s" means "string": `loads` and `dumps`. No "s" means a file-like object: `load` and `dump`.
- Always pass `encoding="utf-8"` when you open JSON files.
- Bad JSON raises `json.JSONDecodeError`, which is a subclass of `ValueError`.
- `ensure_ascii=False` keeps Bangla and other non-English text readable in the output.
- JSON has no `datetime`, `set`, `tuple`, or `bytes` type. Convert them first.
- For a very large JSON file, stream it with a library like `ijson` instead of loading all of it.
- In a web API, return your framework's JSON response instead of calling `dumps` by hand.

![Animated: Q33. What is the difference between json.loads() and json.load()?](images/anim-sec-07-35.svg)

---

## Q34. What is the difference between `if x:` and `if x is not None:`?

**Short answer:** `if x:` tests truthiness. It is false for `None`, `False`, `0`, `""`, `[]`, `{}`, and `set()`. `if x is not None:` checks only for `None`. Use the explicit check when `0` or `""` is a valid value.

**Easy example:**
```python
def set_limit(limit):
    if limit is not None:      # 0 is a valid limit
        print("limit =", limit)
    if limit:                  # skips 0
        print("truthy")

set_limit(0)                   # prints: limit = 0
```

**Deep dive:**
- `is not None` is the safe check for an optional value.
- `if items:` is fine when "empty" and "missing" mean the same thing.
- A class can change truthiness with `__bool__` or `__len__`.
- Use `None` for "not provided" and `[]` for "provided but empty". Different meanings need different checks.
- Type checkers narrow the type with `is not None`. They may not narrow with a truthiness check.
- Do not write `x == None`. Write `x is None`.

![Animated: Q34. What is the difference between if x: and if x is not None:?](images/anim-sec-07-36.svg)

---

## Q35. How does Python's cyclic garbage collector use generations, and when do you tune it?

**Short answer:** CPython frees most objects at once by reference counting. For reference cycles, the cyclic collector checks objects in three generations: young objects are scanned often, old objects less often. Most apps never need to tune it. Long-running services sometimes tune it to cut pauses or memory growth.

**Easy example:**
```python
import gc

print(gc.get_threshold())   # (700, 10, 10) by default
print(gc.get_count())       # current counts per generation

gc.collect()                # full collection now
gc.freeze()                 # move startup objects out of future scans (3.7+)
```

**Deep dive:**
- Reference counting frees an object when its count reaches zero. It cannot free cycles, such as two objects that point to each other.
- Generation 0 is scanned when allocations minus deallocations pass threshold 0 (700). A surviving object moves to generation 1 and later 2.
- `gc.collect()` returns the number of unreachable objects it freed.
- `gc.freeze()` after loading data at startup hides those objects from collection, so the collector scans less.
- Some teams call `gc.disable()` during a short, allocation-heavy hot path, then `gc.enable()` again. This can speed things up, but it can also grow memory. Measure first.
- Objects with `__del__` can delay collection. Avoid `__del__` for cleanup. Use a `with` block instead.
- Check pauses and counts with `gc.get_stats()` and `tracemalloc` or `py-spy`.

![Animated: Q35. How does Python's cyclic garbage collector use generations, and when do you tune it?](images/anim-sec-07-53.svg)

---

## Q36. What is the difference between __init__ and __new__?

**Short answer:** `__new__` creates the instance. `__init__` sets it up after it exists. You rarely need to override `__new__`. Use it when you subclass an immutable type (`int`, `str`, `tuple`) or want to return an existing instance.

**Easy example:**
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

**Deep dive:**
- `__new__` is a static method in practice. It receives `cls` and returns an instance.
- `__init__` receives the instance and returns `None`. Returning anything else raises `TypeError`.
- If `__new__` returns an object that is not an instance of `cls`, `__init__` is not called.
- `__init__` runs every time the class is called. `__new__` can cache and return the same instance, as singleton patterns do.
- For immutable subclasses, set the value in `__new__`: `return super().__new__(cls, value)`.
- Keep `__new__` simple. Most construction logic belongs in `__init__` or a factory classmethod.

![Animated: Q36. What is the difference between __init__ and __new__?](images/anim-sec-07-38.svg)

---

## Q37. How do __eq__ and __hash__ work together for dict keys and sets?

**Short answer:** `__eq__` decides when two objects are equal. `__hash__` returns an integer hash used by dicts and sets to find a bucket. Equal objects must have the same hash. Objects used as dict keys or set items must not change their hash while they are in the collection.

**Easy example:**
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

**Deep dive:**
- If you define `__eq__` and do not define `__hash__`, Python sets `__hash__ = None`, so the object is not hashable.
- Hash collisions are fine. Dicts check equality inside the bucket. Many collisions make lookups slow.
- Never use `id(obj)` as a hash for value-based equality.
- A mutable object whose fields affect equality should not be a dict key.
- `dataclass(frozen=True)` gives `__eq__` and `__hash__` for free. Mutable dataclasses are not hashable.
- Return `NotImplemented` from `__eq__` when the other type is unknown, so Python can try the other side.
- String hashes are randomized between processes. Do not store `hash()` values.

![Animated: Q37. How do __eq__ and __hash__ work together for dict keys and sets?](images/anim-sec-07-39.svg)

---

## Q38. What are weak references (weakref), and when do you use them?

**Short answer:** A weak reference points to an object without stopping garbage collection. When no strong reference remains, the object is freed and the weak reference returns `None`. Use them for caches, observers, and back-links that should not keep objects alive.

**Easy example:**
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

**Deep dive:**
- Normal references keep an object alive. Weak references do not add to the reference count.
- `WeakKeyDictionary` and `WeakValueDictionary` drop entries automatically when the key or value is freed.
- `weakref.finalize(obj, fn)` runs a cleanup function when the object is collected. It is safer than `__del__`.
- Not every object supports weak references. `int`, `str`, and `tuple` do not. Classes need `__weakref__` in `__slots__`.
- Weak references are good for instance caches: use the instance as the key and the computed value as the value.
- Do not rely on cleanup timing. The GC can run at any time.
- In a cache, weak references reduce memory, but the value can also vanish. Use `lru_cache` limits for important data.

![Animated: Q38. What are weak references (weakref), and when do you use them?](images/anim-sec-07-40.svg)

---

## Q39. What is __call__, and how do callable objects work?

**Short answer:** An object with a `__call__` method can be called like a function. This lets you keep state in the object and still use it as a callback. Use it when a function needs configuration or memory between calls.

**Easy example:**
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

**Deep dive:**
- `callable(obj)` returns `True` if the type has `__call__`.
- Classes are callable too. Calling a class runs `__new__` and then `__init__`.
- Functions, methods, classes, and callable objects all work as callbacks.
- An object with `__call__` can hold configuration without a closure or `functools.partial`.
- Do not make objects callable by default. It can hide what the code does. A clear method name is often better.
- `functools.partial` and closures are simpler for small cases. Use a callable class for real state and tests.
- In type hints, use `typing.Callable[[int], int]` or a `Protocol` with `__call__`.

![Animated: Q39. What is __call__, and how do callable objects work?](images/anim-sec-07-41.svg)

---

## Q40. What is functools.partial, and when is it better than a lambda?

**Short answer:** `partial(fn, ...)` makes a new function with some arguments fixed. It is clearer than a lambda for callbacks and keeps the original function's name and docs. Use a lambda for a short expression with no fixed arguments.

**Easy example:**
```python
from functools import partial

def request(url, method='GET', timeout=5):
    ...

get = partial(request, method='GET')
slow_get = partial(request, timeout=30)
get('https://api.example.com/users')
```

**Deep dive:**
- `partial` fixes positional and keyword arguments. New call arguments are added after the fixed ones.
- It is useful with `map`, `sorted(key=...)`, and callbacks that take an extra argument.
- A lambda is fine for a one-line expression, like `key=lambda u: u['age']`.
- Lambdas are not picklable. `partial` with a top-level function is picklable, which matters for multiprocessing.
- `partial` keeps a reference to the wrapped function. Do not use it to capture request data in long-lived handlers.
- `partial` does not call the function. You call the result.
- A closure is better when you need to compute values or keep local state.

![Animated: Q40. What is functools.partial, and when is it better than a lambda?](images/anim-sec-07-42.svg)

---

## Q41. What are Counter, defaultdict, deque, and OrderedDict used for?

**Short answer:** `Counter` counts items. `defaultdict` creates a default value for a missing key. `deque` is a fast queue or stack with O(1) appends and pops at both ends. `OrderedDict` is a dict with order-specific methods, and remembers the last recently used order.

**Easy example:**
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

**Deep dive:**
- `Counter` supports addition and subtraction, `update()`, and `most_common()`.
- `defaultdict(int)` is a simple counter if you prefer direct indexing.
- Do not use `defaultdict` for lookups that should fail. Use a normal dict when a missing key is a bug.
- `list.pop(0)` is O(n). Use `deque` for queues and sliding windows.
- `deque(maxlen=3)` keeps only the newest items. It is good for a short history.
- Plain `dict` keeps insertion order since Python 3.7. `OrderedDict` adds `move_to_end()` and `popitem(last=False)`, which helps build a small LRU cache.
- `Counter` keys must be hashable. Nested lists will fail.

![Animated: Q41. What are Counter, defaultdict, deque, and OrderedDict used for?](images/anim-sec-07-43.svg)

---

## Q42. How do you validate external data with Pydantic, and how is it different from a dataclass?

**Short answer:** Pydantic validates and converts input at runtime and raises clear errors. A dataclass only groups fields and type hints; it does not check them. Use Pydantic at API, config, and message boundaries. Use dataclasses for internal data you already trust.

**Easy example:**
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

**Deep dive:**
- Pydantic v2 checks types in a Rust-backed core, so it is fast.
- It supports nested models, lists, defaults, and custom checks with `field_validator`.
- `model_dump()` turns a model into a dict. `model_validate()` reads from a dict.
- Dataclasses are lighter and need no runtime library. Use them for internal domain objects and test data.
- Pydantic does not replace authorization or database constraints. Validate again at each trust boundary.
- In FastAPI, request bodies and query params use Pydantic automatically.
- Avoid `Any` fields in input models. They skip useful checks.

![Animated: Q42. How do you validate external data with Pydantic, and how is it different from a datac](images/anim-sec-07-44.svg)

---

## Q43. How do you write pytest fixtures and parametrized tests?

**Short answer:** A fixture is a function that prepares data or a resource for tests. pytest injects it by name and cleans up after the test. `@pytest.mark.parametrize` runs the same test with several inputs. Keep fixtures small and in `conftest.py` when many files use them.

**Easy example:**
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

**Deep dive:**
- `yield` in a fixture runs teardown after the test. Use it for files, servers, or database rows.
- Scope: `function` (default), `class`, `module`, `session`. A session fixture is created once and shared.
- `conftest.py` holds shared fixtures. Do not import fixtures from other test files.
- `@pytest.mark.parametrize` shows each case as a separate test with its own result.
- Use `tmp_path` for temporary files and `monkeypatch.setenv` for environment variables.
- Mark slow tests with `@pytest.mark.slow` and skip them in a fast local run.
- Test names should state the behavior, like `test_rejects_negative_amount`.

![Animated: Q43. How do you write pytest fixtures and parametrized tests?](images/anim-sec-07-45.svg)

---

## Q44. How do you use unittest.mock to isolate a dependency in a test?

**Short answer:** Use `Mock` to replace an external dependency such as an email sender, payment client, or HTTP call. `patch` swaps an attribute during a test and restores it after. Patch the name where it is used, not where it is defined. Assert on how the dependency was called.

**Easy example:**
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

**Deep dive:**
- Patch where the code looks up the name. If `app/service.py` does `from app.mail import send`, patch `app.service.send`.
- `Mock` accepts any call and records calls. `spec=` limits it to the real object's attributes, so typos fail.
- `MagicMock` supports magic methods like `__enter__` and `__len__`.
- Set `return_value` or `side_effect` (a list of results or an exception) to control behavior.
- `assert_called_once_with`, `assert_not_called`, and `call_args_list` check behavior.
- Prefer a fake in-memory implementation for complex collaborators. Mocks can lock tests to implementation details.
- Do not patch builtins or `datetime` broadly. Use a small wrapper or inject a clock.

![Animated: Q44. How do you use unittest.mock to isolate a dependency in a test?](images/anim-sec-07-46.svg)

---

## Q45. How do you run an external command safely with subprocess?

**Short answer:** Use `subprocess.run()` with a list of arguments and `shell=False` (the default). Never join untrusted input into a shell command string. Set a timeout, check the return code, and capture output. Use `shell=True` only for trusted constant commands that need shell features.

**Easy example:**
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

**Deep dive:**
- With a list argument, no shell parses the input. Spaces and `;` stay part of the argument. This prevents command injection.
- `shell=True` with user input is a serious security risk. Avoid it.
- `timeout=` raises `subprocess.TimeoutExpired`. The child process can keep running, so catch and kill it if needed.
- `check=True` raises `CalledProcessError` on a non-zero exit code.
- `text=True` decodes output as text. Without it you get bytes.
- Use `subprocess.Popen` only for streaming or long-running processes. Use `communicate()` to avoid deadlocks on full pipes.
- Pass secrets through the environment or a file, not through visible command arguments.

![Animated: Q45. How do you run an external command safely with subprocess?](images/anim-sec-07-47.svg)

---

## Q46. How do you write clear and safe regular expressions with re?

**Short answer:** Use raw strings (`r'...'`) for patterns. Compile a pattern once if you use it many times. Choose the right function: `match` anchors at the start, `search` finds anywhere, `fullmatch` must match the whole string. Name groups for readable code.

**Easy example:**
```python
import re

DATE = re.compile(r'(?P<year>\d{4})-(?P<month>\d{2})-(?P<day>\d{2})')
m = DATE.fullmatch('2026-12-17')
if m:
    print(m.group('year'), m.group('month'), m.group('day'))

print(re.findall(r'\d+', 'a1 b22'))   # ['1', '22']
```

**Deep dive:**
- `re.match` anchors at the start. `re.search` finds the first match anywhere. `fullmatch` is best for validating a whole input.
- `findall` returns strings or tuples. `finditer` gives match objects with positions and groups.
- Always use raw strings: `r'\d+'`, not `'\\d+'`.
- Escape untrusted text with `re.escape()` before you put it in a pattern.
- Avoid catastrophic backtracking: nested quantifiers like `(a+)+` on long input can hang. Prefer simple patterns with length limits.
- Validate lengths and limits on input. Do not use regex to parse HTML, JSON, or emails for security decisions.
- `re.VERBOSE` lets you split complex patterns across lines with comments.

![Animated: Q46. How do you write clear and safe regular expressions with re?](images/anim-sec-07-48.svg)

---

## Q47. Why is "".join() faster than + for many strings?

**Short answer:** Strings are immutable, so every `+` creates a new string and copies both parts. `"".join(parts)` measures the total size once and copies each part one time. For a loop with many strings, `join` is much faster and uses less memory.

**Easy example:**
```python
names = ['a', 'b', 'c']

# O(n^2) copying for many items
out = ''
for name in names:
    out += name

# O(n), one allocation
out = ''.join(names)
```

**Deep dive:**
- Each `out += name` builds a new string. Its cost grows with the length of `out`, so the loop is quadratic.
- CPython has a small optimization for some in-place string appends, but do not depend on it. `join` is predictable.
- `join` needs a list of strings. Convert numbers first: `','.join(str(x) for x in ids)`.
- For output that is not plain concatenation, use `io.StringIO` and `write()` in a loop.
- For bytes, `b''.join(parts)` has the same benefit. Do not use string `join` on buffers.
- The same append-vs-plus rule applies to large lists in other languages.

![Animated: Q47. Why is "".join() faster than + for many strings?](images/anim-sec-07-49.svg)

---

## Q48. What is contextvars, and how is it different from threading.local?

**Short answer:** `contextvars.ContextVar` stores a value that belongs to the current execution context. Each request and each asyncio task sees its own value. `threading.local` stores a value per thread, so it does not isolate tasks that share one thread in `asyncio`.

**Easy example:**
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

**Deep dive:**
- Each asyncio task starts with a copy of the current context. A child task gets the caller's values.
- `ContextVar.set()` returns a token. Pass the token to `reset(token)` in `finally` to restore the old value.
- Middleware sets a request id or current user once per request. Logging can then read it anywhere without passing it as an argument.
- `threading.local` fits classic thread-per-request servers. In asyncio, many tasks share one thread, so values leak between tasks.
- Changes inside a child task do not flow back to the parent context.
- Avoid using contextvars for global configuration. Use it for per-request and per-task data.
- In Django and Flask, use their request objects or middleware that sets a `ContextVar`. Do not pass the raw request object into background work.

![Animated: Q48. What is contextvars, and how is it different from threading.local?](images/anim-sec-07-50.svg)

---

## Q49. How do you use Enum for states and constants?

**Short answer:** `Enum` defines a fixed set of named values. Use it for states, roles, and statuses instead of bare strings. It prevents typos and limits allowed values. `StrEnum` works well for values stored in databases and JSON.

**Easy example:**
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

**Deep dive:**
- Enum members are singletons. `Status.PAID is Status.PAID` is always true.
- `StrEnum` and `IntEnum` compare equal to their values, which helps with JSON and SQL.
- Iterate `list(Status)` to build choices for a form or API.
- `auto()` assigns values automatically when the value itself does not matter.
- Do not rename members carelessly if you store their values in a database. Keep a migration plan.
- `IntFlag` and `Flag` support bitwise combinations for permissions.
- Validate input by converting with `OrderStatus(value)` and catch `ValueError` for bad input.

![Animated: Q49. How do you use Enum for states and constants?](images/anim-sec-07-51.svg)

---

## Q50. What is the difference between del obj, __del__, and a with block for cleanup?

**Short answer:** `del obj` removes a name and lowers the reference count. The object may be freed at once or later, and not at all if other references exist. `__del__` is a finalizer that runs when the object is collected; do not call it yourself. A `with` block runs cleanup at a known point, even when an error happens.

**Easy example:**
```python
with open('data.txt', encoding='utf-8') as f:
    data = f.read()
# the file is closed here, at a known point

f = open('other.txt', encoding='utf-8')
del f        # drops this name only; close time depends on GC
# never call f.__del__() by hand
```

**Deep dive:**
- Use `with` (context managers) for files, locks, and connections. Cleanup happens when the block exits.
- `del name` only deletes one reference. Other references keep the object alive.
- CPython often frees an object right after the last reference goes, but that is an implementation detail. Do not depend on it on other Python implementations.
- `__del__` can run at shutdown, in a GC pass, or not at all. It can also fail if globals are gone.
- Use `weakref.finalize` or `contextlib.ExitStack` when you need cleanup that must not depend on GC timing.
- Implement `__enter__` and `__exit__` (or `@contextmanager`) for your own resources.
- Do not put critical cleanup such as flushing a payment in `__del__`.

![Animated: Q50. What is the difference between del obj, __del__, and a with block for cleanup?](images/anim-sec-07-52.svg)

---

## Quick revision: top 10 Python questions

1. GIL and when it matters
2. asyncio vs threads vs processes
3. Mutable defaults and late binding
4. Generators and lazy evaluation
5. Context managers and cleanup on exception
6. Reference counting vs cyclic GC, diagnosing leaks
7. Type hints vs runtime validation
8. Decorators with `functools.wraps`
9. MRO and `super()`
10. Profiling a slow or stalling service

![Animated: Quick revision: top 10 Python questions](images/anim-sec-07-12.svg)
