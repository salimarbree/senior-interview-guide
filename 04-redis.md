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

## Extra question 6: Which Redis data structures do you use for which job?

**Short answer:** Strings for counters, tokens, and simple cache values. Hashes for objects with few fields. Lists for queues and recent items. Sets for unique membership and tags. Sorted sets for leaderboards and time-ordered data. Streams for event logs with consumer groups. HyperLogLog for approximate unique counts, and bitmaps for compact flags.

**Easy example:**
```bash
# String: cache + counter
SET page:42 '<html>...' EX 300
INCR stats:page:42:views

# Hash: user session fields
HSET session:abc user_id 7 role admin
HGET session:abc role

# Set: unique tags
SADD post:42:tags redis sql
SMEMBERS post:42:tags

# Sorted set: leaderboard (highest score first)
ZADD leaderboard 1200 alice 950 bob
ZREVRANGE leaderboard 0 9 WITHSCORES

# Stream: events with consumer group
XADD events '*' type order_paid amount 500
XGROUP CREATE events workers 0 MKSTREAM
XREADGROUP GROUP workers w1 COUNT 10 STREAMS events '>'
```

**Deep dive:**
- Hash is better than many separate string keys for an object: one key, fewer round trips, and memory savings on small fields.
- List with `LPUSH`/`BRPOP` is a simple queue, but it has no ack. Use Streams when you need consumer groups, pending entries, and replay.
- Sorted set supports range queries and rank. Use a timestamp as score for timelines.
- HyperLogLog uses about 12 KB per key and gives ~0.81% error for counts. Not for exact counts.
- Bitmaps use one bit per user for daily active flags: `SETBIT dau:2026-12-18 42 1`.
- Pick the structure by the query you need (membership, rank, order, uniqueness), not by familiarity.

**Senior point:** The right data structure replaces application-side filtering and reduces round trips. Learn the commands and their time complexity before choosing.

![Animated: Extra question 6: Which Redis data structures do you use for which job?](images/anim-sec-04-27.svg)

---

## Extra question 7: How do you design cache keys and TTLs in Redis?

**Short answer:** Use a clear namespace like `app:env:entity:id` with a version prefix. Keep keys short but readable. Set a TTL on every cache key, add jitter to spread expiry, and invalidate by key on writes. Measure hit rate, and never cache user-specific data under a shared key.

**Easy example:**
```bash
# Key design
SET shop:v2:product:42 '{"name":"Phone"}' EX 300

# Add jitter in app code: ttl = 300 + random(0..60)
# Invalidate on update
DEL shop:v2:product:42

# Invalidate all products with a version bump (old keys expire by TTL)
# old: shop:v2:product:42 -> new: shop:v3:product:42
```

**Deep dive:**
- A version prefix (`v2`) lets you change the cached shape without deleting every key at once. Old keys expire naturally.
- TTL jitter avoids a "thundering herd" when thousands of keys expire at the same second.
- Store only what the endpoint needs. Cache the serialized response, not a full ORM object.
- Use `app:env` prefix when several apps share one Redis instance; use separate Redis logical databases or instances for strong isolation.
- Do not include raw personal data in keys (emails, phone numbers) because keys can appear in logs and monitoring.
- Monitor `keyspace_hits`, `keyspace_misses`, memory, and evictions. A 50% hit rate may not justify the complexity.
- For hot keys that expire together, use a lock or single-flight as in the Node caching pattern.

**Senior point:** Key names are an API between services. Document them, and change the version when you change the value shape.

![Animated: Extra question 7: How do you design cache keys and TTLs in Redis?](images/anim-sec-04-20.svg)

---

## Extra question 8: How do you do atomic updates and avoid race conditions in Redis?

**Short answer:** Use single atomic commands where possible (`INCR`, `SET NX`, `HSETNX`, `ZADD`). Use Lua scripts for multi-step logic that must run atomically. Use `WATCH`/`MULTI`/`EXEC` for optimistic locking. A distributed lock (`SET key token NX PX 10000`) needs a unique token and safe release, or a library like Redlock.

**Easy example:**
```lua
-- release.lua: delete the lock only if it is still ours
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
```
```bash
# Acquire lock with 10s TTL
SET lock:order:42 my-token NX PX 10000

# Release with the script (atomic check + delete)
EVAL "$(cat release.lua)" 1 lock:order:42 my-token
```

**Deep dive:**
- Two separate commands are not atomic together. `GET` then `SET` can race; use `SET key value NX` or a Lua script.
- A Lua script runs as one unit on the server. Keep it short and avoid loops over huge data.
- `WATCH` marks keys; if a watched key changes before `EXEC`, the transaction fails and you retry.
- A lock without TTL can live forever if the holder crashes. A lock without a unique token can be deleted by the wrong owner.
- Lock expiry can happen while the holder still works. Use a fencing token or keep the critical section short.
- For money or inventory, Redis lock is not enough if Redis can fail over and lose a lock. Use a database constraint as the final guard.

**Senior point:** Prefer database constraints for correctness, and Redis locks for reducing duplicate work. If the lock is wrong, the system should still be safe.

![Animated: Extra question 8: How do you do atomic updates and avoid race conditions in Redis?](images/anim-sec-04-21.svg)

---

## Extra question 9: How does Redis persistence work, and what do you choose?

**Short answer:** RDB takes point-in-time snapshots; AOF logs every write command. RDB is compact and fast to load; AOF can lose less data (depending on `appendfsync`) but files are larger. For a pure cache, persistence is optional. For sessions or locks, decide how much loss you can accept and still keep the real data in a durable database.

**Easy example:**
```conf
# redis.conf - AOF with fsync every second
appendonly yes
appendfsync everysec

# RDB snapshots
dir /var/lib/redis
save 900 1
save 300 10
```
```bash
# Manual snapshot and info
redis-cli BGSAVE
redis-cli INFO persistence
```

**Deep dive:**
- `appendfsync everysec` can lose about one second of writes on a crash. `always` is slower; `no` lets the OS decide.
- RDB snapshots fork the process. On a large dataset, the fork and disk write can cause a latency spike; schedule them off-peak.
- AOF rewrite compacts the log. Monitor disk space for both AOF and RDB files.
- Replication is not a backup. A replica can copy a bad delete or corruption. Keep external backups if data matters.
- For a pure cache, you can disable persistence to reduce disk and fork cost. A restart just cold-starts the cache.
- Test restore: copy the RDB/AOF, start a new Redis, and verify keys and TTLs.

**Senior point:** Decide the data class first: cache (loss is fine), session (loss means re-login), queue (loss is a bug). Then choose persistence and replication for that class.

![Animated: Extra question 9: How does Redis persistence work, and what do you choose?](images/anim-sec-04-22.svg)

---

## Extra question 10: Redis Sentinel vs Cluster vs managed service?

**Short answer:** Use Sentinel for high availability of a single primary with replicas: it monitors, promotes a replica on failure, and tells clients the new primary. Use Redis Cluster when data or write throughput does not fit one node: it shards keys across primaries. Use a managed Redis service when you want backups, failover, and upgrades handled for you.

**Easy example:**
```bash
# Sentinel status
redis-cli -p 26379 SENTINEL masters
redis-cli -p 26379 SENTINEL get-master-addr-by-name mymaster

# Cluster status and key slot
redis-cli -c -p 7000 CLUSTER INFO
redis-cli -c -p 7000 CLUSTER KEYSLOT user:42
```

**Deep dive:**
- Sentinel needs an odd number of sentinels (at least 3) and a quorum for failover. A single sentinel is a single point of failure.
- Clients must support Sentinel or Cluster. Old client configs pointing at one host will break on failover.
- Cluster shards data by hash slot (16384 slots). Multi-key operations only work when keys are in the same slot, using hash tags like `user:{42}:profile` and `user:{42}:orders`.
- Cluster failover and resharding need monitoring. Some commands (`KEYS`, multi-key transactions across slots) are restricted.
- Split brain can happen during network partitions. Sentinel needs a majority to promote; design clients to reconnect to the new primary.
- A managed service handles patching and backups, but read the SLA for failover time and data loss limits.

**Senior point:** High availability is not free: it adds failover behavior and client complexity. For most apps, a managed HA Redis with a tested failover is faster to operate than hand-built Sentinel.

![Animated: Extra question 10: Redis Sentinel vs Cluster vs managed service?](images/anim-sec-04-23.svg)

---

## Extra question 11: Pub/Sub vs Streams vs Lists for queues in Redis?

**Short answer:** Pub/Sub is fire-and-forget: subscribers get a message only if connected at that moment. Lists with `LPUSH`/`BRPOP` are simple queues but lose a message if the consumer crashes after pop. Streams with consumer groups persist messages, support acknowledgements, retries, and replay. Use Streams for reliable work queues; Pub/Sub for live notifications.

**Easy example:**
```bash
# Pub/Sub (no persistence)
SUBSCRIBE notifications
PUBLISH notifications '{"type":"order_paid"}'

# Stream with consumer group and ack
XADD orders '*' order_id 42 status paid
XGROUP CREATE orders workers 0 MKSTREAM
XREADGROUP GROUP workers w1 COUNT 10 STREAMS orders '>'
XACK orders workers <message-id>

# Unacknowledged messages can be claimed by another worker
XAUTOCLAIM orders workers w2 60000 0 COUNT 10
```

**Deep dive:**
- Stream messages stay until trimmed (`MAXLEN ~ 100000`) or deleted. Use trimming to bound memory.
- Consumer groups track a pending entries list (PEL) per consumer. Check it with `XPENDING`; stuck entries need `XCLAIM` or `XAUTOCLAIM`.
- A list queue with `BRPOP` is not acknowledged. If the worker dies after popping, the job is lost unless you use `BRPOPLPUSH` into a processing list.
- Use `BLPOP` with a timeout so workers can shut down cleanly.
- Pub/Sub is great for cache invalidation and UI updates, not for money or critical jobs.
- For durable jobs with scheduling, retries, and backoff, BullMQ on Redis or a dedicated broker may be easier than raw Streams.

**Senior point:** "Queue" means at-least-once delivery and visible failures. Choose Streams or a job library when losing a message is not acceptable.

![Animated: Extra question 11: Pub/Sub vs Streams vs Lists for queues in Redis?](images/anim-sec-04-24.svg)

---

## Extra question 12: How do you find and fix slow Redis commands and hot keys?

**Short answer:** Check `SLOWLOG GET`, measure server latency (`redis-cli --latency`), look for big keys with `redis-cli --bigkeys`, and find hot keys in monitoring (per-key metrics or proxy logs). Common fixes: replace `KEYS` with `SCAN`, break large hashes/sets, batch with pipelines, add local cache, or shard hot keys.

**Easy example:**
```bash
redis-cli SLOWLOG GET 10
redis-cli --latency
redis-cli --bigkeys
redis-cli --memkeys
redis-cli INFO memory | grep used_memory_human
redis-cli INFO stats | grep -E 'keyspace_hits|keyspace_misses'
```

**Deep dive:**
- `KEYS *`, `HGETALL` on a huge hash, and `SMEMBERS` on a huge set block Redis (single-threaded). Use `SCAN`, `HSCAN`, `SSCAN`, `ZSCAN`.
- Delete large keys with `UNLINK` (non-blocking free) instead of `DEL`.
- Pipelining sends many commands in one round trip. It reduces network latency; it does not make a slow command fast.
- A hot key (one product viewed by millions) hits one shard. Add a local in-process cache or split the key with a random suffix.
- Check memory fragmentation (`mem_fragmentation_ratio`). Restart or enable active defrag if it is high.
- A slow script or large Lua loop blocks all clients. Bound loops and data size.

**Senior point:** Redis is single-threaded per shard. One bad command can slow every user. Monitor latency and key sizes from day one.

![Animated: Extra question 12: How do you find and fix slow Redis commands and hot keys?](images/anim-sec-04-25.svg)

---

## Extra question 13: How do you implement rate limiting and distributed locks with Redis?

**Short answer:** For rate limiting, use `INCR` with `EXPIRE` (fixed window), or a sorted set sliding window, or a token bucket Lua script for smooth limits. For locks, `SET key token NX PX ttl`, release with a compare-and-delete Lua script, and keep the critical section short. Always have a database-level guard for critical data.

**Easy example:**
```lua
-- sliding_window.lua: allow N requests per window (seconds)
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local id = ARGV[4]
redis.call("ZREMRANGEBYSCORE", key, 0, now - window)
local count = redis.call("ZCARD", key)
if count >= limit then return 0 end
redis.call("ZADD", key, now, id)
redis.call("PEXPIRE", key, window * 1000)
return 1
```

**Deep dive:**
- Fixed window is simple but allows a burst at the window edge. Sliding window or token bucket is smoother.
- Key rate limits by user ID, API key, and IP separately. Do not trust spoofable headers.
- Use a unique token (UUID) per lock. Release only if the stored token matches; otherwise you delete another owner's lock.
- A lock with a TTL can expire while the work still runs. Use a renewal loop or a fencing token checked by the next resource.
- Redis failover can lose a just-set lock. For payments or stock, use a database unique constraint or transaction as the source of truth.
- For rate limiting at large scale, a dedicated gateway or Redis Cluster with local counters per shard may be needed.

**Senior point:** Rate limiting protects availability; locks coordinate work. Neither replaces the invariants in your database.

![Animated: Extra question 13: How do you implement rate limiting and distributed locks with Redis?](images/anim-sec-04-26.svg)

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
