# ১৫. SQL Query ও Join (সিনিয়র রোল)

![SQL join এক নজরে](../images/sql-joins.png)

## সহজ কথায়

- SQL নির্দিষ্ট ক্রমে চলে। আগে `FROM` আর `JOIN`, তারপর `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`, `LIMIT`।
- Join প্রতিটি মিলে যাওয়া জোড়ার জন্য একটি row বানায়। যেদিকে মিল নেই সেখানে `NULL`।
- `WHERE` row ছাঁটে। `HAVING` group ছাঁটে।
- `NULL` মানে "অজানা"। `= NULL` নয়, `IS NULL` দিয়ে তুলনা করুন।
- Window function row না মিলিয়ে row number বা running total-এর মতো সংখ্যা যোগ করে।
- গভীর page-এ বড় `OFFSET`-এর বদলে keyset pagination।

**ফ্রি ভিডিও দেখুন:**
- [SQL joins explained](https://www.youtube.com/results?search_query=sql+joins+explained)
- [SQL window functions tutorial](https://www.youtube.com/results?search_query=sql+window+functions+tutorial)
- [SQL query order of execution](https://www.youtube.com/results?search_query=sql+query+order+of+execution)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): join key দিয়ে row মেলায়। মিলে যাওয়া জোড়া result-এ যায়। মিল না থাকা row বাদ পড়ে।

![অ্যানিমেশন: INNER JOIN key দিয়ে row মেলায়](../images/anim-sql-join.svg)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-15-1.svg)

---

## সহজ উদাহরণ: SQL-এ top-3 রিপোর্ট

**ছোট উত্তর:** ডাটাবেস যেভাবে পড়ে সেই ক্রমে query লিখুন। আগে row ছাঁটুন, group করুন, group ছাঁটুন, তারপর select আর sort।

**ধাপে ধাপে:**
1. `FROM orders` table পড়ে।
2. `WHERE status = 'paid'` শুধু paid order রাখে।
3. `GROUP BY customer_id` প্রতি customer-এ একটি group বানায়।
4. `HAVING SUM(amount) > 100` ছোট group বাদ দেয়।
5. `SELECT` নাম আর total দেখায়।
6. `ORDER BY total DESC LIMIT 3` উপরের ৩টি রাখে।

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

![চলমান ফ্লো: SQL কীভাবে FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY চালায়](../images/anim-bn-15.svg)

**কী হচ্ছে:** `WHERE` group করার আগে row ছাঁটে। `HAVING` group করার পরে group ছাঁটে।

**কেন হচ্ছে:** `GROUP BY`-তে বেশিরভাগ ডাটাবেসে select করা প্রতিটি non-aggregated column লাগে। `ORDER BY` `SELECT`-এর পরে চলে, তাই alias `total` ব্যবহার করা যায়।

**ইন্টারভিউ টিপ:** বলুন, "আমি SELECT আগে লিখি, কিন্তু ডাটাবেস FROM আগে পড়ে।"

![অ্যানিমেশন: সহজ উদাহরণ: SQL-এ top-3 রিপোর্ট](../images/anim-bn-sec-15-2.svg)

---

## প্রশ্ন ১. SQL query-র logical ক্রম কী?

**ছোট উত্তর:** `FROM / JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `DISTINCT` → `ORDER BY` → `LIMIT / OFFSET`। আপনি `SELECT` আগে লেখেন, কিন্তু ডাটাবেস সেটি পরে হিসাব করে।

**বিস্তারিত:**
- তাই `SELECT` alias `WHERE`-এ ব্যবহার করা যায় না, কিন্তু `ORDER BY`-তে যায় (বেশিরভাগ ডাটাবেসে)।
- `WHERE` group করার আগে row বাদ দেয়; `HAVING` `GROUP BY`-র পরে group বাদ দেয়।
- `LIMIT` শেষে চলে, তাই unique tie-breaker ছাড়া `ORDER BY` অস্থির page দিতে পারে।
- Aggregate `WHERE`-এ আসতে পারে না (`COUNT(*) > 5` সেখানে অবৈধ)। `HAVING` বা subquery।
- Window function `WHERE`/`GROUP BY`-র পরে আর `ORDER BY`/`LIMIT`-এর আগে চলে। `WHERE`-এ window ফল filter করা যায় না; CTE/subquery-তে মুড়ুন।

![অ্যানিমেশন: প্রশ্ন ১. SQL query-র logical ক্রম কী?](../images/anim-bn-sec-15-3.svg)

---

## প্রশ্ন ২. JOIN type আর NULL ফাঁদ ব্যাখ্যা করুন।

**ছোট উত্তর:** `INNER JOIN` শুধু মিল রাখে। `LEFT JOIN` সব বাম row রাখে। `RIGHT JOIN` সব ডান row রাখে। `FULL OUTER JOIN` দুই দিকই রাখে। মিল না থাকা row-এ অনুপস্থিত দিকে `NULL`।

**বিস্তারিত:**
- `LEFT JOIN`-কে `WHERE`-এ filter করলে সেটি inner join হয়ে যায়:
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
- Non-unique key-তে `JOIN` row বাড়িয়ে দেয়। Distinct ID গুনে ধরুন।
- `CROSS JOIN` Cartesian product দেয়। Date series বানাতে কাজে লাগে; বড় table-এ বিপদ।
- `UNION` duplicate বাদ দেয় আর sort করে; `UNION ALL` সব রাখে আর দ্রুত। Duplicate অসম্ভব হলে `UNION ALL`।
- Self-join: employee থেকে manager, বা আগের row-এর সাথে তুলনা।
```sql
SELECT e.name, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id;
```

![অ্যানিমেশন: প্রশ্ন ২. JOIN type আর NULL ফাঁদ ব্যাখ্যা করুন।](../images/anim-bn-sec-15-4.svg)

---

## প্রশ্ন ৩. WHERE বনাম HAVING, আর COUNT(*) বনাম COUNT(column)?

**ছোট উত্তর:** `WHERE` group করার আগে row ছাঁটে। `HAVING` aggregation-এর পরে group ছাঁটে। `COUNT(*)` row গুনে; `COUNT(column)` যেখানে column NULL নয় সেই row গুনে; `COUNT(DISTINCT column)` অনন্য non-NULL মান গুনে।

**বিস্তারিত:**
```sql
SELECT user_id, COUNT(*) AS orders, SUM(total) AS spent
FROM orders
WHERE created_at >= '2026-01-01'      -- filters rows
GROUP BY user_id
HAVING SUM(total) > 100               -- filters groups
ORDER BY spent DESC
LIMIT 20;
```
- আধুনিক planner-এ `COUNT(1)` আর `COUNT(*)` একই।
- কোনো row না থাকলে `SUM` `NULL`, ০ নয়। `COALESCE(SUM(total), 0)` দিয়ে মুড়ুন।
- এক pass-এ conditional aggregation:
```sql
SELECT
  COUNT(*) FILTER (WHERE status = 'paid') AS paid,
  COUNT(*) FILTER (WHERE status = 'failed') AS failed
FROM orders;
-- Portable version: SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)
```
- `GROUP BY`-তে select করা প্রতিটি non-aggregated column লাগে, বা aggregate/min/max। Postgres error দেয়; MySQL `ONLY_FULL_GROUP_BY` বন্ধ থাকলে দিতে পারে, যা বাগ লুকায়।
- সম্ভব হলে group করার আগে filter করুন; কাজ কমে।

![অ্যানিমেশন: প্রশ্ন ৩. WHERE বনাম HAVING, আর COUNT(*) বনাম COUNT(column)?](../images/anim-bn-sec-15-5.svg)

---

## প্রশ্ন ৪. Subquery, JOIN, নাকি EXISTS: কোনটি বাছবেন?

**ছোট উত্তর:** দুই table-এর column দরকার হলে JOIN। "সম্পর্কিত row আছে কি না" আর anti-join-এ `EXISTS`। প্রতি row-এ একটি হিসাব করা মানে scalar subquery। বড় list বা NULL-সহ `IN` এড়ান।

**বিস্তারিত:**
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
- **`NOT IN` ফাঁদ:** subquery একটি NULL দিলে `NOT IN` কোনো row দেয় না। `NOT EXISTS` বা `NOT IN (... WHERE col IS NOT NULL)`।
- `IN (SELECT ...)` আর `EXISTS` প্রায়ই একই plan-এ optimize হয়। `EXPLAIN ANALYZE` দিয়ে নিশ্চিত করুন।
- Correlated subquery প্রতি outer row-এ একবার চলে। ছোট outer set আর indexed inner lookup-এ ঠিক, বড়তে খারাপ।
- `FROM`-এ subquery (derived table) join-এর আগে pre-aggregate করতে ভালো।
- একাধিক row ফেরত দেওয়া scalar subquery runtime-এ ব্যর্থ হয়। `LIMIT 1` বা join।

![অ্যানিমেশন: প্রশ্ন ৪. Subquery, JOIN, নাকি EXISTS: কোনটি বাছবেন?](../images/anim-bn-sec-15-6.svg)

---

## প্রশ্ন ৫. Window function ব্যাখ্যা করুন আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Window function সম্পর্কিত row-এর উপর মান হিসাব করে কিন্তু row মেলায় না। `OVER (PARTITION BY ... ORDER BY ...)` ব্যবহার করে। Row number, ranking, running total, আগের/পরের row-এর মানে।

**বিস্তারিত:**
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
- `ROW_NUMBER()` অনন্য। `RANK()` tie-এর পরে ফাঁক রাখে। `DENSE_RANK()` ফাঁক রাখে না।
- `PARTITION BY` window ভাগ করে; না দিলে পুরো result এক window।
- `FIRST_VALUE`, `LAG`, `LEAD`, `NTILE`, আর framed sum (`ROWS BETWEEN ...`) বেশিরভাগ দরকার মেটায়।
- Postgres-এ latest-row query-তে `DISTINCT ON (user_id)` আছে, যা ছোট আর সঠিক index-এ প্রায়ই দ্রুত।
- Window `WHERE`-এ filter করা যায় না। Subquery বা CTE।
- বড় ডাটায় sort এড়াতে partition আর order column-এ index দিন।

![অ্যানিমেশন: প্রশ্ন ৫. Window function ব্যাখ্যা করুন আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-15-7.svg)

---

## প্রশ্ন ৬. CTE কী, আর recursive CTE?

**ছোট উত্তর:** CTE (`WITH name AS (...)`) একটি subquery-কে নাম দেয়, যাতে query পড়া আর পুনর্ব্যবহার সহজ হয়। Recursive CTE tree বা graph-এর মতো hierarchy হাঁটে।

**বিস্তারিত:**
```sql
WITH recent AS (
  SELECT * FROM orders WHERE created_at > now() - interval '7 days'
)
SELECT user_id, COUNT(*) AS n
FROM recent
GROUP BY user_id;
```
- CTE মূলত পরিষ্কারের জন্য। Postgres 12+ inline করতে পারে; অনেকবার ব্যবহৃত হলে একবার evaluate করতে `MATERIALIZED`।
- Recursive CTE tree (category, org chart) হাঁটে:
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
- সবসময় stop condition বা depth limit দিন। ডাটায় cycle থাকলে অসীম লুপ।
- Dynamic SQL-এ ইউজার input থেকে table বা column নাম বানাবেন না। Parameter আর allowlist।

![অ্যানিমেশন: প্রশ্ন ৬. CTE কী, আর recursive CTE?](../images/anim-bn-sec-15-8.svg)

---

## প্রশ্ন ৭. NULL কীভাবে আচরণ করে, আর কোন function সাহায্য করে?

**ছোট উত্তর:** NULL মানে অজানা। NULL-এর সাথে যেকোনো তুলনা NULL দেয়, যা সত্য নয়। `IS NULL`, `COALESCE`, `NULLIF` ব্যবহার করুন, আর constraint-এ সতর্ক থাকুন।

**বিস্তারিত:**
```sql
SELECT * FROM users WHERE deleted_at IS NULL;

SELECT COALESCE(nickname, name, 'anon') AS shown_name FROM users;

-- Avoid division by zero
SELECT total / NULLIF(qty, 0) FROM stats;
```
- `NULL = NULL` অজানা, সত্য নয়। `NULL != NULL`-ও অজানা। `IS DISTINCT FROM` NULL-কে তুলনাযোগ্য মান ধরে (Postgres)।
- NULL-এর সাথে হিসাব NULL দেয়। Aggregate NULL বাদ দেয়, শুধু `COUNT(*)` ছাড়া।
- `ORDER BY col` Postgres-এ ডিফল্টে NULL শেষে রাখে (MySQL-এ শুরুতে)। দরকারে `NULLS LAST`।
- Unique index Postgres (ও MySQL)-এ একাধিক NULL নিতে দেয়। দরকারে `UNIQUE NULLS NOT DISTINCT` (Postgres 15+) বা partial index।
- Default সহ `NOT NULL` অ্যাপের ভরসার চেয়ে নিরাপদ। সহজ invariant-এ `CHECK` constraint।

![অ্যানিমেশন: প্রশ্ন ৭. NULL কীভাবে আচরণ করে, আর কোন function সাহায্য করে?](../images/anim-bn-sec-15-9.svg)

---

## প্রশ্ন ৮. সঠিকভাবে pagination কীভাবে করবেন?

**ছোট উত্তর:** `LIMIT`/`OFFSET` সহজ কিন্তু গভীর page-এ ধীর। Keyset pagination শেষ row-এর sort key দিয়ে পরের page খুঁজে, তাই যেকোনো গভীরতায় দ্রুত আর স্থির থাকে।

**বিস্তারিত:**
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
- Sort-এ সবসময় unique tie-breaker (`id`) দিন। না দিলে page-এর মধ্যে row আবার আসতে বা বাদ পড়তে পারে।
- ছোট count বা page number সহ admin table-এ offset ঠিক।
- Infinite scroll আর API-তে cursor/keyset। `next_cursor` (opaque base64) ফেরত দিন।
- বড় table-এ মোট page-এর `COUNT(*)` দামি। Cache করুন, approximate করুন, বা বাদ দিন।
- Keyset page N-এ লাফ দিতে পারে না। এটাই খরচ।

![অ্যানিমেশন: প্রশ্ন ৮. সঠিকভাবে pagination কীভাবে করবেন?](../images/anim-bn-sec-15-10.svg)

---

## প্রশ্ন ৯. নিরাপদে upsert আর duplicate ঠেকানো?

**ছোট উত্তর:** ডাটাবেসে unique constraint দিন, তারপর `INSERT ... ON CONFLICT` (Postgres/SQLite) বা `ON DUPLICATE KEY UPDATE` (MySQL)। Constraint ছাড়া অ্যাপ থেকে "select, তারপর insert" করবেন না।

**বিস্তারিত:**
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
- আসল নিশ্চয়তা unique constraint। দুটি request একসাথে `SELECT` পাস করতে পারে; DB তখনো duplicate আটকায়।
- `ON CONFLICT DO NOTHING` row থাকলে কোনো row দেয় না। ID দরকার হলে পরে `SELECT`।
- Soft delete-এর জন্য unique partial index:
```sql
CREATE UNIQUE INDEX users_email_active
ON users (email) WHERE deleted_at IS NULL;
```
- External call-এ idempotency: unique index সহ `idempotency_key` table; retry-তে সেভ করা ফল ফেরত।
- Bulk load-এ `INSERT ... VALUES (...), (...), ...` বা `COPY`।

![অ্যানিমেশন: প্রশ্ন ৯. নিরাপদে upsert আর duplicate ঠেকানো?](../images/anim-bn-sec-15-11.svg)

---

## প্রশ্ন ১০. Scenario: duplicate row খুঁজুন, বা প্রতি ইউজারের latest row। Query কীভাবে লিখবেন আর যাচাই করবেন?

**উত্তরের গঠন:**
1. সংজ্ঞা স্পষ্ট করুন: duplicate মানে কী (একই email? একই user + দিন?)।
2. Duplicate:
```sql
SELECT email, COUNT(*) AS n, MIN(id) AS keep_id
FROM users
GROUP BY email
HAVING COUNT(*) > 1
ORDER BY n DESC;
```
3. সমাধান: বাড়তি মুছুন বা merge করুন, তারপর unique constraint দিন। আগে কপিতে টেস্ট করুন।
4. প্রতি ইউজারের latest row: `ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) = 1`, বা Postgres-এ `DISTINCT ON (user_id) ... ORDER BY user_id, created_at DESC, id DESC`।
5. `EXPLAIN ANALYZE` দিয়ে performance দেখুন। `(user_id, created_at DESC, id DESC)` বা group column-এ index দিন।
6. Edge case টেস্ট করুন: timestamp-এ tie, NULL, soft-deleted row, কোনো row নেই এমন ইউজার।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: duplicate row খুঁজুন, বা প্রতি ইউজারের latest row। Query কী](../images/anim-bn-sec-15-12.svg)

---

## প্রশ্ন ১১. JSON column আর hierarchical ডাটা কীভাবে query করবেন?

**ছোট উত্তর:** Postgres-এ `jsonb` আর operator (`->>`, `@>`, `?`), containment আর key lookup-এ GIN index। Tree-তে recursive CTE, `UNION ALL`, depth limit আর cycle guard।

**বিস্তারিত:**
- `jsonb` binary রাখে আর index সমর্থন করে। `json` কাঁচা টেক্সট রাখে; কম ব্যবহার করুন।
- সাধারণ path-এ expression index (`(data->>'status')`) বা containment query-তে GIN।
- গরম relational field শুধু JSON-এ রাখবেন না; constraint আর index সহ column join আর validate করা সহজ।
- Recursive CTE: anchor row (`WHERE parent_id IS NULL`), তারপর child-কে parent-এ join। Cycle থামাতে path array রাখুন।
- অবিশ্বস্ত ডাটায় depth limit বা statement timeout দিন।
- ঘন ঘন tree read-এ materialized path বা closure table ভালো।
- `EXPLAIN ANALYZE` দেখুন; JSON query full table scan লুকাতে পারে।

![অ্যানিমেশন: প্রশ্ন ১১. JSON column আর hierarchical ডাটা কীভাবে query করবেন?](../images/anim-bn-sec-15-13.svg)

---

## প্রশ্ন ১২. DELETE, TRUNCATE আর DROP-এর পার্থক্য?

**ছোট উত্তর:** `DELETE` নির্বাচিত row মুছে আর transaction-এর ভেতরে rollback হয়। `TRUNCATE` পুরো table দ্রুত খালি করে আর storage ছাড়ে; সাধারণত rollback হয় না। `DROP` table-ই (গঠনসহ) মুছে দেয়।

**উদাহরণ:**
```sql
DELETE FROM orders WHERE created_at < '2025-01-01';
TRUNCATE TABLE staging_orders;
DROP TABLE old_orders;
```

**বিস্তারিত:**
- `DELETE` `WHERE` সমর্থন করে আর row trigger চালায়। `TRUNCATE` সাধারণত row trigger চালায় না।
- `TRUNCATE`-এ বেশি privilege লাগে। `CASCADE` না দিলে foreign key আটকাতে পারে।
- `DROP` ডাটা, index আর permission মুছে দেয়। View আর sequence table-এর উপর নির্ভর করতে পারে।
- অনেক row মুছতে ছোট transaction-এ batch করে মুছুন। লম্বা lock আর বিশাল WAL এড়ায়।
- আগে একই `WHERE` দিয়ে `SELECT` চালান। Production-এ `DROP`-এর আগে backup।
- DDL-এর transaction আচরণ ডাটাবেসে আলাদা। নিজেরটা দেখুন।

![অ্যানিমেশন: প্রশ্ন ১২. DELETE, TRUNCATE আর DROP-এর পার্থক্য?](../images/anim-bn-sec-15-14.svg)

---

## প্রশ্ন ১৩. রিপোর্ট আর conditional sum-এ CASE WHEN কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** `CASE WHEN` শর্ত অনুযায়ী মান দেয়, ঐচ্ছিক `ELSE` সহ। `SUM` বা `COUNT`-এর সাথে মেলালে শর্ত পূরণ করা row গোনা যায়। এভাবেই সাধারণ SQL-এ data pivot হয়।

**উদাহরণ:**
```sql
SELECT
  COUNT(*) AS total,
  SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid,
  SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending
FROM orders
WHERE created_at >= '2026-01-01';
```

**বিস্তারিত:**
- `ELSE` না দিলে না মেলা row `NULL` দেয়। `SUM` NULL বাদ দেয়, তবে `COALESCE` পরিষ্কার করে।
- প্রতি category-তে একটি `SUM(CASE ...)` দিয়ে pivot।
- `CASE` উপর থেকে নিচে দেখা হয়। প্রথম সত্য শর্ত জেতে।
- PostgreSQL-এ conditional count-এ `FILTER (WHERE status = 'paid')` পরিষ্কার বিকল্প।
- `WHERE`-এ indexed column-কে `CASE`-এ মুড়বেন না। আগে সরল শর্ত দিন।

![অ্যানিমেশন: প্রশ্ন ১৩. রিপোর্ট আর conditional sum-এ CASE WHEN কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-15-15.svg)

---

## প্রশ্ন ১৪. UNION আর UNION ALL-এর পার্থক্য?

**ছোট উত্তর:** দুটোই একই column সংখ্যা আর সামঞ্জস্যপূর্ণ type-এর দুটি query-র row একসাথে করে। `UNION` duplicate বাদ দেয় আর ধীর। `UNION ALL` সব রাখে আর দ্রুত। Duplicate বাদ দিতে না চাইলে `UNION ALL`।

**উদাহরণ:**
```sql
SELECT email FROM customers
UNION ALL
SELECT email FROM leads;
```

**বিস্তারিত:**
- Column নাম প্রথম `SELECT` থেকে আসে।
- শেষের `ORDER BY` আর `LIMIT` পুরো result-এ চলে।
- `UNION` সব select করা column তুলনা করে duplicate খুঁজে। এই তুলনায় `NULL` সমান ধরা হয়।
- শুধু কিছু row-তে dedupe দরকার হলে union-এর আগে filter করুন।
- Plan দেখুন। `UNION` প্রায়ই sort বা hash ধাপ যোগ করে।
- Branch আগেই আলাদা হলে (যেমন আলাদা date range) `UNION ALL`।

![অ্যানিমেশন: প্রশ্ন ১৪. UNION আর UNION ALL-এর পার্থক্য?](../images/anim-bn-sec-15-16.svg)

---

## প্রশ্ন ১৫. Self join কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Self join একটি table-কে দুই alias দিয়ে নিজের সাথে জোড়ে। একই table-এর row তুলনা করতে, যেমন employee থেকে manager বা parent থেকে child।

**উদাহরণ:**
```sql
SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id;
```

**বিস্তারিত:**
- Alias বাধ্যতামূলক। না দিলে ডাটাবেস দুই দিক আলাদা করতে পারে না।
- `LEFT JOIN` manager নেই এমন employee রাখে। তাদের manager নাম `NULL`।
- দ্রুত lookup-এ join column (`manager_id`)-এ index দিন।
- Hierarchy-তে অনেক level হলে অনেক join নয়, recursive CTE।
- জোড়ায় `a.id < b.id` দিন, যাতে প্রতিটি জোড়া একবার আসে।
- বড় table-এ self join দামি হতে পারে। Plan দেখুন আর আগে filter করুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Self join কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-15-17.svg)

---

## প্রশ্ন ১৬. DISTINCT আর GROUP BY-এর পার্থক্য?

**ছোট উত্তর:** `DISTINCT` output থেকে duplicate row বাদ দেয়। `GROUP BY` row দল করে, যাতে `COUNT` বা `SUM`-এর মতো aggregate চলে। শুধু dedupe-এ ফল প্রায়ই একই আর plan কাছাকাছি।

**উদাহরণ:**
```sql
SELECT DISTINCT customer_id FROM orders;

SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id;
```

**বিস্তারিত:**
- `GROUP BY` প্রতি group-এ একটি row দেয়। Group ছাঁটতে `HAVING`।
- `DISTINCT` ঠিক select করা column-এর তালিকায় চলে। একটি column যোগ করলে duplicate ফিরতে পারে।
- `DISTINCT` window function-এর পরে চলে। এটা অবাক করতে পারে; আগে row filter করুন।
- PostgreSQL-এ প্রতি group-এর প্রথম row-তে `DISTINCT ON` আছে। Latest-row query-র মতো।
- `COUNT(DISTINCT column)` অনন্য non-NULL মান গুনে।
- দুটোতেই sort বা hash লাগতে পারে। বড় table-এ plan দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৬. DISTINCT আর GROUP BY-এর পার্থক্য?](../images/anim-bn-sec-15-18.svg)

---

## অতিরিক্ত প্রশ্ন ১: Index থাকলেও query index ব্যবহার না করলে কী করবেন?

**ছোট উত্তর:** Column-এ function বা cast, implicit type mismatch, `LIKE '%x'` (leading wildcard), কম selectivity, বা statistics পুরোনো — এসব কারণে planner index এড়ায়। `EXPLAIN ANALYZE` দেখে কারণ ঠিক করুন।

**বিস্তারিত:**
- `WHERE LOWER(email) = 'a@b.com'` → `LOWER(email)`-এ expression index দিন।
- `WHERE user_id = '42'` (string বনাম int) → সঠিক type দিন।
- `WHERE name LIKE '%ana%'` index ব্যবহার করে না; prefix `LIKE 'ana%'` বা full-text search।
- `OR` বা `!=` প্রায়ই scan করে; UNION বা সীমিত শর্তে ভাগ করুন।
- `ANALYZE` চালিয়ে statistics আপডেট করুন।
- খুব ছোট table-এ planner seq scan বেছে নিতে পারে — এটা ঠিক।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Index থাকলেও query index ব্যবহার না করলে কী করবেন?](../images/anim-bn-sec-15-19.svg)

---

## অতিরিক্ত প্রশ্ন ২: `EXISTS` আর `IN`-এর পারফরম্যান্স?

**ছোট উত্তর:** আধুনিক planner দুটোকেই semi-join-এ বদলাতে পারে, তাই plan দেখুন। তবে `NOT IN` NULL-এ ফাঁদ, তাই anti-join-এ `NOT EXISTS` নিরাপদ।

**বিস্তারিত:**
- বড় subquery-তে `IN` memory-তে hash বানাতে পারে; `EXISTS` indexed lookup করে।
- Correlated `EXISTS` ছোট outer set-এ দ্রুত।
- `NOT IN` subquery-তে NULL থাকলে সব row বাদ পড়ে।
- `EXPLAIN ANALYZE` দিয়ে আসল খরচ মেলান।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: EXISTS আর IN-এর পারফরম্যান্স?](../images/anim-bn-sec-15-20.svg)

---

## অতিরিক্ত প্রশ্ন ৩: GROUP BY-তে alias ব্যবহার করা যায় না কেন?

**ছোট উত্তর:** Logical execution order-এ `GROUP BY` `SELECT`-এর আগে চলে, তাই SELECT alias তখনো তৈরি হয়নি। `ORDER BY` `SELECT`-এর পরে চলে, তাই সেখানে alias চলে।

**বিস্তারিত:**
- `SELECT user_id AS uid ... GROUP BY uid` বেশিরভাগ DB-তে error (MySQL কিছু ক্ষেত্রে ছাড়ে)।
- সমাধান: `GROUP BY user_id`, বা subquery/CTE-তে alias বানিয়ে বাইরে group করুন।
- একই কারণে `WHERE`-এ SELECT alias চলে না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: GROUP BY-তে alias ব্যবহার করা যায় না কেন?](../images/anim-bn-sec-15-21.svg)

---

## প্রশ্ন ১৭. INNER, LEFT, RIGHT, FULL আর CROSS JOIN কী ফেরত দেয়?

**ছোট উত্তর:** `INNER JOIN` শুধু মেলা row-এর জোড়া দেয়। `LEFT JOIN` বাঁ টেবিলের সব row রাখে আর মিল না থাকলে ডান দিকের কলামে `NULL` ভরে। `RIGHT JOIN` LEFT-এর উল্টো। `FULL OUTER JOIN` দুই দিকেরই অমিল row রাখে। `CROSS JOIN` প্রতিটি জোড়া দেয় (Cartesian product)।

**উদাহরণ:**
```sql
-- সব user, order থাকলে সেটিসহ (order না থাকা user NULL পায়)
SELECT u.id, u.email, o.id AS order_id, o.total
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
ORDER BY u.id;

-- order না থাকা user খুঁজুন (LEFT JOIN দিয়ে anti-join)
SELECT u.id, u.email
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.id IS NULL;

-- ক্যালেন্ডার বা ম্যাট্রিক্সের জন্য ছোট টেবিলের cross join
SELECT d.day, s.store_id
FROM days d CROSS JOIN stores s;
```

**বিস্তারিত:**
- যে টেবিল রাখতে চান তার filter `WHERE`-এ, আর ঐচ্ছিক টেবিলের filter `ON`-এ দিন। LEFT JOIN-এর পর `WHERE o.status = 'paid'` দিলে সেটি INNER JOIN হয়ে যায় আর order না থাকা user বাদ পড়ে।
- ডান টেবিলের শর্ত `ON`-এ থাকলে অমিল বাঁ row বেঁচে থাকে: `LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid'`।
- `RIGHT JOIN` কম ব্যবহৃত; পড়ার সুবিধার্থে বেশিরভাগ team টেবিল বদলে LEFT JOIN লেখে।
- দুটি বড় টেবিলে CROSS JOIN বিপজ্জনক। সবসময় filter দিন বা শুধু ছোট সেটে ব্যবহার করুন।
- Indexed key-তে join করুন। Computed কলাম বা type mismatch (text বনাম int)-এ join index ব্যবহার আটকাতে পারে।
- Many-to-many টেবিল join করলে row বাড়ে। দুবার গণনা এড়াতে `COUNT(DISTINCT ...)` বা আগে subquery-তে aggregate করুন।

**সিনিয়র উত্তর:** যে টেবিলের row রাখতেই হবে সেখান থেকে শুরু করুন, তারপর join-এর দিক বাছুন। বেশিরভাগ join বাগ ভুল দিক বা ভুল clause-এ filter থেকে আসে।

![অ্যানিমেশন: প্রশ্ন ১৭. INNER, LEFT, RIGHT, FULL আর CROSS JOIN কী ফেরত দেয়?](../images/anim-bn-sec-15-31.svg)

---

## প্রশ্ন ১৮. অন্য টেবিলে নেই এমন row কীভাবে খুঁজবেন?

**ছোট উত্তর:** Anti-join ব্যবহার করুন: correlated subquery-সহ `NOT EXISTS`, বা `LEFT JOIN ... WHERE right.id IS NULL`। Subquery কলামে `NULL` থাকতে পারলে `NOT IN` এড়ান, কারণ `NULL` পুরো শর্তকে unknown করে দেয় আর কোনো row ফেরত আসে না।

**উদাহরণ:**
```sql
-- paid order না থাকা user - NOT EXISTS সবচেয়ে নিরাপদ
SELECT u.id, u.email
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM orders o
  WHERE o.user_id = u.id AND o.status = 'paid'
);

-- LEFT JOIN দিয়ে একই যুক্তি
SELECT u.id, u.email
FROM users u
LEFT JOIN orders o ON o.user_id = u.id AND o.status = 'paid'
WHERE o.id IS NULL;

-- অনাথ row: যে order এমন user-কে দেখায় যা নেই
SELECT o.id
FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.id = o.user_id);
```

**বিস্তারিত:**
- `NOT IN (SELECT user_id FROM orders)`-এ কোনো `user_id` `NULL` হলে শূন্য row আসে। `NOT EXISTS` ব্যবহার করুন বা `WHERE user_id IS NOT NULL` দিন।
- `NOT EXISTS` `NULL` ঠিক সামলায় আর সাধারণত প্রথম মিলেই থামে, তাই join কলামে index থাকলে দ্রুত হতে পারে।
- অনাথ চেকে foreign key constraint নতুন অনাথ আটকায়, কিন্তু পুরোনো ডাটায় থাকতে পারে। Constraint যোগ করার আগে চেক চালান।
- অনেক কলামের set difference দরকার হলে `EXCEPT` দিয়ে দুই দিক তুলনা করুন: `SELECT id FROM a EXCEPT SELECT id FROM b`।
- Production-এ আগে row সংখ্যা দেখুন আর `LIMIT 10` নমুনা দেখুন।
- ডান টেবিলে একাধিক মিল থাকলে `LEFT JOIN` বাঁ row ডুপ্লিকেট করতে পারে। `NOT EXISTS` এই সমস্যা এড়ায়।

**সিনিয়র উত্তর:** Anti-join-এ ডিফল্টভাবে `NOT EXISTS` নিন। এটি পরিষ্কার, `NULL` সামলায়, আর row বাড়ায় না।

![অ্যানিমেশন: প্রশ্ন ১৮. অন্য টেবিলে নেই এমন row কীভাবে খুঁজবেন?](../images/anim-bn-sec-15-30.svg)

---

## প্রশ্ন ১৯. রিপোর্টে window frame আর LAG/LEAD কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** `LAG` আগের row আর `LEAD` পরের row পড়ে একই result window-এ। `OVER`-এর ভেতরে `ORDER BY` দিন। `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`-এর মতো frame clause running total হিসাব করে। ফল স্থির রাখতে `ORDER BY`-তে tie-breaker দিন।

**উদাহরণ:**
```sql
-- দৈনিক আয়, running total, আর আগের দিন থেকে পরিবর্তন
SELECT day,
       revenue,
       SUM(revenue) OVER (ORDER BY day) AS running_total,
       revenue - LAG(revenue) OVER (ORDER BY day) AS change_from_prev_day
FROM daily_sales
ORDER BY day;

-- ৭ দিনের moving average (আজ আর আগের ৬ দিন)
SELECT day,
       AVG(revenue) OVER (
         ORDER BY day
         ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
       ) AS avg_7d
FROM daily_sales;

-- tie-breaker-সহ প্রতি user-এর সর্বশেষ order
SELECT *
FROM (
  SELECT o.*,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn
  FROM orders o
) t
WHERE rn = 1;
```

**বিস্তারিত:**
- `PARTITION BY` প্রতি group-এ window আবার শুরু করে। `ORDER BY` window-এর ভেতরে row-এর ক্রম ঠিক করে।
- `ORDER BY`-সহ aggregate window-এর ডিফল্ট frame `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`। Tie একসাথে ধরা হতে পারে; `ROWS` ভৌত row গণনা করে।
- `LAG(col, 1, 0)` আগের row না থাকলে `0` দেয়। ডিফল্ট `NULL`।
- `ROW_NUMBER` সবসময় unique নম্বর দেয়। `RANK` tie-র পরে ফাঁক রাখে, `DENSE_RANK` রাখে না।
- Window function `WHERE` আর `GROUP BY`-এর পরে চলে। `WHERE`-এ window ফল filter করা যায় না; CTE বা subquery দিয়ে বাইরে filter করুন।
- বড় টেবিলে সম্ভব হলে window-এর আগে date range দিয়ে filter করুন।

**সিনিয়র উত্তর:** রিপোর্ট পুনরুৎপাদনযোগ্য হতে হবে। Query-তে date grain, time zone, আর tie-breaker ঠিক করুন, আর মাসের সীমা ও বিক্রি না থাকা দিন টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৯. রিপোর্টে window frame আর LAG/LEAD কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-15-24.svg)

---

## প্রশ্ন ২০. Transaction আর isolation level কী, আর কোন anomaly আটকায়?

**ছোট উত্তর:** Transaction `BEGIN`, `COMMIT`, `ROLLBACK` দিয়ে statement-গুলোকে এক all-or-nothing এককে বাঁধে। Isolation level ঠিক করে commit-এর আগে অন্য transaction কী দেখতে পারে। `READ COMMITTED` সাধারণ ডিফল্ট আর dirty read আটকায়। `REPEATABLE READ` non-repeatable read আটকায়। `SERIALIZABLE` phantom আটকায় আর transaction-গুলোকে একের পর এক চলার মতো আচরণ করায়।

**উদাহরণ:**
```sql
BEGIN;

UPDATE accounts
SET balance = balance - 100
WHERE id = 1 AND balance >= 100;
-- এগোনোর আগে ঠিক ১টি row updated হয়েছে দেখুন

UPDATE accounts
SET balance = balance + 100
WHERE id = 2;

INSERT INTO transfers (from_id, to_id, amount)
VALUES (1, 2, 100);

COMMIT;
-- যেকোনো error-এ: ROLLBACK;
```

**বিস্তারিত:**
- Dirty read: অন্য transaction-এর uncommitted ডাটা দেখা। `READ COMMITTED` আটকায়।
- Non-repeatable read: একই row দুবার পড়লে আলাদা মান পাওয়া। `REPEATABLE READ` (PostgreSQL-এ snapshot isolation) আটকায়।
- Phantom read: অন্য transaction insert করার পর একই range query নতুন row পাওয়া। `SERIALIZABLE` বা range locking আটকায়।
- Lost update: দুটি transaction একই মান পড়ে overwrite করা। `SELECT ... FOR UPDATE`, atomic update (`balance = balance - 100`), বা version কলাম দিয়ে ঠিক করুন।
- `SERIALIZABLE`-এ serialization failure হলে transaction retry করতে প্রস্তুত থাকুন। Transaction ছোট রাখুন আর ভেতরে external service ডাকবেন না।
- Lock timeout আর statement timeout দিন, যাতে আটকে থাকা transaction অন্যদের চিরকাল ব্লক না করে।

**সিনিয়র উত্তর:** কাজের জন্য যতটা কম isolation সঠিক ততটাই নিন। তারপর গুরুত্বপূর্ণ নিয়ম constraint আর atomic update দিয়ে রক্ষা করুন, শুধু application চেকে নয়।

![অ্যানিমেশন: প্রশ্ন ২০. Transaction আর isolation level কী, আর কোন anomaly আটকায়?](../images/anim-bn-sec-15-25.svg)

---

## প্রশ্ন ২১. ধীর SQL query ধাপে ধাপে কীভাবে অপটিমাইজ করবেন?

**ছোট উত্তর:** `EXPLAIN ANALYZE` দিয়ে ধীর query পুনরুৎপাদন করুন, বড় টেবিলে sequential scan, ভুল row estimate, অনেক row-এ nested loop, আর disk-এ spill হওয়া sort খুঁজুন। কারণ ঠিক করুন: index যোগ বা ঠিক করা, predicate sargable করা, `SELECT *` বাদ দেওয়া, query আবার লেখা, বা statistics আপডেট করা।

**উদাহরণ:**
```sql
-- ১. আসল plan আর সময় মাপুন (PostgreSQL)
EXPLAIN (ANALYZE, BUFFERS)
SELECT o.id, o.total
FROM orders o
WHERE o.user_id = 42
  AND o.created_at >= '2026-12-01'
ORDER BY o.created_at DESC
LIMIT 20;

-- ২. Filter আর order-এর সাথে মেলে এমন index দিন
CREATE INDEX CONCURRENTLY idx_orders_user_created
  ON orders (user_id, created_at DESC);

-- ৩. পুরোনো plan-এর সাথে তুলনা করুন আর buffers / filter-এ বাদ পড়া row দেখুন
```

**বিস্তারিত:**
- Sargable মানে index কলাম function-এ মুড়ানো নেই: `WHERE created_at >= '2026-12-01'` index ব্যবহার করতে পারে; `WHERE DATE(created_at) = '2026-12-01'` সাধারণত পারে না।
- শুরুতে wildcard `LIKE '%foo'` সাধারণ B-tree index ব্যবহার করতে পারে না। এর জন্য full-text বা trigram index।
- `EXPLAIN ANALYZE`-এ estimated row বনাম actual row দেখুন। বড় পার্থক্য মানে পুরোনো statistics বা খারাপ correlation; `ANALYZE` চালান।
- `SELECT *` বাড়তি কলাম পড়ে ও পাঠায়, যা index-only scan আটকাতে পারে আর নেটওয়ার্ক নষ্ট করে।
- গভীর page-এ `OFFSET` ধীর। Keyset pagination ব্যবহার করুন (`WHERE id < :last_id ORDER BY id DESC LIMIT 20`)।
- আলাদা কলামে `OR` প্রায়ই index ব্যবহার আটকায়; দরকারে `UNION ALL` বা composite index।
- Join-এ join key-এর type মেলে আর index আছে দেখুন।
- সবচেয়ে বেশি মোট সময় নেওয়া query খুঁজতে `pg_stat_statements` বা `pg_stat_activity`।

**সিনিয়র উত্তর:** অনুমান করবেন না। প্রতিটি পরিবর্তনের আগে-পরে plan মাপুন, production-আকারের ডাটায় টেস্ট করুন, আর নতুন index পড়ার সুবিধার চেয়ে লেখা বেশি ধীর করছে কি না দেখুন।

![অ্যানিমেশন: প্রশ্ন ২১. ধীর SQL query ধাপে ধাপে কীভাবে অপটিমাইজ করবেন?](../images/anim-bn-sec-15-26.svg)

---

## প্রশ্ন ২২. লেখা ধীর না করে ভালো index কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** `WHERE`, `JOIN`, `ORDER BY`, আর `GROUP BY`-তে ব্যবহৃত কলামে index দিন। Composite index-এ equality কলাম আগে আর range/sort কলাম শেষে রাখুন। Unique index ব্যবসায়িক নিয়ম মানায়। Partial index সাধারণ subset ঢাকে। প্রতিটি index লেখার খরচ বাড়ায়, তাই অব্যবহৃত index সরান।

**উদাহরণ:**
```sql
-- Query: WHERE tenant_id = ? AND status = ? ORDER BY created_at DESC
CREATE INDEX idx_orders_tenant_status_created
  ON orders (tenant_id, status, created_at DESC);

-- Unique constraint: user টেবিলে প্রতি ইমেইলে একটি active সারি
CREATE UNIQUE INDEX idx_users_email_lower
  ON users (lower(email));

-- শুধু hot subset-এর partial index
CREATE INDEX idx_orders_pending
  ON orders (created_at)
  WHERE status = 'pending';

-- অব্যবহৃত index খুঁজুন (PostgreSQL)
SELECT relname, indexrelname, idx_scan
FROM pg_stat_user_indexes
ORDER BY idx_scan ASC;
```

**বিস্তারিত:**
- Composite কলামের ক্রম গুরুত্বপূর্ণ: `(tenant_id, status, created_at)` `tenant_id = ?`, `tenant_id = ? AND status = ?`, আর পূর্ণ filter-এ কাজ করে। শুধু `(created_at)` index tenant query-তে কাজ করে না।
- Covering index-এ বাড়তি কলাম থাকে (PostgreSQL `INCLUDE`), যাতে শুধু index থেকেই query-র উত্তর মেলে।
- B-tree equality, range, আর sorting-এ ভালো। JSONB-তে GIN, text search-এ GIN/GiST, geo-তে GiST।
- Index `INSERT`, `UPDATE`, `DELETE` ধীর করে। লেখা-বহুল টেবিলে শুধু দরকারি index রাখুন।
- B-tree-তে `NULL` indexed হয়। `IS NULL` index ব্যবহার করতে পারে।
- বড় production টেবিলে `CREATE INDEX CONCURRENTLY` দিয়ে index বানান, যাতে দীর্ঘ write lock না হয়।

**সিনিয়র উত্তর:** প্রতিটি index হলো এমন এক query যা দ্রুত রাখার প্রতিশ্রুতি। Release-এর পর index ব্যবহার দেখুন, আর কখনো scan না হওয়া index সরান।

![অ্যানিমেশন: প্রশ্ন ২২. লেখা ধীর না করে ভালো index কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-15-27.svg)

---

## প্রশ্ন ২৩. LIKE, trigram, বা full-text search দিয়ে text কীভাবে খুঁজব?

**ছোট উত্তর:** `LIKE 'abc%'` prefix match-এ B-tree index ব্যবহার করতে পারে। শুরুতে wildcard `LIKE '%abc%'` পুরো টেবিল scan করে; এর বদলে trigram (`pg_trgm`) GIN index বা full-text search (`tsvector`) ব্যবহার করুন। Full-text search শব্দ, stemming, ranking, আর ভাষা সামলায়; `ILIKE` সাধারণ case-insensitive মিল সামলায়।

**উদাহরণ:**
```sql
-- Prefix search (index-friendly)
SELECT id, name FROM products WHERE name LIKE 'phone%';

-- Case-insensitive contains (ছোট টেবিল, বা বড় টেবিলে trigram index)
SELECT id, name FROM products WHERE name ILIKE '%wireless%';
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_products_name_trgm ON products USING gin (name gin_trgm_ops);

-- Ranking-সহ full-text search
SELECT id, title,
       ts_rank(to_tsvector('english', title || ' ' || body), plainto_tsquery('english', 'postgres index')) AS rank
FROM articles
WHERE to_tsvector('english', title || ' ' || body) @@ plainto_tsquery('english', 'postgres index')
ORDER BY rank DESC
LIMIT 20;
```

**বিস্তারিত:**
- User input-এর `%`, `_`, আর `\` LIKE pattern বানানোর আগে escape করুন, বা `ESCAPE` ব্যবহার করুন। User input কখনো SQL string concatenation-এ বসাবেন না।
- PostgreSQL-এ `LIKE` case-sensitive; `ILIKE` বা মিলে যাওয়া expression index-সহ `lower(col) LIKE lower(?)`।
- Trigram index `ILIKE '%text%'` আর fuzzy similarity (`%` operator, `similarity()`) সাহায্য করে, শুধু prefix নয়।
- Full-text search প্রতি ভাষার dictionary ব্যবহার করে। সঠিক language config নিন (stemmer না দরকার হলে `simple`)।
- Generated `tsvector` কলাম আর GIN index দিন, যাতে প্রতি query-তে `to_tsvector` হিসাব না হয়।
- বড় স্কেলে typo tolerance আর relevance দরকার হলে আলাদা search engine ভাবুন, কিন্তু database-ই সত্যের উৎস রাখুন।

**সিনিয়র উত্তর:** Text-এর ভেতর খোঁজা একটি product feature, দ্রুত `LIKE` নয়। ডাটার আকার আর user-এর আসল query দেখে prefix, trigram, বা full-text বাছুন।

![অ্যানিমেশন: প্রশ্ন ২৩. LIKE, trigram, বা full-text search দিয়ে text কীভাবে খুঁজব?](../images/anim-bn-sec-15-28.svg)

---

## প্রশ্ন ২৪. SQL-এ টাকা, তারিখ, আর enum নিরাপদে কীভাবে রাখবেন?

**ছোট উত্তর:** টাকা fixed-point `NUMERIC(12,2)` (বা integer cent)-এ রাখুন, কখনো binary floating point-এ নয়। Timestamp `TIMESTAMPTZ`-এ UTC-তে আর তারিখ `DATE`-এ রাখুন। Enum-এর জন্য মুক্ত টেক্সট নয়, `CHECK` constraint বা lookup টেবিল দিন। ব্যবসায়িক নিয়মে দরকার হলে `NOT NULL` আর foreign key দিন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `REAL` / `DOUBLE PRECISION` `0.10` সঠিকভাবে রাখতে পারে না। `0.1 + 0.2 = 0.30000000000000004` মোট ভাঙে। Database-এ `NUMERIC`, কোডে decimal library।
- টাকার পাশে currency code রাখুন। রূপান্তর ছাড়া BDT আর USD যোগ করা বাগ।
- `TIMESTAMPTZ` UTC-তে instant রাখে আর দেখানোর সময় বদলায়। `TIMESTAMP WITHOUT TIME ZONE` চুপচাপ offset মুছে দেয়; event-এ এড়ান।
- জন্মদিন আর all-day event-এ `DATE`। মাঝরাতের timestamp অন্য zone-এ আগের বা পরের দিনে সরে যায়।
- `CHECK` constraint দ্রুত আর সহজ। মানে label, ক্রম, বা admin এডিট দরকার হলে lookup টেবিল ভালো।
- `(tenant_id, email)`-এর মতো natural key-তে `UNIQUE` দিন আর ডিফল্টে foreign key `ON DELETE RESTRICT`; `CASCADE` শুধু তখনই যখন parent ছাড়া child row-এর মানে নেই।
- Soft delete-এ `deleted_at TIMESTAMPTZ` দিন; partial unique index `WHERE deleted_at IS NULL` active row unique রাখে। প্রতিটি query-তে `deleted_at IS NULL` filter করুন।

**সিনিয়র উত্তর:** Data type API contract-এর অংশ। এমন type নিন যা ভুল অবস্থা জমা করা কঠিন করে, শুধু কোডে লেখা সহজ নয়।

![অ্যানিমেশন: প্রশ্ন ২৪. SQL-এ টাকা, তারিখ, আর enum নিরাপদে কীভাবে রাখবেন?](../images/anim-bn-sec-15-29.svg)

---

## Scenario প্রশ্ন

**"LEFT JOIN করেও user কমে গেল।"**
- `WHERE`-এ ডান দিকের column-এ শর্ত দিলে inner join হয়ে যায়।
- শর্ত `ON`-এ নিন, বা `IS NULL` দিয়ে anti-join করুন।

**"Page 2-এ কিছু row আবার আসে, কিছু বাদ পড়ে।"**
- Sort-এ unique tie-breaker নেই।
- `ORDER BY created_at DESC, id DESC` দিন।
- গভীর page-এ keyset pagination নিন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-15-22.svg)

---

## দ্রুত রিভিশন: SQL-এর সেরা ১০ প্রশ্ন

1. Logical query order
2. JOIN type আর LEFT JOIN + WHERE ফাঁদ
3. WHERE বনাম HAVING; COUNT রূপ
4. EXISTS বনাম IN বনাম JOIN; NULL-সহ NOT IN
5. Conditional aggregation
6. Window function আর প্রতি group-এর latest row
7. CTE আর recursion
8. NULL handling আর COALESCE/NULLIF
9. Keyset বনাম offset pagination
10. Unique constraint দিয়ে upsert

![অ্যানিমেশন: দ্রুত রিভিশন: SQL-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-15-23.svg)
