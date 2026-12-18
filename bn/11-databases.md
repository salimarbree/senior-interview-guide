# ১১. ডাটাবেস (সিনিয়র রোল)

![Index কেন query দ্রুত করে](../images/database-index.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): full scan প্রতিটি row পড়ে। Index তিন ধাপে row খুঁজে পায়।

![অ্যানিমেশন: full table scan বনাম index lookup](../images/anim-db-index.svg)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): bank transfer দুটি পরিবর্তন একসাথে commit করে, বা দুটোই rollback করে। Commit-এর আগে অন্য ইউজার পুরোনো অবস্থা দেখে।

![অ্যানিমেশন: ACID transaction — commit ও rollback](../images/anim-acid-transaction.svg)

## সহজ কথায়

- Transaction হয় সব, নয় কিছুই না। এটাই ACID-এর "A"।
- Index হলো ডাটাবেসের বইয়ের সূচি। দ্রুত row খুঁজে দেয়।
- ডাটাবেস আসলে কী করছে দেখতে `EXPLAIN ANALYZE` পড়ুন।
- Replica হলো পড়ার কপি। সামান্য পিছিয়ে থাকতে পারে।
- Backup restore টেস্ট করুন। টেস্ট না করা backup আসলে backup নয়।
- Connection pool করুন। প্রতিটি query-তে timeout দিন।

**ফ্রি ভিডিও দেখুন:**
- [Database indexes explained](https://www.youtube.com/results?search_query=database+indexes+explained)
- [SQL EXPLAIN ANALYZE tutorial](https://www.youtube.com/results?search_query=sql+explain+analyze+tutorial)
- [Database isolation levels explained](https://www.youtube.com/results?search_query=database+isolation+levels+explained)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-11-1.svg)

---

## সহজ উদাহরণ: API একটি ডাটাবেস connection ধার করে

**ছোট উত্তর:** ডাটাবেস connection খোলা ধীর। Pool কয়েকটি খোলা connection রাখে। প্রতিটি request একটি ধার করে, query চালায়, আর ফেরত দেয়।

**ধাপে ধাপে:**
1. একটি request আসে আর ডাটাবেস দরকার।
2. সে connection pool-এর কাছে একটি খালি connection চায়।
3. সেই connection-এ SQL চালায় আর row ফেরত পায়।
4. সাথে সাথে connection pool-কে ফেরত দেয়।
5. Pool খালি হলে request queue-তে অপেক্ষা করে।

```python
from psycopg_pool import ConnectionPool

pool = ConnectionPool(conninfo="dbname=app", min_size=2, max_size=10)

with pool.connection() as conn:      # borrow
    rows = conn.execute("SELECT id, email FROM users").fetchall()
# connection is returned here
```

![চলমান ফ্লো: connection ধার, query, ফেরত](../images/anim-bn-11.svg)

**কী হচ্ছে:** Connection আবার ব্যবহার করায় প্রতি request-এ handshake খরচ বাঁচে।

**কেন হচ্ছে:** ছোট max size ডাটাবেসকে অনেক খোলা session থেকে বাঁচায়। ছোট query আর দ্রুত ফেরত দিলে queue ছোট থাকে।

**ইন্টারভিউ টিপ:** বলুন, "Pool size DB capacity-র সাথে মেলে। Connection leak হলে পুরো API থেমে যেতে পারে।"

![অ্যানিমেশন: সহজ উদাহরণ: API একটি ডাটাবেস connection ধার করে](../images/anim-bn-sec-11-2.svg)

---

## প্রশ্ন ১. ACID ব্যাখ্যা করুন।

**ছোট উত্তর:** Atomicity, Consistency, Isolation, Durability। Transaction হয় সব, নয় কিছুই না; DB-কে বৈধ অবস্থার মধ্যে রাখে; অন্য transaction থেকে আলাদা থাকে; আর commit-এর পরে crash হলেও টিকে থাকে।

**বিস্তারিত:**
- **Atomicity:** transaction log/undo log দিয়ে। Rollback আগের অবস্থা ফেরায়।
- **Consistency:** constraint (FK, unique, check) আর অ্যাপের invariant commit-এ ঠিক থাকে। কিছু DB দেখায়, বাকিটা অ্যাপ।
- **Isolation:** isolation level দিয়ে নিয়ন্ত্রিত। বেশিরভাগ সিস্টেম MVCC ব্যবহার করে, যাতে reader আর writer একসাথে চলে।
- **Durability:** commit আগে টেকসই log-এ লেখা হয় (Postgres-এ WAL, MySQL-এ redo log/binlog)। গতির জন্য `fsync` বন্ধ করলে durability দুর্বল হয়।
- Durability replication-এর উপরও নির্ভর করে: async replica failover-এ সাম্প্রতিক commit হারাতে পারে। Sync replication latency-র বিনিময়ে নিরাপত্তা দেয়।

![অ্যানিমেশন: প্রশ্ন ১. ACID ব্যাখ্যা করুন।](../images/anim-bn-sec-11-3.svg)

---

## প্রশ্ন ২. Isolation level আর তারা কোন anomaly ঠেকায়?

| Level | Dirty read | Non-repeatable read | Phantom read | নোট |
|-------|-----------|---------------------|--------------|------|
| Read uncommitted | হ্যাঁ | হ্যাঁ | হ্যাঁ | খুব কম ব্যবহৃত |
| Read committed | না | হ্যাঁ | হ্যাঁ | Postgres ডিফল্ট; statement-level snapshot |
| Repeatable read | না | না | তত্ত্বে সম্ভব | MySQL InnoDB ডিফল্ট; প্রথম read-এ snapshot |
| Serializable | না | না | না | Conflict ধরে; abort করে retry চাইতে পারে |

**বিস্তারিত:**
- **Dirty read:** uncommitted ডাটা পড়া।
- **Non-repeatable read:** একই row দুবার পড়লে আলাদা মান, কারণ মাঝে অন্য transaction commit করেছে।
- **Phantom read:** একই range query নতুন row ফেরত দেয়।
- Write skew: দুটি transaction আলাদা row পড়ে-লেখে, দুটোই commit করে, একসাথে invariant ভাঙে (যেমন দুজন ডাক্তার একসাথে off-call)। Serializable বা স্পষ্ট row lock/predicate দিয়ে ঠেকান।
- **MVCC:** প্রতিটি transaction একটি snapshot দেখে। Reader writer-কে ব্লক করে না, writer reader-কে করে না। Postgres পুরোনো row version রাখে; autovacuum dead tuple পরিষ্কার করে।
- Serializable throughput কমায় আর serialization error দিতে পারে। Retry দিয়ে সামলান। বাস্তবে read committed + স্পষ্ট lock সাধারণ।
- Locking read: `SELECT ... FOR UPDATE` নির্বাচিত row commit পর্যন্ত lock করে।

![অ্যানিমেশন: প্রশ্ন ২. Isolation level আর তারা কোন anomaly ঠেকায়?](../images/anim-bn-sec-11-4.svg)

---

## প্রশ্ন ৩. Index কীভাবে কাজ করে, আর কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** B-tree index সাজানো key আর row-এর pointer রাখে, তাই lookup, range আর sorting দ্রুত। `WHERE`, `JOIN`, `ORDER BY`-তে ব্যবহৃত column-এ index দিন। প্রতিটি index write ধীর করে আর জায়গা নেয়।

**বিস্তারিত:**
- B-tree equality, range, prefix matching আর sort order সমর্থন করে। Hash index শুধু equality। Full-text আর vector index আলাদা ধরন।
- **Composite index-এর ক্রম গুরুত্বপূর্ণ।** `(user_id, created_at)` index `WHERE user_id=?` আর `WHERE user_id=? ORDER BY created_at`-এ সাহায্য করে, কিন্তু একা `WHERE created_at=?`-তে নয় (leftmost prefix rule)।
- **Covering index** query-র দরকারি সব column রাখে, heap fetch বাঁচায় (Postgres `INCLUDE`)।
- **Partial index:** শুধু দরকারি row index করুন, যেমন `WHERE status = 'active'`। ছোট আর দ্রুত।
- **Expression index:** `LOWER(email)` বা JSON field-এর জন্য।
- কম cardinality column (boolean, status)-এর index planner প্রায়ই ব্যবহার করে না; অন্য column-এর সাথে মেলান।
- Foreign key column: Postgres নিজে index করে না। Join/delete-এ ব্যবহৃত FK column-এ index দিন।
- বেশি index INSERT/UPDATE ধীর করে আর storage বাড়ায়। অব্যবহৃত index মুছুন।
- Live table-এ concurrent index: `CREATE INDEX CONCURRENTLY` (transaction-এর ভেতরে চলে না)।

**Scenario — "ডাটা ১০ গুণ বাড়ার পর query ধীর":**
1. আসল query-তে `EXPLAIN (ANALYZE, BUFFERS)` চালান।
2. বড় table-এ sequential scan, ভুল row estimate, বড় set-এ nested loop খুঁজুন।
3. Missing/অকার্যকর index, indexed column-এ function, বা implicit type cast দেখুন।
4. Statistics আপডেট করুন (`ANALYZE`), তারপর সঠিক index দিন বা query লিখুন।
5. আগে/পরে `EXPLAIN ANALYZE` আর p95 দিয়ে যাচাই করুন।

![অ্যানিমেশন: প্রশ্ন ৩. Index কীভাবে কাজ করে, আর কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-11-5.svg)

---

## প্রশ্ন ৪. Query plan কীভাবে পড়বেন?

**ছোট উত্তর:** `EXPLAIN ANALYZE` plan আর আসল সময় দেখায়। Scan (Seq Scan, Index Scan), join method (Nested Loop, Hash Join, Merge Join), estimated বনাম actual row আর loops দেখুন।

**বিস্তারিত:**
- **Seq Scan:** পুরো table পড়ে। ছোট table-এ ঠিক, বড়তে লাল পতাকা।
- **Index Scan:** index ব্যবহার করে row আনে। **Index Only Scan:** index থেকেই উত্তর (visibility map দরকার)। **Bitmap Index Scan:** index মেলায় বা অনেক row সামলায়।
- **Nested Loop:** বাইরের দিক ছোট আর ভেতরের দিকে index থাকলে দ্রুত; বাইরে হাজারো row আর ভেতরে seq scan হলে ভয়ানক।
- **Hash Join:** ছোট relation-এর hash table বানায়। বড় unsorted join-এ ভালো।
- **Merge Join:** সাজানো input দরকার; বড় pre-sorted ডাটায় ভালো।
- **Estimate বনাম actual row** অনেক আলাদা → পুরোনো statistics, correlation, বা ভুল selectivity। `ANALYZE` চালান।
- Nested loop-এ বেশি `loops` মানে child অনেকবার চলেছে। Cost-কে loops দিয়ে গুণ করুন।
- `BUFFERS` shared hit বনাম read দেখায়: বেশি `read` মানে cache miss/IO।
- সবসময় বাস্তব parameter দিয়ে টেস্ট করুন, খালি ঠান্ডা table দিয়ে নয়।

![অ্যানিমেশন: প্রশ্ন ৪. Query plan কীভাবে পড়বেন?](../images/anim-bn-sec-11-6.svg)

---

## প্রশ্ন ৫. কখন normalize, কখন denormalize করবেন?

**ছোট উত্তর:** ডুপ্লিকেশন আর update anomaly এড়াতে normalize করুন। Read-heavy পথে join/aggregation খুব ধীর হলে denormalize করুন। মনে রাখুন, denormalization consistency-র বাড়তি কাজ আনে।

**বিস্তারিত:**
- Normal form: 1NF (atomic মান), 2NF (partial dependency নেই), 3NF (transitive dependency নেই), BCNF। বাস্তবে "3NF + বিচার"।
- Denormalize: counter column, cached total, ডুপ্লিকেট display field, precomputed rollup।
- Denormalized ডাটা সঠিক রাখা: একই transaction-এ আপডেট, trigger, বা reconciliation সহ background job। Drift ধরার check দিন।
- JSON column নমনীয় attribute-এর মাঝামাঝি পথ। মূল queryable field-এর schema ডিজাইন এড়াতে ব্যবহার করবেন না।
- Document store denormalization-কে data model-এ নিয়ে যায়; খরচ হলো embedded ডাটার ডুপ্লিকেশন আর update fan-out।
- ফ্যাশন নয়, query pattern আর মাপা latency দেখে সিদ্ধান্ত নিন।

![অ্যানিমেশন: প্রশ্ন ৫. কখন normalize, কখন denormalize করবেন?](../images/anim-bn-sec-11-7.svg)

---

## প্রশ্ন ৬. Replication, failover আর replication lag ব্যাখ্যা করুন।

**ছোট উত্তর:** Primary write নেয় আর তার log (WAL/binlog) replica-তে পাঠায়। Replica read দেয় আর failover-এর জন্য প্রস্তুত থাকে। Async replication-এ lag থাকে, তাই replica পুরোনো ডাটা দিতে পারে।

**বিস্তারিত:**
- **Async replication:** primary সাথে সাথে commit করে; replica পরে মেলে। দ্রুত, কিন্তু failover পর্যন্ত primary-ই টেকসই। Primary crash-এ ডাটা হারানোর ঝুঁকি।
- **Sync replication:** primary অন্তত একটি replica-র নিশ্চিতকরণের অপেক্ষা করে। নিরাপদ, write latency বেশি।
- **Failover:** primary ব্যর্থ হলে replica-কে promote করা। Manager (Patroni, RDS Multi-AZ, Orchestrator) আর traffic route দরকার। Split-brain বিপদ।
- **Replication lag-এর কারণ:** লম্বা transaction, ভারী write burst, নেটওয়ার্ক, replica ধীরে apply করা, বড় DDL, vacuum।
- **Read-your-writes:** write-এর পরে ওই ইউজারের read অল্প সময় primary-তে পাঠান বা monotonic token দিন। নাহলে UI পুরোনো ডাটা দেখায়।
- Read replica read throughput বাড়ায়, write নয়। Write-এ sharding/partitioning সাহায্য করে।
- Lag সেকেন্ড আর byte-এ মনিটর করুন। গুরুত্বপূর্ণ replica-তে threshold ছাড়ালে alert দিন।

![অ্যানিমেশন: প্রশ্ন ৬. Replication, failover আর replication lag ব্যাখ্যা করুন।](../images/anim-bn-sec-11-8.svg)

---

## প্রশ্ন ৭. Sharding আর partitioning কী?

**ছোট উত্তর:** Partitioning একটি logical table-কে একই ডাটাবেসের ভেতরে টুকরো করে (range, list, hash)। Sharding ডাটা আলাদা ডাটাবেসে ভাগ করে। দুটোই জটিলতার বিনিময়ে scale বাড়ায়।

**বিস্তারিত:**
- **Partitioning (Postgres declarative):** planner partition বাদ দেয়। Time-series (মাসিক partition) আর পুরোনো ডাটা সহজে মুছতে ভালো। Unique constraint-এ partition key থাকতে হবে।
- **Sharding:** এমন key বাছুন যা load ভাগ করে আর access pattern-এর সাথে মেলে (tenant_id, user_id)। Hot key আর cross-shard query মূল সমস্যা।
- Cross-shard join/transaction-এ অ্যাপ logic, distributed transaction, বা redesign দরকার। একটি DB load সামলালে sharding এড়ান।
- Resharding plan: consistent hashing বা virtual shard, যাতে পুরো rehash ছাড়া ডাটা সরানো যায়।
- Sharding-এর আগে read replica + indexing + caching + archiving করুন। বেশিরভাগ অ্যাপে sharding শেষ উপায়।
- Cold ডাটা archive করা প্রায়ই সবচেয়ে সস্তা scaling: পুরোনো row cold table/storage-এ সরান।

![অ্যানিমেশন: প্রশ্ন ৭. Sharding আর partitioning কী?](../images/anim-bn-sec-11-9.svg)

---

## প্রশ্ন ৮. SQL বনাম NoSQL: কীভাবে বাছবেন?

**ছোট উত্তর:** Access pattern আর consistency দেখে বাছুন। Structured, সম্পর্কযুক্ত, transactional ডাটায় relational (Postgres/MySQL)। নমনীয় document-এ document store। Cache/session-এ key-value। বিশাল write-এ wide-column। টেক্সট search-এ search engine।

**বিস্তারিত:**
- **Relational:** join, transaction, constraint, strong consistency, পরিপক্ব tooling। বেশিরভাগ business app-এর ডিফল্ট।
- **Document (MongoDB):** নমনীয় schema, embedded document, horizontal scaling। খরচ: multi-document transaction দুর্বল, join কঠিন।
- **Key-value (Redis, DynamoDB):** scale-এ সহজ lookup। DynamoDB index আর conditional write দেয়, কিন্তু access-pattern modeling লাগে।
- **Wide-column (Cassandra):** বেশি write throughput, query অনুযায়ী tuning। Eventual consistency আর হাতে data modeling।
- **Search (Elasticsearch/OpenSearch):** full-text search আর analytics; সত্যের উৎস নয়। DB authoritative রাখুন আর index sync করুন (outbox/CDC)।
- **Postgres extension:** JSONB, full-text search, PostGIS, pgvector এক সিস্টেমেই অনেক "NoSQL" চাহিদা মেটায়।
- সিনিয়র উত্তর: নতুন বলে ডাটাবেস বাছবেন না। Access pattern, consistency, টিমের দক্ষতা আর operational খরচ মেলান।

![অ্যানিমেশন: প্রশ্ন ৮. SQL বনাম NoSQL: কীভাবে বাছবেন?](../images/anim-bn-sec-11-10.svg)

---

## প্রশ্ন ৯. Connection, pooling আর timeout কীভাবে সামলাবেন?

**ছোট উত্তর:** প্রতিটি process-এ connection pool দিন, আর অনেক app instance থাকলে Postgres-এর সামনে pooler (PgBouncer)। DB-র `max_connections` অনুযায়ী pool size ঠিক করুন। সবসময় statement আর lock timeout দিন।

**বিস্তারিত:**
- প্রতিটি Postgres connection একটি process, memory খরচ আছে। ২০ replica × ২০ pool connection = ৪০০ connection, যা প্রায়ই limit ছাড়ায়।
- Sizing: প্রতি instance pool size = (max_connections × 0.8) / replica; admin/migration-এর জন্য জায়গা রাখুন।
- PgBouncer transaction pooling: transaction-এর মধ্যে connection শেয়ার হয়। সতর্কতা: server-side prepared statement আর session setting সাবধানে।
- `statement_timeout`, `lock_timeout`, `idle_in_transaction_session_timeout` দিন, যাতে আটকে থাকা query resource না ধরে।
- App timeout DB timeout-এর চেয়ে সামান্য বেশি রাখুন, যাতে app error দেখে resource ছাড়ে।
- লম্বা transaction vacuum, replication আর lock-এর ক্ষতি করে। ছোট রাখুন।
- মনিটর: active connection, wait event, pool wait time।

![অ্যানিমেশন: প্রশ্ন ৯. Connection, pooling আর timeout কীভাবে সামলাবেন?](../images/anim-bn-sec-11-11.svg)

---

## প্রশ্ন ১০. Backup, migration আর schema পরিবর্তন কীভাবে নিরাপদে করবেন?

**ছোট উত্তর:** Point-in-time recovery (WAL archiving/binlog) আর নিয়মিত full backup। Restore টেস্ট করুন। Migration backward compatible, review করা, আর lock-aware tool দিয়ে চালান।

**বিস্তারিত:**
- RPO/RTO: কত ডাটা হারানো আর downtime গ্রহণযোগ্য ঠিক করুন। এটাই backup frequency আর failover ডিজাইন ঠিক করে।
- Backup ধরন: full + incremental + WAL/binlog streaming। Backup off-site আর encrypted হতে হবে। Restore drill আগেই ভাঙা backup ধরে।
- Schema migration:
  - Zero downtime-এর জন্য expand–contract।
  - লম্বা exclusive lock এড়ান: বড় table rewrite করা `ALTER TABLE` write ব্লক করে।
  - Index concurrent ভাবে যোগ করুন। Backfill-এর পরে NOT NULL দিন।
  - একবারে একটি migration, lock timeout সহ, মনিটর করে।
  - Rollback plan রাখুন; কিছু migration ডাটা না হারিয়ে ফেরানো যায় না।
- Production-আকারের কপিতে টেস্ট করুন। Migration-এর সময় মাপুন।
- Data retention আর GDPR deletion: delete/anonymize request-এর জন্য ডিজাইন করুন।

![অ্যানিমেশন: প্রশ্ন ১০. Backup, migration আর schema পরিবর্তন কীভাবে নিরাপদে করবেন?](../images/anim-bn-sec-11-12.svg)

---

## প্রশ্ন ১১. Database deadlock কীভাবে খুঁজে ঠিক করবেন?

**ছোট উত্তর:** দুটি transaction উল্টো ক্রমে row lock করলে deadlock হয়। DB ধরে ফেলে একটি transaction abort করে। Transaction ছোট রাখুন, একই ক্রমে lock করুন, সঠিক index দিয়ে lock scope কমান, আর abort হওয়া transaction retry করুন।

**বিস্তারিত:**
- Database log পড়ুন (Postgres deadlock query আর blocked query লেখে)।
- Lock order: সব code path-এ একই ক্রমে row আপডেট করুন (যেমন primary key অনুযায়ী)।
- `SELECT ... FOR UPDATE` শুধু দরকারি row-তে। Index দিন যাতে কম row lock হয়।
- Transaction ছোট রাখুন: HTTP call আর ধীর কাজ transaction-এর বাইরে।
- নিরাপদ হলে isolation কমান (read committed), বা version column দিয়ে optimistic concurrency।
- Abort হওয়া transaction ছোট backoff আর retry limit দিয়ে আবার চালান। কাজের একক idempotent করুন।
- Script দিয়ে concurrent request দিয়ে টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১১. Database deadlock কীভাবে খুঁজে ঠিক করবেন?](../images/anim-bn-sec-11-13.svg)

---

## প্রশ্ন ১২. Primary key, foreign key আর unique constraint-এর পার্থক্য?

**ছোট উত্তর:** Primary key প্রতিটি row-কে অনন্যভাবে চিহ্নিত করে, NULL হতে পারে না। Foreign key একটি row-কে অন্য table-এর row-এর সাথে জোড়ে আর তার অস্তিত্ব নিশ্চিত করে। Unique constraint এক বা একাধিক column-এ ডুপ্লিকেট মান নিষেধ করে।

**উদাহরণ:**
```sql
CREATE TABLE orders (
  id INT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  email TEXT UNIQUE
);
```

**বিস্তারিত:**
- প্রতি table-এ একটি primary key। Composite হতে পারে, যেমন join table-এ `(order_id, item_id)`।
- Foreign key orphan row ঠেকায়। `ON DELETE` আচরণ বাছুন: `RESTRICT`, `CASCADE`, বা `SET NULL`।
- Primary key নিজে index বানায়। Join/filter করা FK column-এ আলাদা index দিন।
- বেশিরভাগ DB unique column-এ একাধিক NULL নিতে দেয়। নিজের DB দেখুন।
- Constraint অ্যাপে বাগ থাকলেও ডাটা বাঁচায়। শুধু অ্যাপের check-এ ভরসা করবেন না।

![অ্যানিমেশন: প্রশ্ন ১২. Primary key, foreign key আর unique constraint-এর পার্থক্য?](../images/anim-bn-sec-11-14.svg)

---

## প্রশ্ন ১৩. Soft delete কীভাবে কাজ করে, আর কী কী সমস্যা?

**ছোট উত্তর:** Row মুছতে না গিয়ে `deleted_at` column সেট করুন। সাধারণ query deleted row বাদ দেয়। Undo আর audit-এ কাজে লাগে। যা অবশ্যই মুছতে হবে সেগুলো আসলেই মুছুন।

**উদাহরণ:**
```sql
UPDATE users SET deleted_at = now() WHERE id = 42;
SELECT * FROM users WHERE deleted_at IS NULL;
```

**বিস্তারিত:**
- প্রতিটি query আর index-এ `deleted_at IS NULL` লাগবে। একটি ভুলে যাওয়া filter deleted ডাটা দেখায়।
- Unique index ভাঙে: deleted row এখনো email ধরে রাখে। Partial unique index `WHERE deleted_at IS NULL` ব্যবহার করুন।
- Count, join আর foreign key-তেও একই filter।
- Table বাড়তে থাকে। Retention period সহ purge job দিন।
- Deletion request (যেমন GDPR)-এ আসল removal বা anonymization লাগতে পারে।
- Restore সহজ: `deleted_at = NULL`।

![অ্যানিমেশন: প্রশ্ন ১৩. Soft delete কীভাবে কাজ করে, আর কী কী সমস্যা?](../images/anim-bn-sec-11-15.svg)

---

## প্রশ্ন ১৪. DDL, DML, DCL আর TCL-এর পার্থক্য?

**ছোট উত্তর:** DDL গঠন ঠিক করে: `CREATE`, `ALTER`, `DROP`। DML ডাটা বদলায়: `SELECT`, `INSERT`, `UPDATE`, `DELETE`। DCL অনুমতি নিয়ন্ত্রণ করে: `GRANT`, `REVOKE`। TCL transaction সামলায়: `COMMIT`, `ROLLBACK`, `SAVEPOINT`।

**উদাহরণ:**
```sql
CREATE TABLE orders (id INT PRIMARY KEY); -- DDL
INSERT INTO orders VALUES (1);             -- DML
GRANT SELECT ON orders TO reporting;      -- DCL
BEGIN; INSERT INTO orders VALUES (2); COMMIT; -- TCL
```

**বিস্তারিত:**
- Migration-এ DDL আর data DML মেশে। প্রতিটি migration ছোট আর review করা রাখুন।
- DDL প্রায়ই lock নেয়। ব্যস্ত table-এ `ALTER` read/write ব্লক করতে পারে।
- DDL-এর transaction আচরণ আলাদা: PostgreSQL-এ DDL rollback হয়; MySQL-এ অনেক DDL implicit commit করে।
- `TRUNCATE` প্রায়ই DDL-এর সাথে গোনা হয়, কারণ storage reset করে।
- অনুমতি per-user নয়, role দিয়ে দিন।
- Production-এ DDL-এর আগে lock আর লম্বা transaction দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৪. DDL, DML, DCL আর TCL-এর পার্থক্য?](../images/anim-bn-sec-11-16.svg)

---

## প্রশ্ন ১৫. Clustered index বনাম nonclustered index?

**ছোট উত্তর:** Clustered index table-এ row-এর ভৌত ক্রম ঠিক করে। প্রতি table-এ একটি, সাধারণত primary key। Nonclustered index আলাদা গঠন, যা সংরক্ষিত row-তে pointer দেয়।

**উদাহরণ:** InnoDB-তে primary key-ই clustered index। `CREATE INDEX idx_email ON users(email)` secondary index। Query-তে শুধু `email` আর `id` দরকার হলে secondary index-এ দুটোই আছে (covering index)।

**বিস্তারিত:**
- InnoDB-তে secondary index lookup আগে index পড়ে, তারপর primary key ধরে row-তে যায়। Covering index দ্বিতীয় ধাপ বাঁচায়।
- PostgreSQL-এ table heap-organized। প্রতিটি index আলাদা, স্থায়ী clustered index নেই। `CLUSTER` একবার table সাজায়।
- SQL Server প্রতি table-এ একটি clustered index দেয়। পছন্দ range scan আর row-এর ক্রমে প্রভাব ফেলে।
- UUID-র মতো random primary key clustered index-এ insert ছড়িয়ে দেয়। Sequential key শেষে যোগ হয়।
- প্রতিটি index INSERT, UPDATE, DELETE-এ খরচ বাড়ায়। সব column-এ index দেবেন না।
- আসল plan `EXPLAIN ANALYZE` দিয়ে দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Clustered index বনাম nonclustered index?](../images/anim-bn-sec-11-17.svg)

---

## প্রশ্ন ১৬. Write-ahead log (WAL) কী?

**ছোট উত্তর:** WAL হলো append-only log, যেখানে DB পরিবর্তন data file-এ পৌঁছানোর আগে লেখে। Crash-এর পরে committed পরিবর্তন replay করে recover করে। Replication আর backup-এও ব্যবহৃত হয়।

**উদাহরণ:** একটি transaction commit করল। DB পরিবর্তনের রেকর্ড WAL-এ লিখে disk-এ flush করে। তারপর client-কে response যায়। Data page পরে background-এ আপডেট হয়।

**বিস্তারিত:**
- Crash recovery শেষ checkpoint থেকে WAL রেকর্ড replay করে।
- Streaming replica primary থেকে WAL পায়, তাই একই পরিবর্তন apply করে।
- Checkpoint dirty page flush করে recovery সময় কমায়। ঘন checkpoint I/O ছড়িয়ে দেয়।
- Write load-এ WAL ফাইল বাড়ে। Replica আটকে থাকলে replication slot WAL বেশি ধরে রাখতে পারে। Slot lag আর disk space মনিটর করুন।
- `synchronous_commit=on` commit-এর আগে WAL flush-এর অপেক্ষা করে। বন্ধ করলে দ্রুত, কিন্তু crash-এ সাম্প্রতিক commit হারাতে পারে।
- Point-in-time recovery base backup + WAL ফাইল ব্যবহার করে।

![অ্যানিমেশন: প্রশ্ন ১৬. Write-ahead log (WAL) কী?](../images/anim-bn-sec-11-18.svg)

---

## অতিরিক্ত প্রশ্ন ১: N+1 query সমস্যা কী, আর কীভাবে ঠিক করবেন?

**ছোট উত্তর:** একটি query দিয়ে parent list এনে প্রতিটি parent-এর জন্য আলাদা query চালানোই N+1। ১টি + Nটি query। Eager loading (`JOIN`/`IN`), batch query, বা ORM-এর `select_related`/`prefetch_related`/`include` দিয়ে ঠিক করুন।

**বিস্তারিত:**
- ORM-এ lazy loading ডিফল্ট হলে সমস্যা লুকিয়ে থাকে।
- `IN (ids)` দিয়ে সব child একবারে আনুন, তারপর memory-তে মেলান।
- GraphQL-এ DataLoader দিয়ে batch + cache।
- Query log বা APM-এ একই ধরনের বারবার query দেখলে সন্দেহ করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: N+1 query সমস্যা কী, আর কীভাবে ঠিক করবেন?](../images/anim-bn-sec-11-19.svg)

---

## অতিরিক্ত প্রশ্ন ২: Optimistic বনাম pessimistic locking কখন?

**ছোট উত্তর:** Conflict কম হলে optimistic — version column দিয়ে update, mismatch হলে retry। Conflict বেশি বা দামি হলে pessimistic — `SELECT ... FOR UPDATE` দিয়ে আগেই lock।

**বিস্তারিত:**
- Optimistic: `UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?`; ০ row বদলালে conflict।
- Pessimistic: লম্বা lock wait আর deadlock-এর ঝুঁকি।
- Bank balance, seat booking-এ pessimistic বা atomic conditional update ভালো।
- Retry limit আর backoff দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Optimistic বনাম pessimistic locking কখন?](../images/anim-bn-sec-11-20.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Read replica থেকে পড়লে কোন সমস্যা হয়?

**ছোট উত্তর:** Replication lag-এর কারণে replica পুরোনো ডাটা দিতে পারে। Write-এর পরপরই read করলে নিজের লেখা না দেখতে পারেন। Read-your-writes দরকার হলে অল্প সময় primary-তে পড়ুন বা session-এ token রাখুন।

**বিস্তারিত:**
- Analytics/রিপোর্ট read replica-তে ভালো, যেখানে সামান্য পুরোনো ডাটা ঠিক আছে।
- Critical read (payment, profile update) primary-তে।
- Lag বাড়লে replica-কে rotation থেকে বাদ দিন।
- Replica-তে read পাঠানোর আগে lag মাপুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Read replica থেকে পড়লে কোন সমস্যা হয়?](../images/anim-bn-sec-11-21.svg)

---

## প্রশ্ন ১৭. PostgreSQL বনাম MySQL: কীভাবে বাছবেন?

**ছোট উত্তর:** দুটোই পরিপক্ব relational database। ধনী SQL, JSONB, extension, advanced indexing, কড়া standard, বা জটিল query দরকার হলে PostgreSQL। আর team, hosting, বা পুরোনো tool MySQL-ভিত্তিক হলে আর workload সহজ মডেলে চললে MySQL (বা MariaDB)। নতুন সাধারণ অ্যাপে PostgreSQL সাধারণ ডিফল্ট।

**উদাহরণ:**
```sql
-- PostgreSQL: GIN index-সহ JSONB, আর generated column
ALTER TABLE orders ADD COLUMN meta JSONB;
CREATE INDEX idx_orders_meta ON orders USING gin (meta jsonb_path_ops);
SELECT id FROM orders WHERE meta @> '{"coupon":"EID25"}';

-- MySQL: JSON function দিয়ে একই ধরনের query
SELECT id FROM orders WHERE JSON_EXTRACT(meta, '$.coupon') = 'EID25';
```

**বিস্তারিত:**
- PostgreSQL-এ CTE, window function, partial ও expression index, `RETURNING`, range type, array, full-text search, আর PostGIS ও pg_trgm-এর মতো extension-এ সমর্থন শক্ত।
- MySQL চালানো সহজ আর shared hosting ও cloud provider-এ বহুল সমর্থিত। InnoDB transaction আর foreign key সমর্থন করে।
- Replication আলাদা: PostgreSQL streaming আর logical replication ব্যবহার করে; MySQL সাধারণত binlog replica। দুটোতেই failover আর read replica lag টেস্ট করুন।
- Connection handling গুরুত্বপূর্ণ: বেশি connection-এ দুটোতেই pooler দরকার (PostgreSQL-এ PgBouncer, MySQL-এ ProxySQL)।
- Managed cloud option, backup tool, আর team-এর অভিজ্ঞতা দেখুন। পরে migrate করা ব্যয়বহুল।
- শুধু benchmark দেখে বাছবেন না। আপনার schema, query pattern, আর operation বিজয়ী ঠিক করে।

**সিনিয়র উত্তর:** যে database team রাত ৩টায় ভালো চালাতে পারে সেটিই নিন। নতুন বেশিরভাগ product-এ PostgreSQL বেশি জায়গা দেয়, বাড়তি খরচ কম।

![অ্যানিমেশন: প্রশ্ন ১৭. PostgreSQL বনাম MySQL: কীভাবে বাছবেন?](../images/anim-bn-sec-11-31.svg)

---

## প্রশ্ন ১৮. MongoDB কখন বাছবেন, আর কখন খারাপ?

**ছোট উত্তর:** ডাটা স্বভাবত document tree হলে, access pattern পুরো document পড়লে, আর schema ঘন ঘন বদলালে MongoDB। অনেক join, কড়া multi-row constraint, জটিল transaction, বা normalized টেবিল জুড়ে রিপোর্টিং দরকার হলে এটি খারাপ। শুধু SQL শিখতে না চাওয়ার কারণে এটি নেবেন না।

**উদাহরণ:**
```js
// ভালো মিল: একটি order document একক হিসেবে পড়া-লেখা
db.orders.insertOne({
  _id: "ord_123",
  userId: "u_1",
  items: [{ sku: "A1", qty: 2, price: 500 }],
  status: "paid",
  createdAt: new Date(),
});

db.orders.find({ userId: "u_1", status: "paid" }).sort({ createdAt: -1 });
```

**বিস্তারিত:**
- একসাথে পড়া আর আকার সীমিত ডাটা embed করুন। অসীম বাড়ে বা অনেক parent শেয়ার করে এমন ডাটা reference করুন।
- MongoDB multi-document transaction সমর্থন করে, কিন্তু সেগুলো simple single-document write-এর চেয়ে ব্যয়বহুল। বেশিরভাগ write এক document ছুঁয়ে যায় এভাবে ডিজাইন করুন।
- যে field query আর sort করেন তাতে index দিন, আর collection scan দেখতে `explain()` ব্যবহার করুন।
- Schema validation (`$jsonSchema`)wild wild আটকায়। "Schemaless" মানে database আকার চাপায় না, validation ছাড়া চলবেন নয়।
- Document-এর ভেতর অসীম array performance ক্ষতি করে (১৬ MB সীমা)। আলাদা collection বা bucket প্যাটার্ন।
- Aggregation pipeline শক্তিশালী, কিন্তু জটিল multi-collection রিপোর্টিং SQL-এ সহজ।

**সিনিয়র উত্তর:** Document-ই consistency আর access-এর স্বাভাবিক একক হলে document মডেল নিন। Query বেশিরভাগ jot entity জুড়ে join হলে relational database সহজ আর বদলানো দ্রুত হবে।

![অ্যানিমেশন: প্রশ্ন ১৮. MongoDB কখন বাছবেন, আর কখন খারাপ?](../images/anim-bn-sec-11-30.svg)

---

## প্রশ্ন ১৯. Redis কখন ব্যবহার করবেন, আর কখন নয়?

**ছোট উত্তর:** দ্রুত সাময়িক ডাটায় Redis: cache, session, rate limit, counter, lock, queue, leaderboard। পুনর্গঠন করা যায় না এমন গুরুত্বপূর্ণ ডাটার একমাত্র store হিসেবে নয়, আর সাধারণ relational database ভাববেন না। Max memory policy আর প্রতিটি key-তে TTL দিন।

**উদাহরণ:**
```bash
# TTL-সহ cache
SET product:42 '{"name":"Phone","price":500}' EX 300
GET product:42

# Rate limiting-এর atomic counter
INCR rl:user:7
EXPIRE rl:user:7 60

# সাধারণ distributed lock
SET lock:order:42 1 NX EX 10
```

**বিস্তারিত:**
- Redis memory-তে, তাই সীমা memory। Used memory আর eviction দেখুন। Cache workload-এ `allkeys-lru`, আর session বা lock থাকলে `noeviction`।
- Persistence (RDB snapshot আর AOF) পুনরুদ্ধারে সাহায্য করে, কিন্তু সত্যের backup নয়। স্থায়ী ডাটা PostgreSQL বা অন্য primary store-এ রাখুন।
- প্রতিটি key-তে TTL দরকার, আর cache key-তে version বা prefix, যাতে deploy-এ সংঘর্ষ না হয়।
- একক Redis node failure-এর একক বিন্দু। উচ্চ উপলব্ধিতে Sentinel বা Redis Cluster (বা managed service)।
- Production-এ `KEYS *` এড়ান; তা server ব্লক করে। `SCAN` ব্যবহার করুন।
- Job queue-তে Redis-এর BullMQ ভালো কাজ করে, কিন্তু কখনো হারানো চলবে না এমন job-এর database-এ স্থায়ী রাখাও দরকার।

**সিনিয়র উত্তর:** এখনই সব Redis ডাটা হারালে কী ভাঙবে? উত্তর "গুরুত্বপূর্ণ কিছু না" হলে Redis ঠিকভাবেই ব্যবহৃত হচ্ছে।

![অ্যানিমেশন: প্রশ্ন ১৯. Redis কখন ব্যবহার করবেন, আর কখন নয়?](../images/anim-bn-sec-11-24.svg)

---

## প্রশ্ন ২০. SQLite কখন ব্যবহার করবেন, আর কখন নয়?

**ছোট উত্তর:** Embedded, একক মেশিন, বা লোকাল ডাটায় SQLite: mobile app, desktop app, edge device, টেস্ট, লোকাল tool, আর ছোট read-বহুল site। অনেক app server একসাথে লিখলে, অনেক client থেকে network access দরকার হলে, বা বেশি write concurrency দরকার হলে নয়। Server database-এ সাধারণত PostgreSQL ভালো।

**উদাহরণ:**
```sql
-- এক লেখকসহ লোকাল অ্যাপের SQLite সেটিংস
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;

CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT INTO notes (body) VALUES ('Buy milk');
SELECT * FROM notes ORDER BY id DESC LIMIT 10;
```

**বিস্তারিত:**
- SQLite একটি ফাইল, শূন্য admin, আর পড়ায় খুব দ্রুত। Mobile app, CLI tool, টেস্ট, edge function-এ দারুণ।
- Write concurrency সীমিত: একবারে এক লেখক। WAL mode-এ লেখক চলাকালে reader চলতে পারে, কিন্তু অনেক concurrent write অপেক্ষা করে।
- Database মেশিনের লোকাল। NFS বা network drive-এ ফাইল শেয়ার করা অনিরাপদ। অনেক container-এ shared database server বা replication tool (LiteFS বা Turso) দরকার।
- `.backup` বা online backup API দিয়ে backup করুন, লেখার সময় live ফাইল কপি করে নয়।
- `PRAGMA foreign_keys = ON` দিন; SQLite-তে এটি ডিফল্টে বন্ধ।
- এক সার্ভারে ছোট site-এ SQLite যথেষ্ট হতে পারে আর একটি পুরো service বাদ দেয়। Horizontal scaling-এ client-server database নিন।

**সিনিয়র উত্তর:** SQLite খেলনা নয়, PostgreSQL সবসময় লাগে না। Deployment-এর আকারের সাথে database মেলান: এক মেশিন আর কম write-এ SQLite, অনেক server আর concurrent write-এ PostgreSQL।

![অ্যানিমেশন: প্রশ্ন ২০. SQLite কখন ব্যবহার করবেন, আর কখন নয়?](../images/anim-bn-sec-11-25.svg)

---

## প্রশ্ন ২১. Cassandra বা DynamoDB কখন বাছবেন?

**ছোট উত্তর:** Cassandra বা DynamoDB-র মতো wide-column store নিন যখন খুব বেশি write volume, বিশাল ডাটা, scale-এ পূর্বানুমেয় কম latency, আর multi-region উপলব্ধি দরকার, আর আপনি জানা query pattern আর partition key ধরে ডিজাইন করতে পারেন। Ad hoc join, নমনীয় query, আর relational integrity-তে এগুলো খারাপ।

**উদাহরণ:**
```sql
-- Cassandra: query-first টেবিল (conversation অনুযায়ী message feed)
CREATE TABLE messages_by_conversation (
  conversation_id uuid,
  created_at timestamp,
  message_id uuid,
  sender_id uuid,
  body text,
  PRIMARY KEY ((conversation_id), created_at, message_id)
) WITH CLUSTERING ORDER BY (created_at DESC, message_id DESC);

SELECT * FROM messages_by_conversation
WHERE conversation_id = 1f6c... LIMIT 50;
```

**বিস্তারিত:**
- Partition key ঠিক করে কোন node row রাখবে। খারাপ key hot partition বানায়। ভালো key ডাটা সমান ভাগ করে আর query এক partition-এ রাখে।
- Query-first design: প্রতিটি query-র জন্য টেবিল বানান, নির্দ্বিধায় denormalize করুন, আর দ্রুত পড়ার জন্য duplicate write (বা materialized view) মানুন।
- DynamoDB partition key আর sort key ব্যবহার করে, item-এর সীমা ৪০০ KB। Access pattern ভালো জানা থাকলেই single-table design।
- অ্যাপকে eventual consistency, retry, আর idempotent write সামলাতে হবে। সব জায়গায় multi-row transaction আশা করবেন না।
- খরচ প্রায়ই প্রতি request আর প্রতি GB stored/read অনুযায়ী। ভুল access pattern relational database-এর চেয়ে বেশি খরচ করতে পারে।
- Backup, repair, আর schema পরিবর্তনের পরিকল্পনা দরকার। Launch-এর পর নতুন query যোগাতে নতুন টেবিল আর backfill লাগতে পারে।

**সিনিয়র উত্তর:** Wide-column store scale-এর বদলে query নমনীয়তা দেয়। Scale সত্যিই থাকলে তবেই নিন, আর টেবিলের আগে query মডেল করুন।

![অ্যানিমেশন: প্রশ্ন ২১. Cassandra বা DynamoDB কখন বাছবেন?](../images/anim-bn-sec-11-26.svg)

---

## প্রশ্ন ২২. Elasticsearch বা OpenSearch-এর মতো search engine কখন দরকার?

**ছোট উত্তর:** User-এর relevance ranking, typo tolerance, facet, highlighting, বহু ভাষার analyzer, বা বিশাল টেক্সট জুড়ে খোঁজা দরকার হলে search engine যোগ করুন। মাঝারি টেবিলে সহজ exact বা prefix lookup-এ PostgreSQL full-text বা trigram যথেষ্ট। Search engine একটি secondary index, সত্যের উৎস নয়।

**উদাহরণ:**
```json
POST /products/_search
{
  "query": {
    "multi_match": {
      "query": "wireless headphone",
      "fields": ["name^3", "description"],
      "fuzziness": "AUTO"
    }
  },
  "aggs": { "brands": { "terms": { "field": "brand.keyword" } } }
}
```

**বিস্তারিত:**
- Search engine-এ analyzer, tokenizer, stemming, synonym, scoring থাকে। এগুলো SQL `LIKE`-র চেয়ে প্রাসঙ্গিক ফল দেয়।
- Database-ই সত্যের উৎস রাখুন আর queue বা CDC দিয়ে পরিবর্তন search index-এ sync করুন। সবসময় কিছু lag থাকে; দরকারে "নতুন ফল শিগগিরই আসবে" অবস্থা দেখান।
- Backfill আর reindex আসল কাজ। Mapping-এ version দিন, আর reindex পরিকল্পনা ছাড়া ভাঙা mapping পরিবর্তন এড়ান।
- Facet আর autocomplete search engine থেকে নিন, কিন্তু পূর্ণ row আর অনুমতি database থেকে নিন।
- অনুমতিতে search ফলের উপর ভরসা করবেন না: query সময়ে tenant/user দিয়ে filter করুন বা অ্যাপে গিয়ে যাচাই করুন।
- ছোট ডাটাসেটে বাড়তি cluster এড়ান। PostgreSQL `tsvector`, trigram index, বা hosted search API যথেষ্ট হতে পারে।

**সিনিয়র উত্তর:** দুটি সিস্টেম মানে দুটি consistency সমস্যা। স্পষ্ট user feature (relevance, typo tolerance, facet) দিয়ে search engine-কে সমর্থন করুন আর sync, monitoring, reindex-এর বাজেট রাখুন।

![অ্যানিমেশন: প্রশ্ন ২২. Elasticsearch বা OpenSearch-এর মতো search engine কখন দরকার?](../images/anim-bn-sec-11-27.svg)

---

## প্রশ্ন ২৩. ClickHouse, BigQuery, বা Redshift-এর মতো columnar warehouse কখন ব্যবহার করবেন?

**ছোট উত্তর:** বড় আকারের analytics-এ columnar warehouse: বিলিয়ন row জুড়ে aggregation, event log, dashboard, আর batch বা streaming ingestion। Web app-এর মূল transactional database হিসেবে নয়: point update, এক-row read, আর কড়া transaction-এ দুর্বল বা ব্যয়বহুল।

**উদাহরণ:**
```sql
-- ClickHouse: চওড়া event টেবিল, বিলিয়ন row জুড়ে দ্রুত aggregate
CREATE TABLE events (
  event_date Date,
  user_id UInt64,
  event_type LowCardinality(String),
  amount Decimal(12, 2)
) ENGINE = MergeTree
ORDER BY (event_date, user_id);

SELECT event_type, count() AS n, sum(amount) AS total
FROM events
WHERE event_date >= today() - 7
GROUP BY event_type
ORDER BY total DESC
LIMIT 10;
```

**বিস্তারিত:**
- Columnar storage শুধু query-র দরকারি কলাম পড়ে আর ভালো compress হয়। ফলে বিশাল ডাটায় `SELECT event_type, sum(amount)` খুব দ্রুত।
- ডাটা সাধারণত append-only। Update আর delete ভারী বা asynchronous; event-কে immutable সত্য হিসেবে ডিজাইন করুন।
- ডাটা লোড করতে batch বা streaming pipeline, duplicate handling, আর দেরিতে আসা event-এর নিয়ম দিন।
- ভারী রিপোর্ট থেকে production OLTP বাঁচাতে warehouse প্রায়ই অ্যাপ database থেকে আলাদা রাখা হয়। CDC (যেমন Debezium বা managed connector) দিয়ে কপি বা stream করুন।
- Cloud warehouse storage আর compute আলাদা করে। Partition, clustering key, আর limit দিয়ে query খরচ নিয়ন্ত্রণ করুন।
- Warehouse-এ user-facing transactional feature চালাবেন না; সংক্ষিপ্ত ডাটা দিয়ে অ্যাপে যুক্ত করুন।

**সিনিয়র উত্তর:** Analytical workload আর operational workload আলাদা করুন। ছোট অ্যাপে একই database দুটোই পারে, কিন্তু scale-এ আলাদা storage engine দরকার।

![অ্যানিমেশন: প্রশ্ন ২৩. ClickHouse, BigQuery, বা Redshift-এর মতো columnar warehouse কখন ব্যবহ](../images/anim-bn-sec-11-28.svg)

---

## প্রশ্ন ২৪. নতুন project-এর জন্য database কীভাবে বাছবেন?

**ছোট উত্তর:** Trending product নয়, access pattern আর consistency চাহিদা থেকে শুরু করুন। মূল query, write volume, ডাটার আকার, latency লক্ষ্য, consistency নিয়ম, team-এর দক্ষতা, আর বাজেট লিখুন। সাধারণ relational চাহিদায় ডিফল্ট PostgreSQL, cache-এ Redis, আর নির্দিষ্ট চাহিদা ছাড়া search engine বা warehouse যোগ করবেন না।

**উদাহরণ:**
```text
Decision checklist:
1. Top 5 query কী? (filter, join, sort, range)
2. এখন আর ১২ মাসে কত write per second?
3. ডাটা এক সার্ভারে ফিট করে? ১ বছরে কত বড়?
4. কড়া transaction আর foreign key দরকার? -> PostgreSQL / MySQL
5. পুরো document পড়া/লেখা নমনীয় ডাটা? -> document store (MongoDB)
6. খুব বেশি write scale, জানা query, multi-region? -> wide-column (Cassandra/DynamoDB)
7. Cache, session, lock, counter? -> Redis
8. লোকাল এক-মেশিন অ্যাপ বা টেস্ট? -> SQLite
9. গভীর সম্পর্ক (বন্ধুর বন্ধু, fraud ring)? -> সেই query pattern-এ graph DB (Neo4j)
10. সময়ের সাথে metric? -> time-series DB (TimescaleDB/InfluxDB)
11. Facet-সহ relevance search? -> search engine (Elasticsearch/OpenSearch)
12. বিলিয়ন event জুড়ে analytics? -> columnar warehouse (ClickHouse/BigQuery)
```

**বিস্তারিত:**
- Query আর প্রতিটির consistency নিয়ম লিখুন। "হুবহু হতে হবে" (ledger, stock) বনাম "একটু পুরোনো হলেও চলবে" (feed counter, analytics) বাছাই বদলে দেয়।
- একটি primary relational database আর Redis বেশিরভাগ ডিজাইন সমাধান করে। স্থির architecture বিদেশি বাছাইয়ের চেয়ে ভালো।
- Relational ডাটায় graph query দরকার হলে দ্বিতীয় database-এর আগে PostgreSQL recursive CTE বা extension অনেক ক্ষেত্র ঢেকে দেয়।
- Volume আলাদা store-এর যোগ্য না হওয়া পর্যন্ত time-series ডাটা partitioning-সহ PostgreSQL-এ থাকতে পারে।
- ১০০ টেস্ট row নয়, আসল ডাটা আকার আর load দিয়ে prototype করুন। p95 latency আর ব্যর্থতার আচরণ মাপুন।
- Operation খরচ হিসাব করুন: backup, monitoring, upgrade, on-call, license, managed service সীমা, আর team training।
- "Resume-driven development" এড়ান: নতুন বা মজার বলে কোনো সিস্টেম নেবেন না।

**সিনিয়র উত্তর:** পরিষ্কার সীমানা আর migration পথ থাকলে সহজ শুরু করে পরে সরানো যায়। সবচেয়ে খারাপ বাছাই হলো জটিল সিস্টেম যা team চালাতে পারে না।

![অ্যানিমেশন: প্রশ্ন ২৪. নতুন project-এর জন্য database কীভাবে বাছবেন?](../images/anim-bn-sec-11-29.svg)

---

## Scenario প্রশ্ন

**"রাত ৩টায় DB CPU ১০০%, অথচ ট্রাফিক কম।"**
- Cron/backup/vacuum/analytics job চলছে কি না দেখুন।
- `pg_stat_activity`-তে লম্বা query খুঁজুন।
- Missing index-এ full scan, বা বড় `DELETE`/`UPDATE`।
- Job আলাদা replica-তে সরান বা সময় বদলান।

**"Disk ভরে গেছে।"**
- WAL, log, dead tuple, বা বড় table দেখুন।
- `VACUUM FULL`/`pg_repack` সাবধানে; disk জায়গা আগে নিশ্চিত করুন।
- Retention/archiving চালু করুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-11-22.svg)

---

## দ্রুত রিভিশন: ডাটাবেসের সেরা ১০ প্রশ্ন

1. ACID আর প্রতিটি বৈশিষ্ট্য কীভাবে বাস্তবায়িত
2. Isolation level আর anomaly
3. MVCC আর vacuum
4. B-tree index ডিজাইন, composite আর partial index
5. EXPLAIN ANALYZE পড়া
6. Normalization বনাম denormalization
7. Replication lag আর read-your-writes
8. Partitioning বনাম sharding
9. Connection pooling আর timeout
10. Backup, PITR, নিরাপদ migration

![অ্যানিমেশন: দ্রুত রিভিশন: ডাটাবেসের সেরা ১০ প্রশ্ন](../images/anim-bn-sec-11-23.svg)
