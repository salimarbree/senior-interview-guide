# 22. Microservices, gRPC, and Service Communication

![Monolith vs microservices and gRPC call](images/microservices.png)

**Animation** (it loops by itself): timeouts and retries with backoff, then the circuit opens and fails fast, then a trial call closes it again.

![Animated: timeout, retry, and circuit breaker](images/anim-retry-breaker.svg)

## In simple words

- A monolith is one deployable app. Microservices are many small apps that talk over the network.
- Start with a monolith. Split only when a clear reason exists: team size, scaling needs, release conflicts.
- Network calls add new failures: timeouts, retries, partial failure, versioning.
- gRPC is a fast binary RPC protocol with a schema (Protocol Buffers) and generated clients.
- A service must not fail because one dependency is slow. Use timeouts, retries with backoff, circuit breakers, and fallbacks.
- Every message and request needs a request ID and tracing.

**Watch free videos:**
- [Monolith vs microservices explained](https://www.youtube.com/results?search_query=monolith+vs+microservices+explained)
- [gRPC explained](https://www.youtube.com/results?search_query=grpc+explained)
- [Microservices patterns: retries, circuit breaker, saga](https://www.youtube.com/results?search_query=microservices+patterns+circuit+breaker+saga+explained)

![Animated: In simple words](images/anim-sec-22-1.svg)

---

## Easy example: Place an order across services

**Short answer:** The order service saves the order and publishes one event. Payment and inventory listen for that event and do their own work.

**Step-by-step flow:**
1. The API gateway checks the token and calls the order service.
2. The order service validates items and saves the order.
3. It publishes `OrderCreated` to Kafka in one transaction with the outbox pattern.
4. The payment service consumes the event, charges the card, and emits `PaymentFailed` on error.
5. Inventory consumes the event and reserves stock, or compensates on failure.

```text
Client -> Gateway -> Order service -> DB + outbox
                                       |
                                    Kafka: OrderCreated
                                    /              \
                             Payment            Inventory
                          (charge card)       (reserve stock)
```

![Animated flow: order, event, payment, and inventory services](images/anim-easy-22.svg)

**Why it works:**
- Each service owns its data and can deploy on its own.
- Events decouple the order path from slow or failing services.
- Every consumer is idempotent, because events can be delivered more than once.
- A failed step needs a compensation, like a refund or a stock release.
- In an interview: "One service owns the data. The rest react to events with idempotent consumers."

![Animated: Easy example: Place an order across services](images/anim-sec-22-16.svg)

---

## Q1. Monolith vs microservices: how do you choose?

**Short answer:** Choose a monolith for a new product and small teams. It is simpler to build, test, deploy, and debug. Move to services when separate teams need independent deploys, parts need different scaling, or one module has a different availability or compliance need.

**Deep dive:**
- **Monolith strengths:** one deploy, one database transaction, easy refactors, local dev, one log stream, one CI pipeline. At small scale it is faster to ship.
- **Monolith problems at scale:** one slow feature can block all releases, one hot module needs more CPU, codebase ownership gets unclear, deploys need the whole team to coordinate.
- **Modular monolith:** the middle ground. Clear module boundaries, separate schemas, no cross-module DB writes. You can split later.
- **Microservices require:** strong CI/CD, observability (logs/metrics/traces), on-call, service discovery, API versioning, distributed data handling. If those are missing, you get a distributed monolith: all the pain, none of the benefit.
- **Split by business capability**, not by technical layer ("users", "orders", "billing"), aligned with teams (Conway's law).
- Each service owns its data. Sharing a database between services is a hidden monolith.
- Rule of thumb: if you cannot name who owns the service and why it must deploy separately, do not split it.

![Animated: Q1. Monolith vs microservices: how do you choose?](images/anim-sec-22-2.svg)

---

## Q2. How do services communicate: sync vs async?

**Short answer:** Use synchronous calls (HTTP/gRPC) when the caller needs an immediate answer. Use async messaging (Kafka, SQS) when work can happen later or in the background, or when one event has many consumers. Both add failure modes, so design for them.

**Deep dive:**
- **Synchronous:** request/response. Simple to reason about, but chains multiply latency and failure probability. If service C is down, callers B and A can fail too.
- **Asynchronous:** producer writes an event/command to a broker; consumer handles it later. Decouples availability and adds buffering. Adds eventual consistency: the user may not see the result at once.
- **Command vs event:**
  - Command: "charge payment" — one consumer, direct instruction.
  - Event: "order_placed" — many consumers react; the producer does not know or care who listens.
- **API calls are for reads** (quote, price, user profile). Do not call a remote service multiple times inside a DB loop. Fetch once or use a batch endpoint.
- **Use an outbox** to publish events reliably together with DB changes: write the event row in the same transaction, a relay sends it to the broker. See [16-system-design.md](16-system-design.md).
- **Backpressure:** consumers must keep up or lag grows. Monitor consumer lag, scale consumers, add dead-letter queues.
- **Avoid sync chains > 2 hops** on the user request path. Combine calls or use cached data.

![Animated: Q2. How do services communicate: sync vs async?](images/anim-sec-22-3.svg)

---

## Q3. What is gRPC, and how does it compare with REST and GraphQL?

**Short answer:** gRPC is an HTTP/2 RPC framework using Protocol Buffers for the contract and binary encoding. It is fast, typed, and has streaming. It suits internal service-to-service calls. REST is simpler for public/browser APIs; GraphQL is for flexible client queries.

**Deep dive:**
- **Protocol Buffers:** schema in `.proto` files, code generated for many languages. Fields have numbers, not names, on the wire. Adding a field is safe; reusing or removing field numbers breaks clients.
- **HTTP/2:** multiplexed streams, header compression, low latency, streaming (unary, server stream, client stream, bidirectional).
- **Code generation:** server stubs and client libraries in Go, Java, Python, Node, C#, etc. Strong typing across services.
- **When to use gRPC:** internal microservices, low-latency calls, polyglot environments, streaming data (e.g. updates, large downloads), service-to-service auth with mTLS.
- **When not to:** public browser clients (needs gRPC-Web proxy or Connect), simple CRUD APIs, teams not familiar with protobuf and HTTP/2 debugging. cURL debugging is harder; use `grpcurl`.
- **gRPC vs REST:** gRPC is faster and stricter; REST is universal and cache-friendly. Many systems use both: gRPC inside, REST/GraphQL at the edge.
- **gRPC vs GraphQL:** gRPC is an RPC contract for known operations; GraphQL lets the client choose fields and shapes. Different problems.
- **Connect:** a modern protocol that lets browsers and gRPC clients use the same service. Good option when browser access matters.

![Animated: Q3. What is gRPC, and how does it compare with REST and GraphQL?](images/anim-sec-22-4.svg)

---

## Q4. How do you design and version gRPC APIs safely?

**Short answer:** Treat the `.proto` file as a public contract. Never change field numbers once used. Add new fields as optional with defaults. Use `reserved` for removed fields. Version by package or service name (`orders.v1`, `orders.v2`) and run both during migration.

**Deep dive:**
- **Compatibility rules (protobuf):**
  - Never change a field number, type, or meaning.
  - Never remove a field number without `reserved`.
  - Adding an optional field is backward compatible.
  - Renaming a field is compatible on the wire, but breaks JSON mappings and readability; update carefully.
  - Avoid `required` (proto3 has no required). Treat zero values as "unset" carefully.
- **Versioning:** `package orders.v1;` and add `v2` for breaking changes. Support v1 and v2 until all clients migrate. Monitor usage per service/method version.
- **Deadlines:** every call sets a deadline (timeout). Propagate the deadline to downstream calls. Without it, a slow call ties up resources forever.
- **Status codes:** use canonical gRPC codes (`NOT_FOUND`, `INVALID_ARGUMENT`, `PERMISSION_DENIED`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`). Do not return 500 for validation errors.
- **Metadata:** auth token, request ID, tracing headers in metadata. Do not put sensitive data in metadata logs.
- **Reflection:** enable in non-production for `grpcurl` debugging; disable or restrict in production.
- **Compatibility check in CI:** `buf breaking` checks the proto against the previous version. Run it in the pipeline.
- **Retries:** gRPC has built-in retry policies for idempotent methods. Mark read methods as safe. Never retry non-idempotent writes without an idempotency key.

![Animated: Q4. How do you design and version gRPC APIs safely?](images/anim-sec-22-5.svg)

---

## Q5. How do you handle failures between services?

**Short answer:** Set timeouts on every call. Retry only idempotent operations, with exponential backoff and jitter, a small attempt limit, and a circuit breaker. Add bulkheads so one slow dependency does not take down everything. Provide fallbacks or degrade features. Never retry on a single shared loop without limits.

**Deep dive:**
- **Timeout:** every network call needs one. Set it below the caller's deadline. Default timeouts of 0/infinite cause thread pool exhaustion.
- **Retries:** only for transient errors (network errors, 5xx, `UNAVAILABLE`). The operation must be idempotent, or use an idempotency key. Backoff + jitter prevents retry storms. Cap attempts (2 to 3) and total time.
- **Circuit breaker:** after N failures, open the circuit and fail fast for a cooldown, then half-open with a probe. Stops a failing dependency from consuming all resources.
- **Bulkhead:** separate limited connection pools/thread pools per dependency so one slow service does not starve calls to healthy ones.
- **Fallback:** cached data, default value, or hidden feature. Tell the user something is unavailable rather than hanging.
- **Retry budgets:** limit retries as a percentage of traffic so retries do not double load during an incident.
- **Queue-based load leveling:** put a queue between a fast producer and slow consumer.
- **Design idempotency in:** unique request ID per action, unique DB constraint on that ID, `INSERT ... ON CONFLICT DO NOTHING` or upsert.
- **Health checks:** liveness (process alive) vs readiness (can serve traffic). Do not check downstream services in liveness; one dependency outage would restart all pods.

![Animated: Q5. How do you handle failures between services?](images/anim-sec-22-6.svg)

---

## Q6. How do you keep data consistent across services?

**Short answer:** Each service owns its data; no shared tables. Use transactions inside one service. Across services, use patterns like saga (sequence of local transactions with compensation), outbox + events, and idempotent consumers. Accept eventual consistency where it fits.

**Deep dive:**
- **Data ownership:** services call each other's APIs or read from events, not from another service's database.
- **Saga:** a long-running business transaction split into local transactions. On failure, run compensating actions (refund, cancel, release reservation). Two styles: orchestration (a coordinator) or choreography (events).
  - Always design compensations to be idempotent and retryable.
  - Track saga state in a table so it can resume after a crash.
- **Outbox pattern:** write business data + event in one DB transaction. A separate relay reads the outbox and publishes to Kafka/SQS. Prevents "DB saved but event lost" and "event sent but DB rolled back".
- **Idempotent consumers:** deduplicate by event ID in a table. Use the same transaction to store the event ID and the business change.
- **Eventual consistency in UI:** show pending states ("Order received, payment processing"). Do not pretend it is instant.
- **Avoid distributed transactions (2PC)** across services for normal flows; they are fragile and slow.
- **Shared reference data:** read-only copies synced by events; never let two services write the same data.

![Animated: Q6. How do you keep data consistent across services?](images/anim-sec-22-7.svg)

---

## Q7. How do you discover services, secure them, and route traffic?

**Short answer:** Use service discovery (DNS, Kubernetes Services, or a registry) and a load balancer or service mesh for routing. Services authenticate with mTLS or short-lived tokens (service identity), not shared static secrets. An API gateway handles public clients: auth, rate limits, routing, TLS.

**Deep dive:**
- **Discovery:** Kubernetes services get stable DNS names; ECS with Cloud Map; Consul; or the cloud load balancer. Avoid hardcoded IPs.
- **Service mesh (Istio, Linkerd):** sidecar proxies provide mTLS, retries, timeouts, traffic splitting, and telemetry. Powerful, but adds latency and operational complexity. Use only when you need the features.
- **Identity:** each service gets its own identity (SPIFFE/mTLS certificate, IAM role, workload identity). Enforce authZ at the receiver: which service may call which method. Do not trust the network.
- **API gateway:** terminates TLS, validates tokens, rate limits, routes to services, applies WAF. Public clients never call internal services directly.
- **Network policy:** allow only required service-to-service paths. Default deny in Kubernetes.
- **Secrets:** short-lived credentials from a vault or the cloud provider. Rotate automatically.
- **Audit and trace:** every service propagates `traceparent` and a request ID. Central log search works across services.
- **mTLS rotation** must be automated. Expired certificates are a classic outage.

![Animated: Q7. How do you discover services, secure them, and route traffic?](images/anim-sec-22-8.svg)

---

## Q8. How do you test and deploy microservices?

**Short answer:** Unit-test each service. Add consumer-driven contract tests so services agree on APIs without running the whole system. Run a few end-to-end tests on critical paths. Deploy services independently with versioned APIs, feature flags, and canary releases. Support old and new versions during rollout.

**Deep dive:**
- **Contract tests:** Pact or gRPC contract tests. Consumer defines expectations, provider verifies them in CI. Catches breaking changes before deploy.
- **Integration tests:** each service with its own real DB (Testcontainers). A few cross-service tests for critical flows.
- **E2E:** only the main journeys. A full microservice E2E environment is expensive and flaky.
- **Schema changes:** expand-contract, same as a monolith. Two services must tolerate old and new event formats for a while.
- **Event versioning:** add fields, never change meaning. Consumers ignore unknown fields. Include `schema_version` or a versioned topic name.
- **Deploys:** independent pipelines; canary or blue-green per service; feature flags decouple deploy from release.
- **Backward/forward compatibility:** deploy consumers before producers when adding required data, or make new fields optional first.
- **Rollback:** keep old service versions running; roll back one service at a time. A rollback must not require a DB rollback.
- **Ownership:** each service has a team, a runbook, SLOs, and an on-call rotation. If nobody owns it, it becomes a black box.

![Animated: Q8. How do you test and deploy microservices?](images/anim-sec-22-9.svg)

---

## Q9. Scenario: user requests are slow and errors rise after a deploy. One downstream service is unhealthy. What do you do?

**Answer structure:**
1. Check dashboards and traces: which call is slow or failing? Look at p95/p99 by service and by dependency, and error rate by status code.
2. Find the pattern: all endpoints or only those calling the unhealthy service? Errors `DEADLINE_EXCEEDED` or `UNAVAILABLE` point to that dependency.
3. Check the dependency: is it down, overloaded, or slow? Did a recent deploy change it? Is there a retry storm or a traffic spike?
4. Contain: open the circuit breaker / disable the feature flag / roll back the deploy. Check that retries have a budget and timeouts are set.
5. Check resource saturation in your service: thread/connection pools full, CPU, memory, queue lag. Bulkheads should keep healthy calls working.
6. Fix root cause: bad query, missing index, memory leak, certificate expiry, config error. Add the missing timeout/circuit breaker if that was the gap.
7. After recovery: new alert on dependency error rate and latency, test that failure path (chaos or fault injection), and update the runbook.
8. Write a postmortem: timeline, impact, root cause, and concrete prevention items.

![Animated: Q9. Scenario: user requests are slow and errors rise after a deploy. One downstream servic](images/anim-sec-22-10.svg)

---

## Q10. Scenario: should we split our monolith into microservices? What is your advice?

**Answer structure:**
1. Ask what problem the split solves: release speed, team ownership, scaling hotspots, availability isolation, or compliance.
2. If the answer is "microservices are modern", say no. A modular monolith probably fits better.
3. Identify the seams: modules with clear boundaries and little shared state. Candidate: a module with different scaling or release needs.
4. Prepare the foundation first: CI/CD, monitoring, tracing, on-call, deployment automation, API versioning.
5. Extract one service at a time, starting with the least risky. Put a facade in front; keep both implementations working during migration.
6. Handle the data: split schemas, use events/outbox, accept eventual consistency, plan data migration and rollback.
7. Measure: deploy frequency, lead time, incident rate, latency. Split more only if the first split shows real value.
8. Document ownership and interfaces. Every service needs a team, an SLO, and a runbook.

![Animated: Q10. Scenario: should we split our monolith into microservices? What is your advice?](images/anim-sec-22-11.svg)

---

## Q11. How do you handle distributed tracing and correlation IDs across services?

**Short answer:** Generate one trace ID at the edge and pass it with every call. Use OpenTelemetry with W3C `traceparent` headers, emit spans in each service, and include the trace ID in logs. One request then has one connected story.

**Deep dive:**
- The gateway or first service starts the trace. Downstream services read the incoming context and create child spans.
- Propagate `traceparent` over HTTP and attach metadata over gRPC and queues (Kafka headers). Do not start a new trace in each service.
- Add `trace_id` and `span_id` to structured logs so you can jump from a log line to the trace.
- Instrument DB calls, HTTP clients, and message producers so spans show the real latency breakdown.
- Sample smartly: 100% of errors and slow requests, a small percent of normal traffic (tail sampling).
- Return a request ID to the client for support tickets, but do not leak internal trace data.
- Monitor service maps and p95/p99 latency per span. If spans are missing, fix propagation first.

![Animated: Q11. How do you handle distributed tracing and correlation IDs across services?](images/anim-sec-22-13.svg)

---

## Q12. What is the difference between orchestration and choreography in sagas?

**Short answer:** Orchestration has one coordinator that tells each service what to do and runs compensations on failure. Choreography has each service react to events and emit the next event, with no central controller.

**Easy example:**
- Orchestration: Order service calls Payment, then Inventory, then Shipping. If Shipping fails, it calls a refund on Payment.
- Choreography: Order service emits `OrderCreated`. Payment listens and emits `PaymentDone` or `PaymentFailed`. Inventory and Shipping react.

**Deep dive:**
- An orchestrator holds a state machine, retries steps, and is easy to trace. It can become a coordination bottleneck.
- Choreography needs reliable events (outbox) and idempotent consumers. Flows are harder to follow.
- Every step needs a compensating action: refund, release stock, cancel shipment.
- Use orchestration for short, complex flows. Use choreography for simple event pipelines.
- Both styles must carry a correlation ID through every event and call.

![Animated: Q12. What is the difference between orchestration and choreography in sagas?](images/anim-sec-22-14.svg)

---

## Q13. What is a service mesh, and when do you need one?

**Short answer:** A service mesh is a layer of sidecar proxies, such as Envoy, that handles service-to-service traffic: mTLS, retries, timeouts, load balancing, and metrics. It does this without changes to app code.

**Easy example:** Each Pod runs the app plus an Envoy sidecar. Envoy encrypts calls, retries safe requests, and reports latency per service.

**Deep dive:**
- The data plane is the proxies. The control plane (Istio or Linkerd) configures them.
- A mesh gives mTLS, canary traffic shifting, circuit breaking, and tracing.
- The cost is extra CPU and memory, more latency, and harder debugging. You must still set timeouts and idempotency in the app.
- Small systems can start with an API gateway and client-side retries. Add a mesh when cross-service traffic is the main problem.
- Library-based tools (gRPC interceptors, OpenTelemetry) cover part of this with less overhead.
- Do not add a mesh only because it is popular. Name the concrete problem it solves.

![Animated: Q13. What is a service mesh, and when do you need one?](images/anim-sec-22-15.svg)

---

## Q14. What is a distributed lock, and how does leader election work?

**Short answer:** A distributed lock stops two services from doing the same task at once. Use a store with atomic operations and a TTL, like Redis, etcd, Consul, ZooKeeper, or a database row lock. Leader election means one instance holds the lock and renews it while it leads.

**Easy example:** A worker runs `SET lock:daily-report <owner> NX PX 30000`. Only one worker gets the lock. It renews the lease while it runs the report. If it crashes, the lease expires and another worker takes over.

**Deep dive:**
- Release the lock only if you still own it. Use a compare-and-delete script or transaction.
- Safety at scale needs fencing tokens. A lock can expire while a slow holder still writes.
- Use a TTL and a heartbeat. Without a TTL, a crashed holder blocks forever.
- Avoid locks in hot request paths. Prefer idempotency keys and unique constraints.
- Redis locks need Sentinel or Cluster to avoid a single point of failure.
- Test network pauses and split-brain cases.

![Animated: Q14. What is a distributed lock, and how does leader election work?](images/anim-sec-22-19.svg)

---

## Q15. How do you run a microservices stack for local development?

**Short answer:** Use Docker Compose or a dev script to start the services you need on one network. Use service names for discovery, add small fakes for external providers, and seed test data. One command should bring the stack up.

**Easy example:** A `compose.yaml` runs `users`, `orders`, `postgres`, `redis`, and `kafka`. `orders` calls `http://users:8000`. Tests use Testcontainers for the real dependencies.

**Deep dive:**
- Start only the services you touch. Mock or stub the rest.
- Pin dependency versions so every developer gets the same stack.
- Add a seed script and a reset script.
- Use volume mounts and hot reload for fast feedback.
- External providers like payments need a fake server in local and CI.
- Contract tests keep local stubs honest.
- Document ports, commands, and required env vars in the README.

![Animated: Q15. How do you run a microservices stack for local development?](images/anim-sec-22-17.svg)

---

## Q16. What is graceful degradation when a dependency is down?

**Short answer:** Graceful degradation keeps the core flow working when a non-critical dependency is slow or down. Use timeouts, fallbacks, cached data, circuit breakers, and disable non-critical features.

**Easy example:** Recommendations are down, so the product page shows cached popular items, and checkout still works. The payment provider times out, so the app shows "we are confirming your payment" and retries from a queue.

**Deep dive:**
- Classify dependencies as critical or optional. Checkout payment is critical. Recommendations are optional.
- Fail fast with a short timeout. Do not let one slow call hold every thread.
- Use a cached fallback and mark it as stale in the response if needed.
- A circuit breaker stops calls to a failing service for a short time.
- Return `503` only when the core path truly cannot work.
- Alert and log every degraded mode. Users should not be the only ones who notice.
- Test with each dependency down before an incident happens.

![Animated: Q16. What is graceful degradation when a dependency is down?](images/anim-sec-22-18.svg)

---

## Quick revision: top 10 microservices questions

1. Monolith vs modular monolith vs microservices
2. Sync (HTTP/gRPC) vs async (queue/event)
3. gRPC: Protocol Buffers, HTTP/2, streaming, grpcurl
4. Proto versioning and `reserved` fields
5. Timeouts, retries with backoff/jitter, circuit breaker, bulkhead
6. Idempotency keys and safe retries
7. Data ownership, saga, outbox, idempotent consumers
8. Service discovery, mTLS, API gateway
9. Contract tests and independent deploys
10. Incident: trace slow dependency, contain with breaker/rollback

![Animated: Quick revision: top 10 microservices questions](images/anim-sec-22-12.svg)
