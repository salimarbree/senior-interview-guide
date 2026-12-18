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

## Extra question 6: How do you build images for both amd64 and arm64?

**Short answer:** Use BuildKit with `docker buildx`. Create a builder, then run `docker buildx build --platform linux/amd64,linux/arm64 -t repo/app:tag --push .`. Buildx sends one manifest list, and Docker pulls the image that matches the host CPU. For local testing use `--load` with one platform.

**Easy example:**
```bash
# Create and use a multi-platform builder
docker buildx create --name multi --use
docker buildx inspect --bootstrap

# Build and push for two architectures
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t ghcr.io/acme/api:1.4.0 \
  --push .

# Check what the registry serves
docker buildx imagetools inspect ghcr.io/acme/api:1.4.0
```

**Deep dive:**
- Apple Silicon laptops and ARM cloud servers need `linux/arm64`. A `linux/amd64` image runs slower with emulation or not at all.
- A multi-platform build cannot `--load` into the local daemon; push to a registry or use `--output type=oci`.
- Some base images or native modules do not support one platform. Test both in CI.
- Reuse the same Dockerfile; use `ARG TARGETPLATFORM` only when you need platform-specific paths.
- Cache layers across builds with `--cache-from` and `--cache-to type=registry` in CI.
- Pin base images by digest when reproducibility matters.

**Senior point:** Publish a manifest list, not separate tags per CPU. Then the same deployment manifest works on both x86 and ARM nodes.

![Animated: Extra question 6: How do you build images for both amd64 and arm64?](images/anim-sec-02-27.svg)

---

## Extra question 7: How does Docker networking work between containers?

**Short answer:** On a user-defined bridge network, containers reach each other by service or container name through Docker's embedded DNS. The default bridge does not give DNS names between containers; use a user-defined network instead. `host` shares the host network, `none` has no network, and `-p` publishes a port to the host.

**Easy example:**
```yaml
services:
  api:
    build: .
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app   # "db" is the Compose service name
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
# Manual user-defined network with DNS names
docker network create appnet
docker run -d --name redis --network appnet redis:7
docker run --rm --network appnet redis redis-cli -h redis ping
```

**Deep dive:**
- Containers on the same user-defined bridge network are isolated from other networks. That is better than putting everything on the default bridge.
- Inside a container, `localhost` means the container itself, not the host or another service. Use service names.
- Port publishing is only for traffic from outside: `-p 8080:80` maps host 8080 to container 80. Containers on the same network do not need it.
- Compose creates a network per project. Service names are DNS names, and scaled replicas can resolve to multiple IPs.
- `network_mode: host` removes isolation; use it only for tools that need raw host networking.
- In Kubernetes, this maps to Pod IPs, Services, and DNS (`service.namespace.svc.cluster.local`).

**Senior point:** If two containers should talk, put them on the same user-defined network and use names. Do not use `links`, and do not hard-code container IPs.

![Animated: Extra question 7: How does Docker networking work between containers?](images/anim-sec-02-20.svg)

---

## Extra question 8: How do you back up and restore data from Docker volumes?

**Short answer:** Mount the volume and a backup folder into a temporary container, then `tar` the volume contents to the backup folder. For databases, use the database's own dump tool (`pg_dump`, `mysqldump`) instead of copying live files. Test a restore, not only a backup.

**Easy example:**
```bash
# PostgreSQL logical backup
docker compose exec -T db pg_dump -U app app > backup-$(date +%F).sql

# Volume archive using a helper container
docker run --rm \
  -v app_uploads:/data:ro \
  -v "$PWD":/backup \
  alpine tar czf /backup/uploads-$(date +%F).tar.gz -C /data .

# Restore the archive into a new volume
docker run --rm -v app_uploads_new:/data -v "$PWD":/backup alpine \
  sh -c 'tar xzf /backup/uploads-2026-12-18.tar.gz -C /data'
```

**Deep dive:**
- `:ro` protects the source volume during backup. Check the tar archive with `tar tzf` before deleting anything.
- For databases, dump with a consistent method and stop writes if needed. A file copy of a running database can be corrupt.
- Named volumes live under `/var/lib/docker/volumes` and should be managed through Docker, not by manual path edits.
- Keep at least one backup off the host and encrypt it if it has personal data.
- After restore, start the service and check a real row or file, not just that the container is running.
- Document the restore command. A backup nobody knows how to restore is not a backup.

**Senior point:** Backups need owners, retention, and a restore test. Automate the backup and alert when the archive is missing or too small.

![Animated: Extra question 8: How do you back up and restore data from Docker volumes?](images/anim-sec-02-21.svg)

---

## Extra question 9: How do health checks and restart policies work in Docker and Compose?

**Short answer:** A `HEALTHCHECK` runs a command inside the container and marks it `healthy` or `unhealthy`. Compose `depends_on` with `condition: service_healthy` waits for that state. Restart policies (`unless-stopped`, `on-failure`) let Docker restart a dead container, but they do not fix an unhealthy app by themselves.

**Easy example:**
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

**Deep dive:**
- `start-period` gives the app time to boot before failures count. Without it, a slow start can mark a good container unhealthy.
- The health check should test the app's real dependency, not only that the port is open. Keep it cheap and fast.
- Check state with `docker inspect --format '{{.State.Health.Status}}' <container>` or `docker ps`.
- `restart: unless-stopped` starts on boot unless you manually stopped it. `on-failure:5` retries a failed exit up to five times.
- A restart loop hides the cause. Check `docker logs` and exit code before letting it loop forever.
- In Compose, `depends_on` with health condition only waits at startup; it does not restart a dependency later. In Kubernetes, probes handle that.

**Senior point:** Health checks are for routing and visibility, restart policies are for recovery. A container that is alive but cannot serve traffic should be restarted or removed from the pool.

![Animated: Extra question 9: How do health checks and restart policies work in Docker and Compose?](images/anim-sec-02-22.svg)

---

## Extra question 10: How do you handle Docker logs without filling the disk?

**Short answer:** Docker captures stdout and stderr. Configure log rotation with `--log-opt max-size` and `max-file`, or set `log-driver` and options in `/etc/docker/daemon.json`. Send logs to stdout in your app, and do not write log files inside the container. Never log secrets or personal data.

**Easy example:**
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

**Deep dive:**
- The default `json-file` driver has no size limit unless you set it. Logs can fill `/var/lib/docker` on a busy host.
- Write structured JSON logs to stdout/stderr. Do not write to files inside the container; those files vanish on recreate and are hard to collect.
- On a platform, use the node's log collector (Fluent Bit, Vector) to ship logs to Loki, Elasticsearch, or CloudWatch.
- Set log rotation in `daemon.json` for all new containers, and in Compose `logging:` for specific services.
- `docker logs` reads only stdout/stderr of the container, not files the app writes elsewhere.
- If a container is removed, its json-file logs are deleted. Ship important logs first.

**Senior point:** Logs are operational data with cost and privacy. Set retention and size limits, centralize them, and redact secrets at the source.

![Animated: Extra question 10: How do you handle Docker logs without filling the disk?](images/anim-sec-02-23.svg)

---

## Extra question 11: How do you harden a Docker container?

**Short answer:** Run as a non-root user, use a minimal read-only base image, drop Linux capabilities, set `no-new-privileges`, use a read-only root filesystem with tmpfs for writable paths, limit resources, and scan images for vulnerabilities. Do not mount the Docker socket into app containers.

**Easy example:**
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

**Deep dive:**
- A `USER` line in the Dockerfile is the simplest and most important step. Verify with `docker exec <c> id`.
- `--read-only` stops an attacker from writing to the image filesystem. Mount tmpfs or a volume for the few paths that need writes.
- `--cap-drop=ALL` removes extra kernel powers. Add back only what the app needs.
- Scan images in CI (Trivy, Grype, Docker Scout) and fail on critical issues. Rebuild base images regularly for patches.
- Never mount `/var/run/docker.sock` into a public-facing container; that is root on the host.
- Use secrets, not build args or env files committed to the repo.

**Senior point:** Container isolation is not a security boundary by itself. Run with least privilege and patch the image like any server.

![Animated: Extra question 11: How do you harden a Docker container?](images/anim-sec-02-24.svg)

---

## Extra question 12: When should you use Docker Compose, and when Kubernetes?

**Short answer:** Use Compose for local development, small single-host deployments, tests, and CI services. Use Kubernetes when you need multi-node scheduling, self-healing, rolling deploys, autoscaling, and a platform many teams share. Do not run Compose as a fake production orchestrator for a large system.

**Easy example:**
```yaml
# compose.yaml with a base file and a prod override
services:
  api:
    image: ghcr.io/acme/api:${TAG:-latest}
    deploy:
      resources:
        limits: { memory: 512M }

# docker compose -f compose.yaml -f compose.prod.yaml up -d
```

**Deep dive:**
- Compose is one host and one Docker daemon. If that host dies, everything dies. Good for dev, bad for high availability.
- Compose profiles (`profiles: ["debug"]`) let you start optional services only when needed.
- Override files keep dev settings (bind mounts, hot reload) out of production images.
- Compose has `restart:` and health checks but no scheduler, node failover, or built-in autoscaler.
- For a small product on one server, Compose plus a reverse proxy is a valid simple deployment.
- Kubernetes costs more to learn and operate. Choose it when you need its features or your platform team already runs it.

**Senior point:** Start with the simplest orchestrator that meets your availability target. Moving from Compose to Kubernetes later is easier if the app is already stateless and config-driven.

![Animated: Extra question 12: When should you use Docker Compose, and when Kubernetes?](images/anim-sec-02-25.svg)

---

## Extra question 13: How do you speed up and cache Docker builds in CI?

**Short answer:** Order Dockerfile layers from least to most frequently changing, use a `.dockerignore`, use multi-stage builds, and share the BuildKit cache between CI runs with `--cache-from` and `--cache-to`. Pin base images and avoid copying the whole repo before installing dependencies.

**Easy example:**
```dockerfile
# Dependencies change rarely; source changes often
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

**Deep dive:**
- A `COPY . .` before `npm ci` invalidates the dependency layer on every source change. Copy manifests first.
- `.dockerignore` should exclude `.git`, `node_modules`, build output, test data, and secrets.
- BuildKit cache mounts persist package manager caches between builds on the same builder; registry cache shares them across CI runners.
- Multi-stage builds keep the final image small and free of compilers and dev dependencies.
- Tag images with the commit SHA, not only `latest`. Keep base images pinned with a version or digest.
- Run dependency install and unit tests in parallel jobs when possible, then build the image once.

**Senior point:** A two-minute build that reuses cache beats a thirty-minute build with manual cleanup. Measure build time and cache hit rate like any other pipeline metric.

![Animated: Extra question 13: How do you speed up and cache Docker builds in CI?](images/anim-sec-02-26.svg)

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
