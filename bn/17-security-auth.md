# ১৭. Web Security ও Authentication (সিনিয়র রোল)

![Web app-এর চারপাশে security স্তর](../images/security-auth.png)

## সহজ কথায়

- Authentication = আপনি কে। Authorization = আপনি কী করতে পারেন।
- Password Argon2 বা bcrypt দিয়ে রাখুন। কখনো plain SHA-256 নয়।
- httpOnly cookie-তে session সহজ আর revoke করা সহজ। JWT stateless, কিন্তু revoke করা কঠিন।
- প্রতিটি request-এ সার্ভারে user-এর role আর ownership দুটোই দেখুন।
- Input validate করুন। Parameterized SQL। Output escape করুন।
- Secret log করবেন না। Client code-এ secret রাখবেন না।

**ফ্রি ভিডিও দেখুন:**
- [OWASP Top 10 explained](https://www.youtube.com/results?search_query=owasp+top+10+explained)
- [OAuth 2.0 and OpenID Connect explained](https://www.youtube.com/results?search_query=oauth2+openid+connect+explained)
- [JWT authentication best practices](https://www.youtube.com/results?search_query=jwt+authentication+best+practices)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): login একটি signed token দেয়। পরের call-এ token পাঠায়, আর API auth server ডাকতে না গিয়েই যাচাই করে।

![অ্যানিমেশন: login, JWT আর protected API call](../images/anim-jwt-auth.svg)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-17-1.svg)

---

## সহজ উদাহরণ: অ্যাকাউন্ট বানানো আর লগইন

**ছোট উত্তর:** Password নিজে কখনো রাখবেন না। ধীর salted hash রাখুন। Login-এ input আবার hash করে দুটি hash মেলান।

**ধাপে ধাপে:**
1. ইউজার email আর শক্ত password দিয়ে sign up করে।
2. Server bcrypt বা argon2 আর random salt দিয়ে password hash করে।
3. শুধু email আর hash রাখা হয়। Plain password চলে যায়।
4. Login-এ server input hash করে রাখা hash-এর সাথে মেলায়।
5. মিললে server HttpOnly session cookie সেট করে।

```python
import bcrypt

hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt())
# at login
ok = bcrypt.checkpw(password.encode(), hashed)
```

![চলমান ফ্লো: signup, salted hash, store, login compare, session](../images/anim-bn-17.svg)

**কী হচ্ছে:** DB ফাঁস হলেও আক্রমণকারী শুধু ধীর salted hash দেখে।

**কেন হচ্ছে:** Random salt rainbow table অকার্যকর করে। ধীর hash অনুমান দামি করে। Cookie HttpOnly আর Secure, তাই script পড়তে পারে না আর শুধু HTTPS-এ যায়।

**ইন্টারভিউ টিপ:** বলুন, "Password hash করা হয়, কখনো encrypt, store বা log করা হয় না।"

![অ্যানিমেশন: সহজ উদাহরণ: অ্যাকাউন্ট বানানো আর লগইন](../images/anim-bn-sec-17-2.svg)

---

## প্রশ্ন ১. Authentication বনাম authorization, আর session বনাম JWT বনাম OAuth?

**ছোট উত্তর:** Authentication পরিচয় প্রমাণ করে। Authorization সিদ্ধান্ত নেয় কে কী পাবে। Session server-এ login state রাখে আর cookie ব্যবহার করে। JWT signed token, server রাখে না। OAuth 2 অন্য service-এ access দেওয়ার framework; OIDC তার উপর পরিচয় যোগ করে।

**বিস্তারিত:**
- **Session:** cookie random ID রাখে; server Redis/DB-তে ডাটা রাখে। সহজ revocation, সব জায়গায় logout, ছোট cookie। Instance জুড়ে শেয়ার করা session store দরকার।
- **JWT access token:** signed claim (`sub`, `role`, `exp`), DB lookup ছাড়া যাচাই। Microservice-এ মানায়, কিন্তু revocation কঠিন। আয়ু ছোট রাখুন আর দরকারে refresh token বা denylist।
- **Refresh token:** দীর্ঘ আয়ু, নিরাপদে রাখুন (httpOnly cookie বা secure storage), ব্যবহারে rotate, server-side revoke।
- **OAuth 2:** delegated access। ইউজার provider-এ অ্যাপকে নিজের হয়ে কাজ করার অনুমতি দেয়। **OIDC** login-এর জন্য ID token (পরিচয়) যোগ করে।
- সম্ভব হলে পূর্ণ login identity বানানোর বদলে OIDC (Google, Auth0, Keycloak, Cognito)।
- Authorization model: RBAC (role), ABAC (attribute), ownership check। একটি কেন্দ্রীয় check রাখুন আর টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১. Authentication বনাম authorization, আর session বনাম JWT বনাম OAuth?](../images/anim-bn-sec-17-3.svg)

---

## প্রশ্ন ২. Password কীভাবে রাখা আর যাচাই করা উচিত?

**ছোট উত্তর:** প্রতি user-এ salt সহ ধীর hash: Argon2id (প্রথম পছন্দ) বা bcrypt। Work factor এমন রাখুন যাতে আপনার server-এ ১০০–৫০০ ms লাগে। Constant-time function দিয়ে তুলনা করুন। Plain password কখনো রাখবেন না বা email করবেন না।

**বিস্তারিত:**
- Hashing একমুখী। Encryption উল্টো করা যায়, password-এর জন্য সঠিক tool নয়।
- Argon2id parameter: memory, iteration, parallelism। নিজের hardware-এ মেপে tune করুন।
- bcrypt-এর ৭২-byte সীমা। খুব লম্বা password দিলে pre-hash করুন, বা Argon2।
- প্রতি password-এ অনন্য salt rainbow table ভাঙে। Global salt কখনো নয়।
- Defense in depth চাইলে secret manager-এ রাখা pepper দিন (hash করার আগে password-এ HMAC)।
- Constant-time verify: library-র `verify` function; `==` দিয়ে hash তুলনা করবেন না।
- Migration: পুরোনো SHA-256 hash → পরের সফল login-এ Argon2-এ rehash।
- নীতি: জটিলতার চেয়ে দৈর্ঘ্য গুরুত্বপূর্ণ। লম্বা passphrase দিন। ইচ্ছেমতো নিয়ম নয়, পরিচিত ফাঁস password list দেখুন।
- Login response: ভুল email আর ভুল password-এ একই message। সম্ভব হলে একই timing। Attempt rate limit করুন।

![অ্যানিমেশন: প্রশ্ন ২. Password কীভাবে রাখা আর যাচাই করা উচিত?](../images/anim-bn-sec-17-4.svg)

---

## প্রশ্ন ৩. সাধারণ JWT ভুল কী কী?

**ছোট উত্তর:** `alg` header বিশ্বাস করা, দুর্বল secret, revocation ছাড়া দীর্ঘ আয়ুর token, localStorage-এ token (XSS ঝুঁকি), আর payload-এ private ডাটা (শুধু encode, encrypt নয়)।

**বিস্তারিত:**
- **`alg: none` আর algorithm confusion:** verify function-এ সবসময় অনুমোদিত algorithm-এর স্থির তালিকা দিন। Token থেকে algorithm কখনো নেবেন না।
- **Secret শক্তি:** HS256-এ ২৫৬-bit random secret, বা service নিজে যাচাই করলে RS256/ES256 key pair।
- **সব claim যাচাই:** signature, `exp`, `nbf`, `iss`, `aud`। Missing claim বাতিল করুন।
- **Revocation:** access token ছোট (৫–১৫ মিনিট)। Refresh token DB/Redis-এ hash করে, ব্যবহারে rotate। Reuse ধরুন: পুরোনো refresh token এলে পুরো family revoke।
- **Storage:** ব্রাউজার অ্যাপে httpOnly + Secure + SameSite cookie। localStorage যেকোনো XSS script পড়তে পারে।
- **Payload:** base64url encryption নয়। Secret, পূর্ণ PII, বা ইউজারকে না দেখানোর মতো permission রাখবেন না।
- **Logout:** cookie মুছলেই revocation নয়। Server-side session মুছুন বা বাকি TTL-এ token ID denylist-এ দিন।
- **CSRF:** auth-এ cookie ব্যবহার করলে CSRF সুরক্ষা দিন। SameSite সাহায্য করে, কিন্তু পুরোনো client বা cross-site GET-এ একা যথেষ্ট নয়।

![অ্যানিমেশন: প্রশ্ন ৩. সাধারণ JWT ভুল কী কী?](../images/anim-bn-sec-17-5.svg)

---

## প্রশ্ন ৪. OAuth 2 flow ব্যাখ্যা করুন। কোনটি ব্যবহার করবেন?

**ছোট উত্তর:** Web আর mobile অ্যাপে user login-এ Authorization Code + PKCE। Machine-to-machine-এ Client Credentials। নতুন সিস্টেমে Implicit বা Resource Owner Password flow ব্যবহার করবেন না।

**বিস্তারিত:**
- **Authorization Code + PKCE:**
  1. অ্যাপ ইউজারকে `code_challenge` সহ provider-এ পাঠায়।
  2. ইউজার লগইন করে আর সম্মতি দেয়।
  3. Provider একবারের `code` সহ ফেরত পাঠায়।
  4. অ্যাপ নিরাপদ channel-এ `code` + `code_verifier` বিনিময় করে token নেয়।
  - PKCE mobile আর SPA-কে code interception থেকে বাঁচায়।
- **Client Credentials:** service client ID আর secret দিয়ে service ডাকে। সম্ভব হলে mTLS বা private key JWT।
- **Refresh token rotation:** প্রতি ব্যবহারে নতুন refresh token; পুরোনো অকার্যকর।
- **Redirect URI:** provider-এ নিবন্ধিত সঠিক allowlist। Wildcard নয়, open redirect নয়।
- **State parameter:** callback-এ যাচাই করা random মান, login flow-এ CSRF ঠেকায়।
- **Scope:** সর্বনিম্ন চান। API-তে scope যাচাই করুন, শুধু client-এ নয়।
- সম্ভব হলে token server-side রাখুন (BFF pattern: backend-for-frontend SPA-র token ধরে রাখে)।
- নিজের OAuth server বানাবেন না, যদি সেটাই আপনার প্রোডাক্ট না হয়। টেস্ট করা provider ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ৪. OAuth 2 flow ব্যাখ্যা করুন। কোনটি ব্যবহার করবেন?](../images/anim-bn-sec-17-6.svg)

---

## প্রশ্ন ৫. OWASP ঝুঁকিগুলো বলুন যেগুলো আপনার নাম জানা উচিত।

**ছোট উত্তর:** Broken access control (IDOR), injection (SQL/NoSQL/command), XSS, CSRF, SSRF, insecure deserialization, security misconfiguration, দুর্বল dependency, auth failure। প্রতিটির একটি বাস্তব প্রতিরোধ জানুন।

**বিস্তারিত:**
- **Broken access control / IDOR:** ইউজার ID বদলে অন্য ইউজারের ডাটা পড়ে। সমাধান: প্রতিটি object access-এ ownership দেখুন, ডিফল্টে deny, "user A user B-র resource পাবে না" টেস্ট।
- **SQL injection:** বানানো query string। সমাধান: parameterized query বা ORM, sort column allowlist।
- **XSS:** অবিশ্বস্ত ডাটা HTML হিসেবে render। Stored, reflected, বা DOM-based। সমাধান: context-aware output escaping, React/Vue auto-escape, CSP, ইউজার ডাটায় `dangerouslySetInnerHTML`/`innerHTML` এড়ান।
- **CSRF:** অন্য সাইট ব্রাউজারকে আপনার cookie পাঠায়। সমাধান: SameSite cookie + state-changing request-এ CSRF token; পরিবর্তনে GET নয়, POST/PUT/DELETE।
- **SSRF:** server ইউজার input-এর URL ডাকে, internal service বা cloud metadata (`169.254.169.254`)-তে পৌঁছায়। সমাধান: host allowlist, private IP ব্লক, redirect বন্ধ, egress proxy।
- **Insecure deserialization:** অবিশ্বস্ত input থেকে pickle/native object নেওয়া। সমাধান: schema validation সহ JSON।
- **Security misconfiguration:** debug mode on, default password, খোলা S3 bucket, ঢিলেঢালা CORS, ইউজারকে stack trace। সমাধান: hardened config, least privilege, security header, `DEBUG=False`।
- **Authentication failure:** credential stuffing, দুর্বল reset flow, rate limit নেই, login-এর পরে session rotate হয় না। সমাধান: MFA, rate limit, একবারের reset token, login-এ session ID rotate।
- **Logging ও monitoring failure:** আক্রমণ অদেখা থাকে। Auth failure আর admin action request ID সহ log করুন, spike-এ alert, log injection থেকে বাঁচুন।

![অ্যানিমেশন: প্রশ্ন ৫. OWASP ঝুঁকিগুলো বলুন যেগুলো আপনার নাম জানা উচিত।](../images/anim-bn-sec-17-7.svg)

---

## প্রশ্ন ৬. SameSite, CSRF token আর CORS: পার্থক্য কী?

**ছোট উত্তর:** SameSite সীমিত করে অন্য সাইট থেকে ব্রাউজার কখন আপনার cookie পাঠাবে। CSRF token প্রমাণ করে request আপনার পাতা থেকে এসেছে। CORS এক origin-এর JavaScript-কে অন্য origin-এর response পড়তে দেয়। SameSite আর CORS authorization নয়।

**বিস্তারিত:**
- **SameSite:** `Strict` শুধু same-site request-এ cookie পাঠায়; `Lax` top-level GET navigation-এ পাঠায় (ভালো ডিফল্ট); `None`-এ `Secure` লাগে আর সব জায়গায় পাঠায়। `Lax` কিছু cross-site GET দেয়, তাই পরিবর্তনে POST।
- **CSRF token:** প্রতি session-এ random token, প্রতিটি state-changing request-এ যাচাই। Double-submit বা synchronizer pattern ভালো। Cookie session-এ অনেক সেটআপে দরকার।
- **CORS:** server header দিয়ে origin অনুমতি না দিলে ব্রাউজার cross-origin read ব্লক করে। Server preflight `OPTIONS` সামলাতে হবে। স্পষ্ট origin তালিকা; যেকোনো `Origin` ফেরত দেবেন না। Credential-এ সঠিক origin আর `Access-Control-Allow-Credentials: true`।
- CORS শুধু ব্রাউজার প্রয়োগ করে। `curl` আর server-side request এড়িয়ে যায়। CORS-কে access control ভাববেন না।
- Auth-এ cookie-র বদলে `Authorization: Bearer` token হলে সাধারণ CSRF খাটে না (ব্রাউজার token নিজে পাঠায় না)। তখন XSS মূল ঝুঁকি।

![অ্যানিমেশন: প্রশ্ন ৬. SameSite, CSRF token আর CORS: পার্থক্য কী?](../images/anim-bn-sec-17-8.svg)

---

## প্রশ্ন ৭. Secret আর dependency কীভাবে নিরাপদে সামলাবেন?

**ছোট উত্তর:** Secret secret manager বা environment variable-এ রাখুন, code, image, বা client bundle-এ কখনো নয়। প্রতিটি service-কে আলাদা least-privilege credential দিন আর rotate করুন। Dependency lock করুন আর পরিচিত দুর্বলতার জন্য scan করুন।

**বিস্তারিত:**
- আসল secret সহ `.env` কখনো commit করবেন না। `.gitignore`-এ দিন। Repo-তে ফাঁস key scan করুন (gitleaks, trufflehog)।
- দীর্ঘ আয়ুর access key-র বদলে role/OIDC দিয়ে স্বল্প আয়ুর cloud credential।
- প্রতি environment-এ আলাদা secret। Dev-এর production ডাটায় access থাকবে না।
- Frontend code public: শুধু `NEXT_PUBLIC_*` ধাঁচের variable ব্রাউজারে যেতে পারে। Server secret server-এ থাকে।
- Log: token, password, card number, PII mask করুন। Auth endpoint-এ পূর্ণ request body log করবেন না।
- Dependency: Git-এ lockfile, স্বয়ংক্রিয় update, `npm audit` / `pip-audit`, পরিত্যক্ত package এড়ান, install script review করুন। Typosquatting আর দূষিত package বাস্তব আক্রমণ।
- Container: ন্যূনতম base image, non-root user, runtime image-এ build tool নেই, সম্ভব হলে read-only filesystem।
- DB user, cloud role, API key-তে least privilege। নির্দিষ্ট সময়ে আর যেকোনো ঘটনার পরে key rotate করুন।

![অ্যানিমেশন: প্রশ্ন ৭. Secret আর dependency কীভাবে নিরাপদে সামলাবেন?](../images/anim-bn-sec-17-9.svg)

---

## প্রশ্ন ৮. Brute force আর account abuse কীভাবে ঠেকাবেন?

**ছোট উত্তর:** IP আর account অনুযায়ী rate limit, সংবেদনশীল account-এ MFA, ফাঁস password ব্লক, বারবার ব্যর্থতায় lock বা challenge। Email আছে কি না প্রকাশ করবেন না।

**বিস্তারিত:**
- Rate limit: login আর reset endpoint-এ per IP; ধীরে বারবার অনুমানে per account। `Retry-After` সহ 429।
- কয়েকবার ব্যর্থতায় ধীরে ধীরে delay আর CAPTCHA। কঠিন account lockout এড়ান, যাতে আক্রমণকারী আসল ইউজারের সেবা বন্ধ করতে না পারে।
- MFA: TOTP বা passkey। Admin role আর ঝুঁকিপূর্ণ কাজে বাধ্যতামূলক। Recovery code দিন।
- Password reset: একবারের, স্বল্প আয়ুর token (১৫–৩০ মিনিট), ব্যবহারে অকার্যকর, অনুমানযোগ্য নয়। Response-এ reset token কখনো দেখাবেন না।
- Monitor: ব্যর্থ login spike, credential stuffing pattern, অসম্ভব জায়গা থেকে login-এ alert।
- Signup abuse: email verification, rate limit, ফ্রি resource-এ সীমা।
- Session: login আর privilege বদলে session ID rotate; idle session expire; "সব জায়গায় log out"।

![অ্যানিমেশন: প্রশ্ন ৮. Brute force আর account abuse কীভাবে ঠেকাবেন?](../images/anim-bn-sec-17-10.svg)

---

## প্রশ্ন ৯. Production সাইটে TLS আর browser security header কী থাকা উচিত?

**ছোট উত্তর:** সব জায়গায় HTTPS সাথে HSTS, TLS 1.2+ (১.৩ ভালো), বৈধ স্বয়ংক্রিয় renew certificate। CSP, `X-Content-Type-Options`, `Referrer-Policy`, frame protection। Secure cookie flag।

**বিস্তারিত:**
- HTTPS redirect: auth cookie পাঠানোর আগেই HTTP থেকে HTTPS-এ 301।
- HSTS: ছোট max-age দিয়ে শুরু, তারপর বাড়ান। ব্রাউজারকে শুধু HTTPS ব্যবহার করতে বলে। ফেরানো কঠিন, তাই আগে টেস্ট।
- CSP: script/style/image/frame source সীমিত করে। `Content-Security-Policy-Report-Only` দিয়ে শুরু, violation ঠিক করে enforce। Inline script-এ nonce বা hash।
- Cookie: `Secure`, `HttpOnly`, `SameSite=Lax/Strict`, সংকীর্ণ `Path` আর `Domain`, session-এ ছোট expiry।
- `X-Content-Type-Options: nosniff` MIME sniffing আক্রমণ ঠেকায়।
- `Referrer-Policy: strict-origin-when-cross-origin` তৃতীয় পক্ষকে পূর্ণ URL ফাঁস এড়ায়।
- Frame protection: clickjacking-এ CSP `frame-ancestors 'none'` বা `X-Frame-Options: DENY`।
- Permissions-Policy: দরকার নেই এমন camera, mic, geolocation বন্ধ।
- Cert: স্বয়ংক্রিয় renew (ACME/Certbot বা managed), expire-এর আগে alert, ভুল config monitor।

![অ্যানিমেশন: প্রশ্ন ৯. Production সাইটে TLS আর browser security header কী থাকা উচিত?](../images/anim-bn-sec-17-11.svg)

---

## প্রশ্ন ১০. সংবেদনশীল ডাটা, logging আর incident কীভাবে সামলাবেন?

**ছোট উত্তর:** যতটা দরকার ততটুকু ডাটা নিন। Log-এ সংবেদনশীল field mask করুন। Production ডাটা কে পড়তে পারে সীমিত করুন। Token ফাঁস আর ডাটা breach-এর plan রাখুন: revoke, rotate, scope, fix, notify।

**বিস্তারিত:**
- Data minimization: field দরকার না হলে রাখবেন না। Retention period দিন আর পুরোনো ডাটা মুছুন।
- Masking: সম্ভব হলে email-এর বদলে user ID log করুন; password, token, card number, বা auth/payment route-এ পূর্ণ request body কখনো নয়।
- Access: production ডাটা audited tool দিয়ে, সবাইকে সরাসরি DB access নয়। Dashboard-এও least privilege।
- Backup: at rest encrypt, access সীমিত, restore টেস্ট। PII সহ backup-ও breach ঝুঁকি।
- Privacy basics: কোন personal ডাটা রাখেন, কোথায় যায়, ইউজার কীভাবে মুছবে জানুন। দরকার ছাড়া তৃতীয় পক্ষকে PII পাঠাবেন না।
- Incident ধাপ:
  1. Contain: session/token revoke, ফাঁস key rotate, আক্রমণ পথ বন্ধ।
  2. Assess: কোন account, কোন ডাটা, কত সময়? Log আর request ID।
  3. Fix: মূল কারণ বন্ধ আর regression test।
  4. Notify: personal ডাটা ফাঁস হলে আইন আর কোম্পানি নীতি মানুন।
  5. Review: নির্দিষ্ট প্রতিরোধসহ blameless postmortem।

![অ্যানিমেশন: প্রশ্ন ১০. সংবেদনশীল ডাটা, logging আর incident কীভাবে সামলাবেন?](../images/anim-bn-sec-17-12.svg)

---

## প্রশ্ন ১১. Scenario: ইউজার বলছে অন্য ইউজারের ডাটা দেখতে পাচ্ছে। কী করবেন?

**উত্তরের গঠন:**
1. Security incident ধরে নিন। দুটি টেস্ট account দিয়ে দ্রুত নিশ্চিত ও reproduce করুন।
2. Contain: সমস্যা বিস্তৃত হলে endpoint বা feature flag বন্ধ করুন, বা token প্রভাবিত হতে পারে হলে re-login/session revoke।
3. কারণ খুঁজুন: সাধারণত missing ownership check (IDOR) — endpoint URL/body-র `id` দিয়ে আনে কিন্তু `user_id` দেখে না। বা tenant/user দিয়ে scope না করা চওড়া query/cache key।
4. পরিধি দেখুন: log query করুন (সাবধান, আরও PII log করবেন না) — অপ্রত্যাশিত ইউজার ওই ID-তে ঢুকেছে কি না। কোন record ফাঁস হয়েছে অনুমান করুন।
5. সমাধান: query আর authorization middleware-এ ownership/tenant filter দিন, শুধু UI-তে নয়। Cache key-তে tenant/user যোগ করুন।
6. টেস্ট: প্রতিটি resource type-এ user A user B-র resource-এ 403/404 পায় এমন টেস্ট দিন।
7. প্রতিরোধ: কেন্দ্রীয় authorization helper, secure code review checklist, resource ownership-এর টেস্ট pattern। নীতি অনুযায়ী notify।

![অ্যানিমেশন: প্রশ্ন ১১. Scenario: ইউজার বলছে অন্য ইউজারের ডাটা দেখতে পাচ্ছে। কী করবেন?](../images/anim-bn-sec-17-13.svg)

---

## Scenario: public repo-তে API key বা token ফাঁস হয়েছে। এখন কী?

**উত্তরের গঠন:**
1. আগে key/token revoke করুন। Commit history ঠিক করার অপেক্ষা করবেন না।
2. Secret rotate করুন আর ব্যবহার করা সব service আপডেট করুন।
3. Revoke-এর আগে misuse দেখতে audit log দেখুন: অস্বাভাবিক IP, volume, বা action।
4. Repo আর history থেকে secret সরান। ধরে নিন সেটি ইতিমধ্যে কপি হয়েছে।
5. CI আর pre-commit hook-এ secret scanning যোগ করুন। Secret secret manager-এ নিন।
6. ফাঁস কীভাবে হলো দেখুন আর প্রক্রিয়া উন্নত করুন।

![অ্যানিমেশন: Scenario: public repo-তে API key বা token ফাঁস হয়েছে। এখন কী?](../images/anim-bn-sec-17-14.svg)

---

## প্রশ্ন ১২. File upload কীভাবে সুরক্ষিত করবেন?

**ছোট উত্তর:** Filename বা `Content-Type` কখনো বিশ্বাস করবেন না। Magic byte আর size limit দেখুন, web root-এর বাইরে object storage-এ রাখুন, random নাম দিন, নিরাপদ header দিয়ে দিন, malware scan করুন।

**বিস্তারিত:**
- আপলোড করা `.jpg`-এ HTML বা PHP থাকতে পারে। Extension নয়, magic byte দিয়ে আসল কনটেন্ট দেখুন।
- পুরো body পড়ার আগে size সীমিত করুন। অনেক ফাইল আর zip bomb বাতিল করুন।
- Application folder-এ নয়, private bucket-এ রাখুন। Private ফাইল public bucket-এ রাখবেন না।
- Private ফাইল স্বল্প আয়ুর signed URL দিয়ে, বা auth আর ownership দেখে এমন endpoint দিয়ে দিন।
- `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, আর নিরাপদ `Content-Type` দিন, যাতে ব্রাউজার HTML/JS render না করে।
- Queue-তে antivirus দিয়ে upload scan করুন। ব্যর্থ ফাইল quarantine করুন।
- Storage path-এ ইউজার input রাখবেন না। Random key path traversal আর enumeration ঠেকায়।
- Audit-এ user ID আর hash সহ upload log করুন।

![অ্যানিমেশন: প্রশ্ন ১২. File upload কীভাবে সুরক্ষিত করবেন?](../images/anim-bn-sec-17-15.svg)

---

## প্রশ্ন ১৩. Hashing, encryption আর encoding-এর পার্থক্য?

**ছোট উত্তর:** Hashing একমুখী আর integrity দেখে (`bcrypt`, `SHA-256`)। Encryption key দিয়ে উল্টো করা যায় আর confidentiality রক্ষা করে (TLS, AES)। Encoding শুধু আকার বদলায়, security নয় (Base64, URL encoding)।

**উদাহরণ:**
- Password: bcrypt দিয়ে hash করুন। আসলটা কখনো দরকার নেই।
- Private message: AES দিয়ে encrypt করুন। প্রাপক key দিয়ে decrypt করে।
- JWT payload: Base64। যে কেউ পড়তে পারে, তাই secret রাখবেন না।

**বিস্তারিত:**
- File integrity আর signature-এ দ্রুত hash (SHA-256)। Password-এ ধীর salted hash (bcrypt, argon2id)।
- Encryption-এ key management দরকার: KMS বা Vault, সাথে rotation। ডাটার পাশে থাকা key সুরক্ষা নয়।
- Base64 গোপন নয়: `echo c2VjcmV0 | base64 -d` `secret` ছাপে।
- নিজের crypto লিখবেন না। রক্ষণাবেক্ষণ করা library।
- Transit-এ TLS আর সংবেদনশীল ডাটায় at rest disk বা column encryption।
- জিজ্ঞাসা করুন কোন বৈশিষ্ট্য দরকার: গোপনীয়তা, integrity, বা শুধু text-safe আকার।

![অ্যানিমেশন: প্রশ্ন ১৩. Hashing, encryption আর encoding-এর পার্থক্য?](../images/anim-bn-sec-17-16.svg)

---

## প্রশ্ন ১৪. Multi-factor authentication কী, আর TOTP কীভাবে যোগ করবেন?

**ছোট উত্তর:** MFA দুটি আলাদা factor চায়: আপনি যা জানেন (password), যা রাখেন (ফোন বা hardware key), বা যা আছেন (fingerprint)। TOTP হলো শেয়ার করা secret আর বর্তমান ৩০ সেকেন্ডের time window থেকে বানানো ৬ অঙ্কের code।

**উদাহরণ:** ইউজার authenticator app-এ QR scan করে। Server secret encrypt করে রাখে। Login-এ ইউজার password আর বর্তমান ৬ অঙ্কের code পাঠায়। Server দুটোই দেখে।

**বিস্তারিত:**
- Secret প্রতি user-এ অনন্য। Enrollment-এ recovery code একবার দেখান।
- Clock skew-এর জন্য বর্তমান window ± এক ধাপ code নিন। ব্যবহৃত code চিহ্নিত করুন, যাতে replay না হয়।
- Secret KMS দিয়ে encrypt করে রাখুন। Code বা secret কখনো log করবেন না।
- SIM swap-এর কারণে SMS code দুর্বল। TOTP বা WebAuthn (passkey, hardware key) ভালো।
- MFA check rate limit করুন আর বারবার ব্যর্থতায় account lock করুন।
- শুধু login-এ নয়, সংবেদনশীল কাজেও আবার MFA চান।

![অ্যানিমেশন: প্রশ্ন ১৪. Multi-factor authentication কী, আর TOTP কীভাবে যোগ করবেন?](../images/anim-bn-sec-17-17.svg)

---

## প্রশ্ন ১৫. Refresh token কী, আর কীভাবে rotate করবেন?

**ছোট উত্তর:** Access token স্বল্প আয়ুর, API call-এ যায়। Refresh token দীর্ঘ আয়ুর, শুধু auth server-এ নতুন access token নিতে যায়। Rotation-এ প্রতি ব্যবহারে নতুন refresh token আসে আর পুরোনো অকার্যকর হয়।

**উদাহরণ:** Login ১৫ মিনিটের access token আর HttpOnly cookie-তে ৩০ দিনের refresh token দেয়। Access token expire হলে `/refresh` ডাকুন। Server নতুন জোড়া দেয় আর পুরোনো refresh token অকার্যকর করে। পুরোনো token আবার এলে পুরো session family revoke হয়।

**বিস্তারিত:**
- XSS ঝুঁকি থাকলে refresh token `localStorage`-এ রাখবেন না। SameSite আর CSRF সুরক্ষা সহ HttpOnly, Secure cookie ভালো।
- DB-তে refresh token hash করে রাখুন, plain নয়।
- Refresh token reuse চুরির সংকেত হিসেবে ধরুন। Family revoke করুন।
- ইউজারকে device আর session তালিকা দিন, revoke action সহ।
- Access token ছোট রাখুন, যাতে ফাঁস হলে অল্প সময় কাজ করে।
- Signing key rotate করুন আর token header-এ key id (`kid`) সমর্থন করুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Refresh token কী, আর কীভাবে rotate করবেন?](../images/anim-bn-sec-17-18.svg)

---

## প্রশ্ন ১৬. SQL injection কী, আর কীভাবে ঠেকাবেন?

**ছোট উত্তর:** ইউজার input SQL টেক্সটে জুড়লে query বদলে গেলে SQL injection হয়। Parameterized query বা ORM binding দিয়ে ঠেকান। String আর ইউজার input থেকে SQL কখনো বানাবেন না।

**উদাহরণ:**
```python
# BAD
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")

# GOOD
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
```

**বিস্তারিত:**
- Bound মান ডাটা হিসেবে যায়, SQL হিসেবে parse হয় না। সাধারণ injection পথ বন্ধ।
- Table আর column নাম bind করা যায় না। স্থির তালিকা থেকে allowlist করুন।
- ORM-এর raw fragment তখনো অনিরাপদ হতে পারে। `extra()`, `RawSQL`, raw query দেখুন।
- DB user-কে যতটা দরকার ততটুকু permission দিন।
- Defense in depth হিসেবে input validate করুন, কিন্তু শুধু validation-এ ভরসা করবেন না।
- সাধারণ error page দিন। ইউজারকে SQL টেক্সট দেখাবেন না। সন্দেহজনক input log আর alert করুন।

![অ্যানিমেশন: প্রশ্ন ১৬. SQL injection কী, আর কীভাবে ঠেকাবেন?](../images/anim-bn-sec-17-19.svg)

---

## প্রশ্ন ১৭. XSS কী, আর কীভাবে ঠেকাবেন?

**ছোট উত্তর:** XSS অন্য ইউজারের ব্রাউজারে আক্রমণকারীর JavaScript চালায়। ডিফল্টে output escape, নিরাপদ templating, অনুমোদিত HTML sanitize, আর কঠোর CSP দিয়ে ঠেকান। অবিশ্বস্ত string কখনো `innerHTML`-এ দেবেন না।

**উদাহরণ:**
```js
el.textContent = userComment;   // safe: text only
// el.innerHTML = userComment;  // dangerous: runs markup
```

**বিস্তারিত:**
- তিন ধরন: লিংকে reflected XSS, DB-তে stored XSS, client code-এ DOM XSS।
- React ডিফল্টে text escape করে। `dangerouslySetInnerHTML` সেই সুরক্ষা বন্ধ করে।
- Rich HTML DOMPurify-র মতো রক্ষণাবেক্ষণ করা library আর allowlist দিয়ে sanitize করুন।
- CSP inline script আর অজানা source ব্লক করে। শক্তিশালী দ্বিতীয় স্তর।
- HttpOnly cookie session token চুরি থেকে বাঁচায়, কিন্তু XSS তখনো পাতায় ইউজারের হয়ে কাজ করতে পারে।
- Context অনুযায়ী encode করুন: HTML body, attribute, URL, বা JavaScript। `javascript:` URL ব্লক করুন।

![অ্যানিমেশন: প্রশ্ন ১৭. XSS কী, আর কীভাবে ঠেকাবেন?](../images/anim-bn-sec-17-20.svg)

---

## অতিরিক্ত প্রশ্ন ১: Password reset flow নিরাপদ কীভাবে বানাবেন?

**ছোট উত্তর:** Reset request-এ সবসময় একই generic response দিন। একবারের, স্বল্প আয়ুর (১৫–৩০ মিনিট), অনুমানযোগ্য নয় এমন random token email করুন। DB-তে শুধু তার hash রাখুন। ব্যবহারের পরে অকার্যকর করুন আর সব session revoke করুন।

**বিস্তারিত:**
- Email আছে কি না প্রকাশ করবেন না (account enumeration)।
- Token URL-এ নয়, POST body/header-এ পাঠান, যাতে log/referrer-এ না যায়।
- Reset-এর পরে সব পুরোনো session/token বাতিল করুন।
- Reset endpoint-এ rate limit আর CAPTCHA দিন।
- Reset token কখনো log করবেন না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: Password reset flow নিরাপদ কীভাবে বানাবেন?](../images/anim-bn-sec-17-21.svg)

---

## অতিরিক্ত প্রশ্ন ২: CORS ভুল config-এর ঝুঁকি কী?

**ছোট উত্তর:** `Access-Control-Allow-Origin: *` সাথে credential, বা request-এর `Origin` হুবহু ফেরত দেওয়া, বা `null` origin allow করা — এসব যেকোনো সাইটকে আপনার API পড়তে দেয়। স্পষ্ট allowlist ব্যবহার করুন।

**বিস্তারিত:**
- Credential সহ `*` ব্রাউজার ব্লক করে, কিন্তু developer `Origin` reflect করে ভুল করে।
- Origin reflect করলে আক্রমণকারীর সাইটও অনুমোদিত হয়ে যায়।
- `Access-Control-Allow-Credentials: true` শুধু বিশ্বস্ত origin-এ।
- CORS কখনো authentication বা authorization নয়; server-side auth সবসময় লাগবে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: CORS ভুল config-এর ঝুঁকি কী?](../images/anim-bn-sec-17-22.svg)

---

## অতিরিক্ত প্রশ্ন ৩: JWT আর session — বাস্তবে কোনটি বাছবেন?

**ছোট উত্তর:** সাধারণ web app-এ httpOnly cookie session সহজ, নিরাপদ আর সহজে revoke হয়। অনেক microservice বা stateless API-তে ছোট আয়ুর JWT + refresh token মানায়। দুটোই নিরাপদে ব্যবহার করা যায়; দুর্বলতা আসে ভুল বাস্তবায়নে।

**বিস্তারিত:**
- Session: Redis/DB লাগে, কিন্তু logout আর permission পরিবর্তন তাৎক্ষণিক।
- JWT: DB lookup নেই, কিন্তু revoke কঠিন; আয়ু ছোট রাখুন।
- Hybrid: browser-এ session cookie, internal service call-এ JWT।
- যেটাই হোক, HTTPS, HttpOnly, Secure, SameSite আর CSRF সুরক্ষা দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: JWT আর session — বাস্তবে কোনটি বাছবেন?](../images/anim-bn-sec-17-23.svg)

---

## Scenario প্রশ্ন

**"Login-এ credential stuffing বাড়ছে।"**
- IP আর account অনুযায়ী rate limit দিন।
- ফাঁস password list চেক করুন, MFA চালু করুন।
- ব্যর্থ login-এ alert আর anomalous location দেখুন।
- CAPTCHA বা progressive delay দিন।

**"Admin panel-এ যে কেউ ঢুকতে পারছে।"**
- Server-side role check আছে কি না দেখুন, শুধু UI লুকানো নয়।
- Default deny করুন, প্রতিটি admin route-এ authorization middleware।
- Audit log আর session revoke করুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-17-24.svg)

---

## দ্রুত রিভিশন: Security-র সেরা ১০ প্রশ্ন

1. AuthN বনাম AuthZ; session বনাম JWT বনাম OIDC
2. Argon2/bcrypt দিয়ে password hashing
3. JWT `alg`, expiry, revocation, storage
4. OAuth2 Authorization Code + PKCE
5. IDOR আর access control check
6. SQL injection, XSS, CSRF, SSRF
7. SameSite বনাম CSRF token বনাম CORS
8. Secret handling আর dependency scanning
9. Brute force সুরক্ষা আর MFA
10. Incident ধাপ: revoke, rotate, scope, fix, notify

![অ্যানিমেশন: দ্রুত রিভিশন: Security-র সেরা ১০ প্রশ্ন](../images/anim-bn-sec-17-25.svg)
