# ৩. Kubernetes

![Kubernetes architecture](../images/kubernetes-architecture.png)

## সহজ উদাহরণ: Service হয়ে পডে রিকোয়েস্ট

**ছোট উত্তর:** Service-এর একটি স্থির নাম ও IP থাকে। সে শুধু সেই পডে ট্রাফিক পাঠায় যেগুলো লেবেল মেলে এবং readiness পাস করেছে।

**ধাপে ধাপে:**
1. ক্লায়েন্ট `GET /api` পাঠায়—সার্ভিসের নামে বা Ingress দিয়ে।
2. Service-এর স্থির ClusterIP আছে এবং সিলেক্টর `app=web`।
3. Kubernetes শুধু প্রস্তুত পডের তালিকা Endpoints-এ রাখে।
4. kube-proxy একটি প্রস্তুত পড বেছে রিকোয়েস্ট পাঠায়।
5. পড উত্তর দেয়; পরের রিকোয়েস্ট অন্য পডেও যেতে পারে।

![চলমান ফ্লো: ক্লায়েন্ট থেকে Service হয়ে পডে রিকোয়েস্ট](../images/anim-bn-03.svg)

**কী হচ্ছে:** রিকোয়েস্ট পডের বদলে Service ঠিকানায় যাচ্ছে, আর Service ভেতরে ভেতরে একটা প্রস্তুত পড বেছে নিচ্ছে।

**কেন হচ্ছে:** পড মরে নতুন পড আসে, IP বদলায়। স্থির ঠিকানা লাগে বলে Service আছে। অপ্রস্তুত পড সরাতে readiness লাগে।

**ইন্টারভিউ টিপ:** বলুন, "Service = স্থির ঠিকানা + লেবেল সিলেক্টর; কে ট্রাফিক পাবে তা ঠিক করে readiness।"

![অ্যানিমেশন: সহজ উদাহরণ: Service হয়ে পডে রিকোয়েস্ট](../images/anim-bn-sec-03-1.svg)

---

## প্রশ্ন ২২. Kubernetes কী?

**ছোট উত্তর:** Container orchestration platform। আপনি desired state জানান (যেমন "এই image-এর ৩টি copy চালাও"), controller-রা cluster-কে সেই অবস্থায় রাখে।

**বিস্তারিত:**
- **Declarative ও level-triggered:** controller বারবার desired ও actual state মিলিয়ে দেখে। Pod মরে গেলে নতুন Pod তৈরি করে।
- সুবিধা: scheduling, self-healing, scaling, service discovery, rolling update, storage, config, RBAC।
- `kubectl` বা manifest দিয়ে API server-এর সাথে কথা বলেন। API-ই সত্যের উৎস।

![অ্যানিমেশন: প্রশ্ন ২২. Kubernetes কী?](../images/anim-bn-sec-03-2.svg)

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

![অ্যানিমেশন: প্রশ্ন ২৩. Control plane ও node component ব্যাখ্যা করুন।](../images/anim-bn-sec-03-3.svg)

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

![অ্যানিমেশন: প্রশ্ন ২৪. Pod, ReplicaSet, Deployment, StatefulSet, DaemonSet, Job-এর পার্থক্য?](../images/anim-bn-sec-03-4.svg)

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

![অ্যানিমেশন: প্রশ্ন ২৫. Service-এর ধরন ও Ingress কী?](../images/anim-bn-sec-03-5.svg)

---

## প্রশ্ন ২৬. ConfigMap ও Secret-এর পার্থক্য?

**ছোট উত্তর:** দুটোই config inject করে, env var বা file হিসেবে। ConfigMap সাধারণ config, Secret সংবেদনশীল data-র জন্য।

**বিস্তারিত:**
- Secret শুধু base64 encode করা; এটা encryption নয়। etcd-তে encryption at rest চালু করুন ও RBAC দিয়ে access সীমিত করুন।
- Env var leak হতে পারে, তাই file mount ভালো। `immutable: true` দিয়ে পরিবর্তন আটকাতে পারেন।
- আসল secret manager থেকে sync করতে External Secrets বা Vault Agent ব্যবহার করুন।
- Config বদলালে Pod restart হয় না। Checksum annotation বা Reloader ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ২৬. ConfigMap ও Secret-এর পার্থক্য?](../images/anim-bn-sec-03-6.svg)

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

![অ্যানিমেশন: প্রশ্ন ২৭. Liveness, Readiness ও Startup probe?](../images/anim-bn-sec-03-7.svg)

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

![অ্যানিমেশন: প্রশ্ন ২৮. Request ও Limit কী? QoS কী?](../images/anim-bn-sec-03-8.svg)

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

![অ্যানিমেশন: প্রশ্ন ২৯. kubectl apply -f deploy.yaml চালালে কী হয়?](../images/anim-bn-sec-03-9.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩০. Rolling update কীভাবে কাজ করে?](../images/anim-bn-sec-03-10.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩১. Pending Pod কীভাবে debug করবেন?](../images/anim-bn-sec-03-11.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩২. CrashLoopBackOff Pod কীভাবে debug করবেন?](../images/anim-bn-sec-03-12.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩৩. Scaling কীভাবে কাজ করে?](../images/anim-bn-sec-03-13.svg)

---

## প্রশ্ন ৩৪. Kubernetes-এ persistent storage।

- Pod সাময়িক, তাই state PersistentVolume-এ রাখুন।
- **PV:** আসল storage (cloud disk, NFS)। **PVC:** app-এর দাবি (size, access mode)। **StorageClass:** dynamically storage বানায়।
- Access mode: RWO (এক node), ROX (অনেক reader), RWX (অনেক writer; NFS/EFS/CephFS দরকার)। `ReadWriteOncePod` এক Pod-এ সীমিত করে।
- Reclaim policy: `Delete` বা `Retain`। Database-এ `Retain` ব্যবহার করুন, যাতে PVC মুছলেও data থাকে।
- Local disk হলে node affinity বা topology-aware CSI দরকার।

![অ্যানিমেশন: প্রশ্ন ৩৪. Kubernetes-এ persistent storage।](../images/anim-bn-sec-03-14.svg)

---

## প্রশ্ন ৩৫. RBAC ও ServiceAccount।

- RBAC ঠিক করে কে কী করতে পারবে। **ServiceAccount** হলো Pod-এর পরিচয়, যা Kubernetes API কল করতে পারে।
- **Role:** এক namespace-এর permission। **ClusterRole:** পুরো cluster বা শেয়ার করা permission।
- **RoleBinding / ClusterRoleBinding:** role-কে user, group বা ServiceAccount-এর সাথে জুড়ে দেয়।
- Default deny। Production-এ `*` verb বা resource দেবেন না।
- API কল না করা Pod-এ `automountServiceAccountToken: false`।
- Cloud access-এ static key নয়, workload identity (AWS IRSA, GCP Workload Identity, Azure Workload Identity)।

![অ্যানিমেশন: প্রশ্ন ৩৫. RBAC ও ServiceAccount।](../images/anim-bn-sec-03-15.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩৬. NetworkPolicy কী?](../images/anim-bn-sec-03-16.svg)

---

## প্রশ্ন ৩৭. Kubernetes-এ stateful app চালাবেন? চালানো উচিত?

- StatefulSet + PVC + headless Service, বা Operator (CloudNativePG, Strimzi, Redis Operator)।
- Kubernetes stateless service-এ ভালো। Database চালানো সম্ভব, কিন্তু storage performance, backup, upgrade, split brain সাবধানে দেখতে হয়।
- অনেক টিম managed database (RDS, Cloud SQL) ব্যবহার করে, Kubernetes-এ stateless রাখে। ইন্টারভিউতে এই trade-off বলুন।

![অ্যানিমেশন: প্রশ্ন ৩৭. Kubernetes-এ stateful app চালাবেন? চালানো উচিত?](../images/anim-bn-sec-03-17.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩৮. Cluster সুরক্ষিত রাখার checklist।](../images/anim-bn-sec-03-18.svg)

---

## প্রশ্ন ৩৯. Helm কী সমস্যা সমাধান করে?

- Chart-এ template ও `values.yaml` থাকে।
- `helm install`, `upgrade`, `rollback`, `history`।
- Helm 3 release state Secret হিসেবে cluster-এ রাখে (Helm 2-এর Tiller ছিল, বেশি ক্ষমতা পেত)।
- বিকল্প **Kustomize** — templating ছাড়া overlay, kubectl-এ built-in। দুটোই একসাথে চলে: third-party-তে Helm, per-environment patch-এ Kustomize।

![অ্যানিমেশন: প্রশ্ন ৩৯. Helm কী সমস্যা সমাধান করে?](../images/anim-bn-sec-03-19.svg)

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

![অ্যানিমেশন: প্রশ্ন ৪০. জানা দরকার এমন kubectl কমান্ড।](../images/anim-bn-sec-03-20.svg)

---

## প্রশ্ন ৪১. PodDisruptionBudget কী?

Voluntary disruption (node drain, upgrade) চলাকালীন app-এর কত Pod একসাথে down থাকবে তা সীমিত করে। যেমন `minAvailable: 2` (৩ replica-তে) মানে drain অপেক্ষা করবে ২টি ready হওয়া পর্যন্ত। `maxUnavailable: 1` সাধারণত ভালো, কারণ replica বাড়লে তার সাথে খাপ খায়। Crash থেকে রক্ষা করে না, শুধু drain/upgrade থেকে।

![অ্যানিমেশন: প্রশ্ন ৪১. PodDisruptionBudget কী?](../images/anim-bn-sec-03-21.svg)

---

## প্রশ্ন ৪২. Cluster-এ DNS কীভাবে কাজ করে?

- CoreDNS Deployment হিসেবে চলে (সাধারণত ২ replica)।
- নাম: `svc` (একই namespace), `svc.ns`, `svc.ns.svc.cluster.local`।
- Headless Service সব Pod IP দেয়।
- Pod `/etc/resolv.conf`-এ nameserver ও search domain পায়।
- DNS query বেশি হলে bottleneck হতে পারে: NodeLocal DNSCache বা `ndots` tuning।

![অ্যানিমেশন: প্রশ্ন ৪২. Cluster-এ DNS কীভাবে কাজ করে?](../images/anim-bn-sec-03-22.svg)

---

## প্রশ্ন ৪৩. ClusterIP, NodePort, LoadBalancer ও Ingress — খরচ ও operation-এর পার্থক্য?

**ছোট উত্তর:** ClusterIP শুধু cluster-এর ভেতর, সবচেয়ে সস্তা আর default। NodePort প্রতিটি node-এ একটা port খোলে, সরাসরি internet-এ না দিলে ভালো। LoadBalancer cloud-এ external load balancer বানায়, প্রতি service-এ খরচ লাগে। Ingress এক HTTP(S) entrypoint, host বা path দিয়ে অনেক service-এ route করে।

**উদাহরণ:**
```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: api
spec:
  rules:
    - host: api.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 80
```

**বিস্তারিত:**
- **ClusterIP:** internal service-to-service। Headless হলে প্রতিটি Pod-এর IP দেয়।
- **NodePort:** port range 30000–32767, node-এর IP দিয়ে access। Production-এ সরাসরি public করবেন না; firewall ও security দেখুন।
- **LoadBalancer:** cloud provider প্রতি service-এর জন্য আলাদা LB বানায়। খরচ ও quota বাড়ে। `externalTrafficPolicy` client IP ঠিক রাখতে সাহায্য করে।
- **Ingress:** L7 HTTP routing (host/path) আর TLS termination। Ingress controller (nginx, Traefik, ALB controller) লাগে। Ingress নিজে LB নয়।
- অনেক HTTP service-এ এক Ingress আর এক LoadBalancer সস্তা ও সহজ।
- TCP/UDP বা non-HTTP traffic-এর জন্য Ingress নয়; LoadBalancer বা Gateway API দেখুন।
- Cloud bill-এ NAT, egress আর cross-zone traffic হিসাব করুন।

![অ্যানিমেশন: প্রশ্ন ৪৩. ClusterIP, NodePort, LoadBalancer ও Ingress — খরচ ও operation-এর পার্](../images/anim-bn-sec-03-23.svg)

---

## অতিরিক্ত প্রশ্ন ১: Kubernetes Namespace কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Namespace cluster-কে virtual ভাগে ভাগ করে। এটি resource নাম, quota, RBAC আর network rule-এর scope দেয়। Team বা environment আলাদা করতে ব্যবহার করুন।

**উদাহরণ:**
```bash
kubectl create namespace payments
kubectl get pods -n payments
kubectl config set-context --current --namespace=payments
```

**বিস্তারিত:**
- একই নামের resource ভিন্ন namespace-এ থাকতে পারে। DNS নাম: `svc`, `svc.ns`, `svc.ns.svc.cluster.local`।
- `ResourceQuota` আর `LimitRange` namespace-ভিত্তিক কাজ করে।
- RBAC: `RoleBinding` namespace scope, `ClusterRoleBinding` পুরো cluster scope।
- `default` ও `kube-system` ব্যবহার না করে team বা environment অনুযায়ী namespace বানান।
- Namespace delete করলে ভেতরের সব resource মুছে যায়। Production-এ ভুল namespace যাচাই করুন।
- Cross-namespace traffic-এর জন্য আলাদা NetworkPolicy নিয়ম লিখতে হয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Kubernetes Namespace কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-03-24.svg)

---

## অতিরিক্ত প্রশ্ন ২: Kubernetes-এ bad deployment কীভাবে rollback করবেন?

**ছোট উত্তর:** `kubectl rollout undo deployment/name` আগের ReplicaSet-এ ফিরে যায়। `kubectl rollout history` দেখে নির্দিষ্ট revision-ও বেছে নেওয়া যায়। Rollback-এর পরে কারণ ঠিক করে আবার deploy করুন।

**উদাহরণ:**
```bash
kubectl rollout status deployment/api
kubectl rollout history deployment/api
kubectl rollout undo deployment/api --to-revision=2
```

**বিস্তারিত:**
- Rollback দ্রুত হয়, কিন্তু Pod template-এর image ও config বদলায়। Database migration rollback করে না।
- Git source of truth হলে `kubectl rollout undo` না করে Git revert করে sync করুন।
- `revisionHistoryLimit` (default 10) বাড়ালে বেশি পুরোনো revision থাকে।
- পুরোনো image registry-তে থাকতে হবে। Mutable tag (`latest`) rollback-এর জন্য নিরাপদ নয়।
- Rollback-এর পর metric দেখে যাচাই করুন। Incident Postmortem-এ কারণ লিখুন।
- `kubectl rollout restart` Pod বদলায়, কিন্তু bad version rollback করে না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Kubernetes-এ bad deployment কীভাবে rollback করবেন?](../images/anim-bn-sec-03-25.svg)

---

## অতিরিক্ত প্রশ্ন ৩: CRD আর Kubernetes Operator কী?

**ছোট উত্তর:** CRD cluster-এ নতুন resource type যোগ করে, যেমন `KafkaTopic`। Operator হলো controller, যেটি সেই custom resource দেখে domain-এর কাজ (backup, failover, upgrade) করে। এটি Kubernetes-এর control loop ধারণা ব্যবহার করে।

**বিস্তারিত:**
- CRD শুধু API schema যোগ করে। আসল কাজ করে Operator।
- Operator reconciliation loop চালায়: desired state আর actual state মেলায়। এই কাজ idempotent হতে হবে।
- Database বা Kafka-র মতো stateful system চালাতে Operator দরকার হয়: backup, upgrade, scaling।
- Operator নিজেও একটা Deployment। এর RBAC, permission আর version upgrade দেখুন।
- Operator-এর বাগ বা unsafe upgrade পুরো cluster-এ প্রভাব ফেলতে পারে। পরিচিত vendor বা managed Operator বেছে নিন।
- CRD versioning আর conversion webhook মাথায় রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: CRD আর Kubernetes Operator কী?](../images/anim-bn-sec-03-26.svg)

---

## অতিরিক্ত প্রশ্ন ৪: kubectl create, apply, replace আর patch-এর পার্থক্য?

**ছোট উত্তর:** `create` নতুন resource বানায়; আগে থাকলে error দেয়। `apply` declarative: file-এর চাওয়া state অনুযায়ী resource বানায় বা update করে। `replace` পুরো object বদলায়, resource আগে থেকে থাকতে হয়। `patch` শুধু বদলানো অংশ বদলায়।

**উদাহরণ:**
```bash
kubectl apply -f deployment.yaml
kubectl diff -f deployment.yaml
kubectl patch deployment api -p '{"spec":{"replicas":3}}'
```

**বিস্তারিত:**
- Declarative workflow-এ `apply` স্বাভাবিক পছন্দ। `create` একবারের বা bootstrap কাজে ভালো।
- `replace` file-এ না থাকা field মুছে দিতে পারে। সাবধানে ব্যবহার করুন।
- `patch` ছোট quick fix-এ ভালো, কিন্তু imperative change drift তৈরি করে।
- `kubectl edit` emergency ছাড়া এড়িয়ে চলুন।
- Apply করার আগে `kubectl diff -f` দিয়ে দেখুন কী বদলাবে।
- `--server-side` apply conflict ভালোভাবে ধরে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: kubectl create, apply, replace আর patch-এর পার্থক্য?](../images/anim-bn-sec-03-27.svg)

---

## অতিরিক্ত প্রশ্ন ৫: Cluster-এ কী monitor আর alert করবেন?

**ছোট উত্তর:** Node resource (CPU, memory, disk, pressure), Pod state (restart, CrashLoop, Pending, OOMKilled), control plane component health, API server latency, scheduler/controller error আর certificate expiry দেখুন। Alert দিন user-facing symptom-এর উপর, শুধু কারণের উপর নয়।

**বিস্তারিত:**
- **Node:** CPU, memory, disk, disk pressure আর Ready condition।
- **Pod:** restart rate, OOMKill, readiness failure, pending pod, request/limit আর actual usage।
- **Control plane:** etcd latency ও disk, API server 5xx/latency, scheduler/controller queue, certificate expiry।
- **Capacity:** namespace quota usage, autoscaler fail, PVC usage।
- Alert-এ availability, high 5xx, latency আর capacity forewarning রাখুন। অপ্রয়োজনীয় noisy alert কমান।
- Log, metric আর trace একসাথে দেখুন। প্রতিটি alert-এর runbook আর severity দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: Cluster-এ কী monitor আর alert করবেন?](../images/anim-bn-sec-03-28.svg)

---

## অতিরিক্ত প্রশ্ন ৬: ConfigMap আর Secret কীভাবে কাজ করে, আর restart ছাড়া config কীভাবে আপডেট করবেন?

**ছোট উত্তর:** ConfigMap-এ গোপন নয় এমন config আর Secret-এ সংবেদনশীল ডাটা থাকে। env var (`envFrom`) বা volume-এ ফাইল হিসেবে mount করুন। Env var pod start-এ স্থির থাকে; mounted ফাইল কিছু সময় পর জায়গাতেই আপডেট হয়। নিরাপদ reload-এর জন্য checksum annotation, sidecar reloader, বা পরিবর্তনে rolling restart ব্যবহার করুন।

**উদাহরণ:**
```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-config
data:
  LOG_LEVEL: info
  APP_MODE: production
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  template:
    metadata:
      annotations:
        checksum/config: "${CONFIG_SHA}"
    spec:
      containers:
        - name: api
          image: ghcr.io/acme/api:1.0
          envFrom:
            - configMapRef: { name: api-config }
            - secretRef: { name: api-secrets }
          volumeMounts:
            - name: config-files
              mountPath: /etc/api
      volumes:
        - name: config-files
          configMap:
            name: api-config
```

**বিস্তারিত:**
- Secret base64-encoded, ডিফল্টে encrypt করা নয়। etcd-তে encryption at rest চালু করুন আর RBAC দিন, যাতে শুধু namespace-এর workload পড়তে পারে। আসল secret-এর জন্য External Secrets বা CSI secret store।
- ConfigMap বা Secret বদলালে pod restart হয় না। Deployment annotation আপডেট করুন (যেমন ConfigMap-এর hash), যাতে rolling update হয়।
- Mounted ফাইল অবশেষে আপডেট হয়, কিন্তু অ্যাপকে watch করে আবার পড়তে হবে। অনেক অ্যাপ শুধু startup-এ config পড়ে।
- যে ConfigMap/Secret কখনো বদলান না তাতে `immutable: true` দিন, যাতে ভুলে এডিট না হয় আর API server load কমে।
- ConfigMap-এ বড় ফাইল রাখবেন না (১ MB সীমা)। Volume বা object storage ব্যবহার করুন।
- `envFrom`-এ env var নামের আগে অ্যাপের নাম দিন, যাতে সংঘর্ষ না হয়।

**সিনিয়র উত্তর:** Config পরিবর্তনও deployment। কোড পরিবর্তনের মতোই review, rollout, আর rollback দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৬: ConfigMap আর Secret কীভাবে কাজ করে, আর restart ছাড়া config ক](../images/anim-bn-sec-03-37.svg)

---

## অতিরিক্ত প্রশ্ন ৭: Liveness, readiness, আর startup probe-এর পার্থক্য কী?

**ছোট উত্তর:** Startup probe অ্যাপ ওঠার সময় অন্য probe আটকে রাখে। Readiness probe ঠিক করে pod ট্রাফিক পাবে কি না। Liveness probe আটকে থাকলে container restart করে। Readiness ব্যর্থ হলে restart ছাড়াই pod Service endpoint থেকে সরে যায়; liveness ব্যর্থ হলে container মেরে আবার বানায়।

**উদাহরণ:**
```yaml
containers:
  - name: api
    image: ghcr.io/acme/api:1.0
    ports: [{ containerPort: 3000 }]
    startupProbe:
      httpGet: { path: /health, port: 3000 }
      failureThreshold: 30
      periodSeconds: 2
    readinessProbe:
      httpGet: { path: /ready, port: 3000 }
      periodSeconds: 5
      failureThreshold: 3
    livenessProbe:
      httpGet: { path: /health, port: 3000 }
      periodSeconds: 10
      failureThreshold: 3
```

**বিস্তারিত:**
- Readiness ট্রাফিক দিতে অ্যাপের দরকারি নির্ভরতা (DB ping, cache) দেখবে। Liveness শুধু process নিজে সুস্থ কি না দেখবে, DB নয়; না হলে DB outage-এ সব pod একসাথে restart হবে।
- ধীরে ওঠা অ্যাপে লম্বা `initialDelaySeconds`-এর বদলে startup probe। এটি চলাকালে liveness আর readiness বন্ধ থাকে।
- Threshold আর timeout বাস্তবসম্মত রাখুন। খুব আক্রমণাত্মক probe load-এ restart loop বানায়।
- `terminationGracePeriodSeconds` দিন আর `SIGTERM` সামলান; আগে readiness fail করতে হবে যাতে load balancer ট্রাফিক থামায়।
- সম্ভব হলে probe-এর জন্য আলাদা port দিন, যাতে probe ট্রাফিক rate limiter বা auth middleware-এ না পড়ে।
- `kubectl describe pod` event-এ probe ব্যর্থতা দেখুন।

**সিনিয়র উত্তর:** Readiness user-কে ট্রাফিক দিতে না পারা pod থেকে বাঁচায়; liveness cluster-কে আটকে থাকা process থেকে বাঁচায়। দুটো মেশালে এলোমেলো restart-এর মতো outage হয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৭. Liveness, readiness, আর startup probe-এর পার্থক্য কী?](../images/anim-bn-sec-03-30.svg)

---

## অতিরিক্ত প্রশ্ন ৮: Request, limit, আর QoS class কী?

**ছোট উত্তর:** Request scheduling-এ resource ধরে রাখে; limit runtime-এ container কতটুকু নিতে পারবে তা সীমিত করে। Memory limit ছাড়ালে container নিহত হয় (`OOMKilled`); CPU limit ছাড়ালে throttle হয়। QoS class: Guaranteed (request = limit), Burstable (কিছু সেট), আর BestEffort (কিছুই সেট নয়)।

**উদাহরণ:**
```yaml
resources:
  requests:
    cpu: "250m"
    memory: "256Mi"
  limits:
    cpu: "1"
    memory: "512Mi"
```

**বিস্তারিত:**
- Node-এ চাওয়া CPU আর memory থাকলেই scheduler pod বসায়। স্থিতিশীলতায় request limit-এর চেয়ে বেশি গুরুত্বপূর্ণ।
- Memory limit না দিলে container node খেয়ে প্রতিবেশীর OOM ঘটাতে পারে। প্রতিটি workload-এ memory limit দিন।
- CPU limit না দিলে noisy neighbor হয়, কিন্তু CPU limit throttle যোগ করে। সাধারণ প্যাটার্ন: request দিন আর CPU limit না দিন, বা উদার CPU limit দিন।
- `OOMKilled` `kubectl describe pod` আর restart count-এ দেখা যায়। Memory profile ও heap দেখুন, তারপর limit বাড়ান বা leak ঠিক করুন।
- `LimitRange` namespace-এ ডিফল্ট request আর limit দেয়। `ResourceQuota` namespace-এর মোট ব্যবহার সীমিত করে।
- Guaranteed QoS (সব container-এ request = limit) শুধু latency-critical pod-এ নিন; এটি capacity ধরে রাখে আর bin-packing কমাতে পারে।

**সিনিয়র উত্তর:** Limit বাছার আগে আসল ব্যবহার মাপুন। p95 ব্যবহার দেখে request দিন, headroom-সহ memory limit দিন, আর load টেস্টের পর দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৮: Request, limit, আর QoS class কী?](../images/anim-bn-sec-03-31.svg)

---

## অতিরিক্ত প্রশ্ন ৯: HorizontalPodAutoscaler (HPA) কীভাবে কাজ করে?

**ছোট উত্তর:** HPA মেট্রিক (ডিফল্টে CPU) দেখে Deployment-এর `replicas` বদলায়। এতে `metrics-server` (বা metric adapter) লাগে, আর CPU স্কেলিংয়ে pod-এ CPU request থাকতে হবে। `minReplicas`, `maxReplicas`, আর target utilization দিন, আর অ্যাপ যেন অনুভূমিকভাবে scale হয় (stateless)।

**উদাহরণ:**
```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
```

**বিস্তারিত:**
- HPA control loop চালায় আর মেট্রিক target-এর উপরে থাকলে বাড়ায়। Flapping এড়াতে ডিফল্টে scale-down ধীর; `behavior.scaleDown.stabilizationWindowSeconds` দেখুন।
- CPU utilization request-এর শতাংশ। CPU request না থাকা pod CPU utilization দিয়ে scale হয় না।
- Custom মেট্রিক (queue length, requests per second)-এ Prometheus Adapter বা KEDA।
- Bottleneck database হলে scale up সাহায্য করে না। Connection pool limit আর DB পরিকল্পনা দিন।
- `PodDisruptionBudget` আর cluster autoscaling দিন, যাতে নতুন pod-এর node থাকে। HPA শুধু replica বদলায়; Cluster Autoscaler node বাড়ায়।
- দ্রুত startup আর readiness probe গুরুত্বপূর্ণ: ধীরে ওঠা pod ট্রাফিক স্পাইকে সাহায্য করে না।

**সিনিয়র উত্তর:** Autoscaling-এ headroom আর সঠিক মেট্রিক দরকার। CPU একটি proxy, user-এর লক্ষ্য নয়; request-চালিত workload-এ queue length বা RPS প্রায়ই ভালো scale করে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৯: HorizontalPodAutoscaler (HPA) কীভাবে কাজ করে?](../images/anim-bn-sec-03-32.svg)

---

## অতিরিক্ত প্রশ্ন ১০: Job আর CronJob কীভাবে কাজ করে?

**ছোট উত্তর:** Job pod চালায় যতক্ষণ না কাজ সফলভাবে শেষ হয়। CronJob schedule অনুযায়ী Job বানায়। `completions` আর `parallelism` কত pod চলবে ঠিক করে, `backoffLimit` retry সীমিত করে, `activeDeadlineSeconds` সময় সীমা দেয়, আর `concurrencyPolicy` একসাথে চলা আটকায়।

**উদাহরণ:**
```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: nightly-report
spec:
  schedule: "30 2 * * *"
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      backoffLimit: 2
      activeDeadlineSeconds: 1800
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: report
              image: ghcr.io/acme/report:1.0
```

**বিস্তারিত:**
- Job idempotent হওয়া উচিত: retry কাজ আবার চালাতে পারে। Unique key দিন বা কাজ শেষ হয়েছে কি না দেখুন।
- `restartPolicy: Never` বা `OnFailure` দিন; Job-এ `Always` চলে না।
- `backoffLimit` retry গণনা করে; দুর্বল external API-তে বুঝে ঠিক করুন। `activeDeadlineSeconds` আটকে থাকা job থামায়।
- প্রতি ঘণ্টার job ব্যবধানের চেয়ে দীর্ঘ হতে পারলে `concurrencyPolicy: Forbid` জরুরি।
- Cluster-native কাজে তবেই CronJob। নির্ভরযোগ্য scheduling, retry, UI দরকার হলে external scheduler বা queue ভালো হতে পারে।
- `timeZone` না দিলে CronJob controller manager-এর timezone ব্যবহার করে (নতুন Kubernetes-এ `timeZone` সেট করা যায়)।

**সিনিয়র উত্তর:** কেউ না দেখলে scheduled job চুপচাপ ব্যর্থ হয়। ব্যর্থ Job-এ alert দিন, আর debug-এর জন্য যথেষ্ট Job ইতিহাস রাখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১০: Job আর CronJob কীভাবে কাজ করে?](../images/anim-bn-sec-03-33.svg)

---

## অতিরিক্ত প্রশ্ন ১১: Deployment-এর বদলে StatefulSet কখন ব্যবহার করবেন?

**ছোট উত্তর:** Pod-এ স্থির network নাম, প্রতি replica-তে স্থির storage, আর ক্রমানুসারে start/stop দরকার হলে StatefulSet। প্রতিটি pod নির্দিষ্ট নাম (`app-0`, `app-1`) আর নিজের PersistentVolumeClaim পায়। Stateless অ্যাপে Deployment, আর database-এ তবেই StatefulSet যখন operational খরচ মানেন বা operator ব্যবহার করেন।

**উদাহরণ:**
```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
spec:
  serviceName: postgres
  replicas: 3
  selector:
    matchLabels: { app: postgres }
  template:
    metadata:
      labels: { app: postgres }
    spec:
      containers:
        - name: postgres
          image: postgres:16
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:
    - metadata: { name: data }
      spec:
        accessModes: ["ReadWriteOnce"]
        resources: { requests: { storage: 50Gi } }
```

**বিস্তারিত:**
- Headless Service (`clusterIP: None`) প্রতি pod-কে স্থির DNS নাম দেয়: `postgres-0.postgres.default.svc.cluster.local`।
- `volumeClaimTemplates` থেকে বানানো PVC pod মুছলেও থাকে; StatefulSet মুছলে ডিফল্টে PVC মুছে যায় না। সেগুলো স্পষ্টভাবে পরিষ্কার করুন।
- StatefulSet pod ক্রমানুসারে চালায় আর readiness-র অপেক্ষা করে। এতে boot সময় আর failure recovery প্রভাবিত হয়।
- Kubernetes-এ database চালাতে backup, failover, upgrade, আর storage দক্ষতা লাগে। নিজে চালানোর চেয়ে managed database প্রায়ই সস্তা।
- StatefulSet-এর pod-এও PostgreSQL বা Kafka-র মতো database-এ application-level replication আর leader election লাগে।
- Stateless web app-এ শেয়ার করা external DB-সহ Deployment সহজ আর ভালো scale করে।

**সিনিয়র উত্তর:** StatefulSet পরিচয় আর storage দেয়, high-availability database নয়। Kubernetes-এ state রাখার আগে replication, failover, আর backup কে সামলায় তা জানুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১১: Deployment-এর বদলে StatefulSet কখন ব্যবহার করবেন?](../images/anim-bn-sec-03-34.svg)

---

## অতিরিক্ত প্রশ্ন ১২: NetworkPolicy কীভাবে কাজ করে?

**ছোট উত্তর:** NetworkPolicy label, namespace, আর port দেখে ঠিক করে কোন pod কোন pod-এর সাথে কথা বলতে পারবে (ingress) আর কোন pod কোথায় connect করতে পারবে (egress)। Policy যোগ হয়; কোনো pod ingress-এ select হলে শুধু allowed ট্রাফিক নেয়। CNI plugin-কে policy সমর্থন করতে হবে (Calico, Cilium, আর বেশিরভাগ managed CNI করে)।

**উদাহরণ:**
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-allow
spec:
  podSelector:
    matchLabels: { app: api }
  policyTypes: ["Ingress", "Egress"]
  ingress:
    - from:
        - podSelector: { matchLabels: { app: web } }
          namespaceSelector: { matchLabels: { team: frontend } }
      ports:
        - protocol: TCP
          port: 3000
  egress:
    - to:
        - podSelector: { matchLabels: { app: db } }
      ports:
        - protocol: TCP
          port: 5432
    - to:
        - namespaceSelector: {}   # DNS
      ports:
        - protocol: UDP
          port: 53
```

**বিস্তারিত:**
- Namespace-এ default deny দিয়ে শুরু করুন, তারপর DNS আর আসল app flow allow করুন। DNS egress নিয়ম না থাকলে অনেক অ্যাপ ভেঙে যায়।
- `policyTypes: ["Ingress"]` সহ কোনো `ingress` নিয়ম না থাকলে selected pod-এ সব ingress নিষিদ্ধ।
- Policy namespaced। আন্তঃnamespace নিয়মে namespace selector ব্যবহার করুন, আর namespace-এ সংগতভাবে label দিন।
- CNI সমর্থন টেস্ট করুন: একটি নিষিদ্ধ কল চালিয়ে দেখুন timeout হয় কি না। তারপর allowed পথ টেস্ট করুন।
- NetworkPolicy L3/L4-এ কাজ করে, HTTP-তে নয়। L7 নিয়ম (path, method) দরকার হলে Istio বা Cilium network policy।
- সংবেদনশীল ট্রাফিকের encryption-এ NetworkPolicy-র উপর ভরসা করবেন না; mTLS বা TLS ব্যবহার করুন।

**সিনিয়র উত্তর:** Default-deny আর স্পষ্ট allow নিয়মই blast radius কমায়। প্রতিটি পরিবর্তনের পর policy টেস্ট করুন, যাতে DNS বা health check না ভাঙে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১২: NetworkPolicy কীভাবে কাজ করে?](../images/anim-bn-sec-03-35.svg)

---

## অতিরিক্ত প্রশ্ন ১৩: Pending, CrashLoopBackOff, বা ImagePullBackOff pod কীভাবে debug করবেন?

**ছোট উত্তর:** আগে `kubectl describe pod` (বা `kubectl get events --sort-by=.lastTimestamp`) দিয়ে event পড়ুন। Pending-এ scheduling আর resource দেখুন। ImagePullBackOff-এ image নাম, registry auth, আর network দেখুন। CrashLoopBackOff-এ `kubectl logs --previous` আর exit code দেখুন। node দেখতে `kubectl get pod -o wide`।

**উদাহরণ:**
```bash
kubectl get pods -o wide
kubectl describe pod api-7d9c8b7f4-x2z9q | tail -40
kubectl logs api-7d9c8b7f4-x2z9q
kubectl logs api-7d9c8b7f4-x2z9q --previous
kubectl get events --sort-by=.lastTimestamp | tail -20
kubectl exec -it api-7d9c8b7f4-x2z9q -- sh
kubectl debug -it api-7d9c8b7f4-x2z9q --image=busybox --target=api
```

**বিস্তারিত:**
- Pending: যথেষ্ট CPU/memory নেই, node selector বা affinity অসম্ভব, taint, unbind PVC, বা node-এ অনেক pod।
- ImagePullBackOff: image নাম বা tag-এ ভুল, private registry-তে `imagePullSecret` দরকার, বা node registry-তে পৌঁছাতে পারে না।
- CrashLoopBackOff: অ্যাপ startup-এ exit করে। `--previous` log আর exit code দেখুন: 1 অ্যাপ error, 137 OOMKilled বা SIGKILL, 143 SIGTERM।
- OOM থেকে exit code 137 মানে সাধারণত memory limit কম বা leak আছে। Startup-এর ব্যবহার তুলনা করুন।
- Config error (env var নেই, ভাঙা ConfigMap mount)ও crash দেখায়; log-এর শেষ নয়, প্রথম লাইন পড়ুন।
- Image-এ shell না থাকলে (`distroless`) ephemeral debug container ব্যবহার করুন। শুধু debug-এর জন্য production image-এ tool ইনস্টল করবেন না।
- Readiness ব্যর্থ হলে pod not-ready দেখায় আর service 503 দেয়; probe path আর port দেখুন।

**সিনিয়র উত্তর:** অনুমানের চেয়ে event আর previous log দ্রুত কারণ বলে। উপসর্গ নয়, কারণ ঠিক করুন; বারবার ব্যর্থ pod মুছবেন না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৩: Pending, CrashLoopBackOff, বা ImagePullBackOff pod কীভাবে de](../images/anim-bn-sec-03-36.svg)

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

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-03-29.svg)
