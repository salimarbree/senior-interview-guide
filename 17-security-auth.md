# 17. Web Security and Authentication for Senior Roles

![Security layers around a web app](images/security-auth.png)

## In simple words

- Authentication = who you are. Authorization = what you can do.
- Store passwords with Argon2 or bcrypt. Never with plain SHA-256.
- Sessions in an httpOnly cookie are simple and easy to revoke. JWTs are stateless but harder to revoke.
- Check the user's role AND ownership on the server for every request.
- Validate input. Use parameterized SQL. Escape output.
- Do not log secrets. Do not put secrets in client code.

**Watch free videos:**
- [OWASP Top 10 explained](https://www.youtube.com/results?search_query=owasp+top+10+explained)
- [OAuth 2.0 and OpenID Connect explained](https://www.youtube.com/results?search_query=oauth2+openid+connect+explained)
- [JWT authentication best practices](https://www.youtube.com/results?search_query=jwt+authentication+best+practices)

**Animation** (it loops by itself): login returns a signed token. Later calls send the token, and the API verifies it without calling the auth server.

![Animated: login, JWT, and a protected API call](images/anim-jwt-auth.svg)

![Animated: In simple words](images/anim-sec-17-1.svg)

---

## Easy example: Create an account and log in

**Short answer:** Never store the password itself. Store a slow salted hash. On login, hash the input again and compare the two hashes.

**Step-by-step flow:**
1. The user signs up with an email and a strong password.
2. The server hashes the password with bcrypt or argon2 and a random salt.
3. Only the email and the hash are stored. The plain password is gone.
4. On login, the server hashes the input and compares it with the stored hash.
5. If they match, the server sets an HttpOnly session cookie.

```python
import bcrypt

hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt())
# at login
ok = bcrypt.checkpw(password.encode(), hashed)
```

![Animated flow: signup, salted hash, store, login compare, session](images/anim-easy-17.svg)

**Why it works:**
- If the database leaks, attackers see only slow salted hashes.
- A random salt makes rainbow tables useless. A slow hash makes guessing costly.
- The cookie is HttpOnly and Secure, so scripts cannot read it and it only travels over HTTPS.
- In an interview: "Passwords are hashed, never encrypted, stored, or logged."

![Animated: Easy example: Create an account and log in](images/anim-sec-17-18.svg)

---

## Q1. Authentication vs authorization, and sessions vs JWT vs OAuth?

**Short answer:** Authentication proves identity. Authorization decides access. A session stores login state on the server and uses a cookie. A JWT is a signed token the server does not store. OAuth 2 is a framework to grant access to another service; OIDC adds identity on top.

**Deep dive:**
- **Sessions:** cookie holds a random ID; server keeps data in Redis/DB. Easy revocation, logout everywhere, small cookie. Needs shared session storage across instances.
- **JWT access tokens:** signed claims (`sub`, `role`, `exp`), checked without a DB lookup. Fits microservices, but revocation is hard. Keep them short-lived and add a refresh token or denylist when needed.
- **Refresh tokens:** long-lived, stored safely (httpOnly cookie or secure storage), rotated on use, revocable server-side.
- **OAuth 2:** delegated access. The user authorizes an app to act on their behalf at a provider. **OIDC** adds an ID token (identity) for login.
- Use OIDC (Google, Auth0, Keycloak, Cognito) instead of building full login identity when you can.
- Authorization models: RBAC (roles), ABAC (attributes), ownership checks. Keep one central check and test it.

![Animated: Q1. Authentication vs authorization, and sessions vs JWT vs OAuth?](images/anim-sec-17-2.svg)

---

## Q2. How should passwords be stored and checked?

**Short answer:** Store a slow hash with a per-user salt: Argon2id (first choice) or bcrypt. Use a work factor that takes about 100 to 500 ms on your server. Compare with a constant-time function. Never store or email plain passwords.

**Deep dive:**
- Hashing is one-way by design. Encryption is reversible and is not the right tool for passwords.
- Argon2id parameters: memory, iterations, parallelism. Tune by measuring on your hardware.
- bcrypt has a 72-byte limit. Pre-hash if you allow very long passwords, or use Argon2.
- Unique salt per password defeats rainbow tables. Never use a global salt.
- Add a pepper stored in a secret manager if you want defense in depth (HMAC the password before hashing).
- Constant-time verify: use the library's `verify` function; do not compare hashes with `==`.
- Migration: old SHA-256 hashes → rehash to Argon2 on next successful login.
- Policy: length matters more than complexity. Allow long passphrases. Check against known-breached password lists, not arbitrary rules.
- Login responses: same message for wrong email and wrong password. Same timing when possible. Rate limit attempts.

![Animated: Q2. How should passwords be stored and checked?](images/anim-sec-17-3.svg)

---

## Q3. What are the common JWT mistakes?

**Short answer:** Trusting the `alg` header, using weak secrets, long-lived tokens without revocation, storing tokens in localStorage (XSS risk), and putting private data in the payload (it is only encoded, not encrypted).

**Deep dive:**
- **`alg: none` and algorithm confusion:** always pass a fixed list of allowed algorithms to the verify function. Never accept the algorithm from the token.
- **Secret strength:** use 256-bit random secrets for HS256, or key pairs for RS256/ES256 when services verify tokens themselves.
- **Validate all claims:** signature, `exp`, `nbf`, `iss`, `aud`. Reject missing claims.
- **Revocation:** keep access tokens short (5 to 15 min). Refresh tokens in the DB/Redis, hashed, rotated on use. Detect reuse: if an old refresh token is used, revoke the whole family.
- **Storage:** httpOnly + Secure + SameSite cookie for browser apps. localStorage is readable by any XSS script.
- **Payload:** base64url is not encryption. Do not put secrets, full PII, or permissions you do not want the user to see.
- **Logout:** deleting the cookie is not revocation. Remove the session server-side or add the token ID to a denylist for the remaining TTL.
- **CSRF:** if you use cookies for auth, add CSRF protection. SameSite helps but is not enough alone for older clients or cross-site GETs.

![Animated: Q3. What are the common JWT mistakes?](images/anim-sec-17-4.svg)

---

## Q4. Explain OAuth 2 flows. Which one should you use?

**Short answer:** For user login in web and mobile apps, use Authorization Code + PKCE. For machine-to-machine, use Client Credentials. Do not use Implicit or Resource Owner Password flows in new systems.

**Deep dive:**
- **Authorization Code + PKCE:**
  1. App sends user to the provider with `code_challenge`.
  2. User logs in and consents.
  3. Provider redirects back with a one-time `code`.
  4. App exchanges `code` + `code_verifier` for tokens over a secure channel.
  - PKCE protects mobile and SPA apps from code interception.
- **Client Credentials:** service calls service with client ID and secret. Use mTLS or private key JWT where available.
- **Refresh token rotation:** new refresh token on each use; old one becomes invalid.
- **Redirect URI:** exact allowlist registered with the provider. No wildcards, no open redirect.
- **State parameter:** random value checked on callback to stop CSRF on the login flow.
- **Scopes:** request the minimum. Verify scopes on the API side, not only in the client.
- Keep tokens server-side when possible (BFF pattern: backend-for-frontend holds tokens for the SPA).
- Do not build your own OAuth server unless it is your product. Use a tested provider.

![Animated: Q4. Explain OAuth 2 flows. Which one should you use?](images/anim-sec-17-5.svg)

---

## Q5. Explain the OWASP risks you should be able to name.

**Short answer:** Broken access control (IDOR), injection (SQL/NoSQL/command), XSS, CSRF, SSRF, insecure deserialization, security misconfiguration, vulnerable dependencies, auth failures. Know one real mitigation for each.

**Deep dive:**
- **Broken access control / IDOR:** the user changes an ID and reads another user's data. Fix: check ownership on every object access, deny by default, tests for "user A cannot access user B's resource".
- **SQL injection:** built query strings. Fix: parameterized queries or an ORM, allowlist sorting columns.
- **XSS:** untrusted data rendered as HTML. Stored, reflected, or DOM-based. Fix: context-aware output escaping, React/Vue auto-escaping, Content-Security-Policy, avoid `dangerouslySetInnerHTML` / `innerHTML` with user data.
- **CSRF:** another site makes the browser send your cookie. Fix: SameSite cookies + CSRF token for state-changing requests; use POST/PUT/DELETE, not GET, for changes.
- **SSRF:** server fetches a URL from user input, reaching internal services or cloud metadata (`169.254.169.254`). Fix: allowlist hosts, block private IPs, disable redirects, use a network egress proxy.
- **Insecure deserialization:** accepting pickled/native objects from untrusted input. Fix: JSON with schema validation.
- **Security misconfiguration:** debug mode on, default passwords, open S3 buckets, permissive CORS, stack traces to users. Fix: hardened config, least privilege, security headers, `DEBUG=False`.
- **Authentication failures:** credential stuffing, weak reset flows, no rate limit, session not rotated after login. Fix: MFA, rate limits, single-use reset tokens, rotate session ID on login.
- **Logging and monitoring failures:** attacks go unseen. Log auth failures and admin actions with request IDs, alert on spikes, protect logs from injection.

![Animated: Q5. Explain the OWASP risks you should be able to name.](images/anim-sec-17-6.svg)

---

## Q6. SameSite, CSRF tokens, and CORS: how do they differ?

**Short answer:** SameSite limits when the browser sends your cookie from another site. A CSRF token proves the request came from your page. CORS lets JavaScript on one origin read responses from another origin. SameSite and CORS are not authorization.

**Deep dive:**
- **SameSite:** `Strict` sends the cookie only on same-site requests; `Lax` sends it on top-level GET navigation (good default); `None` requires `Secure` and sends it everywhere. `Lax` still allows some cross-site GETs, so use POST for changes.
- **CSRF token:** a random per-session token, checked on every state-changing request. Best with double-submit or synchronizer pattern. Required with cookie-based sessions in many setups.
- **CORS:** the browser blocks cross-origin reads unless the server allows the origin with headers. The server must handle preflight `OPTIONS`. Allow an explicit origin list; do not reflect arbitrary `Origin`. Credentials require an exact origin and `Access-Control-Allow-Credentials: true`.
- CORS is enforced by the browser only. `curl` and server-side requests ignore it. Never use CORS as access control.
- If auth uses `Authorization: Bearer` tokens instead of cookies, classic CSRF does not apply (the browser does not attach the token automatically). XSS then becomes the main risk.

![Animated: Q6. SameSite, CSRF tokens, and CORS: how do they differ?](images/anim-sec-17-7.svg)

---

## Q7. How do you handle secrets and dependencies securely?

**Short answer:** Keep secrets in a secret manager or environment variables, never in code, images, or client bundles. Give each service its own least-privilege credentials and rotate them. Lock dependencies and scan them for known vulnerabilities.

**Deep dive:**
- Never commit `.env` files with real secrets. Add them to `.gitignore`. Scan repositories for leaked keys (gitleaks, trufflehog).
- Prefer short-lived cloud credentials via roles/OIDC over long-lived access keys.
- Separate secrets per environment. Dev must not have access to production data.
- Frontend code is public: only `NEXT_PUBLIC_*` style variables may reach the browser. Server secrets stay on the server.
- Logs: mask tokens, passwords, card numbers, and PII. Do not log full request bodies on auth endpoints.
- Dependencies: lockfile in Git, automated updates, `npm audit` / `pip-audit`, avoid abandoned packages, review install scripts. Typosquatting and malicious packages are real attacks.
- Containers: minimal base image, non-root user, no build tools in the runtime image, read-only filesystem where possible.
- Least privilege for DB users, cloud roles, and API keys. Rotate keys on a schedule and after any incident.

![Animated: Q7. How do you handle secrets and dependencies securely?](images/anim-sec-17-8.svg)

---

## Q8. How do you defend against brute force and account abuse?

**Short answer:** Rate limit by IP and by account, use MFA for sensitive accounts, block breached passwords, and lock or challenge after repeated failures. Do not reveal whether an email exists.

**Deep dive:**
- Rate limits: per IP on login and reset endpoints; per account for slow repeated guessing. Return 429 with `Retry-After`.
- Progressive delays and CAPTCHA after several failures. Avoid hard account lockout that lets an attacker deny service to a real user.
- MFA: TOTP or passkeys. Require for admin roles and risky actions. Support recovery codes.
- Password reset: single-use, short-lived tokens (15 to 30 minutes), invalidated on use, not guessable. Never reveal the reset token in the response.
- Monitor: alert on spikes of failed logins, credential stuffing patterns, and logins from impossible locations.
- Signup abuse: email verification, rate limits, and limits on free resources.
- Session handling: rotate the session ID on login and privilege change; expire idle sessions; allow "log out everywhere".

![Animated: Q8. How do you defend against brute force and account abuse?](images/anim-sec-17-9.svg)

---

## Q9. What TLS and browser security headers should a production site have?

**Short answer:** HTTPS everywhere with HSTS, TLS 1.2+ (prefer 1.3), and valid auto-renewed certificates. Add CSP, `X-Content-Type-Options`, `Referrer-Policy`, and frame protection. Use secure cookie flags.

**Deep dive:**
- HTTPS redirects: 301 from HTTP to HTTPS before any auth cookie can be sent.
- HSTS: start with a short max-age, then increase. It tells browsers to use HTTPS only. It is hard to undo, so test first.
- CSP: restrict script/style/image/frame sources. Start with `Content-Security-Policy-Report-Only`, fix violations, then enforce. Nonces or hashes for inline scripts.
- Cookies: `Secure`, `HttpOnly`, `SameSite=Lax/Strict`, narrow `Path` and `Domain`, and short expiry for sessions.
- `X-Content-Type-Options: nosniff` stops MIME sniffing attacks.
- `Referrer-Policy: strict-origin-when-cross-origin` avoids leaking full URLs to third parties.
- Frame protection: CSP `frame-ancestors 'none'` or `X-Frame-Options: DENY` against clickjacking.
- Permissions-Policy: disable camera, mic, geolocation where not needed.
- Certs: automate renewal (ACME/Certbot or managed), alert before expiry, monitor for misconfiguration.

![Animated: Q9. What TLS and browser security headers should a production site have?](images/anim-sec-17-10.svg)

---

## Q10. How do you handle sensitive data, logging, and incidents?

**Short answer:** Collect the minimum data you need. Mask sensitive fields in logs. Restrict who can read production data. Have a plan for token leaks and data breaches: revoke, rotate, scope, fix, notify.

**Deep dive:**
- Data minimization: if you do not need a field, do not store it. Set retention periods and delete old data.
- Masking: log user IDs instead of emails where possible; never log passwords, tokens, card numbers, or full request bodies on auth/payment routes.
- Access: production data access through audited tools, not direct DB access for everyone. Least privilege in dashboards too.
- Backups: encrypt at rest, restrict access, test restores. A backup with PII is a breach risk too.
- Privacy basics: know what personal data you store, where it goes, and how a user can delete it. Do not send PII to third parties without need.
- Incident steps:
  1. Contain: revoke sessions/tokens, rotate leaked keys, block the attack path.
  2. Assess: which accounts, which data, for how long? Use logs and request IDs.
  3. Fix: close the root cause and add a regression test.
  4. Notify: follow legal and company policy if personal data leaked.
  5. Review: blameless postmortem with concrete prevention items.

![Animated: Q10. How do you handle sensitive data, logging, and incidents?](images/anim-sec-17-11.svg)

---

## Q11. Scenario: a user reports they can see another user's data. What do you do?

**Answer structure:**
1. Treat it as a security incident. Confirm and reproduce fast with two test accounts.
2. Contain: if the issue is widespread, disable the endpoint or feature flag, or require re-login/revoke sessions if tokens may be affected.
3. Find the cause: usually a missing ownership check (IDOR) — the endpoint fetches by `id` from the URL/body without checking `user_id`. Or an over-broad query/cache key not scoped by tenant/user.
4. Check scope: query logs (careful, do not log PII more) for access to those IDs by unexpected users. Estimate which records were exposed.
5. Fix: add the ownership/tenant filter in the query and in authorization middleware, not only in the UI. Change cache keys to include tenant/user.
6. Test: add tests that user A gets 403/404 for user B's resources, for every resource type.
7. Prevent: central authorization helper, secure code review checklist, and a test pattern for resource ownership. Notify per policy.

![Animated: Q11. Scenario: a user reports they can see another user's data. What do you do?](images/anim-sec-17-12.svg)

---

## Scenario: an API key or token was leaked in a public repo. What now?

**Answer structure:**
1. Revoke the key/token first. Do not wait for a commit history fix.
2. Rotate the secret and update all services that use it.
3. Check audit logs for misuse before revocation: unusual IPs, volumes, or actions.
4. Remove the secret from the repo and history. Assume it is already copied.
5. Add secret scanning to CI and pre-commit hooks. Move secrets to a secret manager.
6. Review how the leak happened and improve the process.

![Animated: Scenario: an API key or token was leaked in a public repo. What now?](images/anim-sec-17-13.svg)

---

## Q12. How do you secure file uploads?

**Short answer:** Never trust the filename or `Content-Type`. Check magic bytes and size limits, store files in object storage outside the web root, use random names, serve with safe headers, and scan for malware.

**Deep dive:**
- An uploaded `.jpg` can contain HTML or PHP. Check real content with magic bytes, not the extension.
- Limit size before reading the whole body. Reject too many files and zip bombs.
- Store in a private bucket, not in the application folder. Keep private files out of public buckets.
- Serve private files with short-lived signed URLs, or through an endpoint that checks auth and ownership.
- Send `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and a safe `Content-Type` so the browser does not render HTML or JS.
- Scan uploads with antivirus in a queue. Quarantine failures.
- Do not include user input in storage paths. Random keys stop path traversal and enumeration.
- Log uploads with user ID and hash for audits.

![Animated: Q12. How do you secure file uploads?](images/anim-sec-17-15.svg)

---

## Q13. What is the difference between hashing, encryption, and encoding?

**Short answer:** Hashing is one-way and checks integrity (`bcrypt`, `SHA-256`). Encryption is reversible with a key and protects confidentiality (TLS, AES). Encoding only changes the format and is not security (Base64, URL encoding).

**Easy example:**
- Password: hash it with bcrypt. You never need the original.
- Private message: encrypt it with AES. The receiver decrypts it with the key.
- JWT payload: Base64. Anyone can read it, so do not put secrets in it.

**Deep dive:**
- Use fast hashes (SHA-256) for file integrity and signatures. Use slow salted hashes (bcrypt, argon2id) for passwords.
- Encryption needs key management: KMS or Vault, plus rotation. A key next to the data is not protection.
- Base64 is not secret: `echo c2VjcmV0 | base64 -d` prints `secret`.
- Never write your own crypto. Use a maintained library.
- Use TLS in transit and disk or column encryption at rest for sensitive data.
- Ask which property you need: secrecy, integrity, or just a text-safe format.

![Animated: Q13. What is the difference between hashing, encryption, and encoding?](images/anim-sec-17-16.svg)

---

## Q14. What is multi-factor authentication, and how do you add TOTP?

**Short answer:** MFA asks for two different factors: something you know (password), something you have (phone or hardware key), or something you are (fingerprint). TOTP is a 6-digit code made from a shared secret and the current 30-second time window.

**Easy example:** The user scans a QR code in an authenticator app. The server stores the secret encrypted. At login the user sends the password plus the current 6-digit code. The server checks both.

**Deep dive:**
- The secret is unique per user. Show recovery codes once at enrollment.
- Accept the code for the current window plus or minus one step for clock skew. Mark a used code so it cannot be replayed.
- Store the secret encrypted with KMS. Never log codes or secrets.
- SMS codes are weak because of SIM swap. Prefer TOTP or WebAuthn (passkeys, hardware keys).
- Rate-limit MFA checks and lock the account after repeated failures.
- Ask for MFA again on sensitive actions, not only at login.

![Animated: Q14. What is multi-factor authentication, and how do you add TOTP?](images/anim-sec-17-17.svg)

---

## Q15. What is a refresh token, and how do you rotate it?

**Short answer:** An access token is short-lived and sent with API calls. A refresh token is long-lived and only sent to the auth server to get a new access token. With rotation, each use returns a new refresh token and invalidates the old one.

**Easy example:** Login returns an access token valid for 15 minutes and a refresh token valid for 30 days in an HttpOnly cookie. When the access token expires, call `/refresh`. The server returns a new pair and invalidates the old refresh token. A reused old token revokes the whole session family.

**Deep dive:**
- Do not store a refresh token in `localStorage` if XSS is a risk. Prefer an HttpOnly, Secure cookie with SameSite and CSRF protection.
- Store hashed refresh tokens in the database, not plain values.
- Detect refresh token reuse as a theft signal. Revoke the family.
- Give users a device and session list with a revoke action.
- Keep access tokens short so a leaked one has little time to work.
- Rotate signing keys and support a key id (`kid`) in the token header.

![Animated: Q15. What is a refresh token, and how do you rotate it?](images/anim-sec-17-21.svg)

---

## Q16. What is SQL injection, and how do you prevent it?

**Short answer:** SQL injection happens when user input is joined into SQL text and changes the query. Prevent it with parameterized queries or ORM bindings. Never build SQL from strings and user input.

**Easy example:**
```python
# BAD
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")

# GOOD
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
```

**Deep dive:**
- Bound values are sent as data, not parsed as SQL. That kills the normal injection path.
- Table and column names cannot be bound. Whitelist them from a fixed list.
- ORM raw fragments can still be unsafe. Check `extra()`, `RawSQL`, and raw queries.
- Use a database user with the fewest permissions it needs.
- Validate input as defense in depth, but do not rely on validation alone.
- Return generic error pages. Do not show SQL text to users. Log and alert on suspicious input.

![Animated: Q16. What is SQL injection, and how do you prevent it?](images/anim-sec-17-19.svg)

---

## Q17. What is XSS, and how do you prevent it?

**Short answer:** XSS runs attacker JavaScript in another user's browser. Prevent it by escaping output by default, using safe templating, sanitizing allowed HTML, and a strict Content-Security-Policy. Never put untrusted strings into `innerHTML`.

**Easy example:**
```js
el.textContent = userComment;   // safe: text only
// el.innerHTML = userComment;  // dangerous: runs markup
```

**Deep dive:**
- There are three types: reflected XSS in a link, stored XSS in the database, and DOM XSS in client code.
- React escapes text by default. `dangerouslySetInnerHTML` turns that protection off.
- Sanitize rich HTML with a maintained library like DOMPurify, with an allowlist.
- CSP blocks inline scripts and unknown sources. It is a strong second layer.
- HttpOnly cookies protect the session token from theft, but XSS can still act as the user in the page.
- Encode for the context: HTML body, attribute, URL, or JavaScript. Block `javascript:` URLs.

![Animated: Q17. What is XSS, and how do you prevent it?](images/anim-sec-17-20.svg)

---

## Quick revision: top 10 security questions

1. AuthN vs AuthZ; sessions vs JWT vs OIDC
2. Password hashing with Argon2/bcrypt
3. JWT `alg`, expiry, revocation, storage
4. OAuth2 Authorization Code + PKCE
5. IDOR and access control checks
6. SQL injection, XSS, CSRF, SSRF
7. SameSite vs CSRF tokens vs CORS
8. Secrets handling and dependency scanning
9. Brute force protection and MFA
10. Incident steps: revoke, rotate, scope, fix, notify

![Animated: Quick revision: top 10 security questions](images/anim-sec-17-14.svg)
