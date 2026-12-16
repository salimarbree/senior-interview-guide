# ১. DevOps ও CI/CD

![CI/CD Pipeline](../images/cicd-pipeline.png)

## প্রশ্ন ১. DevOps কী?

**ছোট উত্তর:** DevOps হলো একটি culture ও practice, যা development ও operations টিমকে একসাথে কাজ করায়। লক্ষ্য হলো দ্রুত ও নির্ভরযোগ্যভাবে software deliver করা। মূল অংশ: automation, shared ownership, CI/CD, infrastructure as code, monitoring।

**বিস্তারিত:**
- আগে dev টিম দ্রুত feature দিত, ops টিম stability রাখত। দুই লক্ষ্য পরস্পরবিরোধী ছিল।
- DevOps ops-এর কাজ "বামে" নিয়ে আসে: developer নিজের service প্রোডাকশনে চালানোর দায়িত্ব নেয়।
- মূল practice: ছোট ছোট পরিবর্তন, automated pipeline, infrastructure as code, observability, blameless postmortem।
- DevOps কোনো job title বা একটি tool নয়। Tool শুধু culture-কে সাহায্য করে।

**সিনিয়র উত্তর:** ছোট batch size ও দ্রুত feedback loop-এর কথা বলুন। ছোট পরিবর্তন test, deploy ও rollback করা সহজ।

---

## প্রশ্ন ২. CI, Continuous Delivery ও Continuous Deployment-এর পার্থক্য?

**ছোট উত্তর:**
- **CI (Continuous Integration):** প্রতিটি পরিবর্তন merge হলে স্বয়ংক্রিয়ভাবে build ও test হয়। Main branch সবসময় ভালো থাকে।
- **Continuous Delivery:** প্রতিটি passing build সবসময় deploy করার জন্য প্রস্তুত। Production-এ পাঠাতে একজন মানুষ click করে।
- **Continuous Deployment:** প্রতিটি passing build স্বয়ংক্রিয়ভাবে production-এ যায়। কোনো মানুষের অনুমোদন লাগে না।

**একটি ভালো pipeline:**
1. Lint ও static analysis
2. Unit test
3. Image বা artifact একবার build করুন
4. Container দিয়ে integration test
5. Security scan (dependency ও image)
6. Version tag সহ artifact push (git SHA সবচেয়ে ভালো)
7. Staging-এ স্বয়ংক্রিয় deploy
8. Production deploy: auto (continuous deployment) বা approval সহ (continuous delivery)
9. Smoke test, fail হলে auto rollback

**নিয়ম:**
- Artifact একবার build করে সব environment-এ একই artifact promote করুন। Environment অনুযায়ী আবার build করবেন না।
- Pipeline দ্রুত হতে হবে। Unit test কয়েক মিনিটের মধ্যে শেষ হবে।
- Main branch ভাঙলে সেটাই সবচেয়ে বড় অগ্রাধিকার।
- প্রতিটি pipeline run reproducible হতে হবে।

---

## প্রশ্ন ৩. Rolling, Blue-Green ও Canary deployment-এর তুলনা?

| Strategy | কীভাবে কাজ করে | কখন ভালো | খরচ / ঝুঁকি |
|----------|----------------|-----------|--------------|
| Rolling | ছোট batch-এ পুরোনো instance নতুন দিয়ে বদলায় | সাধারণ release | Rollout চলাকালীন দুই version একসাথে চলে; rollback সময় নেয় |
| Blue-Green | দুইটি পূর্ণ environment; একবারে সব traffic switch | বড় পরিবর্তন, তাৎক্ষণিক rollback | দ্বিগুণ infrastructure খরচ; DB schema পরিবর্তন কঠিন |
| Canary | ১–৫% traffic নতুন version-এ পাঠান, metric দেখুন, তারপর বাড়ান | ঝুঁকিপূর্ণ পরিবর্তন, বেশি traffic | ভালো metric ও traffic split দরকার |

![Deployment strategies](../images/deployment-strategies.png)

**বিস্তারিত:**
- Rolling হলো Kubernetes-এর ডিফল্ট (`maxSurge`, `maxUnavailable` দিয়ে নিয়ন্ত্রণ)।
- Blue-Green-এ switch করার সময় পুরোনো session-এর দিকে খেয়াল রাখতে হবে। Database শেয়ার করলে schema পরিবর্তন rollback কঠিন করে। তাই backward-compatible migration ব্যবহার করুন।
- Canary শুরুর আগেই success metric ঠিক করুন: error rate, latency, business metric। Canary ছোট ও অল্প সময়ের জন্য রাখুন। খারাপ metric হলে automatic abort রাখুন।
- **Shadow / dark launch:** নতুন version-এ production traffic কপি করুন, কিন্তু response ফেরত দেবেন না। Performance test-এর জন্য ভালো।
- **Feature flag:** deployment ও release আলাদা করে। Code deploy করে পরে flag দিয়ে user অনুযায়ী চালু করুন।

**Expand-and-contract migration:**
1. নতুন column যোগ করুন, পুরোনো code কাজ করবে।
2. Dual-write করা code deploy করুন।
3. পুরোনো data নতুন column-এ backfill করুন।
4. Read নতুন column-এ নিন।
5. পরে পুরোনো column মুছুন।

---

## প্রশ্ন ৪. Infrastructure as Code (IaC) কী?

**ছোট উত্তর:** Server, network ও cloud resource-কে file-এ লিখে Git-এ রাখা। Tool সেই file দেখে আসল infrastructure তৈরি করে। ফলে review, history ও একই environment বারবার তৈরি করা যায়।

**বিস্তারিত:**
- **Declarative** (Terraform, CloudFormation): আপনি শেষ অবস্থা লিখবেন, tool ধাপগুলো হিসাব করে।
- **Imperative** (script, Ansible task): আপনি ধাপ লিখবেন।
- Terraform একটি **state file** রাখে, যা code-এর সাথে আসল resource মেলায়। State remote storage-এ রাখুন, locking সহ (যেমন S3 + DynamoDB, Terraform Cloud)।
- `plan` আগে পরিবর্তন দেখায়, `apply` প্রয়োগ করে। Pull request-এ plan review করুন।
- Module দিয়ে reuse করুন। প্রতিটি environment-এর আলাদা state রাখুন।
- Console-এ হাতে resource বদলাবেন না। তাহলে code ও বাস্তবতার মধ্যে drift হয়। CI-তে drift check করুন।
- Secret কখনো state file-এ plain text-এ রাখবেন না। Secret manager ব্যবহার করুন।

---

## প্রশ্ন ৫. SLI, SLO, SLA ও Error Budget কী?

**ছোট উত্তর:**
- **SLI:** মাপা সংখ্যা, যেমন request latency বা error rate।
- **SLO:** সেই সংখ্যার লক্ষ্য, যেমন ৩০ দিনে ৯৯.৯% request সফল হবে।
- **SLA:** গ্রাহকের সাথে চুক্তি, ভাঙলে জরিমানা আছে।
- **Error Budget:** ১০০% থেকে SLO বাদ দিলে যা থাকে। অর্থাৎ কতটুকু fail করা অনুমোদিত।

**বিস্তারিত:**
- SLI উদাহরণ: কত % HTTP request-এর status 5xx নয়, load balancer-এ মাপা।
- ৩০ দিনে ৯৯.৯% মানে প্রায় ৪৩ মিনিট downtime অনুমোদিত।
- Latency SLO-ও ব্যবহার করুন: "৯৫% request ৩০০ ms-এর মধ্যে শেষ".
- Error budget শেষ হলে ঝুঁকিপূর্ণ release থামিয়ে reliability ঠিক করুন।
- একবারের spike-এ alert দেবেন না; **burn rate**-এ alert দিন। দ্রুত burn (কয়েক ঘণ্টায় budget শেষ) হলে কাউকে page করুন। ধীর burn হলে ticket খুলুন।
- সম্ভব হলে user-এর দিক থেকে মাপুন। শুধু server metric network সমস্যা ধরতে পারে না।

---

## প্রশ্ন ৬. Pipeline-এ secret কীভাবে manage করবেন?

**ছোট উত্তর:** Secret Git বা image-এ রাখবেন না। Secret manager-এ রাখুন। Runtime-এ inject করুন। Access সীমিত রাখুন ও নিয়মিত rotate করুন।

**বিস্তারিত:**
- বিকল্প: HashiCorp Vault, AWS Secrets Manager, Azure Key Vault, GCP Secret Manager, GitHub Actions secret, Kubernetes Secret (at rest encrypted)।
- CI দীর্ঘদিনের key নয়, OIDC দিয়ে short-lived credential নিক।
- সম্ভব হলে secret file হিসেবে mount করুন। Environment variable error log বা child process-এ leak হতে পারে।
- RBAC দিয়ে access সীমিত করুন। কে কোন secret পড়ল তার audit রাখুন।
- Repository-এ leak হওয়া secret খুঁজতে গিটহাবে gitleaks বা trufflehog চালান।
- Rotation-এর পরিকল্পনা করুন: app restart ছাড়াই secret reload করবে, বা restart মেনে নেবে।

---

## প্রশ্ন ৭. Blameless Postmortem কী?

**ছোট উত্তর:** ঘটনার পরে লেখা document, যা ব্যাখ্যা করে কী হয়েছে এবং কীভাবে আবার হবে না। কারো দোষ দেওয়া হয় না।

**অংশগুলো:**
- সারসংক্ষেপ ও প্রভাব (কত user, কত সময়, data loss আছে কি)
- Timestamp সহ timeline
- Root cause ও contributing factor — সাধারণত একটি নয়, কয়েকটি কারণ থাকে
- কী ভালো হয়েছে (detection, response, communication)
- Action item, owner ও deadline সহ। প্রতিটি item আসল ticket হবে
- পুরো টিমের সাথে শেয়ার করুন ও action item track করুন

**সিনিয়র পয়েন্ট:** "সিস্টেম কীভাবে এই ভুলের সুযোগ দিল?" প্রশ্ন করুন, "কে ভুল করল?" নয়। Human error রোগের উপসর্গ, root cause নয়। Guard যোগ করুন: validation, স্বয়ংক্রিয় check, নিরাপদ default।

---

## প্রশ্ন ৮. সাধারণ branching ও release model কী কী?

- **Trunk-based development:** ছোট branch, দিনে কয়েকবার main-এ merge। অসম্পূর্ণ কাজ feature flag-এর পিছনে। CI/CD-এর জন্য সবচেয়ে ভালো।
- **Git Flow:** দীর্ঘদিনের `develop` ও `release` branch। নির্দিষ্ট schedule-এ release হলে ভালো, continuous deployment ধীর করে।
- Pull request ছোট ও focused রাখুন, দ্রুত review করুন। Main protect করুন: review ও passing check বাধ্যতামূলক।
- Library-তে semantic versioning (MAJOR.MINOR.PATCH)। Container image-এ git SHA।
- Hotfix: release tag থেকে branch নিন, ঠিক করুন, deploy করুন, তারপর main-এ merge করুন।

---

## প্রশ্ন ৯. Production পরিবর্তনের "Done" মানে কী?

- Code review হয়েছে এবং test pass করেছে।
- সব environment-এর config ও secret তৈরি আছে।
- নতুন behavior-এর জন্য monitoring ও alert আছে।
- Rollback plan আছে এবং test করা হয়েছে।
- Database migration backward compatible।
- Operation বদলালে runbook update করা হয়েছে।
- Log কাজের উপযোগী এবং private data leak করে না।

---

## Scenario প্রশ্ন

**"প্রতিবার deploy করলে অল্প সময়ের জন্য 500 error বাড়ে। কীভাবে ঠিক করবেন?"**

ভালো উত্তর:
1. সম্ভাব্য কারণ: readiness ছাড়াই নতুন pod traffic পাচ্ছে, বা পুরোনো pod-এ in-flight request আছে।
2. Readiness probe যোগ করুন, যাতে pod প্রস্তুত হলে তবেই traffic পায়।
3. `preStop` sleep দিন এবং SIGTERM handle করুন: নতুন request নেওয়া বন্ধ করুন, চলমান কাজ শেষ করে exit করুন।
4. `minReadySeconds` ও PodDisruptionBudget সেট করুন।
5. App startup-এ dependency-তে connect হওয়ার পরেই ready বলুক।
6. Canary দিয়ে deploy করে 5xx rate দেখে যাচাই করুন।
