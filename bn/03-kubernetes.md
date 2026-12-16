# ৩. Kubernetes

![Kubernetes architecture](../images/kubernetes-architecture.png)

## প্রশ্ন ২২. Kubernetes কী?

**ছোট উত্তর:** Container orchestration platform। আপনি desired state জানান (যেমন "এই image-এর ৩টি copy চালাও"), controller-রা cluster-কে সেই অবস্থায় রাখে।

**বিস্তারিত:**
- **Declarative ও level-triggered:** controller বারবার desired ও actual state মিলিয়ে দেখে। Pod মরে গেলে নতুন Pod তৈরি করে।
- সুবিধা: scheduling, self-healing, scaling, service discovery, rolling update, storage, config, RBAC।
- `kubectl` বা manifest দিয়ে API server-এর সাথে কথা বলেন। API-ই সত্যের উৎস।

---

## প্রশ্ন ২৩. Control plane ও node component ব্যাখ্যা করুন।

**Control plane:**
- **kube-apiserver:** একমাত্র entry point। Authentication, authorization, validation, state change করে। Stateless; একাধিক copy চলে।
- **etcd:** সব cluster state-এর consistent key-value store। Backup রাখুন। etcd হারালে cluster হারাবেন।
- **kube-scheduler:** unscheduled Pod দেখে node বাছে (filter + score)।
- **kube-controller-manager:** built-in control loop চালায় (Deployment, ReplicaSet, Node, Job)।

**Node:**
- **kubelet:** প্রতিটি node-এর agent। Pod spec অনুযায়ী container চালায়, probe চালায়, status জানায়।
- **kube-proxy:** Service-এর জন্য iptables/IPVS rule বানায়।
- **Container runtime:** containerd বা CRI-O, CRI interface দিয়ে।

---

## প্রশ্ন ২৪. Pod, ReplicaSet, Deployment, StatefulSet, DaemonSet, Job-এর পার্থক্য?

| Object | কাজ |
|--------|-----|
| Pod | ক্ষুদ্রতম unit: এক বা একাধিক container, একই network ও volume শেয়ার করে |
| ReplicaSet | N সংখ্যক Pod-এর copy রাখে। সরাসরি কম ব্যবহৃত |
| Deployment | ReplicaSet manage করে। Stateless app-এর rolling update ও rollback |
| StatefulSet | প্রতিটি Pod-এর স্থির নাম ও storage, ক্রমানুসারে start/stop। Database, Kafka, Redis |
| DaemonSet | প্রতিটি node-এ একটি Pod। CNI, log agent, node monitor |
| Job | সফলভাবে শেষ হওয়া পর্যন্ত Pod চালায় |
| CronJob | Schedule অনুযায়ী Job তৈরি করে |

**StatefulSet-এর বৈশিষ্ট্য:**
- নাম স্থির: `mysql-0`, `mysql-1`।
- প্রতিটি Pod আলাদা PVC পায় (`volumeClaimTemplates`)।
- ক্রমানুসারে start, উল্টো ক্রমে stop।
- Headless Service দিয়ে প্রতি Pod-এর স্থির DNS: `mysql-0.mysql.default.svc.cluster.local`।
- StatefulSet মুছলে PVC automatically মুছে যায় না।

---

## প্রশ্ন ২৫. Service-এর ধরন ও Ingress কী?

- **ClusterIP:** cluster-এর ভেতরের virtual IP (default)।
- **NodePort:** প্রতিটি node-এ port খোলে (৩০০০০–৩২৭৬৭)।
- **LoadBalancer:** cloud থেকে external load balancer চায়, যা Service-তে যায়।
- **ExternalName:** বাইরের hostname-এর DNS alias।
- **Headless Service** (`clusterIP: None`): virtual IP নেই; DNS Pod IP দেয়।
- **Ingress:** host ও path অনুযায়ী HTTP(S) router। Ingress controller লাগে (nginx, Traefik, AWS LBC)। নতুন বিকল্প Gateway API।

**Traffic কীভাবে Pod-এ পৌঁছায়:**
1. Pod-এর label থাকে, যেমন `app=api`।
2. Service label দিয়ে Pod বাছে।
3. EndpointSlice-এ ready Pod-এর IP থাকে। Unready Pod বাদ পড়ে।
4. kube-proxy iptables/IPVS দিয়ে traffic ভাগ করে।
5. CoreDNS `api.my-ns.svc.cluster.local` resolve করে।

---

## প্রশ্ন ২৬. ConfigMap ও Secret-এর পার্থক্য?

**ছোট উত্তর:** দুটোই config inject করে, env var বা file হিসেবে। ConfigMap সাধারণ config, Secret সংবেদনশীল data-র জন্য।

**বিস্তারিত:**
- Secret শুধু base64 encode করা; এটা encryption নয়। etcd-তে encryption at rest চালু করুন ও RBAC দিয়ে access সীমিত করুন।
- Env var leak হতে পারে, তাই file mount ভালো। `immutable: true` দিয়ে পরিবর্তন আটকাতে পারেন।
- আসল secret manager থেকে sync করতে External Secrets বা Vault Agent ব্যবহার করুন।
- Config বদলালে Pod restart হয় না। Checksum annotation বা Reloader ব্যবহার করুন।

---

## প্রশ্ন ২৭. Liveness, Readiness ও Startup probe?

| Probe | প্রশ্ন | Fail হলে |
|-------|-------|----------|
| Liveness | Process সুস্থ আছে? | Container restart |
| Readiness | Traffic নিতে পারবে? | Service endpoint থেকে বাদ; restart নয় |
| Startup | Startup শেষ হয়েছে? | নির্দিষ্ট সময় পরে restart |

**বিস্তারিত:**
- Liveness probe ধীর external system-এর উপর নির্ভর করবে না। DB down হলে সব Pod restart করার দরকার নেই; ওটা readiness-এর কাজ।
- Probe তিন ধরনের: HTTP, TCP, exec।
- ভালো default: `periodSeconds: 10`, `timeoutSeconds: 2–3`, `failureThreshold: 3`। ধীর startup-এ startup probe।
- Rollout-এ downtime-এর সাধারণ কারণ readiness probe না থাকা।

---

## প্রশ্ন ২৮. Request ও Limit কী? QoS কী?

- **Request:** scheduler যে resource reserve করে।
- **Limit:** container সর্বোচ্চ যতটুকু ব্যবহার করতে পারবে।
- CPU limit ছাড়ালে throttle হয়, container চলতে থাকে। Memory limit ছাড়ালে OOMKilled হয়।
- Limit না দিলে একটি Pod অন্য Pod-কে ক্ষুধার্ত করতে পারে।
- **QoS class:**
  - **Guaranteed:** সব container-এ request = limit। সবশেষে evict হয়।
  - **Burstable:** অন্তত একটি request বা limit আলাদা। মাঝারি অগ্রাধিকার।
  - **BestEffort:** কিছুই সেট নেই। প্রথমে evict হয়।
- Node-এ memory চাপে kubelet প্রথমে BestEffort evict করে, তারপর request-এর বেশি memory ব্যবহার করা Pod।

---

## প্রশ্ন ২৯. `kubectl apply -f deploy.yaml` চালালে কী হয়?

1. kubectl manifest API server-এ পাঠায়।
2. API server authenticate, authorize (RBAC), validate করে, admission webhook চালায়, Deployment etcd-তে লেখে।
3. Deployment controller নতুন Deployment দেখে ReplicaSet বানায়।
4. ReplicaSet controller প্রয়োজনীয় সংখ্যক Pod তৈরি করে।
5. Scheduler unscheduled Pod দেখে node filter (resource, taint, affinity) ও score করে Pod Node-এ bind করে।
6. kubelet Pod দেখে, image pull করে, volume ও config তৈরি করে, runtime দিয়ে container চালায়।
7. kubelet status জানায়; readiness গেলে Pod IP EndpointSlice-এ যায়।
8. Controller-রা actual state desired state-এর সমান হওয়া পর্যন্ত কাজ করে।

Pod বসাতে না পারলে `Pending` থাকে এবং scheduler-এর event দেখায়।

---

## প্রশ্ন ৩০. Rolling update কীভাবে কাজ করে?

**ছোট উত্তর:** Deployment নতুন ReplicaSet বানায়। `maxSurge` ও `maxUnavailable` ধরে ধরে নতুন বাড়ায়, পুরোনো কমায়।

**বিস্তারিত:**
- উদাহরণ: ১০ replica, `maxSurge: 25%` (৩), `maxUnavailable: 25%` (২)। সর্বোচ্চ ১৩ Pod, সর্বনিম্ন ৮ ready।
- `kubectl rollout status deploy/api` → অগ্রগতি দেখুন।
- `kubectl rollout undo deploy/api` → আগের ReplicaSet-এ ফেরত। `--to-revision` দিয়ে নির্দিষ্ট revision।
- `kubectl set image deploy/api api=repo/api:v2` নতুন rollout শুরু করে।
- `minReadySeconds` দিয়ে Pod কতক্ষণ ready থাকলে available গণ্য হবে।
- `progressDeadlineSeconds` সময়ে অগ্রগতি না হলে rollout fail দেখায়।
- Default `RollingUpdate`; `Recreate` সব পুরোনো Pod আগে মারে (downtime)।

---

## প্রশ্ন ৩১. Pending Pod কীভাবে debug করবেন?

1. `kubectl describe pod <name>` → Events পড়ুন।
2. সাধারণ event:
   - `Insufficient cpu/memory` → কোনো node-এ যথেষ্ট request-free resource নেই। Node বাড়ান বা request কমান।
   - `node(s) had untolerated taint` → taint/toleration মেলে না।
   - `didn't match pod affinity/anti-affinity` → placement নিয়ম।
   - `pod has unbound immediate PersistentVolumeClaims` → storage সমস্যা। PVC ও StorageClass দেখুন।
   - `failed to admit pod` → quota বা admission policy।
3. `kubectl get nodes` ও node condition (Ready, MemoryPressure, DiskPressure) দেখুন।

---

## প্রশ্ন ৩২. CrashLoopBackOff Pod কীভাবে debug করবেন?

1. `kubectl get pod` → status ও restart count।
2. `kubectl logs <pod> --previous` → শেষবার crash হওয়া container-এর log।
3. `kubectl describe pod` → last state, exit code, event।
   - `1`: app error (ভুল config, missing dependency, exception)
   - `137`: OOMKilled বা SIGKILL
   - `143`: SIGTERM
4. `kubectl exec -it <pod> -- sh`; না পারলে `kubectl debug -it pod/<name> --image=busybox --target=app`।
5. Liveness probe বেশি আগ্রাসী হলে Pod বারবার restart হয় — চেক করুন।
6. Env var, ConfigMap, Secret ও service DNS তুলনা করুন।

---

## প্রশ্ন ৩৩. Scaling কীভাবে কাজ করে?

- **HPA:** metric দেখে Pod কমায়/বাড়ায়।
- **VPA:** request/limit ঠিক করে।
- **Cluster Autoscaler / Karpenter:** node যোগ/বাদ দেয়।
- **KEDA:** event অনুযায়ী scale করে (Kafka lag, queue length)।
- HPA Metrics Server (CPU, memory) বা adapter (Prometheus, custom metric) থেকে metric নেয়।
- সূত্র: desired replica = ceil(বর্তমান replica × বর্তমান metric / target metric)।
- CPU metric-এর জন্য resource request থাকা দরকার।
- Scale-up দ্রুত, scale-down ধীর (stabilization window) রাখুন যাতে বারবার ওঠানামা না করে।
- দ্রুত scale-up-এ headroom দরকার: node তৈরি হতে দেরি হলে overprovisioning Pod ব্যবহার করুন।

---

## প্রশ্ন ৩৪. Kubernetes-এ persistent storage।

- Pod সাময়িক, তাই state PersistentVolume-এ রাখুন।
- **PV:** আসল storage (cloud disk, NFS)। **PVC:** app-এর দাবি (size, access mode)। **StorageClass:** dynamically storage বানায়।
- Access mode: RWO (এক node), ROX (অনেক reader), RWX (অনেক writer; NFS/EFS/CephFS দরকার)। `ReadWriteOncePod` এক Pod-এ সীমিত করে।
- Reclaim policy: `Delete` বা `Retain`। Database-এ `Retain` ব্যবহার করুন, যাতে PVC মুছলেও data থাকে।
- Local disk হলে node affinity বা topology-aware CSI দরকার।

---

## প্রশ্ন ৩৫. RBAC ও ServiceAccount।

- RBAC ঠিক করে কে কী করতে পারবে। **ServiceAccount** হলো Pod-এর পরিচয়, যা Kubernetes API কল করতে পারে।
- **Role:** এক namespace-এর permission। **ClusterRole:** পুরো cluster বা শেয়ার করা permission।
- **RoleBinding / ClusterRoleBinding:** role-কে user, group বা ServiceAccount-এর সাথে জুড়ে দেয়।
- Default deny। Production-এ `*` verb বা resource দেবেন না।
- API কল না করা Pod-এ `automountServiceAccountToken: false`।
- Cloud access-এ static key নয়, workload identity (AWS IRSA, GCP Workload Identity, Azure Workload Identity)।

---

## প্রশ্ন ৩৬. NetworkPolicy কী?

**ছোট উত্তর:** Pod-এর জন্য firewall rule (L3/L4)। Default সব allow। NetworkPolicy selected Pod-এ ingress/egress সীমিত করে।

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
- CNI support করলে তবেই কাজ করে (Calico, Cilium)। শুধু Flannel-এ নয়।
- Policy যোগ হয় (additive)। কোনো policy Pod-কে select করলে বাকি traffic deny।
- Egress সীমিত করলে DNS allow করতে ভুলবেন না।

---

## প্রশ্ন ৩৭. Kubernetes-এ stateful app চালাবেন? চালানো উচিত?

- StatefulSet + PVC + headless Service, বা Operator (CloudNativePG, Strimzi, Redis Operator)।
- Kubernetes stateless service-এ ভালো। Database চালানো সম্ভব, কিন্তু storage performance, backup, upgrade, split brain সাবধানে দেখতে হয়।
- অনেক টিম managed database (RDS, Cloud SQL) ব্যবহার করে, Kubernetes-এ stateless রাখে। ইন্টারভিউতে এই trade-off বলুন।

---

## প্রশ্ন ৩৮. Cluster সুরক্ষিত রাখার checklist।

- Control plane access সীমিত, শক্ত authentication, short-lived token।
- RBAC least privilege; app-এ cluster-admin নয়।
- **Pod Security Standards (restricted):** non-root, no privilege escalation, capability drop, read-only root।
- Seccomp ও AppArmor।
- Default-deny NetworkPolicy।
- Secret etcd-তে encrypted; external secret manager।
- Image শুধু trusted registry থেকে, possible হলে signed; admission control (Kyverno, OPA Gatekeeper)।
- Kubernetes ও node patch করুন, image scan করুন।
- Audit log চালু। etcd backup ও encrypted।
- Namespace আলাদা করুন, ResourceQuota ও LimitRange সেট করুন।

---

## প্রশ্ন ৩৯. Helm কী সমস্যা সমাধান করে?

- Chart-এ template ও `values.yaml` থাকে।
- `helm install`, `upgrade`, `rollback`, `history`।
- Helm 3 release state Secret হিসেবে cluster-এ রাখে (Helm 2-এর Tiller ছিল, বেশি ক্ষমতা পেত)।
- বিকল্প **Kustomize** — templating ছাড়া overlay, kubectl-এ built-in। দুটোই একসাথে চলে: third-party-তে Helm, per-environment patch-এ Kustomize।

---

## প্রশ্ন ৪০. জানা দরকার এমন `kubectl` কমান্ড।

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

---

## প্রশ্ন ৪১. PodDisruptionBudget কী?

Voluntary disruption (node drain, upgrade) চলাকালীন app-এর কত Pod একসাথে down থাকবে তা সীমিত করে। যেমন `minAvailable: 2` (৩ replica-তে) মানে drain অপেক্ষা করবে ২টি ready হওয়া পর্যন্ত। `maxUnavailable: 1` সাধারণত ভালো, কারণ replica বাড়লে তার সাথে খাপ খায়। Crash থেকে রক্ষা করে না, শুধু drain/upgrade থেকে।

---

## প্রশ্ন ৪২. Cluster-এ DNS কীভাবে কাজ করে?

- CoreDNS Deployment হিসেবে চলে (সাধারণত ২ replica)।
- নাম: `svc` (একই namespace), `svc.ns`, `svc.ns.svc.cluster.local`।
- Headless Service সব Pod IP দেয়।
- Pod `/etc/resolv.conf`-এ nameserver ও search domain পায়।
- DNS query বেশি হলে bottleneck হতে পারে: NodeLocal DNSCache বা `ndots` tuning।

---

## Scenario প্রশ্ন

**"Deployment 2/3 replicas-এ আটকে আছে। কারণ কীভাবে খুঁজবেন?"**
- `kubectl rollout status` / `kubectl describe deploy`
- `kubectl get pods -o wide`, নতুন Pod-এ `describe pod`
- Event: image pull error, readiness fail, resource কম, volume attach সমস্যা
- নতুন Pod-এর log পুরোনো Pod-এর সাথে তুলনা করুন
- HPA ও cluster capacity দেখুন

**"Node-এর disk ভরে গেছে। কী হয়, কী করবেন?"**
- kubelet DiskPressure দেখায়, Pod evict করে, নতুন Pod নেয় না।
- Container log, image cache, emptyDir volume দেখুন।
- Unused image মুছুন, log rotation ও limit, বড় data volume-এ নিন।
- `kubectl describe node` → Conditions ও Allocated resources।

**"একটি node হঠাৎ মরে গেল। Pod-গুলোর কী হয়?"**
- Node controller NotReady করে; toleration সময় (default ৩০০s) পরে Pod eviction/replacement চিহ্নিত হয়।
- Node-local disk-এর PVC থাকলে node ফেরা পর্যন্ত Pod আটকে থাকে।
- Storage ঠিক থাকলে StatefulSet Pod একই নামে আবার schedule হয়।
- Deployment capacity থাকলে অন্য node-এ নতুন Pod বানায়।
