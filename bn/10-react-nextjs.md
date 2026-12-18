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

## অতিরিক্ত প্রশ্ন ৪: Next.js App Router-এ data কীভাবে fetch আর cache করবেন?

**ছোট উত্তর:** ডিফল্টভাবে server-এ fetch করুন। Next.js `fetch`-এ caching আর revalidation যোগ করে: `cache: "force-cache"` (server component-এ ডিফল্ট), নতুন ডাটার জন্য `cache: "no-store"`, আর সময়ভিত্তিক আপডেটে `next: { revalidate: 60 }`। On-demand revalidation-এ tag ব্যবহার করে `revalidateTag` ডাকুন।

**উদাহরণ:**
```tsx
// app/products/page.tsx (Server Component)
async function getProducts() {
  const res = await fetch("https://api.example.com/products", {
    next: { revalidate: 60, tags: ["products"] },
  });
  if (!res.ok) throw new Error("Failed to load products");
  return res.json();
}

export default async function Page() {
  const products = await getProducts();
  return <ProductList products={products} />;
}
```
```ts
// app/actions.ts (আপডেটের পর Server Action)
"use server";
import { revalidateTag } from "next/cache";
export async function refreshProducts() { revalidateTag("products"); }
```

**বিস্তারিত:**
- `cookies()`, `headers()`, `searchParams`-এর মতো dynamic API route-কে dynamic rendering-এ নেয়।
- User-specific বা live ডাটায় `no-store`। একটু পুরোনো হলেও চলা ডাটায় `revalidate`।
- Client Component-এ secret পাঠাবেন না। API key আর DB client Server Component বা route handler-এ রাখুন।
- Cache tag দিয়ে পুরো page নয়, ঠিক যা বদলেছে তাকেই revalidate করুন।
- API response-এর গঠন ভুল হলে ব্যবহারের আগে boundary-তে Zod দিয়ে যাচাই করুন।
- Client Component-এ caching, retry, background refresh-এর জন্য SWR বা TanStack Query ব্যবহার করুন।

**সিনিয়র উত্তর:** কোন ডাটা নতুন হতে হবে আর কোনটি cache করা যায় জানুন। একই page-এ cached আর per-user ডাটা মেশানো এক user-এর ডাটা আরেকজনের কাছে ফাঁসের সাধারণ কারণ।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৪: Next.js App Router-এ data কীভাবে fetch আর cache করবেন?](../images/anim-bn-sec-10-30.svg)

---

## অতিরিক্ত প্রশ্ন ৫: Next.js-এ Suspense, loading.tsx আর error.tsx কীভাবে কাজ করে?

**ছোট উত্তর:** Server component লোড হওয়ার সময় `loading.tsx` আর `<Suspense>` fallback দেখায়, আর বাকি page একসাথে stream হতে পারে। `error.tsx` হলো Client Component error boundary: নিজের segment-এর render আর data error ধরে reset বোতাম দেখায়।

**উদাহরণ:**
```tsx
// app/dashboard/loading.tsx
export default function Loading() {
  return <p>Loading dashboard...</p>;
}

// app/dashboard/error.tsx
"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert">
      <h2>Something went wrong</h2>
      <p>{error.message}</p>
      <button onClick={() => reset()}>Try again</button>
    </div>
  );
}

// Suspense দিয়ে ধীর একটি section stream করুন
<Suspense fallback={<p>Loading orders...</p>}>
  <Orders />
</Suspense>
```

**বিস্তারিত:**
- `loading.tsx` পুরো route segment-এর জন্য Suspense boundary বানায়। ছোট অংশ ধীর হলে লোকাল `<Suspense>` ব্যবহার করুন।
- `error.tsx` নিজের layout বা root layout-এর error ধরে না। Root error-এর জন্য `global-error.tsx` দিন।
- `useEffect` বা server hook-এ error log করুন; production-এ user-কে stack trace বা internal message দেখাবেন না।
- Segment আবার render করতে `reset()` ডাকুন। পুরো reload দরকার হলে mutation-এর পর `router.refresh()`।
- Suspense-এর ভেতরের ধীর server component পরে stream হয়; দ্রুত heading সাথে সাথে দেখা যায়, ফলে perceived speed বাড়ে।
- ঝুঁকিপূর্ণ widget-এর চারপাশে error boundary দিন, যাতে একটা ভাঙা card পুরো page ফাঁকা না করে।

**সিনিয়র উত্তর:** Error UI-তে পরের ধাপ দিন, শুধু "error" নয়। Retry বোতাম দিন, navigation চালু রাখুন, আর segment কতবার error করে মাপুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৫: Next.js-এ Suspense, loading.tsx আর error.tsx কীভাবে কাজ করে?](../images/anim-bn-sec-10-23.svg)

---

## অতিরিক্ত প্রশ্ন ৬: React-এ state management কীভাবে বাছবেন?

**ছোট উত্তর:** Local state দিয়ে শুরু করুন। Server ডাটা server-state library-তে রাখুন (TanStack Query, SWR, বা framework-এর cache)। Theme বা auth-এর মতো ছোট global মানে Context। জটিল আপডেটসহ অনেক component-এ shared client state দরকার হলে তবেই Zustand বা Redux।

**উদাহরণ:**
```tsx
// TanStack Query দিয়ে server state
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

function useOrders() {
  return useQuery({
    queryKey: ["orders"],
    queryFn: () => fetch("/api/orders").then((r) => r.json()),
    staleTime: 30_000,
  });
}

function CreateOrder() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (body) => fetch("/api/orders", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orders"] }),
  });
  return <button onClick={() => mutation.mutate({ item: "book", qty: 1 })}>Buy</button>;
}
```

**বিস্তারিত:**
- আগে state ভাগ করুন: server ডাটা, URL state, form state, local UI state, আর global client state। প্রতিটির জন্য ভালো tool আছে।
- Server ডাটা Redux বা Context-এ কপি করবেন না; তাতে দুটি source of truth তৈরি হয়।
- Filter, page number, search URL-এ রাখা ভালো, কারণ user শেয়ার আর bookmark করতে পারে।
- Re-render কমাতে Context বিষয় অনুযায়ী ভাগ করুন (theme বনাম auth)। Provider value memoize করুন।
- শুধু client state-এ Zustand ছোট আর সহজ। Devtools, কড়া নিয়ম আর বড় team দরকার হলে Redux Toolkit ভালো।
- State যেখানে ব্যবহৃত হয় তার কাছে রাখুন। দুটি sibling-এ শেয়ার দরকার হলে তবেই উপরে তুলুন।

**সিনিয়র উত্তর:** বেশিরভাগ "state সমস্যা" আসলে server-cache সমস্যা। Server-state library ব্যবহার করলে অনেক custom code মুছে যায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৬: React-এ state management কীভাবে বাছবেন?](../images/anim-bn-sec-10-24.svg)

---

## অতিরিক্ত প্রশ্ন ৭: React-এ অপ্রয়োজনীয় re-render কীভাবে এড়াবেন?

**ছোট উত্তর:** State যতটা সম্ভব নিচে রাখুন, বড় component ভাগ করুন, prop স্থির রাখুন, আর list-এ স্থির key দিন। React Profiler আসল সমস্যা দেখানোর পরেই `React.memo`, `useMemo`, `useCallback` ব্যবহার করুন। সব জায়গায় memo যোগ করার চেয়ে গঠন ঠিক করা সাধারণত ভালো।

**উদাহরণ:**
```tsx
const Row = React.memo(function Row({ item, onSelect }: { item: Item; onSelect: (id: string) => void }) {
  return <li onClick={() => onSelect(item.id)}>{item.name}</li>;
});

function List({ items }: { items: Item[] }) {
  const handleSelect = useCallback((id: string) => {
    // select logic
  }, []);
  return (
    <ul>
      {items.map((it) => (
        <Row key={it.id} item={it} onSelect={handleSelect} />
      ))}
    </ul>
  );
}
```

**বিস্তারিত:**
- নতুন object, array, বা inline arrow function প্রতি render-এ নতুন prop। প্রতিবার `style={{ color: "red" }}` দিলে `React.memo` কাজ করে না।
- ব্যয়বহুল হিসাবে `useMemo`, memoized child-এ পাঠানো handler-এ `useCallback`। সস্তা মানে এটি বাঁচানোর চেয়ে বেশি খরচ করতে পারে।
- Function দিয়ে `useState` (`setState((v) => v + 1)`) পুরোনো মান আর বাড়তি dependency এড়ায়।
- State নিচে নামান: শুধু একটি panel-কে প্রভাবিত করা search input পুরো page re-render করাবে না।
- List-এর key-তে ID দিন, array index নয়, বিশেষত যে list বারবার সাজায়।
- প্রতি keystroke-এ বদলানো Context value প্রতিটি consumer re-render করায়। Context ভাগ করুন বা store selector ব্যবহার করুন।

**সিনিয়র উত্তর:** অপটিমাইজের আগে React Profiler দিয়ে মাপুন। Parent-এর object prop-এর কারণে যে memoized component আবার re-render করে, সেটা শুধু অপচয় আর কঠিন কোড।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৭: React-এ অপ্রয়োজনীয় re-render কীভাবে এড়াবেন?](../images/anim-bn-sec-10-25.svg)

---

## অতিরিক্ত প্রশ্ন ৮: React আর Next.js-এ optimistic update কীভাবে করবেন?

**ছোট উত্তর:** সাথে সাথে UI বদলান, request পাঠান, ব্যর্থ হলে ফিরিয়ে আনুন। Server Action-এ React `useOptimistic` দেয়, আর TanStack Query-তে rollback callback-সহ `onMutate`। Next.js-এ request সফল হলে server ডাটাও revalidate করুন।

**উদাহরণ:**
```tsx
"use client";
import { useOptimistic, useTransition } from "react";

export function LikeButton({ liked, likeAction }: { liked: boolean; likeAction: () => Promise<void> }) {
  const [optimisticLiked, setOptimisticLiked] = useOptimistic(liked);
  const [pending, startTransition] = useTransition();

  return (
    <button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          setOptimisticLiked(!optimisticLiked);
          await likeAction();
        })
      }
    >
      {optimisticLiked ? "Liked" : "Like"}
    </button>
  );
}
```

**বিস্তারিত:**
- Optimistic update দ্রুত, কম ঝুঁকির কাজে: like, toggle, cart quantity। Payment বা server ফল আগে দরকার এমন কাজে নয়।
- Temp ID দিয়ে অস্থায়ী item দিন, response-এর পর আসলটি বসান।
- ব্যর্থ হলে state ফিরিয়ে আনুন আর message দেখান। বদলানোর আগে আগের state-এর কপি রাখুন।
- Pending অবস্থায় বোতাম disable করুন বা idempotency key দিয়ে double click সামলান।
- Next.js-এ mutation-এর পর `revalidatePath` বা `revalidateTag` ডাকুন, যাতে server component নতুন ডাটা দেখায়।
- Server-কেই সত্যের উৎস রাখুন; optimistic state শুধু অস্থায়ী দৃশ্য।

**সিনিয়র উত্তর:** Rollback user-কে বিভ্রান্ত করতে পারে, তাই স্পষ্ট toast দিন আর error লুকাবেন না। নেটওয়ার্ক ব্যর্থ হলেও optimistic UI সঠিক থাকতে হবে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৮: React আর Next.js-এ optimistic update কীভাবে করবেন?](../images/anim-bn-sec-10-26.svg)

---

## অতিরিক্ত প্রশ্ন ৯: Next.js route handler আর Server Action কীভাবে সুরক্ষিত করবেন?

**ছোট উত্তর:** এগুলোকে public API ভাবুন। প্রতি request-এ server-এ auth আর role দেখুন, Zod দিয়ে input যাচাই করুন, state বদলানো action-এ CSRF/origin দেখুন, rate limit দিন, আর secret বা বিস্তারিত error কখনো ফেরত দেবেন না। Middleware সাহায্য করে, কিন্তু auth চেক ডাটার কাছেই থাকতে হবে।

**উদাহরণ:**
```ts
// app/api/orders/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";

const Body = z.object({ item: z.string().min(1), qty: z.number().int().min(1).max(10) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const order = await db.orders.create({ userId: session.userId, ...parsed.data });
  return NextResponse.json({ id: order.id }, { status: 201 });
}
```

**বিস্তারিত:**
- লুকানো বোতাম বা client-side চেক নিরাপত্তা নয়। যে কেউ সরাসরি endpoint ডাকতে পারে।
- Server-এ session থেকে user নিন, request body-র `userId` থেকে নয়।
- Server Action-এও auth চেক করতে হবে। CSRF সুরক্ষায় `Origin`/`Host` header যাচাই করুন।
- `NEXT_PUBLIC_` শুধু ব্রাউজারে নিরাপদ মানের জন্য। Database URL আর API key server-only রাখুন।
- Login, signup, আর ব্যয়বহুল endpoint প্রতি user আর প্রতি IP limit করুন।
- Client-কে সাধারণ error message দিন; বিস্তারিত server-এ request ID-সহ log করুন।

**সিনিয়র উত্তর:** শুধু user logged in কি না নয়, নির্দিষ্ট resource-এ অনুমতি আছে কি না দেখুন (যেমন এই user এই order দেখতে পারবে কি?)। এতে IDOR বাগ আটকায়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৯: Next.js route handler আর Server Action কীভাবে সুরক্ষিত করবেন?](../images/anim-bn-sec-10-27.svg)

---

## অতিরিক্ত প্রশ্ন ১০: React-এ infinite scroll বা pagination কীভাবে যোগ করবেন?

**ছোট উত্তর:** সহজ page-এ URL query param আর page number। Infinite scroll-এ cursor-ভিত্তিক API আর TanStack Query-র `useInfiniteQuery`। Sentinel element-এ `IntersectionObserver` দিয়ে পরের page লোড করুন, আর API পরের cursor না দিলে থামুন।

**উদাহরণ:**
```tsx
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

function useFeed() {
  return useInfiniteQuery({
    queryKey: ["feed"],
    queryFn: ({ pageParam }) =>
      fetch(`/api/feed?cursor=${pageParam ?? ""}`).then((r) => r.json()),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export default function Feed() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useFeed();
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && fetchNextPage());
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, fetchNextPage]);

  return (
    <>
      {data?.pages.flatMap((p) => p.items).map((it) => <Post key={it.id} {...it} />)}
      <div ref={sentinel}>{isFetchingNextPage ? "Loading..." : null}</div>
    </>
  );
}
```

**বিস্তারিত:**
- Row যোগ বা মুছলে cursor pagination স্থির থাকে। Offset pagination লেখার সময় row বাদ দেয় বা বারবার দেখায়।
- প্রতি render-এ observer effect আবার চালাবেন না; স্থির মানে dependency দিন আর cleanup করুন।
- Loading row আর "end of list" message দিন। Error অবস্থায় retry বোতাম দিন।
- Detail page থেকে ফিরে এলে scroll অবস্থান রাখুন, বা page cache করুন।
- SEO গুরুত্বপূর্ণ হলে প্রথম page server-এ render করুন।
- Page size-এ সীমা দিন, যাতে একটি request পুরো table না টানে।

**সিনিয়র উত্তর:** Footer বা navigation হারিয়ে গেলে infinite scroll keyboard আর screen-reader user-এর ক্ষতি করে। Accessibility আর SEO গুরুত্বপূর্ণ হলে "Load more" বোতাম বা page link দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১০: React-এ infinite scroll বা pagination কীভাবে যোগ করবেন?](../images/anim-bn-sec-10-28.svg)

---

## অতিরিক্ত প্রশ্ন ১১: React অ্যাপ কীভাবে accessible করবেন?

**ছোট উত্তর:** আগে semantic HTML (`button`, `a`, `label`, `nav`, heading), প্রতিটি কাজ keyboard দিয়ে করা যায় কি না দেখুন, focus style দৃশ্যমান রাখুন, ছবিতে আসল `alt` দিন, আর HTML-এ উপযুক্ত element না থাকলেই ARIA ব্যবহার করুন। Keyboard, zoom, আর screen reader দিয়ে টেস্ট করুন।

**উদাহরণ:**
```tsx
export function SearchForm({ onSearch }: { onSearch: (q: string) => void }) {
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(q);
      }}
    >
      <label htmlFor="search-input">Search products</label>
      <input
        id="search-input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-describedby="search-help"
      />
      <p id="search-help">Press Enter to search.</p>
      <button type="submit">Search</button>
    </form>
  );
}
```

**বিস্তারিত:**
- কাজের জন্য `<button>`, navigation-এর জন্য `<a>`/`<Link>`। `onClick` দেওয়া `div` ডিফল্টে keyboard-accessible নয়।
- প্রতিটি form input-এ label দরকার। `placeholder` label নয়।
- Async ফল আসলে status message-এ `aria-live="polite"` দিন।
- Route বদল আর modal খোলা/বন্ধে focus রাখুন। Dialog-এর ভেতরে focus আটকে রাখুন আর বন্ধ হলে trigger-এ ফেরত দিন।
- Focus outline মুছবেন না। বরং উচ্চ contrast করুন।
- সাধারণ সমস্যার জন্য `jest-axe` বা `@axe-core/react` দিয়ে টেস্ট করুন, আর আসল flow শুধু keyboard দিয়ে টেস্ট করুন।

**সিনিয়র উত্তর:** Accessibility correctness-এর শর্ত, বাড়তি সুবিধা নয়। এটি SEO, mobile ব্যবহার, আর testability-ও বাড়ায়। Code review-তে অন্য যেকোনো বাগের মতোই এটি দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১১: React অ্যাপ কীভাবে accessible করবেন?](../images/anim-bn-sec-10-29.svg)

---

## অতিরিক্ত প্রশ্ন ১২: বড় Next.js অ্যাপ কীভাবে সাজাবেন?

**ছোট উত্তর:** ফাইলের ধরন নয়, feature অনুযায়ী কোড ভাগ করুন। Route ফাইল পাতলা রাখুন আর UI, data access, টেস্ট feature ফোল্ডারে রাখুন। Server Component ডিফল্ট রাখুন আর `"use client"` ছোট leaf component-এ নামান। শেয়ার করা UI আর helper স্পষ্ট সীমানাসহ `components/` আর `lib/`-এ রাখুন।

**উদাহরণ:**
```text
app/
  (shop)/
    products/page.tsx          # Server Component: fetch + layout
    products/[id]/page.tsx
  api/orders/route.ts
features/
  products/
    components/ProductCard.tsx
    components/AddToCart.tsx   # "use client"
    queries.ts                 # server data access
    schema.ts                  # Zod schemas
lib/
  db.ts
  auth.ts
```

**বিস্তারিত:**
- যে feature ব্যবহার করে তার সাথেই ফাইল রাখুন। Feature ফোল্ডার সরানো, টেস্ট করা, মুছা সহজ।
- `page.tsx`-কে data loading আর composition-এ মনোযোগী রাখুন; markup component-এ সরান।
- Server-only কোড (DB, secret) Client Component import করবে না। `server-only` package বা আলাদা ফোল্ডার ব্যবহার করুন।
- URL segment না বাড়িয়ে layout শেয়ার করতে route group `(shop)` ব্যবহার করুন।
- বিশাল `utils/` ফোল্ডার এড়ান। Helper-এর নাম কাজ অনুযায়ী দিন।
- `tsconfig.json`-এ import alias (`@/features/...`) দিন, যাতে path ছোট আর স্থির থাকে।

**সিনিয়র উত্তর:** সীমানাই architecture। Server কোড client-এ import করা কঠিন করুন, আর এক feature-এর কোড খুঁজে পাওয়া সহজ করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১২: বড় Next.js অ্যাপ কীভাবে সাজাবেন?](../images/anim-bn-sec-10-38.svg)

---

## অতিরিক্ত প্রশ্ন ১৩: Next.js-এ middleware কীভাবে কাজ করে, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** `middleware.ts` request route-এ পৌঁছানোর আগে চলে। Redirect, locale শনাক্তকরণ, আর দ্রুত auth চেকের জন্য (যেমন session cookie না থাকলে login-এ পাঠানো) ব্যবহার করুন। পূর্ণ অনুমতির জন্য এর উপর ভরসা করবেন না; page, route handler, বা Server Action-এ আবার permission দেখুন।

**উদাহরণ:**
```ts
// middleware.ts
import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const token = req.cookies.get("session")?.value;
  const isProtected = req.nextUrl.pathname.startsWith("/dashboard");
  if (isProtected && !token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
```

**বিস্তারিত:**
- Middleware ডিফল্টে Edge runtime-এ চলে। Node API বা database access নেই। দ্রুত আর ছোট রাখুন।
- Cookie নকল বা মেয়াদোত্তীর্ণ হতে পারে। Middleware শুধু উপস্থিতি দেখে; server-কেই session আর role যাচাই করতে হবে।
- `matcher` দিন, যাতে static ফাইল, ছবি, বা সব API route-এ middleware না চলে।
- Server component করতে পারলে middleware-এ ভারী redirect বা A/B logic করবেন না।
- Session refresh দরকার হলে response-এ cookie বা header সেট করুন।
- Redirect loop সাবধানে টেস্ট করুন: `/login` protected matcher-এ পড়া উচিত নয়।

**সিনিয়র উত্তর:** Middleware হলো দরজার প্রহরী, তালা নয়। ডাটা পড়া বা লেখার জায়গাতেই অনুমতি নিশ্চিত করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৩: Next.js-এ middleware কীভাবে কাজ করে, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-10-31.svg)

---

## অতিরিক্ত প্রশ্ন ১৪: Next.js-এ internationalization (i18n) কীভাবে যোগ করবেন?

**ছোট উত্তর:** URL-এ locale রাখুন (`/en/...`, `/bn/...`), অনুবাদ JSON বা TypeScript dictionary-তে রাখুন, আর server-এ শুধু বর্তমান locale-এর dictionary লোড করুন। তারিখ, সংখ্যা, plural-এ `Intl` ব্যবহার করুন। `<html>`-এ `lang` attribute দিন আর SEO-র জন্য `hreflang` link দিন।

**উদাহরণ:**
```tsx
// app/[locale]/layout.tsx
export default async function Layout({ children, params }: { children: React.ReactNode; params: { locale: string } }) {
  const dict = (await import(`@/messages/${params.locale}.json`)).default;
  return (
    <html lang={params.locale}>
      <body>{children}</body>
    </html>
  );
}

// messages/bn.json
// { "cart": { "title": "আপনার কার্ট", "items": "{count}টি পণ্য" } }
```

**বিস্তারিত:**
- URL-এ locale cache আর শেয়ার করা যায়। শুধু cookie-তে locale CDN আর SEO-র জন্য কঠিন।
- সব ভাষা client-এ পাঠাবেন না। Server-এ dictionary লোড করুন আর Client Component-এর দরকারি string দিন।
- Plural, gender, interpolation-এ ICU message format বা `next-intl`-এর মতো library ব্যবহার করুন।
- তারিখ আর সংখ্যা `Intl.DateTimeFormat` আর `Intl.NumberFormat` দিয়ে ফরম্যাট করুন, হাতে string জোড়া দিয়ে নয়।
- `Accept-Language` বা সেভ করা পছন্দ দিয়ে `/`-কে user-এর locale-এ redirect করুন।
- প্রতি locale-এ `hreflang` alternate আর অনূদিত metadata দিন।

**সিনিয়র উত্তর:** অনুবাদ শুধু টেক্সট বদল নয়। Layout-কে লম্বা শব্দ, ডান-থেকে-বাম script, আর ভিন্ন তারিখ-সংখ্যার ফরম্যাট সামলাতে হবে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৪: Next.js-এ internationalization (i18n) কীভাবে যোগ করবেন?](../images/anim-bn-sec-10-32.svg)

---

## অতিরিক্ত প্রশ্ন ১৫: Flash ছাড়া React বা Next.js-এ dark mode কীভাবে যোগ করবেন?

**ছোট উত্তর:** পছন্দ `localStorage`-এ রাখুন আর page আঁকার আগেই `<html>`-এ `data-theme` attribute সেট করুন। রঙের জন্য CSS variable ব্যবহার করুন। Next.js-এ root layout-এ ছোট inline script দিন, বা `next-themes`-এর মতো library ব্যবহার করুন।

**উদাহরণ:**
```tsx
// app/layout.tsx
const themeScript = `
(function(){try{
  var t = localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
}catch(e){}})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
```

**বিস্তারিত:**
- Server হালকা HTML render করে client hydration-এর পর বদলালে flash হয়। Inline script আঁকার আগে চলে, তাই flash হয় না।
- Attribute আলাদা হলে `<html>`-এ `suppressHydrationWarning` hydration warning এড়ায়।
- CSS variable (`--bg`, `--text`) আর `[data-theme="dark"]` override ব্যবহার করুন। Component-এ theme prop লাগবে না।
- প্রথম ভিজিটে `prefers-color-scheme` মানুন, তারপর user-এর স্পষ্ট পছন্দ মনে রাখুন।
- Script ছোট আর নিরাপদ রাখুন। তাতে user input পড়বেন না।
- Contrast, ছবি, আর chart দুটি theme-এ টেস্ট করুন।

**সিনিয়র উত্তর:** Theme উপস্থাপনার বিষয়। এটি CSS আর একটি ছোট script-এ রাখুন, পুরো অ্যাপ re-render করা global React state-এ নয়।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৫: Flash ছাড়া React বা Next.js-এ dark mode কীভাবে যোগ করবেন?](../images/anim-bn-sec-10-33.svg)

---

## অতিরিক্ত প্রশ্ন ১৬: React component ভালোভাবে কীভাবে টেস্ট করবেন?

**ছোট উত্তর:** User যা দেখে সেই আচরণ টেস্ট করুন, internal state নয়। Testing Library-তে role আর label দিয়ে query করুন, click আর typing-এ `userEvent`, আর HTTP mock-এ MSW ব্যবহার করুন। কাজের পর screen-এ কী আসে তা assert করুন। গুরুত্বপূর্ণ flow-এ কয়েকটি Playwright টেস্ট যোগ করুন।

**উদাহরণ:**
```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../test/server";

it("shows an error when login fails", async () => {
  server.use(
    http.post("/api/login", () => HttpResponse.json({ error: "Invalid credentials" }, { status: 401 }))
  );
  render(<LoginForm />);
  await userEvent.type(screen.getByLabelText(/email/i), "a@example.com");
  await userEvent.type(screen.getByLabelText(/password/i), "wrong");
  await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/invalid credentials/i);
});
```

**বিস্তারিত:**
- Role, label, বা text দিয়ে query করুন। অন্য উপায় না থাকলে তবেই `data-testid`।
- Async UI-তে `findBy*`, আর দরকার হলেই `waitFor`।
- Network boundary-তে MSW দিয়ে mock করুন, যাতে component আসল fetch কোড ব্যবহার করে।
- Hook call সংখ্যা বা internal state-এর মতো implementation detail টেস্ট করবেন না।
- প্রতি data view-এ loading, empty, error, আর success অবস্থা টেস্ট করুন।
- Unit টেস্ট দ্রুত রাখুন; login, checkout, আর গুরুত্বপূর্ণ end-to-end পথে Playwright।

**সিনিয়র উত্তর:** CSS class rename বা hook refactor-এ যে টেস্ট ভাঙে, সেটা খারাপ টেস্ট। User কী করতে আর দেখতে পারে তা টেস্ট করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৬: React component ভালোভাবে কীভাবে টেস্ট করবেন?](../images/anim-bn-sec-10-34.svg)

---

## অতিরিক্ত প্রশ্ন ১৭: Next.js-এ ছবি, font, আর media কীভাবে অপটিমাইজ করবেন?

**ছোট উত্তর:** ছবিতে `next/image` ব্যবহার করুন, যাতে Next.js resize করে আধুনিক ফরম্যাটে দেয়। Responsive ছবিতে `sizes`, আর শুধু hero ছবিতে `priority`। Font নিজে host করতে `next/font`, যা layout shift কমায়। ভাঁজের নিচের media lazy-load করুন আর video compress করুন।

**উদাহরণ:**
```tsx
import Image from "next/image";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export default function Hero() {
  return (
    <main className={inter.className}>
      <Image
        src="/hero.webp"
        alt="Team working on a dashboard"
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 1200px"
      />
    </main>
  );
}
```

**বিস্তারিত:**
- Layout shift আটকাতে সবসময় `width` আর `height` দিন (বা size দেওয়া parent-এ `fill`)।
- `priority` ব্রাউজারকে ছবি আগে লোড করতে বলে। শুধু সবচেয়ে বড় above-the-fold ছবিতে ব্যবহার করুন।
- Remote ছবির hostname `next.config.js`-এর `images.remotePatterns`-এ দিতে হবে।
- `next/font` build সময়ে font নামায় আর নিজের domain থেকে দেয়, যা third-party request কমায় আর CLS কমায়।
- WebP বা AVIF ব্যবহার করুন, ৪ MB hero ছবি পাঠাবেন না।
- Video-তে poster ছবি, `preload="none"`, আর caption দিন।

**সিনিয়র উত্তর:** ছবিই সাধারণত page weight-এর সবচেয়ে বড় অংশ। Performance budget দিন আর প্রতিটি পরিবর্তনের পর Lighthouse বা WebPageTest দেখুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৭: Next.js-এ ছবি, font, আর media কীভাবে অপটিমাইজ করবেন?](../images/anim-bn-sec-10-35.svg)

---

## অতিরিক্ত প্রশ্ন ১৮: React বা Next.js অ্যাপে Core Web Vitals কীভাবে ভালো করবেন?

**ছোট উত্তর:** আগে আসল user-এর ডাটা Web Vitals report বা RUM দিয়ে মাপুন। তারপর সবচেয়ে বড় সমস্যা ঠিক করুন: LCP (দ্রুত hero ছবি, server rendering, caching), INP (কম client JavaScript, লম্বা task ভাঙা), আর CLS (ছবি, ad, font-এর জায়গা আগে রাখা)।

**উদাহরণ:**
```tsx
// app/layout.tsx
import { SpeedInsights } from "@vercel/speed-insights/next";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
```

**বিস্তারিত:**
- LCP: মূল content server-এ render করুন, hero ছবি preload করুন, above-the-fold content-এ শুধু client spinner এড়ান।
- INP: কম JavaScript পাঠান, Server Component ব্যবহার করুন, ভারী widget `next/dynamic` দিয়ে ভাগ করুন, আর লম্বা task-এ yield করুন।
- CLS: ছবির dimension দিন, banner-এর জায়গা রাখুন, মিলে যাওয়া fallback metric-সহ `font-display: swap`।
- LCP ছবি lazy-load করবেন না। অনেক নিচের ছবি lazy-load করুন।
- CDN ব্যবহার করুন আর static asset লম্বা `max-age` আর hashed নামে cache করুন।
- শুধু দ্রুত ল্যাপটপে নয়, মাঝারি mobile আর ধীর নেটওয়ার্কে মাপুন।

**সিনিয়র উত্তর:** Core Web Vitals একটি product metric, একবারের audit নয়। Production-এ p75 ট্র্যাক করুন আর release খারাপ করলে alert দিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৮: React বা Next.js অ্যাপে Core Web Vitals কীভাবে ভালো করবেন?](../images/anim-bn-sec-10-36.svg)

---

## অতিরিক্ত প্রশ্ন ১৯: React আর Next.js-এ file upload কীভাবে সামলাবেন?

**ছোট উত্তর:** `FormData`-সহ form আর `<input type="file">` ব্যবহার করুন। Next.js-এ Route Handler বা Server Action-এ পাঠান, server-এ size আর type যাচাই করুন, আর object storage-এ রাখুন। বড় ফাইলে upload progress দেখান আর client-এর ফাইলের নাম বা MIME type কখনো বিশ্বাস করবেন না।

**উদাহরণ:**
```tsx
"use client";
import { useState } from "react";

export function AvatarUpload() {
  const [status, setStatus] = useState("");
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("avatar");
    if (!(file instanceof File) || file.size > 2 * 1024 * 1024) {
      setStatus("File must be 2 MB or smaller");
      return;
    }
    setStatus("Uploading...");
    const res = await fetch("/api/avatar", { method: "POST", body: form });
    setStatus(res.ok ? "Uploaded" : "Upload failed");
  }
  return (
    <form onSubmit={onSubmit}>
      <input type="file" name="avatar" accept="image/png,image/jpeg" required />
      <button type="submit">Upload</button>
      <p role="status">{status}</p>
    </form>
  );
}
```

**বিস্তারিত:**
- Client-side চেক শুধু user experience-এর জন্য। Size, type, আর auth চেক server-এ আবার করুন।
- বড় ফাইলে Route Handler বা সরাসরি S3 presigned upload ব্যবহার করুন; Server Action-এর body size limit আছে।
- Random object key বানান আর আসল নাম metadata হিসেবে রাখুন।
- শুধু extension বা MIME header নয়, magic bytes যাচাই করুন।
- ফাইল বড় হলে `XMLHttpRequest` বা library দিয়ে progress দেখান; `fetch`-এ upload progress সীমিত।
- ব্যর্থ upload পরিষ্কার করুন আর retention policy দিন।

**সিনিয়র উত্তর:** Upload অবিশ্বস্ত input। Proxy আর server-এ size সীমিত করুন, ফাইল scan বা আলাদা করুন, আর সম্ভব হলে আলাদা domain বা signed URL থেকে পরিবেশন করুন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১৯: React আর Next.js-এ file upload কীভাবে সামলাবেন?](../images/anim-bn-sec-10-37.svg)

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
