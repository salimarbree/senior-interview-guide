# 2. Docker

![Docker image layers and multi-stage build](images/docker-image.png)

**Animation** (it loops by itself): each Dockerfile step adds one layer. Cached layers are reused when code changes.

![Animated: building a Docker image, layer by layer](images/anim-docker-layers.svg)

---

## Easy example: Web app and database with Docker Compose

**Short answer:** One command starts both containers on a private network. The database keeps its data in a volume. The app reaches the database by service name.

**Step-by-step flow:**
1. `docker compose up` reads the compose file and starts two services.
2. Compose creates one private network. Both containers join it.
3. The database starts with a volume and passes its health check.
4. The app starts after the database is healthy and publishes port 8080.
5. The browser opens `localhost:8080`. Data in the volume survives a restart.

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD: dev
    volumes:
      - dbdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
  web:
    build: .
    ports: ["8080:3000"]
    environment:
      DATABASE_URL: postgres://postgres:dev@db:5432/postgres
    depends_on:
      db:
        condition: service_healthy
volumes:
  dbdata:
```

![Animated flow: Docker Compose starts web and database on one network](images/anim-easy-02.svg)

**Why it works:**
- The app uses the host name `db`, not `localhost`. Docker DNS resolves the service name.
- `depends_on` with `service_healthy` stops the app from starting before the database is ready.
- A volume keeps data out of the container's writable layer.
- In an interview: "Compose is for local development and simple multi-container apps. Production usually uses an orchestrator."

![Animated: Easy example: Web app and database with Docker Compose](images/anim-sec-02-16.svg)

---

## Q10. What is the difference between an image and a container?

**Short answer:** An image is a read-only template made of layers. A container is a running instance of an image, with a thin writable layer on top. Image is like a class; container is like an object.

**Deep dive:**
- Images are built from a Dockerfile. Each instruction adds or changes a layer.
- Layers are cached and shared between images. This saves disk and download time.
- A container gets its own writable layer. When the container is removed, that layer is lost unless you use a volume.
- `docker image ls`, `docker ps`, `docker inspect`, `docker history` help you explore.

![Animated: Q10. What is the difference between an image and a container?](images/anim-sec-02-1.svg)

---

## Q11. How does Docker build caching work, and how do you write a good Dockerfile?

**Short answer:** Docker reuses a cached layer when the instruction and its inputs did not change. Put rarely changing steps first, and source code last.

**Bad:**
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm ci
CMD ["node", "server.js"]
```
Every code change invalidates `COPY . .` and reinstalls dependencies.

**Good:**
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

**Deep dive:**
- Copy the dependency manifest first, install, then copy source.
- Use `.dockerignore` to exclude `node_modules`, `.git`, tests, and secrets.
- Pin versions: `node:20.11-alpine`, not `node:latest`.
- Combine `RUN` steps and clean package caches in the same layer.
- Use `COPY --chown` so files are owned by the app user.
- `docker build --cache-from` helps CI reuse cache from previous builds.

![Animated: Q11. How does Docker build caching work, and how do you write a good Dockerfile?](images/anim-sec-02-2.svg)

---

## Q12. What is a multi-stage build?

**Short answer:** A Dockerfile with several `FROM` stages. The first stage compiles with all tools. The final stage copies only the build output. The result is a smaller, safer image.

**Deep dive:**
- Benefits: smaller image, fewer vulnerabilities, no source or build tools in production.
- Use `COPY --from=stage-name /path /dest`.
- Use `FROM scratch` or `gcr.io/distroless/...` for the final stage if the app is static (Go, Rust).
- Stage builds can run in parallel in BuildKit (`docker buildx`).
- `--target` stops at a named stage, which is useful for test stages.

![Animated: Q12. What is a multi-stage build?](images/anim-sec-02-3.svg)

---

## Q13. What is the difference between ENTRYPOINT and CMD?

**Short answer:** ENTRYPOINT is the fixed command the container runs. CMD is default arguments that are easier to override.

**Example:**
```dockerfile
ENTRYPOINT ["/app/server"]
CMD ["--port", "8080"]
```
- `docker run img --port 9090` replaces CMD.
- `docker run --entrypoint /bin/sh img` replaces ENTRYPOINT.
- Use exec form (JSON array), not shell form. Shell form runs `/bin/sh -c`, so the app is not PID 1 and may not receive SIGTERM.

![Animated: Q13. What is the difference between ENTRYPOINT and CMD?](images/anim-sec-02-4.svg)

---

## Q14. Volumes vs bind mounts?

| | Volume | Bind mount |
|---|--------|------------|
| Managed by | Docker | Host path |
| Location | Docker storage area | Any host folder |
| Use | Persistent data, databases | Development (live code), config files |
| Performance | Good on all platforms | Can be slow on Mac/Windows |

**Deep dive:**
- Volumes survive container removal. Use `docker volume create`, `docker volume ls`, `docker volume prune`.
- `tmpfs` mounts keep data in memory. Good for temporary sensitive files.
- Data written inside the container's writable layer is lost when the container is removed.
- In Kubernetes, volumes are Pod-level and managed by PersistentVolumeClaims.

![Animated: Q14. Volumes vs bind mounts?](images/anim-sec-02-5.svg)

---

## Q15. How does container isolation work?

**Short answer:** Linux namespaces decide what a process can see. cgroups limit how much it can use.

**Deep dive:**
- **Namespaces:** PID (own process tree), network (own interfaces and ports), mount (own filesystem), UTS (hostname), IPC, user.
- **cgroups (control groups):** CPU and memory limits, accounting.
- **Capabilities:** root inside a container can be limited to fewer privileges than root on the host.
- **Seccomp / AppArmor:** restrict which system calls the process may use.
- **Union filesystem (overlayfs):** gives the layered filesystem with cheap copy-on-write.
- Containers share the host kernel. They are not virtual machines. A kernel exploit can escape, so run as non-root and keep the host patched.

**Container vs VM:**
- VM: own kernel, boot time in seconds to minutes, GBs of image, strong isolation.
- Container: shares host kernel, starts in milliseconds, MBs of image, process-level isolation.

![Animated: Q15. How does container isolation work?](images/anim-sec-02-6.svg)

---

## Q16. Docker networking modes?

**Short answer:**
- **bridge** (default): containers get virtual IPs on a private network. Containers on the same user-defined bridge can reach each other by name.
- **host:** container uses the host network directly. No isolation. Fast.
- **none:** no network.
- **overlay:** multi-host networking (Swarm).
- **macvlan:** container gets a real MAC/IP on the physical network.

**Deep dive:**
- `docker run -p 8080:80 img` publishes container port 80 on host port 8080 (NAT).
- On a user-defined network, Docker's embedded DNS resolves container names.
- In Compose, services talk by service name: `http://db:5432`.
- Things to check: app must listen on `0.0.0.0`, not `127.0.0.1`, inside the container.

![Animated: Q16. Docker networking modes?](images/anim-sec-02-7.svg)

---

## Q17. Container exits immediately. How do you debug it?

**Steps:**
1. `docker ps -a` shows the exit code.
2. `docker logs <id>` shows output.
3. Exit codes: 0 = clean exit (maybe the app daemonized or finished), 1 = app error, 137 = SIGKILL (often OOM), 143 = SIGTERM.
4. `docker inspect <id>` shows `OOMKilled`, environment, command, mounts.
5. Run a shell: `docker run -it --entrypoint /bin/sh img` and run the command by hand.
6. Check missing env vars or config files, wrong command path, binding to localhost, missing runtime libraries.

**Docker run for testing:**
```bash
docker run --rm -it -e DEBUG=1 img sh
docker logs --tail 100 -f <container>
```

![Animated: Q17. Container exits immediately. How do you debug it?](images/anim-sec-02-8.svg)

---

## Q18. How do you make images smaller and safer?

**Checklist:**
- Minimal base (alpine, distroless, scratch where possible).
- Multi-stage build.
- No package managers, compilers, or shell in production if not needed.
- Run as a non-root user with a fixed UID.
- Read-only root filesystem where possible (`read_only: true`, add tmpfs for temp files).
- Drop capabilities: `cap_drop: [ALL]`, add back only what is needed.
- Pin image digests for reproducible deployments.
- Scan images in CI (Trivy, Grype). Rebuild base images regularly for patches.
- Never bake secrets in. Use build secrets (`RUN --mount=type=secret`) if needed at build time.

![Animated: Q18. How do you make images smaller and safer?](images/anim-sec-02-9.svg)

---

## Q19. Docker Compose: what is it good for?

**Short answer:** Compose defines and runs multi-container apps for local development and simple deployments. Services, networks, and volumes go in one `compose.yaml`.

**Example:**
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
- `depends_on` with `condition: service_healthy` waits for readiness.
- Compose is not for large production clusters. Use Kubernetes or a container platform there.
- Use `docker compose up -d`, `logs`, `down`, `config` to debug.

![Animated: Q19. Docker Compose: what is it good for?](images/anim-sec-02-10.svg)

---

## Q20. What happens to a running container when you stop it? What is graceful shutdown?

**Short answer:** Docker sends SIGTERM to PID 1. If the process does not exit within the grace period (default 10s), Docker sends SIGKILL.

**Deep dive:**
- The app must handle SIGTERM: stop taking new requests, finish in-flight work, close DB connections, exit with code 0.
- Use exec-form ENTRYPOINT so the app is PID 1 and receives the signal, or use an init process like `tini` (`docker run --init`).
- In Kubernetes, `terminationGracePeriodSeconds` sets the timeout.

![Animated: Q20. What happens to a running container when you stop it? What is graceful shutdown?](images/anim-sec-02-11.svg)

---

## Q21. Can you explain what happens when you run `docker run hello-world`?

**Answer outline:**
1. Docker CLI asks the daemon.
2. Daemon checks for the image locally. If missing, it pulls it from the registry, layer by layer.
3. It creates a container: writable layer, namespaces, cgroups, network setup.
4. It runs the ENTRYPOINT/CMD.
5. The process prints and exits. If started without `--rm`, the stopped container stays until removed.

![Animated: Q21. Can you explain what happens when you run docker run hello-world?](images/anim-sec-02-12.svg)

---

## Extra question 1: What is the difference between COPY and ADD in a Dockerfile?

**Short answer:** `COPY` copies files and folders from the build context into the image. `ADD` also unpacks local tar archives and can fetch URLs. Prefer `COPY`, because it does one clear job.

**Easy example:**
```dockerfile
COPY package*.json ./
COPY src ./src
# avoid: ADD https://example.com/app.tar.gz /app
```

**Deep dive:**
- Both copy from the build context. Paths outside the context are blocked. `.dockerignore` applies to both.
- `ADD` with a remote URL does not cache well. Use `RUN curl` or `wget`, verify a checksum, then remove the archive in the same layer.
- `ADD` auto-unpacking a tar file can hide what happens. Be explicit.
- `COPY --from=build` copies from another stage. `COPY --chown=app:app` sets the file owner.
- Copy the lock file first, install, then copy source, so the dependency layer stays cached.
- Use `ADD` only when you really need its extra behavior.

![Animated: Extra question 1: What is the difference between COPY and ADD in a Dockerfile?](images/anim-sec-02-14.svg)

---

## Extra question 2: How do you pass configuration and secrets to a container?

**Short answer:** Pass normal configuration as environment variables or mounted config files. Never bake secrets into the image. Inject secrets at runtime from the orchestrator or a secret manager.

**Easy example:**
```bash
docker run -e APP_ENV=production --env-file .env.prod myapp
docker run -v ./config.yml:/app/config.yml:ro myapp
```

**Deep dive:**
- `ENV` and `ARG` values stay in the image history. Never put real secrets there.
- Add `.env` files to `.dockerignore`. Keep them out of the image and out of git.
- Kubernetes Secrets are base64, not encrypted by default. Enable encryption at rest and limit RBAC.
- Mount secrets as read-only files when you can. A file is less likely to leak into logs or crash dumps.
- Rotate secrets without rebuilding the image.
- Do not log environment variables at startup.

![Animated: Extra question 2: How do you pass configuration and secrets to a container?](images/anim-sec-02-15.svg)

---

## Extra question 3: How do you debug a container that has no shell?

**Short answer:** Do not add a shell to the production image. Use a debug sidecar or ephemeral container with tools, copy files out, or build a separate debug image. Read logs and inspect the container from the host.

**Easy example:**
```bash
# Kubernetes: add a temporary debug container in the same Pod
kubectl debug -it pod/web --image=busybox --target=app

# Docker: override the entrypoint on a debug copy
docker run --rm -it --entrypoint sh myimage:debug

# Inspect logs and copy a file out
docker logs web --tail 100
docker cp web:/app/report.json ./report.json
```

**Deep dive:**
- Distroless and scratch images have no shell or package manager. That is good for production size and safety.
- Write logs to stdout and stderr, not files. Then `docker logs` and `kubectl logs` work.
- A debug sidecar can share the network or process namespace with the app.
- Keep debug tools in a CI image or a separate `:debug` tag. Do not ship them by habit.
- Use health endpoints, metrics, and traces to see the app state without a shell.

![Animated: Extra question 3: How do you debug a container that has no shell?](images/anim-sec-02-19.svg)

---

## Extra question 4: Why does Docker disk usage grow, and how do you clean it up?

**Short answer:** Docker keeps unused images, stopped containers, build cache, and volumes. Check `docker system df`, then prune only what you can remove. In production, set a cleanup policy and log rotation.

**Easy example:**
```bash
docker system df                 # see where space goes
docker image prune -a --filter "until=168h"
docker container prune
docker builder prune
docker volume prune             # careful: removes unused volumes
```

**Deep dive:**
- Rebuilds leave dangling images (`<none>` tags). Old tags stay until removed.
- Build cache grows quickly on CI runners. Prune it or use `--filter until=...`.
- Container JSON logs can fill the disk. Set `max-size` and `max-file` in daemon config or Compose.
- Volumes keep data until removed. Never prune volumes blindly on a database host.
- On one host, run a scheduled prune with a filter. On orchestrated clusters, kubelet garbage collection handles images.
- Alert on disk space before it reaches 100%.

![Animated: Extra question 4: Why does Docker disk usage grow, and how do you clean it up?](images/anim-sec-02-17.svg)

---

## Extra question 5: What is BuildKit and what are cache mounts?

**Short answer:** BuildKit is the modern Docker build engine. A cache mount keeps a package manager cache between builds without writing it into an image layer. Installs become faster and images stay small.

**Easy example:**
```dockerfile
# syntax=docker/dockerfile:1
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
```

**Deep dive:**
- Cache mount contents are not added to the image layer. Only the installed result is kept.
- It works well for npm, pip, apt, Go modules, and Maven caches.
- Secrets can be mounted for one RUN step with `--mount=type=secret`, so they do not stay in a layer.
- In CI, export and import the build cache to a registry with `--cache-to` and `--cache-from`.
- `docker buildx build` supports multi-platform builds, for example amd64 and arm64.
- Use `docker buildx build --progress=plain` to see each step clearly.

![Animated: Extra question 5: What is BuildKit and what are cache mounts?](images/anim-sec-02-18.svg)

---

## Scenario questions

**S1. "A container gets OOMKilled in production. What do you do?"**
1. Check `docker inspect` → `State.OOMKilled: true` (or Kubernetes `kubectl describe pod`).
2. Check app memory behavior: memory leak, large request, no streaming.
3. Raise the limit if the number is simply too small. Fix leaks.
4. Set heap limits for JVM/Node to fit the container limit (for example `-XX:MaxRAMPercentage=75`).
5. Add alerts on memory use.

**S2. "An image is 1.5 GB. How do you reduce it?"**
- `docker history` / `dive` to find the big layers.
- Use multi-stage builds, slim base image, remove build tools and caches, add `.dockerignore`, clean package caches in the same RUN layer.

![Animated: Scenario questions](images/anim-sec-02-13.svg)
