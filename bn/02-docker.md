# ২. Docker

![Docker image layers and multi-stage build](../images/docker-image.png)

## সহজ উদাহরণ: Docker Compose দিয়ে অ্যাপ ও ডাটাবেস

**ছোট উত্তর:** একটি কমান্ডে অ্যাপ ও ডাটাবেস—দুটি কনটেইনার একসাথে চালু হয়। তারা প্রাইভেট নেটওয়ার্কে সার্ভিসের নাম দিয়ে কথা বলে। ডাটা থাকে ভলিউমে।

**ধাপে ধাপে:**
1. `docker compose up` কম্পোজ ফাইল পড়ে দুটি সার্ভিস চালু করে।
2. Compose একটি প্রাইভেট নেটওয়ার্ক বানায়; দুটি কনটেইনার সেখানে যোগ দেয়।
3. ডাটাবেস ভলিউম নিয়ে চালু হয় এবং হেলথ চেক পাস করে।
4. অ্যাপ ডাটাবেস রেডি হলে চালু হয় এবং ৮০৮০ পোর্ট খোলে।
5. ব্রাউজারে `localhost:8080` খুললে অ্যাপ চলে; রিস্টার্ট করলেও ডাটা থাকে।

![চলমান ফ্লো: Docker Compose দিয়ে অ্যাপ ও ডাটাবেস চালু](../images/anim-bn-02.svg)

**কী হচ্ছে:** অ্যাপ কনটেইনার ডাটাবেসকে `db` নামে খুঁজছে, আর ডাটা কনটেইনারের বাইরে ভলিউমে লেখা হচ্ছে।

**কেন হচ্ছে:** কনটেইনারের ভেতরের ফাইল মুছে যায়, তাই ডাটা আলাদা রাখতে হয়। আর IP বদলায় বলে নাম দিয়ে খোঁজা হয়।

**ইন্টারভিউ টিপ:** বলুন, "লোকাল ডেভেলপমেন্টে Compose যথেষ্ট; প্রোডাকশনে সাধারণত অর্কেস্ট্রেটর লাগে।"

![অ্যানিমেশন: সহজ উদাহরণ: Docker Compose দিয়ে অ্যাপ ও ডাটাবেস](../images/anim-bn-sec-02-1.svg)

---

## প্রশ্ন ১০. Image ও Container-এর পার্থক্য কী?

**ছোট উত্তর:** Image হলো read-only template, যা layer দিয়ে তৈরি। Container হলো image-এর চলমান instance, যার উপরে একটি পাতলা writable layer থাকে। Class আর object-এর মতো।

**বিস্তারিত:**
- Dockerfile থেকে image build হয়। প্রতিটি instruction একটি layer যোগ বা বদল করে।
- Layer cache ও image-এর মধ্যে শেয়ার হয়। এতে disk ও download time বাঁচে।
- Container-এর নিজের writable layer থাকে, যা container মুছলে হারিয়ে যায় — volume না ব্যবহার করলে।
- `docker image ls`, `docker ps`, `docker inspect`, `docker history` দিয়ে দেখতে পারেন।

![অ্যানিমেশন: প্রশ্ন ১০. Image ও Container-এর পার্থক্য কী?](../images/anim-bn-sec-02-2.svg)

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

![অ্যানিমেশন: প্রশ্ন ১১. Docker build cache কীভাবে কাজ করে? ভালো Dockerfile কীভাবে লিখবেন?](../images/anim-bn-sec-02-3.svg)

---

## প্রশ্ন ১২. Multi-stage build কী?

**ছোট উত্তর:** একটি Dockerfile-এ একাধিক `FROM` stage। প্রথম stage সব tool দিয়ে compile করে, শেষ stage শুধু output কপি করে। ফলে image ছোট ও নিরাপদ হয়।

**বিস্তারিত:**
- সুবিধা: ছোট image, কম vulnerability, production-এ source বা compiler থাকে না।
- `COPY --from=stage-name /path /dest` দিয়ে কপি করুন।
- Static binary (Go, Rust) হলে শেষ stage `FROM scratch` বা distroless হতে পারে।
- BuildKit-এ stage গুলো সমান্তরালে build হতে পারে (`docker buildx`)।
- `--target` দিয়ে নির্দিষ্ট stage-এ থামানো যায়, test stage-এর জন্য ভালো।

![অ্যানিমেশন: প্রশ্ন ১২. Multi-stage build কী?](../images/anim-bn-sec-02-4.svg)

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

![অ্যানিমেশন: প্রশ্ন ১৩. ENTRYPOINT ও CMD-এর পার্থক্য?](../images/anim-bn-sec-02-5.svg)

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

![অ্যানিমেশন: প্রশ্ন ১৪. Volume ও Bind Mount-এর পার্থক্য?](../images/anim-bn-sec-02-6.svg)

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

![অ্যানিমেশন: প্রশ্ন ১৫. Container isolation কীভাবে কাজ করে?](../images/anim-bn-sec-02-7.svg)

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

![অ্যানিমেশন: প্রশ্ন ১৬. Docker networking mode কী কী?](../images/anim-bn-sec-02-8.svg)

---

## প্রশ্ন ১৭. Container সাথে সাথে বন্ধ হয়ে যায়। কীভাবে debug করবেন?

1. `docker ps -a` → exit code দেখুন।
2. `docker logs <id>` → output দেখুন।
3. Exit code: `0` = স্বাভাবিক exit, `1` = app error, `137` = SIGKILL (প্রায়ই OOM), `143` = SIGTERM।
4. `docker inspect <id>` → `OOMKilled`, environment, command, mount দেখুন।
5. Shell চালান: `docker run -it --entrypoint /bin/sh img`।
6. Missing env var, ভুল command path, `127.0.0.1`-এ bind, missing library — এগুলো চেক করুন।

![অ্যানিমেশন: প্রশ্ন ১৭. Container সাথে সাথে বন্ধ হয়ে যায়। কীভাবে debug করবেন?](../images/anim-bn-sec-02-9.svg)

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

![অ্যানিমেশন: প্রশ্ন ১৮. Image ছোট ও নিরাপদ কীভাবে করবেন?](../images/anim-bn-sec-02-10.svg)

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

![অ্যানিমেশন: প্রশ্ন ১৯. Docker Compose কখন ব্যবহার করবেন?](../images/anim-bn-sec-02-11.svg)

---

## প্রশ্ন ২০. Container stop করলে কী হয়? Graceful shutdown কী?

**ছোট উত্তর:** Docker PID 1-কে SIGTERM পাঠায়। নির্দিষ্ট সময়ে (default ১০ সেকেন্ড) না থামলে SIGKILL পাঠায়।

**বিস্তারিত:**
- App-কে SIGTERM handle করতে হবে: নতুন request নেওয়া বন্ধ, চলমান কাজ শেষ, DB connection বন্ধ, exit 0।
- Exec-form ENTRYPOINT ব্যবহার করুন যাতে app PID 1 হয়, নয়তো `tini`-র মতো init (`docker run --init`)।
- Kubernetes-এ সময়সীমা `terminationGracePeriodSeconds`।

![অ্যানিমেশন: প্রশ্ন ২০. Container stop করলে কী হয়? Graceful shutdown কী?](../images/anim-bn-sec-02-12.svg)

---

## প্রশ্ন ২১. `docker run hello-world` চালালে ভেতরে কী ঘটে?

1. Docker CLI daemon-কে বলে।
2. Daemon দেখে image local-এ আছে কি না। না থাকলে registry থেকে layer করে pull করে।
3. Container তৈরি করে: writable layer, namespace, cgroup, network setup।
4. ENTRYPOINT/CMD চালায়।
5. Process print করে exit করে। `--rm` না দিলে stopped container থেকে যায়।

![অ্যানিমেশন: প্রশ্ন ২১. docker run hello-world চালালে ভেতরে কী ঘটে?](../images/anim-bn-sec-02-13.svg)

---

## অতিরিক্ত প্রশ্ন ১: Dockerfile-এ COPY আর ADD-এর পার্থক্য কী?

**ছোট উত্তর:** COPY শুধু ফাইল বা ফোল্ডার কপি করে। ADD একই কাজ করে, তার সাথে URL থেকে নামাতে পারে আর tar archive নিজে খুলে দেয়। সাধারণত COPY ব্যবহার করুন; ADD শুধু দরকার হলে।

**উদাহরণ:**
```dockerfile
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
```

**বিস্তারিত:**
- ADD URL থেকে artifact নামাতে পারে, কিন্তু cache busting আর checksum নিয়ন্ত্রণ কঠিন। Build stage-এ `curl` বা `wget` দিয়ে নামিয়ে COPY করুন।
- ADD tar archive নিজে extract করে। COPY করে না।
- `COPY --chown=app:app` দিয়ে ফাইলের owner সেট করুন।
- বড় build context কমাতে `.dockerignore` ব্যবহার করুন।
- দূরের URL থেকে নামালে checksum যাচাই করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Dockerfile-এ COPY আর ADD-এর পার্থক্য কী?](../images/anim-bn-sec-02-14.svg)

---

## অতিরিক্ত প্রশ্ন ২: Container-এ config আর secret কীভাবে দেবেন?

**ছোট উত্তর:** সাধারণ config env variable বা config file দিয়ে দিন। Secret production-এ secret manager থেকে inject করুন। Image-এ secret bake করবেন না, Git-এ রাখবেন না।

**উদাহরণ:**
```bash
docker run --env-file app.env myapp:1.2.3
docker run --secret db_password myapp:1.2.3
```

**বিস্তারিত:**
- `-e`, `--env-file`, compose-এর `environment` — এগুলো non-secret config-এর জন্য।
- Docker secret (`--secret`, compose secrets) container-এ `/run/secrets/...` ফাইলে mount হয়, env-এ নয়।
- Kubernetes-এ ConfigMap আর Secret ব্যবহার করুন। Secret base64 নয়, encrypt-at-rest লাগে (KMS বা SealedSecret)।
- Secret env variable-এ থাকলে process list, crash dump বা log-এ leak হতে পারে।
- Image layer-এ secret থাকলে history-তে থেকে যায়। Multi-stage আর build cache-ও সাবধানে দেখুন।
- Runtime-তে secret manager SDK বা sidecar দিয়ে secret নিন। Rotation-এর plan রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Container-এ config আর secret কীভাবে দেবেন?](../images/anim-bn-sec-02-15.svg)

---

## অতিরিক্ত প্রশ্ন ৩: যে container-এ shell নেই, সেটা কীভাবে debug করবেন?

**ছোট উত্তর:** Slim বা distroless image-এ shell থাকে না। তখন debug container বা ephemeral container যোগ করুন, অথবা `kubectl debug` ব্যবহার করুন।

**উদাহরণ:**
```bash
kubectl debug -it my-pod --image=busybox --target=app -- sh
docker run --rm -it --volumes-from my-container busybox sh
```

**বিস্তারিত:**
- `kubectl debug -it pod --image=busybox --target=app` ephemeral container যোগ করে একই namespace share করে।
- Debug pod-এ suspected volume, `/proc` আর network mount করে দেখুন।
- আগে log, metric, exit code, `docker inspect` আর `kubectl describe` দেখুন। shell ছাড়াও অনেক তথ্য পাওয়া যায়।
- Production image-এ দরকারি tool না থাকলে আলাদা debug image বা distroless-এর `:debug` tag ব্যবহার করুন।
- Ephemeral container-ও production secret দেখতে পারে। অনুমতি আর audit রাখুন।
- Debug শেষে ephemeral container সরিয়ে দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: যে container-এ shell নেই, সেটা কীভাবে debug করবেন?](../images/anim-bn-sec-02-16.svg)

---

## অতিরিক্ত প্রশ্ন ৪: Docker-এর disk usage বাড়ে কেন, কীভাবে পরিষ্কার করবেন?

**ছোট উত্তর:** বন্ধ container, dangling image, build cache, unused volume আর network জমে disk ভরে। `docker system df` দিয়ে জায়গা দেখুন, তারপর `docker system prune` দিয়ে unused জিনিস মুছুন। Volume মুছবেন সাবধানে।

**উদাহরণ:**
```bash
docker system df
docker system prune -af
docker builder prune --filter until=168h
docker volume ls
```

**বিস্তারিত:**
- `docker system prune -a` সব unused image, container, network আর cache মুছে দেয়। চলমান জিনিস থাকে না।
- `--volumes` দিলে unused volume-ও মুছে যায়। সেটা database data হতে পারে, তাই আগে যাচাই করুন।
- `docker builder prune` পুরোনো build cache পরিষ্কার করে।
- CI runner-এ periodic cleanup (cron) আর disk alert দিন।
- `json-file` log driver unbounded disk খায়। `max-size` আর `max-file` সেট করুন।
- একই tag বারবার overwrite করলে পুরোনো dangling image জমে। Digest pin করুন আর মাঝে মাঝে prune করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: Docker-এর disk usage বাড়ে কেন, কীভাবে পরিষ্কার করবেন?](../images/anim-bn-sec-02-17.svg)

---

## অতিরিক্ত প্রশ্ন ৫: BuildKit আর cache mount কী?

**ছোট উত্তর:** BuildKit হলো Docker-এর নতুন build engine। এটি দ্রুত build, secret mount, SSH forwarding আর cache mount দেয়। Cache mount দিয়ে package manager-এর cache ধাপগুলোর মধ্যে ধরে রাখা যায়।

**উদাহরণ:**
```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install -r requirements.txt
```

**বিস্তারিত:**
- আধুনিক Docker Desktop ও Engine-এ BuildKit সাধারণত default। `docker buildx` একই engine ব্যবহার করে।
- Cache mount-এর ডেটা image-এ থাকে না, কিন্তু পরের build-এ reuse হয়।
- CI-তে cache persist করতে cache backend বা S3 ব্যবহার করুন।
- `--mount=type=secret` দিয়ে secret শুধু RUN-এর সময় দিন। Layer বা history-তে থাকে না।
- `--target test` দিয়ে multi-stage থেকে test image বানানো যায়।
- Registry cache-এর জন্য `--build-arg BUILDKIT_INLINE_CACHE=1` ব্যবহার করুন।
- একই cache mount একসাথে অনেক build share করলে lock বা consistency দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: BuildKit আর cache mount কী?](../images/anim-bn-sec-02-18.svg)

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

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-02-19.svg)
