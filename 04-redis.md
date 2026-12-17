# 4. Redis

![Redis cache-aside flow and stampede](images/redis-cache-aside.png)

**Animation** (it loops by itself): the app reads Redis first. On a miss, it reads the DB and stores the value in Redis with a TTL.

![Animated: cache-aside read, hit and miss](images/anim-redis-cache.svg)

---

## Easy example: Rate limit an API with Redis

**Short answer:** Count requests per user in a short window. `INCR` is atomic, so two app servers cannot race on the same key.

**Step-by-step flow:**
1. User 42 calls `/api`. Build the key `rl:42:1200` (user + window).
2. Run `INCR` on the key. The first call returns `1`.
3. If the value is `1`, set `EXPIRE` to 60 seconds.
4. If the count is 100 or less, allow the request.
5. If the count is over 100, return `429 Too Many Requests` with a `Retry-After` header.

```python
key = f"rl:{user_id}:{window}"
count = r.incr(key)
if count == 1:
    r.expire(key, 60)
if count > 100:
    raise HTTPException(429, headers={"Retry-After": "60"})
```

![Animated flow: rate limit a user with INCR, EXPIRE, allow, or 429](images/anim-easy-04.svg)

**Why it works:**
- The counter is one atomic step in Redis. No read-then-write race between servers.
- The TTL resets the window automatically. Old keys do not fill memory.
- A fixed window is simple. It allows a short burst at the window edge. Use a sliding window or token bucket when you need smoother limits.
- In an interview: "I limit per user and per route, store the counter in Redis, and return 429 with Retry-After."

![Animated: Easy example: Rate limit an API with Redis](images/anim-sec-04-16.svg)

---

## Q44. What is Redis, and why is it fast?

**Short answer:** Redis is an in-memory data store used as a cache, message broker, and database. It is fast because data is in RAM, operations are simple, and the core is single-threaded so it needs no locks.

**Deep dive:**
- Redis 6+ supports optional I/O threads for reading/writing network sockets. Command execution is still ordered.
- Values use compact encodings (listpack, intset, ziplist replacements). Small hashes and lists use very little memory.
- Persistent connections and pipelining reduce network round-trip cost. A pipeline sends many commands in one round trip.
- Since Redis 7.4, the license changed; Valkey is a maintained open-source fork under the Linux Foundation. Mention this if the interviewer asks about licensing.

![Animated: Q44. What is Redis, and why is it fast?](images/anim-sec-04-1.svg)

---

## Q45. Main data types and use cases?

| Type | Example use |
|------|-------------|
| String | Cache JSON, counters (`INCR`), distributed lock |
| Hash | Store an object's fields; update one field |
| List | Queue (LPUSH/BRPOP), recent items, bounded feed |
| Set | Unique items, tags, `SINTER` for common friends |
| Sorted Set | Leaderboard, sliding-window rate limit, delayed queue by score |
| Stream | Event log with consumer groups, replay |
| Bitmap / Bitfield | Daily active users per bit, feature flags |
| HyperLogLog | Approximate unique count (0.81% error), tiny memory |
| Geo | Nearby search |

**Commands to know:**
```bash
SET key value EX 60 NX
GET key / MGET k1 k2
HSET user:1 name "Ana" age 30
ZINCRBY leaderboard 10 player:42
ZREVRANGE leaderboard 0 9 WITHSCORES
EXPIRE key 60 / TTL key / PERSIST key
TYPE key / OBJECT ENCODING key / MEMORY USAGE key
SCAN 0 MATCH user:* COUNT 100
```

![Animated: Q45. Main data types and use cases?](images/anim-sec-04-2.svg)

---

## Q46. Explain cache-aside and other caching patterns.

**Cache-aside (lazy loading):**
```
value = redis.get(key)
if value is None:
    value = db.query(...)
    redis.set(key, value, ex=ttl)
return value
```
- Most common. Simple and tolerant of cache failures.
- Cost: a miss waits for both cache and DB. Cache miss latency.

**Write-through:** app writes to cache and DB in the same flow. Cache is always fresh. Writes are slower; cache stores data that may never be read.

**Write-behind (write-back):** write to cache, flush to DB asynchronously. Very fast writes, risk of data loss on crash. Good for counters or telemetry, not money.

**Read-through:** the cache library fetches from the DB on a miss. Similar to cache-aside, moved into the library.

**When to delete or update on write:**
- Common: update DB, then **delete** the cache key. Next read refills it.
- Why delete and not update? Updating the cache can lose races. Also saves memory for data that is rarely read.
- Double-delete pattern for races: delete cache, update DB, delete cache again after a short delay.
- TTL is the safety net for every invalidation bug. Always set a TTL unless the key is a lock or counter.

![Animated: Q46. Explain cache-aside and other caching patterns.](images/anim-sec-04-3.svg)

---

## Q47. Cache stampede, penetration, and breakdown?

**Cache stampede (thundering herd):** many requests miss the same hot key at once after it expires, and all hit the DB.
Fixes:
- Rebuild lock: `SET lock:key 1 NX EX 10`; only one request rebuilds, others wait or return stale data.
- Randomized TTLs (jitter) so keys do not expire together.
- Stale-while-revalidate: serve the old value and refresh in the background.
- Local in-process cache for very hot keys (small TTL).

**Cache penetration:** requests for keys that do not exist in the DB either, so they always miss.
Fixes: cache empty results with a short TTL; use a Bloom filter to reject impossible keys; validate input.

**Cache breakdown:** a single very hot key expires and many requests hit the DB.
Fix: acquire a lock on rebuild, or keep hot keys from expiring (refresh in background).

![Animated: Q47. Cache stampede, penetration, and breakdown?](images/anim-sec-04-4.svg)

---

## Q48. Eviction policies and maxmemory.

**Short answer:** When memory reaches `maxmemory`, Redis evicts keys according to `maxmemory-policy`.

| Policy | Behavior |
|--------|----------|
| `noeviction` | Return errors on writes when full (default) |
| `allkeys-lru` | Evict least recently used keys (common for caches) |
| `allkeys-lfu` | Evict least frequently used keys (Redis 4+; good for skewed access) |
| `volatile-lru` / `volatile-lfu` / `volatile-ttl` / `volatile-random` | Only evict keys that have a TTL |
| `allkeys-random` | Random eviction |

**Notes:**
- LRU is approximate in Redis; it samples a few keys per eviction. LFU tracks a probabilistic frequency counter.
- Monitor with `INFO memory`, `INFO stats` (`evicted_keys`). If keys are evicted often, the cache is too small or TTLs are wrong.
- `maxmemory` should be lower than the container limit to leave room for fork operations (RDB/AOF rewrite) and fragmentation.

![Animated: Q48. Eviction policies and maxmemory.](images/anim-sec-04-5.svg)

---

## Q49. RDB vs AOF persistence.

| | RDB | AOF |
|---|-----|-----|
| What | Point-in-time snapshot | Log of every write command |
| File size | Small | Larger (can be compressed/rewritten) |
| Restart | Fast | Slower |
| Data loss risk | Up to the snapshot interval | Depends on `appendfsync` |
| Best for | Backups, fast recovery | Durable data |

**AOF fsync modes:**
- `always`: fsync every write. Safest, slowest.
- `everysec` (default): at most ~1 second of writes lost. Good balance.
- `no`: OS decides. Fast, least safe.

**Hybrid:** Redis 4+ `aof-use-rdb-preamble yes`. RDB snapshot base + AOF deltas.

**Operational points:**
- Forking for a snapshot uses copy-on-write memory. On a busy large instance the fork can pause Redis and double memory use temporarily.
- Replicas can do the RDB save to reduce load on the primary.
- Pure caches usually do not need persistence.
- Use `BGSAVE` manually, or `SAVE` (blocking, avoid in production).

![Animated: Q49. RDB vs AOF persistence.](images/anim-sec-04-6.svg)

---

## Q50. Replication, Sentinel, and Cluster.

**Replication:**
- One primary, N replicas. Writes go to the primary; replicas are read-only by default.
- Replication is asynchronous. On failover, acknowledged writes may be lost.
- `WAIT numreplicas timeout` can wait for replica acknowledgement, but does not make it a consensus system.
- Replicas serve reads (`READONLY`) and can serve stale data.

**Sentinel:**
- Separate small processes that monitor the primary and replicas.
- If the primary is unreachable by a quorum of Sentinels for `down-after-milliseconds`, they fail over: promote a replica, update clients.
- Clients ask Sentinel for the current primary address.
- Minimum for production: 3 Sentinels, odd number, separate machines.

**Cluster:**
- Data is split across primaries using 16,384 hash slots. Each shard has replicas.
- `CLUSTER SLOTS` / `CLUSTER NODES` show placement.
- Multi-key commands need all keys in the same slot (use hash tags `{user:1}:profile`).
- Clients must support cluster redirects (MOVED/ASK).
- Cluster gives both scale and automatic failover. Running Redis Cluster without a managed service is significant operational work.

![Animated: Q50. Replication, Sentinel, and Cluster.](images/anim-sec-04-7.svg)

---

## Q51. Distributed locks with Redis.

**Basic correct version:**
```lua
-- Acquire
SET lock:resource <unique-token> NX PX 30000

-- Release (Lua, atomic)
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
```
Use a unique token per owner so you never delete another holder's lock.

**Problems to mention:**
- The lock can expire while the holder is still working (GC pause, slow network). Use a watchdog that extends the TTL, and fencing tokens so a stale holder cannot commit.
- Redlock across multiple Redis nodes is debated. Under clock drift or process pauses it can allow two holders. For strict correctness use etcd/ZooKeeper, or make the protected operation idempotent.
- For a simple "do not run this twice concurrently" lock, Redis is fine.

![Animated: Q51. Distributed locks with Redis.](images/anim-sec-04-8.svg)

---

## Q52. Transactions, Lua scripts, and pipelining.

**MULTI/EXEC:** commands between them are executed atomically, but there is no rollback. A command that fails at runtime does not undo the earlier ones. WATCH gives optimistic locking: if a watched key changes before EXEC, EXEC returns nil and you retry.

**Lua scripts (EVAL):** run atomically on the server; used for compare-and-set, rate limiters, locks. Must be deterministic and fast (they block the server). Redis 7 has Functions (`FUNCTION LOAD`) as a better way to manage scripts.

**Pipelining:** send many commands in one round trip. Big speedup over the network, not atomic.

**Redis 6+ also has server-side transactions?** No, but it has `CLIENT TRACKING` for client-side caching invalidation.

![Animated: Q52. Transactions, Lua scripts, and pipelining.](images/anim-sec-04-9.svg)

---

## Q53. Pub/Sub vs Streams.

**Pub/Sub:** fire-and-forget. No storage, no ACK, no replay. A slow or disconnected subscriber loses messages. Useful for simple notifications, cache invalidation, presence.

**Streams:** an append-only log. Each entry has an ID. Consumer groups track position and ACK messages. You can replay from any ID. Useful for event processing when you already run Redis. Not a full Kafka replacement: partition-like scale and retention management are more limited.

![Animated: Q53. Pub/Sub vs Streams.](images/anim-sec-04-10.svg)

---

## Q54. Common Redis performance problems and production checks.

**Hot key:** one key gets most of the traffic, hits one shard/core. Fix: local cache, split the key (shard by suffix), read from replicas.

**Big key:** a 1M-element list/hash takes long to delete or read and blocks the single thread. Fix: split, use `UNLINK` for async delete, avoid `KEYS *` and `HGETALL` on huge hashes. Use `SCAN` with a COUNT.

**Blocking commands:** `KEYS`, `FLUSHALL`, `SORT`, large `MGET` can block all clients. Use `SCAN`, avoid huge multi-key ops.

**Connection storm:** apps open a new connection per request. Use a connection pool and persistent connections. Redis is single-threaded; many short connections cost CPU.

**Memory fragmentation:** `INFO memory` shows `mem_fragmentation_ratio`. Enable `activedefrag` if needed.

**Monitoring:** used_memory, evicted_keys, hit rate (`keyspace_hits / (hits+misses)`), connected_clients, blocked_clients, ops/sec, slowlog (`SLOWLOG GET`).

**Key naming:** use `object:id:field` and a namespace prefix per app. Every key needs a TTL plan.

![Animated: Q54. Common Redis performance problems and production checks.](images/anim-sec-04-11.svg)

---

## Q55. How do you deploy Redis in production?

- Use a managed service (ElastiCache, Azure Cache, Memorystore, Redis Cloud) when possible.
- Otherwise Redis Cluster or Sentinel with odd quorum, separate nodes, and tested failover.
- Set `maxmemory` and policy. Set `requirepass` and ACLs; disable or rename dangerous commands (`FLUSHALL`, `CONFIG`).
- Put Redis in a private network; TLS if traffic crosses untrusted networks.
- Backups for data that is not a cache.
- Capacity: plan for 1.5–2x memory overhead for forks, plus headroom.

![Animated: Q55. How do you deploy Redis in production?](images/anim-sec-04-12.svg)

---

## Extra question 1: What is the difference between DEL, UNLINK, and key expiry in Redis?

**Short answer:** `DEL` removes a key and frees memory right away. `UNLINK` removes the key from the keyspace and frees memory later in a background thread. Expiry (`EXPIRE` or `TTL`) removes keys automatically when their time is up.

**Easy example:**
```redis
SET session:123 "data" EX 3600
TTL session:123      # 3600
DEL big:list         # blocks while freeing memory
UNLINK big:list      # removes key now, frees memory later
```

**Deep dive:**
- `DEL` and `UNLINK` both return `1` if the key existed and `0` if not. Both remove the key from the keyspace at once.
- Use `UNLINK` for large values (many MBs) to avoid latency spikes on the single-threaded core.
- Expiry is lazy plus active. Redis checks on access and samples keys in the background. Memory of expired keys may stay for a short time.
- `PERSIST` removes a TTL. A plain `SET` clears the TTL unless you add `KEEPTTL`. `EXPIRE key 0` deletes the key.
- Do not run `KEYS *` in production. Use `SCAN` to find keys safely.
- Set TTL and an eviction policy together.

![Animated: Extra question 1: What is the difference between DEL, UNLINK, and key expiry in Redis?](images/anim-sec-04-14.svg)

---

## Extra question 2: How do you use Redis for session storage?

**Short answer:** Store a random session ID in an HttpOnly cookie. Keep the session data in Redis under `sess:<id>` with a TTL. On each request, load the session from Redis and refresh the TTL. All app servers share the same sessions.

**Easy example:**
```python
sid = secrets.token_urlsafe(32)
r.setex(f"sess:{sid}", 3600, json.dumps({"user_id": 42, "role": "admin"}))
# Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax

# on the next request
raw = r.get(f"sess:{sid}")
```

**Deep dive:**
- Redis is fast and shared, so any app instance can read the session.
- Set a TTL and refresh it on activity. Logout deletes the key.
- Store only small data, not the full user object. Cache user details separately.
- The cookie holds only the session ID. Do not put sensitive data in the cookie.
- For logout everywhere, keep a set of session IDs per user and delete them all.
- If Redis is down, decide the policy: reject login or fall back safely. Never skip auth silently.

![Animated: Extra question 2: How do you use Redis for session storage?](images/anim-sec-04-15.svg)

---

## Extra question 3: What is the difference between Redis and Memcached?

**Short answer:** Both store data in memory as a cache. Redis has data types, persistence, replication, pub/sub, Lua scripts, and cluster. Memcached is a simple multi-threaded key-value cache with fewer features.

**Easy example:** Use Redis for sessions, rate limits, leaderboards with sorted sets, and queues. Use Memcached when you only need simple string caching and want a very simple cache layer.

**Deep dive:**
- Redis runs its core on one thread. It gives atomic commands and simple reasoning. Very large values can block that thread.
- Memcached uses multiple threads. It does not persist data or offer complex types.
- Redis adds replication, Sentinel, Cluster, ACLs, TLS, and streams.
- Fewer moving parts can win. Pick one system for your team when a simple cache is enough.
- Redis can be more than a cache: a broker, a lock store, or a small database.

![Animated: Extra question 3: What is the difference between Redis and Memcached?](images/anim-sec-04-19.svg)

---

## Extra question 4: How do you secure Redis?

**Short answer:** Never expose Redis to the public internet. Bind to private interfaces, require auth with ACLs, use TLS or a trusted network, restrict dangerous commands, and run as a non-root user.

**Easy example:**
```redis
# redis.conf
bind 127.0.0.1 10.0.1.5
protected-mode yes
# per-app ACL user, limited keys and commands
ACL SETUSER app on >strong-pass ~cache:* +get +set +del
```

**Deep dive:**
- Redis 6+ has ACLs. Give each app its own user with a key pattern and a small command list.
- Use TLS when traffic crosses an untrusted network.
- Disable or rename administrative commands like `FLUSHALL` and `CONFIG` when not needed.
- Run behind a security group or private subnet. Do not publish port 6379 to `0.0.0.0`.
- Use separate credentials for cache access and admin work.
- Check `ACL LOG` and monitor for unusual commands. Keep Redis updated.

![Animated: Extra question 4: How do you secure Redis?](images/anim-sec-04-17.svg)

---

## Extra question 5: How do you store an object in a Redis hash?

**Short answer:** A Redis hash stores one object as field-value pairs under one key. You can read or update one field without rewriting the whole object.

**Easy example:**
```redis
HSET user:42 name "Ana" role "admin" age 30
HGET user:42 role          # "admin"
HINCRBY user:42 age 1      # 31
HGETALL user:42
EXPIRE user:42 3600
```

**Deep dive:**
- Field updates are atomic. One field change does not overwrite the other fields.
- You can expire the key, not one field. Put fields with different lifetimes in separate keys.
- Hashes are memory-efficient for small objects with a few fields. Keep them small.
- Nested arrays or deeply nested objects fit better in a JSON string or separate keys.
- Use `HMGET` to fetch only the fields you need. Avoid `HGETALL` on huge hashes.
- `HDEL` removes a field. When the last field is removed, the key disappears.

![Animated: Extra question 5: How do you store an object in a Redis hash?](images/anim-sec-04-18.svg)

---

## Scenario questions

**S1. "Database load spikes every few minutes. The cache hit rate looks fine overall. What could it be?"**
- A batch of hot keys expires at the same time → cache stampede. Add jittered TTLs and a rebuild lock.
- A large `KEYS *` or analytics query runs periodically on Redis and blocks it → slowlog check.
- A nightly job invalidates many keys at once.

**S2. "Redis memory keeps growing even though all keys have TTLs."**
- Check `maxmemory-policy`: if `noeviction`, writes fail and keys are not removed until accessed.
- Keys may not actually have TTL (`SCAN` + `TTL` on samples).
- Check for accumulation of keys without TTL, big lists that only grow (use LTRIM), or Streams without MAXLEN.

![Animated: Scenario questions](images/anim-sec-04-13.svg)
