# 15. SQL Queries and Joins for Senior Roles

![SQL joins at a glance](images/sql-joins.png)

## In simple words

- SQL runs in a fixed order. `FROM` and `JOIN` first, then `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`, `LIMIT`.
- A join makes one row for each matching pair. Missing sides get `NULL`.
- `WHERE` filters rows. `HAVING` filters groups.
- `NULL` is "unknown". Compare it with `IS NULL`, not `= NULL`.
- Window functions add numbers like row numbers or running totals without collapsing rows.
- For deep pages, use keyset pagination instead of a large `OFFSET`.

**Watch free videos:**
- [SQL joins explained](https://www.youtube.com/results?search_query=sql+joins+explained)
- [SQL window functions tutorial](https://www.youtube.com/results?search_query=sql+window+functions+tutorial)
- [SQL query order of execution](https://www.youtube.com/results?search_query=sql+query+order+of+execution)

**Animation** (it loops by itself): the join matches rows by key. Matched pairs go to the result. Rows with no match are dropped.

![Animated: INNER JOIN matches rows by key](images/anim-sql-join.svg)

![Animated: In simple words](images/anim-sec-15-1.svg)

---

## Easy example: Write a top-3 report in SQL

**Short answer:** Write the query in the order the database reads it. Filter rows first, group them, filter groups, then select and sort.

**Step-by-step flow:**
1. `FROM orders` reads the table.
2. `WHERE status = 'paid'` keeps paid orders only.
3. `GROUP BY customer_id` makes one group per customer.
4. `HAVING SUM(amount) > 100` drops small groups.
5. `SELECT` shows the name and the total.
6. `ORDER BY total DESC LIMIT 3` keeps the top 3.

```sql
SELECT c.name, SUM(o.amount) AS total
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'paid'
GROUP BY c.id, c.name
HAVING SUM(o.amount) > 100
ORDER BY total DESC
LIMIT 3;
```

![Animated flow: how SQL runs FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY](images/anim-easy-15.svg)

**Why it works:**
- `WHERE` filters rows before grouping. `HAVING` filters groups after grouping.
- `GROUP BY` needs every non-aggregated selected column in most databases.
- `ORDER BY` runs after `SELECT`, so you can use the alias `total`.
- In an interview: "I write SELECT first, but the database reads FROM first."

![Animated: Easy example: Write a top-3 report in SQL](images/anim-sec-15-16.svg)

---

## Q1. What is the logical order of a SQL query?

**Short answer:** `FROM / JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `DISTINCT` → `ORDER BY` → `LIMIT / OFFSET`. You write `SELECT` early, but the database evaluates it late.

**Deep dive:**
- This is why a `SELECT` alias cannot be used in `WHERE`, but it can be used in `ORDER BY` (most databases).
- `WHERE` removes rows before grouping; `HAVING` removes groups after `GROUP BY`.
- `LIMIT` runs last, so `ORDER BY` without a unique tie-breaker can return unstable pages.
- Aggregates cannot appear in `WHERE` (`COUNT(*) > 5` is invalid there). Use `HAVING` or a subquery.
- Window functions run after `WHERE`/`GROUP BY` and before `ORDER BY`/`LIMIT`. You cannot filter on a window result in `WHERE`; wrap it in a CTE/subquery.

![Animated: Q1. What is the logical order of a SQL query?](images/anim-sec-15-2.svg)

---

## Q2. Explain the JOIN types and the NULL trap.

**Short answer:** `INNER JOIN` keeps only matches. `LEFT JOIN` keeps all left rows. `RIGHT JOIN` keeps all right rows. `FULL OUTER JOIN` keeps both sides. Rows without a match get `NULL` on the missing side.

**Deep dive:**
- Filtering a `LEFT JOIN` in `WHERE` turns it into an inner join:
```sql
-- BUG: this drops users with no orders
SELECT u.id, o.id
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.status = 'paid';

-- FIX: keep the condition in the ON clause
LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid';

-- FIX: find users who have NO paid orders
LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid'
WHERE o.id IS NULL;
```
- `JOIN` on a non-unique key multiplies rows. Count distinct IDs to catch it.
- `CROSS JOIN` gives the Cartesian product. Useful for generating date series; dangerous on big tables.
- `UNION` removes duplicates and sorts; `UNION ALL` keeps everything and is faster. Use `UNION ALL` when duplicates are impossible or handled later.
- Self-join: employees to managers, or comparing a row with the previous one.
```sql
SELECT e.name, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id;
```

![Animated: Q2. Explain the JOIN types and the NULL trap.](images/anim-sec-15-3.svg)

---

## Q3. WHERE vs HAVING, and COUNT(*) vs COUNT(column)?

**Short answer:** `WHERE` filters rows before grouping. `HAVING` filters groups after aggregation. `COUNT(*)` counts rows; `COUNT(column)` counts rows where the column is not NULL; `COUNT(DISTINCT column)` counts unique non-NULL values.

**Deep dive:**
```sql
SELECT user_id, COUNT(*) AS orders, SUM(total) AS spent
FROM orders
WHERE created_at >= '2026-01-01'      -- filters rows
GROUP BY user_id
HAVING SUM(total) > 100               -- filters groups
ORDER BY spent DESC
LIMIT 20;
```
- `COUNT(1)` is the same as `COUNT(*)` in modern planners.
- `SUM` of no rows is `NULL`, not 0. Wrap with `COALESCE(SUM(total), 0)`.
- Conditional aggregation in one pass:
```sql
SELECT
  COUNT(*) FILTER (WHERE status = 'paid') AS paid,
  COUNT(*) FILTER (WHERE status = 'failed') AS failed
FROM orders;
-- Portable version: SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)
```
- `GROUP BY` requires every non-aggregated selected column, or use an aggregate/min/max. Postgres errors; MySQL may allow it with `ONLY_FULL_GROUP_BY` off, which hides bugs.
- Prefer filtering before grouping when possible; it reduces work.

![Animated: Q3. WHERE vs HAVING, and COUNT(*) vs COUNT(column)?](images/anim-sec-15-4.svg)

---

## Q4. Subquery, JOIN, or EXISTS: how do you choose?

**Short answer:** Use a JOIN when you need columns from both tables. Use `EXISTS` for "does a related row exist" and for anti-joins. Use a scalar subquery for one computed value per row. Avoid `IN` with large lists or with NULLs.

**Deep dive:**
```sql
-- Users with at least one paid order (semi-join)
SELECT u.*
FROM users u
WHERE EXISTS (
  SELECT 1 FROM orders o
  WHERE o.user_id = u.id AND o.status = 'paid'
);

-- Users with NO orders (anti-join)
SELECT u.*
FROM users u
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);
```
- **`NOT IN` trap:** if the subquery returns one NULL, `NOT IN` returns no rows. Use `NOT EXISTS` or `NOT IN (... WHERE col IS NOT NULL)`.
- `IN (SELECT ...)` and `EXISTS` often get optimized to the same plan. Read `EXPLAIN ANALYZE` to confirm.
- Correlated subqueries run once per outer row. They are fine on small outer sets and indexed inner lookups, bad on large ones.
- A subquery in `FROM` (derived table) is good for pre-aggregating before a join.
- A scalar subquery that returns more than one row fails at runtime. Add `LIMIT 1` or use a join.

![Animated: Q4. Subquery, JOIN, or EXISTS: how do you choose?](images/anim-sec-15-5.svg)

---

## Q5. Explain window functions and when to use them.

**Short answer:** Window functions compute a value across related rows without merging them. They use `OVER (PARTITION BY ... ORDER BY ...)`. Use them for row numbers, ranking, running totals, and previous/next row values.

**Deep dive:**
```sql
-- Latest order per user (classic interview question)
SELECT *
FROM (
  SELECT o.*,
         ROW_NUMBER() OVER (
           PARTITION BY user_id ORDER BY created_at DESC, id DESC
         ) AS rn
  FROM orders o
) t
WHERE rn = 1;

-- Running total per day
SELECT day,
       amount,
       SUM(amount) OVER (ORDER BY day) AS running_total
FROM sales;

-- Compare with previous row
SELECT day, amount,
       LAG(amount) OVER (ORDER BY day) AS prev_amount
FROM sales;
```
- `ROW_NUMBER()` is unique. `RANK()` leaves gaps after ties. `DENSE_RANK()` has no gaps.
- `PARTITION BY` splits the window; without it, the whole result is one window.
- `FIRST_VALUE`, `LAG`, `LEAD`, `NTILE`, and framed sums (`ROWS BETWEEN ...`) cover most needs.
- Postgres also has `DISTINCT ON (user_id)` for latest-row queries, which is shorter and often faster with the right index.
- Windows cannot be filtered in `WHERE`. Use a subquery or CTE.
- Index the partition and order columns to avoid sorts on large data.

![Animated: Q5. Explain window functions and when to use them.](images/anim-sec-15-6.svg)

---

## Q6. What are CTEs, and what about recursive CTEs?

**Short answer:** A CTE (`WITH name AS (...)`) names a subquery to make a query easier to read and reuse. A recursive CTE walks a hierarchy, such as a tree or graph.

**Deep dive:**
```sql
WITH recent AS (
  SELECT * FROM orders WHERE created_at > now() - interval '7 days'
)
SELECT user_id, COUNT(*) AS n
FROM recent
GROUP BY user_id;
```
- CTEs are mainly for clarity. Postgres 12+ can inline them; use `MATERIALIZED` to force one evaluation when it is reused many times.
- Recursive CTE walks a tree (categories, org chart):
```sql
WITH RECURSIVE tree AS (
  SELECT id, parent_id, name, 1 AS depth
  FROM categories WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, c.parent_id, c.name, t.depth + 1
  FROM categories c
  JOIN tree t ON c.parent_id = t.id
)
SELECT * FROM tree ORDER BY depth, name;
```
- Always add a stop condition or depth limit. A cycle in the data causes an infinite loop.
- Never build table names or columns from user input in dynamic SQL. Use parameters and allowlists.

![Animated: Q6. What are CTEs, and what about recursive CTEs?](images/anim-sec-15-7.svg)

---

## Q7. How do NULLs behave, and what functions help?

**Short answer:** NULL means unknown. Any comparison with NULL gives NULL, which is not true. Use `IS NULL`, `COALESCE`, `NULLIF`, and be careful with constraints.

**Deep dive:**
```sql
SELECT * FROM users WHERE deleted_at IS NULL;

SELECT COALESCE(nickname, name, 'anon') AS shown_name FROM users;

-- Avoid division by zero
SELECT total / NULLIF(qty, 0) FROM stats;
```
- `NULL = NULL` is unknown, not true. `NULL != NULL` is also unknown. `IS DISTINCT FROM` treats NULLs as comparable values (Postgres).
- Arithmetic with NULL returns NULL. Aggregates skip NULLs except `COUNT(*)`.
- `ORDER BY col` puts NULLs last in Postgres by default (first in MySQL). Use `NULLS LAST` when it matters.
- Unique indexes allow multiple NULLs in Postgres (and MySQL). Use `UNIQUE NULLS NOT DISTINCT` (Postgres 15+) or partial indexes when needed.
- `NOT NULL` with a default is safer than relying on the app. Add `CHECK` constraints for simple invariants.

![Animated: Q7. How do NULLs behave, and what functions help?](images/anim-sec-15-8.svg)

---

## Q8. How do you paginate correctly?

**Short answer:** `LIMIT`/`OFFSET` is easy but slow on deep pages. Keyset pagination uses the last row's sort key to find the next page, so it stays fast and stable at any depth.

**Deep dive:**
```sql
-- Offset: page 10000 scans and throws away 9990 * 20 rows
SELECT * FROM orders WHERE user_id = 42
ORDER BY created_at DESC, id DESC
LIMIT 20 OFFSET 200000;

-- Keyset: fast, uses index (user_id, created_at, id)
SELECT * FROM orders
WHERE user_id = 42
  AND (created_at, id) < ('2026-05-01 10:00:00', 98765)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```
- Always add a unique tie-breaker (`id`) to the sort. Without it, rows can repeat or skip between pages.
- Offset is fine for small counts or admin tables with page numbers.
- Cursor/keyset is for infinite scroll and APIs. Return a `next_cursor` (opaque base64).
- `COUNT(*)` for total pages is expensive on big tables. Cache it, approximate it, or skip it.
- Keyset does not support jumping to page N. That is the trade-off.

![Animated: Q8. How do you paginate correctly?](images/anim-sec-15-9.svg)

---

## Q9. How do you upsert safely and prevent duplicates?

**Short answer:** Add a unique constraint in the database, then use `INSERT ... ON CONFLICT` (Postgres/SQLite) or `ON DUPLICATE KEY UPDATE` (MySQL). Never do "select, then insert" from the app without a constraint.

**Deep dive:**
```sql
-- Postgres: insert or update
INSERT INTO users (email, name)
VALUES ('a@example.com', 'Ana')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
RETURNING id, email, name;

-- Insert if absent, do nothing, and get the row id
INSERT INTO users (email) VALUES ('a@example.com')
ON CONFLICT (email) DO NOTHING
RETURNING id;
```
- The unique constraint is the real guarantee. Two requests can pass the `SELECT` at the same time; the DB still blocks the duplicate.
- `ON CONFLICT DO NOTHING` returns no row when the row exists. Follow with a `SELECT` if you need the id.
- Unique partial index for soft deletes:
```sql
CREATE UNIQUE INDEX users_email_active
ON users (email) WHERE deleted_at IS NULL;
```
- Idempotency for external calls: an `idempotency_key` table with a unique index; return the saved result on retry.
- Batch inserts with `INSERT ... VALUES (...), (...), ...` or `COPY` for bulk loads.

![Animated: Q9. How do you upsert safely and prevent duplicates?](images/anim-sec-15-10.svg)

---

## Q10. Scenario: find duplicate rows, or the latest row per user. How do you write and check the query?

**Answer structure:**
1. State the definition clearly: what counts as a duplicate (same email? same user + day?).
2. Duplicates:
```sql
SELECT email, COUNT(*) AS n, MIN(id) AS keep_id
FROM users
GROUP BY email
HAVING COUNT(*) > 1
ORDER BY n DESC;
```
3. Fix: delete extras or merge, then add a unique constraint. Test on a copy first.
4. Latest row per user: `ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) = 1`, or `DISTINCT ON (user_id) ... ORDER BY user_id, created_at DESC, id DESC` in Postgres.
5. Check performance with `EXPLAIN ANALYZE`. Add an index on `(user_id, created_at DESC, id DESC)` or the group columns.
6. Test edge cases: ties in the timestamp, NULL values, soft-deleted rows, users with no rows.

![Animated: Q10. Scenario: find duplicate rows, or the latest row per user. How do you write and check](images/anim-sec-15-11.svg)

---

## Q11. How do you query JSON columns and hierarchical data?

**Short answer:** In Postgres use `jsonb` with operators (`->>`, `@>`, `?`) and a GIN index for containment and key lookups. For trees use a recursive CTE with `UNION ALL`, a depth limit, and a cycle guard.

**Deep dive:**
- `jsonb` stores binary and supports indexes. `json` keeps the raw text; use it rarely.
- Index common paths with an expression index (`(data->>'status')`) or use GIN for containment queries.
- Do not put hot relational fields only inside JSON; columns with constraints and indexes are easier to join and validate.
- Recursive CTE: anchor rows (`WHERE parent_id IS NULL`), then join children to the parent. Track a path array to stop cycles.
- Add a depth limit or statement timeout for untrusted data.
- Materialized path or a closure table works better for frequent tree reads.
- Check `EXPLAIN ANALYZE`; JSON queries can hide full table scans.

![Animated: Q11. How do you query JSON columns and hierarchical data?](images/anim-sec-15-13.svg)

---

## Q12. What is the difference between DELETE, TRUNCATE, and DROP?

**Short answer:** `DELETE` removes selected rows and can be rolled back inside a transaction. `TRUNCATE` empties the whole table quickly and frees storage; it usually cannot be rolled back. `DROP` removes the table itself, including its structure.

**Easy example:**
```sql
DELETE FROM orders WHERE created_at < '2025-01-01';
TRUNCATE TABLE staging_orders;
DROP TABLE old_orders;
```

**Deep dive:**
- `DELETE` supports `WHERE` and fires row triggers. `TRUNCATE` usually does not fire row triggers.
- `TRUNCATE` needs higher privileges. A foreign key can block it unless you use `CASCADE`.
- `DROP` removes data, indexes, and permissions. Views and sequences may depend on the table.
- To delete many rows, delete in batches inside short transactions. This avoids long locks and a huge write-ahead log.
- Run a `SELECT` with the same `WHERE` first. Take a backup before a `DROP` in production.
- DDL transaction behavior differs between databases. Check yours.

![Animated: Q12. What is the difference between DELETE, TRUNCATE, and DROP?](images/anim-sec-15-14.svg)

---

## Q13. How do you use CASE WHEN for reports and conditional sums?

**Short answer:** `CASE WHEN` returns a value based on conditions, with an optional `ELSE`. Combine it with `SUM` or `COUNT` to count rows that meet a condition. This is how you pivot data in plain SQL.

**Easy example:**
```sql
SELECT
  COUNT(*) AS total,
  SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid,
  SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending
FROM orders
WHERE created_at >= '2026-01-01';
```

**Deep dive:**
- Without `ELSE`, a non-matching row gives `NULL`. `SUM` ignores NULL, but `COALESCE` makes it clear.
- Pivot with one `SUM(CASE ...)` per category.
- `CASE` is checked top to bottom. The first true condition wins.
- In PostgreSQL, `FILTER (WHERE status = 'paid')` is a cleaner alternative for conditional counts.
- Do not wrap an indexed column in `CASE` inside `WHERE`. Apply the plain condition first.

![Animated: Q13. How do you use CASE WHEN for reports and conditional sums?](images/anim-sec-15-15.svg)

---

## Q14. What is the difference between UNION and UNION ALL?

**Short answer:** Both stack rows from two queries with the same column count and compatible types. `UNION` removes duplicate rows and is slower. `UNION ALL` keeps every row and is faster. Use `UNION ALL` unless you need to remove duplicates.

**Easy example:**
```sql
SELECT email FROM customers
UNION ALL
SELECT email FROM leads;
```

**Deep dive:**
- Column names come from the first `SELECT`.
- `ORDER BY` and `LIMIT` at the end apply to the whole result.
- `UNION` compares all selected columns to find duplicates. `NULL` counts as equal for this check.
- If you need dedupe only for some rows, filter before the union.
- Check the plan. `UNION` often adds a sort or hash step.
- Use `UNION ALL` when the branches are already disjoint, for example different date ranges.

![Animated: Q14. What is the difference between UNION and UNION ALL?](images/anim-sec-15-19.svg)

---

## Q15. What is a self join, and when do you use it?

**Short answer:** A self join joins a table to itself with two aliases. Use it to compare rows in the same table, like employee to manager or parent to child.

**Easy example:**
```sql
SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id;
```

**Deep dive:**
- Aliases are required. Without them the database cannot tell the two sides apart.
- `LEFT JOIN` keeps employees with no manager. Their manager name is `NULL`.
- Index the join column (`manager_id`) for fast lookups.
- For many levels in a hierarchy, use a recursive CTE instead of many joins.
- For pairs, add `a.id < b.id` so each pair appears once.
- Self joins on large tables can be costly. Check the plan and filter early.

![Animated: Q15. What is a self join, and when do you use it?](images/anim-sec-15-17.svg)

---

## Q16. What is the difference between DISTINCT and GROUP BY?

**Short answer:** `DISTINCT` removes duplicate rows from the output. `GROUP BY` groups rows so you can run aggregates like `COUNT` or `SUM`. For plain dedupe, the results are often the same and the plan is similar.

**Easy example:**
```sql
SELECT DISTINCT customer_id FROM orders;

SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id;
```

**Deep dive:**
- `GROUP BY` gives one row per group. Use `HAVING` to filter groups.
- `DISTINCT` applies to the exact list of selected columns. Add a column and duplicates can return.
- `DISTINCT` runs after window functions. That can surprise you; filter rows first.
- PostgreSQL has `DISTINCT ON` for the first row per group. It is like a latest-row query.
- `COUNT(DISTINCT column)` counts unique non-NULL values.
- Both can need sorting or hashing. Check the plan on large tables.

![Animated: Q16. What is the difference between DISTINCT and GROUP BY?](images/anim-sec-15-18.svg)

---

## Q17. What do INNER, LEFT, RIGHT, FULL, and CROSS JOIN return?

**Short answer:** `INNER JOIN` returns only matching row pairs. `LEFT JOIN` keeps all rows from the left table and fills right-side columns with `NULL` when there is no match. `RIGHT JOIN` is the mirror of LEFT. `FULL OUTER JOIN` keeps unmatched rows from both sides. `CROSS JOIN` returns every pair (the Cartesian product).

**Easy example:**
```sql
-- All users, with orders when they exist (users without orders get NULL)
SELECT u.id, u.email, o.id AS order_id, o.total
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
ORDER BY u.id;

-- Find users with no orders (anti-join with LEFT JOIN)
SELECT u.id, u.email
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.id IS NULL;

-- Small table cross join for a calendar or matrix
SELECT d.day, s.store_id
FROM days d CROSS JOIN stores s;
```

**Deep dive:**
- Put the filter on the preserved table in `WHERE`, and the filter on the optional table in the `ON` clause. `WHERE o.status = 'paid'` after a LEFT JOIN turns it into an INNER JOIN and drops users without orders.
- A condition on the right table in `ON` keeps unmatched left rows: `LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid'`.
- `RIGHT JOIN` is rare; most teams rewrite it as LEFT JOIN with tables swapped for readability.
- CROSS JOIN on two large tables is dangerous. Always add a filter or use it only with tiny sets.
- Join on indexed keys. A join on a computed column or type mismatch (text vs int) can prevent index use.
- When joining many-to-many tables, a join multiplies rows. Use `COUNT(DISTINCT ...)` or aggregate in a subquery first to avoid double counting.

**Senior point:** Start from the table whose rows must be preserved, then choose the join direction. Most join bugs are wrong direction or a filter in the wrong clause.

![Animated: Q17. What do INNER, LEFT, RIGHT, FULL, and CROSS JOIN return?](images/anim-sec-15-27.svg)

---

## Q18. How do you find rows that are missing in another table?

**Short answer:** Use an anti-join: `NOT EXISTS` with a correlated subquery, or `LEFT JOIN ... WHERE right.id IS NULL`. Avoid `NOT IN` when the subquery column can be `NULL`, because `NULL` makes the whole condition unknown and returns no rows.

**Easy example:**
```sql
-- Users with no paid order - NOT EXISTS is the safest form
SELECT u.id, u.email
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM orders o
  WHERE o.user_id = u.id AND o.status = 'paid'
);

-- Same logic with LEFT JOIN
SELECT u.id, u.email
FROM users u
LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid'
WHERE o.id IS NULL;

-- Orphan rows: orders that point to a missing user
SELECT o.id
FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.id = o.user_id);
```

**Deep dive:**
- `NOT IN (SELECT user_id FROM orders)` returns zero rows if any `user_id` is `NULL`. Use `NOT EXISTS` or add `WHERE user_id IS NOT NULL`.
- `NOT EXISTS` handles `NULL` correctly and usually stops at the first match, so it can be fast with an index on the join column.
- For orphan checks, a foreign key constraint prevents new orphans, but old data can still have them. Run the check before adding the constraint.
- Compare both sides with an `EXCEPT` query when you want a set difference across many columns: `SELECT id FROM a EXCEPT SELECT id FROM b`.
- Check the row count and add a `LIMIT 10` sample first on production.
- `LEFT JOIN` can produce duplicate left rows if the right table has several matches. `NOT EXISTS` avoids that problem.

**Senior point:** Prefer `NOT EXISTS` by default for anti-joins. It reads clearly, handles `NULL`, and does not multiply rows.

![Animated: Q18. How do you find rows that are missing in another table?](images/anim-sec-15-20.svg)

---

## Q19. How do you use window frames and LAG/LEAD for reports?

**Short answer:** `LAG` reads a previous row and `LEAD` reads a next row in the same result window. Add `ORDER BY` inside `OVER`. A frame clause such as `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` computes running totals. Always define tie-breakers in `ORDER BY` so results are stable.

**Easy example:**
```sql
-- Daily revenue, running total, and change from the previous day
SELECT day,
       revenue,
       SUM(revenue) OVER (ORDER BY day) AS running_total,
       revenue - LAG(revenue) OVER (ORDER BY day) AS change_from_prev_day
FROM daily_sales
ORDER BY day;

-- 7-day moving average (include today and the 6 days before)
SELECT day,
       AVG(revenue) OVER (
         ORDER BY day
         ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
       ) AS avg_7d
FROM daily_sales;

-- Latest order per user with a tie-breaker
SELECT *
FROM (
  SELECT o.*,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn
  FROM orders o
) t
WHERE rn = 1;
```

**Deep dive:**
- `PARTITION BY` restarts the window for each group. `ORDER BY` defines row order inside the window.
- Without a frame clause, the default frame for aggregate windows with `ORDER BY` is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. Ties can be included together; `ROWS` counts physical rows.
- `LAG(col, 1, 0)` returns `0` when there is no previous row. The default is `NULL`.
- `ROW_NUMBER` always gives a unique number. `RANK` leaves gaps after ties, and `DENSE_RANK` does not.
- Window functions run after `WHERE` and `GROUP BY`. You cannot filter on a window result in `WHERE`; use a CTE or subquery and filter outside.
- For large tables, filter by date range before the window where possible.

**Senior point:** Reports must be reproducible. Define the date grain, time zone, and tie-breaker in the query, and test month boundaries and days with no sales.

![Animated: Q19. How do you use window frames and LAG/LEAD for reports?](images/anim-sec-15-21.svg)

---

## Q20. What are transactions and isolation levels, and what anomalies do they prevent?

**Short answer:** A transaction groups statements into one all-or-nothing unit with `BEGIN`, `COMMIT`, and `ROLLBACK`. Isolation levels decide what other transactions may see before commit. `READ COMMITTED` is the common default and prevents dirty reads. `REPEATABLE READ` prevents non-repeatable reads. `SERIALIZABLE` prevents phantoms and behaves as if transactions ran one by one.

**Easy example:**
```sql
BEGIN;

UPDATE accounts
SET balance = balance - 100
WHERE id = 1 AND balance >= 100;
-- check that exactly 1 row was updated before continuing

UPDATE accounts
SET balance = balance + 100
WHERE id = 2;

INSERT INTO transfers (from_id, to_id, amount)
VALUES (1, 2, 100);

COMMIT;
-- On any error: ROLLBACK;
```

**Deep dive:**
- Dirty read: seeing uncommitted data from another transaction. Prevented by `READ COMMITTED`.
- Non-repeatable read: reading the same row twice gets different values. Prevented by `REPEATABLE READ` (snapshot isolation in PostgreSQL).
- Phantom read: the same range query returns new rows after another transaction inserts them. Prevented by `SERIALIZABLE` or range locking.
- Lost update: two transactions read and overwrite the same value. Fix with `SELECT ... FOR UPDATE`, an atomic update (`balance = balance - 100`), or a version column.
- With `SERIALIZABLE`, be ready to retry transactions on serialization failure. Keep transactions short and do not call external services inside them.
- Set a lock timeout and statement timeout so a stuck transaction does not block others forever.

**Senior point:** Pick the lowest isolation level that is correct for the job. Then protect critical invariants with constraints and atomic updates, not only with application checks.

![Animated: Q20. What are transactions and isolation levels, and what anomalies do they prevent?](images/anim-sec-15-22.svg)

---

## Q21. How do you optimize a slow SQL query step by step?

**Short answer:** Reproduce the slow query with `EXPLAIN ANALYZE`, look for sequential scans on large tables, wrong row estimates, nested loops over many rows, and sorts that spill to disk. Fix the cause: add or fix an index, make predicates sargable, remove `SELECT *`, rewrite the query, or update statistics.

**Easy example:**
```sql
-- 1. Measure the real plan and timing (PostgreSQL)
EXPLAIN (ANALYZE, BUFFERS)
SELECT o.id, o.total
FROM orders o
WHERE o.user_id = 42
  AND o.created_at >= '2026-12-01'
ORDER BY o.created_at DESC
LIMIT 20;

-- 2. Add an index that matches the filter and order
CREATE INDEX CONCURRENTLY idx_orders_user_created
  ON orders (user_id, created_at DESC);

-- 3. Compare with the old plan and check buffers / rows removed by filter
```

**Deep dive:**
- Sargable means the index column is not wrapped in a function: `WHERE created_at >= '2026-12-01'` can use an index; `WHERE DATE(created_at) = '2026-12-01'` usually cannot.
- A leading wildcard `LIKE '%foo'` cannot use a normal B-tree index. Use full-text or trigram indexes for that.
- Check the estimated rows vs actual rows in `EXPLAIN ANALYZE`. A big difference means stale statistics or a bad correlation; run `ANALYZE`.
- `SELECT *` reads and sends extra columns, which can prevent an index-only scan and waste network.
- `OFFSET` on deep pages is slow. Use keyset pagination (`WHERE id < :last_id ORDER BY id DESC LIMIT 20`).
- `OR` across different columns often prevents index use; use `UNION ALL` or a composite index when needed.
- For joins, check that join keys have matching types and indexes.
- Use `pg_stat_statements` or `pg_stat_activity` to find queries that take the most total time.

**Senior point:** Do not guess. Measure the plan before and after every change, test with production-size data, and check that the new index does not slow down writes more than it helps reads.

![Animated: Q21. How do you optimize a slow SQL query step by step?](images/anim-sec-15-23.svg)

---

## Q22. How do you design good indexes without hurting writes?

**Short answer:** Index the columns used in `WHERE`, `JOIN`, `ORDER BY`, and `GROUP BY`. For composite indexes, put equality columns first and the range/sort column last. Unique indexes enforce business rules. Partial indexes cover a common subset. Every index adds write cost, so remove unused ones.

**Easy example:**
```sql
-- Query: WHERE tenant_id = ? AND status = ? ORDER BY created_at DESC
CREATE INDEX idx_orders_tenant_status_created
  ON orders (tenant_id, status, created_at DESC);

-- Unique constraint: one active email per user table
CREATE UNIQUE INDEX idx_users_email_lower
  ON users (lower(email));

-- Partial index for a hot subset only
CREATE INDEX idx_orders_pending
  ON orders (created_at)
  WHERE status = 'pending';

-- Find unused indexes (PostgreSQL)
SELECT relname, indexrelname, idx_scan
FROM pg_stat_user_indexes
ORDER BY idx_scan ASC;
```

**Deep dive:**
- Composite column order matters: `(tenant_id, status, created_at)` serves `tenant_id = ?`, `tenant_id = ? AND status = ?`, and the full filter. An index on `(created_at)` alone does not serve the tenant query.
- A covering index includes extra columns (PostgreSQL `INCLUDE`) so the query can be answered from the index alone.
- B-tree is good for equality, ranges, and sorting. For JSONB use GIN; for text search use GIN/GiST; for geo use GiST.
- Indexes slow down `INSERT`, `UPDATE`, and `DELETE`. On write-heavy tables, keep only the indexes you need.
- `NULL` values are indexed in B-tree. `IS NULL` can use an index.
- Build indexes on large production tables with `CREATE INDEX CONCURRENTLY` to avoid long write locks.

**Senior point:** Every index is a query you promised to keep fast. Review index usage after a release, and drop indexes that are never scanned.

![Animated: Q22. How do you design good indexes without hurting writes?](images/anim-sec-15-24.svg)

---

## Q23. How do you search text with LIKE, trigrams, or full-text search?

**Short answer:** `LIKE 'abc%'` can use a B-tree index for a prefix match. Leading wildcard `LIKE '%abc%'` scans the table; use a trigram (`pg_trgm`) GIN index or full-text search (`tsvector`) instead. Full-text search handles words, stemming, ranking, and languages; `ILIKE` handles simple case-insensitive matches.

**Easy example:**
```sql
-- Prefix search (index friendly)
SELECT id, name FROM products WHERE name LIKE 'phone%';

-- Case-insensitive contains (small tables, or trigram index on large tables)
SELECT id, name FROM products WHERE name ILIKE '%wireless%';
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_products_name_trgm ON products USING gin (name gin_trgm_ops);

-- Full-text search with ranking
SELECT id, title,
       ts_rank(to_tsvector('english', title || ' ' || body), plainto_tsquery('english', 'postgres index')) AS rank
FROM articles
WHERE to_tsvector('english', title || ' ' || body) @@ plainto_tsquery('english', 'postgres index')
ORDER BY rank DESC
LIMIT 20;
```

**Deep dive:**
- Escape `%`, `_`, and `\` in user input before building a LIKE pattern, or use `ESCAPE`. Never paste user input into SQL string concatenation.
- A prefix match is case-sensitive with `LIKE` in PostgreSQL; use `ILIKE` or `lower(col) LIKE lower(?)` with a matching expression index.
- Trigram indexes help `ILIKE '%text%'` and fuzzy similarity (`%` operator, `similarity()`), not just prefixes.
- Full-text search uses a dictionary per language. Use the right language config (`simple` only if you have no stemmer need).
- Add a generated `tsvector` column and a GIN index so you do not compute `to_tsvector` on every query.
- For typo tolerance and relevance at scale, consider a dedicated search engine, but keep the database as the source of truth.

**Senior point:** Searching inside text is a product feature, not a quick `LIKE`. Choose prefix, trigram, or full-text based on the data size and the user's real queries.

![Animated: Q23. How do you search text with LIKE, trigrams, or full-text search?](images/anim-sec-15-25.svg)

---

## Q24. How do you store money, dates, and enums safely in SQL?

**Short answer:** Store money as fixed-point `NUMERIC(12,2)` (or integer cents), never binary floating point. Store timestamps as `TIMESTAMPTZ` in UTC and dates as `DATE`. Use `CHECK` constraints or a lookup table for enums instead of free text. Add `NOT NULL` and foreign keys where the business rule requires them.

**Easy example:**
```sql
CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'shipped', 'cancelled')),
  total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'BDT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  shipped_on DATE
);
```

**Deep dive:**
- `REAL` / `DOUBLE PRECISION` cannot store `0.10` exactly. `0.1 + 0.2 = 0.30000000000000004` breaks totals. Use `NUMERIC` in the database and decimal libraries in code.
- Keep the currency code next to the amount. Adding BDT and USD numbers without conversion is a bug.
- `TIMESTAMPTZ` stores an instant in UTC and converts on display. `TIMESTAMP WITHOUT TIME ZONE` silently drops the offset; avoid it for events.
- Use `DATE` for birthdays and all-day events. A timestamp at midnight shifts to the previous or next day in another zone.
- `CHECK` constraints are fast and simple. A lookup table is better when values need labels, ordering, or admin editing.
- Add `UNIQUE` for natural keys such as `(tenant_id, email)` and a foreign key `ON DELETE RESTRICT` by default; use `CASCADE` only when child rows truly have no meaning without the parent.
- For soft delete, add `deleted_at TIMESTAMPTZ`; a partial unique index `WHERE deleted_at IS NULL` keeps active rows unique. Every query must filter `deleted_at IS NULL`.

**Senior point:** Data types are part of the API contract. Pick types that make invalid states hard to store, not just easy to write in code.

![Animated: Q24. How do you store money, dates, and enums safely in SQL?](images/anim-sec-15-26.svg)

---

## Quick revision: top 10 SQL questions

1. Logical query order
2. JOIN types and the LEFT JOIN + WHERE trap
3. WHERE vs HAVING; COUNT forms
4. EXISTS vs IN vs JOIN; NOT IN with NULL
5. Conditional aggregation
6. Window functions and latest row per group
7. CTEs and recursion
8. NULL handling and COALESCE/NULLIF
9. Keyset vs offset pagination
10. Upsert with unique constraints

![Animated: Quick revision: top 10 SQL questions](images/anim-sec-15-12.svg)
