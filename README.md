# Senior Developer Interview Guide: DevOps, Docker, Kubernetes, Redis, Kafka

Short answers first. Then deep detail, commands and scenario questions.

## Files

| File | Topic |
|------|-------|
| [01-devops-cicd.md](01-devops-cicd.md) | DevOps culture, CI/CD, deployment strategies, SLOs, secrets, IaC |
| [02-docker.md](02-docker.md) | Images, layers, networking, volumes, Dockerfile, security, compose |
| [03-kubernetes.md](03-kubernetes.md) | Architecture, objects, networking, probes, scaling, storage, troubleshooting |
| [04-redis.md](04-redis.md) | Data types, caching, persistence, replication, cluster, locks, pitfalls |
| [05-kafka.md](05-kafka.md) | Topics, partitions, consumer groups, delivery, durability, operations |
| [06-extras.md](06-extras.md) | Linux, networking, observability, reliability patterns, cloud, behavioral |
| [07-python.md](07-python.md) | GIL, asyncio vs threads vs processes, memory/GC, typing, profiling, project structure |
| [08-nodejs.md](08-nodejs.md) | Event loop, blocking code, streams/backpressure, workers, promises, security, leaks |
| [09-django.md](09-django.md) | Request lifecycle, ORM and N+1, transactions, migrations, DRF, signals, caching, production |
| [10-react-nextjs.md](10-react-nextjs.md) | Reconciliation, hooks, state, performance, SSR/SSG/ISR, Server vs Client Components, auth |
| [11-databases.md](11-databases.md) | ACID, isolation levels, MVCC, indexes, query plans, replication, sharding, pooling, backups |
| [12-servers-web.md](12-servers-web.md) | Request path, Nginx, WSGI/ASGI, Gunicorn, zero-downtime deploy, systemd, TLS, scaling |
| [13-javascript-typescript.md](13-javascript-typescript.md) | Scope/hoisting, closures, `this`, prototypes, event loop, promises, TypeScript types and runtime checks |
| [14-fastapi.md](14-fastapi.md) | Pydantic validation, response models, Depends, async vs sync endpoints, SQLAlchemy async, auth, production |
| [15-sql-queries.md](15-sql-queries.md) | Query order, join types, WHERE vs HAVING, EXISTS, window functions, CTEs, NULLs, pagination, upsert |
| [16-system-design.md](16-system-design.md) | Answer framework, estimates, scaling, caching, queues, REST API design, idempotency/outbox/saga, URL shortener |
| [17-security-auth.md](17-security-auth.md) | AuthN/AuthZ, password hashing, JWT pitfalls, OAuth2/PKCE, OWASP risks, CSRF/CORS, secrets, incidents |
| [18-testing-qa.md](18-testing-qa.md) | Test pyramid, good tests, mocking, DB tests, TDD, flaky tests, coverage, CI, async/job tests |
| [19-mongodb-nosql.md](19-mongodb-nosql.md) | Document modeling, embed vs reference, indexes and `explain()`, aggregation, consistency, sharding, anti-patterns |
| [20-graphql.md](20-graphql.md) | GraphQL vs REST, schema and resolvers, N+1 + DataLoader, mutations, auth, query cost limits, caching, subscriptions |
| [21-cloud-aws.md](21-cloud-aws.md) | Regions/AZs, VPC, EC2 vs containers vs Lambda, S3/RDS/DynamoDB, IAM, load balancers, monitoring, cost, deploys |
| [22-microservices-grpc.md](22-microservices-grpc.md) | Monolith vs microservices, sync vs async, gRPC/Protobuf, timeouts/retries/circuit breaker, sagas/outbox, testing |

## HTML version and PDF

Open [index.html](index.html) in a browser. It has all chapters in one page, a chapter sidebar, question search, and a **Save as PDF** button (or use Ctrl/Cmd+P and pick "Save as PDF").

To rebuild it after editing any Markdown file:

```bash
npm install
npm run build
```

## Language versions

- English: this folder
- Bengali (বাংলা): [bn/README.md](bn/README.md)

## Diagrams

| Diagram | Shown in |
|---------|----------|
| [CI/CD pipeline](images/cicd-pipeline.png) | `01-devops-cicd.md` |
| [Deployment strategies](images/deployment-strategies.png) | `01-devops-cicd.md` |
| [Docker layers and multi-stage build](images/docker-image.png) | `02-docker.md` |
| [Kubernetes architecture](images/kubernetes-architecture.png) | `03-kubernetes.md` |
| [Redis cache-aside and stampede](images/redis-cache-aside.png) | `04-redis.md` |
| [Kafka partitions and consumer groups](images/kafka-partitions.png) | `05-kafka.md` |
| [Python concurrency: threads, asyncio, processes](images/python-gil.png) | `07-python.md` |
| [Node.js event loop](images/nodejs-event-loop.png) | `08-nodejs.md` |
| [Django request lifecycle](images/django-request.png) | `09-django.md` |
| [React and Next.js rendering modes](images/react-nextjs-rendering.png) | `10-react-nextjs.md` |
| [Why an index makes a query fast](images/database-index.png) | `11-databases.md` |
| [How a web request reaches your app](images/server-request-path.png) | `12-servers-web.md` |
| [JavaScript and TypeScript runtime](images/js-typescript.png) | `13-javascript-typescript.md` |
| [FastAPI request flow](images/fastapi-flow.png) | `14-fastapi.md` |
| [SQL joins at a glance](images/sql-joins.png) | `15-sql-queries.md` |
| [A simple scalable web architecture](images/system-design-basic.png) | `16-system-design.md` |
| [Security layers around a web app](images/security-auth.png) | `17-security-auth.md` |
| [The test pyramid and test types](images/testing-pyramid.png) | `18-testing-qa.md` |
| [SQL vs document database data model](images/nosql-mongodb.png) | `19-mongodb-nosql.md` |
| [GraphQL request flow and the N+1 fix](images/graphql-flow.png) | `20-graphql.md` |
| [A simple AWS deployment](images/cloud-aws.png) | `21-cloud-aws.md` |
| [Microservices, gRPC and service communication](images/microservices.png) | `22-microservices-grpc.md` |

SVG sources are in `images/` next to the PNG files.

## Animated diagrams

These diagrams move by themselves. Open one in a browser, or see it in [index.html](index.html) inside its chapter. A PDF shows only one still frame.

Every `##` section also has a small looping animation: the short answer and up to four key points, one card at a time. There are 281 of them, one for each section in chapters 01 to 22. Run `node make-section-anims.mjs` to rebuild them after you edit a section.

| Animation | What it shows |
|-----------|---------------|
| [Docker image build](images/anim-docker-layers.svg) | Dockerfile steps add layers; cache hits are reused |
| [Kubernetes self-healing](images/anim-k8s-selfheal.svg) | A failed Pod is replaced by a new Pod |
| [Cache-aside read](images/anim-redis-cache.svg) | Redis hit path, then missed path with DB read and `SET` |
| [Node.js event loop](images/anim-event-loop.svg) | The loop moves through timers, pending, poll, check, close |
| [HTTP request steps](images/anim-http-request.svg) | DNS, TCP, TLS, request, server, response |
| [Kafka flow](images/anim-kafka-flow.svg) | Keys map to partitions; messages land in order; consumer group reads and commits offsets |
| [React render and commit](images/anim-react-render.svg) | State change, new tree, diff, and only the changed DOM nodes update |
| [SQL inner join](images/anim-sql-join.svg) | Matched keys go to the result; unmatched rows are dropped |
| [Load balancer failover](images/anim-load-balancer.svg) | Round robin traffic; a failed server is skipped, then added back |
| [JWT login and API call](images/anim-jwt-auth.svg) | Password check, signed token, API verifies the token itself |
| [CI/CD pipeline run](images/anim-cicd-pipeline.svg) | Commit, build, test, canary, monitor |
| [Python concurrency](images/anim-python-concurrency.svg) | Threads take turns on one core; processes run CPU tasks in parallel |
| [Django request lifecycle](images/anim-django-request.svg) | Nginx, Gunicorn, middleware, view, ORM, DB, and back |
| [Full scan vs index](images/anim-db-index.svg) | A full scan reads every row; an index finds the row in three steps |
| [ACID transaction](images/anim-acid-transaction.svg) | A bank transfer commits both changes, or rolls both back |
| [JavaScript async order](images/anim-js-async-order.svg) | Sync code, then microtasks (promises), then macrotasks (timers) |
| [FastAPI request flow](images/anim-fastapi-flow.svg) | Uvicorn, Depends, Pydantic, endpoint, and JSON response |
| [TDD loop](images/anim-tdd-loop.svg) | Red, green, refactor |
| [MongoDB aggregation pipeline](images/anim-mongo-agg.svg) | `$match`, `$group`, `$sort`, then result |
| [GraphQL N+1 and DataLoader](images/anim-graphql-n1.svg) | One query per post vs one batched query |
| [Auto scaling across AZs](images/anim-cloud-autoscale.svg) | High CPU adds instances in two zones; low CPU removes them |
| [Timeout, retry, circuit breaker](images/anim-retry-breaker.svg) | Retry with backoff, open circuit, fail fast, half-open trial |
| [One request: logs, metrics, traces](images/anim-observability.svg) | Request ID connects logs and spans; metrics feed alerts |

## How to use this guide

1. Read the question. Answer it out loud for 30 to 60 seconds.
2. Compare with the short answer.
3. Read the "Deep dive" part.
4. Try the scenario question at the end of each section.

## The senior-level interview format

Interviewers look for four things:

1. **Correct basics**: you know how the tool works inside.
2. **Trade-offs**: you can name what breaks and what it costs.
3. **Production stories**: you have debugged a real failure.
4. **Communication**: you structure the answer, then add detail.

Use this answer template for scenario questions:

> Clarify the symptom → list likely causes → pick the first check → say what you would look at → explain the fix → explain how to prevent it again.

## One-page cheat sheet

| Topic | Must-know points |
|-------|------------------|
| CI/CD | Fast feedback, automated tests, blue-green/canary/rolling, easy rollback |
| Docker | Image = layers, container = running image, namespaces + cgroups, multi-stage builds |
| Kubernetes | Declarative control loops, Deployment→ReplicaSet→Pod, Service DNS, probes, requests/limits |
| Redis | In memory, single-threaded core, cache-aside, TTL + eviction, RDB/AOF, Sentinel/Cluster |
| Kafka | Partition = order + scale, consumer group = parallel readers, acks=all + ISR for durability |
| Observability | Metrics, logs, traces; RED/USE; alert on symptoms (latency, errors, saturation) |
| Reliability | Timeouts, retries with jitter, circuit breaker, idempotency, backpressure |
| Python | GIL, asyncio for I/O, processes for CPU, mutable defaults, GC, type hints |
| Node.js | Event loop phases, do not block it, streams + pipeline, workers/cluster, async errors |
| Django | Thin views + services, select_related/prefetch_related, atomic + F(), expand-contract migrations |
| React/Next.js | Keys, effect deps, server vs client components, measured performance, server-side auth |
| Databases | Index for access patterns, EXPLAIN ANALYZE, MVCC, lock order, replication lag, test restores |
| Servers | Proxy in front, align timeouts, health checks, graceful shutdown, stateless scaling |
| JavaScript/TypeScript | Closures, `this`, prototypes, strict TS, validate real input at runtime |
| FastAPI | Pydantic validation, `Depends`, `async def` vs `def`, Uvicorn workers behind Nginx |
| SQL | Logical query order, join types, window functions, keyset pagination, unique constraint + upsert |
| System design | Requirements + estimates first, stateless app, cache, queue, name the trade-off |
| Security | Hash passwords, short tokens + rotation, check role AND owner, validate input, escape output |
| Testing | Pyramid, real DB in integration tests, mock only edges, flaky tests are bugs, test fails first on bug fixes |
| MongoDB/NoSQL | Model for queries, embed bounded / reference unbounded, ESR indexes, explain(), majority write concern |
| GraphQL | Schema contract, DataLoader per request, field-level auth, depth/cost limits, cursor pagination |
| Cloud/AWS | Multi-AZ, private subnets, roles not keys, tagged cost budgets, zero-downtime deploy + rollback |
| Microservices | Split with a reason, timeouts + retries + breaker, idempotency keys, outbox + saga, contract tests |
