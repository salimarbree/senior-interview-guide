# ২৩. তুলনা ও বিকল্প: কোনটি কখন ব্যবহার করবেন

এখানে প্রতিটি প্রশ্ন দুই বা তার বেশি tool বা পদ্ধতির তুলনা করে। প্রতিটিতে পাবেন ছোট উত্তর, কোনটি কখন ব্যবহার করবেন, কেন, আর বিকল্প।

---

## সহজ উদাহরণ: SQL না NoSQL — অর্ডার সিস্টেমে সিদ্ধান্ত

**ছোট উত্তর:** ডাটার সম্পর্ক, transaction আর report দরকার হলে PostgreSQL। নমনীয় document আর অনেক লেখা/পড়া horizontal scale দরকার হলে MongoDB। সিদ্ধান্ত ধাপে ধাপে নিন।

**ধাপে ধাপে:**
1. ডাটার আকার দেখুন: order, item, payment একে অন্যের সাথে জড়িত।
2. টাকা আর stock একসাথে বদলাতে হবে? হ্যাঁ হলে ACID transaction দরকার।
3. JOIN আর report দরকার? SQL শক্তিশালী। শুধু একটি document পড়া? NoSQL মানায়।
4. Scale দেখুন: এক DB server যথেষ্ট হলে PostgreSQL; শত মিলিয়ন write হলে sharding ভাবুন।
5. Consistency দেখুন: টাকার ডাটায় strong consistency দরকার।
6. সিদ্ধান্ত: এই সিস্টেমে PostgreSQL, সাথে Redis cache।

```sql
BEGIN;
UPDATE products SET stock = stock - 1 WHERE id = 42 AND stock > 0;
INSERT INTO orders (user_id, product_id) VALUES (7, 42);
COMMIT;
```

![চলমান ফ্লো: ডাটার চাহিদা দেখে SQL না NoSQL বাছা](../images/anim-bn-23.svg)

**কী হচ্ছে:** প্রতিটি প্রশ্ন একটি চাহিদা যাচাই করে, আর চাহিদার সাথে মেলে এমন database বাছে।

**কেন হচ্ছে:** ভুল database বাছলে পরে transaction বা scale সমস্যা বড় হয়।

**ইন্টারভিউ টিপ:** বলুন, “জনপ্রিয়তা নয়, ডাটার সম্পর্ক, transaction, query আর scale দেখে database বাছি।”

![অ্যানিমেশন: সহজ উদাহরণ: SQL না NoSQL — অর্ডার সিস্টেমে সিদ্ধান্ত](../images/anim-bn-sec-23-1.svg)

---

## প্রশ্ন ১. Docker বনাম Kubernetes: পার্থক্য কী, কখন কোনটি?

**ছোট উত্তর:** Docker অ্যাপ প্যাকেজ করে এক মেশিনে container চালায়। Kubernetes সেই container অনেক মেশিন জুড়ে schedule আর scale করে। অ্যাপ build আর চালাতে Docker। অনেক service, self-healing, autoscaling আর rolling update দরকার হলে Kubernetes যোগ করুন।

**কখন কোনটি:**

| Docker বাছুন যখন | Kubernetes বাছুন যখন |
|---|---|
| এক server, ছোট টিম, local dev | অনেক service আর server, high availability |

**উদাহরণ:**
```bash
docker build -t myapp:1.2 . && docker run -p 8080:8080 myapp:1.2
kubectl apply -f deployment.yaml
```

**বিস্তারিত:**
- Docker হলো container format আর runtime। Image বানায় আর host-এ চালায়।
- Docker Compose এক host-এ কয়েকটি container চালায়। এটি cluster scheduler নয়।
- Kubernetes orchestrator। Desired state রাখে, ব্যর্থ Pod restart করে, load ছড়ায়।
- বিকল্প: সরল cluster-এ Docker Swarm আর Nomad; managed container-এ ECS, Cloud Run, App Runner।
- Kubernetes-এর শেখার আর চালানোর খরচ আছে। স্পষ্ট দরকার ছাড়া ছোট অ্যাপে যোগ করবেন না।
- দুটো একসাথে: Docker দিয়ে build, image push, তারপর Kubernetes চালায়।

![অ্যানিমেশন: প্রশ্ন ১. Docker বনাম Kubernetes: পার্থক্য কী, কখন কোনটি?](../images/anim-bn-sec-23-2.svg)

---

## প্রশ্ন ২. Container বনাম virtual machine: কোনটি কেন?

**ছোট উত্তর:** VM virtual hardware-এ পূর্ণ operating system চালায়। Container host OS kernel শেয়ার করে শুধু অ্যাপ আর library আলাদা রাখে। Container দ্রুত শুরু হয় আর কম memory নেয়। VM শক্তিশালী isolation দেয় আর আলাদা OS kernel চালাতে পারে।

**কখন কোনটি:**

| দরকার | সেরা পছন্দ |
|---|---|
| প্রতি host-এ অনেক অ্যাপ, দ্রুত start | Container |
| আলাদা OS kernel, শক্ত isolation | Virtual machine |

**বিস্তারিত:**
- প্রতিটি VM নিজের OS বহন করে: গিগাবাইট disk আর বেশি memory। Container image অ্যাপ আর তার dependency রাখে।
- Container host kernel শেয়ার করে। Kernel বাগ বা ভুল isolation প্রতিবেশীকে প্রভাবিত করতে পারে; VM hypervisor স্তর যোগ করে।
- Start time: VM সেকেন্ড থেকে মিনিট; container মিলিসেকেন্ড থেকে সেকেন্ড।
- বিকল্প: VM-তে KVM, VMware, cloud instance; container-এ containerd, Podman, Docker।
- কখনো দুটোই: VM-এ container চলে। Kubernetes node সাধারণত container চালানো VM।
- অবিশ্বস্ত tenant code বা কঠোর compliance-এ VM বা microVM (Firecracker) নিরাপদ।

![অ্যানিমেশন: প্রশ্ন ২. Container বনাম virtual machine: কোনটি কেন?](../images/anim-bn-sec-23-3.svg)

---

## প্রশ্ন ৩. Docker বনাম Podman: বিকল্প আর কখন কোনটি?

**ছোট উত্তর:** দুটোই OCI container build আর চালায়, Dockerfile দুটোতেই চলে। Docker daemon ব্যবহার করে যা সাধারণত root-এ চলে, আর সবচেয়ে প্রচলিত। Podman-এ daemon নেই আর rootless চলে, তাই security-কেন্দ্রিক বা CI পরিবেশে মানায়। টিম আর platform যা সমর্থন করে তা বাছুন।

**কখন কোনটি:**

| Docker বাছুন যখন | Podman বাছুন যখন |
|---|---|
| ডেভেলপার স্ট্যান্ডার্ড, Docker Desktop, Compose | Rootless, daemonless, CI security |

**উদাহরণ:**
```bash
docker build -t app . && docker run app
podman build -t app . && podman run app
```

**বিস্তারিত:**
- Docker-এ Docker Desktop আর সহজ developer অভিজ্ঞতা। Podman-এ সামলানো বা ভাঙার কেন্দ্রীয় daemon নেই।
- Rootless Podman container process পালালে ক্ষতি কমায়।
- Podman Kubernetes YAML থেকে Pod চালাতে পারে (`podman play kube`)। Local testing-এ সাহায্য করে।
- Compose সমর্থন: Podman `podman-compose` বা Docker Compose provider ব্যবহার করে। Compatibility ভিন্ন।
- বেশিরভাগ cluster-এ Kubernetes node CRI-O বা containerd ব্যবহার করে, Docker নয়।
- বিকল্প: containerd সাথে nerdctl, build-এ Buildah, cloud container build service।

![অ্যানিমেশন: প্রশ্ন ৩. Docker বনাম Podman: বিকল্প আর কখন কোনটি?](../images/anim-bn-sec-23-4.svg)

---

## প্রশ্ন ৪. Docker Compose বনাম Kubernetes: Compose কখন যথেষ্ট?

**ছোট উত্তর:** Compose এক মেশিনে কয়েকটি container বর্ণনা আর চালায়। Kubernetes cluster জুড়ে high availability, scaling আর self-healing দিয়ে চালায়। Local dev, test, ছোট single-host deployment-এ Compose। এক host যথেষ্ট না হলে বা operational feature দরকার হলে Kubernetes।

**কখন কোনটি:**

| Compose যথেষ্ট | Kubernetes দরকার |
|---|---|
| Local dev, CI test, ছোট এক server | অনেক host, HA, autoscaling, rolling deploy |

**বিস্তারিত:**
- Compose-এ service, network, volume, profile। পড়া সহজ আর এক কমান্ডে চলে।
- Compose container-কে অন্য host-এ সরায় না, auto-scale করে না, node জুড়ে rollout করে না।
- Kubernetes Service, Deployment, probe, ConfigMap, controller যোগ করে। বেশি setup আর দক্ষতা লাগে।
- ছোট production অ্যাপ reverse proxy-র পেছনে Compose দিয়ে চলতে পারে। পরিষ্কার backup আর restart plan রাখুন।
- Production-এ Kubernetes থাকলেও development-এ Compose ফাইল কাজে লাগে।
- বিকল্প: systemd unit, Nomad job, বা ছোট deployment-এ managed PaaS।

![অ্যানিমেশন: প্রশ্ন ৪. Docker Compose বনাম Kubernetes: Compose কখন যথেষ্ট?](../images/anim-bn-sec-23-5.svg)

---

## প্রশ্ন ৫. Kubernetes বনাম Docker Swarm বনাম Nomad: orchestrator বিকল্প

**ছোট উত্তর:** Kubernetes-এ সবচেয়ে বেশি feature, ecosystem আর managed offering। Docker Swarm সহজ আর Docker-এ বিল্ট-ইন, কিন্তু কম feature আর ধীর development। Nomad container আর non-container workload-এর সরল scheduler। Ecosystem আর hiring-এ Kubernetes; ছোট সরল cluster-এ Swarm বা Nomad।

**বিস্তারিত:**
- Kubernetes: Deployment, Service, Ingress, RBAC, autoscaling, operator। শক্ত ecosystem, বেশি জটিলতা।
- Swarm: `docker swarm init`, service, stack, built-in load balancing। শেখা সহজ, কমিউনিটি আর feature সীমিত।
- Nomad: এক binary, container, Java অ্যাপ, batch job schedule করে। HashiCorp ecosystem (Consul, Vault)-এর অংশ।
- Managed Kubernetes (EKS, GKE, AKS) control-plane কাজ সরায়। Self-managed control plane ছোট টিমের জন্য ভারী।
- দুই-তিন server-এ কয়েকটি service-এ Swarm বা Nomad যথেষ্ট হতে পারে।
- শুধু জনপ্রিয়তার জন্য tool বাছার আগে backup, upgrade, observability, টিমের দক্ষতা দেখুন।

![অ্যানিমেশন: প্রশ্ন ৫. Kubernetes বনাম Docker Swarm বনাম Nomad: orchestrator বিকল্প](../images/anim-bn-sec-23-6.svg)

---

## প্রশ্ন ৬. Helm বনাম Kustomize: Kubernetes config-এ কোনটি?

**ছোট উত্তর:** Helm Kubernetes manifest-কে value আর template সহ versioned chart-এ প্যাকেজ করে। Kustomize template ছাড়া ভিন্ন environment-এর জন্য সাধারণ YAML patch করে। Third-party software install-এ Helm। নিজের manifest dev, staging, prod-এ customize করতে Kustomize। দুটোই ব্যবহার করা যায়।

**উদাহরণ:**
```bash
helm install redis bitnami/redis -f values-prod.yaml
kubectl apply -k overlays/prod
```

**বিস্তারিত:**
- Helm: chart, `values.yaml`, release, rollback, repository। জটিল অ্যাপ install-এ ভালো।
- Kustomize: base আর overlay; `kubectl`-এ বিল্ট-ইন (`-k`)। সাধারণ YAML পড়ার মতো থাকে।
- অনেক `if` ব্লকে Helm template জটিল হতে পারে। Kustomize overlay YAML ডুপ্লিকেট করতে পারে।
- সাধারণ setup: third-party tool (Ingress controller, monitoring)-এ Helm, নিজের service-এ Kustomize।
- বিকল্প: Jsonnet, cdk8s, আর উপরে GitOps tool (Argo CD, Flux)।
- Secret সাধারণ value ফাইলে রাখবেন না। Secret manager বা sealed secret।

![অ্যানিমেশন: প্রশ্ন ৬. Helm বনাম Kustomize: Kubernetes config-এ কোনটি?](../images/anim-bn-sec-23-7.svg)

---

## প্রশ্ন ৭. Nginx বনাম HAProxy বনাম Envoy: কোন proxy কখন?

**ছোট উত্তর:** Nginx web server আর reverse proxy, static ফাইল, TLS, সরল load balancing-এ ভালো। HAProxy উচ্চ performance TCP/HTTP load balancer, শক্ত health check আর ACL সহ। Envoy আধুনিক L7 proxy, service mesh আর dynamic config-এর জন্য। Web serving-এ Nginx, শুধু load balancing-এ HAProxy, উন্নত L7 routing বা mesh-এ Envoy।

**বিস্তারিত:**
- Nginx: config ফাইল, caching, compression, static content, reverse proxy, মৌলিক L4/L7 balancing।
- HAProxy: শক্ত load balancing, সূক্ষ্ম ACL, health check, TCP mode, কম memory, stats socket।
- Envoy: HTTP/2 আর gRPC, xDS দিয়ে dynamic config, retry, circuit breaking, tracing। Istio আর অনেক API gateway ব্যবহার করে।
- বিকল্প: Traefik (Docker/Kubernetes-এ স্বয়ংক্রিয় service discovery), Caddy (স্বয়ংক্রিয় HTTPS), cloud LB (ALB, NLB)।
- বেশিরভাগ ছোট stack-এ শুধু Nginx বা cloud load balancer লাগে। Mesh বা gateway দরকার হলে Envoy।
- বাছার আগে TLS termination, health check, timeout, observability দেখুন।

![অ্যানিমেশন: প্রশ্ন ৭. Nginx বনাম HAProxy বনাম Envoy: কোন proxy কখন?](../images/anim-bn-sec-23-8.svg)

---

## প্রশ্ন ৮. Reverse proxy বনাম load balancer বনাম API gateway: পার্থক্য?

**ছোট উত্তর:** Reverse proxy server-এর সামনে বসে request পাঠায় (TLS, caching, compression)। Load balancer কয়েক server-এ traffic ছড়ায়। API gateway API-র কাজ যোগ করে: auth, rate limiting, routing, quota। এগুলো ওভারল্যাপ করে, এক tool একাধিক কাজ করতে পারে।

**বিস্তারিত:**
- Reverse proxy: backend ঠিকানা লুকায়, TLS terminate করে, cache করে, compress করে। যেমন অ্যাপের সামনে Nginx।
- Load balancer: health check আর traffic ভাগ করে; L4 (TCP) বা L7 (HTTP)। যেমন AWS ALB।
- API gateway: API key, JWT check, rate limit, request transform, developer portal। যেমন Kong বা AWS API Gateway।
- অনেক tool ওভারল্যাপ করে: Nginx, Envoy, cloud ALB proxy আর load balancer দুটোই হতে পারে; কিছু gateway load balance-ও করে।
- দরকার দেখে বাছুন: web serving, scaling, বা API management। কারণ ছাড়া তিনটিই স্তূপ করবেন না।
- যে স্তর traffic terminate করে সেখানেই health check আর observability রাখুন।

![অ্যানিমেশন: প্রশ্ন ৮. Reverse proxy বনাম load balancer বনাম API gateway: পার্থক্য?](../images/anim-bn-sec-23-9.svg)

---

## প্রশ্ন ৯. Stateful বনাম stateless service: কোনটি কখন?

**ছোট উত্তর:** Stateless service request-এর মধ্যে client ডাটা রাখে না; যেকোনো instance যেকোনো request সামলায়। Stateful service সেই instance-এ ডাটা বা session state রাখে। Stateless পছন্দ করুন, কারণ scale আর recover সহজ। State database, cache, বা object store-এ রাখুন।

**উদাহরণ:**
```text
Stateless: request -> any API pod -> database
Stateful:  request -> the pod that holds the session or disk
```

**বিস্তারিত:**
- Stateless service horizontal scale হয়, যেকোনো জায়গায় restart হয়, sticky session লাগে না।
- Database, file store, queue, দীর্ঘ connection-এ stateful design দরকার। সেগুলোতে StatefulSet বা managed service।
- Auth state Redis বা signed token-এ, ফাইল S3-তে, write database-এ।
- WebSocket server প্রতি connection-এ stateful। Sticky session বা শেয়ার করা pub/sub পরিকল্পনা করুন।
- বিকল্প: external session store, shared cache, বা stateless token।
- জিজ্ঞাসা করুন: "এই instance মরে গেলে কী হারায়?" উত্তর "কিছুই না" হলে stateless।

![অ্যানিমেশন: প্রশ্ন ৯. Stateful বনাম stateless service: কোনটি কখন?](../images/anim-bn-sec-23-10.svg)

---

## প্রশ্ন ১০. Layered বনাম hexagonal architecture: কখন দরকার?

**ছোট উত্তর:** Layered architecture code-কে controller, service, repository-তে ভাগ করে। Hexagonal (ports and adapters) business logic-কে কেন্দ্রে রাখে আর বাইরের জগৎকে interface দিয়ে জোড়ে। সরল layer দিয়ে শুরু করুন। অনেক I/O integration থাকলে আর সহজে টেস্ট বা বদলাতে চাইলে hexagonal।

**বিস্তারিত:**
- Layered: সহজ আর পরিচিত। ঝুঁকি: business logic controller বা ORM model-এ চুইয়ে পড়ে।
- Hexagonal: domain logic port (interface)-এর উপর নির্ভর করে। Adapter HTTP, DB, queue, payment client বাস্তবায়ন করে।
- Unit testing সহজ, কারণ test fake adapter ব্যবহার করতে পারে। Provider বদলাতেও সাহায্য করে।
- খরচ: বেশি class আর mapping code। এক database-এর CRUD অ্যাপে যোগ করবেন না।
- বিকল্প: clean architecture আর onion architecture — একই ধারণা ভিন্ন নামে।
- বাস্তবসম্মত থাকুন: একটি module বা service শুধু জটিল integration-এ port ব্যবহার করতে পারে।

![অ্যানিমেশন: প্রশ্ন ১০. Layered বনাম hexagonal architecture: কখন দরকার?](../images/anim-bn-sec-23-11.svg)

---

## প্রশ্ন ১১. CQRS বনাম CRUD: কখন আলাদা read আর write model?

**ছোট উত্তর:** CRUD read আর write-এ এক model ব্যবহার করে। CQRS (Command Query Responsibility Segregation) write model থেকে read model আলাদা করে। সাধারণ অ্যাপে CRUD। Read আর write-এর আকার, scale, বা performance চাহিদা খুব আলাদা হলে CQRS।

**বিস্তারিত:**
- CRUD সহজ: একই table-এ create, read, update, delete। বেশিরভাগ admin আর business অ্যাপে মানায়।
- CQRS command (write) আর query (read) আলাদা করে। Read model denormalized, cached, বা অন্য store-এ হতে পারে।
- উদাহরণ: order write model নিয়ম যাচাই করে; read model dashboard-এর জন্য pre-joined table।
- খরচ: event বা queue দিয়ে write আর read model sync জটিলতা আর eventual consistency যোগ করে।
- বিকল্প: materialized view, read replica, caching পূর্ণ CQRS ছাড়াই অনেক read সমস্যা সমাধান করে।
- পুরো সিস্টেমে নয়, আগে নির্দিষ্ট high-traffic অংশে CQRS।

![অ্যানিমেশন: প্রশ্ন ১১. CQRS বনাম CRUD: কখন আলাদা read আর write model?](../images/anim-bn-sec-23-12.svg)

---

## প্রশ্ন ১২. Event sourcing বনাম state-based persistence: কখন কোনটি?

**ছোট উত্তর:** State-based persistence শুধু entity-র বর্তমান অবস্থা রাখে। Event sourcing প্রতিটি পরিবর্তন event হিসেবে রাখে আর সেগুলো থেকে state বানায়। সাধারণ অ্যাপে state-based। ইতিহাস নিজেই গুরুত্বপূর্ণ হলে, audit, replay, বা time travel দরকার হলে event sourcing।

**বিস্তারিত:**
- State-based: `UPDATE orders SET status = 'paid'`। সহজ query আর migration।
- Event sourcing: `OrderPaid` আর `OrderShipped` event যোগ করুন। বর্তমান state event-এর fold।
- লাভ: পূর্ণ audit log, বাগের পরে state পুনর্গঠন, event-এ সাড়া, temporal query।
- খরচ: event schema versioning, snapshot, eventual consistency, খাড়া শেখার বাঁক।
- বিকল্প: state + audit table বা change data capture (CDC)। পূর্ণ event sourcing ছাড়াই ইতিহাস দেয়।
- Event sourcing এক bounded context-এ রাখুন, পুরো সিস্টেমে নয়।

![অ্যানিমেশন: প্রশ্ন ১২. Event sourcing বনাম state-based persistence: কখন কোনটি?](../images/anim-bn-sec-23-13.svg)

---

## প্রশ্ন ১৩. Polling বনাম long polling বনাম SSE বনাম WebSocket: কোন real-time পদ্ধতি?

**ছোট উত্তর:** Polling নিয়মিত server-কে জিজ্ঞাসা করে। Long polling ডাটা আসা পর্যন্ত request খোলা রাখে। SSE server থেকে ব্রাউজারে একমুখী stream রাখে। WebSocket দুইমুখী connection দেয়। সরল, কম ঘন update-এ polling; একমুখী live feed-এ SSE; chat আর দুইমুখী collaboration-এ WebSocket।

**কখন কোনটি:**

| দরকার | পদ্ধতি |
|---|---|
| কম update, সরল client | Polling |
| Server থেকে ব্রাউজারে live feed | SSE |
| Chat, game, দুইমুখী edit | WebSocket |

**বিস্তারিত:**
- Polling: সহজ, সব জায়গায় চলে। Request নষ্ট করে আর delay বাড়ায়; কম frequency update-এ।
- Long polling: polling-এর চেয়ে কম latency, কিন্তু connection আর server slot ধরে রাখে।
- SSE (Server-Sent Events): সাধারণ HTTP, auto-reconnect, text event; শুধু server থেকে client।
- WebSocket: দুইমুখী binary বা text, stateful, heartbeat আর scaling (sticky session বা pub/sub) দরকার।
- বিকল্প: webhook (server to server), push notification, managed real-time service।
- প্রতিটি পছন্দে proxy timeout, reconnect logic, auth, message আকার দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৩. Polling বনাম long polling বনাম SSE বনাম WebSocket: কোন real-time পদ্ধ](../images/anim-bn-sec-23-14.svg)

---

## প্রশ্ন ১৪. Webhook বনাম message queue: কখন push, কখন queue?

**ছোট উত্তর:** Webhook হলো event ঘটলে অন্য সিস্টেমে HTTP callback। Message queue event রাখে যতক্ষণ consumer প্রসেস না করে। External সিস্টেমকে জানাতে webhook। নির্ভরযোগ্য internal কাজ আর service decouple করতে queue।

**বিস্তারিত:**
- Webhook: URL-এ সরল HTTP POST। Retry, signature, timeout, আর duplicate সামলানো receiver দরকার।
- Queue: টেকসই storage, retry, backpressure, একাধিক consumer, decoupling। Receiver ডাউন থাকতে পারে।
- Webhook push আর জীবিত endpoint আশা করে। Queue message buffer করে।
- সাধারণ pattern: আসা webhook প্রসেসের আগে queue-তে দিন, যাতে দ্রুত `200` দেওয়া যায়।
- Security: signature বা shared secret যাচাই করুন; payload কখনো বিশ্বাস করবেন না। Validate আর rate limit করুন।
- বিকল্প: API polling, SSE, বা cloud event bus (EventBridge, Pub/Sub)।

![অ্যানিমেশন: প্রশ্ন ১৪. Webhook বনাম message queue: কখন push, কখন queue?](../images/anim-bn-sec-23-15.svg)

---

## প্রশ্ন ১৫. RabbitMQ বনাম SQS বনাম BullMQ: work queue বাছাই

**ছোট উত্তর:** RabbitMQ পূর্ণ message broker, routing আর acknowledgement সহ। SQS AWS-এর managed queue, ন্যূনতম operation। BullMQ Redis-backed queue, Node.js job-এ retry, delay, repeatable job সহ। AWS-এ সরল queue-তে SQS, জটিল routing-এ RabbitMQ, অ্যাপ Node.js আর Redis থাকলে BullMQ।

**বিস্তারিত:**
- RabbitMQ: exchange, queue, routing key, consumer group, ack/nack, dead-letter queue। Cluster আপনি চালান বা managed service-এ টাকা।
- SQS: standard আর FIFO queue, managed, স্বয়ংক্রিয় scale, at-least-once delivery। জটিল routing নেই; SNS বা EventBridge-র সাথে মেলান।
- BullMQ: Redis-এ queue, job event, retry, backoff, scheduled আর repeatable job, concurrency control। Node.js worker-এ ভালো।
- বিকল্প: Python-এ Redis বা RabbitMQ সহ Celery, NATS, cloud queue (Azure Service Bus, GCP Pub/Sub)।
- সবগুলো কোনো mode-এ at-least-once delivery দেয়। প্রতিটি job idempotent করুন।
- ভাষা, cloud, routing দরকার, আর কে চালাবে দেখে বাছুন।

![অ্যানিমেশন: প্রশ্ন ১৫. RabbitMQ বনাম SQS বনাম BullMQ: work queue বাছাই](../images/anim-bn-sec-23-16.svg)

---

## প্রশ্ন ১৬. Cron বনাম job queue বনাম workflow engine: background কাজ কীভাবে schedule করবেন?

**ছোট উত্তর:** Cron নির্দিষ্ট schedule-এ command চালায়। Job queue আলাদা task retry করে আর worker জুড়ে ছড়ায়। Workflow engine (Temporal, Airflow) state আর dependency সহ multi-step job চালায়। সরল periodic job-এ cron, async task-এ queue, দীর্ঘ multi-step process-এ workflow engine।

**বিস্তারিত:**
- Cron: এক লাইন, এক schedule। এক host-এ চলে, কয়েক replica duplicate করতে পারে। এক scheduler বা leader lock।
- Queue: চাহিদা অনুযায়ী enqueue, backoff সহ retry, concurrency, dead-letter queue। Spike আর ব্যর্থতা সামলায়।
- Workflow engine: টেকসই state, step retry, timer, human approval, visibility। Order fulfillment, ETL, saga-তে ভালো।
- বিকল্প: Kubernetes CronJob, platform scheduler, `setInterval` (web server-এ এড়ান)।
- Job idempotent হতে হবে; crash-এ side effect-এর পরে retry হতে পারে।
- শেষ সফল সময়, ব্যর্থতা, বাড়ন্ত queue depth মনিটর করুন।

![অ্যানিমেশন: প্রশ্ন ১৬. Cron বনাম job queue বনাম workflow engine: background কাজ কীভাবে sched](../images/anim-bn-sec-23-17.svg)

---

## প্রশ্ন ১৭. Push বনাম pull deployment: কোন pipeline নিরাপদ?

**ছোট উত্তর:** Push deployment-এ CI server বা cluster-এ পরিবর্তন পাঠায়। Pull deployment (GitOps)-এ cluster-এর ভেতরের agent Git থেকে desired state টেনে নেয়। Cluster-এ pull নিরাপদ, কারণ CI-তে cluster write access লাগে না, আর drift Git-এ দেখা যায়।

**বিস্তারিত:**
- Push: CI build করে, তারপর `kubectl apply` বা SSH deploy চালায়। সহজ, কিন্তু CI-তে শক্তিশালী credential থাকে আর state Git থেকে সরে যেতে পারে।
- Pull: Argo CD বা Flux Git দেখে পরিবর্তন apply করে। Cluster টানে; CI শুধু image tag বা manifest আপডেট করে।
- Pull Git history দিয়ে audit আর rollback দেয়, আর হাতে করা পরিবর্তন self-heal করে।
- Push সরল server (rsync, systemd) আর serverless deploy-এ তখনো মানায়।
- Git-এ secret সাবধানে: sealed secret, SOPS, বা external secret store।
- যেভাবেই হোক: least privilege, approval, rollback পথ। ডিফল্টে CI-কে cluster-admin দেবেন না।

![অ্যানিমেশন: প্রশ্ন ১৭. Push বনাম pull deployment: কোন pipeline নিরাপদ?](../images/anim-bn-sec-23-18.svg)

---

## প্রশ্ন ১৮. PostgreSQL বনাম MySQL: পার্থক্য আর কখন কোনটি?

**ছোট উত্তর:** দুটোই পরিপক্ব relational database। PostgreSQL-এ সমৃদ্ধ type, শক্তিশালী SQL feature, extension। MySQL সরল আর shared hosting ও পুরোনো অ্যাপে ব্যাপক সমর্থিত। নতুন API আর জটিল query-তে PostgreSQL; stack, provider, বা টিম ইতিমধ্যে MySQL-নির্ভর হলে MySQL।

**কখন কোনটি:**

| PostgreSQL বাছুন যখন | MySQL বাছুন যখন |
|---|---|
| JSONB, array, extension, জটিল query | সরল LAMP stack বা বিদ্যমান MySQL |

**বিস্তারিত:**
- PostgreSQL: JSONB, array, range type, partial index, materialized view, window function, আর PostGIS, pgvector-র মতো extension।
- MySQL (InnoDB): শক্ত transaction আর replication, সহজ hosting, বড় user base। InnoDB ডিফল্ট engine; MyISAM-এ transaction নেই।
- Concurrency: PostgreSQL MVCC আর সমৃদ্ধ transaction model; MySQL InnoDB-ও MVCC, ভিন্ন isolation ডিফল্ট। নিজের workload টেস্ট করুন।
- দুটোতেই replication আর managed option: RDS, Aurora, Cloud SQL, PlanetScale (MySQL)।
- বিকল্প: MariaDB (MySQL fork), embedded-এ SQLite, managed cloud database।
- যে database টিম চালাতে, backup করতে, tune করতে পারে সেটিই বাছুন।

![অ্যানিমেশন: প্রশ্ন ১৮. PostgreSQL বনাম MySQL: পার্থক্য আর কখন কোনটি?](../images/anim-bn-sec-23-19.svg)

---

## প্রশ্ন ১৯. SQLite বনাম PostgreSQL: SQLite কখন যথেষ্ট?

**ছোট উত্তর:** SQLite এক ফাইলের embedded database, server নেই। PostgreSQL client-server database, concurrent write, বড় ডাটা, অনেক connection-এর জন্য। Local অ্যাপ, test, cache, কম write-এর single-host service-এ SQLite। কয়েক app instance একসাথে লিখলে বা ডাটা বড় হলে PostgreSQL।

**বিস্তারিত:**
- SQLite-এ server process, credential, network লাগে না। Backup মানে কপি বা backup API।
- SQLite একবারে এক writer দেয়। WAL mode-এ read একসাথে চলে, কিন্তু ভারী write concurrency অপেক্ষা করে।
- PostgreSQL অনেক concurrent writer, role, replication, extension সামলায়।
- Mobile অ্যাপ, desktop tool, এক মেশিনে analytics, test database-এ SQLite ভালো।
- এক server-এ mostly read production SQLite-তে চলতে পারে, যদি single-node সীমা মানেন আর WAL আচরণ টেস্ট করেন।
- বিকল্প: replication সহ SQLite-র libSQL/Turso, বা local analytical query-তে DuckDB।

![অ্যানিমেশন: প্রশ্ন ১৯. SQLite বনাম PostgreSQL: SQLite কখন যথেষ্ট?](../images/anim-bn-sec-23-20.svg)

---

## প্রশ্ন ২০. OLTP বনাম OLAP: transactional বনাম analytical database

**ছোট উত্তর:** OLTP database লাইভ অ্যাপের (order, user) অনেক ছোট read আর write সামলায়। OLAP database analytics-এর (dashboard, report) বড় scan আর aggregation সামলায়। অ্যাপে row-oriented OLTP database আর analytics-এ column-oriented বা warehouse system।

**কখন কোনটি:**

| Workload | Database ধরন |
|---|---|
| অনেক ছোট transaction | OLTP (PostgreSQL, MySQL) |
| বড় scan আর report | OLAP (ClickHouse, BigQuery, Redshift) |

**বিস্তারিত:**
- OLTP-তে key-তে index, দ্রুত point lookup, ছোট transaction, উচ্চ concurrency দরকার।
- OLAP কয়েক column জুড়ে কোটি row scan করে। Columnar storage আর compression দ্রুত করে।
- OLTP primary-তে ভারী report চালালে অ্যাপ ধীর হয়। Read replica, warehouse, বা CDC pipeline।
- বিকল্প: ছোট analytics-এ PostgreSQL materialized view; local analysis-এ DuckDB।
- ডাটা OLTP থেকে OLAP-এ যায় ETL/ELT বা change data capture (Debezium) দিয়ে।
- এক database দুটোর জন্যই সেরা ধরে নেবেন না। আসল query-র জন্য ডিজাইন করুন।

![অ্যানিমেশন: প্রশ্ন ২০. OLTP বনাম OLAP: transactional বনাম analytical database](../images/anim-bn-sec-23-21.svg)

---

## প্রশ্ন ২১. Managed database বনাম self-hosted database: trade-off

**ছোট উত্তর:** Managed database cloud provider চালায়: backup, patching, failover, scaling আংশিক স্বয়ংক্রিয়। Self-hosted বেশি নিয়ন্ত্রণ দেয় আর বড় স্থির scale-এ সস্তা হতে পারে, কিন্তু সব operation টিমের দায়িত্ব। শক্ত কারণ আর database টিম না থাকলে managed দিয়ে শুরু করুন।

**বিস্তারিত:**
- Managed (RDS, Cloud SQL, Aurora, Azure SQL): স্বয়ংক্রিয় backup, point-in-time restore, replica, monitoring, security patch।
- Self-hosted: version, extension, OS tuning, খরচে পূর্ণ নিয়ন্ত্রণ। Backup, upgrade, failover, on-call আপনি সামলান।
- Managed service কিছু setting আর extension সীমিত করে, আর খরচ instance আকার আর I/O-র সাথে বাড়ে।
- Self-hosting-এর লুকানো খরচ: সময়, দক্ষতা, incident ঝুঁকি। শুধু server bill নয়, মোট খরচ তুলনা করুন।
- বিকল্প: managed Kubernetes operator, বিশেষ vendor-এর DBaaS, বা serverless database।
- Exit plan রাখুন: সাধারণ SQL, টেস্ট করা backup, নিয়মিত restore drill।

![অ্যানিমেশন: প্রশ্ন ২১. Managed database বনাম self-hosted database: trade-off](../images/anim-bn-sec-23-22.svg)

---

## প্রশ্ন ২২. Primary বনাম read replica: কখন read replica-তে পাঠাবেন?

**ছোট উত্তর:** Primary write নেয় আর তাজা read দেয়। Read replica primary কপি করে শুধু read-only query দেয়। Reporting আর ভারী read replica-তে পাঠান, কিন্তু নিজের write primary থেকে পড়ুন বা replication lag সামলান।

**উদাহরণ:**
```text
write:  app -> primary
read:   dashboard -> replica
read-after-write: app -> primary (or wait for replay)
```

**বিস্তারিত:**
- Replica primary-র load কমায় আর অন্য region-এ local read দিতে পারে।
- Replication সাধারণত async: replica মিলিসেকেন্ড থেকে সেকেন্ড পিছিয়ে থাকতে পারে।
- Read-your-writes: ইউজার ডাটা আপডেটের পরে primary থেকে পড়ুন বা transaction position ট্র্যাক করুন।
- Replica write bottleneck ঠিক করে না। Write তখনো এক primary-তে যায়।
- Failover replica-কে promote করে, সময় লাগে আর শেষ কয়েক transaction হারাতে পারে।
- বিকল্প: caching, materialized view, write scaling-এ sharding।

![অ্যানিমেশন: প্রশ্ন ২২. Primary বনাম read replica: কখন read replica-তে পাঠাবেন?](../images/anim-bn-sec-23-23.svg)

---

## প্রশ্ন ২৩. UUID বনাম auto-increment integer ID: trade-off

**ছোট উত্তর:** Auto-increment integer ছোট, দ্রুত, sortable, কিন্তু count প্রকাশ করে আর স্বাধীন service জুড়ে কাজ করে না। UUID বিশ্বব্যাপী অনন্য আর প্রকাশে নিরাপদ, কিন্তু বড় আর random UUID index locality নষ্ট করে। ভেতরে big integer; service জুড়ে ID বানাতে হলে UUIDv7 বা ULID।

**বিস্তারিত:**
- Integer ID: ৮ byte, ধারাবাহিক B-tree insert, সহজ join। Business volume প্রকাশ করে আর URL-এ অনুমানযোগ্য।
- Random UUIDv4: ১৬ byte, অনুমানযোগ্য নয়, কিন্তু random insert B-tree index ভাঙে। PostgreSQL-এ `uuid` বা time-ordered ID-তে `uuidv7()`।
- UUIDv7/ULID: time-ordered, তাই index locality UUIDv4-র চেয়ে অনেক ভালো।
- ধারাবাহিক ID প্রকাশ enumeration সহজ করে। তবু প্রতিটি object-এ authorization check দিন।
- বিকল্প: Snowflake-ধাঁচের ID (time + worker + sequence) আর database-generated ID।
- Record কীভাবে বানান তার সাথে মেলে ID বাছুন: এক database না অনেক service।

![অ্যানিমেশন: প্রশ্ন ২৩. UUID বনাম auto-increment integer ID: trade-off](../images/anim-bn-sec-23-24.svg)

---

## প্রশ্ন ২৪. Optimistic বনাম pessimistic locking: কখন কোনটি?

**ছোট উত্তর:** Optimistic locking transaction-কে স্বাধীনভাবে পড়তে দেয়, তারপর commit-এর আগে version নম্বর দেখে। Pessimistic locking আগেই row lock করে, অন্যরা অপেক্ষা করে। Conflict কম হলে optimistic। Conflict সম্ভাব্য বা retry দামি হলে pessimistic।

**উদাহরণ:**
```sql
-- optimistic: version check
UPDATE products SET stock = stock - 1, version = version + 1
WHERE id = 5 AND version = 7;   -- 0 rows updated = conflict, retry

-- pessimistic
SELECT stock FROM products WHERE id = 5 FOR UPDATE;
```

**বিস্তারিত:**
- Optimistic: `version` column যোগ করুন (বা updated_at তুলনা)। Update কোনো row না মিললে reload করে retry।
- Pessimistic: `SELECT ... FOR UPDATE` commit পর্যন্ত lock ধরে। অন্যরা ব্লক বা `nowait`/`skip_locked`-এ ব্যর্থ।
- Lock সহ লম্বা transaction timeout আর deadlock বানায়। Locked অংশ ছোট রাখুন।
- সরল counter-এ atomic `UPDATE ... SET x = x - 1` বা `F()` expression প্রায়ই দুটোর চেয়ে ভালো।
- Optimistic retry-তে সীমা দরকার; বেশি contention-এ অনেক retry কাজ নষ্ট করে।
- বিকল্প: retry সহ serializable isolation, বা queue-based single-writer processing।

![অ্যানিমেশন: প্রশ্ন ২৪. Optimistic বনাম pessimistic locking: কখন কোনটি?](../images/anim-bn-sec-23-25.svg)

---

## প্রশ্ন ২৫. Database-এ full-text search বনাম dedicated search engine

**ছোট উত্তর:** Database full-text search (PostgreSQL `tsvector`, MySQL FULLTEXT) সরল, transactional, ছোট-মাঝারি ডাটায় ঠিক। Dedicated search engine (Elasticsearch, OpenSearch, Meilisearch) relevance tuning, typo tolerance, facet, scale যোগ করে। Database দিয়ে শুরু; search quality বা volume দাবি করলে search engine।

**বিস্তারিত:**
- PostgreSQL: `tsvector`, `tsquery`, GIN index, ranking, stemming। মাঝারি table-এ মৌলিক search-এ ভালো।
- Search engine: typo tolerance, synonym, highlighting, faceted filter, ভাষা analyzer, horizontal scaling।
- আলাদা index আরেকটি সিস্টেম: sync lag, reindex job, ব্যর্থতা, backup। সত্যের উৎস database-এ রাখুন।
- Sync পদ্ধতি: background job, CDC (Debezium), বা dual write (dual write এড়ান, drift করে)।
- বিকল্প: fuzzy matching-এ PostgreSQL trigram (`pg_trgm`), hosted search service।
- নতুন সিস্টেম যোগ করার আগে relevance আর latency মাপুন।

![অ্যানিমেশন: প্রশ্ন ২৫. Database-এ full-text search বনাম dedicated search engine](../images/anim-bn-sec-23-26.svg)

---

## প্রশ্ন ২৬. Redis বনাম local in-memory cache: shared বনাম per-process cache

**ছোট উত্তর:** Local in-memory cache (LRU map) এক process-এর ভেতরে থাকে আর ন্যানোসেকেন্ডে পড়ে, কিন্তু প্রতি instance-এর নিজের কপি আর restart-এ ডাটা হারায়। Redis instance জুড়ে শেয়ার করা cache, TTL, eviction, persistence option সহ, network খরচে। ছোট গরম ডাটায় local cache; শেয়ার করা state আর বড় cache-এ Redis।

**বিস্তারিত:**
- Local cache: network hop নেই, খুব দ্রুত, কিন্তু instance জুড়ে অসামঞ্জস্যপূর্ণ আর process memory-তে সীমিত। TTL বা version দিয়ে invalidate।
- Redis: এক শেয়ার করা দৃশ্য, TTL, eviction policy, অনেক app instance জুড়ে কাজ করে। Network round trip আর বাড়তি dependency যোগ করে।
- সাধারণ pattern: দুই স্তরের cache, Redis-এর সামনে local LRU। Local TTL খুব ছোট রাখুন।
- কয়েক instance চালালে session ডাটা বা rate limit counter local cache-এ রাখবেন না।
- বিকল্প: Memcached, CDN edge cache, database materialized view।
- Hit rate আর memory মনিটর করুন। যতটা বাঁচায় তার চেয়ে বেশি খরচ করলে cache বাদ দিন।

![অ্যানিমেশন: প্রশ্ন ২৬. Redis বনাম local in-memory cache: shared বনাম per-process cache](../images/anim-bn-sec-23-27.svg)

---

## প্রশ্ন ২৭. RBAC বনাম ABAC: কোন permission model?

**ছোট উত্তর:** RBAC role-কে permission দেয়, user role পায় (admin, editor, viewer)। ABAC attribute দেখে সিদ্ধান্ত নেয় (user department, resource owner, সময়, অবস্থান)। সরল, স্থির role-এ RBAC। নিয়ম context-নির্ভর আর অনেক সমন্বয়ে role বিস্ফোরিত হলে ABAC।

**বিস্তারিত:**
- RBAC: `role -> permissions`। বোঝা আর audit সহজ। নিয়ম বাড়লে role explosion হতে পারে।
- ABAC: "manager নিজের department-এ $5,000-এর নিচে expense approve করতে পারে" ধাঁচের policy। বেশি নমনীয়, টেস্ট কঠিন।
- বিকল্প: sharing আর nested resource-এ ReBAC (relationship-based, Google Zanzibar-এর মতো); policy engine OPA বা Casbin।
- বেশিরভাগ অ্যাপ RBAC + object ownership check ("এটা কি আমার order?") দিয়ে শুরু করে। বেশি engineer করবেন না।
- প্রতিটি request-এ সার্ভারে authorization প্রয়োগ করুন। UI লুকানো security নয়।
- সংবেদনশীল permission পরিবর্তনে audit log দিন।

![অ্যানিমেশন: প্রশ্ন ২৭. RBAC বনাম ABAC: কোন permission model?](../images/anim-bn-sec-23-28.svg)

---

## প্রশ্ন ২৮. Hashing বনাম encryption বনাম encoding: কখন কোনটি?

**ছোট উত্তর:** Hashing একমুখী আর integrity বা password যাচাই করে। Encryption key দিয়ে উল্টো করা যায় আর গোপন ডাটা রক্ষা করে। Encoding (Base64, URL encoding) শুধু আকার বদলায়, security নয়। Password-এ hashing, at rest বা transit-এ গোপন ডাটায় encryption, transport format-এ encoding।

**বিস্তারিত:**
- Password hash: salt সহ bcrypt, scrypt, বা Argon2। একমুখী আর ইচ্ছা করে ধীর।
- Integrity hash: SHA-256 বা BLAKE2 ডাটা বদলেছে কি না দেখে। Authentication-এ secret key সহ HMAC।
- Encryption: ডাটায় AES-256-GCM বা ChaCha20-Poly1305; transit-এ TLS। Key manage করতে হবে।
- Encoding: Base64 encryption নয়। যে কেউ decode করে। Password বা token লুকানো ভেবে রাখবেন না।
- Security সিদ্ধান্তে MD5 বা SHA-1 কখনো নয়। Password-এ কাঁচা SHA-256 এড়ান।
- বিকল্প: মূল মান না রেখে reference রাখতে tokenization আর masking।

![অ্যানিমেশন: প্রশ্ন ২৮. Hashing বনাম encryption বনাম encoding: কখন কোনটি?](../images/anim-bn-sec-23-29.svg)

---

## প্রশ্ন ২৯. Symmetric বনাম asymmetric encryption: কখন কোনটি?

**ছোট উত্তর:** Symmetric encryption encrypt আর decrypt-এ এক শেয়ার করা key ব্যবহার করে; দ্রুত, বাল্ক ডাটায়। Asymmetric encryption encrypt-এ public key আর decrypt-এ private key; key distribution সমাধান করে। TLS দুটোই ব্যবহার করে: key মেলাতে asymmetric, তারপর traffic-এ symmetric।

**বিস্তারিত:**
- Symmetric: AES-GCM, ChaCha20-Poly1305। দ্রুত, ফাইল, database, session-এ ভালো। Key নিরাপদে শেয়ার করা কঠিন অংশ।
- Asymmetric: RSA, ECDSA/ECDH, Ed25519। Signature, certificate, key exchange-এ।
- বড় ডাটা সরাসরি RSA দিয়ে encrypt করবেন না। Symmetric key RSA দিয়ে encrypt করুন, বা hybrid encryption।
- Signature encryption নয়: private key sign করে, public key verify করে, message পড়ার মতো থাকে।
- বিকল্প: at rest ডাটায় KMS দিয়ে envelope encryption (data key + master key)।
- Algorithm পছন্দের চেয়ে key rotation আর নিরাপদ storage বেশি গুরুত্বপূর্ণ।

![অ্যানিমেশন: প্রশ্ন ২৯. Symmetric বনাম asymmetric encryption: কখন কোনটি?](../images/anim-bn-sec-23-30.svg)

---

## প্রশ্ন ৩০. VPN বনাম bastion host বনাম zero-trust access: private server-এ নিরাপদে কীভাবে পৌঁছাবেন?

**ছোট উত্তর:** VPN user-কে private network-এ বসায়। Bastion host network-এর ভেতরে শক্ত করা jump server, যার মাধ্যমে SSH। Zero-trust access (Cloudflare Tunnel, Tailscale, Teleport) পূর্ণ network path ছাড়াই per-user, per-service access দেয়। ছোট টিমে bastion বা zero-trust; চওড়া private network access দরকারে VPN।

**বিস্তারিত:**
- VPN: network-level access। Segment না করলে একটি আক্রান্ত device অনেক internal host-এ পৌঁছায়।
- Bastion: ছোট attack surface, SSH session-এর কেন্দ্রীয় audit, private subnet-এ public IP নেই।
- Zero-trust: identity-aware proxy, স্বল্প আয়ুর certificate, per-service authorization, পূর্ণ audit।
- SSH key স্বল্প আয়ুর (certificate) বা agent-এ থাকবে, কখনো শেয়ার নয়।
- বিকল্প: AWS Systems Manager Session Manager (খোলা port নেই), Teleport, cloud IAP।
- যেটাই বাছুন, MFA, logging, least privilege যোগ করুন।

![অ্যানিমেশন: প্রশ্ন ৩০. VPN বনাম bastion host বনাম zero-trust access: private server-এ নিরাপদ](../images/anim-bn-sec-23-31.svg)

---

## প্রশ্ন ৩১. Firewall বনাম WAF বনাম rate limiting: কোনটি কী ব্লক করে?

**ছোট উত্তর:** Firewall IP, port, protocol দিয়ে traffic allow বা block করে। WAF HTTP request-এ SQL injection, XSS-র মতো আক্রমণ দেখে। Rate limiting প্রতি client-এ request সীমিত করে abuse আর brute force থামায়। আলাদা সমস্যা; production-এ প্রায়ই তিনটিই।

**বিস্তারিত:**
- Firewall বা security group: network layer (L3/L4)। শুধু port 80/443 public; database private।
- WAF: HTTP layer (L7)। OWASP আক্রমণ, bot management, IP reputation-এর নিয়ম। আসল ইউজার ব্লক না করতে tune করুন।
- Rate limiting: IP, user, বা API key অনুযায়ী সীমা। `Retry-After` সহ `429`; শেয়ার করা count-এ Redis।
- WAF business logic বাগ ঠিক করে না। অ্যাপেও validate আর authorize করুন।
- বিকল্প: reverse proxy নিয়ম, API gateway policy, cloud DDoS সুরক্ষা।
- ব্লক করা request log করুন আর spike-এ alert, কিন্তু secret বা পূর্ণ body log করবেন না।

![অ্যানিমেশন: প্রশ্ন ৩১. Firewall বনাম WAF বনাম rate limiting: কোনটি কী ব্লক করে?](../images/anim-bn-sec-23-32.svg)

---

## প্রশ্ন ৩২. Service-to-service auth-এ mTLS বনাম API key বনাম JWT

**ছোট উত্তর:** mTLS দুই দিকের certificate দিয়ে প্রতিটি service-র পরিচয় প্রমাণ করে আর connection encrypt করে। API key সরল shared secret, মৌলিক পরিচয়ে ভালো কিন্তু ফাঁস হলে দুর্বল। JWT signed claim আর scope বহন করে, delegated identity-তে ভালো। শক্ত zero-trust-এ mesh সহ mTLS; scoped call-এ স্বল্প আয়ুর JWT; কম ঝুঁকির access-এ API key।

**বিস্তারিত:**
- mTLS: client আর server certificate দেখায়, CA যাচাই করে। শক্ত পরিচয়, স্বল্প আয়ুর cert-এ স্বয়ংক্রিয় rotation। PKI আর certificate management লাগে।
- API key: integrate সহজ, কিন্তু দীর্ঘ আয়ুর, সূক্ষ্ম scope কঠিন, log বা URL-এ প্রায়ই ফাঁস। Header-এ রাখুন আর rotate করুন।
- JWT: issuer sign করে, public key দিয়ে যাচাই, `sub`, `aud`, `scope`, `exp` বহন করে। ছোট expiry আর audience check দরকার।
- কোন বিকল্পই target service-এ authorization check-এর দরকার সরায় না।
- বিকল্প: identity provider সহ OAuth2 client credentials, timestamp সহ signed request (HMAC)।
- সব জায়গায় TLS, এমনকি cluster-এর ভেতরেও, বা তা দেওয়া mesh।

![অ্যানিমেশন: প্রশ্ন ৩২. Service-to-service auth-এ mTLS বনাম API key বনাম JWT](../images/anim-bn-sec-23-33.svg)

---

## প্রশ্ন ৩৩. SAML বনাম OIDC: কোন SSO protocol, কখন?

**ছোট উত্তর:** দুটোই single sign-on (SSO) protocol। SAML XML ব্যবহার করে, enterprise identity provider আর পুরোনো SaaS-এ প্রচলিত। OIDC (OpenID Connect) JSON আর OAuth 2 token ব্যবহার করে, web, mobile, API-র আধুনিক পছন্দ। নতুন অ্যাপে OIDC; গ্রাহক দাবি করলে তবেই SAML।

**বিস্তারিত:**
- SAML 2.0: XML assertion সহ ব্রাউজার redirect। শক্ত enterprise সমর্থন, verbose আর debug কঠিন।
- OIDC: OAuth 2-র উপর। user identity সহ signed ID token (JWT) আর API-র access token দেয়।
- OIDC mobile, SPA, service-to-service flow-এ ভালো। SAML ব্রাউজার-কেন্দ্রিক।
- Library বা hosted identity provider (Keycloak, Auth0, Okta, Entra ID) ব্যবহার করুন। SSO নিজে বানাবেন না।
- বিকল্প: OAuth provider দিয়ে social login; internal সিস্টেমে OIDC দিয়ে সরাসরি enterprise SSO।
- প্রতিটি token-এ issuer, audience, signature, expiry যাচাই করুন।

![অ্যানিমেশন: প্রশ্ন ৩৩. SAML বনাম OIDC: কোন SSO protocol, কখন?](../images/anim-bn-sec-23-34.svg)

---

## প্রশ্ন ৩৪. PII at-rest encryption বনাম tokenization বনাম masking: কখন কোনটি?

**ছোট উত্তর:** At-rest encryption key দিয়ে উল্টো করা যায় এমনভাবে সংরক্ষিত ডাটা রক্ষা করে। Tokenization সংবেদনশীল ডাটাকে random token দিয়ে বদলায় আর মূল মান নিরাপদ vault-এ রাখে। Masking দেখানো আর log-এ মানের অংশ লুকায়। সংরক্ষিত PII-তে encryption, card ডাটা আর সীমিত identifier-এ tokenization, screen আর log-এ masking।

**বিস্তারিত:**
- At-rest encryption: KMS-managed key সহ AES-GCM। Key permission দিয়ে access সীমিত। অ্যাপ থেকে ডাটা লুকায় না।
- Tokenization: অ্যাপ `card_tok_9f3a`-র মতো token রাখে; vault সেটিকে আসল মানে মেলায়। PCI scope আর blast radius কমায়।
- Masking: UI আর log-এ `**** 4242` দেখান। পূর্ণ PII, token, বা secret কখনো log করবেন না।
- Key management: key rotate, environment আলাদা, কে decrypt করতে পারে সীমিত।
- বিকল্প: format-preserving encryption, data loss prevention (DLP), analytics-এ pseudonymization।
- Data retention আর deletion নিয়মও ঠিক করুন। Encrypted ডাটারও deletion process দরকার।

![অ্যানিমেশন: প্রশ্ন ৩৪. PII at-rest encryption বনাম tokenization বনাম masking: কখন কোনটি?](../images/anim-bn-sec-23-35.svg)

---

## প্রশ্ন ৩৫. GitHub Actions বনাম Jenkins বনাম GitLab CI: কোন CI tool, কখন?

**ছোট উত্তর:** GitHub-এর প্রজেক্টে বড় marketplace সহ GitHub Actions সহজ। GitLab CI GitLab repo, MR, registry-র সাথে সংযুক্ত। Jenkins self-hosted আর খুব নমনীয়, কিন্তু server আর plugin আপনি সামলান। স্পষ্ট কারণে self-host না করলে code host-এর বিল্ট-ইন CI বাছুন।

**বিস্তারিত:**
- GitHub Actions: `.github/workflows`-এ YAML workflow, hosted বা self-hosted runner, reusable action। Private repo-তে runner minute অনুযায়ী খরচ।
- GitLab CI: `.gitlab-ci.yml`, বিল্ট-ইন container registry, environment, merge request pipeline।
- Jenkins: Groovy pipeline, হাজারো plugin, যেকোনো জায়গায় চলে। Plugin upgrade আর security patch আপনার দায়িত্ব।
- বিকল্প: CircleCI, Buildkite, Drone, cloud build service (CodeBuild, Cloud Build)।
- Self-hosted runner private network বা বড় build-এ সাহায্য করে, কিন্তু patching আর isolation লাগে।
- Secret CI secret store-এ রাখুন আর third-party action commit SHA-তে pin করুন।

![অ্যানিমেশন: প্রশ্ন ৩৫. GitHub Actions বনাম Jenkins বনাম GitLab CI: কোন CI tool, কখন?](../images/anim-bn-sec-23-36.svg)

---

## প্রশ্ন ৩৬. Git merge বনাম rebase: কখন কোনটি?

**ছোট উত্তর:** Merge দুই history জোড়ে আর merge commit দিয়ে branch গঠন রাখে। Rebase আপনার commit-কে target branch-এর উপরে সরায় আর নতুন hash সহ সরল history দেয়। History পরিষ্কার রাখতে নিজের feature branch merge-এর আগে rebase করুন। অন্যরা ব্যবহার করা শেয়ার করা বা push করা branch কখনো rebase করবেন না।

**উদাহরণ:**
```bash
git fetch origin
git rebase origin/main    # private feature branch
# then open a PR and merge
```

**বিস্তারিত:**
- Merge: শেয়ার করা branch-এ নিরাপদ, সঠিক history রাখে, merge commit যোগ করে। অনেক merge-এ history ব্যস্ত দেখাতে পারে।
- Rebase: commit ID বদলায়। অন্যরা আপনার branch pull করলে তাদের history আলাদা হয় আর reset করতে হয়।
- Squash merge: PR-কে main-এ এক commit করে। পরিষ্কার history, কিন্তু আলাদা commit হারায়।
- Rebase-এ conflict মিটিয়ে আবার test চালান। Local update-এ `git pull --rebase`।
- নিয়ম: local বা private branch rebase; শেয়ার করা merge।
- বিকল্প: squash merge, merge queue, বড় পরিবর্তনে stacked PR।

![অ্যানিমেশন: প্রশ্ন ৩৬. Git merge বনাম rebase: কখন কোনটি?](../images/anim-bn-sec-23-37.svg)

---

## প্রশ্ন ৩৭. Terraform বনাম Pulumi বনাম Ansible: কোন tool কোন কাজে?

**ছোট উত্তর:** Terraform আর Pulumi infrastructure-as-code tool, cloud resource বানায়। Ansible বিদ্যমান মেশিনে server আর software configure করে। Infrastructure provision-এ Terraform বা Pulumi; configuration management-এ বা মেশিন আগে থেকে থাকলে Ansible।

**বিস্তারিত:**
- Terraform: declarative HCL, state file, প্রায় সব cloud-এর provider, apply-এর আগে plan। শক্ত ecosystem; state remote-এ lock সহ রাখতে হবে।
- Pulumi: একই model TypeScript, Python, Go, বা C#-এ। টিম আসল programming ভাষা পছন্দ করলে ভালো।
- Ansible: SSH-এ agentless, YAML playbook, package install, config deploy, ad-hoc task-এ ভালো। Cloud resource state ট্র্যাক করতে আদর্শ নয়।
- বিকল্প: OpenTofu (Terraform fork), CloudFormation, CDK, আর Chef বা Puppet-এর মতো configuration tool।
- অনেক টিম দুটোই: Terraform VM বা cluster বানায়, Ansible (বা cloud-init) configure করে।
- State আর secret নিরাপদে রাখুন, PR-এ plan review করুন।

![অ্যানিমেশন: প্রশ্ন ৩৭. Terraform বনাম Pulumi বনাম Ansible: কোন tool কোন কাজে?](../images/anim-bn-sec-23-38.svg)

---

## প্রশ্ন ৩৮. Prometheus বনাম Datadog বনাম CloudWatch: monitoring বিকল্প

**ছোট উত্তর:** Prometheus open-source metric, label আর PromQL সহ, সাধারণত self-hosted বা managed service। Datadog hosted observability platform: metric, log, trace, dashboard, alert, অনেক integration। CloudWatch AWS-native log, metric, alarm। Kubernetes আর খরচ নিয়ন্ত্রণে Prometheus, managed all-in-one-এ Datadog, মৌলিক AWS monitoring-এ CloudWatch।

**বিস্তারিত:**
- Prometheus: pull model, exporter, PromQL, Alertmanager; local disk (TSDB)। দীর্ঘ retention-এ Thanos, Mimir, বা managed service।
- Datadog: agent, APM, log, dashboard, anomaly alert। শুরু দ্রুত, usage-ভিত্তিক খরচ দ্রুত বাড়তে পারে।
- CloudWatch: স্বয়ংক্রিয় AWS metric, Logs Insights, alarm, EventBridge। Custom app metric-এ agent বা SDK।
- বিকল্প: Grafana Cloud, New Relic, Elastic Observability, vendor-neutral instrumentation-এ OpenTelemetry।
- ভবিষ্যতে vendor বদলাতে পারে হলে OpenTelemetry দিয়ে instrument করুন।
- Cardinality আর label খরচ দেখুন। উচ্চ-cardinality label (user id, id সহ URL) দামি।

![অ্যানিমেশন: প্রশ্ন ৩৮. Prometheus বনাম Datadog বনাম CloudWatch: monitoring বিকল্প](../images/anim-bn-sec-23-39.svg)

---

## প্রশ্ন ৩৯. ELK বনাম Loki বনাম CloudWatch Logs: কোন log stack?

**ছোট উত্তর:** ELK (Elasticsearch, Logstash, Kibana) শক্তিশালী full-text search আর analytics দেয়, বেশি খরচ আর operation-এ। Loki শুধু label index করে, Grafana-তে log-এ সস্তা। CloudWatch Logs সরল আর AWS-এ native, Logs Insights query সহ। গভীর search-এ ELK, সাশ্রয়ী Kubernetes log-এ Loki, AWS-native সরলতায় CloudWatch।

**বিস্তারিত:**
- ELK/OpenSearch: ingest pipeline, full-text index, dashboard। Memory আর tuning লাগে; log volume খরচ বাড়ে।
- Loki: compressed log line রাখে, label (service, pod, namespace) index করে। LogQL দিয়ে query। Prometheus আর Grafana-র সাথে ভালো।
- CloudWatch Logs: AWS service আর agent থেকে সহজ collection। Retention setting খরচ নিয়ন্ত্রণ করে; Logs Insights দিয়ে query।
- বিকল্প: Datadog Logs, Splunk, managed Grafana Cloud।
- Structured JSON log করুন, request id রাখুন, দরকার অনুযায়ী retention দিন। Secret বা PII log করবেন না।
- Ingest খরচ দেখুন: debug log sample করুন বা noisy field বাদ দিন।

![অ্যানিমেশন: প্রশ্ন ৩৯. ELK বনাম Loki বনাম CloudWatch Logs: কোন log stack?](../images/anim-bn-sec-23-40.svg)

---

## প্রশ্ন ৪০. Symptom বনাম cause-এ alert: কোনটি page করবে?

**ছোট উত্তর:** Symptom-based alert ইউজার ক্ষতিগ্রস্ত হলে জ্বলে: উচ্চ error rate, ধীর response, ব্যর্থ checkout। Cause-based alert internal metric-এ জ্বলে, যেমন CPU বেশি বা queue বাড়ছে। Paging-এ symptom alert, dashboard বা early warning ticket-এ cause alert। Page জ্বললে ইউজার ক্ষতিগ্রস্ত বা ক্ষতিগ্রস্ত হতে চলেছে।

**বিস্তারিত:**
- ভালো paging alert: "5xx rate > 2% ৫ মিনিট" বা "checkout success rate 95%-এর নিচে"। এখনই ইউজার সমস্যায় আছে বলে।
- Cause alert: "CPU > 80%", "disk 85% ভরা", "এক replica ডাউন"। Context-এ দরকারি, কিন্তু একা প্রায়ই noisy।
- কম latency সহ উচ্চ CPU স্বাভাবিক load, incident নয়। User-facing SLO burn alert ভালো।
- SLO burn-rate alert (fast আর slow window) দিয়ে noise ছাড়া আসল সমস্যা আগে ধরুন।
- প্রতিটি paging alert-এ runbook, owner, স্পষ্ট action দরকার।
- Alert fatigue বিপদ: noisy alert নিয়মিত মুছুন বা downgrade করুন।

![অ্যানিমেশন: প্রশ্ন ৪০. Symptom বনাম cause-এ alert: কোনটি page করবে?](../images/anim-bn-sec-23-41.svg)

---

## প্রশ্ন ৪১. Load testing বনাম stress testing বনাম soak testing

**ছোট উত্তর:** Load testing প্রত্যাশিত traffic-এ সিস্টেম দেখে। Stress testing সীমা ছাড়িয়ে breaking point আর failure mode খুঁজে। Soak testing ঘণ্টার পর ঘণ্টা স্বাভাবিক traffic চালিয়ে leak আর slowdown ধরে। Capacity বদলের আগে load test, সীমা জানতে stress test, দীর্ঘ চলা release-এর আগে soak test।

**বিস্তারিত:**
- Load test: প্রত্যাশিত peak traffic আর হয়তো ১.৫ গুণ। Latency, error rate, throughput, resource use মাপুন।
- Stress test: ব্যর্থ না হওয়া পর্যন্ত বাড়ান। কীভাবে ব্যর্থ হয় দেখুন: graceful 503, timeout, বা পূর্ণ collapse।
- Soak test: স্থির load-এ ৪–২৪ ঘণ্টা। Memory leak, connection leak, disk growth, log fill ধরে।
- Tool: k6, Locust, JMeter, Gatling, cloud load testing service।
- Production-আকারের environment আর ডাটায় টেস্ট করুন। ছোট test DB মিথ্যা আত্মবিশ্বাস দেয়।
- শুধু CPU নয়, limit-এ পৌঁছানো দেখুন (connection pool, file descriptor, rate limit)।

![অ্যানিমেশন: প্রশ্ন ৪১. Load testing বনাম stress testing বনাম soak testing](../images/anim-bn-sec-23-42.svg)

---

## প্রশ্ন ৪২. Microservice-এ contract testing বনাম end-to-end testing

**ছোট উত্তর:** End-to-end testing আসল service সহ পুরো সিস্টেম চালায় আর integration ফাঁক ধরে, কিন্তু ধীর আর flaky। Contract testing দেখে প্রতিটি consumer আর provider request-response আকারে একমত, দ্রুত আর আলাদাভাবে। প্রতি PR-এ contract test আর অল্প গুরুত্বপূর্ণ end-to-end test।

**বিস্তারিত:**
- Contract test: consumer প্রত্যাশা দেয় (Pact বা schema test); provider নিজের CI-তে যাচাই করে। পূর্ণ environment লাগে না।
- E2E test: আসল service চালু বা ডেকে user journey দেখে। Contract যেসব মিস করে (routing, auth, ডাটা, timing) ধরে।
- E2E suite ধীর আর ভঙ্গুর হয়; শুধু উপরের গুরুত্বপূর্ণ flow রাখুন।
- Contract test deploy-এর আগে breaking API change ধরে, কিন্তু আসল network বা database আচরণ টেস্ট করে না।
- বিকল্প: schema validation (OpenAPI, Protobuf), consumer-driven contract, Testcontainers দিয়ে integration test।
- Contract version করুন আর দুই দিকের CI-তে compatibility check চালান।

![অ্যানিমেশন: প্রশ্ন ৪২. Microservice-এ contract testing বনাম end-to-end testing](../images/anim-bn-sec-23-43.svg)

---

## প্রশ্ন ৪৩. Pytest বনাম unittest: Python testing tool

**ছোট উত্তর:** unittest standard library-তে, class আর `assertEqual` method ব্যবহার করে। Pytest-এ সরল `assert`, fixture, parametrization, plugin, কম boilerplate। নতুন প্রজেক্টে pytest; stdlib-only code বা পুরোনো suite-এ unittest তখনো চলে।

**উদাহরণ:**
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

**বিস্তারিত:**
- Pytest `test_*.py` function খুঁজে, বিস্তারিত failure output দেয়, unittest test-ও চালায়।
- Fixture `yield` দিয়ে setup আর teardown সামলায়; `parametrize` এক test অনেক input-এ চালায়।
- Plugin: pytest-django, pytest-asyncio, pytest-cov, parallel run-এ pytest-xdist।
- unittest সবসময় পাওয়া যায় আর Java-ধাঁচের টিমের পরিচিত; `setUp`/`tearDown` আর test discovery আছে।
- বিকল্প: nose2 (পুরোনো), pytest-এর সাথে property-based testing-এ Hypothesis।
- যেভাবেই হোক, test দ্রুত, স্বাধীন, পড়ার মতো রাখুন।

![অ্যানিমেশন: প্রশ্ন ৪৩. Pytest বনাম unittest: Python testing tool](../images/anim-bn-sec-23-44.svg)

---

## প্রশ্ন ৪৪. Celery বনাম RQ বনাম Dramatiq: Python background job tool

**ছোট উত্তর:** Celery সবচেয়ে feature-সমৃদ্ধ Python task queue, অনেক broker আর scheduler। RQ সরল আর সরাসরি Redis ব্যবহার করে, ছোট অ্যাপে দারুণ। Dramatiq আধুনিক সরল task queue, retry আর middleware সহ। জটিল workflow আর ecosystem-এ Celery; সরল Redis-ভিত্তিক job-এ RQ বা Dramatiq।

**বিস্তারিত:**
- Celery: broker (RabbitMQ, Redis, SQS), chain, group, chord, beat দিয়ে periodic task, অনেক result backend। বেশি config আর চলমান অংশ।
- RQ: শুধু Redis, সরল API, বিল্ট-ইন scheduler আর dashboard (rq-dashboard)। Job importable function হতে হবে।
- Dramatiq: Redis বা RabbitMQ, সরল API, retry, rate limit, middleware system।
- বিকল্প: Arq (asyncio), Huey, custom worker সহ cloud queue।
- সবগুলোতেই idempotent job, monitoring, dead-letter পথ দরকার।
- সবচেয়ে বড় feature list নয়, workflow দরকার মেটানো সবচেয়ে সরল tool বাছুন।

![অ্যানিমেশন: প্রশ্ন ৪৪. Celery বনাম RQ বনাম Dramatiq: Python background job tool](../images/anim-bn-sec-23-45.svg)

---

## প্রশ্ন ৪৫. pip বনাম Poetry বনাম uv: Python dependency tool

**ছোট উত্তর:** pip package install করে আর `requirements.txt`-এ চলে। Poetry lock file আর `pyproject.toml` দিয়ে dependency, virtual env, packaging সামলায়। uv খুব দ্রুত package আর project manager, pip, virtualenv ইত্যাদিও বদলায়। নতুন প্রজেক্টে uv বা Poetry; pip তখনো সর্বজনীন ভিত্তি।

**বিস্তারিত:**
- pip: সরল, সব জায়গায়, ডিফল্টে lock file নেই। Pinned install-এ `venv` আর `pip-tools`-এর সাথে মেলান।
- Poetry: `pyproject.toml`, lock file, dependency group, build আর publish। Library আর অ্যাপে ভালো।
- uv: Rust-ভিত্তিক, খুব দ্রুত, lock file, `pyproject.toml`-এ চলে, Python version সামলায়, `pip`/`venv`-র drop-in বিকল্প।
- বিকল্প: Conda (data science, non-Python dependency), PDM, Hatch।
- অ্যাপে সবসময় lock file commit করুন আর CI ও production-এ সেখান থেকে install করুন।
- Library-তে version range আর সমর্থিত ন্যূনতম-সর্বোচ্চ version টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ৪৫. pip বনাম Poetry বনাম uv: Python dependency tool](../images/anim-bn-sec-23-46.svg)

---

## প্রশ্ন ৪৬. npm বনাম pnpm বনাম Yarn: Node package manager

**ছোট উত্তর:** npm Node.js-এর সাথে আসে আর ডিফল্ট। Yarn (Berry) workspace আর Plug'n'Play সহ আধুনিক CLI যোগ করে। pnpm দ্রুত আর content-addressable store থেকে hard-link করে disk বাঁচায়। তিনটিই একই registry-তে চলে। ডিফল্টে npm; monorepo আর disk দক্ষতায় pnpm; ইতিমধ্যে Yarn-এ থাকা টিমে Yarn।

**বিস্তারিত:**
- npm: Node-এর সাথে bundled, lockfile `package-lock.json`, workspace সমর্থিত। সরল আর সর্বজনীন।
- pnpm: কঠোর `node_modules`, symlinked store, দ্রুত install, শক্ত monorepo সমর্থন; lockfile `pnpm-lock.yaml`।
- Yarn: classic v1 আর Berry v2+ অনেক আলাদা। Berry-তে Plug'n'Play (`node_modules` নেই) আর zero-install। টিম আর tool compatibility দেখুন।
- এক প্রজেক্টে কখনো lockfile মেশাবেন না। এক package manager বাছুন আর CI-তে সেটিই।
- বিকল্প: Bun-এর package manager (দ্রুত, নতুন) আর version management-এ corepack।
- Lockfile commit করুন আর CI-তে frozen install (`npm ci`, `pnpm install --frozen-lockfile`)।

![অ্যানিমেশন: প্রশ্ন ৪৬. npm বনাম pnpm বনাম Yarn: Node package manager](../images/anim-bn-sec-23-47.svg)

---

## প্রশ্ন ৪৭. Express বনাম Fastify বনাম NestJS: Node.js web framework

**ছোট উত্তর:** Express ন্যূনতম, পুরোনো, সবচেয়ে বড় middleware ecosystem, কিন্তু বিল্ট-ইন validation বা গঠন নেই। Fastify দ্রুত, schema-ভিত্তিক, API-র জন্য তৈরি। NestJS গঠনবদ্ধ framework, module, decorator, dependency injection সহ বড় টিমের জন্য। ছোট অ্যাপে Express, দ্রুত API-তে Fastify, বড় TypeScript প্রজেক্টে NestJS।

**বিস্তারিত:**
- Express 4: সরল routing আর middleware। Express 5 ভালো async error handling যোগ করে। Validation, logging, গঠন আপনি বাছেন।
- Fastify: JSON schema validation, serialization, hook, logging (pino) বিল্ট-ইন, উচ্চ throughput।
- NestJS: opinionated architecture, DI, module, decorator, ভেতরে Express বা Fastify সমর্থন করে। বেশি শেখার বাঁক আর boilerplate।
- বিকল্প: Hono (হালকা, edge আর Node-এ চলে), Koa, Elysia (Bun)।
- টিমের আকার আর TypeScript দরকার দেখুন। ছোট service-এ NestJS প্রায়ই লাগে না।
- সব framework-এ: input validate, async error সামলান, request size limit দিন।

![অ্যানিমেশন: প্রশ্ন ৪৭. Express বনাম Fastify বনাম NestJS: Node.js web framework](../images/anim-bn-sec-23-48.svg)

---

## প্রশ্ন ৪৮. Jest বনাম Vitest বনাম Mocha: JavaScript test runner

**ছোট উত্তর:** Jest পরিপক্ব আর feature-সমৃদ্ধ, mocking, snapshot, বড় ecosystem সহ। Vitest দ্রুত, Vite-native, বেশিরভাগ Jest API-র সাথে compatible। Mocha ন্যূনতম runner, assertion আর mocking library আপনি বাছেন। Vite প্রজেক্টে Vitest, বেশিরভাগ React আর Node প্রজেক্টে Jest, legacy বা custom setup-এ Mocha।

**বিস্তারিত:**
- Jest: বিল্ট-ইন matcher, mock, snapshot, coverage। Tuning ছাড়া বড় প্রজেক্টে ধীর হতে পারে।
- Vitest: Vite-র transform pipeline, দ্রুত watch mode, native ESM আর TypeScript সমর্থন, Jest-compatible API।
- Mocha: নমনীয় runner, Chai (assertion) আর Sinon (mock) সহ। বেশি wiring, কিন্তু যেকোনো জায়গায় চলে।
- বিকল্প: ছোট dependency-মুক্ত প্রজেক্টে Node-এর বিল্ট-ইন `node:test` runner।
- Test নির্ধারিত রাখুন: সময়, নেটওয়ার্ক, randomness mock করুন।
- Parallel-এ test চালান, কিন্তু শেয়ার করা state আর database আলাদা রাখুন।

![অ্যানিমেশন: প্রশ্ন ৪৮. Jest বনাম Vitest বনাম Mocha: JavaScript test runner](../images/anim-bn-sec-23-49.svg)

---

## প্রশ্ন ৪৯. Webpack বনাম Vite বনাম Turbopack: frontend build tool

**ছোট উত্তর:** Webpack সবকিছু bundle করে, বড় plugin ecosystem, অনেক legacy setup-এ চলে। Vite dev-এ source ফাইল native serve করে তাৎক্ষণিক start দেয় আর production build-এ Rollup ব্যবহার করে। Turbopack Webpack-এর Rust-ভিত্তিক উত্তরসূরি, Next.js ব্যবহার করে। নতুন SPA আর library প্রজেক্টে Vite; প্রজেক্ট ইতিমধ্যে Webpack-নির্ভর হলে Webpack; Next.js-এ Turbopack।

**বিস্তারিত:**
- Webpack: loader আর plugin, code splitting, Module Federation। শক্তিশালী কিন্তু config-heavy আর dev startup ধীর।
- Vite: native ESM আর HMR সহ dev server, Rollup production build, সরল config, ভালো default।
- Turbopack: incremental Rust bundler, Next.js dev-এ দ্রুত refresh। পরিপক্বতা আর ecosystem এখনো বাড়ছে।
- বিকল্প: library-তে Rollup, দ্রুত transform-এ esbuild, zero-config-এ Parcel।
- শুধু dev গতি নয়, production output দেখুন: bundle আকার, caching, browser সমর্থন।
- Build time আর bundle আকার আগে-পরে না মেপে build tool বদলাবেন না।

![অ্যানিমেশন: প্রশ্ন ৪৯. Webpack বনাম Vite বনাম Turbopack: frontend build tool](../images/anim-bn-sec-23-50.svg)

---

## প্রশ্ন ৫০. API versioning: URL path বনাম header বনাম query string — কোনটি কখন?

**ছোট উত্তর:** URL path versioning (`/v1/orders`) স্পষ্ট, route আর test সহজ, log-এ দেখা যায়। Header versioning (`Accept: application/vnd.api.v1+json`) URL পরিষ্কার রাখে কিন্তু debug আর test কঠিন। Query string versioning (`?version=1`) সহজ কিন্তু URL নোংরা করে আর মিস করা সহজ। শক্ত কারণ না থাকলে public API-তে URL path versioning।

**উদাহরণ:**
```text
GET /v1/orders          # URL path versioning
Accept: application/vnd.api.v2+json   # header versioning
```

**বিস্তারিত:**
- Public API: path versioning client, doc, gateway, monitoring-এর জন্য পরিষ্কার।
- Header versioning কঠোর REST style-এ মানায় আর URL বদলায় না, কিন্তু caching, routing, log-এ বাড়তি যত্ন লাগে।
- Query versioning internal API-তে চলতে পারে; public partner API-তে এড়ান।
- Additive পরিবর্তন (নতুন optional field) প্রায়ই নতুন version চায় না। Breaking পরিবর্তন চায়।
- বিকল্প: consumer-level version negotiation, বা resource contract অনুযায়ী আলাদা endpoint।
- Deprecation plan: ঘোষণা, sunset তারিখ, পুরোনো version ব্যবহার মনিটর, তারপর সরান।

![অ্যানিমেশন: প্রশ্ন ৫০. API versioning: URL path বনাম header বনাম query string — কোনটি কখন?](../images/anim-bn-sec-23-51.svg)
