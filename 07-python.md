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
