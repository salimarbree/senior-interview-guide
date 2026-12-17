# 11. Databases for Senior Roles

![Why an index makes a query fast](images/database-index.png)

**Animation** (it loops by itself): a full scan reads every row. An index finds the row in three steps.

![Animated: full table scan vs index lookup](images/anim-db-index.svg)

**Animation** (it loops by itself): a bank transfer commits both changes, or rolls both back. Other users see the old state until commit.

![Animated: ACID transaction — commit and rollback](images/anim-acid-transaction.svg)

## In simple words

- A transaction is all-or-nothing. That is the "A" in ACID.
- An index is a book index for the database. It finds rows fast.
- Read `EXPLAIN ANALYZE` to see what the database really does.
- Replicas are read copies. They can be a little behind.
- Test your backup restore. An untested backup is not a backup.
- Pool connections. Set timeouts on every query.

**Watch free videos:**
- [Database indexes explained](https://www.youtube.com/results?search_query=database+indexes+explained)
- [SQL EXPLAIN ANALYZE tutorial](https://www.youtube.com/results?search_query=sql+explain+analyze+tutorial)
- [Database isolation levels explained](https://www.youtube.com/results?search_query=database+isolation+levels+explained)

![Animated: In simple words](images/anim-sec-11-1.svg)

---

## Easy example: An API borrows a database connection

**Short answer:** Opening a database connection is slow. A pool keeps a few open connections. Each request borrows one, runs its query, and returns it.

**Step-by-step flow:**
1. A request arrives and needs the database.
2. It asks the connection pool for one idle connection.
3. It runs its SQL on that connection and gets rows back.
4. It returns the connection to the pool right away.
5. If the pool is empty, the request waits in a queue.

```python
from psycopg_pool import ConnectionPool

pool = ConnectionPool(conninfo="dbname=app", min_size=2, max_size=10)

with pool.connection() as conn:      # borrow
    rows = conn.execute("SELECT id, email FROM users").fetchall()
# connection is returned here
```

![Animated flow: borrow a connection, query, release it](images/anim-easy-11.svg)

**Why it works:**
- Reusing connections avoids the handshake cost on every request.
- A small max size protects the database from too many open sessions.
- Short queries and early release keep the queue short.
- In an interview: "Pool size matches DB capacity. A leaked connection can stop the whole API."

![Animated: Easy example: An API borrows a database connection](images/anim-sec-11-16.svg)

---

## Q1. Explain ACID.

**Short answer:** Atomicity, Consistency, Isolation, Durability. A transaction is all-or-nothing, moves the DB between valid states, is isolated from other transactions, and survives a crash after commit.

**Deep dive:**
- **Atomicity:** implemented with a transaction log/undo log. Rollback restores the previous state.
- **Consistency:** constraints (FK, unique, check) and application invariants hold at commit. The DB enforces some; the app enforces the rest.
- **Isolation:** controlled by the isolation level. Most systems use MVCC to let readers and writers work concurrently.
- **Durability:** commit is written to a durable log first (WAL in Postgres, redo log/binlog in MySQL). If `fsync` is disabled for speed, durability is weakened.
- Durability also depends on replication: async replicas can lose recent commits on failover. Synchronous replication trades latency for safety.

![Animated: Q1. Explain ACID.](images/anim-sec-11-2.svg)

---

## Q2. Explain isolation levels and the anomalies they prevent.

| Level | Dirty read | Non-repeatable read | Phantom read | Notes |
|-------|-----------|---------------------|--------------|-------|
| Read uncommitted | Yes | Yes | Yes | Rarely used |
| Read committed | No | Yes | Yes | Postgres default; statement-level snapshot |
| Repeatable read | No | No | Possible in theory | MySQL InnoDB default; snapshot at first read |
| Serializable | No | No | No | Detects conflicts; may abort and require retry |

**Deep dive:**
- **Dirty read:** reading uncommitted data.
- **Non-repeatable read:** same row read twice gives different values because another transaction committed in between.
- **Phantom read:** same range query returns new rows.
- Write skew: two transactions read and write different rows, both commit, together they break an invariant (e.g., two doctors both go off call). Prevent with serializable isolation or explicit row locks/predicates.
- **MVCC:** each transaction sees a snapshot. Readers do not block writers, writers do not block readers. Postgres keeps old row versions; dead tuples are cleaned by autovacuum.
- Serializable costs throughput and can throw serialization errors. Handle them with retries. Read committed + explicit locks is common in practice.
- Locking reads: `SELECT ... FOR UPDATE` locks the selected rows until commit.

![Animated: Q2. Explain isolation levels and the anomalies they prevent.](images/anim-sec-11-3.svg)

---

## Q3. How do indexes work, and how do you design them?

**Short answer:** A B-tree index keeps sorted keys with pointers to rows, so lookups, ranges, and sorting are fast. Index columns used in `WHERE`, `JOIN`, and `ORDER BY`. Every index slows writes and takes space.

**Deep dive:**
- B-tree supports equality, ranges, prefix matching, and sort order. Hash indexes only support equality. Full-text and vector indexes are separate types.
- **Composite index order matters.** An index on `(user_id, created_at)` helps `WHERE user_id=?` and `WHERE user_id=? ORDER BY created_at`, but not `WHERE created_at=?` alone (leftmost prefix rule).
- **Covering index** includes all columns needed by the query, avoiding heap fetches (Postgres `INCLUDE`).
- **Partial index:** index only relevant rows, e.g., `WHERE status = 'active'`. Smaller and faster.
- **Expression index:** for `LOWER(email)` or JSON fields.
- Indexes on low-cardinality columns (boolean, status) are often not used by the planner; combine with another column.
- Foreign key columns: Postgres does not auto-index them. Add indexes on FK columns used in joins and deletes.
- Too many indexes slow INSERT/UPDATE and bloat storage. Drop unused indexes.
- Concurrent index creation on live tables: `CREATE INDEX CONCURRENTLY` (cannot run inside a transaction).

**Scenario — "a query got slow after data grew 10x":**
1. Run `EXPLAIN (ANALYZE, BUFFERS)` on the real query.
2. Look for sequential scan on a large table, bad row estimates, nested loops over large sets.
3. Check for missing/ineffective index, functions on indexed columns that prevent index use, or implicit type casts.
4. Update statistics (`ANALYZE`), then add the right index or rewrite the query.
5. Verify with `EXPLAIN ANALYZE` before/after and monitor p95.

![Animated: Q3. How do indexes work, and how do you design them?](images/anim-sec-11-4.svg)

---

## Q4. How do you read a query plan?

**Short answer:** `EXPLAIN ANALYZE` shows the plan and real timings. Look for scans (Seq Scan, Index Scan), join methods (Nested Loop, Hash Join, Merge Join), estimated vs actual rows, and loops.

**Deep dive:**
- **Seq Scan:** reads the whole table. Fine on small tables, a red flag on large ones.
- **Index Scan:** uses an index and fetches rows. **Index Only Scan:** answers from the index (needs visibility map). **Bitmap Index Scan:** combines indexes or handles many rows.
- **Nested Loop:** fast when the outer side is tiny and inner is indexed; terrible if outer has thousands of rows and inner is a seq scan.
- **Hash Join:** builds a hash table of the smaller relation. Good for large unsorted joins.
- **Merge Join:** needs sorted inputs; good for large pre-sorted data.
- **Estimate vs actual rows** far apart → stale statistics, correlation, or bad selectivity. Run `ANALYZE`.
- High `loops` in nested loops means the child ran many times. Multiply cost by loops.
- `BUFFERS` shows shared hits vs reads: high `read` means cache misses/IO.
- Always test with realistic parameters, not a cold empty table.

![Animated: Q4. How do you read a query plan?](images/anim-sec-11-5.svg)

---

## Q5. When do you normalize, and when do you denormalize?

**Short answer:** Normalize to avoid duplication and update anomalies. Denormalize for read-heavy paths where joins or aggregation are too slow. Accept that denormalization adds consistency work.

**Deep dive:**
- Normal forms: 1NF (atomic values), 2NF (no partial dependency), 3NF (no transitive dependency), BCNF. In practice "3NF plus judgment".
- Denormalize: counter columns, cached totals, duplicated display fields, precomputed rollups.
- Keeping denormalized data correct: update in the same transaction, triggers, or a background job with reconciliation. Add a check that detects drift.
- JSON columns are a middle ground for flexible attributes. Do not use them to avoid schema design for core queryable fields.
- Document stores push denormalization into the data model; the trade-off is embedded data duplication and update fan-out.
- Decide by query patterns and measurable latency, not by fashion.

![Animated: Q5. When do you normalize, and when do you denormalize?](images/anim-sec-11-6.svg)

---

## Q6. Explain replication, failover, and replication lag.

**Short answer:** A primary accepts writes and ships its log (WAL/binlog) to replicas. Replicas serve reads and stand by for failover. Asynchronous replication gives lag, so replicas can return stale data.

**Deep dive:**
- **Async replication:** primary commits immediately; replicas catch up later. Fast, durable for the primary only until failover. Data loss window on primary crash.
- **Sync replication:** primary waits for at least one replica to confirm. Safer, higher write latency.
- **Failover:** promote a replica when the primary fails. Needs a manager (Patroni, RDS Multi-AZ, Orchestrator) and a way to route traffic. Split-brain is the danger.
- **Replication lag causes:** long transactions, heavy write bursts, network, replica applying serially, huge DDL, vacuum.
- **Read-your-writes:** after a write, route that user's reads to the primary for a short time or use a monotonic token. Otherwise the UI shows stale data.
- Read replicas help read throughput, not write throughput. Sharding/partitioning helps writes.
- Monitor lag in seconds and bytes. Alert when it crosses a threshold for critical replicas.

![Animated: Q6. Explain replication, failover, and replication lag.](images/anim-sec-11-7.svg)

---

## Q7. What is sharding and partitioning?

**Short answer:** Partitioning splits one logical table into pieces inside one database (range, list, hash). Sharding splits data across separate databases. Both improve scale at the cost of complexity.

**Deep dive:**
- **Partitioning (Postgres declarative):** query planner prunes partitions. Good for time-series (monthly partitions) and easy data retention (drop old partition). Unique constraints must include the partition key.
- **Sharding:** choose a key that distributes load and matches access patterns (tenant_id, user_id). Hot keys and cross-shard queries are the main problems.
- Cross-shard joins and transactions need application logic, distributed transactions, or a redesign. Avoid if one database handles the load.
- Resharding plan: consistent hashing or virtual shards to move data without full rehash.
- Migrate read replicas + indexing + caching + archiving before sharding. Sharding is a last resort for most apps.
- Archiving cold data is often the cheapest scaling win: move old rows to a cold table/storage.

![Animated: Q7. What is sharding and partitioning?](images/anim-sec-11-8.svg)

---

## Q8. SQL vs NoSQL: how do you choose?

**Short answer:** Choose by access patterns and consistency needs. Relational (Postgres/MySQL) for structured, related, transactional data. Document stores for flexible documents. Key-value for caching/sessions. Wide-column for huge write volumes. Search engines for text search.

**Deep dive:**
- **Relational:** joins, transactions, constraints, strong consistency, mature tooling. Default choice for most business apps.
- **Document (MongoDB):** flexible schema, embedded documents, horizontal scaling. Trade-off: weak multi-document transactions historically, harder joins.
- **Key-value (Redis, DynamoDB):** simple lookups at scale. DynamoDB adds indexes and conditional writes but requires access-pattern modeling.
- **Wide-column (Cassandra):** high write throughput, tuning by query. Eventual consistency and manual data modeling.
- **Search (Elasticsearch/OpenSearch):** full-text search and analytics; not the source of truth. Keep the DB authoritative and sync the index (outbox/CDC).
- **Postgres extensions:** JSONB, full-text search, PostGIS, pgvector cover many "NoSQL" needs with one system.
- The senior answer: do not choose a database because it is new. Match access patterns, consistency, team skills, and operational cost.

![Animated: Q8. SQL vs NoSQL: how do you choose?](images/anim-sec-11-9.svg)

---

## Q9. How do you manage connections, pooling, and timeouts?

**Short answer:** Use a connection pool in every process and a pooler (PgBouncer) in front of Postgres when there are many app instances. Set pool size relative to DB `max_connections`. Always set statement and lock timeouts.

**Deep dive:**
- Each Postgres connection is a process with memory cost. 20 replicas × 20 pool connections = 400 connections, which often exceeds limits.
- Sizing: pool size per instance = (max_connections × 0.8) / replicas; plus reserve for admin/migrations.
- PgBouncer transaction pooling: connections are shared between transactions. Caveats: server-side prepared statements and session settings need care.
- Set `statement_timeout`, `lock_timeout`, `idle_in_transaction_session_timeout` to prevent stuck queries from holding resources.
- Application timeouts must be slightly longer than DB timeouts so the app sees the error and releases resources.
- Long transactions harm vacuum, replication, and locks. Keep them short.
- Monitor: active connections, wait events, pool wait time.

![Animated: Q9. How do you manage connections, pooling, and timeouts?](images/anim-sec-11-10.svg)

---

## Q10. How do you plan backups, migrations, and schema changes safely?

**Short answer:** Use point-in-time recovery (WAL archiving/binlog) plus periodic full backups. Test restores. Migrations must be backward compatible, reviewed, and applied with lock-aware tools.

**Deep dive:**
- RPO/RTO: decide how much data loss and downtime is acceptable. That sets backup frequency and failover design.
- Backup types: full + incremental + WAL/binlog streaming. Backups must be off-site and encrypted. Restore drills catch broken backups before an incident.
- Schema migrations:
  - Expand–contract for zero downtime.
  - Avoid long exclusive locks: `ALTER TABLE` that rewrites a big table blocks writes.
  - Add indexes concurrently. Add NOT NULL constraints after backfill.
  - Run one migration at a time, with a lock timeout, and monitor.
  - Have a rollback plan; some migrations cannot roll back without data loss.
- Test on a production-sized copy. Measure migration duration.
- Data retention and GDPR deletion: design for delete/anonymize requests.

![Animated: Q10. How do you plan backups, migrations, and schema changes safely?](images/anim-sec-11-11.svg)

---

## Q11. How do you find and fix database deadlocks?

**Short answer:** A deadlock happens when two transactions lock rows in opposite order. The database detects it and aborts one transaction. Fix it by keeping transactions short, locking in a consistent order, reducing lock scope with the right indexes, and retrying aborted transactions.

**Deep dive:**
- Read the database log (Postgres logs the deadlock query and the blocked one).
- Lock order: always update rows in the same order (for example by primary key) in every code path.
- Use `SELECT ... FOR UPDATE` only on the rows you need. Add indexes so the query locks fewer rows.
- Keep transactions small: do HTTP calls and slow work outside the transaction.
- Lower isolation when safe (read committed) or use optimistic concurrency with a version column.
- Retry the aborting transaction with a small backoff and a retry limit. Make the unit of work idempotent.
- Test with concurrent requests in a script.

![Animated: Q11. How do you find and fix database deadlocks?](images/anim-sec-11-13.svg)

---

## Q12. What is the difference between a primary key, a foreign key, and a unique constraint?

**Short answer:** A primary key uniquely identifies each row and cannot be NULL. A foreign key links a row to a row in another table and enforces that it exists. A unique constraint forbids duplicate values in one or more columns.

**Easy example:**
```sql
CREATE TABLE orders (
  id INT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  email TEXT UNIQUE
);
```

**Deep dive:**
- One primary key per table. It can be composite, like `(order_id, item_id)` in a join table.
- A foreign key prevents orphan rows. Pick `ON DELETE` behavior: `RESTRICT`, `CASCADE`, or `SET NULL`.
- A primary key creates an index automatically. Add an index on foreign key columns you join or filter on.
- Most databases allow multiple NULLs in a unique column. Check your database.
- Constraints protect data even when app code has a bug. Do not rely on checks in the app alone.

![Animated: Q12. What is the difference between a primary key, a foreign key, and a unique constraint?](images/anim-sec-11-14.svg)

---

## Q13. How do soft deletes work, and what are the pitfalls?

**Short answer:** Instead of removing a row, set a `deleted_at` column. Normal queries skip deleted rows. Use it for undo and audit. Use real deletes for data you must remove.

**Easy example:**
```sql
UPDATE users SET deleted_at = now() WHERE id = 42;
SELECT * FROM users WHERE deleted_at IS NULL;
```

**Deep dive:**
- Every query and index must include `deleted_at IS NULL`. One forgotten filter shows deleted data.
- Unique indexes break: a deleted row still holds the email. Use a partial unique index `WHERE deleted_at IS NULL`.
- Counts, joins, and foreign keys need the same filter.
- The table keeps growing. Add a purge job with a retention period.
- Deletion requests (for example GDPR) may need real removal or anonymization.
- Restore is simple: set `deleted_at = NULL`.

![Animated: Q13. How do soft deletes work, and what are the pitfalls?](images/anim-sec-11-15.svg)

---

## Q14. What is the difference between DDL, DML, DCL, and TCL?

**Short answer:** DDL defines structure: `CREATE`, `ALTER`, `DROP`. DML changes data: `SELECT`, `INSERT`, `UPDATE`, `DELETE`. DCL controls permissions: `GRANT`, `REVOKE`. TCL handles transactions: `COMMIT`, `ROLLBACK`, `SAVEPOINT`.

**Easy example:**
```sql
CREATE TABLE orders (id INT PRIMARY KEY); -- DDL
INSERT INTO orders VALUES (1);             -- DML
GRANT SELECT ON orders TO reporting;      -- DCL
BEGIN; INSERT INTO orders VALUES (2); COMMIT; -- TCL
```

**Deep dive:**
- Migrations mix DDL and data DML. Keep each migration small and reviewed.
- DDL often takes locks. On a busy table, `ALTER` can block reads or writes.
- Transaction behavior of DDL differs: in PostgreSQL DDL can roll back; in MySQL many DDL statements commit implicitly.
- `TRUNCATE` is often grouped with DDL because it resets storage.
- Permissions work best with roles, not per-user grants.
- Check locks and long-running transactions before DDL in production.

![Animated: Q14. What is the difference between DDL, DML, DCL, and TCL?](images/anim-sec-11-19.svg)

---

## Q15. What is a clustered index vs a nonclustered index?

**Short answer:** A clustered index sets the physical order of rows in a table. There is one per table, usually the primary key. A nonclustered index is a separate structure that points to the stored row.

**Easy example:** In InnoDB, the primary key is the clustered index. `CREATE INDEX idx_email ON users(email)` is a secondary index. If a query needs only `email` and `id`, the secondary index already has both values (a covering index).

**Deep dive:**
- In InnoDB, a secondary index lookup reads the index, then follows the primary key to the row. A covering index avoids that second step.
- In PostgreSQL, tables are heap-organized. Every index is separate, and there is no permanent clustered index. `CLUSTER` rewrites the table once.
- SQL Server allows one clustered index per table. The choice affects range scans and stored row order.
- A random primary key like UUID scatters inserts in a clustered index. Sequential keys append instead.
- Each index adds write cost on INSERT, UPDATE, and DELETE. Do not index every column.
- Check the real plan with `EXPLAIN ANALYZE`.

![Animated: Q15. What is a clustered index vs a nonclustered index?](images/anim-sec-11-17.svg)

---

## Q16. What is a write-ahead log (WAL)?

**Short answer:** A WAL is an append-only log where the database writes changes before they reach the data files. After a crash, it replays committed changes to recover. It is also used for replication and backups.

**Easy example:** A transaction commits. The database writes the change record to the WAL and flushes it to disk. The response goes to the client. Data pages are updated later in the background.

**Deep dive:**
- Crash recovery replays WAL records from the last checkpoint.
- Streaming replicas receive the WAL from the primary, so they apply the same changes.
- Checkpoints flush dirty pages and reduce recovery time. More frequent checkpoints spread out I/O.
- WAL files grow under write load. Replication slots can keep them longer if a replica stalls. Monitor slot lag and disk space.
- `synchronous_commit=on` waits for WAL flush before commit. Turning it off is faster but can lose recent commits on a crash.
- Point-in-time recovery uses a base backup plus WAL files.

![Animated: Q16. What is a write-ahead log (WAL)?](images/anim-sec-11-18.svg)

---

## Quick revision: top 10 database questions

1. ACID and how each property is implemented
2. Isolation levels and anomalies
3. MVCC and vacuum
4. B-tree index design, composite and partial indexes
5. Reading EXPLAIN ANALYZE
6. Normalization vs denormalization
7. Replication lag and read-your-writes
8. Partitioning vs sharding
9. Connection pooling and timeouts
10. Backups, PITR, safe migrations

![Animated: Quick revision: top 10 database questions](images/anim-sec-11-12.svg)
