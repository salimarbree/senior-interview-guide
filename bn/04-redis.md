# ৪. Redis

![Redis cache-aside flow and stampede](../images/redis-cache-aside.png)

## সহজ উদাহরণ: Redis দিয়ে API রেট লিমিট

**ছোট উত্তর:** প্রতি ইউজারের রিকোয়েস্ট একটি ছোট সময়ের জন্য গোনা হয়। `INCR` একক ধাপ, তাই দুটি অ্যাপ সার্ভার একসাথে গুনলেও ভুল হয় না।

**ধাপে ধাপে:**
1. ইউজার ৪২ `API` কল করে; কী তৈরি হয় `rl:42:1200`।
2. `INCR` চলে; প্রথম কলে মান হয় `1`।
3. প্রথম কলেই `EXPIRE` সেট হয় ৬০ সেকেন্ড।
4. মান ১০০ বা কম হলে রিকোয়েস্ট অনুমোদিত।
5. ১০০ ছাড়ালে `429 Too Many Requests` আর `Retry-After` হেডার যায়।

![চলমান ফ্লো: Redis INCR ও EXPIRE দিয়ে রেট লিমিট](../images/anim-bn-04.svg)

**কী হচ্ছে:** Redis একটি সংখ্যা বাড়াচ্ছে, আর ৬০ সেকেন্ড পর সেটি নিজে নিজে মুছে যাবে।

**কেন হচ্ছে:** সীমা ছাড়ালে সার্ভার বাড়তি চাপে ভেঙে পড়তে পারে। Redis-এর atomic কমান্ড থাকায় একাধিক সার্ভারেও হিসাব ঠিক থাকে।

**ইন্টারভিউ টিপ:** বলুন, "রুট ও ইউজার অনুযায়ী Redis-এ কাউন্টার রাখি, TTL দিই, আর সীমা ছাড়ালে 429 দিই।"

![অ্যানিমেশন: সহজ উদাহরণ: Redis দিয়ে API রেট লিমিট](../images/anim-bn-sec-04-1.svg)

---

## প্রশ্ন ৪৩. Redis কী, কেন দ্রুত?

**ছোট উত্তর:** Redis হলো in-memory data store, যা cache, message broker ও database হিসেবে ব্যবহৃত হয়। RAM-এ data থাকে, operation সহজ, core single-threaded বলে lock লাগে না।

**বিস্তারিত:**
- Redis 6+ চাইলে I/O thread ব্যবহার করতে পারে (socket পড়া/লেখা), কিন্তু command execution ক্রমানুসারে হয়।
- ছোট value-তে compact encoding (listpack, intset) ব্যবহার হয়, তাই কম memory।
- Persistent connection ও pipelining network round trip কমায়।
- License পরিবর্তনের পর Valkey (Linux Foundation) একটি maintained open-source fork। জিজ্ঞাসা করলে বলুন।

![অ্যানিমেশন: প্রশ্ন ৪৩. Redis কী, কেন দ্রুত?](../images/anim-bn-sec-04-2.svg)

---

## প্রশ্ন ৪৪. প্রধান data type ও ব্যবহার।

| Type | ব্যবহার |
|------|---------|
| String | JSON cache, counter (`INCR`), distributed lock |
| Hash | Object-এর field, একটি field update |
| List | Queue (`LPUSH`/`BRPOP`), recent item, bounded feed |
| Set | Unique item, tag, `SINTER` দিয়ে common friends |
| Sorted Set | Leaderboard, sliding-window rate limit, score দিয়ে delayed queue |
| Stream | Consumer group সহ event log, replay |
| Bitmap / Bitfield | Daily active user bit, feature flag |
| HyperLogLog | Approximate unique count (০.৮১% error), খুব কম memory |
| Geo | কাছাকাছি জায়গা খোঁজা |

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

![অ্যানিমেশন: প্রশ্ন ৪৪. প্রধান data type ও ব্যবহার।](../images/anim-bn-sec-04-3.svg)

---

## প্রশ্ন ৪৫. Cache-aside ও অন্যান্য caching pattern।

**Cache-aside (lazy loading):**
```python
value = redis.get(key)
if value is None:
    value = db.query(...)
    redis.set(key, value, ex=ttl)
return value
```
- সবচেয়ে বেশি ব্যবহৃত। সহজ, cache fail হলেও চলে।
- খরচ: miss হলে cache ও DB দুইবার অপেক্ষা।

**Write-through:** app একসাথে cache ও DB-তে লেখে। Cache সবসময় fresh, কিন্তু write ধীর; এমন data জমে যা কখনো পড়া হবে না।

**Write-behind:** আগে cache-এ লেখে, পরে async-এ DB-তে। Write খুব দ্রুত, কিন্তু crash-এ data হারার ঝুঁকি। Counter বা telemetry-তে ভালো, টাকার হিসাবে নয়।

**Read-through:** cache library নিজেই miss-এ DB থেকে আনে। Cache-aside-এর মতোই, library-র ভেতরে।

**Write-এর সময় কী করবেন:**
- সাধারণ নিয়ম: DB update করুন, তারপর cache key **delete** করুন। পরের read আবার ভরবে।
- কেন update নয়, delete? Update করলে race-এ ভুল data থাকতে পারে। আর যা পড়া হয় না তা cache-এ জায়গা নেয় না।
- Double-delete: cache delete → DB update → একটু পরে আবার cache delete।
- TTL সবসময় রাখুন (lock বা counter ছাড়া)। এটি invalidation bug-এর safety net।

![অ্যানিমেশন: প্রশ্ন ৪৫. Cache-aside ও অন্যান্য caching pattern।](../images/anim-bn-sec-04-4.svg)

---

## প্রশ্ন ৪৬. Cache stampede, penetration ও breakdown?

**Stampede (thundering herd):** hot key expire হওয়ার সাথে সাথে অনেক request miss করে DB-তে পড়ে।
সমাধান:
- Rebuild lock: `SET lock:key 1 NX EX 10`। একজন rebuild করবে, বাকিরা অপেক্ষা করবে বা পুরোনো data পাবে।
- TTL-এ random jitter, যাতে সব key একসাথে expire না হয়।
- Stale-while-revalidate: পুরোনো value দিন, background-এ নতুন করে ভরুন।
- খুব hot key-তে ছোট TTL-এর local in-process cache।

**Penetration:** এমন key চাওয়া যা DB-তেও নেই, তাই সবসময় miss।
সমাধান: খালি ফলাফল ছোট TTL-এ cache করুন; Bloom filter দিয়ে অসম্ভব key বাদ দিন; input validate করুন।

**Breakdown:** একটি খুব hot key expire হলে একসাথে অনেক request DB-তে যায়।
সমাধান: rebuild lock, বা hot key expire না করিয়ে background-এ refresh।

![অ্যানিমেশন: প্রশ্ন ৪৬. Cache stampede, penetration ও breakdown?](../images/anim-bn-sec-04-5.svg)

---

## প্রশ্ন ৪৭. Eviction policy ও maxmemory।

`maxmemory`-তে পৌঁছালে `maxmemory-policy` অনুযায়ী key সরে যায়।

| Policy | আচরণ |
|--------|------|
| `noeviction` | পূর্ণ হলে write-এ error (default) |
| `allkeys-lru` | সবচেয়ে কম সম্প্রতি ব্যবহৃত key বাদ (cache-এ সাধারণ) |
| `allkeys-lfu` | least frequently used বাদ (Redis 4+) |
| `volatile-lru` / `volatile-lfu` / `volatile-ttl` | শুধু TTL আছে এমন key বাদ |
| `allkeys-random` | যেকোনো key বাদ |

- Redis-এর LRU approximate; প্রতিবার কয়েকটি key sample করে। LFU সম্ভাব্য frequency counter রাখে।
- `INFO memory`, `INFO stats` (`evicted_keys`) দেখুন। বারবার eviction মানে cache ছোট বা TTL ভুল।
- `maxmemory` container limit-এর চেয়ে কম রাখুন, fork ও fragmentation-এর জায়গা রাখুন।

![অ্যানিমেশন: প্রশ্ন ৪৭. Eviction policy ও maxmemory।](../images/anim-bn-sec-04-6.svg)

---

## প্রশ্ন ৪৮. RDB বনাম AOF persistence।

| | RDB | AOF |
|---|-----|-----|
| কী | নির্দিষ্ট সময়ের snapshot | প্রতিটি write command-এর log |
| Size | ছোট | বড় |
| Restart | দ্রুত | ধীর |
| Data loss | snapshot interval পর্যন্ত | `appendfsync` অনুযায়ী |
| ভালো | Backup, দ্রুত recovery | Durability দরকারি data |

**AOF fsync mode:**
- `always`: প্রতিটি write-এ fsync — নিরাপদ, ধীর।
- `everysec` (default): সর্বোচ্চ প্রায় ১ সেকেন্ডের write হারাতে পারে। ভালো balance।
- `no`: OS ঠিক করবে — দ্রুত, কম নিরাপদ।

**Hybrid:** Redis 4+ `aof-use-rdb-preamble yes` — RDB base + AOF delta।

**অপারেশন:**
- Snapshot-এ fork copy-on-write memory নেয়। ব্যস্ত বড় instance-এ fork Redis-কে pause করতে পারে ও সাময়িকভাবে memory দ্বিগুণ হতে পারে।
- Replica RDB save করলে primary-তে চাপ কমে।
- শুধু cache হলে persistence লাগে না।
- `BGSAVE` (non-blocking)। Production-এ `SAVE` এড়িয়ে চলুন।

![অ্যানিমেশন: প্রশ্ন ৪৮. RDB বনাম AOF persistence।](../images/anim-bn-sec-04-7.svg)

---

## প্রশ্ন ৪৯. Replication, Sentinel ও Cluster।

**Replication:**
- এক primary, N replica। Write primary-তে, replica সাধারণত read-only।
- Replication async; failover-এ কিছু acknowledged write হারাতে পারে।
- `WAIT numreplicas timeout` replica-র ack-এর জন্য অপেক্ষা করায়, কিন্তু consensus নয়।
- Replica read (`READONLY`) দিতে পারে, তবে পুরোনো data দিতে পারে।

**Sentinel:**
- আলাদা ছোট process primary ও replica monitor করে।
- quorum Sentinel নির্দিষ্ট সময় primary-কে unreachable দেখলে failover করে: একটি replica-কে primary বানায়, client-কে নতুন address জানায়।
- Production-এ ন্যূনতম ৩টি Sentinel, odd সংখ্যা, আলাদা machine-এ।

**Cluster:**
- ১৬,৩৮৪ hash slot দিয়ে data একাধিক primary-তে ভাগ হয়। প্রতিটি shard-এ replica থাকে।
- `CLUSTER SLOTS` / `CLUSTER NODES`।
- Multi-key operation-এ সব key একই slot-এ হতে হবে (hash tag: `{user:1}:profile`)।
- Client-কে cluster redirect (MOVED/ASK) বুঝতে হবে।
- Cluster scale ও auto failover দুটোই দেয়, কিন্তু managed service ছাড়া চালানো কঠিন।

![অ্যানিমেশন: প্রশ্ন ৪৯. Replication, Sentinel ও Cluster।](../images/anim-bn-sec-04-8.svg)

---

## প্রশ্ন ৫০. Redis দিয়ে distributed lock।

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
প্রতিটি owner-এর আলাদা token থাকবে, যাতে অন্যের lock মুছে না ফেলে।

**সমস্যা:**
- Holder কাজ করছে কিন্তু TTL শেষ হয়ে গেল (GC pause, ধীর network)। Watchdog দিয়ে TTL বাড়ান, এবং fencing token ব্যবহার করুন যাতে পুরোনো holder commit করতে না পারে।
- Redlock নিয়ে বিতর্ক আছে: clock drift বা pause-এ দুইজন lock পেতে পারে। কঠোর correctness দরকার হলে etcd/ZooKeeper, বা operation idempotent করুন।
- শুধু "একসাথে দুবার চলবে না" এমন lock-এ Redis ঠিক আছে।

![অ্যানিমেশন: প্রশ্ন ৫০. Redis দিয়ে distributed lock।](../images/anim-bn-sec-04-9.svg)

---

## প্রশ্ন ৫১. Transaction, Lua ও pipelining।

- **MULTI/EXEC:** মাঝের command একসাথে চলে, কিন্তু rollback নেই। Runtime error হলে আগের command ফেরে না। **WATCH** optimistic lock: watched key বদলালে EXEC nil দেয়, retry করুন।
- **Lua (`EVAL`):** server-এ atomic-ভাবে চলে; compare-and-set, rate limiter, lock-এ ব্যবহৃত। Deterministic ও দ্রুত হতে হবে (server block করে)। Redis 7-এ Functions (`FUNCTION LOAD`)।
- **Pipelining:** এক round trip-এ অনেক command। Networkে বড় গতি বাড়ে, কিন্তু atomic নয়।

![অ্যানিমেশন: প্রশ্ন ৫১. Transaction, Lua ও pipelining।](../images/anim-bn-sec-04-10.svg)

---

## প্রশ্ন ৫২. Pub/Sub বনাম Streams।

- **Pub/Sub:** fire-and-forget। Storage, ACK, replay নেই। Slow বা disconnected subscriber message হারায়। সাধারণ notification, cache invalidation, presence-এ ভালো।
- **Streams:** append-only log। প্রতিটি entry-র ID থাকে। Consumer group position ও ACK রাখে। যেকোনো ID থেকে replay করা যায়। Redis থাকলে ছোট event processing-এ ভালো, তবে Kafka-র পূর্ণ বিকল্প নয়।

![অ্যানিমেশন: প্রশ্ন ৫২. Pub/Sub বনাম Streams।](../images/anim-bn-sec-04-11.svg)

---

## প্রশ্ন ৫৩. সাধারণ Redis সমস্যা ও production check।

- **Hot key:** একটি key-এ সব traffic, একটি shard-এ চাপ। সমাধান: local cache, key split, replica read।
- **Big key:** ১০ লক্ষ element-এর list/hash পড়া বা মুছতে অনেক সময়, single thread block হয়। Split করুন, `UNLINK` (async delete), `KEYS *` বা বড় `HGETALL` এড়ান। `SCAN` + COUNT।
- **Blocking command:** `KEYS`, `FLUSHALL`, `SORT`, বড় `MGET` সব client আটকে দেয়। `SCAN` ব্যবহার করুন।
- **Connection storm:** প্রতি request-এ নতুন connection খুলবেন না। Connection pool ও persistent connection।
- **Memory fragmentation:** `INFO memory`-তে `mem_fragmentation_ratio`; দরকারে `activedefrag`।
- **Monitoring:** used_memory, evicted_keys, hit rate, connected_clients, blocked_clients, ops/sec, slowlog।
- **Key naming:** `object:id:field`, app prefix, প্রতিটি key-এর TTL পরিকল্পনা।

![অ্যানিমেশন: প্রশ্ন ৫৩. সাধারণ Redis সমস্যা ও production check।](../images/anim-bn-sec-04-12.svg)

---

## প্রশ্ন ৫৪. Production-এ Redis কীভাবে deploy করবেন?

- সম্ভব হলে managed service (ElastiCache, Azure Cache, Memorystore, Redis Cloud)।
- নাহলে Redis Cluster বা Sentinel, odd quorum, আলাদা node, failover test করা।
- `maxmemory` ও policy সেট করুন। `requirepass` ও ACL; বিপজ্জনক command (`FLUSHALL`, `CONFIG`) disable/rename।
- Private network; TLS।
- Cache নয় এমন data-র backup।
- Capacity: fork ও headroom ধরে ১.৫–২ গুণ memory।

![অ্যানিমেশন: প্রশ্ন ৫৪. Production-এ Redis কীভাবে deploy করবেন?](../images/anim-bn-sec-04-13.svg)

---

## অতিরিক্ত প্রশ্ন ১: DEL, UNLINK আর key expiry-র পার্থক্য কী?

**ছোট উত্তর:** `DEL` key আর value সাথে সাথে মুছে দেয়; বড় value-এ এটি main thread block করতে পারে। `UNLINK` key আগে মুছে দেয়, memory পরে background-এ free করে। Expiry (`EXPIRE`/TTL) নির্দিষ্ট সময় পরে key মুছে দেয়, lazy আর active expiration মিলে।

**উদাহরণ:**
```bash
redis-cli DEL user:1
redis-cli UNLINK big:hash
redis-cli SET session:abc data EX 3600
redis-cli TTL session:abc
```

**বিস্তারিত:**
- বড় hash, list বা set মুছতে `UNLINK` ব্যবহার করুন। `DEL` synchronous।
- Expiry মানে ঠিক সেই সেকেন্ডে key মুছে যাওয়া নয়। Access-এ lazy expiry হয়, আর periodic active expiry চলে।
- `SET key val EX 60` atomic ভাবে value আর TTL সেট করে। `SET` আর `EXPIRE` আলাদা করলে মাঝে TTL ছাড়া key থাকতে পারে।
- `TTL` = `-1` মানে TTL নেই, `-2` মানে key নেই।
- Eviction আর expiry আলাদা: memory চাপে `maxmemory-policy` key evict করে, TTL অনুযায়ী নয়।
- Replica বা AOF-তে expiry/eviction থেকে মুছে যাওয়ার নির্দেশ যায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: DEL, UNLINK আর key expiry-র পার্থক্য কী?](../images/anim-bn-sec-04-14.svg)

---

## অতিরিক্ত প্রশ্ন ২: Session store হিসেবে Redis কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** Redis-এ session রাখুন: key `sess:<id>`, value user data (hash বা JSON), আর TTL session timeout। Cookie-তে শুধু random session id দিন। `HttpOnly`, `Secure`, `SameSite` সেট করুন। এতে scaling আর logout revocation সহজ হয়।

**উদাহরণ:**
```js
await redis.set(`sess:${sid}`, JSON.stringify({ userId: 5 }), { EX: 86400 });
const raw = await redis.get(`sess:${sid}`);
const session = raw ? JSON.parse(raw) : null;
```

**বিস্তারিত:**
- Session id অবশ্যই random আর অনুমান করা কঠিন হবে (crypto random, কমপক্ষে 128 bit)।
- Key-তে prefix আর TTL দিন। Login-এ নতুন session id বানিয়ে session fixation এড়ান।
- Logout-এ `DEL` করুন। Password বদলালে user-এর সব session মুছে দিন (user থেকে session-এর index রাখুন)।
- Redis down হলে কী হবে ঠিক করুন: request fail, নাকি সীমিত পরিষেবা? Replication/HA দিয়ে ঝুঁকি কমান।
- Session-এ sensitive data কম রাখুন। User id আর permission যথেষ্ট।
- Cookie flags আর CSRF protection (SameSite + token) ব্যবহার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Session store হিসেবে Redis কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-04-15.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Redis আর Memcached-এর পার্থক্য কী?

**ছোট উত্তর:** Redis-এ অনেক বেশি সুবিধা: data structure, persistence, replication ও HA, pub/sub, stream, Lua আর transaction। Memcached শুধু simple key-value string cache; multi-threaded আর memory-efficient। খুব বড় scale-এ শুধু cache দরকার হলে Memcached এখনও কাজ করে।

**বিস্তারিত:**
- Redis command এক thread-এ চলে (নতুন version-এ কিছু I/O thread আছে)। Memcached multi-threaded।
- Memcached-এ LRU eviction ছাড়া অনেক feature নেই: TTL আছে, কিন্তু list/hash/set নেই।
- Redis-এ RDB/AOF persistence আছে। Memcached শুধু cache, restart-এ সব হারায়।
- Redis Cluster server-side sharding দেয়; Memcached-এ sharding client-কে করতে হয়।
- Redis-এ প্রতি key-তে memory overhead বেশি হতে পারে। Simple key-value-তে Memcached সস্তা।
- Team-এর অভিজ্ঞতা আর infrastructure দেখে সিদ্ধান্ত নিন। Redis আগে থেকেই থাকলে cache-ও Redis-এ করা সহজ।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Redis আর Memcached-এর পার্থক্য কী?](../images/anim-bn-sec-04-16.svg)

---

## অতিরিক্ত প্রশ্ন ৪: Redis-কে কীভাবে সুরক্ষিত করবেন?

**ছোট উত্তর:** Redis public internet-এ খুলবেন না। Private interface-এ `bind` করুন, firewall বা security group দিন। `requirepass` বা ACL user দিয়ে auth, TLS (`rediss`), dangerous command disable বা rename করুন, আর non-root হিসেবে চালান। Network isolation-ই মূল রক্ষা।

**উদাহরণ:**
```conf
bind 127.0.0.1 -::1
protected-mode yes
requirepass <strong-password>
rename-command FLUSHALL ""
rename-command KEYS ""
```

**বিস্তারিত:**
- Cloud security group দিয়ে শুধু app host-কে Redis port-এ ঢুকতে দিন।
- ACL দিয়ে per-app user বানান: command allowlist আর key pattern (`~orders:*`)।
- `protected-mode yes` আর শক্ত password দিন। TLS থাকলে `rediss://` ব্যবহার করুন।
- `FLUSHALL`, `FLUSHDB`, `CONFIG`, `DEBUG` disable বা rename করুন।
- Production-এ `KEYS *` চালাবেন না। `SCAN` ব্যবহার করুন।
- Container/pod non-root হিসেবে চালান। Volume permission আর resource limit সেট করুন।
- Backup encrypt করুন। Redis version pin করে patch করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: Redis-কে কীভাবে সুরক্ষিত করবেন?](../images/anim-bn-sec-04-17.svg)

---

## অতিরিক্ত প্রশ্ন ৫: Redis hash-এ object কীভাবে রাখবেন?

**ছোট উত্তর:** Redis hash একটা key-এর ভেতরে field-value জোড়া রাখে। পুরো object না বদলে একটা field update করা যায়, আর `HMGET` দিয়ে দরকারি field পড়া যায়। ছোট object-এর জন্য JSON string-এর চেয়ে ভালো।

**উদাহরণ:**
```python
redis.hset(f"user:{uid}", mapping={"name": "Ravi", "city": "Dhaka"})
redis.hget(f"user:{uid}", "city")       # "Dhaka"
redis.hgetall(f"user:{uid}")
redis.hdel(f"user:{uid}", "city")
```

**বিস্তারিত:**
- Hash-এ nested object langsung রাখা যায় না। Nested হলে JSON string field-এ রাখুন বা আলাদা hash বানান।
- `HGETALL` সব field আনে। বড় hash-এ `HSCAN` ব্যবহার করুন।
- Expiry পুরো key-তে (`EXPIRE key`), আলাদা field-এ নয়।
- `HSET` atomic ভাবে field update করে। Counter-এর জন্য `HINCRBY` ব্যবহার করুন।
- ছোট hash কম জায়গা নেয় (listpack encoding)। Threshold config দেখুন।
- সব value string হয়ে যায়। Number দরকারে parse করুন।
- নতুন field যোগ করা সহজ। পুরোনো field-এর জন্য default বা migration plan রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: Redis hash-এ object কীভাবে রাখবেন?](../images/anim-bn-sec-04-18.svg)

---

## অতিরিক্ত প্রশ্ন ৬: কোন কাজে কোন Redis data structure ব্যবহার করবেন?

**ছোট উত্তর:** Counter, token, আর সহজ cache মানে string। অল্প field-এর object-এ hash। Queue আর সাম্প্রতিক item-এ list। Unique সদস্যতা আর tag-এ set। Leaderboard আর সময়-ক্রম ডাটায় sorted set। Consumer group-সহ event log-এ stream। আনুমানিক unique গণনায় HyperLogLog, আর সংক্ষিপ্ত flag-এ bitmap।

**উদাহরণ:**
```bash
# String: cache + counter
SET page:42 '<html>...' EX 300
INCR stats:page:42:views

# Hash: user session field
HSET session:abc user_id 7 role admin
HGET session:abc role

# Set: unique tag
SADD post:42:tags redis sql
SMEMBERS post:42:tags

# Sorted set: leaderboard (বেশি score আগে)
ZADD leaderboard 1200 alice 950 bob
ZREVRANGE leaderboard 0 9 WITHSCORES

# Stream: consumer group-সহ event
XADD events '*' type order_paid amount 500
XGROUP CREATE events workers 0 MKSTREAM
XREADGROUP GROUP workers w1 COUNT 10 STREAMS events '>'
```

**বিস্তারিত:**
- Object-এ অনেক আলাদা string key-র চেয়ে hash ভালো: এক key, কম round trip, ছোট field-এ memory সঞ্চয়।
- `LPUSH`/`BRPOP`-সহ list সহজ queue, কিন্তু ack নেই। Consumer group, pending entry, replay দরকার হলে Stream।
- Sorted set range query আর rank সমর্থন করে। Timeline-এ score হিসেবে timestamp দিন।
- HyperLogLog প্রতি key-তে প্রায় ১২ KB নেয় আর গণনায় ~০.৮১% ভুল দেয়। হুবহু গণনায় নয়।
- Bitmap প্রতিটি user-এর জন্য এক bit নেয়: `SETBIT dau:2026-12-18 42 1`।
- অভ্যাস নয়, দরকারি query (সদস্যতা, rank, ক্রম, uniqueness) দেখে structure বাছুন।

**সিনিয়র উত্তর:** সঠিক data structure অ্যাপের দিকে filter করা কমায় আর round trip কমায়। বাছার আগে command আর তার time complexity জানুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৬: কোন কাজে কোন Redis data structure ব্যবহার করবেন?](../images/anim-bn-sec-04-27.svg)

---

## অতিরিক্ত প্রশ্ন ৭: Redis-এ cache key আর TTL কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** `app:env:entity:id`-এর মতো স্পষ্ট namespace আর version prefix দিন। Key ছোট কিন্তু পড়ার মতো রাখুন। প্রতিটি cache key-তে TTL দিন, expiry ছড়াতে jitter যোগ করুন, আর write-এ key দিয়ে invalidate করুন। Hit rate মাপুন, আর user-specific ডাটা shared key-তে কখনো cache করবেন না।

**উদাহরণ:**
```bash
# Key design
SET shop:v2:product:42 '{"name":"Phone"}' EX 300

# অ্যাপ কোডে jitter: ttl = 300 + random(0..60)
# আপডেটে invalidate
DEL shop:v2:product:42

# Version বদলে সব product invalidate (পুরোনো key TTL-এ expire)
# old: shop:v2:product:42 -> new: shop:v3:product:42
```

**বিস্তারিত:**
- Version prefix (`v2`) দিয়ে সব key একসাথে না মুছেই cache গঠন বদলানো যায়। পুরোনো key নিজে থেকেই expire হয়।
- TTL jitter হাজার হাজার key একই সেকেন্ডে expire হওয়ার "thundering herd" এড়ায়।
- শুধু endpoint-এর দরকারি ডাটা রাখুন। পূর্ণ ORM object নয়, serialized response cache করুন।
- অনেক অ্যাপ এক Redis শেয়ার করলে `app:env` prefix দিন; কড়া বিচ্ছিন্নতায় আলাদা Redis logical database বা instance।
- Key-তে কাঁচা personal ডাটা (ইমেইল, ফোন) রাখবেন না, কারণ key log আর monitoring-এ দেখা যেতে পারে।
- `keyspace_hits`, `keyspace_misses`, memory, আর eviction দেখুন। ৫০% hit rate জটিলতা সমর্থন করে না।
- একসাথে expire হওয়া hot key-এ Node caching প্যাটার্নের মতো lock বা single-flight।

**সিনিয়র উত্তর:** Key نام service-এর মধ্যে API। নথিভুক্ত করুন, আর value-র গঠন বদলালে version বদলান।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৭: Redis-এ cache key আর TTL কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-04-20.svg)

---

## অতিরিক্ত প্রশ্ন ৮: Redis-এ atomic update কীভাবে করবেন আর race condition এড়াবেন?

**ছোট উত্তর:** সম্ভব হলে একটিমাত্র atomic command (`INCR`, `SET NX`, `HSETNX`, `ZADD`)। একাধিক ধাপের কাজ atomic হতে হলে Lua script। Optimistic locking-এ `WATCH`/`MULTI`/`EXEC`। Distributed lock (`SET key token NX PX 10000`)-এ unique token আর নিরাপদ release দরকার, বা Redlock-এর মতো library।

**উদাহরণ:**
```lua
-- release.lua: lock এখনো আমার হলে তবেই মুছুন
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
```
```bash
# ১০ সেকেন্ড TTL-সহ lock নিন
SET lock:order:42 my-token NX PX 10000

# Script দিয়ে release (atomic check + delete)
EVAL "$(cat release.lua)" 1 lock:order:42 my-token
```

**বিস্তারিত:**
- দুটি আলাদা কমান্ড একসাথে atomic নয়। `GET` তারপর `SET` race করতে পারে; `SET key value NX` বা Lua script ব্যবহার করুন।
- Lua script server-এ এক একক হিসেবে চলে। ছোট রাখুন আর বিশাল ডাটার loop এড়ান।
- `WATCH` key চিহ্নিত করে; `EXEC`-এর আগে watched key বদলালে transaction ব্যর্থ হয়, আবার চেষ্টা করুন।
- TTL ছাড়া lock holder crash করলে lock চিরকাল থাকতে পারে। Unique token ছাড়া lock ভুল মালিক মুছতে পারে।
- Holder কাজ চলাকালেই lock expire হতে পারে। Fencing token দিন বা critical অংশ ছোট রাখুন।
- টাকা বা stock-এ Redis failover-এ lock হারালে Redis lock যথেষ্ট নয়। চূড়ান্ত রক্ষায় database constraint।

**সিনিয়র উত্তর:** সঠিকতার জন্য database constraint, আর duplicate কাজ কমাতে Redis lock। Lock ভুল হলেও সিস্টেম নিরাপদ থাকা উচিত।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৮: Redis-এ atomic update কীভাবে করবেন আর race condition এড়াবেন?](../images/anim-bn-sec-04-21.svg)

---

## অতিরিক্ত প্রশ্ন ৯: Redis persistence কীভাবে কাজ করে, আর কী বাছবেন?

**ছোট উত্তর:** RDB নির্দিষ্ট সময়ে snapshot নেয়; AOF প্রতিটি write command log করে। RDB সংক্ষিপ্ত আর দ্রুত load হয়; AOF কম ডাটা হারাতে পারে (`appendfsync`-এর উপর নির্ভর), কিন্তু ফাইল বড়। শুধু cache-এ persistence ঐচ্ছিক। Session বা lock-এ কত loss মানবেন ঠিক করুন, আর আসল ডাটা স্থায়ী database-এ রাখুন।

**উদাহরণ:**
```conf
# redis.conf - প্রতি সেকেন্ডে fsync-সহ AOF
appendonly yes
appendfsync everysec

# RDB snapshot
dir /var/lib/redis
save 900 1
save 300 10
```
```bash
# হাতে snapshot আর info
redis-cli BGSAVE
redis-cli INFO persistence
```

**বিস্তারিত:**
- `appendfsync everysec` crash-এ প্রায় এক সেকেন্ডের write হারাতে পারে। `always` ধীর; `no` OS-কে ঠিক করতে দেয়।
- RDB snapshot process fork করে। বড় ডাটাসেটে fork আর disk write latency বাড়াতে পারে; off-peak-এ schedule করুন।
- AOF rewrite log সংক্ষিপ্ত করে। AOF আর RDB দুটোর জন্যই disk space দেখুন।
- Replication backup নয়। ভুল delete বা corruption replica-তে কপি হতে পারে। ডাটা গুরুত্বপূর্ণ হলে বাইরের backup রাখুন।
- শুধু cache হলে disk আর fork খরচ কমাতে persistence বন্ধ করতে পারেন। Restart-এ cache cold start হয়।
- Restore টেস্ট করুন: RDB/AOF কপি করে নতুন Redis চালান আর key ও TTL যাচাই করুন।

**সিনিয়র উত্তর:** আগে ডাটার শ্রেণি ঠিক করুন: cache (loss চলবে), session (loss মানে আবার login), queue (loss বাগ)। তারপর সেই শ্রেণির মতো persistence আর replication বাছুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৯: Redis persistence কীভাবে কাজ করে, আর কী বাছবেন?](../images/anim-bn-sec-04-22.svg)

---

## অতিরিক্ত প্রশ্ন ১০: Redis Sentinel বনাম Cluster বনাম managed service?

**ছোট উত্তর:** এক primary আর replica-র high availability-তে Sentinel: monitor করে, failure-এ replica promote করে, client-কে নতুন primary জানায়। ডাটা বা write throughput এক node-এ না ফিটলে Redis Cluster: key কে shard করে। Backup, failover, upgrade অন্যকে সামলাতে দিলে managed Redis।

**উদাহরণ:**
```bash
# Sentinel অবস্থা
redis-cli -p 26379 SENTINEL masters
redis-cli -p 26379 SENTINEL get-master-addr-by-name mymaster

# Cluster অবস্থা আর key slot
redis-cli -c -p 7000 CLUSTER INFO
redis-cli -c -p 7000 CLUSTER KEYSLOT user:42
```

**বিস্তারিত:**
- Sentinel-এ বিজোড় সংখ্যক sentinel (অন্তত ৩) আর failover-এ quorum লাগে। একক sentinel failure-এর একক বিন্দু।
- Client-কে Sentinel বা Cluster সমর্থন করতে হবে। এক host-এ দেখা পুরোনো client config failover-এ ভাঙবে।
- Cluster hash slot (১৬৩৮৪) দিয়ে ডাটা shard করে। Multi-key কাজ একই slot-এ থাকলে তবেই চলে, hash tag দিয়ে `user:{42}:profile` আর `user:{42}:orders`।
- Cluster failover আর resharding monitoring দাবি করে। কিছু command (`KEYS`, slot জুড়ে multi-key transaction) সীমিত।
- Network partition-এ split brain হতে পারে। Promote-এ Sentinel-এর majority দরকার; client-কে নতুন primary-তে reconnect করতে ডিজাইন করুন।
- Managed service patching আর backup সামলায়, কিন্তু failover সময় আর data loss সীমার SLA পড়ুন।

**সিনিয়র উত্তর:** High availability ফ্রি নয়: failover আচরণ আর client জটিলতা যোগ করে। বেশিরভাগ অ্যাপে টেস্ট করা failover-সহ managed HA Redis হাতে বানানো Sentinel-এর চেয়ে চালানো সহজ।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১০: Redis Sentinel বনাম Cluster বনাম managed service?](../images/anim-bn-sec-04-23.svg)

---

## অতিরিক্ত প্রশ্ন ১১: Redis queue-তে Pub/Sub বনাম Streams বনাম List?

**ছোট উত্তর:** Pub/Sub fire-and-forget: সেদিন connected subscriber-ই message পায়। `LPUSH`/`BRPOP`-সহ List সহজ queue, কিন্তু pop-এর পর consumer crash করলে message হারায়। Consumer group-সহ Streams message রাখে, acknowledgement, retry, আর replay দেয়। নির্ভরযোগ্য কাজের queue-তে Streams; live notification-এ Pub/Sub।

**উদাহরণ:**
```bash
# Pub/Sub (persistence নেই)
SUBSCRIBE notifications
PUBLISH notifications '{"type":"order_paid"}'

# Consumer group আর ack-সহ Stream
XADD orders '*' order_id 42 status paid
XGROUP CREATE orders workers 0 MKSTREAM
XREADGROUP GROUP workers w1 COUNT 10 STREAMS orders '>'
XACK orders workers <message-id>

# Ack না হওয়া message অন্য worker নিতে পারে
XAUTOCLAIM orders workers w2 60000 0 COUNT 10
```

**বিস্তারিত:**
- Stream message trim (`MAXLEN ~ 100000`) বা delete না করা পর্যন্ত থাকে। Memory সীমিত রাখতে trim করুন।
- Consumer group প্রতি consumer-এ pending entries list (PEL) রাখে। `XPENDING` দেখুন; আটকে থাকা entry-তে `XCLAIM` বা `XAUTOCLAIM`।
- `BRPOP`-সহ list queue ack করে না। Pop-এর পর worker মরে গেলে job হারায়, যদি না `BRPOPLPUSH` দিয়ে processing list-এ নেন।
- Worker যেন পরিষ্কারভাবে বন্ধ হয়, তাই timeout-সহ `BLPOP`।
- Pub/Sub cache invalidation আর UI আপডেটে দারুণ, টাকা বা গুরুত্বপূর্ণ job-এ নয়।
- Scheduling, retry, backoff-সহ স্থায়ী job-এ Redis-এর BullMQ বা আলাদা broker raw Streams-এর চেয়ে সহজ হতে পারে।

**সিনিয়র উত্তর:** "Queue" মানে at-least-once delivery আর দৃশ্যমান ব্যর্থতা। Message হারানো চলবে না হলে Streams বা job library নিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১১: Redis queue-তে Pub/Sub বনাম Streams বনাম List?](../images/anim-bn-sec-04-24.svg)

---

## অতিরিক্ত প্রশ্ন ১২: ধীর Redis command আর hot key কীভাবে খুঁজে ঠিক করবেন?

**ছোট উত্তর:** `SLOWLOG GET` দেখুন, server latency মাপুন (`redis-cli --latency`), `redis-cli --bigkeys` দিয়ে বড় key খুঁজুন, আর monitoring (per-key metric বা proxy log)-এ hot key খুঁজুন। সাধারণ সমাধান: `KEYS`-এর বদলে `SCAN`, বড় hash/set ভাগ করা, pipeline দিয়ে batch, local cache, বা hot key shard করা।

**উদাহরণ:**
```bash
redis-cli SLOWLOG GET 10
redis-cli --latency
redis-cli --bigkeys
redis-cli --memkeys
redis-cli INFO memory | grep used_memory_human
redis-cli INFO stats | grep -E 'keyspace_hits|keyspace_misses'
```

**বিস্তারিত:**
- `KEYS *`, বিশাল hash-এ `HGETALL`, আর বিশাল set-এ `SMEMBERS` Redis ব্লক করে (single-threaded)। `SCAN`, `HSCAN`, `SSCAN`, `ZSCAN` ব্যবহার করুন।
- বড় key `DEL`-এর বদলে `UNLINK` (non-blocking free) দিয়ে মুছুন।
- Pipelining এক round trip-এ অনেক command পাঠায়। নেটওয়ার্ক latency কমায়; ধীর command দ্রুত করে না।
- Hot key (লক্ষ লক্ষ view হওয়া একটি product) এক shard-এ পড়ে। Local in-process cache যোগ করুন বা random suffix দিয়ে key ভাগ করুন।
- Memory fragmentation (`mem_fragmentation_ratio`) দেখুন। বেশি হলে restart করুন বা active defrag চালু করুন।
- ধীর script বা বড় Lua loop সব client ব্লক করে। Loop আর ডাটার আকার সীমিত করুন।

**সিনিয়র উত্তর:** Redis প্রতি shard-এ single-threaded। একটি খারাপ command সব user ধীর করতে পারে। প্রথম দিন থেকেই latency আর key size monitor করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১২: ধীর Redis command আর hot key কীভাবে খুঁজে ঠিক করবেন?](../images/anim-bn-sec-04-25.svg)

---

## অতিরিক্ত প্রশ্ন ১৩: Redis দিয়ে rate limiting আর distributed lock কীভাবে করবেন?

**ছোট উত্তর:** Rate limiting-এ `INCR`-এর সাথে `EXPIRE` (fixed window), বা sorted set sliding window, বা মসৃণ সীমায় token bucket Lua script। Lock-এ `SET key token NX PX ttl`, compare-and-delete Lua script দিয়ে release, আর critical অংশ ছোট রাখুন। গুরুত্বপূর্ণ ডাটায় সবসময় database-level guard রাখুন।

**উদাহরণ:**
```lua
-- sliding_window.lua: window (সেকেন্ড)-এ N request allow করুন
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

**বিস্তারিত:**
- Fixed window সহজ, কিন্তু window-এর সীমানায় burst দিতে দেয়। Sliding window বা token bucket মসৃণ।
- User ID, API key, আর IP আলাদাভাবে limit করুন। জাল করা যায় এমন header বিশ্বাস করবেন না।
- প্রতি lock-এ unique token (UUID)। Stored token মিললেই তবেই release; না হলে অন্য মালিকের lock মুছে ফেলবেন।
- TTL-সহ lock কাজ চলাকালে expire হতে পারে। Renewal loop বা পরের resource যে fencing token দেখে, তা ব্যবহার করুন।
- Redis failover-এ সদ্য বসানো lock হারাতে পারে। টাকা বা stock-এ database unique constraint বা transaction-ই সত্যের উৎস।
- বড় স্কেলে rate limiting-এ dedicated gateway বা প্রতি shard-এ local counter-সহ Redis Cluster লাগতে পারে।

**সিনিয়র উত্তর:** Rate limiting availability রক্ষা করে; lock কাজ সমন্বয় করে। দুটোই database-এর নিয়মের বিকল্প নয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৩: Redis দিয়ে rate limiting আর distributed lock কীভাবে করবেন?](../images/anim-bn-sec-04-26.svg)

---

## Scenario প্রশ্ন

**"কয়েক মিনিট পরপর Database load বাড়ে, কিন্তু cache hit rate মোটামুটি ভালো। কারণ?"**
- hot key-এর দল একসাথে expire → stampede। TTL jitter ও rebuild lock দিন।
- Periodic বড় `KEYS *` বা analytics query Redis block করছে → slowlog দেখুন।
- রাতের job একসাথে অনেক key invalidate করছে।

**"সব key-তে TTL আছে, তবু Redis memory বাড়ছে।"**
- `maxmemory-policy` দেখুন: `noeviction` হলে write fail করে, key access না হওয়া পর্যন্ত মুছে না।
- সব key-এ আসলেই TTL আছে কি না sample দেখুন (`SCAN` + `TTL`)।
- বাড়তে থাকা list (LTRIM দিন), MAXLEN ছাড়া Stream, বা TTL না থাকা key।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-04-19.svg)
