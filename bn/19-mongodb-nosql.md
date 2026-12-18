# ১৯. MongoDB ও NoSQL ডাটাবেস (সিনিয়র রোল)

![SQL বনাম document database data model](../images/nosql-mongodb.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): document `$match`, `$group`, `$sort` stage পার হয়ে result-এ যায়।

![অ্যানিমেশন: MongoDB aggregation pipeline](../images/anim-mongo-agg.svg)

## সহজ কথায়

- Document database প্রতি record-এ একটি JSON-এর মতো document রাখে।
- যে query চালাবেন তার জন্য ডাটা মডেল করুন। একসাথে পড়া ডাটা এক document-এ রাখুন।
- SQL relation আর কঠোর schema-তে ভালো। MongoDB নমনীয় document আর এক aggregate দ্রুত পড়ায় ভালো।
- Mongo index SQL index-এর মতো কাজ করে। Collection scan ধরতে `explain()` দেখুন।
- MongoDB-তে transaction আছে, তবু বেশিরভাগ write transaction ছাড়াও নিরাপদ করে ডিজাইন করুন।
- Access pattern দেখে ডাটাবেস বাছুন, ফ্যাশন নয়।

**ফ্রি ভিডিও দেখুন:**
- [MongoDB data modeling best practices](https://www.youtube.com/results?search_query=mongodb+data+modeling+best+practices)
- [SQL vs NoSQL explained](https://www.youtube.com/results?search_query=sql+vs+nosql+explained)
- [MongoDB indexes and explain plan](https://www.youtube.com/results?search_query=mongodb+index+explain+performance)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-19-1.svg)

---

## সহজ উদাহরণ: MongoDB-তে blog post সেভ আর খোঁজা

**ছোট উত্তর:** একটি document insert করুন। যে field খুঁজবেন সেটিতে index বানান। তারপর এক indexed lookup-এ post আনুন।

**ধাপে ধাপে:**
1. `insertOne` post document সেভ করে তার `_id` দেয়।
2. `createIndex({ slug: 1 })` slug lookup-এর index বানায়।
3. `findOne({ slug: "hello" })` query চালায়।
4. `explain()` `COLLSCAN` নয়, `IXSCAN` দেখায়।
5. MongoDB মিলে যাওয়া একটি document দেয়।

```js
await db.collection("posts").insertOne({
  slug: "hello", title: "Hello", published: true,
});
await db.collection("posts").createIndex({ slug: 1 });

const post = await db.collection("posts").findOne({ slug: "hello" });
```

![চলমান ফ্লো: document insert, slug index, find ও explain](../images/anim-bn-19.svg)

**কী হচ্ছে:** Document post-কে এক পড়ার মতো object হিসেবে রাখে। Join লাগে না।

**কেন হচ্ছে:** Collection বড় হলেও index lookup দ্রুত করে। `explain()` দিয়ে যাচাই প্রমাণ করে query index ব্যবহার করছে।

**ইন্টারভিউ টিপ:** বলুন, "Query-র জন্য মডেল করুন, তারপর filter আর sort field-এ index দিন।"

![অ্যানিমেশন: সহজ উদাহরণ: MongoDB-তে blog post সেভ আর খোঁজা](../images/anim-bn-sec-19-2.svg)

---

## প্রশ্ন ১. Relational database-এর বদলে document database কখন?

**ছোট উত্তর:** একসাথে পড়া-লেখা করা পূর্ণ aggregate, সময়ের সাথে বদলানো field, আর key দিয়ে সহজ access-এ বেশি write scaling দরকার হলে document database। ডাটা খুব সম্পর্কিত, শক্ত join, কঠোর constraint, বা জটিল ad-hoc query দরকার হলে relational।

**বিস্তারিত:**
- **Document-এ ভালো:** ভিন্ন attribute সহ product catalog, user profile, content/CMS, event log, session, real-time analytics write, IoT reading।
- **SQL-এ ভালো:** টাকা, inventory, কঠোর নিয়মের order, reporting, অনেক-to-অনেক relation আর integrity constraint।
- **Schema design এড়াতে NoSQL বাছবেন না।** Schema তখনো আছে; সেটি code-এ থাকে। বদলাতে migration লাগে।
- **Polyglot persistence:** অনেক সিস্টেম Postgres + Redis + একটি নির্দিষ্ট workload-এর search engine বা document store ব্যবহার করে। Operational খরচ বাড়ে; আসল দরকারে তবেই।
- জিজ্ঞাসা করুন: top ৩টি query কী? এক aggregate কত বড়? Multi-document invariant দরকার? এটাই ঠিক করে।
- "Schemaless" ফ্রি নয়: write path-এ document validate করুন (MongoDB-তে JSON Schema) আর version field দিন।
- একটি Postgres `JSONB` দিয়ে অনেক নমনীয় schema case দ্বিতীয় ডাটাবেস ছাড়াই মেটে।

![অ্যানিমেশন: প্রশ্ন ১. Relational database-এর বদলে document database কখন?](../images/anim-bn-sec-19-3.svg)

---

## প্রশ্ন ২. MongoDB-তে ডাটা মডেল কীভাবে করবেন?

**ছোট উত্তর:** Entity নয়, query দিয়ে শুরু করুন। একসাথে পড়া আর এক parent-এর ডাটা embed করুন। বড়, অসীমভাবে বাড়া, বা আলাদা করে ব্যবহৃত ডাটা reference করুন। Document সীমিত রাখুন।

**বিস্তারিত:**
- **Embed করুন যখন:**
  - প্রতিবার একসাথে পড়া হয় (order + তার line item)।
  - আকার সীমিত (কয়েক থেকে কয়েকশ item, ১৬ MB-এর অনেক নিচে)।
  - Parent ছাড়া child-এর মানে নেই।
- **Reference করুন যখন:**
  - Array অসীমভাবে বাড়তে পারে (post, খুব সক্রিয় user-এর comment, event list)।
  - ডাটা বড় আর প্রায়ই শেয়ার হয় (user, অনেক order-এ product)।
  - Child সরাসরি আলাদা query হয়।
- **অসীম array ফাঁদ:** কোটি embedded entry সহ এক document ১৬ MB সীমা ছোঁয় আর প্রতি push-এ বিশাল document আবার লেখে। Bucket pattern (যেমন প্রতি document-এ ৫০০ reading) বা child collection।
- **Read-এর জন্য denormalize:** দরকারি field কপি করুন (order item-এ product name) আর মেনে নিন পুরোনো হতে পারে। Order-এর সময় দাম আর নাম রাখুন; সেটাই সঠিক ইতিহাস।
- **Schema version:** আকার বদলালে document-এ `schemaVersion` দিন; read-এ lazy migrate বা background job দিয়ে।
- **Extended reference:** list-এ দেখানো ৩–৫ field embed করুন, পূর্ণ record নিজের collection-এ।
- **Subset pattern:** product document-এ সাম্প্রতিক ১০ review রাখুন, সব review আলাদা collection-এ।

![অ্যানিমেশন: প্রশ্ন ২. MongoDB-তে ডাটা মডেল কীভাবে করবেন?](../images/anim-bn-sec-19-4.svg)

---

## প্রশ্ন ৩. MongoDB-তে index কীভাবে কাজ করে, আর কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** Index হলো query, sort, বা join করা field-এর B-tree। Equality-sort-range ক্রম মানুন: আগে equality field, তারপর sort field, তারপর range field। `explain("executionStats")` দিয়ে দেখুন query index ব্যবহার করছে আর কম document দেখছে।

**বিস্তারিত:**
- Single-field আর compound index। Compound index `{user_id: 1, created_at: -1}` `user_id`-র query আর `user_id` + `created_at` sort-এ কাজ করে। Prefix নিয়ম: একা `created_at`-এ কাজ করে না।
- **ESR নিয়ম:** এক compound index-এ Equality, তারপর Sort, তারপর Range field।
- Covered query: সব ফেরত দেওয়া field index-এ আছে, তাই MongoDB document পড়ে না।
- `explain("executionStats")`: `COLLSCAN` (full scan), `IXSCAN`, `totalDocsExamined` বনাম `nReturned` দেখুন। বড় ফাঁক = ভুল index।
- Multikey index array-র প্রতিটি element index করে। প্রতি array value-এ এক index entry।
- Projection: শুধু দরকারি field ফেরত দিন। `SELECT *`-এর সমতুল্য বিশাল document ফেরানো এড়ান।
- Index selectivity: ২টি মানের field (active true/false) দুর্বল। User ID শক্তিশালী।
- প্রতিটি index write ধীর করে আর RAM/disk নেয়। সব field-এ index দেবেন না।
- Unique index constraint দেয়। TTL index নির্দিষ্ট সময় পরে document expire করে (session, token)।
- `$or` দুটি index ব্যবহার করতে পারে, কিন্তু প্রায়ই query পুনর্গঠন ভালো।

![অ্যানিমেশন: প্রশ্ন ৩. MongoDB-তে index কীভাবে কাজ করে, আর কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-19-5.svg)

---

## প্রশ্ন ৪. Document কীভাবে query আর aggregate করবেন?

**ছোট উত্তর:** সহজ read-এ `find()` সাথে filter, projection, sort, limit। Report আর রূপান্তরে aggregation pipeline (`$match`, `$group`, `$lookup`, `$project`)। `$match` আর `$sort` আগে দিন, যাতে index ব্যবহার করতে পারে।

**বিস্তারিত:**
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
- Stage ক্রম গুরুত্বপূর্ণ: আগে `$match` দিয়ে document কমান, তারপর `$group`, তারপর `$sort`। বাদ পড়া row-এর lookup এড়াতে `$lookup`-এর আগে `$limit`।
- `$lookup` প্রতি document join। বড় collection-এ ধীর। প্রায়ই হলে denormalize করুন।
- `$facet` একই input-এ কয়েকটি pipeline চালায় (যেমন এক round trip-এ result + মোট count)।
- বড় aggregation-এ `allowDiskUse: true`, বা pipeline ঠিক করে আগে index ব্যবহার করান।
- Pagination: range page-এ `_id` বা sort key। গভীর page-এ `skip()` ধীর।
- Summary collection-এ `$out` বা `$merge` দিয়ে ফল লিখুন।
- দেখুন: report-এ aggregation pipeline দরকার, নাকি SQL warehouse-এ ভালো? ভারী analytics MongoDB-র সেরা ব্যবহার নয়।

![অ্যানিমেশন: প্রশ্ন ৪. Document কীভাবে query আর aggregate করবেন?](../images/anim-bn-sec-19-6.svg)

---

## প্রশ্ন ৫. Consistency, durability আর write concern ব্যাখ্যা করুন।

**ছোট উত্তর:** Replica set-এ একটি primary আর secondary থাকে। Write primary-তে যায় আর async replicate হয়। `writeConcern: "majority"` অধিকাংশ member লেখা না নেওয়া পর্যন্ত অপেক্ষা করে। `readConcern: "majority"` শুধু অধিকাংশ member-এ লেখা ডাটা পড়ে। পুরোনো ডাটা গ্রহণযোগ্য হলেই secondary থেকে পড়ুন।

**বিস্তারিত:**
- **Replica set:** primary write নেয়; secondary oplog কপি করে apply করে। Primary ব্যর্থ হলে স্বয়ংক্রিয় failover।
- **Write concern:**
  - `w: 1`: primary acknowledge করে। দ্রুত; failover-এ ডাটা হারাতে পারে।
  - `w: "majority"`: অধিকাংশ member acknowledge করে। গুরুত্বপূর্ণ ডাটায় নিরাপদ ডিফল্ট।
  - `j: true`: ack-এর আগে journal commit। Crash সহ্য করে।
- **Read concern:**
  - `local`: ডিফল্ট, node যা আছে।
  - `majority`: অধিকাংশ member-এ committed ডাটা, rollback হতে পারা ডাটা পড়া এড়ায়।
  - `snapshot`: transaction-এ সামঞ্জস্যপূর্ণ snapshot।
- **Read preference:** `primary` (ডিফল্ট), `primaryPreferred`, `secondary`, `nearest`। Secondary থেকে পড়লে write-এর পরে পুরোনো read-এর ঝুঁকি। Causal consistency session ছাড়া কঠোর read-your-write দরকারে ব্যবহার করবেন না।
- **Transaction:** multi-document ACID transaction আছে (session, replica set বা sharded cluster)। সীমা আছে: আয়ু, oplog আকার, performance খরচ। Document জুড়ে invariant-এ। বেশিরভাগ single-document write atomic করে ডিজাইন করুন।
- **Single document write atomic।** `$inc`, `$push`, `findOneAndUpdate` প্রতি document-এ atomic। এতে অনেক counter আর state পরিবর্তন মেলে।
- **Change stream:** oplog থেকে ডাটা পরিবর্তনে subscribe করে। Event/cache-এ কাজে লাগে, কিন্তু delivery at-least-once; consumer idempotent হতে হবে।

![অ্যানিমেশন: প্রশ্ন ৫. Consistency, durability আর write concern ব্যাখ্যা করুন।](../images/anim-bn-sec-19-7.svg)

---

## প্রশ্ন ৬. MongoDB কীভাবে scale করে (replication বনাম sharding)?

**ছোট উত্তর:** Replication high availability আর read কপি দেয়। Sharding shard key দিয়ে ডাটা মেশিন জুড়ে ভাগ করে, write আর storage scale দেয়। খারাপ shard key hot spot বানায় আর সহজে বদলানো যায় না।

**বিস্তারিত:**
- **Sharding:**
  - Shard key ঠিক করে কোন shard কোন document রাখবে।
  - Ranged sharding: range query-তে ভালো, key একটানা বাড়লে (সময়ে তৈরি ObjectId ক্লাসিক খারাপ case) hot spot ঝুঁকি।
  - Hashed sharding: write সমান ছড়ায়, কিন্তু range query সব shard-এ যায়।
- **ভালো shard key:** উচ্চ cardinality, কম frequency, monotonic নয়, বেশিরভাগ query-তে আছে। Multi-tenant অ্যাপে `{tenantId: 1, _id: "hashed"}` সাধারণ।
- **Chatty query:** shard key ছাড়া query প্রতিটি shard-এ যায়। Router (`mongos`) ফল মেলায়। ধীর আর দামি।
- Creation-এর পরে shard key স্থির। আসল query pattern দেখে বাছুন। Resharding আছে, কিন্তু দামি।
- Aggregation-এ scatter-gather ধীর; match-এ shard key রাখুন।
- Zone: data locality বা tier-এ tenant-কে নির্দিষ্ট shard-এ নিন।
- খুব আগে shard করবেন না। Replica set অনেক সামলায়। ডাটা, write rate, বা working set এক মেশিন ছাড়ালে তবেই।
- Sharded cluster-এ backup আর restore জটিল। দরকারের আগেই plan করুন।

![অ্যানিমেশন: প্রশ্ন ৬. MongoDB কীভাবে scale করে (replication বনাম sharding)?](../images/anim-bn-sec-19-8.svg)

---

## প্রশ্ন ৭. সাধারণ MongoDB anti-pattern আর ভুল কী?

**ছোট উত্তর:** অসীম array, missing index, গভীর pagination-এ skip, `$where` বা unvalidated ইউজার operator, ভারী `$lookup` join, write concern উপেক্ষা, আর সব normalize করে SQL-এর মতো ব্যবহার।

**বিস্তারিত:**
- **অসীম embedded array:** document ১৬ MB ছোঁয় আর প্রতি update-এ বাড়ে। Child collection বা bucket pattern।
- **Validation নেই:** যে কেউ যেকোনো আকার ঢোকাতে পারে। JSON Schema validation আর application validation।
- **Query injection:** ইউজারের কাছ থেকে কাঁচা query object নিলে সে `{ "$ne": null }` পাঠিয়ে filter বাইপাস করতে পারে। সবসময় input typed field-এ parse করুন। `req.query` কখনো `find()`-এ দেবেন না।
- **`$where` আর map-reduce:** JavaScript চালায়, ধীর আর ঝুঁকিপূর্ণ। এড়ান।
- **`skip()` pagination:** N document scan করে বাদ দেয়। Indexed field বা `_id`-তে range pagination।
- **Full collection scan:** `explain()` দেখুন। বাড়ন্ত collection-এ missing index latency মারে।
- **বেশি index:** প্রতিটি index write সময় আর RAM খায়। শুধু query-তে ব্যবহৃত index রাখুন।
- **Working set উপেক্ষা:** index আর গরম ডাটা RAM-এ না থাকলে disk read ধীর করে। Cache hit ratio আর page fault দেখুন।
- **SQL-এর মতো join:** অনেক collection-এ normalize করে সব জায়গায় `$lookup`। Read path-এ embed বা denormalize।
- **Transient error-এ retry নেই:** আধুনিক version-এ driver write নিজে retry করে, কিন্তু app-level idempotency দরকার।

![অ্যানিমেশন: প্রশ্ন ৭. সাধারণ MongoDB anti-pattern আর ভুল কী?](../images/anim-bn-sec-19-9.svg)

---

## প্রশ্ন ৮. কোন ক্ষেত্রে MongoDB ব্যবহার করবেন না?

**ছোট উত্তর:** জটিল multi-table transaction, ভারী ad-hoc reporting, কঠোর relational ডাটা, বা টিম ইতিমধ্যে সুস্থ Postgres চালালে এড়ান। যে সমস্যা সমাধান করে না, তার জন্য নতুন ডাটাবেস নেবেন না।

**বিস্তারিত:**
- **ভারী reporting আর BI:** join, window function, warehouse সহ SQL অনেক শক্তিশালী।
- **সব জায়গায় কঠোর relational invariant:** অনেক account জুড়ে bank transfer, অনেক constraint সহ inventory। Multi-document transaction চলে, কিন্তু sweet spot নয়।
- **বড় scale-এ relevance সহ full-text search:** নির্দিষ্ট search engine (Elasticsearch/OpenSearch/Meilisearch)।
- **উচ্চ volume time-series:** time-series DB বা MongoDB time-series collection, মিলে গেলে। বাছার আগে তুলনা।
- **টিমের দক্ষতা:** দ্বিতীয় ডাটাবেস backup, monitoring, upgrade, query tuning কাজ যোগ করে। টিম Postgres জানে আর access pattern relational হলে সেখানেই থাকুন।
- **ছোট ডাটা:** একটি SQL ডাটাবেস সহজ আর সস্তা। জটিলতা নিজের খরচ চুকাতে হবে।
- **Schema জানা নেই:** SQL আর document দুটোতেই data modeling লাগে। "No schema" Mongo বাছার কারণ নয়।

![অ্যানিমেশন: প্রশ্ন ৮. কোন ক্ষেত্রে MongoDB ব্যবহার করবেন না?](../images/anim-bn-sec-19-10.svg)

---

## প্রশ্ন ৯. Scenario: collection বাড়ার পরে MongoDB query ধীর। কীভাবে debug করবেন?

**উত্তরের গঠন:**
1. ধীর query reproduce করুন। আসল filter, sort, projection নিন। আসল মান ব্যবহার করুন।
2. Query-তে `explain("executionStats")` চালান। Winning plan দেখুন: `COLLSCAN` না `IXSCAN`? `totalDocsExamined`, `totalKeysExamined`, `nReturned`, execution time।
3. `COLLSCAN` হলে: index নেই বা ব্যবহৃত হয়নি। Filter + sort ক্রমে (ESR) compound index বানান।
4. `IXSCAN` কিন্তু অনেক document দেখা হলে: selectivity খারাপ, বা sort covered নয়। Sort field যোগ করুন বা index ক্রম বদলান।
5. Filter index ব্যবহার আটকাচ্ছে কি না দেখুন: anchor ছাড়া regex, `$ne`, `$nin`, আলাদা field-এ `$or`, `$where`, হিসাব করা expression।
6. Document আকার আর working set দেখুন। বড় array সহ বড় document ধীর read আর cache চাপ বানায়। শুধু দরকারি field project করুন।
7. Sort disk-এ spill করছে কি না দেখুন: index-supported sort নয় আর ডাটা বড়। Index দিন বা matched set কমান।
8. বদলের পরে আবার `explain` চালিয়ে তুলনা করুন। Production-আকারের ডাটায় টেস্ট করুন। তারপর slow query log আর latency দেখুন।
9. প্রতিরোধ: slow query logging, নতুন query-তে index review, code review checklist-এ query pattern।

![অ্যানিমেশন: প্রশ্ন ৯. Scenario: collection বাড়ার পরে MongoDB query ধীর। কীভাবে debug করবেন?](../images/anim-bn-sec-19-11.svg)

---

## প্রশ্ন ১০. Schema বদলালে MongoDB document নিরাপদে কীভাবে evolve করবেন?

**ছোট উত্তর:** Document version করুন আর code backward compatible রাখুন। পুরোনো আর নতুন আকার দুটোই পড়ুন, batch-এ background job দিয়ে migrate করুন, তারপর পুরোনো code সরান।

**বিস্তারিত:**
- `schemaVersion` field দিন। Reader পুরোনো version সামলায় আর বর্তমান আকারে normalize করে।
- Default সহ additive field পছন্দ করুন। জায়গায় নাম বা type বদলাবেন না।
- ছোট record-এ read/write-এ lazy migration; বড় collection-এ throttling সহ batch backfill।
- Backfill শুরুর পরে নতুন field-এ index বানান।
- Collection lock করা বা I/O spike করা বিশাল `updateMany` চালাবেন না। `_id` range-এ batch করে pause দিন।
- Progress দেখুন (পুরোনো version document-এর count) আর পুরোনো আকার শেষ হলে alert।
- ডাটার আগে code rollout করুন, আর ডাটা pass শেষ হলে তবেই পুরোনো fallback code সরান।

![অ্যানিমেশন: প্রশ্ন ১০. Schema বদলালে MongoDB document নিরাপদে কীভাবে evolve করবেন?](../images/anim-bn-sec-19-12.svg)

---

## প্রশ্ন ১১. Filter, projection, sort, limit সহ সহজ MongoDB query?

**ছোট উত্তর:** `find(filter, projection).sort().limit()`। Filter document বাছে। Projection field বাছে। Index filter আর sort field-এর সাথে মিললে sort সবচেয়ে ভালো কাজ করে।

**উদাহরণ:**
```js
const posts = await db.collection("posts")
  .find({ published: true }, { title: 1, slug: 1, _id: 0 })
  .sort({ createdAt: -1 })
  .limit(10)
  .toArray();
```

**বিস্তারিত:**
- একটি document-এ `findOne({ _id: ObjectId(id) })`।
- `_id` ডিফল্টে ফেরে। লুকাতে `_id: 0`।
- Filter + sort-এর জন্য এক compound index: `{ published: 1, createdAt: -1 }`।
- `$where` আর unanchored regex এড়ান। দুটোই ধীর আর অনিরাপদ হতে পারে।
- List endpoint-এ সবসময় `.limit()` দিন। বড় collection-এ গভীর `skip` নয়, cursor pagination।
- `find()` cursor দেয়। `await cursor.toArray()` সব ফল memory-তে নেয়।

![অ্যানিমেশন: প্রশ্ন ১১. Filter, projection, sort, limit সহ সহজ MongoDB query?](../images/anim-bn-sec-19-13.svg)

---

## প্রশ্ন ১২. `find` আর `findOne`-এর পার্থক্য, আর cursor কী?

**ছোট উত্তর:** `find` অনেক মিলে যাওয়া document-এর উপর cursor দেয়। `findOne` একটি document বা `null` দেয়। Cursor সব একসাথে না নিয়ে batch-এ server থেকে ফল আনে।

**উদাহরণ:**
```js
const cursor = db.collection("orders")
  .find({ userId })
  .batchSize(100);

for await (const order of cursor) {
  process(order);
}
```

**বিস্তারিত:**
- Cursor batch-এ পড়ে, তাই বড় result-এ memory কম থাকে।
- কোটি document-এ `find().toArray()` ডাকবেন না। সব লোড করে।
- `findOne(filter)` মানে `find(filter).limit(1)` আর প্রথম item।
- অব্যবহৃত cursor server-এ timeout হয়। Consume বা close করুন।
- `aggregate()`-ও cursor দেয়, তাই `for await` একইভাবে কাজ করে।
- `batchSize` প্রতি network round trip-এ document সংখ্যা ঠিক করে।

![অ্যানিমেশন: প্রশ্ন ১২. find আর findOne-এর পার্থক্য, আর cursor কী?](../images/anim-bn-sec-19-14.svg)

---

## প্রশ্ন ১৩. MongoDB-তে ObjectId কী?

**ছোট উত্তর:** MongoDB `_id` সাধারণত `ObjectId`, ১২ byte মান: ৪ byte timestamp, প্রতি process-এ random মান, আর ৩ byte counter। অনন্য, মোটামুটি creation time অনুযায়ী sort হয়, আর driver তৈরি করে।

**উদাহরণ:**
```js
const id = new ObjectId();
await db.collection("posts").findOne({ _id: id });
const post = await db.collection("posts").findOne({ _id: new ObjectId(req.params.id) });
```

**বিস্তারিত:**
- এটি secret token নয়। Timestamp আর অনুমানযোগ্য অংশ আছে, তাই auth token হিসেবে কখনো নয়।
- String-কে `ObjectId`-তে সাবধানে বদলান। খারাপ string throw করে। আগে `ObjectId.isValid`।
- ID `.equals()` দিয়ে তুলনা করুন বা string তুলনা করুন।
- `_id`-তে query ডিফল্ট index ব্যবহার করে।
- অনন্য ও স্থির হলে নিজের string `_id` (যেমন slug) দিতে পারেন।
- Access check ID পছন্দ থেকে আলাদা হতে হবে। ID অনুমানযোগ্য নয় বলে ভরসা করবেন না।

![অ্যানিমেশন: প্রশ্ন ১৩. MongoDB-তে ObjectId কী?](../images/anim-bn-sec-19-15.svg)

---

## প্রশ্ন ১৪. MongoDB-তে TTL index কী?

**ছোট উত্তর:** TTL index date field নির্দিষ্ট সেকেন্ডের চেয়ে পুরোনো হলে MongoDB document মুছে দেয়। Session, log, স্বল্প আয়ুর ডাটায় ব্যবহার করুন।

**উদাহরণ:**
```js
await db.collection("sessions").createIndex(
  { createdAt: 1 },
  { expireAfterSeconds: 3600 }
);
```

**বিস্তারিত:**
- Background task প্রায় প্রতি ৬০ সেকেন্ডে চলে। মুছে ফেলা সেকেন্ড-নিখুঁত নয়।
- Field অবশ্যই Date, বা Date-এর array হতে হবে। প্রতি field-এ একটি TTL index।
- আয়ু বদলাতে index আপডেট করুন। নতুন field-এ বদলাতে index drop করে আবার বানান।
- TTL removal related document-এ cascade করে না।
- তাৎক্ষণিক security revocation-এ TTL-এ ভরসা করবেন না। Query-তেও expiry দেখুন।
- Index date field-এ query-ও দ্রুত করে।

![অ্যানিমেশন: প্রশ্ন ১৪. MongoDB-তে TTL index কী?](../images/anim-bn-sec-19-16.svg)

---

## প্রশ্ন ১৫. `$set` দিয়ে update আর `replaceOne`-এর পার্থক্য?

**ছোট উত্তর:** `$set` সহ `updateOne` শুধু নাম দেওয়া field বদলায়। `replaceOne` `_id` ছাড়া পুরো document বদলায়। আংশিক update-এ `$set`। পুরো object বদলাতে চাইলেই replace।

**উদাহরণ:**
```js
await db.collection("posts").updateOne(
  { _id: id },
  { $set: { title: "New title" } }
);

await db.collection("posts").replaceOne({ _id: id }, fullDoc);
```

**বিস্তারিত:**
- `replaceOne` নতুন document-এ নেই এমন field মুছে দেয়। পুরোনো read ডাটা মুছতে পারে।
- `$set` একটি field যোগ বা বদলায়। `$unset` field মুছায়। `$inc` সংখ্যা atomic ভাবে বদলায়।
- `upsert`-এর সাথে `$setOnInsert` দিয়ে শুধু নতুন document তৈরিতে মান দিন।
- `"meta.views"`-এর মতো nested path পুরো object না বদলে আপডেট করুন।
- App code-এ read-modify-write-এর বদলে atomic operator দিয়ে lost update এড়ান।
- Update আকার app-এ validate করুন, যাতে client ভুল করে `role`-এর মতো field সেট না করে।

![অ্যানিমেশন: প্রশ্ন ১৫. $set দিয়ে update আর replaceOne-এর পার্থক্য?](../images/anim-bn-sec-19-17.svg)

---

## অতিরিক্ত প্রশ্ন ১: MongoDB-তে transaction কখন দরকার?

**ছোট উত্তর:** যখন একটি invariant একাধিক document জুড়ে (যেমন দুটি account-এর balance transfer)। এক document-এর atomic update (`$inc`, `findOneAndUpdate`) বেশিরভাগ ক্ষেত্রে যথেষ্ট।

**বিস্তারিত:**
- Transaction-এর সীমা: আয়ু (ডিফল্ট ৬০ সেকেন্ড), oplog আকার, lock contention।
- Transaction ছোট রাখুন; ভেতরে HTTP call বা ধীর কাজ নয়।
- Retry transient transaction error (TransientTransactionError)।
- যেখানে সম্ভব schema-কে এক document aggregate-এ সাজান, যাতে transaction কম লাগে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: MongoDB-তে transaction কখন দরকার?](../images/anim-bn-sec-19-18.svg)

---

## অতিরিক্ত প্রশ্ন ২: MongoDB-তে aggregation-এর `$lookup` ধীর কেন?

**ছোট উত্তর:** `$lookup` প্রতি input document-এ foreign collection-এ query চালায়। Joined collection-এ foreign field-এ index না থাকলে বা input বড় হলে ধীর হয়।

**বিস্তারিত:**
- Foreign field-এ index দিন।
- `$lookup`-এর আগে `$match` আর `$limit` দিয়ে input কমান।
- প্রায়ই লাগলে read path-এ ডাটা embed বা denormalize করুন।
- `$lookup`-এর সাথে pipeline ব্যবহার করে আরও filter করা যায়।
- `explain` দিয়ে দেখুন কত document examined।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: MongoDB-তে aggregation-এর $lookup ধীর কেন?](../images/anim-bn-sec-19-19.svg)

---

## অতিরিক্ত প্রশ্ন ৩: MongoDB write concern আর read preference কীভাবে বাছবেন?

**ছোট উত্তর:** গুরুত্বপূর্ণ ডাটায় `writeConcern: majority` আর `readConcern: majority` দিন। দ্রুত, কম গুরুত্বপূর্ণ ডাটায় `w: 1` ঠিক। Read secondary থেকে নেবেন শুধু যখন পুরোনো ডাটা গ্রহণযোগ্য।

**বিস্তারিত:**
- Payment/order: majority write + majority read + primary read।
- Analytics/feed: secondary read ঠিক, lag সহনীয়।
- Secondary read-এর পরে read-your-write দরকার হলে causal consistency session বা primary-তে পড়ুন।
- `j: true` দিয়ে crash-এ journal durability নিশ্চিত করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: MongoDB write concern আর read preference কীভাবে বাছবেন?](../images/anim-bn-sec-19-20.svg)

---

## Scenario প্রশ্ন

**"MongoDB query হঠাৎ ধীর, আগে ঠিক ছিল।"**
- `explain("executionStats")` দেখুন: COLLSCAN না IXSCAN।
- Collection বড় হয়েছে, index selectivity বা sort covered নয়।
- Filter-এ regex/`$ne`/`$or` index আটকাচ্ছে কি না দেখুন।

**"Document ১৬ MB সীমায় পৌঁছাচ্ছে।"**
- অসীম embedded array খুঁজুন।
- Child collection বা bucket pattern-এ সরান।
- পুরোনো embedded entry archive করুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-19-21.svg)

---

## দ্রুত রিভিশন: MongoDB/NoSQL-এর সেরা ১০ প্রশ্ন

1. Document বনাম relational: কখন কোনটি
2. Embed বনাম reference, অসীম array ফাঁদ
3. Compound index আর ESR নিয়ম
4. `explain()`: COLLSCAN বনাম IXSCAN, docs examined
5. Aggregation stage ক্রম, `$lookup` খরচ
6. Replica set, writeConcern majority, readConcern
7. Single document atomicity বনাম transaction
8. Sharding: shard key পছন্দ আর hot spot
9. Anti-pattern: injection, skip pagination, বেশি index
10. Integration test-এ আসল ডাটা আর আসল DB

![অ্যানিমেশন: দ্রুত রিভিশন: MongoDB/NoSQL-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-19-22.svg)
