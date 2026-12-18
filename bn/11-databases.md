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
