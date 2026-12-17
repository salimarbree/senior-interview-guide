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
