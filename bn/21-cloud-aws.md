# ২১. Cloud ও AWS Basics (সিনিয়র রোল)

![সহজ AWS deployment](../images/cloud-aws.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): traffic দুটি Availability Zone-এ যায়। বেশি CPU হলে প্রতি zone-এ একটি instance যোগ হয়; কম হলে সরে যায়।

![অ্যানিমেশন: Availability Zone জুড়ে auto scaling](../images/anim-cloud-autoscale.svg)

## সহজ কথায়

- Cloud = computer, storage আর service ভাড়া নেওয়া, ব্যবহার অনুযায়ী টাকা।
- একটি region-এ কয়েকটি availability zone। High availability-র জন্য দুই বা তার বেশি zone-এ resource রাখুন।
- VPC আপনার প্রাইভেট নেটওয়ার্ক। Public subnet ইন্টারনেটের দিকে। Private subnet-এ database আর internal server।
- Traffic ভেতরে আসার (load balancer) আর বাইরে যাওয়ার (NAT gateway) ব্যবস্থা লাগে।
- IAM user আর service-কে অনুমতি দেয়। সবচেয়ে ছোট যে অনুমতি কাজ করে সেটিই দিন।
- খরচ দেখুন: অলস সিস্টেম আর ভুলে যাওয়া storage প্রতি ঘণ্টায় টাকা খায়।

**ফ্রি ভিডিও দেখুন:**
- [AWS in one hour overview](https://www.youtube.com/results?search_query=aws+tutorial+for+beginners+one+hour)
- [AWS VPC explained](https://www.youtube.com/results?search_query=aws+vpc+explained)
- [AWS IAM least privilege best practices](https://www.youtube.com/results?search_query=aws+iam+least+privilege+best+practices)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-21-1.svg)

---

## সহজ উদাহরণ: ইউজার AWS-এ আপনার অ্যাপ খোলে

**ছোট উত্তর:** প্রতিটি AWS বাক্সের একটি কাজ: ঠিকানা খোঁজা, edge থেকে দেওয়া, traffic রুট করা, অ্যাপ চালানো, ডাটা পড়া।

**ধাপে ধাপে:**
1. Route 53 domain নামকে ঠিকানায় বদলায়।
2. CloudFront ইউজারের কাছে edge থেকে cached ফাইল দেয়।
3. Application Load Balancer একটি সুস্থ target বাছে।
4. ECS task বা Lambda function অ্যাপ চালায়।
5. অ্যাপ private subnet-এর RDS-এ ডাটা পড়ে-লেখে।
6. Response TLS দিয়ে ইউজারে ফেরে।

```text
User -> Route 53 -> CloudFront -> ALB -> ECS/Lambda -> RDS
                     (cached)     (healthy)  (app)      (private)
```

![চলমান ফ্লো: Route 53, CloudFront, ALB, অ্যাপ আর RDS দিয়ে request path](../images/anim-bn-21.svg)

**কী হচ্ছে:** Public subnet-এ শুধু load balancer। অ্যাপ আর database private থাকে।

**কেন হচ্ছে:** Health check খারাপ target ইউজার টের পাওয়ার আগেই সরায়। Multi-AZ একটি data center ব্যর্থ হলেও অ্যাপ চালু রাখে।

**ইন্টারভিউ টিপ:** বলুন, "আমি request path ধরে হাঁটি আর প্রতি hop-এ private layer আর health check বলি।"

![অ্যানিমেশন: সহজ উদাহরণ: ইউজার AWS-এ আপনার অ্যাপ খোলে](../images/anim-bn-sec-21-2.svg)

---

## প্রশ্ন ১. Region, availability zone আর edge location ব্যাখ্যা করুন।

**ছোট উত্তর:** Region একটি ভৌগোলিক এলাকা (যেমন `eu-central-1`)। প্রতি region-এ ৩ বা বেশি availability zone (স্বাধীন power আর network সহ আলাদা data center)। Edge location ইউজারের কাছে CDN (CloudFront) চালায়। ইউজারের কাছে আর যেখানে compliance অনুমতি দেয় সেখানে region বাছুন।

**বিস্তারিত:**
- **AZ:** region-এর ভেতরে আলাদা failure domain। AZ-র মধ্যে কম latency (এক অঙ্কের ms)। Production-এ অন্তত ২ AZ।
- **Region:** ইউজার latency, আইনি/data residency নিয়ম, service availability (সব region-এ সব service নেই), খরচ দেখে।
- Multi-region: অনেক জটিল (ডাটা replication, failover, DNS)। আসল দরকার (DR, global latency, আঁইন) হলে তবেই।
- **Data retention:** নিয়ন্ত্রিত ডাটা এক দেশ/region-এ থাকতে পারে।
- Edge location: CloudFront, Route 53, WAF, Lambda@Edge। ইউজারের কাছে caching আর TLS termination।
- Latency নিয়ম: একই AZ < ১ ms, একই region ১–২ ms, cross-region কয়েক দশ থেকে কয়েকশ ms।
- Production-এ single-AZ database এড়ান। Multi-AZ failover সাধারণ baseline।
- Disaster recovery দরকার হলে backup region ছাড়াতে হবে বা cross-region replication।

![অ্যানিমেশন: প্রশ্ন ১. Region, availability zone আর edge location ব্যাখ্যা করুন।](../images/anim-bn-sec-21-3.svg)

---

## প্রশ্ন ২. VPC, subnet, security group আর NAT ব্যাখ্যা করুন।

**ছোট উত্তর:** VPC এক region-এ আপনার প্রাইভেট নেটওয়ার্ক। Public subnet Internet Gateway-তে route করে, private subnet NAT Gateway দিয়ে বাইরে যায় আর inbound ইন্টারনেট নেই। Security group resource-এ stateful firewall; network ACL subnet-এ stateless নিয়ম। Load balancer public subnet-এ; অ্যাপ আর DB private subnet-এ।

**বিস্তারিত:**
- **CIDR plan:** যেমন VPC `10.0.0.0/16`, public `10.0.1.0/24`, private app `10.0.10.0/24`, DB `10.0.20.0/24`। VPC peer করতে পারে এমন হলে কখনো overlapping CIDR নয়; container অনেক IP নেয়।
- **Internet Gateway (IGW):** public subnet-কে দুই দিকেই ইন্টারনেট route দেয়।
- **NAT Gateway:** private subnet-কে শুধু বাইরে connection করতে দেয়। Managed, ঘণ্টা + ডাটা খরচ। HA-র জন্য প্রতি AZ-তে একটি।
- **Security group:** শুধু allow নিয়ম, stateful। অন্য security group-কে source করুন (`app-sg` `db-sg`-এর DB port-এ allow)। Least privilege।
- **NACL:** stateless, subnet-level, allow/deny। সাধারণত ডিফল্ট রাখুন; দরকারে তবেই।
- **VPC endpoint:** NAT traffic ছাড়া S3, DynamoDB, Secrets Manager-এ private access। খরচ বাঁচে আর traffic ভেতরে থাকে।
- **Bastion / SSM Session Manager:** ইন্টারনেট থেকে সরাসরি SSH নয়। খোলা SSH port বা bastion ছাড়া private instance-এ SSM Session Manager।
- **Flow log:** accepted আর rejected traffic record করে। Connectivity debug-এ ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ২. VPC, subnet, security group আর NAT ব্যাখ্যা করুন।](../images/anim-bn-sec-21-4.svg)

---

## প্রশ্ন ৩. Compute service: EC2, container, নাকি Lambda?

**ছোট উত্তর:** EC2 পূর্ণ virtual machine: পূর্ণ নিয়ন্ত্রণ, OS আপনি সামলান। Container (ECS/Fargate বা EKS) Docker image কম management-এ চালায়। Lambda on-demand function চালায়, server নেই, scale to zero। নিয়ন্ত্রণ, traffic pattern আর operating খরচ দেখে বাছুন।

**বিস্তারিত:**
- **EC2:** দীর্ঘ চলা অ্যাপ, কাস্টম software, GPU, license, legacy সিস্টেম। Patching, scaling group, AMI আপনি সামলান।
  - Auto Scaling Group: desired capacity, min/max, health check, target tracking।
  - Spot instance: বড় সঞ্চয়, কম নোটিশে থেমে যেতে পারে। Batch, CI, বাধা সামলানো stateless worker-এ ভালো।
- **ECS/Fargate:** host management ছাড়া container। Fargate = serverless container, task resource অনুযায়ী খরচ। বড় স্থির scale-এ ECS + EC2 সস্তা, বেশি নিয়ন্ত্রণ।
- **EKS:** AWS-এ Kubernetes। Kubernetes জানলে বা ecosystem দরকার হলে ভালো। নাহলে ECS সহজ আর সস্তা।
- **Lambda:** event-driven, ছোট কাজ, অনিশ্চিত বা spiky traffic। সীমা: সর্বোচ্চ runtime (১৫ মিনিট), cold start, memory/CPU একসাথে, package আকার। দীর্ঘ connection বা ভারী CPU-তে নয়।
- **API Gateway:** Lambda-র সামনে HTTP বা REST API, auth, throttling, routing।
- **Batch:** managed batch job, queue, retry। Scheduled data processing-এ ভালো।
- Workload আর টিমের দক্ষতায় মেলে সবচেয়ে ছোট platform বাছুন। কম চলমান অংশ একটি গুণ।

![অ্যানিমেশন: প্রশ্ন ৩. Compute service: EC2, container, নাকি Lambda?](../images/anim-bn-sec-21-5.svg)

---

## প্রশ্ন ৪. মূল storage আর database service ব্যাখ্যা করুন।

**ছোট উত্তর:** S3 object (ফাইল) রাখে। EBS EC2-র block disk। EFS শেয়ার করা file storage। RDS/Aurora managed relational database। DynamoDB managed key-value/document। ElastiCache managed Redis/Memcached।

**বিস্তারিত:**
- **S3:** প্রায় অসীম object storage, ১১ নাইন durability।
  - Bucket: ডিফল্টে private; account level-এ public access ব্লক করুন। অস্থায়ী access-এ presigned URL।
  - Storage class: Standard, Intelligent-Tiering, Infrequent Access, archive-এ Glacier। Lifecycle নিয়ম পুরোনো object সরায় বা মুছে।
  - Versioning + Object Lock মুছে ফেলা আর ransomware থেকে রক্ষা করে।
  - Static site CloudFront দিয়ে, খোলা public bucket থেকে নয়।
  - বড় ফাইলে multipart upload; server-side encryption সবসময়।
- **EBS:** এক AZ-এ এক EC2-তে যুক্ত disk volume। Snapshot S3-এ যায় আর অন্য region-এ কপি করা যায়। Lifecycle নীতি দিয়ে backup রাখুন।
- **EFS:** একাধিক instance-এ শেয়ার করা NFS। Legacy design-এ শেয়ার upload-এ কাজে লাগে; S3-এর চেয়ে দামি।
- **RDS/Aurora:** managed Postgres/MySQL। স্বয়ংক্রিয় backup, point-in-time restore, Multi-AZ failover, read replica। Schema আর query আপনি; patching আর hardware AWS।
- **DynamoDB:** serverless key-value, এক অঙ্কের ms latency, স্বয়ংক্রিয় scale। Partition design shard key-র মতো: উচ্চ cardinality, hot partition এড়ান। Stream আর সীমিত item-এ transaction।
- **ElastiCache:** managed Redis। Cache, session, rate limit, queue।

![অ্যানিমেশন: প্রশ্ন ৪. মূল storage আর database service ব্যাখ্যা করুন।](../images/anim-bn-sec-21-6.svg)

---

## প্রশ্ন ৫. IAM সঠিকভাবে কীভাবে করবেন?

**ছোট উত্তর:** দীর্ঘ আয়ুর access key নয়। Resource-এ যুক্ত IAM role দিন (EC2 instance profile, ECS task role, Lambda execution role)। নির্দিষ্ট resource-এ সবচেয়ে ছোট action দিন। প্রতি service আর environment-এ আলাদা role। CloudTrail আর IAM Access Analyzer দিয়ে review।

**বিস্তারিত:**
- অ্যাপে user-এর চেয়ে role। SDK role metadata endpoint থেকে স্বয়ংক্রিয়ভাবে অস্থায়ী credential পায়।
- **Least privilege:** সংকীর্ণ শুরু (`arn:aws:s3:::my-bucket/uploads/*`-এ `s3:GetObject`), `*`-এ `s3:*` নয়। IAM policy condition (source ARN, tag)।
- **মানুষের access:** MFA সহ SSO, টিম অনুযায়ী permission set, শুধু জরুরি অবস্থায় break-glass admin role।
- **CI/CD access:** GitHub Actions/GitLab OIDC federation থেকে AWS role। CI-তে AWS key রাখবেন না।
- **CloudTrail:** সব API call আলাদা account-এর কেন্দ্রীয় S3 bucket-এ log। Root login, IAM পরিবর্তন, CloudTrail পরিবর্তনে alert।
- **Service control policy (SCP):** AWS Organizations-এ সব account-এ guardrail (log মুছা বন্ধ, অব্যবহৃত region বন্ধ)।
- **Account গঠন:** prod, staging, dev, logging/security-র আলাদা account। এক বিশাল account-এর চেয়ে সহজ isolation।
- **Permission boundary আর role chaining:** role অন্য role-কে কী দিতে পারবে সীমিত করে।
- "এই role-এর কি এটা দরকার?" review দিয়ে policy টেস্ট করুন। Access advisor থেকে অব্যবহৃত permission সরান।

![অ্যানিমেশন: প্রশ্ন ৫. IAM সঠিকভাবে কীভাবে করবেন?](../images/anim-bn-sec-21-7.svg)

---

## প্রশ্ন ৬. Load balancer আর DNS স্তর কেমন দেখায়?

**ছোট উত্তর:** Route 53 DNS resolve করে। CloudFront CDN, edge-এ কনটেন্ট cache করে। Application Load Balancer (ALB) HTTPS নেয় আর host/path অনুযায়ী target group-এ route করে। WAF খারাপ request ব্লক করে। TLS certificate ACM থেকে, স্বয়ংক্রিয় renew।

**বিস্তারিত:**
- **Route 53:** hosted zone, A/AAAA record (ALB/CloudFront-এ alias), health check, সরল failover। DNS-এ TTL cache; failover তাৎক্ষণিক নয়।
- **CloudFront:** static asset cache, TLS, edge-এ WAF, signed URL, origin shield। S3 (OAC দিয়ে private bucket) আর global ইউজারের API-র সামনে।
- **ALB বনাম NLB:** ALB layer 7 (HTTP routing, host/path নিয়ম, sticky session) — বেশিরভাগ web app-এ। NLB layer 4 (TCP/UDP, static IP) — খুব বেশি throughput বা non-HTTP protocol-এ।
- **Health check:** ALB একটি path দেখে। ব্যর্থ target rotation থেকে সরে। Health check সস্তা রাখুন আর গভীর dependency check থেকে আলাদা।
- **WAF:** সাধারণ আক্রমণে managed rule set, IP অনুযায়ী rate-based নিয়ম। Log S3/CloudWatch-এ।
- **ACM certificate:** ফ্রি, auto-renew, ALB-র একই region-এ লাগে (CloudFront-এ `us-east-1`)।
- **Timeout:** ALB timeout (ডিফল্ট ৬০s), app server timeout, keep-alive মেলাতে হবে। [12-servers-web.md](12-servers-web.md) দেখুন।
- **Header limit আর request আকার:** ALB limit ঠিক করুন; বড় upload সরাসরি S3-তে presigned URL দিয়ে।

![অ্যানিমেশন: প্রশ্ন ৬. Load balancer আর DNS স্তর কেমন দেখায়?](../images/anim-bn-sec-21-8.svg)

---

## প্রশ্ন ৭. Cloud setup কীভাবে observe আর secure করবেন?

**ছোট উত্তর:** CloudWatch দিয়ে metric, log, alarm; log কেন্দ্রীভূত করুন; CloudTrail, GuardDuty, AWS Config চালু করুন। KMS দিয়ে at rest encrypt। Secret Secrets Manager বা SSM Parameter Store-এ। Image patch, container scan, ডাটা backup।

**বিস্তারিত:**
- **Metric আর alarm:** CPU, memory (CloudWatch agent লাগে), ALB 5xx, latency, DB connection, disk। Alarm → SNS → on-call।
- **Log:** CloudWatch Logs বা OpenSearch/কেন্দ্রীয় logging account। Retention period (খরচ)। Secret log করবেন না।
- **Trace:** AWS X-Ray বা tracing backend-এ OpenTelemetry।
- **CloudTrail:** API audit log। আলাদা account-এ পাঠান, access সীমিত, সংবেদনশীল event-এ alarm।
- **GuardDuty:** log থেকে threat detection। **AWS Config:** resource config পরিবর্তন আর compliance নিয়ম। **Security Hub:** finding জমায়।
- **KMS:** data class অনুযায়ী customer-managed key। Rotation চালু। S3, EBS, RDS, log, secret KMS দিয়ে encrypt।
- **Secret:** DB credential-এ rotation সহ Secrets Manager; config-এ SSM Parameter Store (secret-এ SecureString)।
- **Image:** AMI নিয়মিত patch (golden image pipeline বা SSM Patch Manager)। ECR-এ container image scan। ন্যূনতম base image।
- **Backup:** EBS, RDS, EFS, DynamoDB-তে AWS Backup policy, cross-region copy সহ। নির্দিষ্ট সময়ে restore টেস্ট। Restore না করা পর্যন্ত backup প্রমাণিত নয়।

![অ্যানিমেশন: প্রশ্ন ৭. Cloud setup কীভাবে observe আর secure করবেন?](../images/anim-bn-sec-21-9.svg)

---

## প্রশ্ন ৮. Cloud খরচ কীভাবে নিয়ন্ত্রণে রাখবেন?

**ছোট উত্তর:** Budget আর alert দিন। প্রতিটি resource tag করুন (team, env, service)। Autoscaling আর dev-এ scale to zero। সঠিক storage class আর পুরোনো ডাটা মুছুন। স্থির workload-এ commitment (Savings Plans/Reserved), batch-এ Spot। মাসে review করুন।

**বিস্তারিত:**
- **আগেvisibility:** cost allocation tag, service আর tag অনুযায়ী Cost Explorer, প্রতি টিমে মাসিক report।
- **Budget আর alarm:** account/env অনুযায়ী budget, anomaly alert (AWS Cost Anomaly Detection)।
- **Compute:** instance right-size (২ সপ্তাহের আসল CPU/memory দেখুন), autoscale, সম্ভব হলে Graviton (ARM)। Baseline-এ Savings Plan, fault-tolerant job-এ Spot।
- **Dev/staging:** রাত আর weekend-এ schedule shutdown, scale down, অব্যবহৃত load balancer, NAT gateway, অলস RDS মুছুন।
- **Storage:** S3 lifecycle (Standard → IA → Glacier → delete), incomplete multipart upload মুছুন, snapshot retention, EBS gp2 → gp3।
- **Data transfer:** cross-AZ traffic টাকা খায়, NAT data processing টাকা খায়। S3-তে VPC endpoint, গ্রহণযোগ্য হলে chatty service এক AZ-এ।
- **Log:** retention দিন। CloudWatch Logs compute-এর চেয়ে দামি হতে পারে। Production-এ verbose log sample করুন।
- **অব্যবহৃত resource:** orphan EBS volume, পুরোনো snapshot, অলস Elastic IP, খোলা load balancer। সপ্তাহে cleanup report।
- Service-এর তৈরি "লুকানো" resource দেখুন (ENI, NAT, cross-region replication)।

![অ্যানিমেশন: প্রশ্ন ৮. Cloud খরচ কীভাবে নিয়ন্ত্রণে রাখবেন?](../images/anim-bn-sec-21-10.svg)

---

## প্রশ্ন ৯. AWS-এ zero downtime deploy কীভাবে করবেন?

**ছোট উত্তর:** Server stateless রাখুন। Health check সহ ALB-র পেছনে instance/task register করুন। নতুন Auto Scaling group বা ECS service revision-এ নতুন version deploy করুন। ধীরে traffic সরান, error আর latency দেখুন, দরকারে দ্রুত rollback।

**বিস্তারিত:**
- **EC2 + ASG:** নতুন launch template/AMI version। Instance refresh, বা দ্বিতীয় ASG দিয়ে blue-green আর ALB target group বদলান।
- **ECS/Fargate:** `minimumHealthyPercent` আর `maximumPercent` সহ rolling deployment, বা CodeDeploy আর দুই target group দিয়ে blue-green।
- **Lambda:** alias + version-এ weighted routing। ৫% → ৫০% → ১০০%। Alias সরিয়ে rollback।
- **Health check আর draining:** shutdown-এর আগে readiness fail করতে হবে; deregistration delay চলমান request drain করে। অ্যাপে SIGTERM সামলান।
- **Database migration:** expand-contract (column যোগ → দুটোই লেখা code deploy → backfill → read বদল → পুরোনো drop)। Breaking migration একই deploy-এ কখনো নয়।
- **Config পরিবর্তন:** task definition/parameter store-এ env var আর secret। নতুন revision নতুন মান নেয়।
- **Rollback:** আগের image/AMI/version প্রস্তুত রাখুন। এক কমান্ড বা ক্লিকে ফেরা। Staging-এ rollback টেস্ট করুন।
- **Deployment gate:** CloudWatch alarm (5xx rate, latency) স্বয়ংক্রিয় deployment থামাতে পারে।

![অ্যানিমেশন: প্রশ্ন ৯. AWS-এ zero downtime deploy কীভাবে করবেন?](../images/anim-bn-sec-21-11.svg)

---

## প্রশ্ন ১০. Scenario: সাইট শুধু একটি region-এ ধীর, বা load balancer 504 দিচ্ছে। AWS-এ কীভাবে debug করবেন?

**উত্তরের গঠন:**
1. আগে ALB metric দেখুন: request count, target response time, 5xx count, unhealthy host। 504 মানে target সময়মতো উত্তর দেয়নি, ALB ভাঙেনি।
2. Target health আর registration দেখুন: প্রতি AZ-তে সুস্থ host আছে কি? একটি AZ অসুস্থ কি?
3. AZ আর instance অনুযায়ী metric তুলনা করুন। খারাপ AZ বা instance সেই resource-এর দিকে দেখায়।
4. অ্যাপ metric আর log দেখুন: CPU/memory saturation, DB latency, connection pool exhaustion, slow query log। শুরুর সময়ে deploy বা traffic বদল খুঁজুন।
5. সাম্প্রতিক পরিবর্তন দেখুন: deploy, security group rule, instance type, scaling event, DNS পরিবর্তন।
6. শুধু region ধীর হলে: DNS resolution, CloudFront cache hit rate, cross-region DB call, ওই region থেকে origin-এ latency।
7. সমাধান: scale out বা অসুস্থ target বদলান, deploy rollback, মূল কারণ পেয়ে তবেই timeout বাড়ান।
8. প্রতিরোধ: প্রতি AZ-তে 5xx আর p95 latency-তে alarm, কয়েক region থেকে synthetic check, AZ split dashboard, postmortem।

![অ্যানিমেশন: প্রশ্ন ১০. Scenario: সাইট শুধু একটি region-এ ধীর, বা load balancer 504 দিচ্ছে। A](../images/anim-bn-sec-21-12.svg)

---

## প্রশ্ন ১১. AWS-এ backup আর disaster recovery কীভাবে পরিকল্পনা করবেন?

**ছোট উত্তর:** আগে RTO আর RPO ঠিক করুন। High availability-তে multi-AZ, disaster-এ cross-region backup, পুনর্গঠনে infrastructure as code, আর নির্দিষ্ট সময়ে restore টেস্ট। কখনো restore না করা backup backup নয়।

**বিস্তারিত:**
- RTO = অনুমোদিত downtime, RPO = অনুমোদিত ডাটা ক্ষতি। এগুলো খরচ আর architecture ঠিক করে।
- RDS: স্বয়ংক্রিয় backup আর point-in-time recovery। Snapshot অন্য region-এ কপি।
- S3: versioning চালু, public access ব্লক, গুরুত্বপূর্ণ bucket অন্য region-এ replicate।
- IaC (Terraform, CDK) version control-এ রাখুন, যাতে নতুন region বা account-এ পুনর্গঠন করা যায়।
- Runbook আর access বিবরণ primary region-এর বাইরে রাখুন। Access পথ টেস্ট করুন।
- Restore drill চালান: scratch VPC-তে database restore করে ডাটা আর অ্যাপ যাচাই করুন।
- Backup মুছে ফেলা থেকে রক্ষা করুন (S3 Object Lock, আলাদা account, MFA delete)। Ransomware production আর backup দুটোই মুছে দেয়।
- আসল restore সময় মাপুন; ফাঁক ঠিক করুন।

![অ্যানিমেশন: প্রশ্ন ১১. AWS-এ backup আর disaster recovery কীভাবে পরিকল্পনা করবেন?](../images/anim-bn-sec-21-13.svg)

---

## প্রশ্ন ১২. AWS-এ shared responsibility model কী?

**ছোট উত্তর:** AWS cloud-কে সুরক্ষিত করে: data center, hardware, network, মূল service। Cloud-এর ভেতরে যা চলে তা আপনি সুরক্ষিত করেন: IAM, ডাটা, অ্যাপ code, EC2-র OS patch। Managed service বেশি কাজ AWS-কে সরায়।

**উদাহরণ:**
- EC2: OS patch, অ্যাপ secure, security group আপনি।
- S3: storage AWS চালায়। Bucket policy, encryption, access আপনি।
- Lambda: OS আর runtime AWS। Code, IAM role, input আপনি।

**বিস্তারিত:**
- IAM, MFA, least privilege, key rotation সবসময় আপনার কাজ।
- `0.0.0.0/0`-এ খোলা security group আপনার ভুল config, AWS-এর বাগ নয়।
- Shared control: patch নীতি, configuration, staff training।
- খোলা public S3 bucket সাধারণ breach কারণ। ডিফল্টে public access ব্লক করুন।
- Compliance-ও ভাগ করা: AWS certificate দেয়, আপনার নিজের control প্রমাণ করতে হয়।

![অ্যানিমেশন: প্রশ্ন ১২. AWS-এ shared responsibility model কী?](../images/anim-bn-sec-21-14.svg)

---

## প্রশ্ন ১৩. Security group আর network ACL-এর পার্থক্য?

**ছোট উত্তর:** Security group instance বা network interface-এর stateful firewall, শুধু allow নিয়ম। Network ACL subnet-এর stateless firewall, allow আর deny নিয়ম, ক্রমে দেখা হয়।

**উদাহরণ:**
- Web server-এর security group: `0.0.0.0/0` থেকে inbound `443` allow, সব outbound allow। Return traffic স্বয়ংক্রিয়ভাবে allow।
- Public subnet-এর network ACL: `443` in allow। Stateless হওয়ায় outbound-এ ephemeral port `1024-65535`-ও allow।

**বিস্তারিত:**
- Security group নিয়ম অন্য security group-কে reference করতে পারে। Database শুধু অ্যাপের group-কে allow করতে পারে।
- Network ACL stateless। Return traffic-এ দুই দিকেই স্পষ্ট নিয়ম লাগে।
- Network ACL নিয়ম সবচেয়ে ছোট নম্বর থেকে দেখা হয়। শেষ `*` নিয়ম deny করে।
- Security group পরিবর্তন চলমান connection-এও দ্রুত কাজ করে। Network ACL cepat subnet-wide block-এ ভালো।
- ডিফল্ট network ACL সব allow, ডিফল্ট security group সব outbound allow।
- Design সহজ রাখুন। বাড়তি NACL নিয়ম ছাড়াই security group বেশিরভাগ দরকার মেটায়।

![অ্যানিমেশন: প্রশ্ন ১৩. Security group আর network ACL-এর পার্থক্য?](../images/anim-bn-sec-21-15.svg)

---

## প্রশ্ন ১৪. S3 bucket policy আর IAM policy-র পার্থক্য?

**ছোট উত্তর:** IAM policy আপনার account-এর user, role, বা group-এ যুক্ত হয়। Bucket policy S3 bucket-এ যুক্ত হয় আর বলে কোন principal ওই bucket-এ কী করতে পারে। আপনার account-এর role bucket পড়া-লেখার সময় দুটোই allow করতে হবে।

**উদাহরণ:** Bucket policy TLS ছাড়া request deny করে, আর শুধু CloudFront থেকে read allow করে। অ্যাপ role-এর IAM policy `arn:aws:s3:::my-bucket/uploads/*`-এ `s3:GetObject` আর `s3:PutObject` allow করে।

**বিস্তারিত:**
- সব ডিফল্টে deny। স্পষ্ট deny সবসময় জেতে।
- Bucket policy cross-account access দিতে পারে। অন্য account-এ role trust আর permission তখনো লাগে।
- `aws:SourceVpce` বা CloudFront origin access control-এর মতো condition ব্যবহার করুন।
- সত্যিই public bucket দরকার না হলে account আর bucket level-এ public access ব্লক করুন।
- সম্ভব হলে পুরো bucket নয়, key prefix-এ least privilege দিন।
- IAM Access Analyzer দিয়ে বেশি শেয়ার করা policy খুঁজুন।

![অ্যানিমেশন: প্রশ্ন ১৪. S3 bucket policy আর IAM policy-র পার্থক্য?](../images/anim-bn-sec-21-16.svg)

---

## প্রশ্ন ১৫. AWS Elastic Load Balancing-এ target group কী?

**ছোট উত্তর:** Load balancer listener request target group-এ পাঠায়। Target group হলো target (instance, IP, বা Lambda)-এর সেট, port, protocol আর health check সহ। Listener-এর নিয়ম ঠিক করে কোন target group request পাবে।

**উদাহরণ:** 443-এ ALB listener host `api.example.com` melaye target group `api-tg`-তে পাঠায়। `api-tg`-তে 3000 port-এ দুটি ECS task। Health check `GET /health`, `200` আশা করে।

**বিস্তারিত:**
- Blue-green deploy দুই target group ব্যবহার করে listener নিয়ম বদলায়।
- Weighted target group সহজ canary দেয়: ৯০% পুরোনো, ১০% নতুন।
- Target health check ব্যর্থ হলে স্বয়ংক্রিয়ভাবে rotation থেকে সরে।
- Deregistration delay দিন, যাতে target চলমান request শেষ করে।
- প্রতি service আর port-এ আলাদা target group।
- Console বা CLI-তে target health আর unhealthy কারণ দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৫. AWS Elastic Load Balancing-এ target group কী?](../images/anim-bn-sec-21-17.svg)

---

## প্রশ্ন ১৬. Auto Scaling Group (ASG) কী?

**ছোট উত্তর:** ASG AZ জুড়ে নির্দিষ্ট সংখ্যক EC2 instance চালু রাখে আর অসুস্থগুলো বদলায়। Launch template, min, max, desired count আর scaling policy ঠিক করেন।

**উদাহরণ:** ASG-তে min ২, desired ২, max ১০, দুই AZ-এ। Target tracking গড় CPU ৬০%-এর কাছে রাখে। ALB health check ব্যর্থ instance অসুস্থ করে, ASG নতুন চালায়।

**বিস্তারিত:**
- Baseline traffic আর দ্রুত recovery-তে minimum count দিন।
- CPU, latency, বা queue depth-এ scale করুন। নতুন instance-এ warm-up period দিন।
- Launch template version ব্যবহার করুন, যাতে পরিবর্তন পুনরাবৃত্তিযোগ্য।
- Availability Zone জুড়ে instance ছড়ান।
- Lifecycle hook দিয়ে instance যোগ বা বাদ হওয়ার আগে bootstrap বা drain করুন।
- App state database বা S3-তে, instance-এ নয়।
- Max capacity-র সাথে খরচ বাড়ে। Max আর budget alert ইচ্ছা করে দিন।

![অ্যানিমেশন: প্রশ্ন ১৬. Auto Scaling Group (ASG) কী?](../images/anim-bn-sec-21-18.svg)

---

## অতিরিক্ত প্রশ্ন ১: AWS-এর অপ্রত্যাশিত বিল এড়াতে কী করবেন?

**ছোট উত্তর:** Tag, budget, anomaly alert দিন। Cross-AZ traffic, NAT data processing, forgotten snapshot, idle RDS, খোলা load balancer, পুরোনো log check করুন।

**বিস্তারিত:**
- Cost Explorer-এ service অনুযায়ী শীর্ষ খরচ দেখুন।
- Dev account-এ schedule shutdown।
- S3 lifecycle আর incomplete multipart upload cleanup চালু করুন।
- Savings Plan শুধু মাপা baseline-এ কিনুন।
- ব্যক্তিগত account বা root credential কখনো ব্যবহার করবেন না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: AWS-এর অপ্রত্যাশিত বিল এড়াতে কী করবেন?](../images/anim-bn-sec-21-19.svg)

---

## অতিরিক্ত প্রশ্ন ২: Private subnet থেকে S3-তে access কীভাবে দেবেন?

**ছোট উত্তর:** NAT Gateway দিয়ে, বা খরচ বাঁচাতে VPC Gateway Endpoint দিয়ে S3-তে private access দিন, আর bucket policy/role-এ need-অনুযায়ী permission দিন।

**বিস্তারিত:**
- S3 Gateway Endpoint route table-এ যোগ হয়, data processing খরচ নেই।
- Interface endpoint (PrivateLink) অন্য service-এ (Secrets Manager, KMS)।
- Bucket policy-তে `aws:SourceVpce` দিয়ে শুধু endpoint থেকে allow করুন।
- NAT দিয়ে গেলে private subnet-এর route table ঠিক আছে কি না দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Private subnet থেকে S3-তে access কীভাবে দেবেন?](../images/anim-bn-sec-21-20.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Multi-AZ বনাম multi-region কখন?

**ছোট উত্তর:** এক region-এ data center ব্যর্থতা সামলাতে Multi-AZ। বড় catastrophe, global latency, বা data residency-তে multi-region। Multi-region অনেক জটিল: replication, failover, DNS, conflict handling।

**বিস্তারিত:**
- প্রায় সব production অ্যাপে Multi-AZ baseline।
- Multi-region active-passive সহজ; active-active conflict resolution দরকার।
- RTO/RPO আর খরচ দেখে সিদ্ধান্ত নিন।
- Failover ইচ্ছা করে টেস্ট করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Multi-AZ বনাম multi-region কখন?](../images/anim-bn-sec-21-21.svg)

---

## Scenario প্রশ্ন

**"ALB 502/504 দিচ্ছে, dashboard সব সবুজ।"**
- Target health দেখুন, unhealthy কারণ।
- Security group/app port, deregistration delay।
- App timeout ALB timeout-এর চেয়ে কম কি না দেখুন।

**"এক Availability Zone-এ latency অনেক বেশি।"**
- ওই AZ-র target instance CPU/network দেখুন।
- Cross-AZ DB call বা NAT bottleneck।
- Auto Scaling AZ balance ঠিক আছে কি না দেখুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-21-22.svg)

---

## দ্রুত রিভিশন: Cloud/AWS-এর সেরা ১০ প্রশ্ন

1. Region, AZ, edge location; multi-AZ design
2. VPC: public/private subnet, IGW, NAT, security group
3. EC2 বনাম ECS/Fargate বনাম Lambda
4. S3: private bucket, presigned URL, lifecycle, encryption
5. RDS/Aurora বনাম DynamoDB
6. IAM role, least privilege, CI-র জন্য OIDC
7. ALB/CloudFront/Route 53/WAF/ACM
8. CloudWatch, CloudTrail, GuardDuty, Config
9. খরচ নিয়ন্ত্রণ: tag, budget, autoscaling, savings plan
10. Zero-downtime deploy আর দ্রুত rollback

![অ্যানিমেশন: দ্রুত রিভিশন: Cloud/AWS-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-21-23.svg)
