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
