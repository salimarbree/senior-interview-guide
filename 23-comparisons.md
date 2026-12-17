# 23. Comparisons and Alternatives: What to Use and When

Every question here compares two or more tools or approaches. For each one you get a short answer, when to use each option, why, and the alternatives.

## Q1. Docker vs Kubernetes: what is the difference, and when do you use each?

**Short answer:** Docker packages an app and runs containers on one machine. Kubernetes schedules and scales those containers across many machines. Use Docker to build and run an app. Add Kubernetes when you need many services, self-healing, autoscaling, and rolling updates.

**When to use each:**

| Choose Docker when | Choose Kubernetes when |
|---|---|
| One server, small team, local dev | Many services and servers, high availability |

**Easy example:**
```bash
docker build -t myapp:1.2 . && docker run -p 8080:8080 myapp:1.2
kubectl apply -f deployment.yaml
```

**Deep dive:**
- Docker is the container format and runtime. It builds images and runs them on a host.
- Docker Compose runs several containers on one host. It is not a cluster scheduler.
- Kubernetes is an orchestrator. It keeps the desired state, restarts failed Pods, and spreads load.
- Alternatives: Docker Swarm and Nomad for simple clusters; ECS, Cloud Run, and App Runner for managed containers.
- Kubernetes has a learning cost and an operating cost. Do not add it for one small app without a clear need.
- They work together: build with Docker, push the image, then let Kubernetes run it.

![Animated: Q1. Docker vs Kubernetes: what is the difference, and when do you use each?](images/anim-sec-23-1.svg)

---

## Q2. Containers vs virtual machines: which one and why?

**Short answer:** A VM runs a full operating system on virtual hardware. A container shares the host OS kernel and isolates only the app and its libraries. Containers start faster and use less memory. VMs give stronger isolation and can run a different OS kernel.

**When to use each:**

| Need | Best choice |
|---|---|
| Many apps per host, fast start | Container |
| Different OS kernel, strong isolation | Virtual machine |

**Deep dive:**
- Each VM carries its own OS: gigabytes of disk and more memory. A container image holds the app and its dependencies.
- Containers share the host kernel. A kernel bug or wrong isolation can affect neighbors; VMs add a hypervisor layer.
- Start time: a VM takes seconds to minutes; a container takes milliseconds to seconds.
- Alternatives: KVM, VMware, and cloud instances for VMs; containerd, Podman, and Docker for containers.
- Sometimes both: VMs host containers. A Kubernetes node is usually a VM running containers.
- For untrusted tenant code or strict compliance, VMs or microVMs (Firecracker) are safer.

![Animated: Q2. Containers vs virtual machines: which one and why?](images/anim-sec-23-2.svg)

---

## Q3. Docker vs Podman: alternatives and when to choose?

**Short answer:** Both build and run OCI containers, and Dockerfiles work with both. Docker uses a daemon that usually runs as root and is the most common choice. Podman has no daemon and can run rootless, so it fits security-focused or CI environments. Pick what your team and platform support.

**When to use each:**

| Choose Docker when | Choose Podman when |
|---|---|
| Developer standard, Docker Desktop, Compose | Rootless, daemonless, CI security |

**Easy example:**
```bash
docker build -t app . && docker run app
podman build -t app . && podman run app
```

**Deep dive:**
- Docker has Docker Desktop and an easy developer experience. Podman has no central daemon to manage or break.
- Rootless Podman reduces the damage if a container process escapes.
- Podman can run Pods from Kubernetes YAML (`podman play kube`). That helps local testing.
- Compose support: Podman uses `podman-compose` or the Docker Compose provider. Compatibility varies.
- Kubernetes nodes use CRI-O or containerd on most clusters, not Docker itself.
- Alternatives: nerdctl with containerd, Buildah for builds, and cloud container build services.

![Animated: Q3. Docker vs Podman: alternatives and when to choose?](images/anim-sec-23-3.svg)

---

## Q4. Docker Compose vs Kubernetes: when is Compose enough?

**Short answer:** Compose describes and runs a few containers on one machine. Kubernetes runs containers across a cluster with high availability, scaling, and self-healing. Use Compose for local development, tests, and small single-host deployments. Use Kubernetes when one host is not enough or you need its operational features.

**When to use each:**

| Compose is enough | Kubernetes is needed |
|---|---|
| Local dev, CI tests, small single server | Many hosts, HA, autoscaling, rolling deploys |

**Deep dive:**
- Compose has services, networks, volumes, and profiles. It is simple to read and runs with one command.
- Compose does not reschedule a container to another host, auto-scale, or roll out across nodes.
- Kubernetes adds Services, Deployments, probes, ConfigMaps, and controllers. It needs more setup and skills.
- Small production apps can run with Compose behind a reverse proxy. Keep a clear backup and restart plan.
- Compose files are still useful during development even when production uses Kubernetes.
- Alternatives: systemd units, Nomad jobs, or a managed PaaS for small deployments.

![Animated: Q4. Docker Compose vs Kubernetes: when is Compose enough?](images/anim-sec-23-4.svg)

---

## Q5. Kubernetes vs Docker Swarm vs Nomad: orchestrator alternatives

**Short answer:** Kubernetes has the most features, ecosystem, and managed offerings. Docker Swarm is simple and built into Docker, but it has fewer features and slow development. Nomad is a simple scheduler for containers and non-container workloads. Pick Kubernetes for ecosystem and hiring; pick Swarm or Nomad for small, simple clusters.

**Deep dive:**
- Kubernetes: Deployments, Services, Ingress, RBAC, autoscaling, and operators. Strong ecosystem, more complexity.
- Swarm: `docker swarm init`, services, stacks, and built-in load balancing. Easy to learn, limited community and features.
- Nomad: single binary, schedules containers, Java apps, and batch jobs. Part of the HashiCorp ecosystem (Consul, Vault).
- Managed Kubernetes (EKS, GKE, AKS) removes control-plane work. Self-managed control planes are heavy for small teams.
- For a few services on two or three servers, Swarm or Nomad can be enough.
- Check backup, upgrades, observability, and team skills before choosing a tool only for popularity.

![Animated: Q5. Kubernetes vs Docker Swarm vs Nomad: orchestrator alternatives](images/anim-sec-23-5.svg)

---

## Q6. Helm vs Kustomize: which tool for Kubernetes config?

**Short answer:** Helm packages Kubernetes manifests into versioned charts with values and templates. Kustomize patches plain YAML for different environments without templating. Use Helm to install third-party software. Use Kustomize to customize your own manifests for dev, staging, and prod. You can use both.

**Easy example:**
```bash
helm install redis bitnami/redis -f values-prod.yaml
kubectl apply -k overlays/prod
```

**Deep dive:**
- Helm: charts, `values.yaml`, releases, rollback, and repositories. Good for installing complex apps.
- Kustomize: bases and overlays; `kubectl` has it built in (`-k`). Plain YAML stays readable.
- Helm templates can become complex with many `if` blocks. Kustomize overlays can duplicate YAML.
- Common setup: Helm for third-party tools (Ingress controller, monitoring), and Kustomize for the team's own services.
- Alternatives: Jsonnet, cdk8s, and a GitOps tool on top (Argo CD, Flux).
- Keep secrets out of plain values files. Use a secret manager or sealed secrets.

![Animated: Q6. Helm vs Kustomize: which tool for Kubernetes config?](images/anim-sec-23-6.svg)

---

## Q7. Nginx vs HAProxy vs Envoy: which proxy and when?

**Short answer:** Nginx is a web server and reverse proxy, good for static files, TLS, and simple load balancing. HAProxy is a high-performance TCP/HTTP load balancer with strong health checks and ACLs. Envoy is a modern L7 proxy built for service mesh and dynamic configuration. Use Nginx for web serving, HAProxy for pure load balancing, and Envoy for advanced L7 routing or a service mesh.

**Deep dive:**
- Nginx: configuration files, caching, compression, static content, reverse proxy, and basic L4/L7 balancing.
- HAProxy: strong load balancing, fine-grained ACLs, health checks, TCP mode, low memory, and a stats socket.
- Envoy: HTTP/2 and gRPC, dynamic config via xDS, retries, circuit breaking, tracing. Used by Istio and many API gateways.
- Alternatives: Traefik (automatic service discovery for Docker/Kubernetes), Caddy (automatic HTTPS), and cloud LBs (ALB, NLB).
- Most small stacks need only Nginx or a cloud load balancer. Add Envoy when a mesh or gateway needs it.
- Check TLS termination, health checks, timeouts, and observability before choosing.

![Animated: Q7. Nginx vs HAProxy vs Envoy: which proxy and when?](images/anim-sec-23-7.svg)

---

## Q8. Reverse proxy vs load balancer vs API gateway: what is the difference?

**Short answer:** A reverse proxy sits in front of servers and forwards requests (TLS, caching, compression). A load balancer spreads traffic across several servers. An API gateway adds API concerns: auth, rate limiting, routing, and quotas. They overlap, and one tool can do more than one job.

**Deep dive:**
- Reverse proxy: hides backend addresses, terminates TLS, caches, and compresses. Example: Nginx in front of an app.
- Load balancer: health checks and distributes traffic; L4 (TCP) or L7 (HTTP). Example: AWS ALB.
- API gateway: API keys, JWT checks, rate limits, request transforms, and a developer portal. Example: Kong or AWS API Gateway.
- Many tools overlap: Nginx, Envoy, and cloud ALBs can act as proxy and load balancer; some gateways also load balance.
- Choose based on the need: web serving, scaling, or API management. Do not stack all three without a reason.
- Keep health checks and observability in whichever layer terminates traffic.

![Animated: Q8. Reverse proxy vs load balancer vs API gateway: what is the difference?](images/anim-sec-23-8.svg)

---

## Q9. Stateful vs stateless services: which one and when?

**Short answer:** A stateless service keeps no client data between requests; any instance can handle any request. A stateful service keeps data or session state on that instance. Prefer stateless services because they scale and recover easily. Keep state in a database, cache, or object store.

**Easy example:**
```text
Stateless: request -> any API pod -> database
Stateful:  request -> the pod that holds the session or disk
```

**Deep dive:**
- Stateless services can scale horizontally, restart anywhere, and need no sticky sessions.
- Stateful designs are needed for databases, file stores, queues, and long-lived connections. Use StatefulSets or managed services for them.
- Auth state goes in Redis or signed tokens, files go to S3, and writes go to the database.
- WebSocket servers are stateful per connection. Plan sticky sessions or shared pub/sub.
- Alternatives: external session store, shared cache, or stateless tokens.
- Ask: "If this instance dies, what is lost?" If the answer is "nothing", it is stateless.

![Animated: Q9. Stateful vs stateless services: which one and when?](images/anim-sec-23-9.svg)

---

## Q10. Layered vs hexagonal architecture: when do you need it?

**Short answer:** Layered architecture groups code into controllers, services, and repositories. Hexagonal (ports and adapters) puts business logic in the center and connects the outside world through interfaces. Start with simple layers. Move to hexagonal when you have many I/O integrations and want to test or replace them easily.

**Deep dive:**
- Layered: simple and familiar. Risk: business logic leaks into controllers or ORM models.
- Hexagonal: domain logic depends on ports (interfaces). Adapters implement HTTP, DB, queue, and payment clients.
- It makes unit testing easy because tests can use fake adapters. It also helps swap providers.
- Cost: more classes and mapping code. Do not add it to a CRUD app with one database.
- Alternatives: clean architecture and onion architecture — similar ideas with different names.
- Keep it pragmatic: one module or service can use ports only for the messy integrations.

![Animated: Q10. Layered vs hexagonal architecture: when do you need it?](images/anim-sec-23-10.svg)

---

## Q11. CQRS vs CRUD: when do you need separate read and write models?

**Short answer:** CRUD uses one model for reads and writes. CQRS (Command Query Responsibility Segregation) separates the write model from read models. Use CRUD for normal apps. Use CQRS when reads and writes have very different shapes, scale, or performance needs.

**Deep dive:**
- CRUD is simple: create, read, update, delete on the same tables. Most admin and business apps fit it.
- CQRS separates commands (writes) from queries (reads). Read models can be denormalized, cached, or in another store.
- Example: an order write model validates rules; a read model is a pre-joined table for a dashboard.
- Cost: syncing write and read models with events or queues adds complexity and eventual consistency.
- Alternatives: materialized views, read replicas, and caching solve many read problems without full CQRS.
- Use CQRS for specific high-traffic areas first, not the whole system.

![Animated: Q11. CQRS vs CRUD: when do you need separate read and write models?](images/anim-sec-23-11.svg)

---

## Q12. Event sourcing vs state-based persistence: when to use each?

**Short answer:** State-based persistence stores only the current state of an entity. Event sourcing stores every change as an event and builds state from them. Use state-based storage for normal apps. Use event sourcing when the history itself matters and you need audit, replay, or time travel.

**Deep dive:**
- State-based: `UPDATE orders SET status = 'paid'`. Simple queries and migrations.
- Event sourcing: append `OrderPaid` and `OrderShipped` events. Current state is a fold over the events.
- Benefits: a complete audit log, rebuilding state after bugs, reacting to events, and temporal queries.
- Costs: event schema versioning, snapshots, eventual consistency, and a steeper learning curve.
- Alternatives: store state plus an audit table or change data capture (CDC). That gives history without full event sourcing.
- Keep event sourcing inside one bounded context, not across the whole system.

![Animated: Q12. Event sourcing vs state-based persistence: when to use each?](images/anim-sec-23-12.svg)

---

## Q13. Polling vs long polling vs SSE vs WebSockets: which real-time method?

**Short answer:** Polling asks the server regularly. Long polling keeps a request open until data arrives. SSE keeps a one-way stream from server to browser. WebSockets give a two-way connection. Use polling for simple, infrequent updates; SSE for one-way live feeds; WebSockets for chat and two-way collaboration.

**When to use each:**

| Need | Method |
|---|---|
| Rare updates, simple client | Polling |
| Server to browser live feed | SSE |
| Chat, games, two-way edits | WebSockets |

**Deep dive:**
- Polling: easiest, works everywhere. It wastes requests and adds delay; use it for low-frequency updates.
- Long polling: lower latency than polling, but holds connections and server slots.
- SSE (Server-Sent Events): plain HTTP, auto-reconnect, text events; server to client only.
- WebSockets: two-way binary or text, stateful, needs heartbeats and scaling (sticky sessions or pub/sub).
- Alternatives: webhooks (server to server), push notifications, or managed real-time services.
- Check proxy timeouts, reconnect logic, auth, and message size for every choice.

![Animated: Q13. Polling vs long polling vs SSE vs WebSockets: which real-time method?](images/anim-sec-23-13.svg)

---

## Q14. Webhooks vs message queues: when to push and when to queue?

**Short answer:** A webhook is an HTTP callback to another system when an event happens. A message queue stores events until a consumer processes them. Use webhooks to notify external systems. Use a queue for reliable internal work and to decouple services.

**Deep dive:**
- Webhook: a simple HTTP POST to a URL. It needs retries, signatures, timeouts, and a receiver that handles duplicates.
- Queue: durable storage, retries, backpressure, multiple consumers, and decoupling. The receiver can be down.
- Webhooks are push and expect a live endpoint. Queues buffer the message.
- Common pattern: put incoming webhooks on a queue before processing, so you can answer `200` fast.
- Security: verify signatures or shared secrets; never trust the payload. Validate and rate limit it.
- Alternatives: polling an API, SSE, or a cloud event bus (EventBridge, Pub/Sub).

![Animated: Q14. Webhooks vs message queues: when to push and when to queue?](images/anim-sec-23-14.svg)

---

## Q15. RabbitMQ vs SQS vs BullMQ: choosing a work queue

**Short answer:** RabbitMQ is a full message broker with routing and acknowledgements. SQS is AWS's managed queue with minimal operations. BullMQ is a Redis-backed queue for Node.js jobs with retries, delays, and repeatable jobs. Use SQS on AWS for simple queues, RabbitMQ for complex routing, and BullMQ when your app is Node.js and Redis is already there.

**Deep dive:**
- RabbitMQ: exchanges, queues, routing keys, consumer groups, ack/nack, and dead-letter queues. You run the cluster or pay for a managed service.
- SQS: standard and FIFO queues, managed, scales automatically, at-least-once delivery. No complex routing; pair it with SNS or EventBridge.
- BullMQ: queues in Redis, job events, retries, backoff, scheduled and repeatable jobs, concurrency control. Good for Node.js workers.
- Alternatives: Celery with Redis or RabbitMQ in Python, NATS, and cloud queues like Azure Service Bus or GCP Pub/Sub.
- All offer at-least-once delivery in some mode. Make every job idempotent.
- Pick based on language, cloud, routing needs, and who operates it.

![Animated: Q15. RabbitMQ vs SQS vs BullMQ: choosing a work queue](images/anim-sec-23-15.svg)

---

## Q16. Cron vs job queue vs workflow engine: how to schedule background work?

**Short answer:** Cron runs a command on a fixed schedule. A job queue retries individual tasks and spreads them across workers. A workflow engine (Temporal, Airflow) runs multi-step jobs with state and dependencies. Use cron for simple periodic jobs, a queue for async tasks, and a workflow engine for long multi-step processes.

**Deep dive:**
- Cron: one line, one schedule. It runs on one host, and several replicas might duplicate it. Use one scheduler or a leader lock.
- Queue: enqueue on demand, retries with backoff, concurrency, and a dead-letter queue. It handles spikes and failures.
- Workflow engine: durable state, step retries, timers, human approval, and visibility. Good for order fulfillment, ETL, and sagas.
- Alternatives: Kubernetes CronJobs, platform schedulers, and `setInterval` (avoid it in web servers).
- Jobs must be idempotent; a crash can cause a retry after the side effect.
- Monitor last success time, failures, and growing queue depth.

![Animated: Q16. Cron vs job queue vs workflow engine: how to schedule background work?](images/anim-sec-23-16.svg)

---

## Q17. Push vs pull deployment: which pipeline is safer?

**Short answer:** Push deployment lets CI send changes to servers or clusters. Pull deployment (GitOps) has an agent inside the cluster pull the desired state from Git. Pull is safer for clusters because CI needs no cluster write access, and drift is visible in Git.

**Deep dive:**
- Push: CI builds, then runs `kubectl apply` or an SSH deploy. Simple, but CI holds powerful credentials and state can drift from Git.
- Pull: Argo CD or Flux watches Git and applies changes. The cluster pulls; CI only updates image tags or manifests.
- Pull gives audit and rollback through Git history and reverts manual changes (self-heal).
- Push still fits simple servers (rsync, systemd) and serverless deploys.
- Secrets must be handled carefully in Git: sealed secrets, SOPS, or an external secret store.
- Either way: least privilege, approvals, and a rollback path. Do not give CI cluster-admin by default.

![Animated: Q17. Push vs pull deployment: which pipeline is safer?](images/anim-sec-23-17.svg)

---

## Q18. PostgreSQL vs MySQL: differences and when do you choose each?

**Short answer:** Both are mature relational databases. PostgreSQL has richer types, stronger SQL features, and extensions. MySQL is simple and widely supported by shared hosting and older apps. Choose PostgreSQL for new APIs and complex queries; choose MySQL when your stack, provider, or team already depends on it.

**When to use each:**

| Choose PostgreSQL when | Choose MySQL when |
|---|---|
| JSONB, arrays, extensions, complex queries | Simple LAMP stack or existing MySQL |

**Deep dive:**
- PostgreSQL: JSONB, arrays, range types, partial indexes, materialized views, window functions, and extensions like PostGIS and pgvector.
- MySQL (InnoDB): solid transactions and replication, easy hosting, and a large user base. InnoDB is the default engine; MyISAM lacks transactions.
- Concurrency: PostgreSQL uses MVCC with a rich transaction model; MySQL InnoDB also uses MVCC with different isolation defaults. Test your workload.
- Replication and managed options exist for both: RDS, Aurora, Cloud SQL, and PlanetScale (MySQL).
- Alternatives: MariaDB (MySQL fork), SQLite for embedded use, and managed cloud databases.
- Pick the database your team can operate, back up, and tune.

![Animated: Q18. PostgreSQL vs MySQL: differences and when do you choose each?](images/anim-sec-23-18.svg)

---

## Q19. SQLite vs PostgreSQL: when is SQLite enough?

**Short answer:** SQLite is a single-file embedded database with no server. PostgreSQL is a client-server database for concurrent writes, large data, and many connections. Use SQLite for local apps, tests, caches, and low-write single-host services. Use PostgreSQL when several app instances write at once or data grows large.

**Deep dive:**
- SQLite needs no server process, credentials, or network. Backup is copying or using the backup API.
- SQLite allows one writer at a time. Reads can run together in WAL mode, but heavy write concurrency waits.
- PostgreSQL handles many concurrent writers, roles, replication, and extensions.
- SQLite is a good fit for mobile apps, desktop tools, analytics on one machine, and test databases.
- Production on one server with mostly reads can work with SQLite, if you accept single-node limits and test WAL behavior.
- Alternatives: libSQL/Turso for SQLite with replication, or DuckDB for analytical local queries.

![Animated: Q19. SQLite vs PostgreSQL: when is SQLite enough?](images/anim-sec-23-19.svg)

---

## Q20. OLTP vs OLAP: transactional vs analytical databases

**Short answer:** OLTP databases handle many small reads and writes for live apps (orders, users). OLAP databases handle large scans and aggregations for analytics (dashboards, reports). Use a row-oriented OLTP database for the app and a column-oriented or warehouse system for analytics.

**When to use each:**

| Workload | Database style |
|---|---|
| Many small transactions | OLTP (PostgreSQL, MySQL) |
| Big scans and reports | OLAP (ClickHouse, BigQuery, Redshift) |

**Deep dive:**
- OLTP needs indexes on keys, fast point lookups, short transactions, and high concurrency.
- OLAP scans millions of rows over a few columns. Columnar storage and compression make that fast.
- Running heavy reports on the OLTP primary slows the app. Use read replicas, a warehouse, or a CDC pipeline.
- Alternatives: materialized views in PostgreSQL for small analytics; DuckDB for local analysis.
- Data moves from OLTP to OLAP with ETL/ELT or change data capture (Debezium).
- Do not assume one database is best for both. Design for the queries you actually run.

![Animated: Q20. OLTP vs OLAP: transactional vs analytical databases](images/anim-sec-23-20.svg)

---

## Q21. Managed database vs self-hosted database: trade-offs

**Short answer:** A managed database is run by a cloud provider: backups, patching, failover, and scaling are partly automated. A self-hosted database gives more control and can cost less at large stable scale, but your team owns all operations. Start managed unless you have a strong reason and a database team.

**Deep dive:**
- Managed (RDS, Cloud SQL, Aurora, Azure SQL): automated backups, point-in-time restore, replicas, monitoring, and security patches.
- Self-hosted: full control of versions, extensions, OS tuning, and cost. You handle backups, upgrades, failover, and on-call.
- Managed services limit some settings and extensions, and cost grows with instance size and I/O.
- Hidden cost of self-hosting: time, expertise, and incident risk. Compare total cost, not only the server bill.
- Alternatives: managed Kubernetes operators, DBaaS from specialized vendors, or serverless databases.
- Keep an exit plan: standard SQL, tested backups, and regular restore drills.

![Animated: Q21. Managed database vs self-hosted database: trade-offs](images/anim-sec-23-21.svg)

---

## Q22. Primary vs read replica: when should reads go to a replica?

**Short answer:** The primary accepts writes and serves fresh reads. A read replica copies the primary and serves read-only queries. Send reporting and heavy read traffic to replicas, but read your own writes from the primary or handle replication lag.

**Easy example:**
```text
write:  app -> primary
read:   dashboard -> replica
read-after-write: app -> primary (or wait for replay)
```

**Deep dive:**
- Replicas reduce load on the primary and can sit in other regions for local reads.
- Replication is usually asynchronous: a replica may be milliseconds to seconds behind.
- Read-your-writes: after a user updates data, read from the primary or track the transaction position.
- Replicas do not fix write bottlenecks. Writes still go to one primary.
- Failover promotes a replica, which takes time and may lose the last few transactions.
- Alternatives: caching, materialized views, and sharding for write scaling.

![Animated: Q22. Primary vs read replica: when should reads go to a replica?](images/anim-sec-23-22.svg)

---

## Q23. UUID vs auto-increment integer IDs: trade-offs

**Short answer:** Auto-increment integers are small, fast, and sortable, but they reveal counts and do not work across independent services. UUIDs are globally unique and safe to expose, but larger and random UUIDs hurt index locality. Use big integers internally; use UUIDv7 or ULIDs when IDs must be generated across services.

**Deep dive:**
- Integer IDs: 8 bytes, sequential B-tree inserts, easy joins. They reveal business volume and are guessable in URLs.
- Random UUIDv4: 16 bytes, unguessable, but random inserts fragment B-tree indexes. In PostgreSQL use `uuid` or `uuidv7()` for time-ordered IDs.
- UUIDv7/ULID: time-ordered, so index locality is much better than UUIDv4.
- Exposing sequential IDs enables enumeration. Use authorization checks on every object regardless.
- Alternatives: Snowflake-style IDs (time + worker + sequence) and database-generated IDs.
- Choose IDs that match how you create records: one database or many services.

![Animated: Q23. UUID vs auto-increment integer IDs: trade-offs](images/anim-sec-23-23.svg)

---

## Q24. Optimistic vs pessimistic locking: when to use each?

**Short answer:** Optimistic locking lets transactions read freely, then checks a version number before commit. Pessimistic locking locks rows up front so others wait. Use optimistic locking when conflicts are rare. Use pessimistic locking when conflicts are likely or retrying is expensive.

**Easy example:**
```sql
-- optimistic: version check
UPDATE products SET stock = stock - 1, version = version + 1
WHERE id = 5 AND version = 7;   -- 0 rows updated = conflict, retry

-- pessimistic
SELECT stock FROM products WHERE id = 5 FOR UPDATE;
```

**Deep dive:**
- Optimistic: add a `version` column (or compare updated_at). If the update matches no rows, reload and retry.
- Pessimistic: `SELECT ... FOR UPDATE` holds locks until commit. Others block or fail with `nowait`/`skip_locked`.
- Long transactions with locks cause timeouts and deadlocks. Keep the locked section short.
- For simple counters, an atomic `UPDATE ... SET x = x - 1` or `F()` expression often beats both.
- Optimistic retries need a limit; under high contention, many retries waste work.
- Alternatives: serializable isolation with retries, or queue-based single-writer processing.

![Animated: Q24. Optimistic vs pessimistic locking: when to use each?](images/anim-sec-23-24.svg)

---

## Q25. Full-text search in the database vs dedicated search engine

**Short answer:** Database full-text search (PostgreSQL `tsvector`, MySQL FULLTEXT) is simple, transactional, and fine for small to medium data. A dedicated search engine (Elasticsearch, OpenSearch, Meilisearch) adds relevance tuning, typo tolerance, facets, and scale. Start with the database; add a search engine when search quality or volume demands it.

**Deep dive:**
- PostgreSQL: `tsvector`, `tsquery`, GIN indexes, ranking, stemming. Good for basic search on moderate tables.
- A search engine: typo tolerance, synonyms, highlighting, faceted filters, language analyzers, and horizontal scaling.
- A separate index is another system: sync lag, reindex jobs, failures, and backups. Keep the source of truth in the database.
- Sync approaches: background jobs, CDC (Debezium), or dual writes (avoid dual writes, they drift).
- Alternatives: PostgreSQL trigram (`pg_trgm`) for fuzzy matching, and hosted search services.
- Measure relevance and latency before adding a new system.

![Animated: Q25. Full-text search in the database vs dedicated search engine](images/anim-sec-23-25.svg)

---

## Q26. Redis vs local in-memory cache: shared vs per-process cache

**Short answer:** A local in-memory cache (LRU map) lives inside one process and reads in nanoseconds, but each instance has its own copy and data is lost on restart. Redis is a shared cache across instances with TTL, eviction, and persistence options, at network cost. Use local cache for tiny hot data; use Redis for shared state and larger caches.

**Deep dive:**
- Local cache: no network hop, very fast, but inconsistent across instances and limited by process memory. Invalidate by TTL or version.
- Redis: one shared view, TTL, eviction policies, and works across many app instances. Adds a network round trip and an extra dependency.
- Common pattern: two-level cache, local LRU in front of Redis. Keep local TTL very short.
- Do not put session data or rate limit counters in local cache when you run several instances.
- Alternatives: Memcached, CDN edge cache, and database materialized views.
- Monitor hit rate and memory. A cache that costs more than it saves should go.

![Animated: Q26. Redis vs local in-memory cache: shared vs per-process cache](images/anim-sec-23-26.svg)

---

## Q27. RBAC vs ABAC: which permission model?

**Short answer:** RBAC gives permissions to roles, and users get roles (admin, editor, viewer). ABAC decides from attributes (user department, resource owner, time, location). Use RBAC for simple, stable roles. Use ABAC when rules depend on context and many combinations would explode the number of roles.

**Deep dive:**
- RBAC: `role -> permissions`. Easy to understand and audit. Can suffer from role explosion as rules grow.
- ABAC: policies like "managers can approve expenses in their own department under $5,000". More flexible, harder to test.
- Alternatives: ReBAC (relationship-based, like Google Zanzibar) for sharing and nested resources; policy engines like OPA or Casbin.
- Most apps start with RBAC plus object ownership checks ("is this my order?"). Do not over-engineer.
- Always enforce authorization on the server for every request. UI hiding is not security.
- Add audit logs for sensitive permission changes.

![Animated: Q27. RBAC vs ABAC: which permission model?](images/anim-sec-23-27.svg)

---

## Q28. Hashing vs encryption vs encoding: when to use each?

**Short answer:** Hashing is one-way and verifies integrity or passwords. Encryption is reversible with a key and protects confidential data. Encoding (Base64, URL encoding) only changes format and is not security. Use hashing for passwords, encryption for secrets at rest or in transit, and encoding for transport format.

**Deep dive:**
- Password hash: use bcrypt, scrypt, or Argon2 with salt. It is one-way and slow on purpose.
- Integrity hash: SHA-256 or BLAKE2 checks whether data changed. Add HMAC with a secret key for authentication.
- Encryption: AES-256-GCM or ChaCha20-Poly1305 for data; TLS for data in transit. Keys must be managed.
- Encoding: Base64 is not encryption. Anyone can decode it. Never store passwords or tokens thinking it hides them.
- Never use MD5 or SHA-1 for security decisions. Avoid raw SHA-256 for passwords.
- Alternatives: tokenization and masking when you need to keep a reference without storing the original value.

![Animated: Q28. Hashing vs encryption vs encoding: when to use each?](images/anim-sec-23-28.svg)

---

## Q29. Symmetric vs asymmetric encryption: when to use each?

**Short answer:** Symmetric encryption uses one shared key for encrypt and decrypt; it is fast and used for bulk data. Asymmetric encryption uses a public key to encrypt and a private key to decrypt; it solves key distribution. TLS uses both: asymmetric to agree on a key, then symmetric for the traffic.

**Deep dive:**
- Symmetric: AES-GCM, ChaCha20-Poly1305. Fast, good for files, databases, and sessions. Sharing the key securely is the hard part.
- Asymmetric: RSA, ECDSA/ECDH, Ed25519. Used for signatures, certificates, and key exchange.
- Never encrypt large data directly with RSA. Encrypt a symmetric key with RSA, or use hybrid encryption.
- Signatures are not encryption: a private key signs, a public key verifies, and the message stays readable.
- Alternatives: envelope encryption with a KMS (data key + master key) for data at rest.
- Key rotation and secure storage matter more than the algorithm choice.

![Animated: Q29. Symmetric vs asymmetric encryption: when to use each?](images/anim-sec-23-29.svg)

---

## Q30. VPN vs bastion host vs zero-trust access: how to reach private servers safely?

**Short answer:** A VPN puts a user on the private network. A bastion host is a hardened jump server inside the network that you SSH through. Zero-trust access (Cloudflare Tunnel, Tailscale, Teleport) grants per-user, per-service access without a full network path. Use a bastion or zero-trust for small teams; use a VPN when you need broad private network access.

**Deep dive:**
- VPN: network-level access. One compromised device can reach many internal hosts unless you segment.
- Bastion: small attack surface, central audit of SSH sessions, private subnets have no public IPs.
- Zero-trust: identity-aware proxy, short-lived certificates, per-service authorization, full audit.
- SSH keys should be short-lived (certificates) or stored in an agent, never shared.
- Alternatives: AWS Systems Manager Session Manager (no open ports), Teleport, and cloud IAP.
- Add MFA, logging, and least privilege to whichever option you choose.

![Animated: Q30. VPN vs bastion host vs zero-trust access: how to reach private servers safely?](images/anim-sec-23-30.svg)

---

## Q31. Firewall vs WAF vs rate limiting: what each blocks

**Short answer:** A firewall allows or blocks traffic by IP, port, and protocol. A WAF inspects HTTP requests for attacks like SQL injection and XSS. Rate limiting limits requests per client to stop abuse and brute force. They solve different problems; production systems often use all three.

**Deep dive:**
- Firewall or security group: network layer (L3/L4). Only ports 80/443 are public; databases stay private.
- WAF: HTTP layer (L7). Rules for OWASP attacks, bot management, and IP reputation. Tune it to avoid blocking real users.
- Rate limiting: limits per IP, user, or API key. Return `429` with `Retry-After`; use Redis for shared counts.
- WAF cannot fix business logic bugs. Validate and authorize in the app too.
- Alternatives: reverse proxy rules, API gateway policies, and cloud DDoS protection.
- Log blocked requests and alert on spikes, but do not log secrets or full bodies.

![Animated: Q31. Firewall vs WAF vs rate limiting: what each blocks](images/anim-sec-23-31.svg)

---

## Q32. mTLS vs API keys vs JWT for service-to-service auth

**Short answer:** mTLS proves each service's identity with certificates on both sides and encrypts the connection. API keys are simple shared secrets, good for basic identification but weak if leaked. JWTs carry signed claims and scopes, good for delegated identity. Use mTLS with a service mesh for strong zero-trust; use short-lived JWTs for scoped calls; use API keys only for low-risk access.

**Deep dive:**
- mTLS: client and server present certificates, verified by a CA. Strong identity, automatic rotation with short-lived certs. Needs PKI and certificate management.
- API keys: easy to integrate, but long-lived, hard to scope finely, and often leak in logs or URLs. Put them in headers and rotate them.
- JWTs: signed by an issuer, verified with public keys, carry `sub`, `aud`, `scope`, and `exp`. Short expiry and audience checks are required.
- No option removes the need for authorization checks in the target service.
- Alternatives: OAuth2 client credentials with an identity provider, and signed requests (HMAC) with timestamps.
- Use TLS everywhere, even inside the cluster, or use a mesh that provides it.

![Animated: Q32. mTLS vs API keys vs JWT for service-to-service auth](images/anim-sec-23-32.svg)

---

## Q33. SAML vs OIDC: which SSO protocol and when?

**Short answer:** Both are single sign-on (SSO) protocols. SAML uses XML and is common in enterprise identity providers and older SaaS. OIDC (OpenID Connect) uses JSON and OAuth 2 tokens and is the modern choice for web, mobile, and APIs. Use OIDC for new apps; support SAML only when a customer requires it.

**Deep dive:**
- SAML 2.0: browser redirects with XML assertions. Strong enterprise support, verbose and harder to debug.
- OIDC: sits on OAuth 2. It returns a signed ID token (JWT) with user identity plus an access token for APIs.
- OIDC works better for mobile, SPAs, and service-to-service flows. SAML is browser-centric.
- Use a library or hosted identity provider (Keycloak, Auth0, Okta, Entra ID). Do not implement SSO yourself.
- Alternatives: social login with OAuth providers; for internal systems, direct enterprise SSO via OIDC.
- Validate issuer, audience, signature, and expiry on every token.

![Animated: Q33. SAML vs OIDC: which SSO protocol and when?](images/anim-sec-23-33.svg)

---

## Q34. PII encryption at rest vs tokenization vs masking: when to use each?

**Short answer:** Encryption at rest protects stored data in a way that can be reversed with a key. Tokenization replaces sensitive data with a random token and stores the original in a secure vault. Masking hides part of the value for display and logs. Use encryption for stored PII, tokenization for card data and restricted identifiers, and masking for screens and logs.

**Deep dive:**
- Encryption at rest: AES-GCM with KMS-managed keys. Access limited by key permissions. It does not hide data from the app itself.
- Tokenization: the app keeps a token like `card_tok_9f3a`; the vault maps it to the real value. Lowers PCI scope and blast radius.
- Masking: show `**** 4242` in UI and logs. Never log full PII, tokens, or secrets.
- Key management: rotate keys, separate environments, and restrict who can decrypt.
- Alternatives: format-preserving encryption, data loss prevention (DLP), and pseudonymization for analytics.
- Decide data retention and deletion rules too. Encrypted data still needs a deletion process.

![Animated: Q34. PII encryption at rest vs tokenization vs masking: when to use each?](images/anim-sec-23-34.svg)

---

## Q35. GitHub Actions vs Jenkins vs GitLab CI: which CI tool and when?

**Short answer:** GitHub Actions is easiest for projects on GitHub with a large marketplace. GitLab CI is integrated with GitLab repos, MRs, and registries. Jenkins is self-hosted and very flexible, but you maintain the server and plugins. Choose the CI built into your code host unless you have a clear reason to self-host.

**Deep dive:**
- GitHub Actions: YAML workflows in `.github/workflows`, hosted or self-hosted runners, and reusable actions. Pricing is by runner minutes for private repos.
- GitLab CI: `.gitlab-ci.yml`, built-in container registry, environments, and merge request pipelines.
- Jenkins: Groovy pipelines, thousands of plugins, runs anywhere. Plugin upgrades and security patching are on you.
- Alternatives: CircleCI, Buildkite, Drone, and cloud build services (CodeBuild, Cloud Build).
- Self-hosted runners help with private networks or large builds, but they need patching and isolation.
- Keep secrets in CI secret stores and pin third-party actions to a commit SHA.

![Animated: Q35. GitHub Actions vs Jenkins vs GitLab CI: which CI tool and when?](images/anim-sec-23-35.svg)

---

## Q36. Git merge vs rebase: when do you use each?

**Short answer:** Merge joins two histories and keeps the branch structure with a merge commit. Rebase moves your commits on top of the target branch and gives a linear history with new commit hashes. Rebase your own feature branch before merging to keep history clean. Never rebase shared or already-pushed branches that others use.

**Easy example:**
```bash
git fetch origin
git rebase origin/main    # private feature branch
# then open a PR and merge
```

**Deep dive:**
- Merge: safe for shared branches, preserves exact history, adds a merge commit. History can look busy with many merges.
- Rebase: rewrites commit IDs. If others pulled your branch, their history diverges and they must reset.
- Squash merge: combines a PR into one commit on main. Good for clean history; loses individual commits.
- Resolve conflicts during rebase, then run tests again. Use `git pull --rebase` for local updates.
- Rule: rebase local or private branches; merge shared ones.
- Alternatives: squash merge, merge queues, and stacked PRs for large changes.

![Animated: Q36. Git merge vs rebase: when do you use each?](images/anim-sec-23-36.svg)

---

## Q37. Terraform vs Pulumi vs Ansible: which tool for which job?

**Short answer:** Terraform and Pulumi are infrastructure-as-code tools for creating cloud resources. Ansible configures servers and software on existing machines. Use Terraform or Pulumi to provision infrastructure; use Ansible for configuration management or when machines already exist.

**Deep dive:**
- Terraform: declarative HCL, state file, providers for almost every cloud, plans before apply. Strong ecosystem; state must be stored remotely with locking.
- Pulumi: same model in TypeScript, Python, Go, or C#. Good when the team prefers a real programming language.
- Ansible: agentless over SSH, playbooks in YAML, good for installing packages, deploying configs, and running ad-hoc tasks. Not ideal for tracking cloud resource state.
- Alternatives: OpenTofu (Terraform fork), CloudFormation, CDK, and configuration tools like Chef or Puppet.
- Many teams use both: Terraform creates the VM or cluster, Ansible configures it (or cloud-init does).
- Store state and secrets securely, and review plans in PRs.

![Animated: Q37. Terraform vs Pulumi vs Ansible: which tool for which job?](images/anim-sec-23-37.svg)

---

## Q38. Prometheus vs Datadog vs CloudWatch: monitoring options

**Short answer:** Prometheus is open-source metrics with labels and PromQL, usually self-hosted or via a managed service. Datadog is a hosted observability platform with metrics, logs, traces, dashboards, and alerts across many integrations. CloudWatch is AWS-native logs, metrics, and alarms. Use Prometheus for Kubernetes and cost control, Datadog for a managed all-in-one, and CloudWatch for basic AWS monitoring.

**Deep dive:**
- Prometheus: pull model, exporters, PromQL, alertmanager; local disk (TSDB). Long-term retention needs Thanos, Mimir, or a managed service.
- Datadog: agents, APM, logs, dashboards, anomaly alerts. Fast to start, usage-based cost can grow quickly.
- CloudWatch: automatic AWS metrics, Logs Insights, alarms, and EventBridge. Custom app metrics need the agent or SDK.
- Alternatives: Grafana Cloud, New Relic, Elastic Observability, and OpenTelemetry for vendor-neutral instrumentation.
- Instrument with OpenTelemetry if you may change vendors later.
- Watch cardinality and label costs. High-cardinality labels (user id, URL with ids) are expensive.

![Animated: Q38. Prometheus vs Datadog vs CloudWatch: monitoring options](images/anim-sec-23-38.svg)

---

## Q39. ELK vs Loki vs CloudWatch Logs: which log stack?

**Short answer:** ELK (Elasticsearch, Logstash, Kibana) gives powerful full-text search and analytics, at higher cost and operations. Loki indexes labels only and is cheap for logs in Grafana. CloudWatch Logs is simple and native on AWS, with Logs Insights queries. Choose ELK for deep search, Loki for cost-effective Kubernetes logs, and CloudWatch for AWS-native simplicity.

**Deep dive:**
- ELK/OpenSearch: ingest pipelines, full-text indexing, dashboards. Needs memory and tuning; log volume costs add up.
- Loki: stores compressed log lines, indexes labels (service, pod, namespace). Query with LogQL. Works well with Prometheus and Grafana.
- CloudWatch Logs: easy collection from AWS services and agents. Retention settings control cost; query with Logs Insights.
- Alternatives: Datadog Logs, Splunk, and managed Grafana Cloud.
- Log structured JSON, keep request ids, and set retention by need. Do not log secrets or PII.
- Watch ingest cost: sample debug logs or drop noisy fields.

![Animated: Q39. ELK vs Loki vs CloudWatch Logs: which log stack?](images/anim-sec-23-39.svg)

---

## Q40. Alert on symptoms vs causes: what should page you?

**Short answer:** Symptom-based alerts fire when users are hurt: high error rate, slow responses, or failed checkouts. Cause-based alerts fire on internal metrics like CPU high or queue growing. Use symptom alerts for paging, and cause alerts for dashboards or early warning tickets. If a page fires, a user should be affected or about to be.

**Deep dive:**
- Good paging alert: "5xx rate > 2% for 5 minutes" or "checkout success rate below 95%". It tells you users are in trouble now.
- Cause alert: "CPU > 80%", "disk 85% full", "one replica down". Useful context, but often noisy alone.
- High CPU with low latency is normal load, not an incident. A user-facing SLO burn alert is better.
- Use SLO burn-rate alerts (fast and slow windows) to catch real problems early without noise.
- Every paging alert needs a runbook, an owner, and a clear action.
- Alert fatigue is dangerous: delete or downgrade noisy alerts regularly.

![Animated: Q40. Alert on symptoms vs causes: what should page you?](images/anim-sec-23-40.svg)

---

## Q41. Load testing vs stress testing vs soak testing

**Short answer:** Load testing checks the system at expected traffic. Stress testing pushes past limits to find the breaking point and failure mode. Soak testing runs normal traffic for hours to catch leaks and slowdowns. Run load tests before capacity changes, stress tests to learn limits, and soak tests before long-running releases.

**Deep dive:**
- Load test: expected peak traffic and maybe 1.5x. Measure latency, error rate, throughput, and resource use.
- Stress test: increase until failure. Watch how it fails: graceful 503s, timeouts, or total collapse.
- Soak test: 4 to 24 hours at steady load. Finds memory leaks, connection leaks, disk growth, and log fill.
- Tools: k6, Locust, JMeter, Gatling, and cloud load testing services.
- Test against a production-like environment and data size. A tiny test DB gives false confidence.
- Watch for hitting limits (connection pool, file descriptors, rate limits) rather than only CPU.

![Animated: Q41. Load testing vs stress testing vs soak testing](images/anim-sec-23-41.svg)

---

## Q42. Contract testing vs end-to-end testing in microservices

**Short answer:** End-to-end testing runs the whole system with real services and catches integration gaps, but it is slow and flaky. Contract testing checks that each consumer and provider agree on request and response shapes, fast and in isolation. Use contract tests on every PR and a small set of critical end-to-end tests.

**Deep dive:**
- Contract test: the consumer defines expectations (Pact or schema tests); the provider verifies them in its own CI. No full environment needed.
- E2E test: starts or calls real services and checks a user journey. Catches issues contracts miss (routing, auth, data, timing).
- E2E suites grow slow and brittle; keep only the top critical flows.
- Contract tests catch breaking API changes before deploy, but they do not test real network or database behavior.
- Alternatives: schema validation (OpenAPI, Protobuf), consumer-driven contracts, and integration tests with Testcontainers.
- Version contracts and run compatibility checks in CI for both sides.

![Animated: Q42. Contract testing vs end-to-end testing in microservices](images/anim-sec-23-42.svg)

---

## Q43. Pytest vs unittest: Python testing tools

**Short answer:** unittest is in the standard library and uses classes and `assertEqual` methods. Pytest has simpler `assert` statements, fixtures, parametrization, plugins, and less boilerplate. Use pytest for new projects; unittest still works for stdlib-only code or existing suites.

**Easy example:**
```python
# pytest
def test_total():
    assert total([1, 2, 3]) == 6

# unittest
import unittest
class T(unittest.TestCase):
    def test_total(self):
        self.assertEqual(total([1, 2, 3]), 6)
```

**Deep dive:**
- Pytest discovers `test_*.py` functions, gives detailed failure output, and runs unittest tests too.
- Fixtures handle setup and teardown with `yield`; `parametrize` runs one test with many inputs.
- Plugins: pytest-django, pytest-asyncio, pytest-cov, pytest-xdist for parallel runs.
- unittest is always available and familiar to Java-style teams; it has `setUp`/`tearDown` and test discovery.
- Alternatives: nose2 (older), Hypothesis for property-based testing alongside pytest.
- Either way, keep tests fast, isolated, and readable.

![Animated: Q43. Pytest vs unittest: Python testing tools](images/anim-sec-23-43.svg)

---

## Q44. Celery vs RQ vs Dramatiq: Python background job tools

**Short answer:** Celery is the most feature-rich Python task queue with many brokers and schedulers. RQ is simple and uses Redis directly, great for small apps. Dramatiq is a modern, simple task queue with retries and middleware. Use Celery for complex workflows and ecosystem; RQ or Dramatiq for simple Redis-based jobs.

**Deep dive:**
- Celery: brokers (RabbitMQ, Redis, SQS), chains, groups, chords, periodic tasks via beat, and many result backends. More configuration and moving parts.
- RQ: Redis-only, simple API, built-in scheduler and dashboard (rq-dashboard). Jobs must be importable functions.
- Dramatiq: Redis or RabbitMQ, simple API, retries, rate limits, and a middleware system.
- Alternatives: Arq (asyncio), Huey, and cloud queues with custom workers.
- All need idempotent jobs, monitoring, and a dead-letter path.
- Pick the simplest tool that covers your workflow needs, not the biggest feature list.

![Animated: Q44. Celery vs RQ vs Dramatiq: Python background job tools](images/anim-sec-23-44.svg)

---

## Q45. pip vs Poetry vs uv: Python dependency tools

**Short answer:** pip installs packages and works with `requirements.txt`. Poetry manages dependencies, virtual envs, and packaging with a lock file and `pyproject.toml`. uv is a very fast package and project manager that also replaces pip, virtualenv, and more. Use uv or Poetry for new projects; pip is still the universal base.

**Deep dive:**
- pip: simple, everywhere, no lock file by default. Combine with `venv` and `pip-tools` for pinned installs.
- Poetry: `pyproject.toml`, lock file, dependency groups, build and publish. Good for libraries and apps.
- uv: Rust-based, very fast, lock file, works with `pyproject.toml`, manages Python versions, drop-in `pip`/`venv` replacement.
- Alternatives: Conda (data science, non-Python deps), PDM, Hatch.
- For apps, always commit the lock file and install from it in CI and production.
- For libraries, use version ranges and test the minimum and maximum supported versions.

![Animated: Q45. pip vs Poetry vs uv: Python dependency tools](images/anim-sec-23-45.svg)

---

## Q46. npm vs pnpm vs Yarn: Node package managers

**Short answer:** npm ships with Node.js and is the default. Yarn (Berry) adds workspaces and Plug'n'Play with a modern CLI. pnpm is fast and saves disk by hard-linking packages from a content-addressable store. All three work with the same registry. Use npm by default; pnpm for monorepos and disk efficiency; Yarn for teams already on it.

**Deep dive:**
- npm: bundled with Node, lockfile `package-lock.json`, workspaces supported. Simple and universal.
- pnpm: strict `node_modules`, symlinked store, fast installs, strong monorepo support; lockfile `pnpm-lock.yaml`.
- Yarn: classic v1 vs Berry v2+ differ a lot. Berry has Plug'n'Play (no `node_modules`) and zero-installs. Check team and tooling compatibility.
- Never mix lockfiles in one project. Pick one package manager and use it in CI.
- Alternatives: Bun's package manager (fast, newer) and corepack for version management.
- Commit the lockfile and use frozen installs in CI (`npm ci`, `pnpm install --frozen-lockfile`).

![Animated: Q46. npm vs pnpm vs Yarn: Node package managers](images/anim-sec-23-46.svg)

---

## Q47. Express vs Fastify vs NestJS: Node.js web frameworks

**Short answer:** Express is minimal, old, and has the biggest middleware ecosystem but no built-in validation or structure. Fastify is fast, schema-based, and built for APIs. NestJS is a structured framework with modules, decorators, and dependency injection for large teams. Use Express for small apps, Fastify for fast APIs, and NestJS for large TypeScript projects.

**Deep dive:**
- Express 4: simple routing and middleware. Express 5 adds better async error handling. You choose validation, logging, and structure yourself.
- Fastify: JSON schema validation, serialization, hooks, logging (pino) built in, and high throughput.
- NestJS: opinionated architecture, DI, modules, decorators, supports Express or Fastify under the hood. More learning curve and boilerplate.
- Alternatives: Hono (lightweight, runs on edge and Node), Koa, and Elysia (Bun).
- Consider team size and TypeScript needs. A small service rarely needs NestJS.
- In all frameworks: validate input, handle async errors, and set request size limits.

![Animated: Q47. Express vs Fastify vs NestJS: Node.js web frameworks](images/anim-sec-23-47.svg)

---

## Q48. Jest vs Vitest vs Mocha: JavaScript test runners

**Short answer:** Jest is mature and full-featured with mocking, snapshots, and a big ecosystem. Vitest is fast, Vite-native, and compatible with most Jest APIs. Mocha is a minimal runner where you choose the assertion and mocking libraries. Use Vitest for Vite projects, Jest for most React and Node projects, and Mocha for legacy or custom setups.

**Deep dive:**
- Jest: built-in matchers, mocks, snapshots, and coverage. Can be slow on large projects without tuning.
- Vitest: uses Vite's transform pipeline, fast watch mode, native ESM and TypeScript support, Jest-compatible API.
- Mocha: flexible runner with Chai (assertions) and Sinon (mocks). More wiring, but works anywhere.
- Alternatives: Node's built-in `node:test` runner for small projects with no dependencies.
- Keep tests deterministic: mock time, network, and randomness.
- Run tests in parallel but isolate shared state and databases.

![Animated: Q48. Jest vs Vitest vs Mocha: JavaScript test runners](images/anim-sec-23-48.svg)

---

## Q49. Webpack vs Vite vs Turbopack: frontend build tools

**Short answer:** Webpack bundles everything with a large plugin ecosystem and works for many legacy setups. Vite serves source files natively in dev for instant start and uses Rollup for production builds. Turbopack is a Rust-based successor to Webpack, used by Next.js. Use Vite for new SPA and library projects; Webpack when a project already depends on it; Turbopack when using Next.js.

**Deep dive:**
- Webpack: loaders and plugins, code splitting, Module Federation. Powerful but configuration-heavy and slower dev startup.
- Vite: dev server with native ESM and HMR, Rollup production build, simple config, good defaults.
- Turbopack: incremental Rust bundler, fast refresh in Next.js dev. Maturity and ecosystem are still growing.
- Alternatives: Rollup for libraries, esbuild for fast transforms, Parcel for zero-config.
- Check the production output, not only dev speed: bundle size, caching, and browser support.
- Do not migrate build tools without measuring build time and bundle size before and after.

![Animated: Q49. Webpack vs Vite vs Turbopack: frontend build tools](images/anim-sec-23-49.svg)

---

## Q50. API versioning: URL path vs header vs query string — which and when?

**Short answer:** URL path versioning (`/v1/orders`) is explicit, easy to route and test, and visible in logs. Header versioning (`Accept: application/vnd.api.v1+json`) keeps URLs clean but is harder to debug and test. Query string versioning (`?version=1`) is easy but pollutes URLs and is too easy to miss. Use URL path versioning for public APIs unless you have a strong reason otherwise.

**Easy example:**
```text
GET /v1/orders          # URL path versioning
Accept: application/vnd.api.v2+json   # header versioning
```

**Deep dive:**
- Public APIs: path versioning is clear for clients, docs, gateways, and monitoring.
- Header versioning fits strict REST style and avoids changing URLs, but caching, routing, and logs need extra care.
- Query versioning can work for internal APIs; avoid it for public partner APIs.
- Additive changes (new optional fields) often do not need a new version. Breaking changes do.
- Alternatives: consumer-level version negotiation, or separate endpoints by resource contract.
- Deprecation plan: announce, set a sunset date, monitor old version usage, then remove.

![Animated: Q50. API versioning: URL path vs header vs query string — which and when?](images/anim-sec-23-50.svg)

