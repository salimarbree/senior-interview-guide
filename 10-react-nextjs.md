# 10. React and Next.js for Senior Roles

![React and Next.js rendering modes](images/react-nextjs-rendering.png)

## In simple words

- React compares the old UI with the new UI, then changes only the parts that differ.
- Keys help React match list items across renders.
- `useEffect` is for outside systems: network, timers, subscriptions.
- In Next.js, Server Components fetch data. Client Components handle clicks and state.
- Always check login and role on the server.
- Measure before you optimize. Use the React Profiler.

**Watch free videos:**
- [React hooks explained](https://www.youtube.com/results?search_query=react+hooks+explained)
- [Next.js App Router Server Components](https://www.youtube.com/results?search_query=nextjs+app+router+server+components)
- [React rendering and reconciliation](https://www.youtube.com/results?search_query=react+rendering+reconciliation+explained)

**Animation** (it loops by itself): after a state change, React renders a new tree, compares it with the old tree, and commits only the changed nodes.

![Animated: React render, diff, and commit](images/anim-react-render.svg)

![Animated: In simple words](images/anim-sec-10-1.svg)

---

## Easy example: Click the Like button in React

**Short answer:** A click changes state. React renders a new tree, compares it with the old tree, and changes only the text that differs.

**Step-by-step flow:**
1. The user clicks the Like button. `onClick` runs.
2. `setLikes(likes + 1)` updates the state and schedules a render.
3. React renders the component with the new count.
4. React compares the new tree with the old tree.
5. Only the count text changed, so React updates one DOM node.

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

![Animated flow: clicking Like changes state, diff, and commit](images/anim-easy-10.svg)

**Why it works:**
- The screen follows state. You never edit the DOM by hand.
- The updater form `setLikes(n => n + 1)` is safe when updates happen fast.
- Small, focused components re-render less work.
- In an interview: "State change -> render -> diff -> commit only what changed."

![Animated: Easy example: Click the Like button in React](images/anim-sec-10-15.svg)

---

## Q1. How does React rendering and reconciliation work?

**Short answer:** React builds a tree of elements, compares it with the previous tree (reconciliation), and applies the minimum DOM changes. Keys let React match list items across renders.

**Deep dive:**
- A render is a function call from state/props to a description of UI. Commit applies DOM changes.
- Reconciliation uses element type and `key` to match children. Same type → update in place. Different type → unmount and remount.
- **Keys:** must be stable and unique among siblings. Do not use array index when the list reorders/inserts/deletes — it causes wrong state and wasted updates.
- State updates are batched. Multiple `setState` calls in one event handler cause one render.
- React may call the render function twice in StrictMode (dev) to expose impure code. Never mutate props/state or do side effects during render.
- Fiber architecture allows interruption, prioritization, and concurrent rendering.
- React 19 adds Actions, the `use()` hook, and a compiler that auto-memoizes. Know what your version supports before claiming features.

**What a senior answer adds:** Rendering is cheap; committing and layout are the costs. Measure with React Profiler before optimizing.

![Animated: Q1. How does React rendering and reconciliation work?](images/anim-sec-10-2.svg)

---

## Q2. Explain hooks rules and the lifecycle equivalents.

**Short answer:** Hooks run in the same order every render, so they must be called unconditionally at the top level. `useEffect` runs after commit. `useLayoutEffect` runs before paint. Dependencies control when effects re-run.

**Deep dive:**
- `useState`, `useReducer` for state; `useRef` for mutable values that do not trigger renders; `useMemo`/`useCallback` to keep stable references; `useContext` for shared values.
- `useEffect(fn, deps)`:
  - No deps → runs after every render.
  - `[]` → runs once on mount, cleanup on unmount.
  - `[a, b]` → runs when `a` or `b` changes. Compare with `Object.is`.
  - Return a cleanup function to cancel requests, timers, subscriptions.
- **Fetching in useEffect** has races: responses can arrive out of order. Use `AbortController` or a library (TanStack Query, SWR) for caching, retries, deduplication.
- Stale closures: an effect or callback captures old state/props. Fix with dependency array, functional updates, or a ref.
- `useEffect` is for syncing with outside systems, not for deriving state. Derive values during render; compute expensive values with `useMemo`.
- Custom hooks: extract reusable logic; they are composition, not shared state.

**Scenario — "effect runs in an infinite loop":**
1. Check the dependency array: an object/array/function created every render changes identity each time.
2. Memoize it, move it inside the effect, or depend on primitives.
3. Check that the effect calls `setState` with a value that is a new reference every time.
4. Use the ESLint `react-hooks/exhaustive-deps` rule and fix the cause, not the warning.

![Animated: Q2. Explain hooks rules and the lifecycle equivalents.](images/anim-sec-10-3.svg)

---

## Q3. How do you manage state in a large React app?

**Short answer:** Keep state as local as possible. Lift it only when siblings need it. Use context for low-frequency global values. Use a server-state library for remote data and a store (Zustand/Redux Toolkit) for complex client state.

**Deep dive:**
- Classify state:
  - **Server state:** data from APIs. Cache, revalidate, dedupe → TanStack Query/SWR. Do not copy it into Redux by hand.
  - **URL state:** filters, pagination, tabs → router query.
  - **Form state:** local, or react-hook-form.
  - **Global client state:** auth, theme, feature flags, cart → context/store.
- Context re-renders every consumer on change. Split contexts and memoize values; avoid putting frequently changing data in one giant context.
- Redux Toolkit: predictable, devtools, good for complex updates and audit; more boilerplate. Zustand: minimal API, less ceremony.
- Avoid duplicating derived state. Compute it.
- Normalize entities when lists are shared across views.
- Persist only what you must (localStorage has XSS and quota concerns).

![Animated: Q3. How do you manage state in a large React app?](images/anim-sec-10-4.svg)

---

## Q4. How do you optimize React performance?

**Short answer:** Find the bottleneck first with the Profiler. Then reduce unnecessary renders, split bundles, lazy-load heavy components, virtualize long lists, and fix slow data fetching.

**Deep dive:**
- Measure: React DevTools Profiler, Web Vitals (LCP, INP, CLS), Lighthouse. Do not optimize blindly.
- Reduce renders:
  - Memoize child components with `React.memo` and keep props stable (`useCallback`, `useMemo`).
  - Move state down so only the affected subtree re-renders.
  - Split context.
- Lists: `key` stable, windowing (TanStack Virtual/react-window) for thousands of rows.
- Code splitting: `React.lazy` + `Suspense`, route-level splitting, dynamic import for heavy libraries (charts, editors).
- Images: correct size/format, lazy loading, `width`/`height` to prevent layout shift.
- Other: debounce expensive inputs, avoid heavy work in render, defer non-critical work with `useTransition`/`useDeferredValue`.
- Common mistake: `useMemo` everywhere. Memoization has cost and complexity; use it for measured hot spots and referential stability that matters.

![Animated: Q4. How do you optimize React performance?](images/anim-sec-10-5.svg)

---

## Q5. Explain React rendering models: SSR, SSG, ISR, CSR.

| Mode | When HTML is built | Good for | Trade-off |
|------|--------------------|----------|-----------|
| CSR | In the browser | Dashboards behind login, highly dynamic UI | Blank first paint, worse SEO |
| SSR | On each request | Personalized pages needing SEO | Server cost and latency per request |
| SSG | At build time | Marketing pages, docs, blogs | Stale until rebuild |
| ISR | Build + background revalidate | Content that changes but not per request | Slightly stale data; framework-specific |

**Deep dive:**
- Hydration attaches React to server HTML. Mismatch between server and client output causes hydration errors.
- Streaming SSR sends HTML in chunks so users see content earlier.
- Partial Prerendering (newer Next.js) mixes static shell with dynamic holes.
- Choose per route, not per app. A product page: static shell + dynamic price/cart components.
- Cache-control and CDN behavior matter as much as the rendering mode.

![Animated: Q5. Explain React rendering models: SSR, SSG, ISR, CSR.](images/anim-sec-10-6.svg)

---

## Q6. What is the Next.js App Router, and when do you use Server vs Client Components?

**Short answer:** The App Router uses React Server Components by default. Server Components run on the server (data access, secrets, no JS shipped). Client Components (`"use client"`) run in the browser (state, effects, event handlers, browser APIs).

**Deep dive:**
- Layouts and pages are nested folders: `app/products/page.tsx`, `app/products/[id]/page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`.
- Server Components can be `async` and query the DB or internal APIs directly. They cannot use hooks or browser APIs.
- Client Components can be imported by Server Components. The client boundary is the `"use client"` file; all its imports become client code.
- Props from Server to Client must be serializable. You cannot pass functions except Server Actions.
- Data fetching: `fetch` in Server Components, with caching and revalidation options. Next.js 15 changed `fetch` to not cache by default and made `cookies()`, `headers()`, `params`, `searchParams` async. Check your version.
- **Server Actions:** server functions called from the client for mutations; validate input and check authorization on the server.
- Auth: middleware for coarse redirects, but always verify in the server layer/data access. Middleware is not a security boundary by itself.
- Route Handlers (`route.ts`) for webhooks/public APIs.
- Never leak secrets into Client Components — anything there is public.

**Scenario — "page shows old data after update":**
1. Identify which cache layer is stale: browser/router cache, `fetch` data cache, full route cache, CDN, or DB read replica.
2. Use `revalidatePath`/`revalidateTag` after the mutation, or opt the route into dynamic rendering.
3. Verify cache headers (`Cache-Control`) on the response.
4. Confirm on a fresh incognito session and check the server logs.

![Animated: Q6. What is the Next.js App Router, and when do you use Server vs Client Components?](images/anim-sec-10-7.svg)

---

## Q7. How do you handle authentication and authorization in Next.js?

**Short answer:** Do auth on the server. Use httpOnly cookies for sessions/tokens. Protect routes with middleware for UX and with server-side checks in layouts/pages/actions for security. Never trust the client.

**Deep dive:**
- Options: Auth.js/NextAuth, Clerk, custom session in Redis/DB, or an external identity provider (OIDC).
- Cookie session: `httpOnly`, `Secure`, `SameSite=Lax/Strict`. CSRF protection for cookie-authenticated mutations.
- Middleware can redirect unauthenticated users, but also check role/ownership inside every server action, route handler, and data fetch.
- Do not store access tokens in localStorage (XSS can read it). Keep them server-side or in httpOnly cookies.
- Split tokens: keep sensitive API calls on the server so tokens never reach the browser.
- RBAC/ABAC checks: one shared authorization function, tested.
- Logout: invalidate server-side session/refresh token; do not only delete the cookie.

![Animated: Q7. How do you handle authentication and authorization in Next.js?](images/anim-sec-10-8.svg)

---

## Q8. How do you debug a hydration error or production-only bug in Next.js?

**Short answer:** Hydration errors come from server and client rendering different output: dates/timezones, `Math.random`, `window` checks, invalid HTML nesting, or localStorage reads during render. Production-only bugs often come from env vars, caching, or minification.

**Deep dive:**
- Hydration fixes: render time/randomness only on the client (after mount/effect), use `suppressHydrationWarning` only for truly intentional mismatches like timestamps, ensure valid HTML (no `<div>` inside `<p>`), and avoid reading browser-only APIs during render.
- Check the server HTML vs the client DOM around the warning.
- Production-only:
  - `NEXT_PUBLIC_*` env vars are inlined at build time. Changing them after build has no effect until rebuild.
  - Server-only secrets without the prefix are unavailable in client code.
  - Caching at CDN/build can hide fresh data.
  - Source maps may be disabled; enable them in a staging deploy to debug minified stacks.
- Error monitoring (Sentry) with release tags and source maps.
- Build and run the production build locally (`next build && next start`) before blaming the platform.

![Animated: Q8. How do you debug a hydration error or production-only bug in Next.js?](images/anim-sec-10-9.svg)

---

## Q9. How do you test React and Next.js apps?

**Short answer:** Unit-test logic and components with Vitest/Jest + Testing Library. Integration-test pages/actions. E2E-test critical user flows with Playwright. Test behavior, not implementation details.

**Deep dive:**
- Testing Library: query by role/label (accessible), simulate user events, assert visible behavior. Avoid snapshotting large trees and testing internal state.
- Mock network with MSW. Mock Next.js router/modules where needed.
- Next.js App Router testing: test server components via E2E or by testing the data layer separately; unit tests suit Client Components and hooks.
- E2E: login, signup, checkout, critical forms, permission boundaries. Use stable test IDs for non-semantic elements.
- Test edge cases: loading, empty, error states, slow network, unauthorized.
- CI: unit tests on each PR, E2E on main/staging. Keep E2E suite small and fast.

![Animated: Q9. How do you test React and Next.js apps?](images/anim-sec-10-10.svg)

---

## Q10. How do you handle forms and validation in React and Next.js?

**Short answer:** Validate on the server with a shared schema as the source of truth, and use client validation for fast feedback. Keep form state local, show field errors from the response, and disable submit only while a request is in flight.

**Deep dive:**
- Define one schema (for example Zod) and use it in the API or Server Action and in the client form.
- Use React Hook Form or the native form actions. Avoid a `useState` per field in large forms.
- Show errors next to fields, plus a summary at the top. Preserve user input on failure.
- Handle pending, success, and error states. Prevent double submit with a pending flag.
- Server Actions and route handlers must check auth and permissions again. Client checks are only UX.
- For optimistic updates, keep a rollback path when the request fails.
- Test validation rules as pure functions, and test the submit path once end to end.

![Animated: Q10. How do you handle forms and validation in React and Next.js?](images/anim-sec-10-12.svg)

---

## Q11. What is JSX, and what is the difference between props and state?

**Short answer:** JSX is a syntax that looks like HTML inside JavaScript. It compiles to `React.createElement` calls. Props are read-only inputs from the parent. State is data the component owns and can change, and a change triggers a re-render.

**Easy example:**
```jsx
function Counter({ label }) {          // prop
  const [count, setCount] = useState(0); // state
  return <button onClick={() => setCount(count + 1)}>{label}: {count}</button>;
}
```

**Deep dive:**
- `{expr}` embeds JavaScript. Use `className` instead of `class`, and camelCase attributes.
- A component returns one root. Use a fragment `<>...</>` to wrap several nodes.
- Never change props or state directly. Call the setter, or use the updater form.
- Data flows down through props. Events flow up through callback props.
- State updates are batched. Values you can compute in render do not need state.
- If two components need the same changing data, move it up to their closest parent.

![Animated: Q11. What is JSX, and what is the difference between props and state?](images/anim-sec-10-13.svg)

---

## Q12. What is React Context, and when should you use it?

**Short answer:** Context lets a parent share a value with many descendants without passing props at every level. Use it for app-wide values that change rarely: theme, current user, language. Keep local UI state in components.

**Easy example:**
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

**Deep dive:**
- Create the context outside components. Wrap the app once at the top.
- Every consumer re-renders when the provider value changes. Memoize object values with `useMemo`.
- Context is not a full state manager. Combine it with `useState` or `useReducer`.
- Do not put fast-changing values (like a typing input) in a wide context. Use local state or a store.
- A default value can hide a missing provider. A custom hook that throws is easier to debug.

![Animated: Q12. What is React Context, and when should you use it?](images/anim-sec-10-14.svg)

---

## Q13. How does routing work in the Next.js App Router?

**Short answer:** Folders define URL segments. Special files define UI: `page.tsx` is a route, `layout.tsx` wraps pages and keeps state across navigation, `loading.tsx` shows a fallback, `error.tsx` catches errors, and `route.ts` makes an API endpoint.

**Easy example:**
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

**Deep dive:**
- A dynamic segment like `[id]` becomes a route param. `page.tsx` receives `params`.
- Route groups like `(marketing)` organize files without adding a URL segment.
- Layouts do not re-render on navigation between their child pages unless their data changes.
- `not-found.tsx` handles missing routes. `error.tsx` is a Client Component.
- Server Components are the default. Add `"use client"` only where you need state or browser APIs.
- Keep route files small. Put shared UI in normal components.

![Animated: Q13. How does routing work in the Next.js App Router?](images/anim-sec-10-18.svg)

---

## Q14. What are Server Actions in Next.js?

**Short answer:** A Server Action is an async function marked with `"use server"` that runs on the server and is called from a Server or Client Component. It is commonly used for form submits and data changes in the same app.

**Easy example:**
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

**Deep dive:**
- A Server Action is a public endpoint under the hood. Always check auth and validate input inside it.
- Forms work before hydration, so basic submit works with JavaScript off.
- Use `useActionState` for pending state and error messages in Client Components.
- `revalidatePath` or `revalidateTag` refreshes cached data after a write.
- Server Actions are for your own app. Public or third-party clients still need a REST or GraphQL API.
- Rate-limit and authorize each action. Do not trust hidden fields.

![Animated: Q14. What are Server Actions in Next.js?](images/anim-sec-10-16.svg)

---

## Q15. What is a custom hook, and how do you write one?

**Short answer:** A custom hook is a function whose name starts with `use` and that calls other React hooks. It shares stateful logic between components. It does not share state unless the state lives outside it, like in Context or a store.

**Easy example:**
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

**Deep dive:**
- Each call to the hook gets its own state. Two components do not share it.
- Follow the rules of hooks: call at the top level, no conditional calls.
- Extract duplicated effect logic, like fetching or subscriptions, into a hook.
- Return an array for simple values or an object for named values.
- A hook should do one clear job. Avoid a "god hook" with many unrelated effects.
- Test custom hooks with a test renderer or by testing the component that uses them.

![Animated: Q15. What is a custom hook, and how do you write one?](images/anim-sec-10-17.svg)

---

## Quick revision: top 10 React/Next.js questions

1. Reconciliation and keys
2. Hooks rules and effect dependencies
3. State categories: server, URL, local, global
4. Memoization and measured performance
5. SSR vs SSG vs ISR vs CSR
6. Server vs Client Components
7. Data fetching, caching, revalidation in Next.js
8. Auth: middleware vs server-side checks
9. Hydration errors and production-only bugs
10. Testing strategy: Testing Library + MSW + Playwright

![Animated: Quick revision: top 10 React/Next.js questions](images/anim-sec-10-11.svg)
