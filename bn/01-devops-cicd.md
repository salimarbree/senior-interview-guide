# ১. DevOps ও CI/CD

![CI/CD Pipeline](../images/cicd-pipeline.png)

## সহজ উদাহরণ: git push থেকে প্রোডাকশন

**ছোট উত্তর:** একটি ছোট পরিবর্তন কয়েকটি স্বয়ংক্রিয় ধাপ পেরিয়ে প্রোডাকশনে যায়। কোনো ধাপ ব্যর্থ হলে পাইপলাইন থেমে যায় এবং পুরোনো ভার্সন চালু থাকে।

**ধাপে ধাপে:**
1. ডেভেলপার মেইন ব্রাঞ্চে কোড পুশ করে।
2. CI লিন্ট, টাইপ চেক ও ইউনিট টেস্ট চালায়।
3. একটি Docker ইমেজ তৈরি হয়ে রেজিস্ট্রিতে যায়।
4. স্টেজিংয়ে ডিপ্লয় হয়ে স্মোক টেস্ট চলে।
5. ৫% ট্রাফিক ক্যানারিতে যায়; এরর ও লেটেন্সি দেখা হয়।
6. সব ঠিক থাকলে ১০০% ট্রাফিক যায়, নাহলে দ্রুত রোলব্যাক।

![চলমান ফ্লো: পুশ থেকে প্রোডাকশন পর্যন্ত CI/CD ধাপ](../images/anim-bn-01.svg)

**কী হচ্ছে:** কোড পুশ করার পর থেকে টেস্ট, বিল্ড, ডিপ্লয়—সব কাজ মানুষের বদলে পাইপলাইন করছে।

**কেন হচ্ছে:** প্রতিটি ধাপ আগের ধাপের ভুল ধরার ফাঁদ। ছোট পরিবর্তন হলে ভুল ধরা সহজ এবং রোলব্যাক দ্রুত হয়।

**ইন্টারভিউ টিপ:** বলুন, "একবার বিল্ড করা আর্টিফ্যাক্টই সব এনভায়রনমেন্টে যায়, আর প্রতিটি ধাপে স্বয়ংক্রিয় যাচাই আছে।"

![অ্যানিমেশন: সহজ উদাহরণ: git push থেকে প্রোডাকশন](../images/anim-bn-sec-01-1.svg)

---

## প্রশ্ন ১. DevOps কী?

**ছোট উত্তর:** DevOps হলো একটি culture ও practice, যা development ও operations টিমকে একসাথে কাজ করায়। লক্ষ্য হলো দ্রুত ও নির্ভরযোগ্যভাবে software deliver করা। মূল অংশ: automation, shared ownership, CI/CD, infrastructure as code, monitoring।

**বিস্তারিত:**
- আগে dev টিম দ্রুত feature দিত, ops টিম stability রাখত। দুই লক্ষ্য পরস্পরবিরোধী ছিল।
- DevOps ops-এর কাজ "বামে" নিয়ে আসে: developer নিজের service প্রোডাকশনে চালানোর দায়িত্ব নেয়।
- মূল practice: ছোট ছোট পরিবর্তন, automated pipeline, infrastructure as code, observability, blameless postmortem।
- DevOps কোনো job title বা একটি tool নয়। Tool শুধু culture-কে সাহায্য করে।

**সিনিয়র উত্তর:** ছোট batch size ও দ্রুত feedback loop-এর কথা বলুন। ছোট পরিবর্তন test, deploy ও rollback করা সহজ।

![অ্যানিমেশন: প্রশ্ন ১. DevOps কী?](../images/anim-bn-sec-01-2.svg)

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

![অ্যানিমেশন: প্রশ্ন ২. CI, Continuous Delivery ও Continuous Deployment-এর পার্থক্য?](../images/anim-bn-sec-01-3.svg)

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

![অ্যানিমেশন: প্রশ্ন ৩. Rolling, Blue-Green ও Canary deployment-এর তুলনা?](../images/anim-bn-sec-01-4.svg)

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

![অ্যানিমেশন: প্রশ্ন ৪. Infrastructure as Code (IaC) কী?](../images/anim-bn-sec-01-5.svg)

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

![অ্যানিমেশন: প্রশ্ন ৫. SLI, SLO, SLA ও Error Budget কী?](../images/anim-bn-sec-01-6.svg)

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

![অ্যানিমেশন: প্রশ্ন ৬. Pipeline-এ secret কীভাবে manage করবেন?](../images/anim-bn-sec-01-7.svg)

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

![অ্যানিমেশন: প্রশ্ন ৭. Blameless Postmortem কী?](../images/anim-bn-sec-01-8.svg)

---

## প্রশ্ন ৮. সাধারণ branching ও release model কী কী?

- **Trunk-based development:** ছোট branch, দিনে কয়েকবার main-এ merge। অসম্পূর্ণ কাজ feature flag-এর পিছনে। CI/CD-এর জন্য সবচেয়ে ভালো।
- **Git Flow:** দীর্ঘদিনের `develop` ও `release` branch। নির্দিষ্ট schedule-এ release হলে ভালো, continuous deployment ধীর করে।
- Pull request ছোট ও focused রাখুন, দ্রুত review করুন। Main protect করুন: review ও passing check বাধ্যতামূলক।
- Library-তে semantic versioning (MAJOR.MINOR.PATCH)। Container image-এ git SHA।
- Hotfix: release tag থেকে branch নিন, ঠিক করুন, deploy করুন, তারপর main-এ merge করুন।

![অ্যানিমেশন: প্রশ্ন ৮. সাধারণ branching ও release model কী কী?](../images/anim-bn-sec-01-9.svg)

---

## প্রশ্ন ৯. Production পরিবর্তনের "Done" মানে কী?

- Code review হয়েছে এবং test pass করেছে।
- সব environment-এর config ও secret তৈরি আছে।
- নতুন behavior-এর জন্য monitoring ও alert আছে।
- Rollback plan আছে এবং test করা হয়েছে।
- Database migration backward compatible।
- Operation বদলালে runbook update করা হয়েছে।
- Log কাজের উপযোগী এবং private data leak করে না।

![অ্যানিমেশন: প্রশ্ন ৯. Production পরিবর্তনের "Done" মানে কী?](../images/anim-bn-sec-01-10.svg)

---

## অতিরিক্ত প্রশ্ন ১: Feature flag কী, আর release-এ এটা কীভাবে সাহায্য করে?

**ছোট উত্তর:** Feature flag হলো কোডের ভেতরে একটা সুইচ, যা দিয়ে নতুন feature কখনো চালু বা বন্ধ করা যায়। এতে কোড deploy করা আর feature চালু করা আলাদা কাজ হয়ে যায়।

**উদাহরণ:**
```python
if flags.is_enabled("new_checkout", user):
    return new_checkout()
return old_checkout()
```

**বিস্তারিত:**
- Deploy মানে কোড production-এ পাঠানো। Release মানে user-এর জন্য চালু করা। Flag এই দুটো আলাদা করে।
- Canary বা percentage rollout, A/B test, আর emergency kill switch হিসেবে flag ব্যবহার করা যায়।
- পুরোনো flag দীর্ঘদিন রাখবেন না। কাজ শেষ হলে flag আর পুরোনো কোড মুছে দিন।
- Flag চালু ও বন্ধ দুই অবস্থাতেই test করুন।
- Flag service (LaunchDarkly, Unleash) অথবা DB/config থেকে flag পড়ুন। Service বন্ধ হলে নিরাপদ default দিন।
- Flag service-এ user data দিয়ে targeting করলে privacy ও permission মাথায় রাখুন।

**সিনিয়র পয়েন্ট:** Flag-এর নাম ছোট ও পরিষ্কার রাখুন। প্রতিটি flag-এর owner আর expiry তারিখ ঠিক করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Feature flag কী, আর release-এ এটা কীভাবে সাহায্য করে?](../images/anim-bn-sec-01-11.svg)

---

## অতিরিক্ত প্রশ্ন ২: GitOps কী, আর কীভাবে কাজ করে?

**ছোট উত্তর:** GitOps-এ Git-ই source of truth। App ও cluster-এর চাওয়া state Git repo-তে থাকে। Argo CD বা Flux-এর মতো tool Git দেখে পরিবর্তন নিজে apply করে।

**উদাহরণ:**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  template:
    spec:
      containers:
        - name: api
          image: registry.example.com/api:abc1234
```

**বিস্তারিত:**
- Pull-based: agent cluster-এর ভেতরে চলে আর Git থেকে state পড়ে। CI-কে cluster credential দিতে হয় না।
- প্রতিটি পরিবর্তন PR দিয়ে হয়। Review, audit আর rollback মানে `git revert`।
- কেউ `kubectl edit` করলে Git-এর সাথে drift হয়। Agent আবার Git-এর state ঠিক করে দেয়।
- Secret plaintext Git-তে রাখবেন না। Sealed Secrets বা SOPS ব্যবহার করুন।
- CI শুধু image বানিয়ে নতুন tag update করে। Deploy করে না।
- Rollback দ্রুত হয়, কিন্তু database migration আলাদা করে সামলাতে হবে।

**সিনিয়র পয়েন্ট:** GitOps continuous delivery-র জন্য। এটি CI-র বিকল্প নয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: GitOps কী, আর কীভাবে কাজ করে?](../images/anim-bn-sec-01-12.svg)

---

## অতিরিক্ত প্রশ্ন ৩: Rollback আর roll-forward-এর পার্থক্য কী?

**ছোট উত্তর:** Rollback পুরোনো version-এ ফিরে যাওয়া। Roll-forward সমস্যা থাকা নতুন version ঠিক করে আবার deploy করা। Incident-এর সময় আগের version নিরাপদ থাকলে rollback প্রথম পছন্দ।

**বিস্তারিত:**
- Rollback দ্রুত symptom থামায়। Root cause পরে ঠিক করা হয়।
- DB migration বা data change backward compatible না হলে rollback কঠিন। তখন roll-forward সহজ হতে পারে।
- Rollback-এর জন্য schema compatibility লাগে: পুরোনো code নতুন DB-তে চলতে হবে (expand-contract পদ্ধতি)।
- আগেই ঠিক করুন কোন পরিস্থিতিতে কোনটা করবেন, আর কে সিদ্ধান্ত নেবে।
- Rollback-ও একটা deploy। Pipeline ও test দিয়ে সেটা যাচাই করুন।
- Postmortem-এ action item দিন, যাতে পরে আবার rollback লাগে না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: Rollback আর roll-forward-এর পার্থক্য কী?](../images/anim-bn-sec-01-13.svg)

---

## অতিরিক্ত প্রশ্ন ৪: "Build once, deploy many" মানে কী?

**ছোট উত্তর:** একটি artifact (binary বা image) একবার বানান। তারপর staging ও production-এ সেই একই artifact পাঠান। Environment অনুযায়ী আবার build করবেন না।

**উদাহরণ:**
```bash
docker build -t registry.example.com/api:abc1234 .
docker push registry.example.com/api:abc1234
# সব environment-এ এই একই tag/digest ব্যবহার করুন
```

**বিস্তারিত:**
- Image tag-এ git SHA দিন, timestamp নয়।
- Config environment থেকে inject করুন, code-এ লিখবেন না।
- যে artifact test হয়েছে, production-এও সেটাই যায়। এতে confidence বাড়ে।
- Build-এর পর artifact registry-তে digest সহ রাখুন। Deploy-এ digest pin করুন।
- `latest` tag ব্যবহার করবেন না। Rollback আর audit কঠিন হয়।
- Library-র জন্য versioned package publish করুন। App-এর জন্য image digest ব্যবহার করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: "Build once, deploy many" মানে কী?](../images/anim-bn-sec-01-14.svg)

---

## অতিরিক্ত প্রশ্ন ৫: CI pipeline দ্রুত কীভাবে রাখবেন?

**ছোট উত্তর:** CI ধীর হলে developer কম push করে আর feedback দেরিতে পায়। লক্ষ্য রাখুন unit test কয়েক মিনিটে শেষ হবে। Parallel job, cache, আর শুধু বদলানো কাজ চালিয়ে গতি বাড়ান।

**বিস্তারিত:**
- Dependency cache ব্যবহার করুন (`actions/cache`, npm/pip/uv cache)।
- Job parallel করুন। বড় test suite কয়েক ভাগে ভাগ করুন।
- শুধু বদলানো path-এর job চালান (path filter)। Monorepo-তে affected project খুঁজে নিন।
- ধীর test খুঁজে বের করে ঠিক করুন। Flaky test আলাদা করে quarantine করুন।
- বড় integration ও e2e test merge-এর পরে বা nightly চালান।
- Container layer cache আর registry cache ব্যবহার করুন।
- Pipeline-এর সময় মাপুন। PR-এর জন্য target দিন, যেমন ৫–১০ মিনিট।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: CI pipeline দ্রুত কীভাবে রাখবেন?](../images/anim-bn-sec-01-15.svg)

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

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-01-16.svg)
