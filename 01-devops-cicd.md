# 1. DevOps and CI/CD

![CI/CD pipeline](images/cicd-pipeline.png)

**Animation** (it loops by itself): a pipeline run moves from commit to build, test, canary, and monitor.

![Animated: CI/CD pipeline from commit to production](images/anim-cicd-pipeline.svg)

---

## Easy example: From git push to production

**Short answer:** A small change passes a few automatic gates. Each gate must pass before the next one starts. If a gate fails, the pipeline stops and the old version stays live.

**Step-by-step flow:**
1. A developer pushes a commit to the main branch.
2. CI installs packages, runs lint, type checks, and unit tests.
3. CI builds a Docker image and pushes it to the registry.
4. The pipeline deploys the image to staging and runs smoke tests.
5. A canary sends 5% of traffic to the new version. The team watches errors and latency.
6. If all checks pass, 100% of traffic moves to the new version. If not, roll back fast.

```yaml
# .github/workflows/ci.yml (short version)
on: [push]
jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - run: npm ci
      - run: npm test
      - run: docker build -t app:${{ github.sha }} .
```

![Animated flow: git push, build, test, package, staging, canary, production](images/anim-easy-01.svg)

**Why it works:**
- Small changes are easy to test and fast to roll back.
- Every gate gives fast feedback before a user sees the change.
- A red gate stops the pipeline. The previous good version stays live.
- In an interview: "Build once, test every change, release gradually, and keep rollback simple."

![Animated: Easy example: From git push to production](images/anim-sec-01-13.svg)

---

## Q1. What is DevOps?

**Short answer:** DevOps is a culture and a set of practices that join development and operations. The goal is to deliver software fast and reliably. The main parts are automation, shared ownership, CI/CD, infrastructure as code, and monitoring.

**Deep dive:**
- It started because dev teams shipped fast and ops teams protected stability. The two goals fought each other.
- DevOps moves operations work left: developers own their service in production.
- Key practices: small frequent changes, automated pipelines, infrastructure as code, observability, blameless postmortems.
- It is not a job title, a team name, or one tool. Tools support the culture.

**What a senior answer adds:** Talk about feedback loops and reducing batch size. Small changes are easier to test, deploy, and roll back.

![Animated: Q1. What is DevOps?](images/anim-sec-01-1.svg)

---

## Q2. What is CI, continuous delivery, and continuous deployment?

**Short answer:**
- **CI (continuous integration):** every change is built and tested automatically when merged. The main branch stays healthy.
- **Continuous delivery:** every passing build is always ready to deploy. A person clicks the deploy button.
- **Continuous deployment:** every passing build goes to production automatically, with no person in the loop.

**Deep dive — a good pipeline:**
1. Lint and static analysis.
2. Unit tests.
3. Build the image or artifact once.
4. Integration tests against real dependencies (containers).
5. Security scan (dependencies, image).
6. Push artifact with a version tag (git SHA is best).
7. Deploy to staging automatically.
8. Deploy to production: automatic (continuous deployment) or with approval (continuous delivery).
9. Smoke test and automatic rollback on failure.

**Rules:**
- Build the artifact once. Promote the same artifact through environments. Do not rebuild per environment.
- The pipeline must be fast. Keep unit tests under a few minutes.
- A broken main branch is the top priority.
- Every pipeline run must be reproducible.

![Animated: Q2. What is CI, continuous delivery, and continuous deployment?](images/anim-sec-01-2.svg)

---

## Q3. Compare blue-green, canary, and rolling deployments.

| Strategy | How it works | Good for | Cost / Risk |
|----------|--------------|----------|-------------|
| Rolling | Replace instances in small batches | Normal releases | Two versions run during rollout; rollback takes time |
| Blue-green | Two full environments; switch all traffic at once | Big changes, easy instant rollback | Double infrastructure cost; DB schema changes are hard |
| Canary | Send 1–5% of traffic to the new version, watch metrics, then ramp up | Risky changes, high-traffic services | Needs good metrics and traffic splitting |

**Deep dive:**
- Rolling is the default in Kubernetes (`maxSurge`, `maxUnavailable`).
- Blue-green: when you switch, old in-flight sessions must be handled. Shared databases make rollback hard if the schema changed. Use backward-compatible migrations (expand and contract).
- Canary: define success metrics before you start (error rate, latency, business metrics). Keep the canary small and short. Automate the abort.
- Shadow / dark launch: copy production traffic to the new version but do not return its responses. Good for testing performance.
- Feature flags separate deployment from release. You can deploy dark code and turn it on later per user.

![Deployment strategies](images/deployment-strategies.png)

**Expand-and-contract migrations:**
1. Add the new column, keep old code working.
2. Deploy code that writes both, reads old.
3. Backfill data.
4. Switch reads to new.
5. Remove the old column later.

![Animated: Q3. Compare blue-green, canary, and rolling deployments.](images/anim-sec-01-3.svg)

---

## Q4. What is infrastructure as code?

**Short answer:** You define servers, networks, and cloud resources in files stored in Git. Tools apply the files to create the real infrastructure. This gives review, history, and repeatable environments.

**Deep dive:**
- **Declarative** (Terraform, CloudFormation): you describe the end state. The tool computes the steps.
- **Imperative** (scripts, Ansible tasks): you describe the steps.
- Terraform keeps a **state file** that maps code to real resources. Store it remotely with locking (S3 + DynamoDB, Terraform Cloud).
- `plan` shows changes before `apply`. Review plans in pull requests.
- Use modules for reuse. Use separate state per environment.
- Never edit resources by hand in the console. This causes drift between code and reality. Detect drift in CI.
- Secrets must not be in state files in plain text. Use a secret manager.

![Animated: Q4. What is infrastructure as code?](images/anim-sec-01-4.svg)

---

## Q5. What are SLI, SLO, SLA, and error budget?

**Short answer:**
- **SLI:** the measured number, for example request latency or error rate.
- **SLO:** the target for that number, for example 99.9% of requests succeed over 30 days.
- **SLA:** the contract with the customer, including penalties.
- **Error budget:** 100% minus the SLO. It is the allowed amount of failure.

**Deep dive:**
- Example SLI: % of HTTP requests with status not 5xx, measured at the load balancer.
- 99.9% over 30 days allows about 43 minutes of downtime.
- Use latency SLOs too: "95% of requests finish under 300 ms".
- When the error budget is spent, freeze risky releases and fix reliability.
- Alert on burn rate, not on a single spike. Fast burn (budget spent in hours) pages someone. Slow burn opens a ticket.
- Measure from the user's side when possible. Server-side metrics can miss network problems.

![Animated: Q5. What are SLI, SLO, SLA, and error budget?](images/anim-sec-01-5.svg)

---

## Q6. How do you manage secrets in a pipeline?

**Short answer:** Keep secrets out of Git and images. Store them in a secret manager. Inject them at runtime. Limit access and rotate them.

**Deep dive:**
- Options: HashiCorp Vault, AWS Secrets Manager, Azure Key Vault, GCP Secret Manager, GitHub Actions secrets, Kubernetes Secrets (encrypted at rest).
- CI should get short-lived credentials through OIDC, not long-lived keys.
- Mount secrets as files when possible. Environment variables can leak in error dumps and child processes.
- Restrict with RBAC. Audit who reads what.
- Scan repositories for leaked secrets (gitleaks, trufflehog).
- Plan for rotation: the app must reload secrets without a restart, or accept a restart.

![Animated: Q6. How do you manage secrets in a pipeline?](images/anim-sec-01-6.svg)

---

## Q7. What is a blameless postmortem?

**Short answer:** A document written after an incident. It explains what happened and how to prevent it, without blaming people.

**Deep dive — sections:**
- Summary and impact (users affected, duration, data loss).
- Timeline with timestamps.
- Root cause and contributing factors. Usually several factors, not one.
- What went well (detection, response, communication).
- Action items with owners and due dates. Each item is a real ticket.
- Share it with the team. Track the action items.

**Senior point:** Ask "why did the system allow this mistake?" not "who made the mistake?" Human error is a symptom, not a root cause. Add guards: validation, automated checks, safe defaults.

![Animated: Q7. What is a blameless postmortem?](images/anim-sec-01-7.svg)

---

## Q8. Describe common branching and release models.

**Short answer:** Trunk-based development uses short-lived branches merged into main several times a day, with feature flags for unfinished work. Git Flow uses long-lived develop and release branches and is heavier.

**Deep dive:**
- Trunk-based + feature flags fits CI/CD best. Less merge pain.
- Git Flow fits scheduled releases of packaged software. It slows continuous deployment.
- Pull requests: small, focused, reviewed fast. Protect main: require reviews and passing checks.
- Release versioning: semantic versioning (MAJOR.MINOR.PATCH) for libraries. Git SHA for container images.
- Hotfix: branch from the release tag, fix, deploy, then merge back to main.

![Animated: Q8. Describe common branching and release models.](images/anim-sec-01-8.svg)

---

## Q9. How do you define "done" for a production change?

**Checklist:**
- Code reviewed and tests pass.
- Config and secrets are in place for every environment.
- Monitoring and alerts exist for the new behavior.
- Rollback plan exists and is tested.
- Database migrations are backward compatible.
- Runbook updated if operations change.
- Logs are useful and do not leak private data.

![Animated: Q9. How do you define "done" for a production change?](images/anim-sec-01-9.svg)

---

## Extra question 1: What is a feature flag, and how does it help releases?

**Short answer:** A feature flag is a runtime switch that turns a feature on or off without a new deploy. It lets you ship code dark, enable it for a few users, and roll back by flipping the switch.

**Easy example:**
```js
if (flags.isEnabled("new_checkout", user.id)) {
  return newCheckout(cart);
}
return oldCheckout(cart);
```

**Deep dive:**
- A deploy puts code on servers. A release lets users see it. Flags separate the two.
- Enable for 1%, then 10%, then 100%. Watch error rate and latency between steps.
- Keep flags for a short time. Delete the old branch and the flag after full rollout. Old flags become flag debt.
- Set a safe default if the flag service is slow or down.
- A kill switch for a risky feature is a simple, strong use of flags.
- Do not use flags for permissions, secrets, or long-term configuration.

![Animated: Extra question 1: What is a feature flag, and how does it help releases?](images/anim-sec-01-11.svg)

---

## Extra question 2: What is GitOps, and how does it work?

**Short answer:** GitOps keeps the desired state of apps and infrastructure in a Git repo. An agent inside the cluster, like Argo CD or Flux, watches the repo and applies changes. Git is the source of truth, and rollback is a revert.

**Easy example:** Change `replicas: 3` to `replicas: 5` in a YAML file, open a PR, and merge. The agent sees the commit and scales the Deployment. To undo, revert the commit.

**Deep dive:**
- CI builds and pushes the image. The GitOps agent syncs the manifests. Keep the two jobs separate.
- Drift detection shows or reverts manual changes, like `kubectl edit` done outside Git.
- In the pull model, the cluster pulls from Git. CI does not need cluster credentials.
- Do not store plain secrets in Git. Use Sealed Secrets, SOPS, or External Secrets.
- PR review gives approval and an audit trail for every infrastructure change.
- Watch sync and health separately. `Synced` does not always mean `Healthy`.

![Animated: Extra question 2: What is GitOps, and how does it work?](images/anim-sec-01-12.svg)

---

## Extra question 3: What is the difference between rollback and roll-forward?

**Short answer:** Rollback returns to the last known good version. Roll-forward fixes the problem and ships a new version. Rollback is faster during an incident. Roll-forward fits small bugs when the database already changed.

**Easy example:** Deploy v42 breaks login. Roll back to v41 now. Fix the bug in a branch, then deploy v43 later. If a migration added a required column and old code cannot write to it, roll forward with a fix instead.

**Deep dive:**
- A safe rollback needs the old artifact in the registry and backward-compatible database changes.
- A roll-forward needs a fast fix path and a tested pipeline. A slow fix makes the outage longer.
- Choose by severity and data changes, not by habit.
- A feature flag can act like a rollback for code behind it, without a new deploy.
- Practice both rollback and roll-forward in a game day.

![Animated: Extra question 3: What is the difference between rollback and roll-forward?](images/anim-sec-01-16.svg)

---

## Extra question 4: What does "build once, deploy many" mean?

**Short answer:** Build the image or package one time for each commit. Then promote the exact same artifact from staging to production. Do not build a new artifact for each environment.

**Easy example:** CI builds `app:1.4.0` and pushes it to the registry. Staging pulls `app:1.4.0`. Production pulls the same image digest. Environment values like database URL come from config at runtime.

**Deep dive:**
- The bytes you tested are the bytes you ship. Rebuilding for production can include different dependencies or base images.
- Tag images with the commit SHA. Avoid `latest`, because it moves.
- Deploy by image digest when you need exact repeatability.
- Keep environment config outside the artifact. Inject it at deploy time.
- Sign images or generate an SBOM if your team needs supply-chain checks.

![Animated: Extra question 4: What does "build once, deploy many" mean?](images/anim-sec-01-14.svg)

---

## Extra question 5: How do you keep a CI pipeline fast?

**Short answer:** Cache dependencies, run independent jobs in parallel, run the cheapest checks first, and keep the time to feedback short. A slow pipeline gets bypassed by developers.

**Easy example:** Run lint and unit tests in parallel. Cache `node_modules` or pip downloads between runs. Run the full end-to-end suite only on pull requests or before merge, not on every save.

**Deep dive:**
- Order stages from fast to slow: lint, unit test, build, integration, e2e.
- Fail fast. Stop the run as soon as a cheap check fails.
- Cache on lockfile hash. Use cache restore and save steps carefully.
- Split slow test suites across parallel runners.
- Measure stage times and pipeline p95. Track the feedback time as a team metric.
- Flaky tests make people rerun or skip. Fix them.

![Animated: Extra question 5: How do you keep a CI pipeline fast?](images/anim-sec-01-15.svg)

---

## Scenario question

**"Our deploys cause a short spike in 500 errors every time. How do you fix it?"**

A good answer:
1. Cause is likely rolling updates that send traffic before the app is ready, or old pods receiving in-flight requests.
2. Add a readiness probe so traffic reaches a pod only when it is ready.
3. Add a `preStop` sleep and handle SIGTERM: stop accepting new requests, finish in-flight ones, then exit.
4. Set `minReadySeconds` and a PodDisruptionBudget.
5. Check that the app connects to dependencies at startup before it reports ready.
6. Verify with a canary and watch 5xx rate during deploy.

![Animated: Scenario question](images/anim-sec-01-10.svg)
