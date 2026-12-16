# ২. Docker

![Docker image layers and multi-stage build](../images/docker-image.png)

## প্রশ্ন ১০. Image ও Container-এর পার্থক্য কী?

**ছোট উত্তর:** Image হলো read-only template, যা layer দিয়ে তৈরি। Container হলো image-এর চলমান instance, যার উপরে একটি পাতলা writable layer থাকে। Class আর object-এর মতো।

**বিস্তারিত:**
- Dockerfile থেকে image build হয়। প্রতিটি instruction একটি layer যোগ বা বদল করে।
- Layer cache ও image-এর মধ্যে শেয়ার হয়। এতে disk ও download time বাঁচে।
- Container-এর নিজের writable layer থাকে, যা container মুছলে হারিয়ে যায় — volume না ব্যবহার করলে।
- `docker image ls`, `docker ps`, `docker inspect`, `docker history` দিয়ে দেখতে পারেন।

---

## প্রশ্ন ১১. Docker build cache কীভাবে কাজ করে? ভালো Dockerfile কীভাবে লিখবেন?

**ছোট উত্তর:** Instruction ও তার input না বদলালে Docker cache করা layer ব্যবহার করে। তাই কম বদলানো কাজ আগে, source code শেষে রাখুন।

**খারাপ উদাহরণ:**
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm ci
CMD ["node", "server.js"]
```
Code বদলালেই `COPY . .` invalid হয়, dependency আবার install হয়।

**ভালো উদাহরণ:**
```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN adduser -D appuser
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER appuser
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

**বিস্তারিত:**
- আগে dependency file কপি করুন, install করুন, তারপর source কপি করুন।
- `.dockerignore` দিয়ে `node_modules`, `.git`, test, secret বাদ দিন।
- Version pin করুন: `node:20.11-alpine`, `node:latest` নয়।
- `RUN` ধাপ একসাথে করুন এবং একই layer-এ package cache মুছুন।
- `COPY --chown` দিয়ে file-এর owner app user বানান।
- CI-তে `docker build --cache-from` দিয়ে আগের build-এর cache ব্যবহার করা যায়।

---

## প্রশ্ন ১২. Multi-stage build কী?

**ছোট উত্তর:** একটি Dockerfile-এ একাধিক `FROM` stage। প্রথম stage সব tool দিয়ে compile করে, শেষ stage শুধু output কপি করে। ফলে image ছোট ও নিরাপদ হয়।

**বিস্তারিত:**
- সুবিধা: ছোট image, কম vulnerability, production-এ source বা compiler থাকে না।
- `COPY --from=stage-name /path /dest` দিয়ে কপি করুন।
- Static binary (Go, Rust) হলে শেষ stage `FROM scratch` বা distroless হতে পারে।
- BuildKit-এ stage গুলো সমান্তরালে build হতে পারে (`docker buildx`)।
- `--target` দিয়ে নির্দিষ্ট stage-এ থামানো যায়, test stage-এর জন্য ভালো।

---

## প্রশ্ন ১৩. ENTRYPOINT ও CMD-এর পার্থক্য?

**ছোট উত্তর:** ENTRYPOINT হলো নির্দিষ্ট executable। CMD হলো default argument, যা সহজে বদলানো যায়।

```dockerfile
ENTRYPOINT ["/app/server"]
CMD ["--port", "8080"]
```
- `docker run img --port 9090` → CMD বদলায়।
- `docker run --entrypoint /bin/sh img` → ENTRYPOINT বদলায়।
- Shell form (`sh -c ...`) নয়, exec form (JSON array) ব্যবহার করুন। Shell form-এ app PID 1 হয় না, তাই SIGTERM পায় না।

---

## প্রশ্ন ১৪. Volume ও Bind Mount-এর পার্থক্য?

| | Volume | Bind mount |
|---|--------|------------|
| কে manage করে | Docker | Host path |
| কোথায় থাকে | Docker-এর storage area | Host-এর যেকোনো folder |
| ব্যবহার | Persistent data, database | Development (live code), config |
| Performance | সব platform-এ ভালো | Mac/Windows-এ ধীর হতে পারে |

**বিস্তারিত:**
- Volume container মুছলেও থাকে। `docker volume create`, `ls`, `prune` ব্যবহার করুন।
- `tmpfs` mount data memory-তে রাখে। সাময়িক sensitive file-এর জন্য ভালো।
- Container-এর writable layer-এ লেখা data container মুছলে হারায়।
- Kubernetes-এ volume Pod-level এবং PersistentVolumeClaim দিয়ে manage হয়।

---

## প্রশ্ন ১৫. Container isolation কীভাবে কাজ করে?

**ছোট উত্তর:** Linux namespace ঠিক করে process কী দেখবে। cgroup ঠিক করে কতটুকু resource ব্যবহার করতে পারবে।

**বিস্তারিত:**
- **Namespace:** PID, network, mount, UTS (hostname), IPC, user — প্রতিটি আলাদা দেখায়।
- **cgroup:** CPU ও memory limit এবং হিসাব রাখে।
- **Capability:** container-এর root-কে host root-এর চেয়ে কম ক্ষমতা দেওয়া যায়।
- **Seccomp / AppArmor:** কোন system call করা যাবে তা নিয়ন্ত্রণ করে।
- **Union filesystem (overlayfs):** layer ভিত্তিক filesystem, copy-on-write সহ।
- Container host kernel শেয়ার করে। এরা VM নয়। Kernel exploit হলে host-এ পালানো সম্ভব, তাই non-root চালান ও host patch করুন।

**Container বনাম VM:**

| | VM | Container |
|---|----|-----------|
| Kernel | নিজের | Host-এর সাথে শেয়ার |
| Start time | সেকেন্ড–মিনিট | মিলিসেকেন্ড |
| Size | GB | MB |
| Isolation | শক্তিশালী | Process-level |

---

## প্রশ্ন ১৬. Docker networking mode কী কী?

- **bridge (default):** container virtual IP পায়। একই user-defined bridge-এর container নাম দিয়ে একে অপরকে পায়।
- **host:** container host network সরাসরি ব্যবহার করে। Isolation নেই, দ্রুত।
- **none:** কোনো network নেই।
- **overlay:** multi-host networking (Swarm)।
- **macvlan:** container physical network-এ নিজের MAC/IP পায়।

**বিস্তারিত:**
- `docker run -p 8080:80 img` → host-এর 8080-এ container-এর 80 publish করে (NAT)।
- User-defined network-এ Docker-এর embedded DNS container name resolve করে।
- Compose-এ service name দিয়ে কথা বলে: `http://db:5432`।
- App-কে container-এর ভেতরে `127.0.0.1` নয়, `0.0.0.0`-এ listen করাতে হবে।

---

## প্রশ্ন ১৭. Container সাথে সাথে বন্ধ হয়ে যায়। কীভাবে debug করবেন?

1. `docker ps -a` → exit code দেখুন।
2. `docker logs <id>` → output দেখুন।
3. Exit code: `0` = স্বাভাবিক exit, `1` = app error, `137` = SIGKILL (প্রায়ই OOM), `143` = SIGTERM।
4. `docker inspect <id>` → `OOMKilled`, environment, command, mount দেখুন।
5. Shell চালান: `docker run -it --entrypoint /bin/sh img`।
6. Missing env var, ভুল command path, `127.0.0.1`-এ bind, missing library — এগুলো চেক করুন।

---

## প্রশ্ন ১৮. Image ছোট ও নিরাপদ কীভাবে করবেন?

- ছোট base (alpine, distroless, scratch)।
- Multi-stage build।
- Production-এ দরকার না হলে package manager, compiler, shell রাখবেন না।
- Non-root user, নির্দিষ্ট UID।
- সম্ভব হলে read-only root filesystem (`read_only: true`, temp-এর জন্য tmpfs)।
- Capability বাদ দিন: `cap_drop: [ALL]`, শুধু দরকারি যোগ করুন।
- Deterministic deploy-এর জন্য digest দিয়ে image pin করুন।
- CI-তে scan করুন (Trivy, Grype)। Patch-এর জন্য base নিয়মিত rebuild করুন।
- Secret image-এ রাখবেন না। Build time-এ দরকার হলে `RUN --mount=type=secret`।

---

## প্রশ্ন ১৯. Docker Compose কখন ব্যবহার করবেন?

**ছোট উত্তর:** Local development ও ছোট deploy-এ multi-container app চালানোর জন্য। সব service, network, volume একটি `compose.yaml`-এ থাকে।

```yaml
services:
  api:
    build: .
    ports: ["8080:8080"]
    environment:
      DATABASE_URL: postgres://app:pass@db:5432/app
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      retries: 5
volumes:
  pgdata:
```
- `depends_on` + `service_healthy` দিয়ে DB প্রস্তুত হওয়া পর্যন্ত অপেক্ষা করে।
- বড় production cluster-এর জন্য নয়; সেখানে Kubernetes বা container platform ব্যবহার করুন।
- `docker compose up -d`, `logs`, `down`, `config`।

---

## প্রশ্ন ২০. Container stop করলে কী হয়? Graceful shutdown কী?

**ছোট উত্তর:** Docker PID 1-কে SIGTERM পাঠায়। নির্দিষ্ট সময়ে (default ১০ সেকেন্ড) না থামলে SIGKILL পাঠায়।

**বিস্তারিত:**
- App-কে SIGTERM handle করতে হবে: নতুন request নেওয়া বন্ধ, চলমান কাজ শেষ, DB connection বন্ধ, exit 0।
- Exec-form ENTRYPOINT ব্যবহার করুন যাতে app PID 1 হয়, নয়তো `tini`-র মতো init (`docker run --init`)।
- Kubernetes-এ সময়সীমা `terminationGracePeriodSeconds`।

---

## প্রশ্ন ২১. `docker run hello-world` চালালে ভেতরে কী ঘটে?

1. Docker CLI daemon-কে বলে।
2. Daemon দেখে image local-এ আছে কি না। না থাকলে registry থেকে layer করে pull করে।
3. Container তৈরি করে: writable layer, namespace, cgroup, network setup।
4. ENTRYPOINT/CMD চালায়।
5. Process print করে exit করে। `--rm` না দিলে stopped container থেকে যায়।

---

## Scenario প্রশ্ন

**"Production-এ container OOMKilled হচ্ছে। কী করবেন?"**
1. `docker inspect`-এ `State.OOMKilled: true` দেখুন (Kubernetes-এ `kubectl describe pod`)।
2. App-এর memory আচরণ দেখুন: leak, বড় request, streaming নেই।
3. Limit সত্যিই কম হলে বাড়ান। Leak ঠিক করুন।
4. JVM/Node-এর heap limit container limit-এর ভেতরে রাখুন (যেমন `-XX:MaxRAMPercentage=75`)।
5. Memory ব্যবহারে alert দিন।

**"Image ১.৫ GB। কীভাবে ছোট করবেন?"**
- `docker history` বা `dive` দিয়ে বড় layer খুঁজুন।
- Multi-stage build, slim base, build tool ও cache বাদ, `.dockerignore`।
- Package cache একই `RUN` layer-এ মুছুন।
