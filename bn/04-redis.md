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
