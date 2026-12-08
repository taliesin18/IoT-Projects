# DevOps Daily — Design

Date: 2026-12-07 · Status: awaiting user approval

## Intent and why

A free, offline Android study app for one person: an IT professional who wants to become a professional DevOps engineer and pass DevOps interviews. Paid apps (DevMaxx, CoddyKit Pro, KodeKloud) gate most content; this app gives daily, bite-size, **source-grounded** practice from foundations to senior-level topics, with a personal notebook for review before interviews.

Starting point: the web prototype "DevOps Daily Trainer" (daily question, roadmap, spaced repetition, library, trends), one self-contained HTML file. It will be copied into the repo as `docs/prototype/index.html` for reference; reuse its logic, styles and library data.

## Goals

- Daily habit loop: question of the day, streak, XP, levels.
- Curriculum covering the 17-topic map below; each subtopic has a short lesson and interview-style questions.
- Every lesson and question cites a source that a separate agent has verified.
- Spaced-repetition practice by topic.
- Per-lesson notes plus auto-saved missed questions, browsable as a Notebook and exportable as Markdown.
- Installable APK on the user's Android phone.
- Easy to update: content is data files, not code.

## Non-goals

- No accounts, backend, sync or cloud services.
- No in-app AI tutor (maybe later; would need an API key).
- No iOS build.
- No hands-on labs inside the app (link out to free labs instead).

## Anti-goals (failure even if it works)

- Teaching something wrong or outdated. Unsourced or unverified content must not ship.
- Anything that costs money to run or use.
- Bloat: frameworks, state libraries or build steps the app doesn't need (Ponytail rules).
- Losing the user's notes or progress without a way to back them up.

## Constraints

- Mirror the user's robocode setup: Vite + plain JavaScript + Capacitor 8 (Android), `node --test`, minSdk 24, target/compile SDK 36, Gradle 8.14, Java 21.
- Project folder: `C:\work\local\IoT-Projects\dev-ops-daily`.
- Works fully offline after install.
- Cloud content is AWS-first; name the Azure equivalent where useful.
- Agent rules live in `AGENTS.md` (with `CLAUDE.md` pointing to it) and include the Ponytail ruleset.

## Approaches considered

1. **Vite + Capacitor (chosen).** Reuses the prototype and the user's robocode toolchain; content in JSON; fastest to change. Trade-off: WebView UI instead of native widgets.
2. Native Kotlin + Jetpack Compose. More native feel; but a full rewrite in an unfamiliar stack and slower to update. Rejected: the user's rule was "pick 2 only if it's easier to update", and it isn't.
3. Option 1 + FastAPI backend. Only useful for sync or an AI tutor; adds hosting and cost. Rejected for now.

## Decisions

### App structure (tabs)

Today · Roadmap · Practice · Notebook · Library. (Trends moves into Library as a section.)

- **Today:** question of the day (deterministic per date), streak/XP/level header, pipeline progress per tier, next lesson, review-queue count.
- **Roadmap:** 17 topics, each expandable to subtopics. A subtopic opens a **lesson screen**: lesson text, key points, source links, "My notes" box, "Practice this subtopic", "Mark learned".
- **Practice:** spaced repetition (Leitner boxes; intervals 1, 3, 7, 14, 30 days; a miss returns tomorrow), filterable by topic. Question types: multiple choice and scenario ("pod is Pending, what do you check first?") with a written model answer: the user thinks of their answer, taps Reveal, then marks themselves "Got it" or "Missed it" (builder's call). "Missed it" counts as a miss for scheduling and saves to the Notebook.
- **Notebook:** all notes and missed questions, grouped by topic, searchable, newest first. Export → one Markdown file via the Android share sheet.
- **Library:** free whitepapers, books, docs, labs; 2026 trends.

### Curriculum (approved topic map)

Tiers (builder's call, marked): **Foundations** = 1–4, **Core** = 5, 6, 8, 9, **Advanced** = 7, 10–13, **Professional** = 14–17. Tier ids: `foundations | core | advanced | professional`.

1. **Linux internals:** boot and systemd; processes, signals, zombies; inodes, permissions, filesystems; memory (page cache, swap, OOM killer); performance triage (load average, vmstat, iostat, strace); namespaces and cgroups
2. **Networking:** TCP handshake and TIME_WAIT; DNS in depth; HTTP/1.1, /2, /3; TLS handshake and certificates; L4 vs L7 load balancing; CIDR, NAT, VPC design; what happens when you type a URL
3. **Scripting and code:** robust Bash; Python automation (boto3, requests); reading Go; regex, jq, yq; small CLIs with tests
4. **Git workflows:** trunk-based vs GitFlow; rebase, cherry-pick, bisect; monorepo vs polyrepo; semver and conventional commits
5. **CI/CD:** pipeline stages and test pyramid; GitHub Actions, GitLab CI, Jenkins; artifacts and versioning; deployment strategies (blue-green, canary, rolling, feature flags); rollbacks; OIDC instead of stored keys
6. **Containers:** namespaces, cgroups, OCI, containerd; Dockerfile optimization; image security and registries; container networking and storage
7. **Kubernetes:** control plane and etcd; workloads (Deployments, StatefulSets, DaemonSets, Jobs); networking (Services, Ingress, Gateway API, CNI, NetworkPolicy); storage (PV, PVC, StorageClass); scheduling (requests/limits, QoS, affinity, taints); autoscaling (HPA, VPA, Karpenter); RBAC and Pod Security Standards; Helm and Kustomize; troubleshooting (CrashLoopBackOff, Pending, OOMKilled, ImagePullBackOff)
8. **Cloud (AWS-first, Azure equivalent named):** IAM in depth; VPC networking (subnets, route tables, security groups vs NACLs); compute (EC2, ASG, ECS, EKS, Lambda); storage (S3, EBS, EFS); databases (RDS, DynamoDB); HA and DR (multi-AZ, RTO/RPO); Well-Architected
9. **IaC:** Terraform/OpenTofu (state, modules, import, drift, testing); Ansible idempotency and roles; Packer and immutable infrastructure; policy checks (Checkov, OPA)
10. **GitOps and release:** Argo CD and Flux, app-of-apps; progressive delivery (Argo Rollouts); environment promotion; secrets in GitOps (SOPS, Sealed Secrets, External Secrets)
11. **Observability:** metrics, logs, traces; Prometheus, PromQL, Grafana; Loki and ELK; OpenTelemetry; golden signals, RED and USE; alert design and fatigue
12. **SRE:** SLIs, SLOs, error budgets; incident command and postmortems; capacity planning; chaos engineering; backups and restore drills; toil
13. **DevSecOps:** SAST, DAST, SCA; Vault and secret stores; SBOMs, signing, SLSA; Kubernetes policy (Kyverno, OPA); least privilege and zero trust; CIS benchmarks and SOC 2 basics
14. **Platform engineering:** internal developer platforms and Backstage; golden paths; platform as product; Team Topologies; DORA and SPACE metrics
15. **AI in DevOps:** AI-assisted pipelines; agents with guardrails; LLM observability; MLOps basics; DORA AI capabilities model
16. **FinOps:** tagging; rightsizing; spot instances; Kubernetes cost (OpenCost); unit economics
17. **Interview craft:** infrastructure system design (CI/CD for 100 microservices, HA web app, logging platform); live troubleshooting drills; scripting exercises; STAR stories from incidents; take-home tasks; portfolio projects; certifications (CKA, Terraform Associate, AWS SAA / DevOps Pro)

Each semicolon-separated item is one subtopic (about 100 in total).

### Content format

`src/content/` holds one JSON file per topic:

```json
{
  "id": "k8s",
  "title": "Kubernetes",
  "tier": "advanced",
  "subtopics": [{
    "id": "k8s-troubleshooting",
    "title": "Troubleshooting pods",
    "lesson": { "body": "…150–300 words…", "keyPoints": ["…"] },
    "sources": [{ "title": "Debug Pods", "url": "https://kubernetes.io/docs/…" }],
    "questions": [{
      "id": "k8s-ts-01",
      "type": "mcq",
      "level": "mid",
      "prompt": "…", "options": ["…"], "answer": 1,
      "explanation": "…",
      "source": { "title": "…", "url": "…" }
    }],
    "verified": { "by": "fact-checker", "date": "2026-12-07" }
  }]
}
```

Question `type` is `mcq` or `scenario` (a scenario has `modelAnswer` instead of options). `level` is `junior | mid | senior`.

### Grounding

- Sources: official docs, vendor whitepapers (AWS, CNCF, Google SRE, DORA, NIST, OpenSSF) first; reputable secondary sources only when no primary exists.
- A **content validator** (`npm run validate`, part of `npm test`) fails if any subtopic or question lacks a source URL, lacks a `verified` stamp, has a malformed answer index, or duplicates an id.
- Ponytail ruleset (github.com/DietrichGebert/ponytail, MIT), copied into `AGENTS.md`: before writing code, climb the ladder (does this need to exist; is it already in the codebase; does the standard library do it; is there a native platform feature; is there an installed dependency; can it be one line; only then the minimum that works, plus one small test if it has logic). Never skip trust-boundary validation, data-loss handling, security or accessibility. Every change report ends with what was skipped or not checked.
- How agents run (builder's call): Claude dispatches them as subagents during the build, with prompts kept in `.claude/agents/*.md` and roles summarised in `AGENTS.md`. The fact-checker is always a fresh subagent that receives only the JSON draft and the source URLs, never the author's notes. The builder may act as content-author but never as fact-checker.
- Agents (defined in `AGENTS.md`): **content-author** drafts from sources; **fact-checker**, run separately with no view of the author's reasoning, checks every claim against the cited page and stamps `verified` or rejects; **interview-reviewer** checks realism and level; **code-reviewer** applies Ponytail review to code changes.
- Volume target: every subtopic has a lesson and at least 3 questions. Content is produced in batches, one topic per batch.

### Release scope (user decision)

- **v1** = the complete app (all tabs, notebook, export, backup) plus topics **1–8** fully written and verified.
- Topics 9–17 follow in batches; each finished topic ships as an updated APK.
- A topic file whose subtopics are not all verified is marked `"status": "draft"` and is left out of the build by the content loader; the validator checks drafts too but does not fail the build because of them.

### Progress and notes storage

- `localStorage` inside the Capacitor WebView (persists until app data is cleared).
- Backup: export progress + notes as JSON, and notebook as Markdown, through the share sheet (`@capacitor/share` + `@capacitor/filesystem`); import progress JSON from a file picker.

### Look

Keeps the prototype's visual system: sky #4fb3e8, ink #10223a, orange #ff7a1a accent, dark night #0b1726; Outfit + Inter (bundled locally for offline use); bottom tab bar.

### Tests

`node --test` covers: date/streak logic, spaced-repetition scheduling, XP/levels, daily-question selection, notebook export formatting, and the content validator.

### Build and delivery

- `npm run android:sync` then build a debug APK (`gradlew assembleDebug`). Attempt the build in the user's local sandbox; fallback is Android Studio → Build APK, same as robocode.
- App id `com.taliesin.devopsdaily` (mirrors robocode's `com.taliesin.robocode`), name "DevOps Daily".

## Left to the builder

- File and module layout within `src/`.
- Exact lesson wording and question count beyond the minimum.
- Batch order of topics (suggest 1–8 first, matching interview frequency).
- Icon and splash screen.
