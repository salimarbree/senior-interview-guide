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

## Extra question 1: How do you fetch and cache data in the Next.js App Router?

**Short answer:** Fetch on the server by default. Next.js extends `fetch` with caching and revalidation: `cache: "force-cache"` (default in server components), `cache: "no-store"` for fresh data, and `next: { revalidate: 60 }` for time-based updates. Use tags for on-demand revalidation with `revalidateTag`.

**Easy example:**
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
// app/actions.ts (Server Action after an update)
"use server";
import { revalidateTag } from "next/cache";
export async function refreshProducts() { revalidateTag("products"); }
```

**Deep dive:**
- Dynamic APIs such as `cookies()`, `headers()`, and `searchParams` opt the route into dynamic rendering.
- `no-store` for user-specific or live data. `revalidate` for data that can be a little stale.
- Never pass secrets to a Client Component. Keep API keys and DB clients in Server Components or route handlers.
- Cache tags let you revalidate exactly what changed instead of the whole page.
- If the API response shape is wrong, validate it at the boundary with Zod before using it.
- In Client Components, use a data library such as SWR or TanStack Query for caching, retries, and background refresh.

**Senior point:** Know which data must be fresh and which can be cached. Mixing cached and per-user data in one page is a common source of leaking one user's data to another.

![Animated: Extra question 1: How do you fetch and cache data in the Next.js App Router?](images/anim-sec-10-26.svg)

---

## Extra question 2: How do Suspense, loading.tsx, and error.tsx work in Next.js?

**Short answer:** `loading.tsx` and `<Suspense>` show a fallback while server components load, and the rest of the page can stream at once. `error.tsx` is a Client Component error boundary: it catches render and data errors in its segment and shows a reset button.

**Easy example:**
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

// Streaming one slow section with Suspense
<Suspense fallback={<p>Loading orders...</p>}>
  <Orders />
</Suspense>
```

**Deep dive:**
- `loading.tsx` creates a Suspense boundary for the whole route segment. Use a local `<Suspense>` when only a small part is slow.
- `error.tsx` does not catch errors in its own layout or in the root layout. Add `global-error.tsx` for root errors.
- Log the error in `useEffect` or in a server hook; do not show stack traces or internal messages to users in production.
- Call `reset()` to re-render the segment. For a full reload, use `router.refresh()` after a mutation.
- A slow server component inside Suspense streams later; a fast heading can show immediately, which improves perceived speed.
- Place error boundaries around risky widgets so one broken card does not blank the page.

**Senior point:** Error UI must give a next step, not just "error". Show a retry button, keep navigation usable, and measure how often a segment errors.

![Animated: Extra question 2: How do Suspense, loading.tsx, and error.tsx work in Next.js?](images/anim-sec-10-19.svg)

---

## Extra question 3: How do you choose state management in React?

**Short answer:** Start with local state. Keep server data in a server-state library (TanStack Query, SWR, or the framework's cache). Use Context for small global values such as theme or auth. Use Zustand or Redux only when many components need shared client state with complex updates.

**Easy example:**
```tsx
// Server state with TanStack Query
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

**Deep dive:**
- Classify state first: server data, URL state, form state, local UI state, and global client state. Each has a better tool.
- Do not copy server data into Redux or Context; that creates two sources of truth.
- URLs are good for filters, page number, and search because users can share and bookmark them.
- Split Context by concern (theme vs auth) to reduce re-renders. Memoize provider values.
- Zustand is small and simple for client-only state. Redux Toolkit is better when you need devtools, strict patterns, and a large team.
- Keep state close to where it is used. Lift it only when two siblings need to share it.

**Senior point:** Most "state problems" are actually server-cache problems. Use a server-state library and you delete a large amount of custom code.

![Animated: Extra question 3: How do you choose state management in React?](images/anim-sec-10-20.svg)

---

## Extra question 4: How do you avoid unnecessary re-renders in React?

**Short answer:** Put state as low as possible, split big components, keep props stable, and use stable keys in lists. Use `React.memo`, `useMemo`, and `useCallback` only after the React Profiler shows a real problem. Fixing structure is usually better than adding memo everywhere.

**Easy example:**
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

**Deep dive:**
- A new object, array, or inline arrow function is a new prop every render. `React.memo` fails if you pass `style={{ color: "red" }}` each time.
- Use `useMemo` for expensive calculations and `useCallback` for handlers passed to memoized children. For cheap values it can cost more than it saves.
- `useState` with a function (`setState((v) => v + 1)`) avoids stale values and extra dependencies.
- Move state down: a search input that only affects one panel should not re-render the whole page.
- Use list keys from IDs, not array indexes, especially for lists that reorder.
- Context value that changes on every keystroke re-renders every consumer. Split context or use a store selector.

**Senior point:** Measure with the React Profiler before optimizing. A memoized component that still re-renders because of a parent object prop is wasted work and harder code.

![Animated: Extra question 4: How do you avoid unnecessary re-renders in React?](images/anim-sec-10-21.svg)

---

## Extra question 5: How do you do optimistic updates in React and Next.js?

**Short answer:** Update the UI right away, send the request, and roll back if it fails. React gives `useOptimistic` for Server Actions, and TanStack Query gives `onMutate` with a rollback callback. For Next.js, also revalidate the server data after the request succeeds.

**Easy example:**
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

**Deep dive:**
- Optimistic updates are for fast, low-risk actions: likes, toggles, cart quantity. Do not use them for payments or anything that needs a server result first.
- Use a temporary item with a temp ID and replace it with the real one after the response.
- On failure, roll back the state and show a message. Keep a copy of the previous state before changing it.
- Disable the button while pending or handle double clicks with an idempotency key.
- In Next.js, call `revalidatePath` or `revalidateTag` after a mutation so server components show the new data.
- Keep the server as the source of truth; optimistic state is only a temporary view.

**Senior point:** If a rollback can confuse the user, show a clear toast and do not hide the error. Optimistic UI must still be correct when the network fails.

![Animated: Extra question 5: How do you do optimistic updates in React and Next.js?](images/anim-sec-10-22.svg)

---

## Extra question 6: How do you secure Next.js route handlers and Server Actions?

**Short answer:** Treat them like a public API. Check auth and role on the server for every request, validate input with Zod, check CSRF/origin for state-changing actions, apply rate limits, and never return secrets or detailed errors. Middleware can help, but auth checks must be close to the data.

**Easy example:**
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

**Deep dive:**
- A hidden button or a client-side check is not security. Anyone can call the endpoint directly.
- Read the user from the session on the server, not from a `userId` field in the request body.
- Server Actions must check auth too. Validate the `Origin`/`Host` header for CSRF protection.
- Use `NEXT_PUBLIC_` only for values that are safe in the browser. Database URLs and API keys stay server-only.
- Rate limit login, signup, and expensive endpoints per user and per IP.
- Return generic error messages to clients; log details on the server with a request ID.

**Senior point:** Check permission on the specific resource (for example, can this user access this order?), not only whether the user is logged in. That stops IDOR bugs.

![Animated: Extra question 6: How do you secure Next.js route handlers and Server Actions?](images/anim-sec-10-23.svg)

---

## Extra question 7: How do you add infinite scroll or pagination in React?

**Short answer:** For simple pages, use URL query params and a page number. For infinite scroll, use a cursor-based API and a data library such as TanStack Query's `useInfiniteQuery`. Use `IntersectionObserver` on a sentinel element to load the next page, and stop when the API says there is no next cursor.

**Easy example:**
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

**Deep dive:**
- Cursor pagination is stable when rows are added or deleted. Offset pagination skips or repeats rows under writes.
- Do not re-run the observer effect on every render; depend on stable values and clean it up.
- Show a loading row and an "end of list" message. Handle the error state with a retry button.
- Keep the scroll position when the user comes back from a detail page, or cache the pages.
- Make the first page render on the server when SEO matters.
- Set a limit on page size so one request cannot pull the whole table.

**Senior point:** Infinite scroll hurts keyboard and screen-reader users if the footer or navigation disappears. Offer a "Load more" button or use page links when accessibility and SEO matter.

![Animated: Extra question 7: How do you add infinite scroll or pagination in React?](images/anim-sec-10-24.svg)

---

## Extra question 8: How do you make React apps accessible?

**Short answer:** Use semantic HTML first (`button`, `a`, `label`, `nav`, headings), make every action reachable by keyboard, keep visible focus styles, give images real `alt` text, and use ARIA only when HTML has no right element. Test with keyboard, zoom, and a screen reader.

**Easy example:**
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

**Deep dive:**
- Use `<button>` for actions and `<a>`/`<Link>` for navigation. A `div` with `onClick` is not keyboard-accessible by default.
- Every form input needs a label. `placeholder` is not a label.
- Add `aria-live="polite"` to a status message when async results appear.
- Keep focus after route changes and modal open/close. Trap focus inside a dialog and return it to the trigger.
- Do not remove focus outlines. Make them high contrast instead.
- Test with `jest-axe` or `@axe-core/react` for common issues, and test real flows with keyboard only.

**Senior point:** Accessibility is a correctness requirement, not a nice extra. It also improves SEO, mobile use, and testability. Review it in code review like any other bug class.

![Animated: Extra question 8: How do you make React apps accessible?](images/anim-sec-10-25.svg)

---

## Extra question 9: How do you structure a large Next.js app?

**Short answer:** Group code by feature, not by file type. Keep route files thin and put UI, data access, and tests inside feature folders. Keep Server Components as the default and push `"use client"` to small leaf components. Put shared UI and helpers in a `components/` and `lib/` folder with clear boundaries.

**Easy example:**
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

**Deep dive:**
- Colocate files with the feature that uses them. A feature folder is easy to move, test, and delete.
- Keep `page.tsx` focused on data loading and composition; move markup into components.
- Server-only code (DB, secrets) must not be imported by Client Components. Use a `server-only` package or a separate folder.
- Use route groups `(shop)` to share layouts without adding a URL segment.
- Avoid a giant `utils/` folder. Name helpers by what they do.
- Set import aliases (`@/features/...`) in `tsconfig.json` so paths stay short and stable.

**Senior point:** Boundaries are the architecture. Make it hard to import server code into the client, and easy to find the code for one feature.

![Animated: Extra question 9: How do you structure a large Next.js app?](images/anim-sec-10-34.svg)

---

## Extra question 10: How does middleware work in Next.js, and when should you use it?

**Short answer:** `middleware.ts` runs before a request reaches a route. Use it for redirects, locale detection, and a quick auth check (for example, redirect to login when a session cookie is missing). Do not rely on it for full authorization; check permissions again in the page, route handler, or Server Action.

**Easy example:**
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

**Deep dive:**
- Middleware runs on the Edge runtime by default. It has no Node APIs and no database access. Keep it fast and small.
- A cookie can be forged or expired. Middleware only checks presence; the server must verify the session and role.
- Use `matcher` so middleware does not run on static files, images, or every API route.
- Do not do heavy redirects or A/B logic in middleware if a server component can do it.
- Set cookies or headers on the response when you need to refresh a session.
- Test redirect loops carefully: `/login` must not match the protected matcher.

**Senior point:** Middleware is a gate, not the lock. Always enforce authorization where the data is read or written.

![Animated: Extra question 10: How does middleware work in Next.js, and when should you use it?](images/anim-sec-10-27.svg)

---

## Extra question 11: How do you add internationalization (i18n) in Next.js?

**Short answer:** Put the locale in the URL (`/en/...`, `/bn/...`), keep translations in JSON or TypeScript dictionaries, and load only the dictionary for the current locale on the server. Use `Intl` for dates, numbers, and plurals. Set the `lang` attribute on `<html>` and add `hreflang` links for SEO.

**Easy example:**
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

**Deep dive:**
- Locale in the URL is cacheable and shareable. Cookie-only locale is harder for CDNs and SEO.
- Do not ship every language to the client. Load the dictionary on the server and pass only the strings a Client Component needs.
- Use ICU message format or a library such as `next-intl` for plurals, gender, and interpolation.
- Format dates and numbers with `Intl.DateTimeFormat` and `Intl.NumberFormat`, not manual string joins.
- Redirect `/` to the user's preferred locale using `Accept-Language` or a saved preference.
- Add `hreflang` alternates and translated metadata for each locale.

**Senior point:** Translation is not just text replacement. Layouts must handle longer words, right-to-left scripts, and different date and number formats.

![Animated: Extra question 11: How do you add internationalization (i18n) in Next.js?](images/anim-sec-10-28.svg)

---

## Extra question 12: How do you add dark mode in React or Next.js without a flash?

**Short answer:** Store the choice in `localStorage` and set a `data-theme` attribute on `<html>` before the page paints. Use CSS variables for colors. In Next.js, add a small inline script in the root layout or use a theme library such as `next-themes` that does this for you.

**Easy example:**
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

**Deep dive:**
- A flash happens when the server renders light HTML and the client changes it after hydration. The inline script runs before paint and prevents that.
- `suppressHydrationWarning` on `<html>` avoids a hydration warning when the attribute differs.
- Use CSS variables (`--bg`, `--text`) and `[data-theme="dark"]` overrides. Components do not need theme props.
- Respect `prefers-color-scheme` on the first visit, then remember the user's explicit choice.
- Keep the script tiny and safe. Do not read user input into it.
- Test both themes for contrast, images, and charts.

**Senior point:** Theme is a presentation detail. Keep it in CSS and one small script, not in global React state that re-renders the whole app.

![Animated: Extra question 12: How do you add dark mode in React or Next.js without a flash?](images/anim-sec-10-29.svg)

---

## Extra question 13: How do you test React components well?

**Short answer:** Test behavior the user sees, not internal state. Use Testing Library queries by role and label, `userEvent` for clicks and typing, and MSW to mock HTTP. Assert what appears on screen after an action. Add a few Playwright tests for critical flows.

**Easy example:**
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

**Deep dive:**
- Query by role, label, or text. Avoid `data-testid` unless nothing else works.
- Use `findBy*` for async UI and `waitFor` only when needed.
- Mock at the network boundary with MSW so components use real fetch code.
- Do not test implementation details such as hook call counts or internal state.
- Test loading, empty, error, and success states for each data view.
- Keep unit tests fast; use Playwright for login, checkout, and other critical end-to-end paths.

**Senior point:** A test that breaks when you rename a CSS class or refactor a hook is a bad test. Test what the user can do and see.

![Animated: Extra question 13: How do you test React components well?](images/anim-sec-10-30.svg)

---

## Extra question 14: How do you optimize images, fonts, and media in Next.js?

**Short answer:** Use `next/image` for images so Next.js resizes and serves modern formats. Add `sizes` for responsive images and `priority` only for the hero image. Use `next/font` to self-host fonts and avoid layout shift. Lazy-load below-the-fold media and compress video.

**Easy example:**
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

**Deep dive:**
- Always set `width` and `height` (or `fill` with a sized parent) to prevent layout shift.
- `priority` tells the browser to load the image early. Use it only for the largest above-the-fold image.
- Remote images need their hostname in `images.remotePatterns` in `next.config.js`.
- `next/font` downloads the font at build time and serves it from your domain, which removes a third-party request and reduces CLS.
- Use WebP or AVIF, and do not ship a 4 MB hero image.
- For video, use a poster image, `preload="none"`, and captions.

**Senior point:** Images are usually the biggest part of page weight. Set a performance budget and check Lighthouse or WebPageTest after each change.

![Animated: Extra question 14: How do you optimize images, fonts, and media in Next.js?](images/anim-sec-10-31.svg)

---

## Extra question 15: How do you improve Core Web Vitals in a React or Next.js app?

**Short answer:** Measure real users with the Web Vitals report or RUM first. Then fix the biggest problem: LCP (fast hero image, server rendering, caching), INP (less client JavaScript, break long tasks), and CLS (reserve space for images, ads, and fonts).

**Easy example:**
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

**Deep dive:**
- LCP: render the main content on the server, preload the hero image, avoid client-only spinners for above-the-fold content.
- INP: ship less JavaScript, use Server Components, split heavy widgets with `next/dynamic`, and yield during long tasks.
- CLS: set image dimensions, reserve space for banners, use `font-display: swap` with matched fallback metrics.
- Do not lazy-load the LCP image. Do lazy-load images far below the fold.
- Use a CDN and cache static assets with long `max-age` and hashed file names.
- Measure on a mid-range mobile device and a slow network, not only on a fast laptop.

**Senior point:** Core Web Vitals are a product metric, not a one-time audit. Track p75 in production and alert when a release makes it worse.

![Animated: Extra question 15: How do you improve Core Web Vitals in a React or Next.js app?](images/anim-sec-10-32.svg)

---

## Extra question 16: How do you handle file uploads in React and Next.js?

**Short answer:** Use a form with `FormData` and an `<input type="file">`. In Next.js, send it to a Route Handler or a Server Action, validate size and type on the server, and store it in object storage. Show upload progress for large files and never trust the client's file name or MIME type.

**Easy example:**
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

**Deep dive:**
- Client-side checks are for user experience only. Repeat size, type, and auth checks on the server.
- Use a Route Handler for large files or direct-to-S3 presigned uploads; Server Actions have a body size limit.
- Generate a random object key and store the original name as metadata.
- Validate magic bytes, not only the extension or MIME header.
- Show progress with `XMLHttpRequest` or a library when files are large; `fetch` upload progress is limited.
- Clean up failed uploads and set a retention policy.

**Senior point:** Uploads are untrusted input. Limit size at the proxy and server, scan or isolate files, and serve them from a separate domain or signed URL when possible.

![Animated: Extra question 16: How do you handle file uploads in React and Next.js?](images/anim-sec-10-33.svg)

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
