# ১০. React ও Next.js (সিনিয়র রোল)

![React ও Next.js-এর রেন্ডারিং মোড](../images/react-nextjs-rendering.png)

## সহজ কথায়

- React পুরোনো UI-এর সাথে নতুন UI মিলিয়ে দেখে, তারপর শুধু যে অংশ আলাদা সেগুলো বদলায়।
- Key দিয়ে React লিস্টের আইটেমগুলো রেন্ডারে রেন্ডারে মেলাতে পারে।
- `useEffect` বাইরের সিস্টেমের জন্য: নেটওয়ার্ক, টাইমার, সাবস্ক্রিপশন।
- Next.js-এ Server Component ডাটা আনে। Client Component ক্লিক আর state সামলায়।
- লগইন আর রোল সবসময় সার্ভারে যাচাই করুন।
- অপটিমাইজ করার আগে মাপুন। React Profiler ব্যবহার করুন।

**ফ্রি ভিডিও দেখুন:**
- [React hooks explained](https://www.youtube.com/results?search_query=react+hooks+explained)
- [Next.js App Router Server Components](https://www.youtube.com/results?search_query=nextjs+app+router+server+components)
- [React rendering and reconciliation](https://www.youtube.com/results?search_query=react+rendering+reconciliation+explained)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): state বদলালে React নতুন tree বানায়, পুরোনো tree-এর সাথে মেলায়, আর শুধু বদলানো node commit করে।

![অ্যানিমেশন: React render, diff ও commit](../images/anim-react-render.svg)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-10-1.svg)

---

## সহজ উদাহরণ: React-এ Like বোতামে ক্লিক

**ছোট উত্তর:** ক্লিক state বদলায়। React নতুন tree বানায়, পুরোনো tree-এর সাথে মেলায়, আর শুধু যে লেখাটা আলাদা সেটা বদলায়।

**ধাপে ধাপে:**
1. ইউজার Like বোতামে ক্লিক করে। `onClick` চলে।
2. `setLikes(likes + 1)` state বদলায় আর একটি render দেয়।
3. React নতুন count নিয়ে component render করে।
4. React নতুন tree-কে পুরোনো tree-এর সাথে মেলায়।
5. শুধু count লেখাটা বদলেছে, তাই React একটি DOM node বদলায়।

```jsx
function LikeButton() {
  const [likes, setLikes] = useState(10);
  return (
    <button onClick={() => setLikes((n) => n + 1)}>
      Like ({likes})
    </button>
  );
}
```

![চলমান ফ্লো: Like ক্লিক → state → diff → commit](../images/anim-bn-10.svg)

**কী হচ্ছে:** স্ক্রিন state-কে অনুসরণ করে। DOM নিজে হাতে বদলাতে হয় না।

**কেন হচ্ছে:** দ্রুত পরপর আপডেট হলেও `setLikes(n => n + 1)` নিরাপদ, কারণ এটি আগের মান নিয়ে হিসাব করে। ছোট component কম কাজ করে।

**ইন্টারভিউ টিপ:** বলুন, "State change → render → diff → শুধু বদলানো অংশ commit।"

![অ্যানিমেশন: সহজ উদাহরণ: React-এ Like বোতামে ক্লিক](../images/anim-bn-sec-10-2.svg)

---

## প্রশ্ন ১. React-এর rendering ও reconciliation কীভাবে কাজ করে?

**ছোট উত্তর:** React element-এর একটি tree বানায়, আগের tree-এর সাথে মেলায় (reconciliation), আর সবচেয়ে কম DOM পরিবর্তন প্রয়োগ করে। Key দিয়ে React লিস্টের আইটেমগুলো রেন্ডারে রেন্ডারে মেলাতে পারে।

**বিস্তারিত:**
- Render হলো state/props থেকে UI-এর বর্ণনায় একটি function call। Commit DOM পরিবর্তন প্রয়োগ করে।
- Reconciliation element-এর type আর `key` দিয়ে children মেলায়। একই type → জায়গায় আপডেট। আলাদা type → unmount করে আবার mount।
- **Key:** sibling-দের মধ্যে স্থির ও অনন্য হতে হবে। লিস্ট সাজালে/যোগ করলে/মুছলে array index ব্যবহার করবেন না — এতে ভুল state আর বাড়তি আপডেট হয়।
- State আপডেট batch হয়। এক event handler-এ কয়েকটি `setState` এক render ঘটায়।
- StrictMode (dev)-এ React render function দুবার ডাকতে পারে, অশুদ্ধ কোড ধরার জন্য। Render-এ props/state বদলাবেন না, side effect করবেন না।
- Fiber architecture interruption, priority আর concurrent rendering দেয়।
- React 19-এ Actions, `use()` hook আর auto-memoize করা compiler আছে। দাবি করার আগে নিজের version-এর feature জানুন।

**সিনিয়র উত্তর:** Render সস্তা; আসল খরচ commit আর layout-এ। অপটিমাইজের আগে React Profiler দিয়ে মাপুন।

![অ্যানিমেশন: প্রশ্ন ১. React-এর rendering ও reconciliation কীভাবে কাজ করে?](../images/anim-bn-sec-10-3.svg)

---

## প্রশ্ন ২. Hooks-এর নিয়ম আর lifecycle-এর সমতুল্য কী?

**ছোট উত্তর:** Hook প্রতিটি render-এ একই ক্রমে চলে, তাই শর্ত ছাড়া top level-এ ডাকতে হবে। `useEffect` commit-এর পরে চলে। `useLayoutEffect` paint-এর আগে চলে। Dependency ঠিক করে effect কখন আবার চলবে।

**বিস্তারিত:**
- `useState`, `useReducer` state-এর জন্য; `useRef` এমন মানের জন্য যা render ঘটায় না; `useMemo`/`useCallback` স্থির reference রাখতে; `useContext` শেয়ার করা মানের জন্য।
- `useEffect(fn, deps)`:
  - deps নেই → প্রতিটি render-এর পরে চলে।
  - `[]` → mount-এ একবার, unmount-এ cleanup।
  - `[a, b]` → `a` বা `b` বদলালে চলে। তুলনা `Object.is` দিয়ে।
  - Cleanup function ফেরত দিলে request, timer, subscription বাতিল হয়।
- **useEffect-এ fetch** race তৈরি করে: response উল্টো ক্রমে আসতে পারে। `AbortController` বা library (TanStack Query, SWR) ব্যবহার করুন।
- Stale closure: effect/callback পুরোনো state/props ধরে রাখে। Dependency, functional update বা ref দিয়ে ঠিক করুন।
- `useEffect` বাইরের সিস্টেমের সাথে sync-এর জন্য, state বের করার জন্য নয়। Render-এ মান হিসাব করুন; দামি হিসাব `useMemo`-তে।
- Custom hook পুনর্ব্যবহারযোগ্য logic বের করে; এটি composition, shared state নয়।

**Scenario — "effect অসীম লুপে চলছে":**
1. Dependency array দেখুন: প্রতি render-এ নতুন object/array/function বানালে identity বদলায়।
2. Memoize করুন, effect-এর ভেতরে নিন, বা primitive-এ depend করুন।
3. Effect এমন `setState` ডাকছে কি না দেখুন যার মান প্রতি বার নতুন reference।
4. ESLint `react-hooks/exhaustive-deps` নিয়ম ব্যবহার করুন আর warning নয়, কারণ ঠিক করুন।

![অ্যানিমেশন: প্রশ্ন ২. Hooks-এর নিয়ম আর lifecycle-এর সমতুল্য কী?](../images/anim-bn-sec-10-4.svg)

---

## প্রশ্ন ৩. বড় React অ্যাপে state কীভাবে সামলাবেন?

**ছোট উত্তর:** State যতটা সম্ভব local রাখুন। sibling-দের দরকার হলে তবেই উপরে তুলুন। কম বদলানো global মানের জন্য context। দূরের ডাটার জন্য server-state library, জটিল client state-এর জন্য store (Zustand/Redux Toolkit)।

**বিস্তারিত:**
- State ভাগ করুন:
  - **Server state:** API থেকে ডাটা। Cache, revalidate, dedupe → TanStack Query/SWR। হাতে Redux-এ কপি করবেন না।
  - **URL state:** filter, pagination, tab → router query।
  - **Form state:** local, বা react-hook-form।
  - **Global client state:** auth, theme, feature flag, cart → context/store।
- Context বদলালে প্রতিটি consumer আবার render হয়। Context ভাগ করুন আর মান memoize করুন; ঘন ঘন বদলানো ডাটা এক বিশাল context-এ রাখবেন না।
- Redux Toolkit: predictable, devtools, জটিল আপডেটে ভালো; বেশি boilerplate। Zustand: কম API, কম ঝামেলা।
- Derived state কপি করবেন না। হিসাব করুন।
- লিস্ট একাধিক view-তে শেয়ার হলে entity normalize করুন।
- শুধু যা দরকার তা persist করুন (localStorage-এ XSS আর quota সমস্যা আছে)।

![অ্যানিমেশন: প্রশ্ন ৩. বড় React অ্যাপে state কীভাবে সামলাবেন?](../images/anim-bn-sec-10-5.svg)

---

## প্রশ্ন ৪. React-এর performance কীভাবে অপটিমাইজ করবেন?

**ছোট উত্তর:** আগে Profiler দিয়ে bottleneck খুঁজুন। তারপর অপ্রয়োজনীয় render কমান, bundle ভাগ করুন, ভারী component lazy-load করুন, লম্বা লিস্ট virtualize করুন, ধীর ডাটা fetch ঠিক করুন।

**বিস্তারিত:**
- মাপুন: React DevTools Profiler, Web Vitals (LCP, INP, CLS), Lighthouse। অন্ধভাবে অপটিমাইজ করবেন না।
- Render কমান:
  - `React.memo` দিয়ে child memoize করুন আর props স্থির রাখুন (`useCallback`, `useMemo`)।
  - State নিচে নামান যাতে শুধু প্রভাবিত subtree render হয়।
  - Context ভাগ করুন।
- লিস্ট: `key` স্থির, হাজারো row-এর জন্য windowing (TanStack Virtual/react-window)।
- Code splitting: `React.lazy` + `Suspense`, route-level splitting, ভারী library (chart, editor) dynamic import।
- ছবি: সঠিক size/format, lazy loading, layout shift ঠেকাতে `width`/`height`।
- অন্যান্য: দামি input debounce, render-এ ভারী কাজ নয়, অগুরুত্বপূর্ণ কাজ `useTransition`/`useDeferredValue` দিয়ে পিছিয়ে দিন।
- সাধারণ ভুল: সব জায়গায় `useMemo`। Memoization-এর খরচ আছে; মাপা hot spot আর দরকারি reference stability-তে ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ৪. React-এর performance কীভাবে অপটিমাইজ করবেন?](../images/anim-bn-sec-10-6.svg)

---

## প্রশ্ন ৫. React-এর rendering মোড: SSR, SSG, ISR, CSR

| মোড | HTML কখন তৈরি হয় | ভালো যেখানে | খরচ |
|------|------------------|--------------|------|
| CSR | ব্রাউজারে | লগইনের পেছনের dashboard, খুব dynamic UI | প্রথম paint ফাঁকা, SEO খারাপ |
| SSR | প্রতি request-এ | SEO দরকারি ব্যক্তিগত পাতা | প্রতি request-এ সার্ভার খরচ ও latency |
| SSG | Build time-এ | Marketing পাতা, docs, blog | Rebuild না হওয়া পর্যন্ত পুরোনো |
| ISR | Build + background revalidate | বদলায় কিন্তু প্রতি request-এ নয় এমন কনটেন্ট | সামান্য পুরোনো ডাটা; framework-নির্ভর |

**বিস্তারিত:**
- Hydration সার্ভারের HTML-এ React জুড়ে দেয়। সার্ভার আর ক্লায়েন্টের output আলাদা হলে hydration error হয়।
- Streaming SSR HTML টুকরো করে পাঠায়, তাই ইউজার আগে কনটেন্ট দেখে।
- Partial Prerendering (নতুন Next.js) static shell-এর সাথে dynamic ফাঁক মেলায়।
- অ্যাপ নয়, প্রতি route-এ মোড বাছুন। Product page: static shell + dynamic দাম/cart component।
- Cache-Control আর CDN আচরণও rendering মোডের মতোই গুরুত্বপূর্ণ।

![অ্যানিমেশন: প্রশ্ন ৫. React-এর rendering মোড: SSR, SSG, ISR, CSR](../images/anim-bn-sec-10-7.svg)

---

## প্রশ্ন ৬. Next.js App Router কী, আর Server বনাম Client Component কখন?

**ছোট উত্তর:** App Router ডিফল্টে React Server Component ব্যবহার করে। Server Component সার্ভারে চলে (ডাটা, secret, JS পাঠায় না)। Client Component (`"use client"`) ব্রাউজারে চলে (state, effect, event handler, browser API)।

**বিস্তারিত:**
- Layout আর page নেস্টেড ফোল্ডার: `app/products/page.tsx`, `app/products/[id]/page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`।
- Server Component `async` হতে পারে আর সরাসরি DB বা internal API query করতে পারে। Hook বা browser API ব্যবহার করতে পারে না।
- Server Component Client Component import করতে পারে। Client boundary হলো `"use client"` ফাইল; তার সব import client code হয়।
- Server থেকে Client-এ props serializable হতে হবে। Server Action ছাড়া function পাঠানো যায় না।
- ডাটা fetch: Server Component-এ `fetch`, caching আর revalidation option সহ। Next.js 15-এ `fetch` ডিফল্টে cache করে না, আর `cookies()`, `headers()`, `params`, `searchParams` async। নিজের version দেখুন।
- **Server Action:** mutation-এর জন্য client থেকে ডাকা server function; input validate করুন আর সার্ভারে authorization দেখুন।
- Auth: মোটা redirect-এর জন্য middleware, কিন্তু আসল যাচাই server layer/data access-এ। Middleware একা security boundary নয়।
- Webhook/public API-র জন্য Route Handler (`route.ts`)।
- Client Component-এ secret ফাঁস করবেন না — সেখানে সবকিছু public।

**Scenario — "আপডেটের পর পাতায় পুরোনো ডাটা":**
1. কোন cache layer পুরোনো তা বের করুন: browser/router cache, `fetch` data cache, full route cache, CDN, বা DB read replica।
2. Mutation-এর পর `revalidatePath`/`revalidateTag`, বা route-কে dynamic করুন।
3. Response-এর `Cache-Control` header দেখুন।
4. নতুন incognito session-এ যাচাই করুন আর server log দেখুন।

![অ্যানিমেশন: প্রশ্ন ৬. Next.js App Router কী, আর Server বনাম Client Component কখন?](../images/anim-bn-sec-10-8.svg)

---

## প্রশ্ন ৭. Next.js-এ authentication ও authorization কীভাবে করবেন?

**ছোট উত্তর:** Auth সার্ভারে করুন। Session/token-এর জন্য httpOnly cookie। UX-এর জন্য middleware আর security-এর জন্য layout/page/action-এ server-side যাচাই। ক্লায়েন্টকে কখনো বিশ্বাস করবেন না।

**বিস্তারিত:**
- বিকল্প: Auth.js/NextAuth, Clerk, Redis/DB-তে নিজের session, বা external identity provider (OIDC)।
- Cookie session: `httpOnly`, `Secure`, `SameSite=Lax/Strict`। Cookie-নির্ভর mutation-এ CSRF সুরক্ষা।
- Middleware unauthenticated ইউজারকে redirect করতে পারে, কিন্তু প্রতিটি server action, route handler আর data fetch-এ role/ownership দেখুন।
- Access token localStorage-এ রাখবেন না (XSS পড়তে পারে)। সার্ভারে বা httpOnly cookie-তে রাখুন।
- Token ভাগ করুন: সংবেদনশীল API call সার্ভারে রাখুন যাতে token ব্রাউজারে না পৌঁছায়।
- RBAC/ABAC: একটাই শেয়ার করা authorization function, টেস্ট করা।
- Logout: সার্ভারের session/refresh token বাতিল করুন; শুধু cookie মুছবেন না।

![অ্যানিমেশন: প্রশ্ন ৭. Next.js-এ authentication ও authorization কীভাবে করবেন?](../images/anim-bn-sec-10-9.svg)

---

## প্রশ্ন ৮. Next.js-এ hydration error বা শুধু production-এ হওয়া bug কীভাবে debug করবেন?

**ছোট উত্তর:** Hydration error হয় যখন সার্ভার আর ক্লায়েন্ট আলাদা output দেয়: তারিখ/timezone, `Math.random`, `window` চেক, ভুল HTML nesting, বা render-এ localStorage পড়া। Production-only bug সাধারণত env var, caching বা minification থেকে আসে।

**বিস্তারিত:**
- Hydration সমাধান: সময়/random শুধু ক্লায়েন্টে (mount/effect-এর পরে) দেখান, `suppressHydrationWarning` শুধু সত্যিকারের ইচ্ছাকৃত mismatch-এ (timestamp), বৈধ HTML নিশ্চিত করুন (`<p>`-এর ভেতরে `<div>` নয়), render-এ browser-only API পড়বেন না।
- Warning-এর আশপাশে server HTML আর client DOM মেলান।
- Production-only:
  - `NEXT_PUBLIC_*` env var build time-এ inline হয়। Build-এর পরে বদলালে rebuild ছাড়া কাজ করে না।
  - Prefix ছাড়া server-only secret client code-এ পাওয়া যায় না।
  - CDN/build cache নতুন ডাটা লুকাতে পারে।
  - Source map বন্ধ থাকতে পারে; staging deploy-এ চালু করে minified stack debug করুন।
- Error monitoring (Sentry) release tag আর source map সহ।
- Platform-কে দোষ দেওয়ার আগে production build locally চালান (`next build && next start`)।

![অ্যানিমেশন: প্রশ্ন ৮. Next.js-এ hydration error বা শুধু production-এ হওয়া bug কীভাবে debug ](../images/anim-bn-sec-10-10.svg)

---

## প্রশ্ন ৯. React ও Next.js অ্যাপ কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** Logic আর component Vitest/Jest + Testing Library দিয়ে unit-test করুন। Page/action integration-test করুন। গুরুত্বপূর্ণ user flow Playwright দিয়ে E2E-test করুন। Implementation নয়, behavior টেস্ট করুন।

**বিস্তারিত:**
- Testing Library: role/label দিয়ে query (accessible), user event simulate, দৃশ্যমান behavior assert। বড় tree snapshot আর internal state টেস্ট করবেন না।
- নেটওয়ার্ক MSW দিয়ে mock করুন। দরকারে Next.js router/module mock করুন।
- App Router টেস্টিং: Server Component E2E দিয়ে বা data layer আলাদা টেস্ট করে যাচাই করুন; unit test Client Component আর hook-এর জন্য।
- E2E: login, signup, checkout, গুরুত্বপূর্ণ form, permission boundary। Non-semantic element-এ স্থির test ID।
- Edge case: loading, empty, error state, ধীর নেটওয়ার্ক, unauthorized।
- CI: প্রতি PR-এ unit test, main/staging-এ E2E। E2E suite ছোট আর দ্রুত রাখুন।

![অ্যানিমেশন: প্রশ্ন ৯. React ও Next.js অ্যাপ কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-10-11.svg)

---

## প্রশ্ন ১০. React ও Next.js-এ form আর validation কীভাবে করবেন?

**ছোট উত্তর:** একটাই শেয়ার করা schema-কে সত্যের উৎস ধরে সার্ভারে validate করুন, আর দ্রুত feedback-এর জন্য ক্লায়েন্টে। Form state local রাখুন, response থেকে field error দেখান, শুধু request চলাকালীন submit বন্ধ রাখুন।

**বিস্তারিত:**
- একটি schema (যেমন Zod) বানান আর API/Server Action আর client form দুই জায়গায় ব্যবহার করুন।
- React Hook Form বা native form action ব্যবহার করুন। বড় form-এ প্রতি field-এ `useState` নয়।
- Field-এর পাশে error দেখান, উপরে সারসংক্ষেপও। ব্যর্থ হলে ইউজারের লেখা রাখুন।
- Pending, success, error state সামলান। Pending flag দিয়ে double submit ঠেকান।
- Server Action আর route handler-এ আবার auth আর permission দেখুন। Client চেক শুধু UX।
- Optimistic update-এ request ব্যর্থ হলে rollback পথ রাখুন।
- Validation rule pure function হিসেবে টেস্ট করুন, আর submit পথ একবার end-to-end টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১০. React ও Next.js-এ form আর validation কীভাবে করবেন?](../images/anim-bn-sec-10-12.svg)

---

## প্রশ্ন ১১. JSX কী, আর props বনাম state-এর পার্থক্য?

**ছোট উত্তর:** JSX হলো JavaScript-এর ভেতরে HTML-এর মতো syntax। এটি `React.createElement` call-এ compile হয়। Props parent থেকে আসা read-only input। State component-এর নিজের ডাটা, যা বদলানো যায় আর বদলালে re-render হয়।

**উদাহরণ:**
```jsx
function Counter({ label }) {          // prop
  const [count, setCount] = useState(0); // state
  return <button onClick={() => setCount(count + 1)}>{label}: {count}</button>;
}
```

**বিস্তারিত:**
- `{expr}` JavaScript বসায়। `class`-এর বদলে `className`, আর camelCase attribute।
- Component একটি root ফেরত দেয়। কয়েকটি node-এর জন্য fragment `<>...</>`।
- Props বা state সরাসরি বদলাবেন না। Setter ডাকুন, বা updater form।
- ডাটা props দিয়ে নিচে যায়। Event callback prop দিয়ে উপরে ওঠে।
- State আপডেট batch হয়। Render-এ হিসাব করা যায় এমন মানের state দরকার নেই।
- দুটি component-এ একই বদলানো ডাটা দরকার হলে নিকটতম parent-এ তুলুন।

![অ্যানিমেশন: প্রশ্ন ১১. JSX কী, আর props বনাম state-এর পার্থক্য?](../images/anim-bn-sec-10-13.svg)

---

## প্রশ্ন ১২. React Context কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Context parent-কে অনেক descendant-এর সাথে মান শেয়ার করতে দেয়, প্রতি level-এ prop না পাঠিয়ে। কম বদলানো app-wide মানের জন্য: theme, current user, ভাষা। Local UI state component-এ রাখুন।

**উদাহরণ:**
```jsx
const ThemeContext = createContext("light");

function App() {
  return (
    <ThemeContext.Provider value="dark">
      <Toolbar />
    </ThemeContext.Provider>
  );
}

function Toolbar() {
  const theme = useContext(ThemeContext);
  return <div className={theme}>...</div>;
}
```

**বিস্তারিত:**
- Context component-এর বাইরে বানান। অ্যাপ একবার উপরে wrap করুন।
- Provider value বদলালে প্রতিটি consumer re-render হয়। Object value `useMemo` দিয়ে memoize করুন।
- Context পূর্ণ state manager নয়। `useState` বা `useReducer`-এর সাথে মেলান।
- দ্রুত বদলানো মান (টাইপিং input) চওড়া context-এ রাখবেন না। Local state বা store।
- Default value missing provider লুকাতে পারে। Throw করা custom hook debug সহজ করে।

![অ্যানিমেশন: প্রশ্ন ১২. React Context কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-10-14.svg)

---

## প্রশ্ন ১৩. Next.js App Router-এ routing কীভাবে কাজ করে?

**ছোট উত্তর:** ফোল্ডার URL segment ঠিক করে। বিশেষ ফাইল UI ঠিক করে: `page.tsx` route, `layout.tsx` page wrap করে আর navigation-এ state রাখে, `loading.tsx` fallback দেখায়, `error.tsx` error ধরে, `route.ts` API endpoint বানায়।

**উদাহরণ:**
```text
app/
  layout.tsx           # root layout
  posts/
    page.tsx           # /posts
    layout.tsx         # wraps /posts and /posts/[id]
    [id]/
      page.tsx         # /posts/123
      loading.tsx      # shown while the page loads
```

**বিস্তারিত:**
- `[id]`-এর মতো dynamic segment route param হয়। `page.tsx` `params` পায়।
- `(marketing)`-এর মতো route group URL segment না বাড়িয়ে ফাইল সাজায়।
- Child page-এ navigate করলে layout আবার render হয় না, যদি তার ডাটা না বদলায়।
- `not-found.tsx` missing route সামলায়। `error.tsx` Client Component।
- Server Component ডিফল্ট। State বা browser API দরকার হলেই `"use client"`।
- Route ফাইল ছোট রাখুন। শেয়ার করা UI সাধারণ component-এ।

![অ্যানিমেশন: প্রশ্ন ১৩. Next.js App Router-এ routing কীভাবে কাজ করে?](../images/anim-bn-sec-10-15.svg)

---

## প্রশ্ন ১৪. Next.js-এ Server Actions কী?

**ছোট উত্তর:** Server Action হলো `"use server"` দেওয়া async function, যা সার্ভারে চলে আর Server বা Client Component থেকে ডাকা যায়। একই অ্যাপে form submit আর ডাটা বদলাতে সাধারণত ব্যবহৃত হয়।

**উদাহরণ:**
```tsx
"use server";
import { revalidatePath } from "next/cache";

export async function createPost(formData: FormData) {
  await db.post.create({ data: { title: String(formData.get("title")) } });
  revalidatePath("/posts");
}
```
```tsx
<form action={createPost}>
  <input name="title" />
  <button type="submit">Save</button>
</form>
```

**বিস্তারিত:**
- Server Action ভেতরে আসলে একটি public endpoint। সবসময় ভেতরে auth দেখুন আর input validate করুন।
- Hydration-এর আগেও form কাজ করে, তাই JavaScript বন্ধ থাকলেও basic submit চলে।
- Client Component-এ pending state আর error message-এর জন্য `useActionState`।
- লেখার পরে cache নতুন করতে `revalidatePath` বা `revalidateTag`।
- Server Action নিজের অ্যাপের জন্য। Public বা third-party client-এর জন্য REST/GraphQL API দরকার।
- প্রতিটি action rate-limit আর authorize করুন। Hidden field বিশ্বাস করবেন না।

![অ্যানিমেশন: প্রশ্ন ১৪. Next.js-এ Server Actions কী?](../images/anim-bn-sec-10-16.svg)

---

## প্রশ্ন ১৫. Custom hook কী, আর কীভাবে লিখবেন?

**ছোট উত্তর:** Custom hook এমন function যার নাম `use` দিয়ে শুরু আর যা অন্য React hook ডাকে। এটি component-দের মধ্যে stateful logic শেয়ার করে। State নিজে শেয়ার করে না, যদি না state বাইরে থাকে (Context বা store)।

**উদাহরণ:**
```jsx
function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = () => setOn((v) => !v);
  return [on, toggle];
}

function Panel() {
  const [open, toggle] = useToggle();
  return <button onClick={toggle}>{open ? "Hide" : "Show"}</button>;
}
```

**বিস্তারিত:**
- Hook-এর প্রতিটি call-এর নিজের state। দুটি component শেয়ার করে না।
- Hook-এর নিয়ম মানুন: top level-এ ডাকুন, শর্তে নয়।
- বারবার লেখা effect logic (fetch, subscription) hook-এ বের করুন।
- সহজ মানে array, নামসহ মানে object ফেরত দিন।
- Hook একটাই স্পষ্ট কাজ করবে। অনেক অসম্পর্কিত effect-এর "god hook" নয়।
- Test renderer দিয়ে বা hook ব্যবহার করা component টেস্ট করে custom hook টেস্ট করুন।

![অ্যানিমেশন: প্রশ্ন ১৫. Custom hook কী, আর কীভাবে লিখবেন?](../images/anim-bn-sec-10-17.svg)

---

## অতিরিক্ত প্রশ্ন ১: React-এ `useMemo` আর `useCallback` কখন দরকার?

**ছোট উত্তর:** দরকার হলে, মাপার পরে। `useMemo` দামি হিসাবের ফল ধরে রাখে। `useCallback` function-এর identity ধরে রাখে, যাতে `React.memo` করা child অকারণে re-render না হয়। ছোট হিসাবে এগুলো বাড়তি জটিলতা।

**বিস্তারিত:**
- `useMemo(() => compute(a), [a])` — `a` না বদলালে আগের ফল।
- `useCallback(fn, [deps])` — `useMemo(() => fn, deps)`-এর সমান।
- Dependency ভুল হলে পুরোনো মান (stale value) ধরে রাখে — বাগ।
- Context-এর object value memoize করলে সব consumer বাঁচে।
- আগে Profiler দিয়ে দেখুন render সত্যিই সমস্যা কি না।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: React-এ useMemo আর useCallback কখন দরকার?](../images/anim-bn-sec-10-18.svg)

---

## অতিরিক্ত প্রশ্ন ২: Next.js-এ image আর font কীভাবে অপটিমাইজ করবেন?

**ছোট উত্তর:** `next/image` ব্যবহার করুন — সঠিক size, format (WebP/AVIF), lazy load আর layout shift ঠেকায়। Font-এর জন্য `next/font` — self-host, preload, আর layout shift কমায়।

**বিস্তারিত:**
- `width`/`height` বা `fill` দিন, নাহলে CLS বাড়ে।
- প্রথম দৃশ্যমান ছবিতে `priority` দিন; বাকিগুলো lazy।
- Remote image host `next.config`-এ allow করুন।
- `next/font/google` build time-এ font নামায়, তাই runtime-এ Google-এ request যায় না।
- বড় hero ছবি সঠিক breakpoint-এ `sizes` দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Next.js-এ image আর font কীভাবে অপটিমাইজ করবেন?](../images/anim-bn-sec-10-19.svg)

---

## অতিরিক্ত প্রশ্ন ৩: React-এ error boundary কী, আর কীভাবে ব্যবহার করবেন?

**ছোট উত্তর:** Error boundary একটি component যা child tree-এর render error ধরে fallback UI দেখায়, পুরো অ্যাপ সাদা হয়ে যায় না। Class component-এ `getDerivedStateFromError`/`componentDidCatch`, বা library (react-error-boundary) দিয়ে।

**বিস্তারিত:**
- Event handler, async code বা SSR-এর error boundary ধরে না — সেগুলো আলাদা সামলাতে হবে।
- Route/feature ধরে boundary দিন, যাতে এক অংশ ভাঙলে বাকি অ্যাপ চলে।
- Error log করুন (Sentry) আর "আবার চেষ্টা" বোতাম দিন।
- Next.js-এ `error.tsx` route segment-এর error boundary।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: React-এ error boundary কী, আর কীভাবে ব্যবহার করবেন?](../images/anim-bn-sec-10-20.svg)

---

## Scenario প্রশ্ন

**"Component বারবার re-render হচ্ছে, অথচ state বদলাচ্ছে না।"**
- Parent প্রতি render-এ নতুন object/array/function prop পাঠাচ্ছে কি না দেখুন।
- Context value প্রতি render-এ নতুন object কি না দেখুন।
- `useEffect`-এ dependency ভুলে অসীম লুপ হচ্ছে কি না দেখুন।
- React Profiler-এ "why did this render" দেখুন।

**"Production-এ ছবি/লিংক ভাঙছে, local-এ ঠিক।"**
- `NEXT_PUBLIC_*` env var build time-এ inline — build-এর সময় সেট ছিল কি না দেখুন।
- Relative path বনাম base path/CDN দেখুন।
- Server-only secret client-এ ব্যবহার হচ্ছে কি না দেখুন।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-10-21.svg)

---

## দ্রুত রিভিশন: React/Next.js-এর সেরা ১০ প্রশ্ন

1. Reconciliation আর key
2. Hook-এর নিয়ম আর effect dependency
3. State-এর ধরন: server, URL, local, global
4. Memoization আর মাপা performance
5. SSR বনাম SSG বনাম ISR বনাম CSR
6. Server বনাম Client Component
7. Next.js-এ ডাটা fetch, caching, revalidation
8. Auth: middleware বনাম server-side যাচাই
9. Hydration error আর production-only bug
10. টেস্টিং কৌশল: Testing Library + MSW + Playwright

![অ্যানিমেশন: দ্রুত রিভিশন: React/Next.js-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-10-22.svg)
