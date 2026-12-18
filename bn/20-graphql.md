# ২০. GraphQL API (সিনিয়র রোল)

![GraphQL request flow](../images/graphql-flow.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): batching ছাড়া প্রতিটি post নিজের DB query চালায় (N+1)। DataLoader দিয়ে সব author id এক batched query-তে যায়।

![অ্যানিমেশন: GraphQL N+1 সমস্যা আর DataLoader batching](../images/anim-graphql-n1.svg)

## সহজ কথায়

- GraphQL client-কে এক request-এ ঠিক দরকারি field চাইতে দেয়।
- ένα endpoint query, mutation আর subscription সামলায়।
- Schema হলো contract। Client সেটি পড়ে type পায়।
- প্রতি field-এ resolver চলে। সহজ resolver N+1 query বানায়। DataLoader ব্যবহার করুন।
- Public GraphQL API-তে query depth আর complexity সীমিত করতে হবে। একটি query অনেক কিছু চাইতে পারে।
- Client-এর আলাদা ডাটা আকার দরকার হলে GraphQL। সহজ, ফাইল, বা cache-heavy API-তে REST।

**ফ্রি ভিডিও দেখুন:**
- [GraphQL explained in 100 seconds](https://www.youtube.com/results?search_query=graphql+explained+in+100+seconds)
- [GraphQL N+1 problem and DataLoader](https://www.youtube.com/results?search_query=graphql+n%2B1+dataloader+explained)
- [GraphQL security best practices](https://www.youtube.com/results?search_query=graphql+security+best+practices)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-20-1.svg)

---

## সহজ উদাহরণ: এক GraphQL query-তে post আর author

**ছোট উত্তর:** Schema ঠিক করে কী চাওয়া যায়। Resolver প্রতি field আনে, আর DataLoader author lookup batch করে, তাই N+1 সমস্যা হয় না।

**ধাপে ধাপে:**
1. Client `query { post(id: 1) { title author { name } } }` পাঠায়।
2. GraphQL query schema-র বিরুদ্ধে validate করে।
3. Post resolver id দিয়ে post load করে।
4. Author resolver DataLoader দিয়ে author id এক query-তে batch করে।
5. GraphQL client চাওয়া ঠিক JSON আকার দেয়।

```graphql
query {
  post(id: 1) {
    title
    author { name }
  }
}
```

![চলমান ফ্লো: GraphQL query validate, post resolve, author batch, response](../images/anim-bn-20.svg)

**কী হচ্ছে:** এক request-এ স্ক্রিনের দরকারি ঠিক field আসে।

**কেন হচ্ছে:** DataLoader এক tick-এ অনেক `author(id)` call জমায় আর এক query পাঠায়। Field-level resolver প্রতি field-এ auth check সম্ভব করে।

**ইন্টারভিউ টিপ:** বলুন, "Resolver field ধরে ধরে আনে। DataLoader N+1 থামায়।"

![অ্যানিমেশন: সহজ উদাহরণ: এক GraphQL query-তে post আর author](../images/anim-bn-sec-20-2.svg)

---

## প্রশ্ন ১. GraphQL বনাম REST: কখন কোনটি?

**ছোট উত্তর:** Client (web, mobile, partner)-এর আলাদা field আর nested ডাটা দরকার আর একটি typed schema চাইলে GraphQL। সহজ resource CRUD, বড় ফাইল upload, URL দিয়ে HTTP caching, আর অনেক client ইতিমধ্যে ডাকা public API-তে REST।

**বিস্তারিত:**
- **GraphQL জেতে কখন:**
  - Mobile অ্যাপ web app-এর চেয়ে হালকা payload চায়।
  - UI এক স্ক্রিনে কয়েক resource থেকে nested ডাটা দেখায় (dashboard)।
  - অনেক client আলাদা গতিতে evolve করে। নতুন endpoint ছাড়া দরকারি জিনিস চায়।
  - Typed contract আর introspective doc চান।
- **REST জেতে কখন:**
  - সহজ resource আর অনুমানযোগ্য endpoint।
  - HTTP cache ভালো কাজ করে (URL দিয়ে GET, CDN, ETag)। GraphQL সাধারণত POST, URL দিয়ে cache কঠিন।
  - বড় ফাইল upload/download। GraphQL এটার জন্য নয়।
  - টিম REST জানে আর API ছোট। GraphQL schema, tool, N+1 কাজ যোগ করে।
- **GraphQL খরচ:** query cost নিয়ন্ত্রণ, caching জটিলতা, DataLoader দিয়ে N+1, প্রতি field authorization, বেশি monitoring কাজ।
- সাধারণ pattern: edge/backend-for-frontend-এ GraphQL, internal service-এ REST বা gRPC।
- স্পষ্ট client দরকার ছাড়া কাজ করা REST API GraphQL-এ লিখবেন না।

![অ্যানিমেশন: প্রশ্ন ১. GraphQL বনাম REST: কখন কোনটি?](../images/anim-bn-sec-20-3.svg)

---

## প্রশ্ন ২. Schema, type, query, mutation আর resolver ব্যাখ্যা করুন।

**ছোট উত্তর:** Schema type আর client যে operation ডাকতে পারে তা তালিকা করে। Query ডাটা পড়ে, Mutation ডাটা বদলায়, Subscription update পাঠায়। প্রতি field-এর একটি resolver function ডাটা দেয়।

**বিস্তারিত:**
```graphql
type User {
  id: ID!
  email: String!
  posts(first: Int = 10, after: String): PostConnection!
}

type Post {
  id: ID!
  title: String!
  author: User!
}

type Query {
  user(id: ID!): User
  feed(limit: Int = 20): [Post!]!
}

type Mutation {
  createPost(input: CreatePostInput!): Post!
}

input CreatePostInput {
  title: String!
  body: String!
}
```
- `!` মানে non-null। Nullable field client-কে null সামলাতে বাধ্য করে। সবসময় থাকা field non-null করুন।
- **Resolver:** প্রতি field-এর function `(parent, args, context) => result` থাকতে পারে। Resolver না দিলে default parent object থেকে property পড়ে।
- `context` প্রতি request-এর ডাটা রাখে: user, request ID, loader, tracing।
- **Interface আর union:** `interface Node { id: ID! }` বা `union SearchResult = User | Post`। Client inline fragment দিয়ে type অনুযায়ী field বাছে।
- **Enum আর input type:** mutation argument-এ input type। অনেক আলগা argument নেবেন না।
- Schema-first বা code-first (GraphQL SDL বা code generator)। দুটোই চলে; schema version control-এ রাখুন আর API-র মতো review করুন।
- CI-তে introspection আর schema diff client ভাঙার আগে breaking change ধরে।

![অ্যানিমেশন: প্রশ্ন ২. Schema, type, query, mutation আর resolver ব্যাখ্যা করুন।](../images/anim-bn-sec-20-4.svg)

---

## প্রশ্ন ৩. GraphQL-এ N+1 সমস্যা কী, আর DataLoader কীভাবে ঠিক করে?

**ছোট উত্তর:** Query post-এর list চায়, প্রতিটি post তার author চায়। সহজ resolver প্রতি post-এ DB ডাকে: post-এর ১ query + author-এর N query। DataLoader author lookup এক request-এ batch করে আর ওই request-এর জন্য cache করে।

**বিস্তারিত:**
```js
// Naive: N+1
Post: {
  author: (post, _, ctx) => ctx.db.users.findById(post.authorId),
}

// DataLoader batches all authorId calls in one tick
const userLoader = new DataLoader(async (ids) => {
  const users = await db.users.findMany({ where: { id: { in: ids } } });
  const byId = new Map(users.map((u) => [u.id, u]));
  return ids.map((id) => byId.get(id) || null);
});

Post: {
  author: (post, _, ctx) => ctx.userLoader.load(post.authorId),
}
```
- DataLoader এক tick-এ করা call batch করে আর পুরো request-এর জন্য key দিয়ে cache করে। প্রতি request-এ নতুন loader; request জুড়ে শেয়ার করবেন না (ডাটা ফাঁসের ঝুঁকি)।
- প্রতি entity-তে একটি loader, `context`-এ বানান।
- `batchScheduleFn: queueMicrotask` বা next-tick ডিফল্ট। log/query count-এ batching যাচাই করুন।
- Next.js-এ Apollo/urql বা Relay; Python-এ `strawberry-django` বা `graphene` সাথে custom loader বা `aiodataloader`।
- N+1 টেস্ট করুন: nested query-র test-এ SQL query গুনুন। সর্বোচ্চ query count assertion দিন।
- Schema স্তরেও ঠিক করুন: pagination (`first`/`after`) ছাড়া গভীর nested list দেবেন না।

![অ্যানিমেশন: প্রশ্ন ৩. GraphQL-এ N+1 সমস্যা কী, আর DataLoader কীভাবে ঠিক করে?](../images/anim-bn-sec-20-5.svg)

---

## প্রশ্ন ৪. Mutation আর error কীভাবে ডিজাইন করবেন?

**ছোট উত্তর:** প্রতি mutation-এ একটি input type। Input validate করুন। বদলানো object আর পরিষ্কার error আকার ফেরত দিন। Business error-এ HTTP status code নয়; GraphQL `errors` array এবং/অথবা typed payload field ব্যবহার করে। Retry সম্ভব হলে mutation idempotent করুন।

**বিস্তারিত:**
- Input type + payload type:
```graphql
type CreatePostPayload {
  post: Post
  errors: [UserError!]!
}
type UserError { field: String, message: String! }
```
- দুই রীতি:
  - `extensions.code` সহ `GraphQLError` throw করুন (যেমন `BAD_USER_INPUT`, `FORBIDDEN`, `NOT_FOUND`)। সহজ, standard tool-এ চলে।
  - প্রত্যাশিত user error (form validation)-এ typed `errors` সহ payload। Form-এ দারুণ; client field সামলায়।
- Auth ব্যর্থতা আর validation error আলাদা রাখুন। Auth error প্রায়ই উপরে (`UNAUTHENTICATED`) দেখাতে হয়।
- Client-কে stack trace বা DB error দেবেন না। Request ID সহ log করুন; generic message আর code দিন।
- Batching-এ alias আর variable: client এক request-এ কয়েকটি mutation পাঠাতে পারে। দরকার হলে code-এ পরপর চালান বা একটি mutation input list। ক্রম নিশ্চিত নয়।
- Mutation POST ব্যবহার করে। Cache করবেন না।
- Client update: বদলানো entity আর তার ID ফেরত দিন, যাতে cache ঠিক normalize করে (Apollo/Relay `id` + `__typename` দিয়ে cache করে)।
- User আর action অনুযায়ী mutation rate limit করুন। GraphQL ফ্রি per-endpoint limit দেয় না।

![অ্যানিমেশন: প্রশ্ন ৪. Mutation আর error কীভাবে ডিজাইন করবেন?](../images/anim-bn-sec-20-6.svg)

---

## প্রশ্ন ৫. GraphQL-এ authorization কীভাবে করবেন?

**ছোট উত্তর:** Request-এ একবার context-এ authenticate করুন। প্রতিটি field বা object resolver-এ সার্ভারে authorize করুন। Client-এর field লুকানোর উপর ভরসা করবেন না। Schema query করতে পারা ইউজার resolver না আটকালে যেকোনো field চাইতে পারে।

**বিস্তারিত:**
- AuthN: context তৈরির সময় token parse করুন। ভুল token বাতিল করুন।
- প্রতি object AuthZ: প্রতিটি resolver ownership বা role দেখে (`ctx.user` এই post পড়তে পারে, tenant মেলে)। নিয়ম helper-এ কেন্দ্রীভূত করুন, যাতে টেস্টযোগ্য।
- **Field-level auth:** `email` owner আর admin দেখে, অন্য ইউজারের কাছে লুকায়। Resolver বা middleware null বা error দেয়।
- **Introspection:** internal API-তে production-এ বন্ধ করা যায়, কিন্তু সেটি security নয়। Client অনুমান করেও পাঠাতে পারে।
- **Query cost limit:** দূষিত client দামি nested query পাঠায়। দিন:
  - Max depth (যেমন ১০)।
  - Max complexity score (field weight, list multiplier)।
  - Max alias, max page size।
  - প্রতি request আর resolver timeout।
  - বিশ্বস্ত client-এ persistent query/allowlist (Apollo persisted query)।
- List field-এ pagination বাধ্যতামূলক। অসীম array নয়।
- User/IP আর operation cost অনুযায়ী rate limit।
- Dangerosus feature বন্ধ বা সুরক্ষিত করুন: batching limit, query param থেকে যেকোনো query নয়, production-এ GraphiQL নয়।
- Operation name, query hash, user, duration, error log করুন। সংবেদনশীল variable সহ পূর্ণ query text log করবেন না।

![অ্যানিমেশন: প্রশ্ন ৫. GraphQL-এ authorization কীভাবে করবেন?](../images/anim-bn-sec-20-7.svg)

---

## প্রশ্ন ৬. GraphQL pagination, caching আর subscription ব্যাখ্যা করুন।

**ছোট উত্তর:** List-এ cursor pagination (`first`/`after` সাথে `Connection`/`Edge` আকার)। Caching REST-এর চেয়ে কঠিন; client-এ (normalized cache), server-এ (per-field, per-request, আর persisted query সহ response cache)। Subscription WebSocket দিয়ে update পাঠায়; শুধু real-time feature-এ, আর pub/sub backend দিয়ে scale করুন।

**বিস্তারিত:**
- **Relay connection spec:**
```graphql
type PostConnection {
  edges: [PostEdge!]!
  pageInfo: PageInfo!
}
type PostEdge { node: Post!, cursor: String! }
type PageInfo { hasNextPage: Boolean!, endCursor: String }
```
  Cursor স্থির key (যেমন `created_at` + `id`-র base64), offset নয়। Keyset pagination গভীর page-এ দ্রুত।
- **Client cache:** Apollo/urql/Relay `id` আর `__typename` দিয়ে normalize করে। Mutation-এ নতুন entity ফেরত দিতে হবে, যাতে cache আপডেট হয়।
- **HTTP caching:** CDN ডিফল্টে POST cache করে না। Hash দিয়ে GET-এ বদলানো persisted query CDN caching দেয়। User/tenant/query hash দিয়ে server-side response caching সীমার সাথে চলে।
- **Server cache:** per-request DataLoader cache; গরম resolver-এ শেয়ার করা Redis cache, সঠিক key-তে tenant/user সহ।
- **Subscription:** WebSocket transport (`graphql-ws`)। Resolver pub/sub topic-এ subscribe করে। Instance জুড়ে fan out-এ Redis pub/sub, Kafka, বা managed service। Connection-এ আর প্রতি topic-এ auth। Reconnect আর হারানো message সামলান (resubscribe + refetch)।
- Subscription queue-র বিকল্প নয়। "পরে email পাঠাও"-তে background job।

![অ্যানিমেশন: প্রশ্ন ৬. GraphQL pagination, caching আর subscription ব্যাখ্যা করুন।](../images/anim-bn-sec-20-8.svg)

---

## প্রশ্ন ৭. Production GraphQL-এ কোন tool আর pattern সাহায্য করে?

**ছোট উত্তর:** CI-তে schema check, persisted query, depth/complexity limit, operation name সহ tracing, hash সহ query log, আর অনেক service থাকলে gateway। Tracing দিয়ে ধীর resolver আর N+1 দেখুন।

**বিস্তারিত:**
- **Schema management:** CI-তে breaking change check (`graphql-inspector`, Apollo schema check)। দরকার হলেই version করুন। সরানোর আগে `@deprecated` দিন।
- **Persisted query:** client hash পাঠায়, server সংরক্ষিত query খোঁজে। Bandwidth বাঁচে, যেকোনো query আটকায়, CDN GET caching চালু করে।
- **Tracing:** প্রতি resolver-এ OpenTelemetry span; ধীর resolver আর DB query trace করুন। Operation name, hash, duration, error code, user ID (PII নয়) log করুন। শুধু overall নয়, প্রতি operation-এ p95/p99 দেখুন।
- **Federation/gateway:** domain অনুযায়ী schema ভাগ করুন (`users`, `orders`) আর এক graph-এ মেলান। জটিলতা বাড়ে: cross-service call সাবধানে, আর authorization service-এ হতে হবে।
- Apollo Router, Yoga, Hasura, Strawberry, Graphene, gqlgen, graphql-java, Hot Chocolate অনেক stack ঢেকে দেয়। Server runtime নিজে বানাবেন না।
- **Health:** liveness-এ সহজ `__typename` query। Readiness DB dependency দেখে।
- **Deploy:** GraphQL stateless; instance horizontal scale করুন। Subscription-এ sticky বা শেয়ার করা pub/sub।
- Performance প্রধানত database access আর resolver সংখ্যায়। শুধু GraphQL সময় নয়, SQL মাপুন।

![অ্যানিমেশন: প্রশ্ন ৭. Production GraphQL-এ কোন tool আর pattern সাহায্য করে?](../images/anim-bn-sec-20-9.svg)

---

## প্রশ্ন ৮. Scenario: N+1-এর কারণে GraphQL query ধীর। কীভাবে খুঁজে ঠিক করবেন?

**উত্তরের গঠন:**
1. ধীর operation trace খুঁজুন। Operation name আর নমুনা query দেখুন। Trace-এ DB call গুনুন: "get users" ১০০ বার আসা সংকেত।
2. পথ চিহ্নিত করুন: nested field বা object list যা প্রতি item-এ সম্পর্কিত entity resolve করে।
3. ওই entity-র জন্য প্রতি request-এ DataLoader যোগ করুন। এক `IN` query দিয়ে ID batch করুন, ফল input ক্রমে মেলান।
4. Loader প্রতি request-এ context-এ তৈরি হচ্ছে কি না নিশ্চিত করুন।
5. List field paginate করুন, page size সীমিত করুন (`first` সর্বোচ্চ ১০০)।
6. Over-fetching দেখুন: query-র দরকারি field select করুন। Projection বা ORM hint।
7. একই query দিয়ে আবার মাপুন। ওই query-র সর্বোচ্চ SQL query count assert করা regression test দিন।
8. Guardrail দিন: query complexity limit আর per-request timeout।

![অ্যানিমেশন: প্রশ্ন ৮. Scenario: N+1-এর কারণে GraphQL query ধীর। কীভাবে খুঁজে ঠিক করবেন?](../images/anim-bn-sec-20-10.svg)

---

## প্রশ্ন ৯. Scenario: নতুন mobile API-তে GraphQL ব্যবহার করব? কী জিজ্ঞাসা করবেন?

**উত্তরের গঠন:**
1. Client-এর দরকার জিজ্ঞাসা করুন: কত স্ক্রিন ডাটা শেয়ার করে, payload আকার সীমা, কত client টিম।
2. Query pattern: nested ডাটা (GraphQL সাহায্য করে), সহজ CRUD (REST ঠিক), file upload (REST), CDN caching দরকার (REST জেতে)।
3. টিমের দক্ষতা আর tool: schema check, DataLoader, persisted query, tracing চালাতে পারবে?
4. Auth model: per-field নিয়ম? multi-tenant? দুটোতেই কাজটা এক, কিন্তু GraphQL-এ org-wide check সহজ হতে পারে।
5. Performance budget: mobile নেটওয়ার্ক, প্রতি স্ক্রিনে field সংখ্যা। ভালো payload এখানে লাভ করে।
6. Internal service থাকলে "REST/gRPC service-এর উপর GraphQL BFF" বাছুন।
7. একটি feature দিয়ে pilot করুন, payload আকার, latency আর developer সময় মাপুন, তারপর সিদ্ধান্ত।

![অ্যানিমেশন: প্রশ্ন ৯. Scenario: নতুন mobile API-তে GraphQL ব্যবহার করব? কী জিজ্ঞাসা করবেন?](../images/anim-bn-sec-20-11.svg)

---

## প্রশ্ন ১০. Client না ভাঙিয়ে GraphQL schema কীভাবে version আর evolve করবেন?

**ছোট উত্তর:** Additive পরিবর্তন পছন্দ করুন। নতুন field আর type যোগ করুন, পুরোনো field `@deprecated` করুন, field ব্যবহার ট্র্যাক করুন, আর কোনো পরিচিত client ব্যবহার না করলে তবেই field সরান। জায়গায় নাম বা type বদলাবেন না।

**বিস্তারিত:**
- GraphQL-এ URL version নেই। এক schema সব client-কে দেয়, তাই breaking change সবাইকে একসাথে লাগে।
- আগে optional argument আর nullable field যোগ করুন। পরে field non-null করা breaking change।
- পুরোনো field `@deprecated(reason: "Use ...")` দিন আর migration window-এ চালু রাখুন।
- সরানোর আগে client অনুযায়ী field ব্যবহার মাপুন (operation name, app version)।
- CI-তে schema check (schema diff) দিয়ে অনুমোদন ছাড়া breaking change fail করুন।
- বড় বদলে নতুন type বা নতুন root query field দিন, client সেখানে যাক।
- Changelog-এ বদল document করুন আর mobile টিমকে সময় দিন: app store release ধীর।

![অ্যানিমেশন: প্রশ্ন ১০. Client না ভাঙিয়ে GraphQL schema কীভাবে version আর evolve করবেন?](../images/anim-bn-sec-20-12.svg)

---

## প্রশ্ন ১১. GraphQL API কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Schema-তে আসল query আর mutation পাঠান, `data` আর `errors` দুটোই assert করুন। Resolved আকার, auth, validation error, N+1 আচরণ টেস্ট করুন। শুধু আলাদা resolver নয়, API দিয়ে টেস্ট করুন।

**উদাহরণ:**
```js
const res = await request(app).post("/graphql").send({
  query: `query { post(id: "1") { title author { name } } }`,
});

expect(res.body.errors).toBeUndefined();
expect(res.body.data.post.title).toBe("Hello");
```

**বিস্তারিত:**
- GraphQL error প্রায়ই HTTP `200` সাথে `errors` array দেয়। সবসময় `errors` দেখুন।
- আসল schema আর test database-এ টেস্ট চালান। শুধু external API mock করুন।
- Field-level auth টেস্ট: ইউজার অন্য ইউজারের private field পড়তে পারবে না।
- ভুল field, ভুল argument, depth/cost limit টেস্ট করুন।
- N+1 ঝুঁকি থাকলে DataLoader এক query-তে batch করছে কি না assert করুন।
- Server persisted query চালু থাকলে production test-এ সেগুলো ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ১১. GraphQL API কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-20-13.svg)

---

## প্রশ্ন ১২. GraphQL introspection কী, production-এ চালু করবেন?

**ছোট উত্তর:** Introspection built-in query যা schema তালিকা করে: type, field, argument। এটি GraphiQL আর code generation চালায়। আক্রমণকারীকেও API পৃষ্ঠতল দেখায়, তাই audience অনুযায়ী সিদ্ধান্ত নিন আর সুরক্ষিত করুন।

**উদাহরণ:**
```graphql
query {
  __schema { types { name } }
}
```

**বিস্তারিত:**
- Public production API-তে পূর্ণ introspection বন্ধ করুন, বা শুধু auth-এর পেছনে।
- Introspection security নয়। প্রতিটি field-এ তখনো authorization check লাগে।
- Code generator-এ schema দরকার। CI-তে সংরক্ষিত schema ফাইল থেকে চালান।
- Introspection চালু বা বন্ধ যাই হোক, depth আর cost limit server রক্ষা করে।
- ধীর বা বিশাল query log করুন আর timeout দিন।
- কিছু টিম introspection চালু রাখে, যাতে client explore করতে পারে। সেটি business সিদ্ধান্ত।

![অ্যানিমেশন: প্রশ্ন ১২. GraphQL introspection কী, production-এ চালু করবেন?](../images/anim-bn-sec-20-14.svg)

---

## প্রশ্ন ১৩. GraphQL fragment কী?

**ছোট উত্তর:** Fragment পুনর্ব্যবহারযোগ্য field সেট। `fragment Name on Type` দিয়ে বানান আর `...Name` দিয়ে ব্যবহার করুন। Query আর mutation থেকে বারবার field কমায়।

**উদাহরণ:**
```graphql
fragment UserFields on User {
  id
  name
  email
}

query GetPost {
  post(id: 1) {
    title
    author { ...UserFields }
  }
}
```

**বিস্তারিত:**
- Fragment মিলে যাওয়া type-এ ব্যবহার করতে হবে। Server mismatch বাতিল করে।
- Fragment অন্য fragment রাখতে পারে। Cycle দেখুন।
- Inline fragment union বা interface member-এর field বাছে: `... on Admin { role }`।
- Client fragment-কে ব্যবহার করা component-এর পাশে রাখতে পারে।
- Fragment authorization বাইপাস করে না। Server প্রতিটি field দেখে।
- এক বিশাল fragment সব জায়গায় ছড়াবেন না। স্ক্রিনের অদরকারি field আনবে।

![অ্যানিমেশন: প্রশ্ন ১৩. GraphQL fragment কী?](../images/anim-bn-sec-20-15.svg)

---

## প্রশ্ন ১৪. GraphQL-এ variable কী?

**ছোট উত্তর:** Variable query text থেকে আলাদা মান পাঠায়। Query-তে `$id: ID!` ঘোষণা করুন, argument-এ ব্যবহার করুন, JSON request-এ `variables` পাঠান। এতে string বানানো এড়ায় আর server query document cache করতে পারে।

**উদাহরণ:**
```graphql
query GetPost($id: ID!) {
  post(id: $id) { title }
}
```
```json
{
  "query": "query GetPost($id: ID!){ post(id: $id){ title } }",
  "variables": { "id": "1" }
}
```

**বিস্তারিত:**
- `!` মানে variable বাধ্যতামূলক। মান না থাকলে validation ব্যর্থ।
- Schema প্রতিটি variable value-র type দেখে।
- ঐচ্ছিক input-এ default: `$limit: Int = 10`।
- Variable হাতে query string-এ জুড়বেন না। variables object-এ পাঠান।
- Variable persisted query আর query allowlist-এর সাথে ভালো মেলে।
- Resolver-এ variable value-তেও স্বাভাবিক auth আর business check লাগে।

![অ্যানিমেশন: প্রশ্ন ১৪. GraphQL-এ variable কী?](../images/anim-bn-sec-20-16.svg)

---

## প্রশ্ন ১৫. GraphQL-এ file upload কীভাবে করবেন?

**ছোট উত্তর:** GraphQL-এ built-in file type নেই। সাধারণ বিকল্প আলাদা HTTP upload endpoint, বা `Upload` scalar সহ multipart GraphQL upload spec। Presigned object storage URL প্রায়ই সবচেয়ে সহজ আর নিরাপদ।

**উদাহরণ:** Client REST endpoint থেকে presigned S3 URL চায়। ফাইল সরাসরি S3-তে upload করে। তারপর key দিয়ে GraphQL mutation `createPost(input: { imageKey: "uploads/abc.jpg" })` ডাকে।

**বিস্তারিত:**
- আলাদা endpoint বা presigned URL বড় ফাইল GraphQL parser-এ পাঠানো এড়ায়।
- Presigned URL দেওয়ার আগে auth দেখুন।
- শুধু filename নয়, কনটেন্ট দিয়ে size আর type দেখুন।
- Upload আলাদা rate limit করুন। Field cost limit ফাইলের byte গোনে না।
- পরে mutation ব্যর্থ হলে orphan ফাইল মুছুন।
- Client-এর দরকারি metadata দিন, internal storage path নয়।

![অ্যানিমেশন: প্রশ্ন ১৫. GraphQL-এ file upload কীভাবে করবেন?](../images/anim-bn-sec-20-17.svg)

---

## অতিরিক্ত প্রশ্ন ১: GraphQL query complexity কীভাবে হিসাব করবেন?

**ছোট উত্তর:** প্রতিটি field-তে weight দিন, list field-এ `first`/`limit` দিয়ে গুণ করুন, আর সব যোগ করুন। নির্দিষ্ট সীমার বেশি হলে query বাতিল করুন। Depth সীমাও দিন।

**বিস্তারিত:**
- সহজ depth limit শুধু nesting গোনে; বড় list দিয়ে দামি query আটকায় না।
- Complexity calculation-এ argument (page size) গুণক হিসেবে দিন।
- `graphql-cost-analysis` বা framework-এর built-in limit ব্যবহার করুন।
- Auth-ধারী user-কে বেশি limit, anonymous-কে কম।
- Limit ছাড়ালে পরিষ্কার error (`QUERY_TOO_COMPLEX`) দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: GraphQL query complexity কীভাবে হিসাব করবেন?](../images/anim-bn-sec-20-18.svg)

---

## অতিরিক্ত প্রশ্ন ২: GraphQL-এ caching কেন কঠিন?

**ছোট উত্তর:** এক URL-এ সব query POSTBody-তে যায়, তাই HTTP/CDN cache সহজে হয় না। GraphQL-এ field-level cache আর client normalized cache দরকার। Persisted query-কে GET-এ বদলে CDN cache করা যায়।

**বিস্তারিত:**
- Server-এ per-request DataLoader cache, গরম field-এ Redis cache (tenant/user key সহ)।
- Client-এ Apollo/Relay/urql normalized cache।
- Mutation-এর পরে cache update/invalidate করুন।
- Persisted query hash দিয়ে GET + `Cache-Control` দিলে CDN কাজ করে।
- User-specific response কখনো shared cache-এ নয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: GraphQL-এ caching কেন কঠিন?](../images/anim-bn-sec-20-19.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Subscription কখন ব্যবহার করবেন, কখন নয়?

**ছোট উত্তর:** লাইভ chat, dashboard, notification, collaborative editing-এ subscription মানায়। সাধারণ CRUD বা "পরে কাজ করো"-তে queue/job ভালো। Subscription scale করতে pub/sub backend আর connection management দরকার।

**বিস্তারিত:**
- WebSocket connection-এ auth আর প্রতি topic authorization।
- Reconnect হলে missed message-এর জন্য refetch।
- Instance জুড়ে fan out-এ Redis pub/sub বা Kafka।
- অনেক connection-এ memory আর idle timeout সামলান।
- Queue durable; subscription তাৎক্ষণিক কিন্তু delivery নিশ্চয়তা কম।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Subscription কখন ব্যবহার করবেন, কখন নয়?](../images/anim-bn-sec-20-20.svg)

---

## Scenario প্রশ্ন

**"এক GraphQL query-তে সার্ভার OOM হচ্ছে।"**
- Depth আর complexity limit নেই কি না দেখুন।
- Recursive fragment/query cyclic relation (user → friends → user)।
- Alias দিয়ে একই দামি field হাজারবার চাওয়া।
- Limit, timeout আর persisted query দিয়ে আটকান।

**"Nested query-তে ৫০০ DB query যাচ্ছে।"**
- N+1: প্রতি item-এ related entity resolve হচ্ছে।
- DataLoader যোগ করুন, per-request context-এ।
- Query count test দিয়ে regression আটকান।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-20-21.svg)

---

## দ্রুত রিভিশন: GraphQL-এর সেরা ১০ প্রশ্ন

1. GraphQL বনাম REST trade-off
2. Schema, type, query, mutation, resolver
3. N+1 সমস্যা আর প্রতি request-এ DataLoader
4. Input type আর error আকার সহ mutation
5. Field-level authorization আর object ownership
6. Depth, complexity আর pagination limit
7. Connection দিয়ে cursor pagination
8. Caching: client normalized cache, persisted query
9. WebSocket-এ pub/sub সহ subscription
10. CI-তে schema check আর operation tracing

![অ্যানিমেশন: দ্রুত রিভিশন: GraphQL-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-20-22.svg)
