# 19. MongoDB and NoSQL Databases for Senior Roles

![SQL vs document database data model](images/nosql-mongodb.png)

**Animation** (it loops by itself): documents move through the `$match`, `$group`, and `$sort` stages to the result.

![Animated: MongoDB aggregation pipeline](images/anim-mongo-agg.svg)

## In simple words

- A document database stores one JSON-like document per record.
- Model data for the queries you run. Put data you read together in one document.
- SQL is good for relations and strict schemas. MongoDB is good for flexible documents and fast reads of one aggregate.
- Mongo indexes work like SQL indexes. Check `explain()` for collection scans.
- Transactions exist in MongoDB, but you still design most writes to be safe without them.
- Pick the database for the access pattern, not for fashion.

**Watch free videos:**
- [MongoDB data modeling best practices](https://www.youtube.com/results?search_query=mongodb+data+modeling+best+practices)
- [SQL vs NoSQL explained](https://www.youtube.com/results?search_query=sql+vs+nosql+explained)
- [MongoDB indexes and explain plan](https://www.youtube.com/results?search_query=mongodb+index+explain+performance)

![Animated: In simple words](images/anim-sec-19-1.svg)

---

## Easy example: Save and find a blog post in MongoDB

**Short answer:** Insert one document. Create an index on the field you search. Then fetch the post in one indexed lookup.

**Step-by-step flow:**
1. `insertOne` saves the post document and returns its `_id`.
2. `createIndex({ slug: 1 })` builds an index for slug lookups.
3. `findOne({ slug: "hello" })` runs the query.
4. `explain()` shows `IXSCAN`, not `COLLSCAN`.
5. MongoDB returns the one matching document.

```js
await db.collection("posts").insertOne({
  slug: "hello", title: "Hello", published: true,
});
await db.collection("posts").createIndex({ slug: 1 });

const post = await db.collection("posts").findOne({ slug: "hello" });
```

![Animated flow: insert a document, index the slug, find and explain](images/anim-easy-19.svg)

**Why it works:**
- The document holds the post as one readable object. No join is needed.
- The index makes the lookup fast even when the collection grows.
- Checking with `explain()` proves the query uses the index.
- In an interview: "Model for the query, then index the filter and sort fields."

![Animated: Easy example: Save and find a blog post in MongoDB](images/anim-sec-19-15.svg)

---

## Q1. When should you use a document database instead of a relational database?

**Short answer:** Use a document database when you read and write whole aggregates that belong together, the fields change over time, and you need high write scaling with simple access by key. Use a relational database when data is highly related, needs strong joins, strict constraints, or complex ad-hoc queries.

**Deep dive:**
- **Good fit for documents:** product catalogs with varied attributes, user profiles, content/CMS, event logs, sessions, real-time analytics writes, IoT readings.
- **Good fit for SQL:** money, inventory, orders with strict rules, reporting, anything with many-to-many relations and integrity constraints.
- **Do not choose NoSQL to avoid schema design.** A schema still exists; it lives in the code. Changing it still needs migrations.
- **Polyglot persistence:** many systems use Postgres plus Redis plus a search engine or document store for one specific workload. That adds operational cost; only do it for a real need.
- Ask: what are the top 3 queries? How big is one aggregate? Does the data need multi-document invariants? That decides.
- "Schemaless" is not free: validate documents at the write path (JSON Schema in MongoDB) and use version fields.
- A single Postgres with `JSONB` covers many flexible-schema cases without a second database.

![Animated: Q1. When should you use a document database instead of a relational database?](images/anim-sec-19-2.svg)

---

## Q2. How do you model data in MongoDB?

**Short answer:** Start from queries, not entities. Embed data that is read together and belongs to one parent. Reference data that is large, grows without limit, or is used on its own. Keep documents bounded.

**Deep dive:**
- **Embed** when:
  - Read together every time (order + its line items).
  - Bounded size (a few to a few hundred items, well under 16 MB).
  - Child has no meaning without parent.
- **Reference** when:
  - The array can grow without limit (posts, comments for a very active user, event lists).
  - The data is large and often shared (user, product in many orders).
  - The child is queried directly on its own.
- **The unbounded array trap:** one document with millions of embedded entries hits the 16 MB limit and rewrites a huge document on every push. Use the bucket pattern (e.g. 500 readings per document) or a child collection.
- **Denormalize for reads:** copy the fields you need (product name in the order item) and accept that they can get stale. Store price and name at order time; that is correct history anyway.
- **Schema version:** add `schemaVersion` to documents when the shape changes; migrate lazily on read or with a background job.
- **Extended reference:** embed the 3 to 5 fields you show in lists, keep the full record in its own collection.
- **Subset pattern:** keep the most recent 10 reviews in the product document, all reviews in a separate collection.

![Animated: Q2. How do you model data in MongoDB?](images/anim-sec-19-3.svg)

---

## Q3. How do indexes work in MongoDB, and how do you design one?

**Short answer:** Indexes are B-trees on fields you query, sort, or join. Follow the equality-sort-range order: fields with equality first, then the sort field, then range fields. Use `explain("executionStats")` to check that queries use an index and examine few documents.

**Deep dive:**
- Single-field and compound indexes. A compound index `{user_id: 1, created_at: -1}` serves queries on `user_id`, and on `user_id` + sort by `created_at`. Prefix rule: it does not work for `created_at` alone.
- **ESR rule:** Equality fields, then Sort fields, then Range fields in one compound index.
- Covered query: all returned fields are in the index, so MongoDB does not read documents.
- `explain("executionStats")`: look for `COLLSCAN` (full scan), `IXSCAN`, `totalDocsExamined` vs `nReturned`. Huge gap = wrong index.
- Multikey indexes index each element of an array. One index entry per array value.
- Projection: return only needed fields. Avoid `SELECT *` equivalent of returning giant documents.
- Index selectivity: a field with 2 values (active true/false) is weak. A user ID is strong.
- Each index slows writes and takes RAM/disk. Do not index every field.
- Unique indexes enforce constraints. TTL indexes expire documents (sessions, tokens) after a time.
- `$or` can use two indexes, but often better to restructure the query.

![Animated: Q3. How do indexes work in MongoDB, and how do you design one?](images/anim-sec-19-4.svg)

---

## Q4. How do you query and aggregate documents?

**Short answer:** Use `find()` with filters, projections, sort, and limit for simple reads. Use the aggregation pipeline (`$match`, `$group`, `$lookup`, `$project`) for reports and transformations. Put `$match` and `$sort` early so they can use indexes.

**Deep dive:**
```js
// Top 5 customers by order total last month
db.orders.aggregate([
  { $match: { status: "paid", createdAt: { $gte: start, $lt: end } } },
  { $group: { _id: "$customerId", total: { $sum: "$amount" }, n: { $sum: 1 } } },
  { $sort: { total: -1 } },
  { $limit: 5 },
  { $lookup: {
      from: "customers", localField: "_id",
      foreignField: "_id", as: "customer" } },
  { $project: { total: 1, n: 1, "customer.name": 1 } },
]);
```
- Stage order matters: `$match` first to reduce documents, then `$group`, then `$sort`. `$limit` before `$lookup` to avoid lookups for dropped rows.
- `$lookup` is a per-document join. On large collections it is slow. Denormalize instead when you hit this often.
- `$facet` runs several pipelines on the same input (e.g. results + total count in one round trip).
- Use `allowDiskUse: true` for large aggregations, or fix the pipeline to use an index first.
- Pagination: use `_id` or a sort key for range-based pages. `skip()` on deep pages is slow.
- Write results with `$out` or `$merge` for summary collections.
- Check: does your report need the aggregation pipeline, or is this better in a SQL warehouse? Heavy analytics is not MongoDB's best use.

![Animated: Q4. How do you query and aggregate documents?](images/anim-sec-19-5.svg)

---

## Q5. Explain consistency, durability, and write concern in MongoDB.

**Short answer:** A replica set has one primary and secondaries. Writes go to the primary and replicate asynchronously. `writeConcern: "majority"` waits until most members have the write. `readConcern: "majority"` reads only data written to most members. Read from secondary only when stale data is acceptable.

**Deep dive:**
- **Replica set:** primary accepts writes; secondaries copy the oplog and apply. Automatic failover if primary fails.
- **Write concern:**
  - `w: 1`: acknowledged by primary. Fast; can lose data on failover.
  - `w: "majority"`: acknowledged by most members. Safer default for important data.
  - `j: true`: journal commit before ack. Survives crash.
- **Read concern:**
  - `local`: default, whatever the node has.
  - `majority`: data committed on most members, avoids reading data that can roll back.
  - `snapshot`: for transactions, consistent snapshot.
- **Read preference:** `primary` (default), `primaryPreferred`, `secondary`, `nearest`. Reading from secondaries risks stale reads after writes. Do not use them for strict read-your-write needs unless you use causal consistency sessions.
- **Transactions:** multi-document ACID transactions exist (sessions, replica set or sharded cluster). They have limits: lifetime, oplog size, performance cost. Use them for invariants that span documents. Design most single-document writes atomically instead.
- **Single document writes are atomic.** `$inc`, `$push`, `findOneAndUpdate` are atomic per document. That covers many counters and state changes.
- **Change streams:** subscribe to data changes from the oplog. Useful for events/caches, but delivery is at-least-once; consumers must be idempotent.

![Animated: Q5. Explain consistency, durability, and write concern in MongoDB.](images/anim-sec-19-6.svg)

---

## Q6. How does MongoDB scale (replication vs sharding)?

**Short answer:** Replication gives high availability and read copies. Sharding splits data across machines by a shard key for write and storage scaling. A bad shard key creates hotspots and cannot be changed easily.

**Deep dive:**
- **Sharding:**
  - Shard key determines which shard holds each document.
  - Ranged sharding: good for range queries, risk of hotspots if key is monotonically increasing (ObjectId created by time is a classic bad case).
  - Hashed sharding: spreads writes evenly, but range queries fan out to all shards.
- **Good shard key:** high cardinality, low frequency, non-monotonic, present in most queries. Compound keys like `{tenantId: 1, _id: "hashed"}` are common for multi-tenant apps.
- **Chatty queries:** a query without the shard key goes to every shard. The router (`mongos`) merges results. Slow and expensive.
- Shard key is fixed after creation. Choose it from real query patterns. Resharding exists but is expensive.
- Scatter-gather on aggregation is slow; include the shard key in the match.
- Zones: move tenants to specific shards for data locality or tiers.
- Do not shard too early. A replica set handles a lot. Shard when data size, write rate, or working set exceeds one machine.
- Backups and restores on a sharded cluster are more complex. Plan them before you need them.

![Animated: Q6. How does MongoDB scale (replication vs sharding)?](images/anim-sec-19-7.svg)

---

## Q7. What are the common MongoDB anti-patterns and mistakes?

**Short answer:** Unbounded arrays, missing indexes, using skip for deep pagination, `$where` or unvalidated user operators, heavy `$lookup` joins, ignoring write concern, and treating it like SQL by normalizing everything.

**Deep dive:**
- **Unbounded embedded arrays:** documents hit 16 MB and grow with every update. Use a child collection or the bucket pattern.
- **No validation:** anyone can insert any shape. Use JSON Schema validation and application validation.
- **Query injection:** if you accept a raw query object from the user, they can send `{ "$ne": null }` and bypass filters. Always parse input into typed fields. Never pass `req.query` into `find()`.
- **`$where` and map-reduce:** JavaScript execution, slow and risky. Avoid.
- **`skip()` pagination:** scans and drops N documents. Use range pagination on an indexed field or `_id`.
- **Full collection scans:** check `explain()`. A missing index on a growing collection kills latency.
- **Over-indexing:** every index costs write time and RAM. Keep only indexes your queries use.
- **Ignoring the working set:** if the index and hot data do not fit in RAM, disk reads make it slow. Watch cache hit ratio and page faults.
- **Joining like SQL:** normalizing into many collections and doing `$lookup` everywhere. Embed or denormalize for the read path.
- **No retry on transient errors:** driver retries writes automatically in modern versions, but app-level idempotency still matters.

![Animated: Q7. What are the common MongoDB anti-patterns and mistakes?](images/anim-sec-19-8.svg)

---

## Q8. In which cases should you not use MongoDB?

**Short answer:** Avoid it for complex multi-table transactions, heavy ad-hoc reporting, strict relational data, or when your team already runs a healthy Postgres. Do not use a new database for a problem it does not solve.

**Deep dive:**
- **Heavy reporting and BI:** SQL with joins, window functions, and warehouses is far stronger.
- **Strong relational invariants everywhere:** bank transfers across many accounts, inventory with many constraints. Multi-document transactions work but are not the sweet spot.
- **Need full-text search with relevance at scale:** use a dedicated search engine (Elasticsearch/OpenSearch/Meilisearch).
- **Time-series at high volume:** use a time-series database or MongoDB time-series collections if the fit is right. Compare before choosing.
- **Team skill:** a second database adds backup, monitoring, upgrade, and query tuning work. If the team knows Postgres and the access pattern is relational, stay there.
- **Small data:** one SQL database is simpler and cheaper. Complexity must pay for itself.
- **Schema not known yet:** both SQL and document stores need data modeling. "No schema" is not a reason to pick Mongo.

![Animated: Q8. In which cases should you not use MongoDB?](images/anim-sec-19-9.svg)

---

## Q9. Scenario: a MongoDB query became slow after the collection grew. How do you debug it?

**Answer structure:**
1. Reproduce the slow query. Get the exact filter, sort, and projection. Use real values.
2. Run `explain("executionStats")` on the query. Look at the winning plan: `COLLSCAN` or `IXSCAN`? `totalDocsExamined`, `totalKeysExamined`, `nReturned`, and execution time.
3. If `COLLSCAN`: missing or unused index. Create a compound index matching the filter + sort order (ESR).
4. If `IXSCAN` with huge docs examined: index selectivity is poor, or sort is not covered. Add the sort field or reorder the index.
5. Check the filter is not blocking index use: regex without anchor, `$ne`, `$nin`, `$or` on different fields, `$where`, computed expressions.
6. Check the document size and working set. Big documents with large arrays mean slow reads and cache pressure. Project only needed fields.
7. Check if sort spills to disk: sort not supported by an index and data is large. Add index or reduce matched set.
8. After the change, run `explain` again and compare. Test with production-sized data. Then watch slow query logs and latency.
9. Prevent: slow query logging, index review for new queries, query patterns documented in the code review checklist.

![Animated: Q9. Scenario: a MongoDB query became slow after the collection grew. How do you debug it?](images/anim-sec-19-10.svg)

---

## Q10. How do you evolve MongoDB documents safely when the schema changes?

**Short answer:** Version your documents and keep code backward compatible. Read both old and new shapes, migrate with a background job in batches, then remove old code after the migration finishes.

**Deep dive:**
- Add a `schemaVersion` field. Readers handle older versions and normalize to the current shape.
- Prefer additive fields with defaults. Do not rename or change types in place.
- Lazy migration on read or write for small records; batch backfill with throttling for large collections.
- Build indexes on the new field after the backfill starts.
- Do not run a huge `updateMany` that locks the collection or spikes I/O. Batch by `_id` range and pause.
- Track progress (count of old-version docs) and alert when the old shape is gone.
- Roll out code before data, and remove old fallback code only after the data pass completes.

![Animated: Q10. How do you evolve MongoDB documents safely when the schema changes?](images/anim-sec-19-12.svg)

---

## Q11. How do you write a simple MongoDB query with filter, projection, sort, and limit?

**Short answer:** Use `find(filter, projection).sort().limit()`. The filter chooses documents. The projection chooses fields. Sort works best when an index matches the filter and sort fields.

**Easy example:**
```js
const posts = await db.collection("posts")
  .find({ published: true }, { title: 1, slug: 1, _id: 0 })
  .sort({ createdAt: -1 })
  .limit(10)
  .toArray();
```

**Deep dive:**
- Use `findOne({ _id: ObjectId(id) })` for one document.
- `_id` comes back by default. Set `_id: 0` to hide it.
- Build one compound index for filter + sort: `{ published: 1, createdAt: -1 }`.
- Avoid `$where` and unanchored regex. Both are slow and can be unsafe.
- Always set `.limit()` on list endpoints. Use cursor pagination for large collections, not deep `skip`.
- `find()` returns a cursor. `await cursor.toArray()` loads all results into memory.

![Animated: Q11. How do you write a simple MongoDB query with filter, projection, sort, and limit?](images/anim-sec-19-13.svg)

---

## Q12. What is the difference between `find` and `findOne`, and what is a cursor?

**Short answer:** `find` returns a cursor over many matching documents. `findOne` returns one document or `null`. A cursor fetches results in batches from the server instead of loading everything at once.

**Easy example:**
```js
const cursor = db.collection("orders")
  .find({ userId })
  .batchSize(100);

for await (const order of cursor) {
  process(order);
}
```

**Deep dive:**
- A cursor reads in batches, so memory stays low for large result sets.
- Do not call `find().toArray()` on millions of documents. It loads all of them.
- `findOne(filter)` is the same as `find(filter).limit(1)` and returning the first item.
- Unused cursors time out on the server. Consume or close them.
- `aggregate()` also returns a cursor, so `for await` works the same way.
- `batchSize` tunes the number of documents per network round trip.

![Animated: Q12. What is the difference between find and findOne, and what is a cursor?](images/anim-sec-19-14.svg)

---

## Q13. What is an ObjectId in MongoDB?

**Short answer:** MongoDB `_id` is usually an `ObjectId`, a 12-byte value: a 4-byte timestamp, a random value per process, and a 3-byte counter. It is unique, roughly sortable by creation time, and generated by the driver.

**Easy example:**
```js
const id = new ObjectId();
await db.collection("posts").findOne({ _id: id });
const post = await db.collection("posts").findOne({ _id: new ObjectId(req.params.id) });
```

**Deep dive:**
- It is not a secret token. It contains a timestamp and predictable parts, so never use it as an auth token.
- Convert a string to `ObjectId` carefully. A bad string throws. Check `ObjectId.isValid` first.
- Compare ids with `.equals()` or compare their strings.
- Queries on `_id` use the default index.
- You can use your own string `_id`, for example a slug, if the key is unique and stable.
- Access checks must be separate from id choice. Do not hope that IDs are unguessable.

![Animated: Q13. What is an ObjectId in MongoDB?](images/anim-sec-19-18.svg)

---

## Q14. What is a TTL index in MongoDB?

**Short answer:** A TTL index makes MongoDB remove documents after a date field is older than a set number of seconds. Use it for sessions, logs, and short-lived data.

**Easy example:**
```js
await db.collection("sessions").createIndex(
  { createdAt: 1 },
  { expireAfterSeconds: 3600 }
);
```

**Deep dive:**
- A background task runs about every 60 seconds. Deletion is not exact to the second.
- The field must be a Date, or an array of dates. One TTL index per field.
- To change the lifetime, update the index. Drop and recreate the index to set a new field.
- TTL removal does not cascade to related documents.
- Do not rely on TTL for instant security revocation. Check expiry in the query too.
- The index also speeds up queries on the date field.

![Animated: Q14. What is a TTL index in MongoDB?](images/anim-sec-19-16.svg)

---

## Q15. What is the difference between update with $set and replaceOne?

**Short answer:** `updateOne` with `$set` changes only the named fields. `replaceOne` replaces the whole document except `_id`. Use `$set` for partial updates. Replace only when you mean to swap the whole object.

**Easy example:**
```js
await db.collection("posts").updateOne(
  { _id: id },
  { $set: { title: "New title" } }
);

await db.collection("posts").replaceOne({ _id: id }, fullDoc);
```

**Deep dive:**
- `replaceOne` removes any field that is missing from the new document. A stale read can erase data.
- `$set` adds or changes one field. `$unset` removes a field. `$inc` changes a number atomically.
- Use `$setOnInsert` with `upsert` to set values only when a new document is created.
- Update nested paths like `"meta.views"` without rewriting the whole object.
- Use atomic operators instead of read-modify-write in app code to avoid lost updates.
- Validate the update shape in your app so clients cannot set fields like `role` by mistake.

![Animated: Q15. What is the difference between update with $set and replaceOne?](images/anim-sec-19-17.svg)

---

## Quick revision: top 10 MongoDB/NoSQL questions

1. Document vs relational: when each fits
2. Embed vs reference, unbounded array trap
3. Compound indexes and the ESR rule
4. `explain()`: COLLSCAN vs IXSCAN, docs examined
5. Aggregation pipeline stage order, `$lookup` cost
6. Replica set, writeConcern majority, readConcern
7. Single document atomicity vs transactions
8. Sharding: shard key choice and hotspots
9. Anti-patterns: injection, skip pagination, over-indexing
10. Test with real data and real DB in integration tests

![Animated: Quick revision: top 10 MongoDB/NoSQL questions](images/anim-sec-19-11.svg)
