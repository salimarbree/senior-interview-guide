# 21. Cloud and AWS Basics for Senior Roles

![A simple AWS deployment](images/cloud-aws.png)

**Animation** (it loops by itself): traffic goes to two Availability Zones. High CPU adds one instance per zone; low CPU removes it.

![Animated: auto scaling across Availability Zones](images/anim-cloud-autoscale.svg)

## In simple words

- Cloud = renting computers, storage, and services that you pay for as you use.
- A region has multiple availability zones. Put resources in two or more zones for high availability.
- A VPC is your private network. Public subnets face the internet. Private subnets hold databases and internal servers.
- Something must let traffic in (load balancer) and out (NAT gateway).
- IAM grants permissions to users and services. Give the smallest permission that works.
- Watch cost: idle systems and forgotten storage cost money every hour.

**Watch free videos:**
- [AWS in one hour overview](https://www.youtube.com/results?search_query=aws+tutorial+for+beginners+one+hour)
- [AWS VPC explained](https://www.youtube.com/results?search_query=aws+vpc+explained)
- [AWS IAM least privilege best practices](https://www.youtube.com/results?search_query=aws+iam+least+privilege+best+practices)

![Animated: In simple words](images/anim-sec-21-1.svg)

---

## Easy example: A user opens your app on AWS

**Short answer:** Each AWS box has one job: find the address, serve from the edge, route traffic, run the app, read the data.

**Step-by-step flow:**
1. Route 53 turns the domain name into an address.
2. CloudFront serves cached files from an edge close to the user.
3. The Application Load Balancer picks a healthy target.
4. An ECS task or Lambda function runs the app.
5. The app reads and writes data in RDS inside a private subnet.
6. The response goes back over TLS to the user.

```text
User -> Route 53 -> CloudFront -> ALB -> ECS/Lambda -> RDS
                     (cached)     (healthy)  (app)      (private)
```

![Animated flow: request path through Route 53, CloudFront, ALB, app, and RDS](images/anim-easy-21.svg)

**Why it works:**
- Public subnets hold only the load balancer. App and database stay private.
- Health checks remove a bad target before users notice.
- Multi-AZ keeps the app up when one data center fails.
- In an interview: "I walk the request path and name the private layer and health check at each hop."

![Animated: Easy example: A user opens your app on AWS](images/anim-sec-21-16.svg)

---

## Q1. Explain regions, availability zones, and edge locations.

**Short answer:** A region is a geographic area (e.g. `eu-central-1`). Each region has 3 or more availability zones (separate data centers with independent power and network). Edge locations run CDN (CloudFront) close to users. Choose a region close to users and where compliance allows your data.

**Deep dive:**
- **AZ:** isolated failure domain inside a region. Low latency between AZs (single-digit milliseconds). Deploy at least 2 AZs for production.
- **Region:** choose by latency to users, legal/data residency rules, service availability (not every service exists in every region), and cost.
- Multi-region: much more complex (data replication, failover, DNS). Only do it for a real requirement (DR, global latency, regulation).
- **Data retention:** regulated data may need to stay in one country/region.
- Edge locations: CloudFront, Route 53, WAF, Lambda@Edge. Used for caching and TLS termination near users.
- Latency rule of thumb: same AZ < 1 ms, same region 1 to 2 ms, cross-region tens to hundreds of ms.
- Avoid single-AZ databases for production. Multi-AZ failover is the standard baseline.
- Backups should leave the region or use cross-region replication if you need disaster recovery.

![Animated: Q1. Explain regions, availability zones, and edge locations.](images/anim-sec-21-2.svg)

---

## Q2. Explain VPC, subnets, security groups, and NAT.

**Short answer:** A VPC is your private network in one region. Public subnets route to an Internet Gateway, private subnets route out via NAT Gateway and have no inbound internet. Security groups are stateful firewalls on resources; network ACLs are stateless subnet rules. Load balancers sit in public subnets; app and DB instances go in private subnets.

**Deep dive:**
- **CIDR planning:** e.g. VPC `10.0.0.0/16`, public `10.0.1.0/24`, private app `10.0.10.0/24`, DB `10.0.20.0/24`. Never use overlapping CIDRs if you may peer VPCs; containers consume many IPs.
- **Internet Gateway (IGW):** gives public subnets internet routes both ways.
- **NAT Gateway:** lets private subnets make outbound connections only. Managed, costs per hour + data. One per AZ for high availability.
- **Security groups:** allow rules only, stateful. Reference other security groups as sources (`app-sg` allows DB port from `db-sg`). Least privilege.
- **NACLs:** stateless, subnet-level, allow/deny. Usually left default; use only when needed.
- **VPC endpoints:** private access to S3, DynamoDB, Secrets Manager without NAT traffic. Saves cost and keeps traffic internal.
- **Bastion / SSM Session Manager:** do not SSH directly from the internet. Use SSM Session Manager to reach private instances without open SSH ports or a bastion.
- **Flow logs:** record accepted and rejected network traffic. Use them to debug connectivity.

![Animated: Q2. Explain VPC, subnets, security groups, and NAT.](images/anim-sec-21-3.svg)

---

## Q3. Which compute service do you choose: EC2, containers, or Lambda?

**Short answer:** EC2 is a full virtual machine: full control, you manage the OS. Containers (ECS/Fargate or EKS) run your Docker image with less management. Lambda runs functions on demand with no servers and scales to zero. Pick based on control, traffic pattern, and operating cost.

**Deep dive:**
- **EC2:** long-running apps, custom software, GPUs, licensing, legacy systems. You manage patching, scaling groups, AMIs.
  - Auto Scaling Group: desired capacity, min/max, health checks, target tracking policies.
  - Spot instances: big savings, can be stopped with short notice. Good for batch, CI, stateless workers that handle interruption.
- **ECS/Fargate:** run containers without managing hosts. Fargate = serverless containers, pay per task resource. ECS + EC2 = cheaper at large steady scale, more control.
- **EKS:** Kubernetes on AWS. Best when you already know Kubernetes or need its ecosystem. Otherwise ECS is simpler and cheaper to operate.
- **Lambda:** event-driven, short tasks, unpredictable or spiky traffic. Limits: max runtime (15 minutes), cold starts, memory/CPU tied together, package size. Not good for long-lived connections or heavy CPU.
- **API Gateway:** HTTP API or REST API in front of Lambda, with auth, throttling, and routing.
- **Batch:** managed batch compute jobs, queues, retries. Good for scheduled data processing.
- Choose the smallest platform that fits the workload and the team's skills. Fewer moving parts is a feature.

![Animated: Q3. Which compute service do you choose: EC2, containers, or Lambda?](images/anim-sec-21-4.svg)

---

## Q4. Explain the main storage and database services.

**Short answer:** S3 stores objects (files). EBS is a block disk for EC2. EFS is shared file storage. RDS/Aurora are managed relational databases. DynamoDB is a managed key-value/document database. ElastiCache is managed Redis/Memcached.

**Deep dive:**
- **S3:** virtually unlimited object storage, 11 nines durability.
  - Buckets: private by default; block public access at account level. Use presigned URLs for temporary access.
  - Storage classes: Standard, Intelligent-Tiering, Infrequent Access, Glacier for archives. Lifecycle rules move or delete old objects.
  - Versioning + Object Lock for protection against deletion and ransomware.
  - Static sites can be served via CloudFront, not directly from a public bucket.
  - Multipart upload for large files; server-side encryption always on.
- **EBS:** disk volumes attached to one EC2 instance in one AZ. Snapshots go to S3 and can be copied to other regions. Keep backups with lifecycle policies.
- **EFS:** shared NFS for multiple instances. Useful for shared uploads in legacy designs; more costly than S3.
- **RDS/Aurora:** managed Postgres/MySQL. Automated backups, point-in-time restore, Multi-AZ failover, read replicas. You manage the schema and queries; AWS manages patching and hardware.
- **DynamoDB:** serverless key-value, single-digit ms latency, scales automatically. Design partitions the same way as shard keys: high cardinality, avoid hot partitions. Supports streams and transactions on limited items.
- **ElastiCache:** managed Redis. Used for cache, sessions, rate limits, queues.

![Animated: Q4. Explain the main storage and database services.](images/anim-sec-21-5.svg)

---

## Q5. How do you do IAM right?

**Short answer:** No long-lived access keys. Give applications an IAM role attached to the resource (EC2 instance profile, ECS task role, Lambda execution role). Grant the smallest actions on specific resources. Use separate roles per service and per environment. Review with CloudTrail and IAM Access Analyzer.

**Deep dive:**
- Roles > users for applications. The SDK gets temporary credentials automatically from the role metadata endpoint.
- **Least privilege:** start narrow (e.g. `s3:GetObject` on `arn:aws:s3:::my-bucket/uploads/*`), not `s3:*` on `*`. Use IAM policy conditions (source ARN, tags).
- **Human access:** SSO with MFA, permission sets per team, break-glass admin role only for emergencies.
- **CI/CD access:** GitHub Actions/GitLab OIDC federation to an AWS role. No AWS keys stored in CI.
- **CloudTrail:** log all API calls to a central S3 bucket in a separate account. Alert on root login, IAM changes, CloudTrail changes.
- **Service control policies (SCP):** guardrails across accounts in AWS Organizations (e.g. block deleting logs, block regions you do not use).
- **Account structure:** separate accounts for prod, staging, dev, and logging/security. Simpler isolation than one big account.
- **Permission boundaries and roles chaining:** limit what a role can pass to other roles.
- Test policies with a "does this role need this" review. Remove unused permissions from the access advisor.

![Animated: Q5. How do you do IAM right?](images/anim-sec-21-6.svg)

---

## Q6. What does the load balancer and DNS layer look like?

**Short answer:** Route 53 resolves DNS. CloudFront is the CDN and caches content at the edge. An Application Load Balancer (ALB) accepts HTTPS and routes by host/path to target groups. WAF blocks bad requests. TLS certificates come from ACM and renew automatically.

**Deep dive:**
- **Route 53:** hosted zones, A/AAAA records (alias to ALB/CloudFront), health checks, simple failover. DNS has TTL caching; failover is not instant.
- **CloudFront:** caches static assets, TLS, WAF at the edge, signed URLs, origin shield. Put it in front of S3 (private bucket via OAC) and API for global users.
- **ALB vs NLB:** ALB is layer 7 (HTTP routing, host/path rules, sticky sessions) — use for most web apps. NLB is layer 4 (TCP/UDP, static IPs) — for very high throughput or non-HTTP protocols.
- **Health checks:** ALB checks a path. A failing target is removed from rotation. Keep health checks cheap and separate from deep dependency checks.
- **WAF:** managed rule sets for common attacks, rate-based rules per IP. Logs to S3/CloudWatch.
- **ACM certificates:** free, auto-renew, must be in the same region as the ALB (or `us-east-1` for CloudFront).
- **Timeouts:** ALB timeout (default 60s), app server timeouts, keep-alive settings must line up. See [12-servers-web.md](12-servers-web.md).
- **Header limits and request size:** configure ALB limits; large uploads should go directly to S3 with presigned URLs.

![Animated: Q6. What does the load balancer and DNS layer look like?](images/anim-sec-21-7.svg)

---

## Q7. How do you observe and secure a cloud setup?

**Short answer:** Use CloudWatch for metrics, logs, and alarms; centralize logs; enable CloudTrail, GuardDuty, and AWS Config. Encrypt data at rest with KMS. Keep secrets in Secrets Manager or SSM Parameter Store. Patch images, scan containers, and back up data.

**Deep dive:**
- **Metrics and alarms:** CPU, memory (needs the CloudWatch agent), ALB 5xx, latency, DB connections, disk. Alarms to SNS → on-call.
- **Logs:** CloudWatch Logs or OpenSearch/central logging account. Set retention periods (cost). Do not log secrets.
- **Traces:** AWS X-Ray or OpenTelemetry to a tracing backend.
- **CloudTrail:** API audit log. Ship to a separate account, restrict access, alarm on sensitive events.
- **GuardDuty:** threat detection from logs. **AWS Config:** track resource configuration changes and compliance rules. **Security Hub:** aggregates findings.
- **KMS:** create customer-managed keys per data class. Enable rotation. Encrypt S3, EBS, RDS, logs, and secrets with KMS.
- **Secrets:** Secrets Manager with rotation for DB credentials; SSM Parameter Store for config (SecureString for secrets).
- **Images:** patch AMIs regularly (golden image pipeline or SSM Patch Manager). Scan container images in ECR. Use minimal base images.
- **Backups:** AWS Backup policies for EBS, RDS, EFS, DynamoDB with cross-region copy. Test restore on a schedule. A backup is unproven until restored.

![Animated: Q7. How do you observe and secure a cloud setup?](images/anim-sec-21-8.svg)

---

## Q8. How do you keep cloud costs under control?

**Short answer:** Set budgets and alerts. Tag every resource (team, env, service). Use autoscaling and scale to zero in dev. Pick the right storage class and delete old data. Buy commitments (Savings Plans/Reserved) for steady workloads and Spot for batch. Review monthly.

**Deep dive:**
- **Visibility first:** cost allocation tags, Cost Explorer by service and tag, a monthly report to each team.
- **Budgets and alarms:** budget per account/env, anomaly alerts (AWS Cost Anomaly Detection).
- **Compute:** right-size instances (look at actual CPU/memory over 2 weeks), autoscale, use Graviton (ARM) where possible. Savings Plans for baseline, Spot for fault-tolerant jobs.
- **Dev/staging:** schedule shutdown at night and weekends, scale down, delete unused load balancers, NAT gateways, idle RDS.
- **Storage:** S3 lifecycle rules (Standard → IA → Glacier → delete), delete incomplete multipart uploads, snapshot retention policies, EBS gp2 → gp3.
- **Data transfer:** cross-AZ traffic costs money, NAT data processing costs money. Use VPC endpoints for S3, keep chatty services in one AZ when acceptable.
- **Logs:** set retention. CloudWatch Logs can cost more than the compute. Sample verbose logs in production.
- **Unused resources:** orphaned EBS volumes, old snapshots, idle Elastic IPs, unattached load balancers. Run a weekly cleanup report.
- Watch for "hidden" resources created by services (ENIs, NAT, cross-region replication).

![Animated: Q8. How do you keep cloud costs under control?](images/anim-sec-21-9.svg)

---

## Q9. How do you deploy with zero downtime in AWS?

**Short answer:** Keep servers stateless. Register instances/tasks behind an ALB with health checks. Deploy new version in a new Auto Scaling group or ECS service revision. Shift traffic gradually, watch errors and latency, roll back quickly if needed.

**Deep dive:**
- **EC2 + ASG:** create a new launch template/AMI version. Instance refresh or blue-green with a second ASG and switch ALB target group.
- **ECS/Fargate:** rolling deployment with `minimumHealthyPercent` and `maximumPercent`, or blue-green with CodeDeploy and two target groups.
- **Lambda:** alias + weighted routing on a version. Shift 5% → 50% → 100%. Rollback by moving the alias.
- **Health checks and draining:** readiness check must fail before shutdown; deregistration delay drains in-flight requests. Handle SIGTERM in the app.
- **Database migrations:** expand-contract (add column → deploy code that writes both → backfill → switch reads → drop old). Never run a breaking migration in the same deploy.
- **Config changes:** environment variables and secrets in task definitions/parameter store. A new revision picks up new values.
- **Rollback:** keep the previous image/AMI/version ready. One command or one click back. Test rollback in staging.
- **Deployment gates:** CloudWatch alarms (5xx rate, latency) can stop an automated deployment.

![Animated: Q9. How do you deploy with zero downtime in AWS?](images/anim-sec-21-10.svg)

---

## Q10. Scenario: the site is slow only in one region, or the load balancer shows 504s. How do you debug it in AWS?

**Answer structure:**
1. Check the ALB metrics first: request count, target response time, 5xx count, unhealthy hosts. 504 means the target did not answer in time, not that the ALB is broken.
2. Check target health and registration: are healthy hosts available in every AZ? Is one AZ unhealthy?
3. Compare metrics by AZ and instance. One bad AZ or one bad instance points to that resource.
4. Check app metrics and logs: CPU/memory saturation, DB latency, connection pool exhaustion, slow query logs. Look for a deploy or traffic change at the start time.
5. Check recent changes: deploys, security group rules, instance type, scaling events, DNS changes.
6. For region-only slowness: DNS resolution, CloudFront cache hit rate, cross-region DB calls, latency from that region to the origin.
7. Fix: scale out or replace unhealthy targets, roll back the deploy, raise the timeout only after finding the root cause.
8. Prevent: alarms on 5xx and p95 latency per AZ, synthetic checks from multiple regions, dashboards with AZ split, postmortem.

![Animated: Q10. Scenario: the site is slow only in one region, or the load balancer shows 504s. How d](images/anim-sec-21-11.svg)

---

## Q11. How do you plan backups and disaster recovery in AWS?

**Short answer:** Define RTO and RPO first. Use multi-AZ for high availability, cross-region backups for disasters, infrastructure as code to rebuild, and test restores on a schedule. A backup you never restored is not a backup.

**Deep dive:**
- RTO = allowed downtime, RPO = allowed data loss. They drive cost and the architecture.
- RDS: automated backups and point-in-time recovery. Copy snapshots to another region.
- S3: enable versioning, block public access, and replicate critical buckets to another region.
- Keep IaC (Terraform, CDK) in version control so you can rebuild in a new region or account.
- Store runbooks and access details outside the primary region. Test the access path.
- Run restore drills: restore a database to a scratch VPC and verify data and app.
- Protect backups from deletion (S3 Object Lock, separate account, MFA delete). Ransomware deletes both prod and backups.
- Measure actual restore time; fix the gaps you find.

![Animated: Q11. How do you plan backups and disaster recovery in AWS?](images/anim-sec-21-13.svg)

---

## Q12. What is the shared responsibility model in AWS?

**Short answer:** AWS secures the cloud: data centers, hardware, network, and the core services. You secure what runs in the cloud: IAM, data, app code, and OS patches on EC2. Managed services move more of the work to AWS.

**Easy example:**
- EC2: you patch the OS, secure the app, and set security groups.
- S3: AWS runs the storage. You set the bucket policy, encryption, and access.
- Lambda: AWS manages the OS and runtime. You manage code, IAM role, and inputs.

**Deep dive:**
- IAM, MFA, least privilege, and key rotation are always your job.
- A security group open to `0.0.0.0/0` is your misconfiguration, not an AWS bug.
- Shared controls include patch policy, configuration, and staff training.
- Public S3 buckets are a common breach cause. Block public access by default.
- Compliance is shared too: AWS provides certificates, and you prove your own controls.

![Animated: Q12. What is the shared responsibility model in AWS?](images/anim-sec-21-14.svg)

---

## Q13. What is the difference between a security group and a network ACL?

**Short answer:** A security group is a stateful firewall for an instance or network interface and has allow rules only. A network ACL is a stateless firewall for a subnet with allow and deny rules, checked in order.

**Easy example:**
- Security group on a web server: allow inbound `443` from `0.0.0.0/0`, allow outbound all. Return traffic is allowed automatically.
- Network ACL on the public subnet: allow `443` in. Because it is stateless, also allow ephemeral ports `1024-65535` outbound.

**Deep dive:**
- Security group rules can reference other security groups. A database can allow only the app's group.
- Network ACLs are stateless. Return traffic needs explicit rules in both directions.
- Network ACL rules are checked from the lowest number. The final `*` rule denies.
- Security group changes apply to existing connections quickly. Network ACLs are good for a quick subnet-wide block.
- The default network ACL allows all, and the default security group allows all outbound.
- Keep the design simple. Security groups cover most needs without extra NACL rules.

![Animated: Q13. What is the difference between a security group and a network ACL?](images/anim-sec-21-15.svg)

---

## Q14. What is the difference between an S3 bucket policy and an IAM policy?

**Short answer:** An IAM policy attaches to a user, role, or group in your account. A bucket policy attaches to the S3 bucket and says which principals can do what on that bucket. Both must allow access when a role in your account reads or writes the bucket.

**Easy example:** The bucket policy denies requests without TLS, and allows reads only from CloudFront. The app role's IAM policy allows `s3:GetObject` and `s3:PutObject` on `arn:aws:s3:::my-bucket/uploads/*`.

**Deep dive:**
- Everything is denied by default. An explicit deny always wins.
- A bucket policy can grant cross-account access. The other account still needs role trust and permissions.
- Use conditions like `aws:SourceVpce` or CloudFront origin access control.
- Block public access at the account and bucket level unless you really need a public bucket.
- Grant least privilege on key prefixes, not the whole bucket, when you can.
- Use IAM Access Analyzer to find policies that share too much.

![Animated: Q14. What is the difference between an S3 bucket policy and an IAM policy?](images/anim-sec-21-19.svg)

---

## Q15. What is a target group in AWS Elastic Load Balancing?

**Short answer:** A load balancer listener forwards requests to a target group. A target group is a set of targets (instances, IPs, or Lambda) with a port, protocol, and health check. Rules on the listener choose which target group gets the request.

**Easy example:** The ALB listener on 443 matches host `api.example.com` and forwards to target group `api-tg`. `api-tg` contains two ECS tasks on port 3000. Its health check is `GET /health` and expects `200`.

**Deep dive:**
- Blue-green deploys use two target groups and switch the listener rule.
- Weighted target groups give a simple canary: 90% to old, 10% to new.
- Targets fail health checks and are removed from rotation automatically.
- Set a deregistration delay so targets can finish in-flight requests.
- Use a separate target group per service and port.
- Check target health and unhealthy reasons in the console or CLI.

![Animated: Q15. What is a target group in AWS Elastic Load Balancing?](images/anim-sec-21-17.svg)

---

## Q16. What is an Auto Scaling Group (ASG)?

**Short answer:** An ASG keeps a chosen number of EC2 instances running across AZs and replaces unhealthy ones. You define a launch template, minimum, maximum, and desired count, plus scaling policies.

**Easy example:** An ASG has min 2, desired 2, max 10 across two AZs. Target tracking keeps average CPU near 60%. The ALB health check marks a failed instance unhealthy and the ASG launches a new one.

**Deep dive:**
- Set a minimum count for baseline traffic and quick recovery.
- Scale on CPU, latency, or queue depth. Add a warm-up period for new instances.
- Use a launch template version so changes are repeatable.
- Spread instances across Availability Zones.
- Lifecycle hooks let you bootstrap or drain an instance before it joins or leaves.
- Keep app state in a database or S3, not on the instance.
- Costs rise with max capacity. Set max and budget alerts on purpose.

![Animated: Q16. What is an Auto Scaling Group (ASG)?](images/anim-sec-21-18.svg)

---

## Quick revision: top 10 cloud/AWS questions

1. Region, AZ, edge locations; multi-AZ design
2. VPC: public/private subnets, IGW, NAT, security groups
3. EC2 vs ECS/Fargate vs Lambda
4. S3: private buckets, presigned URLs, lifecycle, encryption
5. RDS/Aurora vs DynamoDB
6. IAM roles, least privilege, OIDC for CI
7. ALB/CloudFront/Route 53/WAF/ACM
8. CloudWatch, CloudTrail, GuardDuty, Config
9. Cost control: tags, budgets, autoscaling, savings plans
10. Zero-downtime deploy and fast rollback

![Animated: Quick revision: top 10 cloud/AWS questions](images/anim-sec-21-12.svg)
