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

## অতিরিক্ত প্রশ্ন ৬: amd64 আর arm64 দুটোর জন্যই image কীভাবে বানাবেন?

**ছোট উত্তর:** BuildKit-এর সাথে `docker buildx` ব্যবহার করুন। Builder বানিয়ে `docker buildx build --platform linux/amd64,linux/arm64 -t repo/app:tag --push .` চালান। Buildx একটি manifest list পাঠায়, আর Docker হোস্ট CPU-র মতো image টানে। লোকাল টেস্টে এক platform-এ `--load` দিন।

**উদাহরণ:**
```bash
# Multi-platform builder বানিয়ে ব্যবহার করুন
docker buildx create --name multi --use
docker buildx inspect --bootstrap

# দুটি architecture-এর জন্য build করে push করুন
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t ghcr.io/acme/api:1.4.0 \
  --push .

# Registry কী দিচ্ছে দেখুন
docker buildx imagetools inspect ghcr.io/acme/api:1.4.0
```

**বিস্তারিত:**
- Apple Silicon ল্যাপটপ আর ARM cloud server-এ `linux/arm64` দরকার। `linux/amd64` image emulation-এ ধীরে চলে বা চলে না।
- Multi-platform build লোকাল daemon-এ `--load` করা যায় না; registry-তে push করুন বা `--output type=oci`।
- কিছু base image বা native module এক platform সমর্থন করে না। CI-তে দুটোই টেস্ট করুন।
- একই Dockerfile পুনর্ব্যবহার করুন; platform-নির্দিষ্ট path দরকার হলে তবেই `ARG TARGETPLATFORM`।
- CI-তে `--cache-from` আর `--cache-to type=registry` দিয়ে build জুড়ে layer cache করুন।
- Reproducibility দরকার হলে digest দিয়ে base image pin করুন।

**সিনিয়র উত্তর:** প্রতি CPU-র জন্য আলাদা tag নয়, manifest list প্রকাশ করুন। তখন একই deployment manifest x86 আর ARM node দুটোতেই কাজ করে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৬: amd64 আর arm64 দুটোর জন্যই image কীভাবে বানাবেন?](../images/anim-bn-sec-02-27.svg)

---

## অতিরিক্ত প্রশ্ন ৭: Container-এর মধ্যে Docker networking কীভাবে কাজ করে?

**ছোট উত্তর:** User-defined bridge network-এ container-গুলো একে অপরকে service বা container নামে Docker-এর embedded DNS দিয়ে পায়। Default bridge-এ container-এর মধ্যে DNS নাম মেলে না; তাই user-defined network ব্যবহার করুন। `host` হোস্ট নেটওয়ার্ক শেয়ার করে, `none`-এ নেটওয়ার্ক নেই, আর `-p` হোস্টে পোর্ট প্রকাশ করে।

**উদাহরণ:**
```yaml
services:
  api:
    build: .
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app   # "db" হলো Compose service নাম
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16-alpine
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      retries: 10
```
```bash
# DNS নামসহ হাতে user-defined network
docker network create appnet
docker run -d --name redis --network appnet redis:7
docker run --rm --network appnet redis redis-cli -h redis ping
```

**বিস্তারিত:**
- একই user-defined bridge network-এর container অন্য network থেকে আলাদা থাকে। সব কিছু default bridge-এ না রেখে এটি ভালো।
- Container-এর ভেতরে `localhost` মানে container নিজেই, হোস্ট বা অন্য service নয়। Service নাম ব্যবহার করুন।
- পোর্ট publishing শুধু বাইরের ট্রাফিকের জন্য: `-p 8080:80` হোস্টের 8080-কে container-এর 80-এ পাঠায়। একই network-এর container-এর এটি লাগে না।
- Compose প্রতি project-এ একটি network বানায়। Service নামই DNS নাম, আর scale করা replica কয়েকটি IP-তে resolve হতে পারে।
- `network_mode: host` বিচ্ছিন্নতা মুছে দেয়; শুধু raw host networking দরকারি tool-এ ব্যবহার করুন।
- Kubernetes-এ এটি Pod IP, Service, আর DNS (`service.namespace.svc.cluster.local`)-এ মাপা যায়।

**সিনিয়র উত্তর:** দুটি container-এর কথা বলার দরকার হলে একই user-defined network-এ রাখুন আর নাম ব্যবহার করুন। `links` নয়, container IP হাতে লিখবেন না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৭. Container-এর মধ্যে Docker networking কীভাবে কাজ করে?](../images/anim-bn-sec-02-20.svg)

---

## অতিরিক্ত প্রশ্ন ৮: Docker volume থেকে ডাটা কীভাবে backup আর restore করবেন?

**ছোট উত্তর:** Volume আর একটি backup ফোল্ডার একটি অস্থায়ী container-এ mount করে volume-এর সব বিষয়বস্তু `tar` দিয়ে backup ফোল্ডারে নিন। Database-এ live ফাইল কপি না করে database-এর নিজের dump tool (`pg_dump`, `mysqldump`) ব্যবহার করুন। শুধু backup নয়, restore-ও টেস্ট করুন।

**উদাহরণ:**
```bash
# PostgreSQL logical backup
docker compose exec -T db pg_dump -U app app > backup-$(date +%F).sql

# Helper container দিয়ে volume archive
docker run --rm \
  -v app_uploads:/data:ro \
  -v "$PWD":/backup \
  alpine tar czf /backup/uploads-$(date +%F).tar.gz -C /data .

# Archive নতুন volume-এ restore করুন
docker run --rm -v app_uploads_new:/data -v "$PWD":/backup alpine \
  sh -c 'tar xzf /backup/uploads-2026-12-18.tar.gz -C /data'
```

**বিস্তারিত:**
- Backup-এ `:ro` source volume রক্ষা করে। কিছু মুছার আগে `tar tzf` দিয়ে archive দেখুন।
- Database-এ ধারাবাহিক পদ্ধতিতে dump করুন, দরকারে লেখা থামান। চলমান database-এর ফাইল কপি নষ্ট হতে পারে।
- Named volume `/var/lib/docker/volumes`-এ থাকে, Docker দিয়ে সামলান, হাতে path এডিট করে নয়।
- অন্তত একটি backup হোস্টের বাইরে রাখুন আর personal ডাটা থাকলে encrypt করুন।
- Restore-এর পর service চালু করে আসল row বা ফাইল দেখুন, শুধু container চলছে কি না নয়।
- Restore কমান্ড লিখে রাখুন। যে backup restore করতে কেউ জানে না সেটা backup নয়।

**সিনিয়র উত্তর:** Backup-এ মালিক, retention, আর restore টেস্ট দরকার। Backup স্বয়ংক্রিয় করুন আর archive না থাকলে বা খুব ছোট হলে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৮: Docker volume থেকে ডাটা কীভাবে backup আর restore করবেন?](../images/anim-bn-sec-02-21.svg)

---

## অতিরিক্ত প্রশ্ন ৯: Docker আর Compose-এ health check আর restart policy কীভাবে কাজ করে?

**ছোট উত্তর:** `HEALTHCHECK` container-এর ভেতরে একটি কমান্ড চালিয়ে `healthy` বা `unhealthy` দেখায়। `condition: service_healthy`-সহ Compose `depends_on` সেই অবস্থার অপেক্ষা করে। Restart policy (`unless-stopped`, `on-failure`) মরা container আবার চালায়, কিন্তু অসুস্থ অ্যাপ নিজে থেকে ঠিক করে না।

**উদাহরণ:**
```dockerfile
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
```
```yaml
services:
  api:
    image: myapi:1.0
    restart: unless-stopped
  worker:
    image: myworker:1.0
    restart: on-failure:5
```

**বিস্তারিত:**
- `start-period` অ্যাপকে ওঠার সময় দেয়, ব্যর্থতা তখনই গোনা শুরু। না দিলে ধীর start ভালো container-কে unhealthy দেখাতে পারে।
- Health check অ্যাপের আসল নির্ভরতা টেস্ট করবে, শুধু পোর্ট খোলা কি না নয়। সস্তা আর দ্রুত রাখুন।
- অবস্থা দেখতে `docker inspect --format '{{.State.Health.Status}}' <container>` বা `docker ps`।
- `restart: unless-stopped` হাতে না থামালে boot-এ ওঠে। `on-failure:5` ব্যর্থ exit পাঁচবার পর্যন্ত আবার চেষ্টা করে।
- Restart loop কারণ লুকিয়ে ফেলে। `docker logs` আর exit code দেখুন, চিরকাল ঘুরতে দেবেন না।
- Compose-এ health condition-সহ `depends_on` শুধু startup-এ অপেক্ষা করে; পরে dependency আবার চালায় না। Kubernetes-এ probe সেটা করে।

**সিনিয়র উত্তর:** Health check routing আর দৃশ্যমানতার জন্য, restart policy পুনরুদ্ধারের জন্য। Container বেঁচে আছে কিন্তু ট্রাফিক দিতে পারছে না হলে তাকে restart বা pool থেকে সরাতে হবে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৯: Docker আর Compose-এ health check আর restart policy কীভাবে কাজ](../images/anim-bn-sec-02-22.svg)

---

## অতিরিক্ত প্রশ্ন ১০: Disk ভরাতে না দিয়ে Docker log কীভাবে সামলাবেন?

**ছোট উত্তর:** Docker stdout আর stderr ধরে। `--log-opt max-size` আর `max-file`, বা `/etc/docker/daemon.json`-এ `log-driver` আর option দিয়ে log rotation দিন। অ্যাপে stdout-এ log দিন, container-এর ভেতরে log ফাইল লিখবেন না। Secret বা personal ডাটা কখনো log করবেন না।

**উদাহরণ:**
```json
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
```
```bash
docker run -d \
  --log-driver json-file \
  --log-opt max-size=10m --log-opt max-file=3 \
  myapi:1.0

docker logs -f --tail 100 myapi
docker logs --since 10m --timestamps myapi
```

**বিস্তারিত:**
- ডিফল্ট `json-file` driver-এর size limit নেই যদি আপনি না দেন। ব্যস্ত হোস্টে log `/var/lib/docker` ভরাতে পারে।
- Stdout/stderr-এ structured JSON log লিখুন। Container-এর ভেতর ফাইলে লিখবেন না; recreate-এ সেগুলো হারায় আর সংগ্রহ কঠিন।
- Platform-এ node-এর log collector (Fluent Bit, Vector) দিয়ে log Loki, Elasticsearch, বা CloudWatch-এ পাঠান।
- সব নতুন container-এর জন্য `daemon.json`-এ log rotation দিন, আর নির্দিষ্ট service-এ Compose `logging:`।
- `docker logs` শুধু container-এর stdout/stderr পড়ে, অ্যাপ অন্য জায়গায় লেখা ফাইল নয়।
- Container মুছলে তার json-file log-ও মুছে যায়। আগে গুরুত্বপূর্ণ log পাঠান।

**সিনিয়র উত্তর:** Log খরচ আর গোপনীয়তাসহ operational ডাটা। Retention আর size limit দিন, কেন্দ্রীভূত করুন, আর উৎসেই secret redact করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১০: Disk ভরাতে না দিয়ে Docker log কীভাবে সামলাবেন?](../images/anim-bn-sec-02-23.svg)

---

## অতিরিক্ত প্রশ্ন ১১: Docker container কীভাবে কঠিন (hardened) করবেন?

**ছোট উত্তর:** Non-root user-এ চালান, ন্যূনতম read-only base image নিন, Linux capability বাদ দিন, `no-new-privileges` দিন, read-only root filesystem-এ লিখনযোগ্য path-এ tmpfs দিন, resource সীমিত করুন, আর image vulnerability scan করুন। অ্যাপ container-এ Docker socket mount করবেন না।

**উদাহরণ:**
```dockerfile
FROM node:22-alpine
RUN addgroup -S app && adduser -S app -G app
USER app
WORKDIR /app
COPY --chown=app:app package*.json ./
RUN npm ci --omit=dev
COPY --chown=app:app . .
EXPOSE 3000
CMD ["node", "server.js"]
```
```bash
docker run --rm \
  --read-only --tmpfs /tmp \
  --cap-drop=ALL --security-opt=no-new-privileges \
  --memory=256m --cpus=1 --pids-limit=100 \
  myapi:1.0
```

**বিস্তারিত:**
- Dockerfile-এ `USER` লাইন সবচেয়ে সহজ আর গুরুত্বপূর্ণ ধাপ। `docker exec <c> id` দিয়ে যাচাই করুন।
- `--read-only` আক্রমণকারীকে image filesystem-এ লিখতে দেয় না। লেখার দরকারি অল্প path-এ tmpfs বা volume mount করুন।
- `--cap-drop=ALL` বাড়তি kernel ক্ষমতা বাদ দেয়। অ্যাপের দরকারিটুকুই ফেরত দিন।
- CI-তে image scan করুন (Trivy, Grype, Docker Scout) আর critical সমস্যায় fail করুন। প্যাচের জন্য base image নিয়মিত আবার বানান।
- Public-facing container-এ `/var/run/docker.sock` কখনো mount করবেন না; সেটি হোস্টে root।
- Secret ব্যবহার করুন, repo-তে committed build arg বা env ফাইল নয়।

**সিনিয়র উত্তর:** Container বিচ্ছিন্নতা নিজেই নিরাপত্তার সীমানা নয়। ন্যূনতম অনুমতিতে চালান আর যেকোনো সার্ভারের মতোই image প্যাচ করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১১: Docker container কীভাবে কঠিন (hardened) করবেন?](../images/anim-bn-sec-02-24.svg)

---

## অতিরিক্ত প্রশ্ন ১২: Docker Compose কখন ব্যবহার করবেন, আর Kubernetes কখন?

**ছোট উত্তর:** লোকাল development, ছোট এক-হোস্ট deployment, টেস্ট, আর CI service-এ Compose। Multi-node scheduling, self-healing, rolling deploy, autoscaling, আর অনেক team শেয়ার করা platform দরকার হলে Kubernetes। বড় সিস্টেমের ভুয়া production orchestrator হিসেবে Compose চালাবেন না।

**উদাহরণ:**
```yaml
# base compose.yaml আর prod override
services:
  api:
    image: ghcr.io/acme/api:${TAG:-latest}
    deploy:
      resources:
        limits: { memory: 512M }

# docker compose -f compose.yaml -f compose.prod.yaml up -d
```

**বিস্তারিত:**
- Compose এক হোস্ট আর এক Docker daemon। হোস্ট মরলে সব মরে। Dev-এ ভালো, high availability-তে খারাপ।
- Compose profile (`profiles: ["debug"]`) দিয়ে ঐচ্ছিক service শুধু দরকারে চালান।
- Override ফাইল dev সেটিংস (bind mount, hot reload) production image থেকে দূরে রাখে।
- Compose-এ `restart:` আর health check আছে, কিন্তু scheduler, node failover, বা বিল্ট-ইন autoscaler নেই।
- এক সার্ভারে ছোট product-এ Compose আর reverse proxy বৈধ সহজ deployment।
- Kubernetes শেখা আর চালানো বেশি খরচের। এর feature দরকার হলে বা platform team আগে থেকেই চালালে নিন।

**সিনিয়র উত্তর:** Availability লক্ষ্য মেটায় এমন সবচেয়ে সহজ orchestrator দিয়ে শুরু করুন। অ্যাপ stateless আর config-driven হলে পরে Compose থেকে Kubernetes-এ যাওয়া সহজ।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১২: Docker Compose কখন ব্যবহার করবেন, আর Kubernetes কখন?](../images/anim-bn-sec-02-25.svg)

---

## অতিরিক্ত প্রশ্ন ১৩: CI-তে Docker build কীভাবে দ্রুত আর cache-সহ করবেন?

**ছোট উত্তর:** Dockerfile layer কম বদলানো থেকে বেশি বদলানোর ক্রমে সাজান, `.dockerignore` ব্যবহার করুন, multi-stage build নিন, আর CI রান জুড়ে BuildKit cache `--cache-from` আর `--cache-to` দিয়ে শেয়ার করুন। Base image pin করুন আর dependency ইনস্টলের আগে পুরো repo কপি করবেন না।

**উদাহরণ:**
```dockerfile
# Dependency কম বদলায়; source বেশি বদলায়
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```
```bash
docker buildx build \
  --cache-from type=registry,ref=ghcr.io/acme/api:buildcache \
  --cache-to type=registry,ref=ghcr.io/acme/api:buildcache,mode=max \
  -t ghcr.io/acme/api:$GIT_SHA --push .
```

**বিস্তারিত:**
- `npm ci`-র আগে `COPY . .` দিলে প্রতি source পরিবর্তনে dependency layer বাতিল হয়। আগে manifest কপি করুন।
- `.dockerignore`-এ `.git`, `node_modules`, build output, test ডাটা, আর secret বাদ দিন।
- BuildKit cache mount একই builder-এ build জুড়ে package manager cache রাখে; registry cache CI runner জুড়ে শেয়ার করে।
- Multi-stage build চূড়ান্ত image ছোট রাখে, compiler আর dev dependency মুক্ত করে।
- Image-এ commit SHA tag দিন, শুধু `latest` নয়। Base image version বা digest দিয়ে pin করুন।
- সম্ভব হলে dependency ইনস্টল আর unit টেস্ট সমান্তরাল job-এ চালান, তারপর একবার image বানান।

**সিনিয়র উত্তর:** Cache ব্যবহার করা দুই মিনিটের build হাতে পরিষ্কার করা ত্রিশ মিনিটের build-এর চেয়ে ভালো। অন্য pipeline metric-এর মতো build সময় আর cache hit rate মাপুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৩: CI-তে Docker build কীভাবে দ্রুত আর cache-সহ করবেন?](../images/anim-bn-sec-02-26.svg)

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
