# 3. Kubernetes

![Kubernetes architecture](images/kubernetes-architecture.png)

**Animation** (it loops by itself): a Pod fails, and the controller creates a new Pod to keep the desired count.

![Animated: Kubernetes replaces a failed Pod](images/anim-k8s-selfheal.svg)

---

## Easy example: A request reaches a Pod through a Service

**Short answer:** A Service has one stable name and IP. It sends traffic only to Pods that match its label selector and pass their readiness check.

**Step-by-step flow:**
1. A client sends `GET /api` to the Service name or through Ingress.
2. The Service has a stable ClusterIP and the selector `app=web`.
3. Kubernetes keeps an Endpoints list of ready Pods only.
4. kube-proxy or the CNI picks one ready Pod and forwards the request.
5. The Pod handles the request on its container port and sends a response.
6. The next request can go to any ready Pod. No client change is needed.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 3000
```
```bash
kubectl get endpoints web   # Pods that currently receive traffic
```

![Animated flow: client to Service, Endpoints, kube-proxy, ready Pod, response](images/anim-easy-03.svg)

**Why it works:**
- Pods come and go with new IPs. The Service address does not change.
- An unready Pod is removed from Endpoints, so users do not hit a starting or broken Pod.
- Labels connect the Service to the Pods. A typo in the selector means no endpoints.
- In an interview: "Service = stable address + selector. Readiness controls traffic."

![Animated: Easy example: A request reaches a Pod through a Service](images/anim-sec-03-26.svg)

---

## Q22. What is Kubernetes?

**Short answer:** An orchestration platform for containers. You declare the desired state (for example, "run 3 copies of this image"). Kubernetes controllers keep the cluster in that state.

**Deep dive:**
- **Declarative and level-triggered:** controllers compare desired and actual state in a loop. If a pod dies, a new one is created.
- It gives: scheduling, self-healing, scaling, service discovery, rolling updates, storage, config, and RBAC.
- You talk to it through the API server with `kubectl` or manifests. The API is the source of truth.

![Animated: Q22. What is Kubernetes?](images/anim-sec-03-1.svg)

---

## Q23. Explain the control plane and node components.

**Control plane:**
- **kube-apiserver:** only entry point. Handles authentication, authorization, validation, and state changes. Stateless; can run multiple copies.
- **etcd:** consistent key-value store of all cluster state. Back it up. Losing etcd loses the cluster.
- **kube-scheduler:** watches for unscheduled pods and picks a node (filters + scoring).
- **kube-controller-manager:** runs the built-in control loops (Deployment, ReplicaSet, Node, Job controllers).

**Node:**
- **kubelet:** agent on each node. Starts and monitors pods from the pod spec; runs probes; reports status.
- **kube-proxy:** programs iptables/IPVS rules for Services.
- **Container runtime:** containerd (or CRI-O), through the CRI interface.

![Animated: Q23. Explain the control plane and node components.](images/anim-sec-03-2.svg)

---

## Q24. Pod vs ReplicaSet vs Deployment vs StatefulSet vs DaemonSet vs Job?

| Object | Purpose |
|--------|---------|
| Pod | Smallest unit: one or more containers sharing network and volumes |
| ReplicaSet | Keeps N copies of a pod. Rarely created directly |
| Deployment | Manages ReplicaSets. Rolling updates and rollback for stateless apps |
| StatefulSet | Stable identity and storage per pod, ordered lifecycle. For databases, Kafka, Redis |
| DaemonSet | One pod per node. For CNI, log agents, node monitors |
| Job | Runs pods until they complete successfully |
| CronJob | Creates Jobs on a schedule |

**StatefulSet details:**
- Fixed names: `mysql-0`, `mysql-1`.
- Each pod gets its own PVC from `volumeClaimTemplates`.
- Pods start in order and stop in reverse order.
- A headless Service gives stable DNS per pod: `mysql-0.mysql.default.svc.cluster.local`.
- Deleting a StatefulSet does not delete its PVCs by default.

![Animated: Q24. Pod vs ReplicaSet vs Deployment vs StatefulSet vs DaemonSet vs Job?](images/anim-sec-03-3.svg)

---

## Q25. What are the Service types, and what is Ingress?

**Short answer:**
- **ClusterIP:** one virtual IP inside the cluster (default).
- **NodePort:** opens a port (30000–32767) on every node.
- **LoadBalancer:** asks the cloud for an external load balancer that points to the Service.
- **ExternalName:** DNS alias to an external hostname.
- **Headless Service** (`clusterIP: None`): no virtual IP; DNS returns pod IPs.

**Ingress:** an HTTP(S) router by host and path. It needs an Ingress controller (nginx, Traefik, AWS Load Balancer Controller). The Gateway API is the newer replacement.

**Deep dive — how traffic reaches a pod:**
1. Pod has a label, for example `app=api`.
2. Service selects pods by that label.
3. The Service's EndpointSlice holds ready pod IPs. Unready pods are removed automatically.
4. kube-proxy programs iptables/IPVS to distribute traffic across the endpoints.
5. CoreDNS resolves `api.my-ns.svc.cluster.local`.

![Animated: Q25. What are the Service types, and what is Ingress?](images/anim-sec-03-4.svg)

---

## Q26. ConfigMap vs Secret?

**Short answer:** Both inject key-value config into pods as env vars or files. ConfigMap is plain config. Secret is for sensitive data.

**Deep dive:**
- Secret values are only base64-encoded. That is not encryption. Enable encryption at rest in etcd and restrict with RBAC.
- Mount as files to avoid env var leaks. Use `immutable: true` to prevent changes and reduce API load.
- Use external secret operators (External Secrets, Vault Agent) to sync from a real secret manager.
- Config changes do not auto-restart pods. Use a checksum annotation or Reloader.

![Animated: Q26. ConfigMap vs Secret?](images/anim-sec-03-5.svg)

---

## Q27. Liveness, readiness, and startup probes?

| Probe | Question | Failure action |
|-------|----------|----------------|
| Liveness | Is the process healthy? | Restart the container |
| Readiness | Can it receive traffic? | Remove from Service endpoints; no restart |
| Startup | Has it finished starting? | Restart after `failureThreshold * periodSeconds` |

**Deep dive:**
- A liveness probe must not depend on slow external systems. If the DB is down, do not restart all pods; use readiness for that.
- Probes support HTTP, TCP, and exec.
- Good defaults: `initialDelaySeconds` (use startup probe for slow starts), `periodSeconds: 10`, `timeoutSeconds: 2-3`, `failureThreshold: 3`.
- Missing readiness probe is a common cause of downtime during rollouts.

![Animated: Q27. Liveness, readiness, and startup probes?](images/anim-sec-03-6.svg)

---

## Q28. Requests and limits. What is QoS?

**Short answer:** Requests = reserved resources used by the scheduler. Limits = hard maximum the container may use.

**Deep dive:**
- CPU over the limit → throttled (slowed), container keeps running.
- Memory over the limit → OOMKilled.
- If no limit is set, one pod can starve others on the node.
- **QoS classes:**
  - Guaranteed: requests = limits for all containers. Evicted last.
  - Burstable: at least one request or limit differs. Middle priority.
  - BestEffort: no requests or limits. Evicted first.
- Under node memory pressure, kubelet evicts BestEffort pods first, then pods using memory above their requests.

![Animated: Q28. Requests and limits. What is QoS?](images/anim-sec-03-7.svg)

---

## Q29. What happens when you run `kubectl apply -f deploy.yaml`?

**Answer outline:**
1. kubectl sends the manifest to the API server.
2. API server authenticates, authorizes (RBAC), validates, runs admission webhooks, and writes the Deployment object to etcd.
3. Deployment controller sees a new Deployment and creates a ReplicaSet.
4. ReplicaSet controller creates the requested number of Pod objects.
5. Scheduler watches unscheduled pods. It filters nodes (resources, taints, affinity) and scores them. It binds the pod to a node.
6. kubelet on that node sees the pod, pulls the image, prepares volumes and config, and starts containers through the runtime.
7. kubelet reports status; readiness gates put pod IPs into EndpointSlices.
8. Controllers keep reconciling until actual state matches desired state.

**If a pod cannot be placed**, it stays `Pending` with an event from the scheduler.

![Animated: Q29. What happens when you run kubectl apply -f deploy.yaml?](images/anim-sec-03-8.svg)

---

## Q30. How does a rolling update work?

**Short answer:** The Deployment creates a new ReplicaSet. It scales the new one up and the old one down in steps. `maxSurge` and `maxUnavailable` control the pace.

**Deep dive:**
- Example: 10 replicas, `maxSurge: 25%` (3), `maxUnavailable: 25%` (2). The rollout can have up to 13 pods total and as few as 8 ready.
- `kubectl rollout status deploy/api` shows progress.
- `kubectl rollout undo deploy/api` reverts to the previous ReplicaSet. `--to-revision` goes further back.
- `kubectl set image deploy/api api=repo/api:v2` triggers a new rollout; `--record` is deprecated, use `kubernetes.io/change-cause` annotation.
- `minReadySeconds` waits before counting a pod as available.
- `progressDeadlineSeconds` marks the rollout as failed if no progress.
- Default strategy is `RollingUpdate`; `Recreate` kills all old pods first (downtime).

![Animated: Q30. How does a rolling update work?](images/anim-sec-03-9.svg)

---

## Q31. How do you debug a Pending pod?

**Checks:**
1. `kubectl describe pod <name>` → read Events.
2. Common events:
   - `Insufficient cpu/memory` → no node has enough free requests. Add nodes or lower requests.
   - `node(s) had untolerated taint` → taint/toleration mismatch.
   - `didn't match pod affinity/anti-affinity` → placement rules.
   - `pod has unbound immediate PersistentVolumeClaims` → storage problem. Check PVC and StorageClass.
   - `failed to admit pod` → quota or admission policy.
3. Check `kubectl get nodes` and node conditions (Ready, MemoryPressure, DiskPressure).

![Animated: Q31. How do you debug a Pending pod?](images/anim-sec-03-10.svg)

---

## Q32. How do you debug a CrashLoopBackOff pod?

**Checks:**
1. `kubectl get pod` → status and restart count.
2. `kubectl logs <pod> --previous` → logs from the crashed container.
3. `kubectl describe pod` → last state, exit code, events.
   - Exit 1: app error (bad config, missing dependency, exception).
   - Exit 137: OOMKilled or SIGKILL.
   - Exit 143: SIGTERM.
4. `kubectl exec -it <pod> -- sh` if it stays up long enough; otherwise run a debug container: `kubectl debug -it pod/<name> --image=busybox --target=app`.
5. Check liveness probe timing. If the probe is too aggressive, the pod restarts in a loop.
6. Compare env vars, ConfigMaps, Secrets, and service DNS with the working environment.

![Animated: Q32. How do you debug a CrashLoopBackOff pod?](images/anim-sec-03-11.svg)

---

## Q33. How does scaling work?

**Short answer:**
- **HPA (Horizontal Pod Autoscaler):** adds or removes pods based on metrics.
- **VPA (Vertical Pod Autoscaler):** adjusts requests/limits.
- **Cluster Autoscaler / Karpenter:** adds or removes nodes.
- **KEDA:** scales on event sources (Kafka lag, queue length).

**Deep dive:**
- HPA reads metrics from Metrics Server (CPU, memory) or an adapter (Prometheus, custom metrics).
- HPA formula: desired replicas = ceil(current replicas × current metric / target metric).
- HPA needs resource requests to work correctly with CPU metrics.
- Scale-up should be fast, scale-down slow (stabilization window) to avoid flapping.
- Autoscaling needs headroom: the node must exist or be created quickly. Use priority classes and overprovisioning pods if fast scale-up matters.

![Animated: Q33. How does scaling work?](images/anim-sec-03-12.svg)

---

## Q34. Persistent storage in Kubernetes.

**Short answer:** Pods are temporary, so state goes in PersistentVolumes. A PVC is a request for storage. A StorageClass creates the actual storage dynamically.

**Deep dive:**
- PV: the real storage (cloud disk, NFS). PVC: the app's claim (size, access mode).
- Access modes: RWO (one node), ROX (many readers), RWX (many writers, needs shared storage like NFS/EFS/CephFS).
- `ReadWriteOncePod` restricts to one pod.
- Reclaim policy: `Delete` vs `Retain`. Use `Retain` for databases so data survives PVC deletion.
- Pods using a volume need a scheduler decision. With local disks, use node affinity or a CSI driver with topology awareness.

![Animated: Q34. Persistent storage in Kubernetes.](images/anim-sec-03-13.svg)

---

## Q35. RBAC and ServiceAccounts.

**Short answer:** RBAC decides who can do what. ServiceAccounts are identities for pods. A pod uses a ServiceAccount to call the Kubernetes API.

**Deep dive:**
- Role = permissions in one namespace. ClusterRole = cluster-wide or shared permissions.
- RoleBinding / ClusterRoleBinding attach a role to a subject (user, group, ServiceAccount).
- Rules: apiGroups, resources, verbs.
- Deny by default. No `*` verbs or resources in production.
- Set `automountServiceAccountToken: false` for pods that do not call the API.
- For cloud access, use workload identity (IRSA on AWS, Workload Identity on GCP, Azure Workload Identity) instead of static keys.

![Animated: Q35. RBAC and ServiceAccounts.](images/anim-sec-03-14.svg)

---

## Q36. NetworkPolicy.

**Short answer:** A firewall rule for pods at L3/L4. Default is allow all. A NetworkPolicy selects pods and restricts their ingress/egress.

**Example:**
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-allow-from-gateway
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: gateway
      ports:
        - port: 8080
          protocol: TCP
```
**Notes:**
- Works only if the CNI supports it (Calico, Cilium, Weave). Flannel alone does not.
- Policies are additive. Once any policy selects a pod, traffic not allowed by some policy is denied.
- DNS egress must be allowed if you restrict egress.

![Animated: Q36. NetworkPolicy.](images/anim-sec-03-15.svg)

---

## Q37. How do you run a stateful app in Kubernetes? Should you?

**Short answer:** StatefulSet + PVC + headless Service, or an Operator that encodes the app's operations (backup, failover, upgrade).

**Trade-off:**
- Kubernetes is good for stateless services. Databases are possible but need care: storage performance, backups, upgrades, split brain.
- Operators (CloudNativePG, Strimzi for Kafka, Redis Operator) automate the hard parts.
- Many teams use managed databases (RDS, Cloud SQL) and keep Kubernetes for stateless workloads. Say this trade-off.

![Animated: Q37. How do you run a stateful app in Kubernetes? Should you?](images/anim-sec-03-16.svg)

---

## Q38. How do you secure a Kubernetes cluster?

**Checklist:**
- Control plane access restricted; strong auth; short-lived tokens.
- RBAC least privilege. No cluster-admin for apps.
- Pod Security Standards (restricted profile): non-root, no privilege escalation, drop capabilities, read-only root.
- Seccomp and AppArmor profiles.
- NetworkPolicies with default deny.
- Encrypt Secrets at rest; use an external secret manager.
- Image policy: only signed images from a trusted registry; admission control (Kyverno, OPA Gatekeeper) to enforce rules.
- Keep Kubernetes and nodes patched. Scan images.
- Audit logs enabled. etcd backed up and encrypted.
- Separate namespaces by team; set ResourceQuota and LimitRange.

![Animated: Q38. How do you secure a Kubernetes cluster?](images/anim-sec-03-17.svg)

---

## Q39. Helm: what problem does it solve?

**Short answer:** Helm packages Kubernetes manifests into a chart with templates and values. It manages releases and rollbacks.

**Deep dive:**
- `values.yaml` holds config; templates use Go templates.
- `helm install`, `helm upgrade`, `helm rollback`, `helm history`.
- Helm 3 stores release state as Secrets in the cluster, not in Tiller (a removed server component that had too much power).
- Alternative: Kustomize (overlays without templating), which is built into kubectl. Many teams use both: Kustomize for per-environment patches, Helm for third-party software.

![Animated: Q39. Helm: what problem does it solve?](images/anim-sec-03-18.svg)

---

## Q40. `kubectl` commands you should know.

```bash
kubectl get pods -o wide -n app
kubectl describe pod <pod> -n app
kubectl logs -f <pod> -c <container> -n app
kubectl logs <pod> --previous
kubectl exec -it <pod> -- sh
kubectl port-forward svc/api 8080:80
kubectl apply -f manifest.yaml
kubectl diff -f manifest.yaml
kubectl rollout status deploy/api
kubectl rollout undo deploy/api
kubectl top pods
kubectl get events --sort-by=.lastTimestamp
kubectl auth can-i delete pods
kubectl debug -it pod/<pod> --image=busybox --target=app
kubectl get svc,endpointslices,pvc,ingress -A
kubectl cordon <node> && kubectl drain <node> --ignore-daemonsets
```

![Animated: Q40. kubectl commands you should know.](images/anim-sec-03-19.svg)

---

## Q41. What is a PodDisruptionBudget?

**Short answer:** A rule that limits how many pods of an app can be down at once during voluntary disruptions (node drain, upgrade).

**Example:** `minAvailable: 2` on 3 replicas means drains wait until 2 are ready. `maxUnavailable: 1` is often better because it scales with replica count. It does not protect against crashes, only against voluntary evictions.

![Animated: Q41. What is a PodDisruptionBudget?](images/anim-sec-03-20.svg)

---

## Q42. How does DNS work inside a cluster?

**Short answer:** CoreDNS runs as a Deployment (usually two replicas) and serves the cluster domain. Each Service gets an A record.

**Names:**
- `svc` → same namespace
- `svc.ns` → other namespace
- `svc.ns.svc.cluster.local` → full name
- `svc.ns.svc.cluster.local` for headless services returns all pod IPs.
- `pod-ip.ns.pod.cluster.local` resolves pod IPs directly.

**Notes:**
- Pods get `nameserver` in `/etc/resolv.conf` and search domains (`ns.svc.cluster.local`, `svc.cluster.local`, `cluster.local`).
- High DNS query volume can be a bottleneck. Use `dnsConfig` `ndots` tuning or NodeLocal DNSCache.

![Animated: Q42. How does DNS work inside a cluster?](images/anim-sec-03-21.svg)

---

## Q43. What is the difference between ClusterIP, NodePort, LoadBalancer, and Ingress in cost and operations?

- ClusterIP is internal and free.
- NodePort exposes ports on nodes; good for labs, awkward in production (firewall, ports).
- One LoadBalancer per Service can be expensive in the cloud. Ingress lets one load balancer route to many Services by host/path.
- For multi-tenant apps, TLS terminates at the Ingress controller; use cert-manager for certificates.

![Animated: Q43. What is the difference between ClusterIP, NodePort, LoadBalancer, and Ingress in cost](images/anim-sec-03-22.svg)

---

## Extra question 1: What is a Kubernetes Namespace, and when do you use one?

**Short answer:** A Namespace splits one cluster into groups for resources and permissions. Use it for teams, environments, or apps that need separate quotas and access control.

**Easy example:**
```bash
kubectl create namespace payments
kubectl apply -n payments -f deploy.yaml
kubectl get pods -n payments
```

**Deep dive:**
- Names are unique inside a Namespace, not across the cluster. DNS looks like `web.payments.svc.cluster.local`.
- RBAC `Role` and `RoleBinding` are namespace-scoped. `ClusterRole` applies cluster-wide.
- `ResourceQuota` and `LimitRange` apply per Namespace. This helps when many teams share one cluster.
- A Namespace is not a hard security wall. Pods in different Namespaces can often talk unless a NetworkPolicy blocks them.
- Some objects are cluster-scoped: Nodes, PersistentVolumes, StorageClasses, and Namespaces themselves.
- Do not create one Namespace per deploy. Use one per team or environment, and use labels inside it.

![Animated: Extra question 1: What is a Kubernetes Namespace, and when do you use one?](images/anim-sec-03-24.svg)

---

## Extra question 2: How do you roll back a bad deployment in Kubernetes?

**Short answer:** Run `kubectl rollout undo deployment/<name>` to return to the previous ReplicaSet revision. Check with `kubectl rollout status`, and view history with `kubectl rollout history`.

**Easy example:**
```bash
kubectl rollout history deployment/web
kubectl rollout undo deployment/web
# or go to a specific revision
kubectl rollout undo deployment/web --to-revision=3
```

**Deep dive:**
- Each rollout creates a ReplicaSet revision. `revisionHistoryLimit` keeps old revisions, default 10.
- Rollback is a new rollout of the old template. New Pods must pass readiness before traffic moves.
- Add a `kubernetes.io/change-cause` annotation to each rollout so the history is readable.
- A rollback does not undo a database migration. Make migrations backward-compatible with expand-contract.
- Watch Pods and events during the rollback: `kubectl get pods -w` and `kubectl describe pod`.
- In a GitOps setup, revert the Git commit instead of running `undo` by hand.

![Animated: Extra question 2: How do you roll back a bad deployment in Kubernetes?](images/anim-sec-03-25.svg)

---

## Extra question 3: What is a CRD and a Kubernetes Operator?

**Short answer:** A Custom Resource Definition (CRD) adds a new object type to Kubernetes. An Operator is a controller that watches those objects and automates the operational work for an app, like backups, failover, and upgrades.

**Easy example:** Install a Postgres Operator and its CRD, then create a `PostgresCluster` object with 3 replicas and a backup schedule. The Operator creates the StatefulSet, Services, and backups and keeps them healthy.

**Deep dive:**
- CRD = API extension. It defines the schema for a new kind.
- Operator = a reconcile loop that watches the custom object and makes the cluster match it.
- Operators package day-2 knowledge: backup, restore, failover, upgrade, scaling.
- Common Operators: cert-manager, Prometheus Operator, Strimzi for Kafka, database Operators.
- An Operator has cluster permissions and runs as a Pod. Review its RBAC and image source.
- Debug with `kubectl get <crd>`, `kubectl describe`, and the Operator logs.

![Animated: Extra question 3: What is a CRD and a Kubernetes Operator?](images/anim-sec-03-29.svg)

---

## Extra question 4: What is the difference between kubectl create, apply, replace, and patch?

**Short answer:** `create` makes a new object and fails if it exists. `apply` creates or updates from a file. `replace` overwrites the whole object. `patch` changes only the fields you name.

**Easy example:**
```bash
kubectl create -f deploy.yaml     # first time only
kubectl apply -f deploy.yaml      # create or update
kubectl patch deployment web -p '{"spec":{"replicas":5}}'
kubectl replace -f deploy.yaml    # full replace
```

**Deep dive:**
- `apply` merges your file with the live object. It tracks the last applied config, or uses server-side apply.
- `replace` can drop fields that another controller added. Use it with care.
- `patch` is good for a small, targeted change and for scripts.
- Preview with `kubectl apply -f deploy.yaml --dry-run=server -o yaml`.
- Do not mix `replace` and `apply` on the same object. Pick one workflow, often `apply` from Git.
- `kubectl diff -f deploy.yaml` shows what would change before apply.

![Animated: Extra question 4: What is the difference between kubectl create, apply, replace, and patch](images/anim-sec-03-27.svg)

---

## Extra question 5: What should you monitor and alert on in a Kubernetes cluster?

**Short answer:** Node health, control plane, Pod restarts and status, CPU and memory against requests and limits, API server latency, etcd health, storage space, and certificate expiry. Alert on actionable symptoms, not on every event.

**Easy example of alerts:** Node `NotReady` for 5 minutes; Pod in `CrashLoopBackOff`; PVC usage above 85%; API server 5xx rate; Ingress certificate expires in less than 14 days.

**Deep dive:**
- `kubectl get events --sort-by=.lastTimestamp` shows recent cluster events.
- `kubectl top nodes` and `kubectl top pods` show live usage when metrics-server is installed.
- kube-state-metrics exports object state as metrics. Prometheus stores metrics and evaluates alert rules.
- Collect logs and events in one place, for example Loki or Elasticsearch.
- Monitor the control plane separately from apps: API server, scheduler, controller manager, etcd.
- Keep etcd backups tested. Monitor etcd size and disk latency.
- Each alert needs a short owner, a runbook, and a clear action.

![Animated: Extra question 5: What should you monitor and alert on in a Kubernetes cluster?](images/anim-sec-03-28.svg)

---

## Scenario questions

**S1. "A Deployment is stuck at 2/3 replicas. How do you find out why?"**
- `kubectl rollout status` / `kubectl describe deploy`
- `kubectl get pods -o wide` and `describe pod` on the new pod
- Events: image pull error, failing readiness, insufficient resources, volume attach issue
- Check logs of the new pod and compare with the old pod
- Check HPA and cluster capacity

**S2. "The node is low on disk space. What happens and what do you do?"**
- kubelet reports DiskPressure, evicts pods, stops accepting new pods.
- Check container logs, image cache, emptyDir volumes.
- Clean unused images (`kubelet` image GC handles this with thresholds), set log rotation and limits, move large data to volumes.
- Preview with `kubectl describe node` → Conditions and Allocated resources.

**S3. "One node dies suddenly. What happens to the pods on it?"**
- Node controller marks it NotReady; after the toleration period (default 300s), pods are marked for eviction/replacement.
- Pods with PVCs on a node-local disk are stuck until the node returns.
- StatefulSet pods are rescheduled (same name) when storage allows.
- Deployments create replacement pods on other nodes if capacity exists.

![Animated: Scenario questions](images/anim-sec-03-23.svg)
