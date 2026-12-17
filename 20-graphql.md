# 20. GraphQL APIs for Senior Roles

![GraphQL request flow](images/graphql-flow.png)

**Animation** (it loops by itself): without batching, each post makes its own DB query (N+1). With DataLoader, all author ids go in one batched query.

![Animated: GraphQL N+1 problem and DataLoader batching](images/anim-graphql-n1.svg)

## In simple words

- GraphQL lets the client ask for exactly the fields it needs in one request.
- One endpoint handles queries, mutations, and subscriptions.
- The schema is the contract. Clients can read it and get types.
- Resolvers run for each field. Naive resolvers cause N+1 queries. Use DataLoader.
- A public GraphQL API must limit query depth and complexity. One query can ask for a lot.
- Use GraphQL when clients need different shapes of data. Use REST for simple, file, or cache-heavy APIs.

**Watch free videos:**
- [GraphQL explained in 100 seconds](https://www.youtube.com/results?search_query=graphql+explained+in+100+seconds)
- [GraphQL N+1 problem and DataLoader](https://www.youtube.com/results?search_query=graphql+n%2B1+dataloader+explained)
- [GraphQL security best practices](https://www.youtube.com/results?search_query=graphql+security+best+practices)

![Animated: In simple words](images/anim-sec-20-1.svg)

---

## Easy example: One GraphQL query gets a post and its author

**Short answer:** The schema defines what can be asked. Resolvers fetch each field, and DataLoader batches author lookups so there is no N+1 problem.

**Step-by-step flow:**
1. Client sends `query { post(id: 1) { title author { name } } }`.
2. GraphQL validates the query against the schema.
3. The post resolver loads the post by id.
4. The author resolver uses DataLoader to batch author ids into one query.
5. GraphQL returns the exact JSON shape the client asked for.

```graphql
query {
  post(id: 1) {
    title
    author { name }
  }
}
```

![Animated flow: validate a GraphQL query, resolve post, batch authors, response](images/anim-easy-20.svg)

**Why it works:**
- One request gets exactly the fields the screen needs.
- DataLoader collects many `author(id)` calls in one tick and sends one query.
- Field-level resolvers make auth checks possible on each field.
- In an interview: "Resolvers fetch field by field. DataLoader stops N+1."

![Animated: Easy example: One GraphQL query gets a post and its author](images/anim-sec-20-15.svg)

---

## Q1. GraphQL vs REST: when do you pick which?

**Short answer:** GraphQL is good when clients (web, mobile, partners) need different fields and nested data, and you want one typed schema. REST is good for simple resource CRUD, large file uploads, HTTP caching by URL, and public APIs that many clients already call.

**Deep dive:**
- **GraphQL wins when:**
  - Mobile apps need lighter payloads than the web app.
  - The UI shows nested data from several resources on one screen (dashboard).
  - Many clients evolve at different speeds. They ask for what they need without new endpoints.
  - You want a typed contract and introspective docs.
- **REST wins when:**
  - Simple resources and predictable endpoints.
  - HTTP cache works well (GET by URL, CDN, ETags). GraphQL is usually POST and hard to cache by URL.
  - Large file upload/download. GraphQL is not designed for that.
  - The team knows REST and the API is small. GraphQL adds schema, tools, and N+1 work.
- **GraphQL costs:** query cost control, caching complexity, N+1 handling with DataLoader, authorization per field, more monitoring work.
- One common pattern: GraphQL on the edge/backend-for-frontend, REST or gRPC between internal services.
- Do not rewrite a working REST API to GraphQL without a clear client need.

![Animated: Q1. GraphQL vs REST: when do you pick which?](images/anim-sec-20-2.svg)

---

## Q2. Explain schema, types, queries, mutations, and resolvers.

**Short answer:** The schema lists types and the operations a client can call. Query reads data, Mutation changes data, Subscription pushes updates. Each field has a resolver function that returns the data.

**Deep dive:**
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
- `!` means non-null. Nullable fields force the client to handle null. Make fields non-null when they are always present.
- **Resolvers:** each field may have a function `(parent, args, context) => result`. If no resolver is defined, the default reads the property from the parent object.
- `context` holds per-request data: user, request ID, loaders, tracing.
- **Interfaces and unions:** `interface Node { id: ID! }` or `union SearchResult = User | Post`. Clients use inline fragments to pick fields per type.
- **Enums and input types:** use input types for mutation arguments. Do not take many loose arguments.
- Schema-first or code-first (GraphQL SDL or code generators). Both work; keep the schema in version control and reviewed like an API.
- Introspection and schema diffing in CI catch breaking changes before clients break.

![Animated: Q2. Explain schema, types, queries, mutations, and resolvers.](images/anim-sec-20-3.svg)

---

## Q3. What is the N+1 problem in GraphQL, and how does DataLoader fix it?

**Short answer:** A query asks for a list of posts, and each post asks for its author. The naive resolver calls the DB once per post: 1 query for posts + N queries for authors. DataLoader batches the author lookups in one request and caches them for that request.

**Deep dive:**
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
- DataLoader batches calls made in the same tick and caches by key for the whole request. Create a new loader per request; never share across requests (data leak risk).
- Use one loader per entity, created in `context`.
- `batchScheduleFn: queueMicrotask` or next-tick is default. Verify the batching in logs/query count.
- Next.js with Apollo/urql or Relay; in Python use `strawberry-django` or `graphene` with custom loaders or `aiodataloader`.
- Test the N+1: count SQL queries in a test for a nested query. Set a max query count assertion.
- Also fix at the schema level: do not offer deeply nested lists without pagination (`first`/`after`).

![Animated: Q3. What is the N+1 problem in GraphQL, and how does DataLoader fix it?](images/anim-sec-20-4.svg)

---

## Q4. How do you design mutations and errors?

**Short answer:** Use one input type per mutation. Validate input. Return the changed object and a clear error shape. Do not use HTTP status codes for business errors; GraphQL uses the `errors` array and/or typed payload fields. Make mutations idempotent where retries are possible.

**Deep dive:**
- Input type + payload type:
```graphql
type CreatePostPayload {
  post: Post
  errors: [UserError!]!
}
type UserError { field: String, message: String! }
```
- Two styles:
  - Throw a `GraphQLError` with `extensions.code` (e.g. `BAD_USER_INPUT`, `FORBIDDEN`, `NOT_FOUND`). Simple, works with standard tooling.
  - Payload with typed `errors` for expected user errors (form validation). Great for forms; clients handle fields.
- Keep auth failures distinct from validation errors. Auth errors often need to surface at the top level (`UNAUTHENTICATED`).
- Do not leak stack traces or DB errors to clients. Log them with a request ID; return a generic message and code.
- Use aliases and variables for batching: a client can send multiple mutations in one request. If you must, run them sequentially in code or use a single mutation input list. Order is not guaranteed.
- Mutations use POST. Do not cache them.
- Client-side updates: return the changed entity and its ID so caches normalize correctly (Apollo/Relay cache by `id` + `__typename`).
- Rate limit mutations by user and action. GraphQL does not give you free per-endpoint limits.

![Animated: Q4. How do you design mutations and errors?](images/anim-sec-20-5.svg)

---

## Q5. How do you handle authorization in GraphQL?

**Short answer:** Authenticate once per request in the context. Authorize every field or object resolver, on the server. Do not rely on the client hiding fields. A user who can query the schema can ask for any field unless a resolver blocks it.

**Deep dive:**
- AuthN: parse the token in context creation. Reject invalid tokens.
- AuthZ per object: each resolver checks ownership or role (`ctx.user` can read this post, tenant matches). Centralize the rule in a helper so it is testable.
- **Field-level auth:** `email` is visible to the owner and admins, hidden for other users. A resolver or middleware returns null or an error.
- **Introspection:** can be disabled in production for internal APIs, but it is not security. Clients can still send guesses.
- **Query cost limits:** malicious clients send expensive nested queries. Set:
  - Max depth (e.g. 10).
  - Max complexity score (field weights, list multiplier).
  - Max aliases, max page size.
  - Timeout per request and per resolver.
  - Persistent queries/allowlist for trusted clients (Apollo persisted queries).
- Pagination is mandatory on list fields. No unbounded arrays.
- Rate limiting by user/IP and by operation cost.
- Disable or protect dangerous features: batching limits, no arbitrary query from query params, no GraphiQL in production.
- Log operation name, query hash, user, duration, errors. Do not log full query text with sensitive variables.

![Animated: Q5. How do you handle authorization in GraphQL?](images/anim-sec-20-6.svg)

---

## Q6. Explain GraphQL pagination, caching, and subscriptions.

**Short answer:** Use cursor pagination (`first`/`after` with a `Connection`/`Edge` shape) for lists. Caching is harder than REST; cache in the client (normalized cache) and on the server (per-field, per-request, and response cache with persisted queries). Subscriptions push updates over WebSockets; use them only for real-time features, and scale them with a pub/sub backend.

**Deep dive:**
- **Relay connection spec:**
```graphql
type PostConnection {
  edges: [PostEdge!]!
  pageInfo: PageInfo!
}
type PostEdge { node: Post!, cursor: String! }
type PageInfo { hasNextPage: Boolean!, endCursor: String }
```
  Cursors are stable keys (e.g. base64 of `created_at` + `id`), not offsets. Keyset pagination is fast on deep pages.
- **Client cache:** Apollo/urql/Relay normalize by `id` and `__typename`. Mutations must return the new entity so the cache updates.
- **HTTP caching:** POST is not cached by CDNs by default. Persisted queries turned into GET with a hash allow CDN caching. Server-side response caching keyed by user/tenant/query hash works with limits.
- **Server cache:** per-request DataLoader cache; shared Redis cache for hot resolvers, with correct keys that include tenant/user.
- **Subscriptions:** WebSocket transport (`graphql-ws`). Resolvers subscribe to a pub/sub topic. Use Redis pub/sub, Kafka, or a managed service to fan out across instances. Add auth on connection and per topic. Handle reconnect and missed messages (resubscribe + refetch).
- Subscriptions are not a replacement for a queue. For "send email later", use a background job.

![Animated: Q6. Explain GraphQL pagination, caching, and subscriptions.](images/anim-sec-20-7.svg)

---

## Q7. What tools and patterns help in production GraphQL?

**Short answer:** Schema checks in CI, persisted queries, depth/complexity limits, request tracing with operation names, query logs with hashes, and a gateway when you have many services. Use tracing to see slow resolvers and N+1.

**Deep dive:**
- **Schema management:** check breaking changes in CI (`graphql-inspector`, Apollo schema checks). Version only when you must. Add deprecation (`@deprecated`) before removal.
- **Persisted queries:** clients send a hash, server looks up the stored query. Saves bandwidth, blocks arbitrary queries, enables CDN GET caching.
- **Tracing:** OpenTelemetry spans per resolver; trace slow resolvers and DB queries. Log operation name, hash, duration, error code, user ID (no PII). Watch p95/p99 per operation, not just overall.
- **Federation/gateway:** split schema by domain (`users`, `orders`) and compose into one graph. Adds complexity: cross-service calls need care, and authorization must be enforced at the services.
- Apollo Router, Yoga, Hasura, Strawberry, Graphene, gqlgen, graphql-java, Hot Chocolate cover many stacks. Do not build the server runtime yourself.
- **Health:** a simple `__typename` query for liveness. Readiness checks the DB dependency.
- **Deploy:** GraphQL is stateless; scale instances horizontally. Subscriptions need sticky or shared pub/sub.
- Performance is dominated by database access and resolver count. Measure SQL, not just GraphQL time.

![Animated: Q7. What tools and patterns help in production GraphQL?](images/anim-sec-20-8.svg)

---

## Q8. Scenario: a GraphQL query is slow because of N+1. How do you find and fix it?

**Answer structure:**
1. Find the slow operation trace. Look at operation name and sample query. Count DB calls in the trace: "get users" appearing 100 times is the signal.
2. Identify the path: nested field or list of objects that resolves a related entity per item.
3. Add a DataLoader per request for that entity. Batch by IDs with one `IN` query, map results back in input order.
4. Ensure the loader is created per request in context.
5. Paginate the list field, and limit page size (`first` max 100).
6. Check for over-fetching: select only fields needed by the query. Use projections or ORM hints.
7. Re-measure with the same query. Add a regression test that asserts max SQL query count for that query.
8. Add guardrails: query complexity limits and per-request timeout.

![Animated: Q8. Scenario: a GraphQL query is slow because of N+1. How do you find and fix it?](images/anim-sec-20-9.svg)

---

## Q9. Scenario: should we use GraphQL for our new mobile API? What do you ask?

**Answer structure:**
1. Ask what clients need: how many screens share data, payload size constraints, number of client teams.
2. Ask about query patterns: nested data (GraphQL helps), simple CRUD (REST is fine), file uploads (REST), CDN caching needs (REST wins).
3. Ask about team skills and tooling: can the team run schema checks, DataLoader, persisted queries, tracing?
4. Ask about auth model: per-field rules? multi-tenant? That work is the same in both, but org-wide checks can be easier in GraphQL.
5. Ask about performance budget: mobile network, number of fields per screen. Better payloads help here.
6. Pick "GraphQL BFF over REST/gRPC services" if internal services already exist.
7. Pilot one feature, measure payload size, latency, and developer time, then decide.

![Animated: Q9. Scenario: should we use GraphQL for our new mobile API? What do you ask?](images/anim-sec-20-10.svg)

---

## Q10. How do you version and evolve a GraphQL schema without breaking clients?

**Short answer:** Prefer additive changes. Add new fields and types, deprecate old fields with `@deprecated`, track field usage, and remove a field only after no known clients use it. Avoid renaming or changing types in place.

**Deep dive:**
- GraphQL has no URL versions. One schema serves all clients, so breaking changes hit all of them at once.
- Add optional arguments and nullable fields first. Making a field non-null later is a breaking change.
- Mark old fields `@deprecated(reason: "Use ...")` and keep them working during a migration window.
- Measure field usage per client (operation name, app version) before removal.
- Use schema checks in CI (schema diff) to fail breaking changes unless approved.
- For big changes, expose a new type or new root query field and let clients move over.
- Document changes in a changelog and give mobile teams time: app store releases are slow.

![Animated: Q10. How do you version and evolve a GraphQL schema without breaking clients?](images/anim-sec-20-12.svg)

---

## Q11. How do you test a GraphQL API?

**Short answer:** Send real queries and mutations to the schema and assert both `data` and `errors`. Test resolved shapes, auth, validation errors, and N+1 behavior. Test through the API, not only resolvers in isolation.

**Easy example:**
```js
const res = await request(app).post("/graphql").send({
  query: `query { post(id: "1") { title author { name } } }`,
});

expect(res.body.errors).toBeUndefined();
expect(res.body.data.post.title).toBe("Hello");
```

**Deep dive:**
- A GraphQL error often returns HTTP `200` with an `errors` array. Always check `errors`.
- Run tests against the real schema and a test database. Mock only external APIs.
- Test field-level auth: a user must not read another user's private fields.
- Test invalid fields, bad arguments, and depth/cost limits.
- Assert that DataLoader batches in one query when N+1 is a risk.
- Use persisted queries in production tests if your server enables them.

![Animated: Q11. How do you test a GraphQL API?](images/anim-sec-20-13.svg)

---

## Q12. What is GraphQL introspection, and should you enable it in production?

**Short answer:** Introspection is a built-in query that lists the schema: types, fields, and arguments. It powers tools like GraphiQL and code generation. It also shows your API surface to attackers, so decide per audience and protect it.

**Easy example:**
```graphql
query {
  __schema { types { name } }
}
```

**Deep dive:**
- Disable full introspection for public production APIs, or allow it only behind auth.
- Introspection is not security. Every field still needs an authorization check.
- Code generation tools need the schema. Run them from a saved schema file in CI.
- Depth and cost limits protect the server whether introspection is on or off.
- Log slow or huge queries and set a timeout.
- Some teams keep introspection on so clients can explore. That is a business choice.

![Animated: Q12. What is GraphQL introspection, and should you enable it in production?](images/anim-sec-20-14.svg)

---

## Q13. What is a GraphQL fragment?

**Short answer:** A fragment is a reusable set of fields. Define it with `fragment Name on Type` and use it with `...Name`. It removes repeated fields from queries and mutations.

**Easy example:**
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

**Deep dive:**
- A fragment must be used on a matching type. The server rejects mismatches.
- Fragments can include other fragments. Watch for cycles.
- Inline fragments select fields for a union or interface member: `... on Admin { role }`.
- Clients can colocate a fragment with the component that uses it.
- A fragment does not bypass authorization. The server checks every field.
- Avoid spreading one huge fragment everywhere. It fetches fields the screen may not need.

![Animated: Q13. What is a GraphQL fragment?](images/anim-sec-20-18.svg)

---

## Q14. What are variables in GraphQL?

**Short answer:** Variables pass values separately from the query text. Declare `$id: ID!` in the query, use it in arguments, and send `variables` in the JSON request. This avoids string building and lets the server cache the query document.

**Easy example:**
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

**Deep dive:**
- `!` means the variable is required. Missing values fail validation.
- The schema validates the type of each variable value.
- Use default values for optional inputs: `$limit: Int = 10`.
- Do not join variables into the query string by hand. Send them in the variables object.
- Variables pair well with persisted queries and query allowlists.
- In resolvers, variable values still need normal auth and business checks.

![Animated: Q14. What are variables in GraphQL?](images/anim-sec-20-16.svg)

---

## Q15. How do you handle file uploads in GraphQL?

**Short answer:** GraphQL has no built-in file type. Common options are a separate HTTP upload endpoint, or the multipart GraphQL upload spec with an `Upload` scalar. A presigned object storage URL is often the simplest and safest choice.

**Easy example:** The client asks a REST endpoint for a presigned S3 URL. It uploads the file directly to S3. Then it calls the GraphQL mutation `createPost(input: { imageKey: "uploads/abc.jpg" })` with the key.

**Deep dive:**
- A separate endpoint or presigned URL avoids sending large files through the GraphQL parser.
- Validate auth before you issue a presigned URL.
- Check size and content type by content, not just the filename.
- Rate limit uploads separately. File bytes are not counted by field cost limits.
- Delete orphaned files if the later mutation fails.
- Return only the metadata needed by the client, not internal storage paths.

![Animated: Q15. How do you handle file uploads in GraphQL?](images/anim-sec-20-17.svg)

---

## Quick revision: top 10 GraphQL questions

1. GraphQL vs REST trade-offs
2. Schema, types, queries, mutations, resolvers
3. N+1 problem and DataLoader per request
4. Mutations with input types and error shapes
5. Field-level authorization and object ownership
6. Depth, complexity, and pagination limits
7. Cursor pagination with connections
8. Caching: client normalized cache, persisted queries
9. Subscriptions with pub/sub over WebSockets
10. Schema checks in CI and operation tracing

![Animated: Quick revision: top 10 GraphQL questions](images/anim-sec-20-11.svg)
