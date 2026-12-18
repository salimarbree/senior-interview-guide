# 13. JavaScript and TypeScript for Senior Roles

![JavaScript and TypeScript runtime](images/js-typescript.png)

**Animation** (it loops by itself): sync code runs first, then promise microtasks, then timer macrotasks. The console shows the order.

![Animated: promise and setTimeout order](images/anim-js-async-order.svg)

## In simple words

- JavaScript runs one function at a time on a call stack.
- Slow work waits in queues. Promises run before timers.
- A closure is a function that remembers the variables around it.
- `this` depends on how a function is called, not where it is written.
- TypeScript checks types at build time. It does not check real user input at runtime.
- Validate data at the edge. Use `unknown`, not `any`.

**Watch free videos:**
- [JavaScript closures explained](https://www.youtube.com/results?search_query=javascript+closures+explained)
- [JavaScript event loop and microtasks](https://www.youtube.com/results?search_query=javascript+event+loop+microtasks+explained)
- [TypeScript for beginners](https://www.youtube.com/results?search_query=typescript+tutorial+for+beginners)

![Animated: In simple words](images/anim-sec-13-1.svg)

---

## Easy example: Cart total with filter, map, and reduce

**Short answer:** `filter` keeps only in-stock items. `map` turns each item into a price × quantity number. `reduce` adds those numbers into one total.

**Step-by-step flow:**
1. Start with an array of cart items. Each item has `price`, `qty`, and `stock`.
2. `filter` removes items that are not in stock.
3. `map` turns each remaining item into `price * qty`.
4. `reduce` adds the numbers, starting from 0.
5. You get one total. The original array is unchanged.

```js
const items = [
  { price: 10, qty: 2, stock: true },
  { price: 5, qty: 4, stock: false },
];

const total = items
  .filter((i) => i.stock)
  .map((i) => i.price * i.qty)
  .reduce((sum, n) => sum + n, 0);

console.log(total); // 20
```

![Animated flow: filter, map, and reduce on a cart](images/anim-easy-13.svg)

**Why it works:**
- Each method returns a new array, so you can chain small steps.
- `reduce` takes an initial value (`0` here). Without it, an empty array throws.
- Use `for...of` when you need a side effect or an early `break`.
- In an interview: "map changes each item, filter keeps items, reduce builds one value."

![Animated: Easy example: Cart total with filter, map, and reduce](images/anim-sec-13-17.svg)

---

## Q1. Explain var, let, const, hoisting, and the temporal dead zone.

**Short answer:** `let` and `const` are block-scoped and cannot be read before their line runs. `var` is function-scoped and is initialized as `undefined` at the top of the function. Use `const` by default, `let` when the value changes, and avoid `var`.

**Deep dive:**
- **Hoisting:** declarations move to the top of their scope at compile time. `var` declarations become `undefined`; `let`/`const`/`class` are hoisted but not initialized.
- **Temporal dead zone (TDZ):** the time between scope entry and the declaration line. Reading the name there throws `ReferenceError`.
- `function` declarations hoist fully and can be called earlier. Function expressions with `const` cannot.
- `const` stops reassignment of the binding, not mutation of the object:
```js
const user = { name: "Ana" };
user.name = "Bia"; // OK
user = {};          // TypeError
```
- Closures in loops: `let` creates a new binding per iteration; `var` shares one.
```js
for (let i = 0; i < 3; i++) setTimeout(() => console.log(i)); // 0 1 2
for (var i = 0; i < 3; i++) setTimeout(() => console.log(i));  // 3 3 3
```

![Animated: Q1. Explain var, let, const, hoisting, and the temporal dead zone.](images/anim-sec-13-2.svg)

---

## Q2. What is a closure? Give a real use and a common bug.

**Short answer:** A closure is a function plus the variables from the scope where it was created. The function keeps using those variables after the outer function returns. Closures hide state, but they can keep large data alive or capture old values.

**Deep dive:**
- Uses: callbacks, event handlers, module pattern (private variables), function factories, memoization.
```js
function makeCounter() {
  let count = 0;                 // private state
  return { inc: () => ++count, get: () => count };
}
```
- **Stale closure bug:** the callback captured an old value.
```js
// BUG: the interval always sees the first value
useEffect(() => {
  const id = setInterval(() => console.log(count), 1000);
  return () => clearInterval(id);
}, []); // FIX: add count to deps, or read from a ref
```
- **Memory:** a closure keeps its whole outer scope alive. A small handler that captures a big array stops it from being freed.
- In loops with async callbacks, capture the value per iteration with `let` or pass it as an argument:
```js
items.forEach((item) => setTimeout(() => send(item), 100)); // safe
```

![Animated: Q2. What is a closure? Give a real use and a common bug.](images/anim-sec-13-3.svg)

---

## Q3. How does `this` work, and how do arrow functions differ?

**Short answer:** `this` is set when a function is called. A method call sets `this` to the object. A plain call sets it to `undefined` (strict mode) or the global object. Arrow functions do not have their own `this`; they use the outer one.

**Deep dive:**
- Rules, in order:
  1. `new Fn()` → the new object.
  2. `obj.method()` → `obj`.
  3. `fn.call(x)` / `apply` / `bind` → `x`.
  4. Plain `fn()` → `undefined` in strict mode.
- **Lost `this`:**
```js
const user = {
  name: "Ana",
  greet() { return "Hi " + this.name; },
};
setTimeout(user.greet, 10);        // TypeError: cannot read name of undefined
setTimeout(() => user.greet(), 10); // OK
setTimeout(user.greet.bind(user), 10); // OK
```
- Arrow functions take `this` from where they are written. Do not use them as object methods or constructors.
- `bind` returns a new function; `call` and `apply` call now. `call` takes args one by one, `apply` takes an array.
- Classes use strict mode, so methods have no global fallback for `this`.

![Animated: Q3. How does this work, and how do arrow functions differ?](images/anim-sec-13-4.svg)

---

## Q4. Explain prototypes and classes in JavaScript.

**Short answer:** Objects inherit from other objects through a prototype chain. Classes are syntax over prototypes. `class` methods live on the prototype and are shared; instance fields live on each object.

**Deep dive:**
- Every object has an internal link to a prototype. Lookup walks up the chain until `null`.
- `Object.create(proto)` makes an object with the given prototype. `Object.getPrototypeOf` reads it. `Object.hasOwn` checks own fields.
- Class example:
```js
class User {
  #id;                       // private field
  constructor(id, name) { this.#id = id; this.name = name; }
  greet() { return `Hi ${this.name}`; }   // on User.prototype
  static create(name) { return new User(crypto.randomUUID(), name); }
}
```
- `extends` sets the prototype chain. `super()` calls the parent constructor. Without `super()` the subclass cannot use `this`.
- `instanceof` checks the prototype chain; it fails across realms and with plain objects.
- Do not pollute `Object.prototype` or other built-in prototypes. That breaks every object.
- `#private` fields cannot be read from outside. This is clearer than the old `_name` convention.

![Animated: Q4. Explain prototypes and classes in JavaScript.](images/anim-sec-13-5.svg)

---

## Q5. Explain equality and type conversion.

**Short answer:** `===` compares value and type. `==` first converts types. Use `===` always, except `x == null` to check both `null` and `undefined`.

**Deep dive:**
```js
"1" == 1        // true  (converts string to number)
"1" === 1       // false
0 == ""         // true
0 == false      // true
null == undefined // true
null === undefined // false
NaN === NaN     // false
Object.is(NaN, NaN) // true
[] == ![]       // true (both convert to 0) -> a classic interview trap
```
- `+` adds numbers or joins strings. If one side is a string, it joins.
- Object to primitive uses `valueOf`/`toString`. That is why `[1] + 1 === "11"`.
- `typeof` returns `"object"` for `null` (a historical bug). Use `x === null`.
- `typeof` for arrays is `"object"`. Use `Array.isArray(x)`.
- `Number.isNaN(x)` does no conversion. The older global `isNaN("abc")` is `true` because it converts first.
- Copying: `{ ...obj }` and `[...arr]` are shallow. Nested objects are shared. Use `structuredClone` for a deep copy of plain data.

![Animated: Q5. Explain equality and type conversion.](images/anim-sec-13-6.svg)

---

## Q6. What is the difference between the microtask and task queues?

**Short answer:** Tasks (macrotasks) come from timers and I/O. Microtasks come from promises and `queueMicrotask`. After each task and each callback, the engine runs all microtasks before the next task and before rendering.

**Deep dive:**
```js
console.log("1");
setTimeout(() => console.log("2"), 0);
Promise.resolve().then(() => console.log("3"));
console.log("4");
// Output: 1, 4, 3, 2
```
- A long microtask chain can starve rendering and timers. Keep promise chains short.
- `await` resumes as a microtask. Code after `await` runs later, not now.
- Rendering happens between tasks, not between microtasks. A quick microtask loop still blocks paint.
- Node.js has more phases (timers, poll, check) plus `process.nextTick`, which runs before promises. See [08-nodejs.md](08-nodejs.md).
- Heavy CPU work blocks the same thread in the browser too. Use a Web Worker for heavy client work.

![Animated: Q6. What is the difference between the microtask and task queues?](images/anim-sec-13-7.svg)

---

## Q7. How do you run async work in parallel, and how do you handle partial failure?

**Short answer:** Use `Promise.all` when all must succeed, `Promise.allSettled` when you want every result, `Promise.race` for the first to finish, and `Promise.any` for the first success. For large batches, limit concurrency.

**Deep dive:**
```js
// Parallel, fail fast
const [user, orders] = await Promise.all([getUser(id), getOrders(id)]);

// Parallel, collect results and errors
const results = await Promise.allSettled(urls.map(fetchJson));
const ok = results.filter(r => r.status === "fulfilled").map(r => r.value);

// Sequential when step 2 needs step 1
const token = await login();
const data = await load(token);

// Limit concurrency for 1000 URLs
async function mapLimit(items, limit, fn) {
  const queue = [...items];
  const out = [];
  await Promise.all(Array.from({ length: limit }, async () => {
    while (queue.length) {
      const item = queue.shift();
      out.push(await fn(item));
    }
  }));
  return out;
}
```
- `await` inside a `for` loop runs one at a time. That is correct only when each step depends on the last.
- `Promise.all` rejects on the first error, but other promises keep running. Cancel them with `AbortController` if needed.
- Always add timeouts: `fetch(url, { signal: AbortSignal.timeout(3000) })`.
- Never forget error handling: an unhandled rejection can crash Node.

![Animated: Q7. How do you run async work in parallel, and how do you handle partial failure?](images/anim-sec-13-8.svg)

---

## Q8. TypeScript: what do types check, and why is runtime validation still needed?

**Short answer:** TypeScript checks types at compile time and then removes them. JavaScript at runtime has no types. Data from APIs, forms, files, and env vars can be anything, so validate it at the edge.

**Deep dive:**
- `strict: true` turns on `strictNullChecks`, `noImplicitAny`, and more. Always enable it for new code.
- `any` disables checks. `unknown` is safe: you must narrow it before use.
```ts
function parse(input: unknown) {
  if (typeof input === "string") return input.trim();
  throw new Error("Expected a string");
}
```
- Validate at boundaries with Zod or Valibot, then infer the type:
```ts
const UserSchema = z.object({ id: z.string(), email: z.string().email() });
type User = z.infer<typeof UserSchema>;
const user = UserSchema.parse(await res.json()); // throws on bad data
```
- `as User` is a promise, not a check. It causes bugs when the data shape is wrong.
- `@ts-expect-error` hides a real error. Use it only with a comment and a good reason.
- Types are fully erased: no runtime checks, no classes at runtime for `interface`/`type`.

![Animated: Q8. TypeScript: what do types check, and why is runtime validation still needed?](images/anim-sec-13-9.svg)

---

## Q9. Explain generics, unions, narrowing, and utility types.

**Short answer:** Generics write one function that works with many types and keeps the types linked. Unions allow several types. Narrowing checks which one you have. Utility types transform existing types.

**Deep dive:**
```ts
function first<T>(arr: T[]): T | undefined { return arr[0]; }

type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function show(r: Result<string>) {
  if (r.ok) return r.data;    // narrowed to ok: true
  return r.error;             // narrowed to ok: false
}
```
- **Narrowing:** `typeof`, `instanceof`, `in`, `===` on a literal, custom type guards `x is User`, and exhaustive `never` checks.
- **Discriminated unions** with a literal `kind`/`status` field are the cleanest way to model states (loading, success, error).
- **Utility types:** `Partial<T>`, `Required<T>`, `Pick`, `Omit`, `Record`, `Readonly`, `ReturnType`, `Awaited`.
- **`as const`** keeps literal types and makes arrays readonly.
- Avoid `enum` if you want small output; string unions or `as const` objects are simpler.
- Readonly arrays and objects (`readonly T[]`, `Readonly<T>`) prevent accidental mutation. Use them in shared APIs.

![Animated: Q9. Explain generics, unions, narrowing, and utility types.](images/anim-sec-13-10.svg)

---

## Q10. interface vs type, and what does "structural typing" mean?

**Short answer:** Both describe object shapes. `interface` is open (you can merge it) and common for public APIs. `type` can also make unions, tuples, and mapped or conditional types. TypeScript compares shapes, not names.

**Deep dive:**
- Structural typing: an object matches a type if it has the needed shape. Class or interface names do not matter.
```ts
interface Point { x: number; y: number }
const p = { x: 1, y: 2, z: 3 };
const q: Point = p; // OK: extra fields are allowed for a variable
const r: Point = { x: 1, y: 2, z: 3 }; // Error: excess property check on a literal
```
- `interface` can be extended and declaration-merged (useful for library types).
- `type` is better for unions (`type Id = string | number`), function types, tuples, and mapped types.
- Same-name duplicate interfaces merge silently. That can be useful or a bug.
- In practice, pick one style for your team and stay consistent.
- Branded types stop mixing IDs: `type UserId = string & { __brand: "UserId" }`.

![Animated: Q10. interface vs type, and what does "structural typing" mean?](images/anim-sec-13-11.svg)

---

## Q11. Scenario: a callback logs the wrong value, or a method throws "cannot read properties of undefined". How do you debug it?

**Answer structure:**
1. For a wrong value, suspect a stale closure: the function captured an old variable.
2. Check where the callback was created. Does it read state/props from an outer scope?
3. Reproduce with a breakpoint or `console.log` inside the callback. Log both the captured and current values.
4. Fixes: read from a ref (`useRef` in React), pass the value as an argument, add the right dependency, or use a functional state update (`setCount(c => c + 1)`).
5. For `this` errors, check how the method is called. `obj.method` passed as a callback loses `obj`. Fix with an arrow wrapper or `.bind(obj)`.
6. Add a test that calls the callback after the outer value changes, so the bug cannot come back.

![Animated: Q11. Scenario: a callback logs the wrong value, or a method throws "cannot read properties](images/anim-sec-13-12.svg)

---

## Q12. How do you handle errors in async JavaScript?

**Short answer:** Use `try/catch` with `await`, always handle promise rejections, and add one central error boundary. Do not mix callbacks and promises. Log the stack, add timeouts with `AbortController`, and avoid empty catch blocks.

**Deep dive:**
- `await` inside `try/catch` catches both sync throws and rejected promises.
- A `.then()` without `.catch()` becomes an unhandled rejection. Add a process-level listener to log it.
- In `Promise.all`, one rejection rejects all. Use `Promise.allSettled` when every result matters.
- Add a timeout to `fetch` with `AbortSignal.timeout(5000)`. Without it a request can hang forever.
- Set a central error handler in Express (`next(err)`) or an error boundary in React. Do not swallow errors.
- Throw `Error` objects, not strings. Attach context fields like `requestId` and `userId`.
- In retries, retry only idempotent operations and network errors, with backoff and a limit.

![Animated: Q12. How do you handle errors in async JavaScript?](images/anim-sec-13-14.svg)

---

## Q13. How do `map`, `filter`, and `reduce` work, and when do you use each?

**Short answer:** `map` transforms each item and returns a new array. `filter` keeps items that pass a test. `reduce` combines items into one value. None of them change the original array.

**Easy example:**
```js
const nums = [1, 2, 3, 4];
const doubled = nums.map((n) => n * 2);        // [2, 4, 6, 8]
const evens = nums.filter((n) => n % 2 === 0); // [2, 4]
const sum = nums.reduce((acc, n) => acc + n, 0); // 10
```

**Deep dive:**
- Chain the steps for readable data changes. Each new array is a small, testable step.
- Always pass the initial value to `reduce`: `0`, `[]`, or `{}`. An empty array without it throws.
- For early exit use `find`, `some`, or `every`. For nested lists use `flatMap`.
- `for...of` is better when you need side effects or `break`.
- In React, `items.map(...)` builds a list. Give every item a stable `key`.

![Animated: Q13. How do map, filter, and reduce work, and when do you use each?](images/anim-sec-13-15.svg)

---

## Q14. What are destructuring, spread, and rest in JavaScript?

**Short answer:** Destructuring pulls values out of objects or arrays into variables. Spread copies items out of an array or object. Rest collects remaining items into a new array or object.

**Easy example:**
```js
const user = { name: "Ana", role: "admin", city: "Dhaka" };

const { name, ...rest } = user;         // name = "Ana", rest = { role, city }
const copy = { ...user, role: "editor" }; // shallow copy with one change
const [first, ...others] = [1, 2, 3];    // first = 1, others = [2, 3]

function sum(...nums) {
  return nums.reduce((a, b) => a + b, 0);
}
```

**Deep dive:**
- Both spread and rest are shallow. Nested objects are shared. Use `structuredClone` for a deep copy.
- Default values: `const { role = "user" } = user;`.
- Destructure function props in place: `function Card({ title, children }) {}`.
- Rest must be last in a pattern. `const [...rest, last] = arr` is an error.
- Spread works on arrays and strings. It does not copy methods or the prototype.

![Animated: Q14. What are destructuring, spread, and rest in JavaScript?](images/anim-sec-13-16.svg)

---

## Q15. What is the difference between null and undefined?

**Short answer:** `undefined` means a variable has no value yet or a property is missing. `null` is an empty value that a developer sets on purpose. Both are falsy, but they are not the same value.

**Easy example:**
```js
let a;              // undefined (no value assigned)
const b = null;     // null (empty on purpose)
const o = {};
o.x;                // undefined (missing property)

a == null;          // true (matches both)
a === undefined;    // true
```

**Deep dive:**
- `typeof null` returns `"object"`. This is an old language bug. Use `value === null` to test it.
- Default function values apply only to `undefined`. `null` skips the default.
- `JSON.stringify` drops `undefined` object properties but keeps `null`.
- Optional chaining returns `undefined` when a chain breaks. Use `??` for a fallback.
- Prefer `null` when you mean "no value". Let `undefined` mean "not set".
- Use `===` to tell them apart. `== null` is a short check for both.

![Animated: Q15. What is the difference between null and undefined?](images/anim-sec-13-20.svg)

---

## Q16. What is event delegation in JavaScript?

**Short answer:** Event delegation attaches one listener to a parent element. The listener uses `event.target` and bubbling to see which child was clicked. It works for current and future children.

**Easy example:**
```js
document.querySelector("#list").addEventListener("click", (e) => {
  const btn = e.target.closest("button.delete");
  if (!btn) return;
  removeItem(btn.dataset.id);
});
```

**Deep dive:**
- One listener handles many children. That saves memory during re-renders.
- `closest()` finds the nearest matching parent or the element itself.
- `e.target` can be a text node in older code. Check or use `closest` on an Element.
- `stopPropagation()` stops bubbling and breaks delegation. Avoid it inside delegated lists.
- Focus and blur do not bubble. Use `focusin` and `focusout`, or capture mode.
- Shadow DOM retargets events at the host. Check the composed path when you cross shadow roots.

![Animated: Q16. What is event delegation in JavaScript?](images/anim-sec-13-18.svg)

---

## Q17. What are optional chaining and nullish coalescing?

**Short answer:** `?.` stops and returns `undefined` when the left side is `null` or `undefined`. `??` returns the right side only for `null` or `undefined`. `??` is safer than `||` for numbers and empty strings.

**Easy example:**
```js
const city = user?.address?.city;   // no throw
const port = config.port ?? 3000;   // 0 stays 0
const name = input ?? "guest";      // "" stays ""
input || "guest";                  // "" becomes "guest"
const id = res?.data?.[0]?.id;
```

**Deep dive:**
- `?.` short-circuits the rest of the chain. Do not overuse it to hide missing validation.
- `||` also treats `0`, `""`, `false`, and `NaN` as missing. `??` does not.
- `??=` assigns only when the left side is `null` or `undefined`.
- TypeScript narrows types after `??`: if the left side is not nullish, it stays non-null.
- Validate external input at the boundary. Optional chaining avoids crashes, but does not fix bad data.
- Without parentheses, you cannot mix `??` and `||` in one expression. That rule prevents confusing code.

![Animated: Q17. What are optional chaining and nullish coalescing?](images/anim-sec-13-19.svg)

---

## Q18. When do you use Map, Set, WeakMap, and Symbol in JavaScript?

**Short answer:** Use `Map` when keys are not strings or when you need insertion order and size. Use `Set` for unique values and fast membership checks. `WeakMap` and `WeakSet` hold objects weakly, so they do not stop garbage collection. `Symbol` makes a unique key that cannot clash with string keys.

**Easy example:**
```js
const cache = new Map();
cache.set(userId, { name: "Ada" });
cache.has(userId);                 // true
cache.delete(userId);

const unique = [...new Set(["a", "b", "a"])];  // ["a", "b"]

const meta = new WeakMap();
function attach(el, data) { meta.set(el, data); }  // el can be garbage collected

const ID = Symbol("id");
const obj = { [ID]: 123 };
obj[ID];                           // 123, hidden from normal string keys
```

**Deep dive:**
- Object keys are strings or symbols. A `Map` keeps any value as a key, including objects, and does not convert keys to strings.
- `Set` and `Map` keep insertion order. A frequent pattern is deduplication with `new Set(arr)` then spread back to an array.
- `WeakMap` keys must be objects. Use it for private per-object data, such as DOM nodes or class instances, without a memory leak.
- `WeakMap` is not iterable and has no `size`, because entries can disappear at any time.
- `Symbol` keys are skipped by `JSON.stringify` and `Object.keys`, which is good for internal flags.
- Use `Object.keys` / `Object.entries` on plain records; use `Map` when keys are dynamic or non-string.

**Senior point:** For large hot paths, `Set.has` is much faster than `array.includes` (O(1) vs O(n)). Choose the structure for the operation, not for habit.

![Animated: Q18. When do you use Map, Set, WeakMap, and Symbol in JavaScript?](images/anim-sec-13-28.svg)

---

## Q19. What is the difference between debounce and throttle?

**Short answer:** Debounce waits until calls stop for N milliseconds, then runs once. Use it for search input and form validation. Throttle runs at most once every N milliseconds while calls continue. Use it for scroll, resize, and mouse move events.

**Easy example:**
```js
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

function throttle(fn, ms) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= ms) {
      last = now;
      fn(...args);
    }
  };
}

const search = debounce((q) => fetchResults(q), 300);
const onScroll = throttle(() => updateHeader(), 100);
```

**Deep dive:**
- Debounce is right for a burst of input where only the final value matters. Throttle is right for steady streams where you need regular updates.
- Keep the timer handle and clear it on unmount. In React, return a cleanup from `useEffect`.
- Cancel or ignore stale async results: keep a request sequence number and drop older responses.
- Leading and trailing options change behavior. Decide whether the first call should run at once.
- Do not reinvent it for complex cases; use a small tested utility or framework helper.
- In server code, a rate limiter is not the same as debounce. Use the right tool.

**Senior point:** Debounce reduces load, but it also delays feedback. For a search box, show a loading state and make sure the last keystroke's result wins.

![Animated: Q19. What is the difference between debounce and throttle?](images/anim-sec-13-21.svg)

---

## Q20. What is currying, and when is it useful?

**Short answer:** Currying turns a function that takes many arguments into a chain of functions that take one argument at a time. Partial application fixes some arguments now and returns a function for the rest. Both help reuse functions and build small, composable helpers.

**Easy example:**
```js
// Curried add
const add = (a) => (b) => a + b;
add(2)(3);                      // 5

// Partial application with bind
function log(level, module, message) {
  console.log(`[${level}] [${module}] ${message}`);
}
const infoAuth = log.bind(null, "INFO", "auth");
infoAuth("login ok");

// Reusable validator
const hasMinLength = (min) => (value) => value.length >= min;
const isValidName = hasMinLength(3);
["Al", "Ada"].filter(isValidName);   // ["Ada"]
```

**Deep dive:**
- Currying is about one-argument functions; partial application can fix several arguments at once. People often use the words for the same idea.
- It is useful with `map`, `filter`, and callbacks where you need to pre-fill config.
- Use explicit curried helpers instead of deeply point-free code. Readability beats cleverness.
- TypeScript types look like `(a: number) => (b: number) => number`.
- For logging or middleware, a factory function (`createLogger(module)`) is often clearer than currying.
- Avoid currying when an options object is simpler, for example more than three arguments.

**Senior point:** Small curried helpers are great at module boundaries. In a large codebase, too much point-free style makes stack traces and code search harder.

![Animated: Q20. What is currying, and when is it useful?](images/anim-sec-13-22.svg)

---

## Q21. What are generators and iterators, and when do you use them?

**Short answer:** An iterator produces values one at a time through `next()`. A generator (`function*`) writes an iterator with `yield`. Use generators to process large or lazy sequences, build custom iterables, and write async flows with `for await...of`.

**Easy example:**
```js
function* range(start, end) {
  for (let i = start; i < end; i++) yield i;
}
for (const n of range(1, 1000000)) {
  if (n > 3) break;              // stops after 4 values, memory stays small
}

async function* paginate(url) {
  let next = url;
  while (next) {
    const res = await fetch(next);
    const page = await res.json();
    yield page.items;
    next = page.nextUrl;
  }
}

for await (const items of paginate("/api/items")) {
  console.log(items.length);
}
```

**Deep dive:**
- A generator pauses at `yield` and resumes on `next()`. It is useful for lazy pipelines that do not build a big array in memory.
- `yield*` delegates to another generator.
- Async generators are consumed with `for await...of` and are great for paginated APIs and streaming data.
- `return()` on an iterator runs cleanup (for example `finally` in a generator) when the loop breaks.
- Custom iterables implement `[Symbol.iterator]() { return { next() {...} }; }`.
- Do not replace simple array loops with generators unless laziness or custom iteration helps.

**Senior point:** Generators make data flow clear when you need one value at a time. For a large export job, an async generator is often cleaner than loading all rows into memory.

![Animated: Q21. What are generators and iterators, and when do you use them?](images/anim-sec-13-23.svg)

---

## Q22. What is the difference between ESM and CommonJS modules?

**Short answer:** ESM (`import`/`export`) is the official JavaScript module system: static imports, strict mode by default, top-level `await`, and live bindings. CommonJS (`require`/`module.exports`) is Node's older system: synchronous loading and dynamic requires. New code should use ESM, and packages should support both if they are libraries.

**Easy example:**
```js
// ESM
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
export const name = "api";
export default function handler() {}

// Dynamic import (works in both)
const mod = await import("./plugins/plugin.js");

// CommonJS
const path = require("node:path");
module.exports = { handler };
```

**Deep dive:**
- ESM imports are resolved before code runs, which enables tree shaking and static analysis. CommonJS can `require` inside a function or condition.
- ESM runs in strict mode and does not provide `__dirname` or `__filename`. Use `import.meta.url` with `fileURLToPath`.
- In ESM, `require` is not defined (unless `createRequire` is used). In CommonJS, `import` is not allowed.
- Package `"type": "module"` makes `.js` files ESM. Use `.cjs` or `.mjs` for the other kind.
- Named imports from CommonJS can need `default` interop. Check library docs and test on your Node version.
- Do not mix module systems without a reason. It causes resolution bugs and confusing errors.

**Senior point:** Pick ESM for new Node services and keep one style per package. Document the choice in the repo so tooling and tests match.

![Animated: Q22. What is the difference between ESM and CommonJS modules?](images/anim-sec-13-24.svg)

---

## Q23. TypeScript: how do you validate API input with Zod and reuse the type?

**Short answer:** Define a runtime schema with Zod, parse the input, and infer the TypeScript type from the schema with `z.infer`. The type alone does not validate data at runtime: a JSON request can break it. Validate at the boundary: HTTP input, env vars, queue messages, and third-party responses.

**Easy example:**
```ts
import { z } from "zod";

const CreateOrder = z.object({
  item: z.string().min(1),
  qty: z.number().int().positive().max(99),
  note: z.string().max(200).optional(),
});
type CreateOrder = z.infer<typeof CreateOrder>;

function parseOrder(raw: unknown): CreateOrder {
  const result = CreateOrder.safeParse(raw);
  if (!result.success) {
    throw new Error(result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  return result.data;
}
```

**Deep dive:**
- `parse` throws on invalid data; `safeParse` returns `{ success, data, error }`. Use `safeParse` in request handlers so you can return 400 with details.
- Validated data has the correct type after parsing. Before parsing, treat external input as `unknown`.
- Use the same schema for types and validation: one source of truth, no drift.
- Validate environment variables once at startup, for example `DATABASE_URL` and `PORT`, and fail fast if they are missing.
- Strip or reject unknown fields (`z.object({...}).strict()`) when mass assignment is a risk.
- Do not expose raw validation errors if they reveal internal schema names; map to a safe response.

**Senior point:** TypeScript guarantees compile-time types, not runtime safety. Every API boundary needs a runtime check, and a shared schema is the cheapest way to keep types honest.

![Animated: Q23. TypeScript: how do you validate API input with Zod and reuse the type?](images/anim-sec-13-25.svg)

---

## Q24. TypeScript: what are keyof, typeof, indexed access, mapped types, and conditional types?

**Short answer:** `keyof T` gives a union of the keys of `T`. `typeof value` gives the type of a variable or object. `T["key"]` is an indexed access type. Mapped types build new object types from a union of keys. Conditional types choose a type with `extends ? :`. Together they power reusable utility types.

**Easy example:**
```ts
type User = { id: string; name: string; role: "admin" | "member" };

type UserKeys = keyof User;                 // "id" | "name" | "role"
type UserName = User["name"];              // string

const defaults = { page: 1, size: 20 };
type Defaults = typeof defaults;            // { page: number; size: number }

type Readonly<T> = { readonly [K in keyof T]: T[K] };
type Nullable<T> = { [K in keyof T]: T[K] | null };

type IsString<T> = T extends string ? "yes" : "no";
type A = IsString<"hi">;                    // "yes"

// Get a nested field type safely
type UserId = User["id"];
```

**Deep dive:**
- `keyof` plus indexed access lets you write `function get<T, K extends keyof T>(obj: T, key: K): T[K]`. This is type-safe property access.
- Mapped types with `[K in keyof T]` can add `readonly`, `?`, or transform value types. `as` remapping can rename keys.
- Conditional types distribute over unions. `Exclude`, `Extract`, `ReturnType`, and `Awaited` are built with them.
- Avoid writing very complex type-level code in app services; it is hard to debug and slow to compile.
- Test types with type-level tests or a small consumer file so refactors do not break inference.
- Keep public types simple and legible. If a type needs a paragraph to explain, use a concrete interface instead.

**Senior point:** Advanced types are tools for library authors and shared helpers. In app code, clear types and runtime validation prevent more bugs than clever conditional types.

![Animated: Q24. TypeScript: what are keyof, typeof, indexed access, mapped types, and conditional typ](images/anim-sec-13-26.svg)

---

## Q25. How do you handle dates and time zones in JavaScript?

**Short answer:** Store timestamps in UTC (or as ISO 8601 strings with `Z`), convert to the user's time zone only for display, and never rely on the server's local time zone. Use `Intl.DateTimeFormat` with an explicit `timeZone` for display, and a library such as date-fns-tz, Luxon, or Day.js if you do date math. Check the new `Temporal` API when your runtime supports it.

**Easy example:**
```js
// Store UTC
const now = new Date();
const iso = now.toISOString();             // "2026-12-18T10:00:00.000Z"

// Display in a specific zone
const fmt = new Intl.DateTimeFormat("bn-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
fmt.format(new Date(iso));

// Avoid parsing non-standard strings
new Date("2026-12-18");          // UTC midnight, not local midnight
new Date(2026, 11, 18);           // local time; can shift in another zone
```

**Deep dive:**
- A `Date` is an instant in time (milliseconds since epoch) plus local-time getters. The getters depend on the machine's time zone.
- Store UTC in the database (`timestamptz` in PostgreSQL) and send ISO strings over APIs.
- For birthdays or all-day events, store a plain date (`YYYY-MM-DD`), not a timestamp, to avoid day-shift bugs.
- `new Date("YYYY-MM-DD")` is UTC midnight; `new Date(2026, 11, 18)` is local midnight. Mixing them causes off-by-one-day bugs.
- DST (daylight saving time) changes day length and offsets. Add days with a time-zone-aware library, not `24 * 60 * 60 * 1000`.
- Set `TZ=UTC` on servers and in tests, and test with users in two time zones.

**Senior point:** Write down the rule in your project: store UTC, display in a named zone, and keep plain dates for calendar-only values. Most date bugs come from mixing these three.

![Animated: Q25. How do you handle dates and time zones in JavaScript?](images/anim-sec-13-27.svg)

---

## Q26. What are ArrayBuffer and typed arrays, and when do you use them?

**Short answer:** `ArrayBuffer` is a fixed block of raw bytes. Typed arrays (`Uint8Array`, `Int32Array`, `Float64Array`) and `DataView` read and write those bytes as numbers. Use them for binary data, image and audio processing, file formats, WebSockets, and performance-critical numeric work. In Node.js, `Buffer` is a `Uint8Array` subclass.

**Easy example:**
```js
const buf = new ArrayBuffer(8);
const view = new DataView(buf);
view.setInt32(0, 1024);              // big-endian by default
view.setInt32(4, 2048);
console.log(view.getInt32(0));       // 1024

const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes
const text = new TextEncoder().encode("hello");
const back = new TextDecoder().decode(text);

// Node Buffer is a Uint8Array
const b = Buffer.from("hello", "utf8");
console.log(b.length, b.toString("hex"));
```

**Deep dive:**
- Typed arrays share the same buffer. `subarray()` creates a view without copying; `slice()` copies.
- A typed array has a fixed element size and type. `DataView` lets you choose byte order (`littleEndian` flag) for network or file formats.
- `ArrayBuffer` transferred to a Worker is detached from the sender. `SharedArrayBuffer` needs cross-origin isolation in browsers.
- Endianness matters when you read binary protocols. `DataView` makes it explicit.
- Use `TextEncoder` / `TextDecoder` for UTF-8 conversion; do not manually map code points.
- For normal JSON and string data, typed arrays add complexity. Use them when bytes are the real payload.

**Senior point:** Binary bugs are silent: one wrong offset shifts the whole file. Write a small test with known bytes for every parser you write.

![Animated: Q26. What are ArrayBuffer and typed arrays, and when do you use them?](images/anim-sec-13-36.svg)

---

## Q27. How does garbage collection work in JavaScript, and what causes memory leaks?

**Short answer:** JavaScript engines use mark-and-sweep garbage collection: an object is freed when no live reference can reach it. Leaks happen when something keeps a reference it should not: forgotten timers, global variables, event listeners, caches without limits, and detached DOM nodes.

**Easy example:**
```js
// Leak: array grows forever in a module-level cache
const cache = new Map();
function save(key, value) { cache.set(key, value); }

// Fix: cap the size with an LRU or delete old entries
function saveBounded(key, value) {
  cache.set(key, value);
  if (cache.size > 1000) cache.delete(cache.keys().next().value);
}

// Leak: listener never removed
window.addEventListener("resize", handler);
// Fix: remove it when the component unmounts
window.removeEventListener("resize", handler);
```

**Deep dive:**
- In Node.js, use `--inspect` with Chrome DevTools, take heap snapshots, and compare retained objects after a repeated action.
- A closure keeps variables alive as long as the function is reachable. A timer callback can keep a whole request object in memory.
- `setInterval` without `clearInterval` is a common leak in both Node and browsers.
- Caches need a size limit and TTL. Unbounded maps are a top cause of memory growth.
- WeakMap and WeakSet let you attach data to objects without preventing collection.
- In the browser, detached DOM nodes stay alive if a JS reference points to them; check the memory tab.

**Senior point:** Memory leaks show up slowly: RSS grows over days and then OOM-kills the pod. Track memory over time and load-test the hot paths.

![Animated: Q27. How does garbage collection work in JavaScript, and what causes memory leaks?](images/anim-sec-13-29.svg)

---

## Q28. How do equality checks work for Object.is, NaN, and Map keys?

**Short answer:** `===` treats `NaN` as not equal to itself and `+0 === -0` as true. `Object.is` fixes both: `Object.is(NaN, NaN)` is true and `Object.is(+0, -0)` is false. `Map` and `Set` use the SameValueZero rule: `NaN` matches `NaN`, and `+0` and `-0` are the same key.

**Easy example:**
```js
NaN === NaN;              // false
Object.is(NaN, NaN);      // true
Object.is(0, -0);         // false
0 === -0;                 // true

const set = new Set([NaN, NaN, +0, -0]);
console.log(set.size);    // 2 (one NaN, one zero)

const m = new Map();
m.set(NaN, "unknown");
console.log(m.get(NaN));  // "unknown"
```

**Deep dive:**
- Use `===` for almost all equality checks. Avoid `==` except the explicit `x == null` check for both `null` and `undefined`.
- Objects and arrays compare by reference with `===`, not by content: `{} === {}` is false.
- `Object.is` is useful in React and state libraries to detect changes, because it handles `NaN` and signed zero correctly.
- Deep equality needs a recursive or library check (`deepEqual`), and it must handle cycles.
- `Map` keys are compared by SameValueZero, so two different objects with the same fields are different keys.
- `Object.is` is not a replacement for deep comparison of objects.

**Senior point:** If two objects must be equal by value, define a key (for example an ID) and use that key in the Map or Set.

![Animated: Q28. How do equality checks work for Object.is, NaN, and Map keys?](images/anim-sec-13-30.svg)

---

## Q29. What modern array and object helpers should you know?

**Short answer:** `flat` and `flatMap` flatten nested arrays, `at` reads from the end with a negative index, `findLast` / `findLastIndex` search from the end, `Object.groupBy` groups items by a callback, and `structuredClone` deep-copies data with cycles. These cover many old utility functions.

**Easy example:**
```js
const arr = [[1, 2], [3, [4]]];
arr.flat();                 // [1, 2, 3, [4]]
arr.flat(Infinity);         // [1, 2, 3, 4]

const users = [{ name: "Ada" }, { name: "Linus" }];
users.flatMap((u) => u.name.split(""));  // ["A","d","a","L","i","n","u","s"]

const last = [10, 20, 30].at(-1);        // 30
const odd = [1, 2, 3, 4].findLast((n) => n % 2 === 1); // 3

const byRole = Object.groupBy(users, (u) => (u.name === "Ada" ? "admin" : "member"));

const copy = structuredClone({ a: 1, b: { c: 2 } });
```

**Deep dive:**
- `Object.groupBy` returns an object with null prototype; use `Map.groupBy` when keys are not strings.
- `structuredClone` throws on functions and DOM nodes, and it handles cycles and Map/Set. JSON clone loses those.
- `findLast` is cleaner than `[...arr].reverse().find(...)`, which copies the array.
- `flatMap` is a map followed by `flat(1)`. Use a plain `map` when you do not want flattening.
- Check your runtime and TypeScript lib target for support; polyfill or use a utility if you need older browsers.
- These helpers do not replace clear loops when a loop is easier to read.

**Senior point:** Modern built-ins remove dependencies. Before adding a library for a one-line job, check whether the language or your runtime already has it.

![Animated: Q29. What modern array and object helpers should you know?](images/anim-sec-13-31.svg)

---

## Q30. How do you format text, numbers, dates, and lists with Intl?

**Short answer:** The `Intl` API formats numbers with locale rules via `Intl.NumberFormat`, dates with `Intl.DateTimeFormat`, relative time with `Intl.RelativeTimeFormat`, language-aware comparisons with `Intl.Collator`, and plurals with `Intl.PluralRules`. It is built into browsers and Node, so no library is needed for display.

**Easy example:**
```js
const nf = new Intl.NumberFormat("bn-BD", { style: "currency", currency: "BDT" });
nf.format(1234.5);                       // "৳১,২৩৪.৫০"

const df = new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
df.format(new Date("2026-12-18T10:00:00Z"));

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
rtf.format(-2, "day");                   // "2 days ago"

const lf = new Intl.ListFormat("en", { type: "conjunction" });
lf.format(["A", "B", "C"]);            // "A, B, and C"

const pr = new Intl.PluralRules("en");
pr.select(1);                            // "one"
```

**Deep dive:**
- Cache formatter objects. Creating a new `Intl.NumberFormat` in a loop is slow.
- Always pass an explicit `timeZone` for dates. Without it, the server's zone leaks into the output.
- Use `numberingSystem` or locale tags if you want Bengali digits (`bn-BD`) versus English digits in Bangla text.
- `Intl.Collator` gives correct sort order for accents and non-Latin scripts: `arr.sort(new Intl.Collator("bn").compare)`.
- `Intl` formatting depends on ICU data in the runtime. Check the output on the server and client, because versions can differ.
- `Intl.Segmenter` splits text into graphemes, words, or sentences, which helps with search and character counts.

**Senior point:** Display formatting belongs to the presentation layer, not the database. Store UTC and numbers as data; format once near the user.

![Animated: Q30. How do you format text, numbers, dates, and lists with Intl?](images/anim-sec-13-32.svg)

---

## Q31. TypeScript: how do you type React props, state, and events?

**Short answer:** Type props with an interface or type, including `children: React.ReactNode` when needed. Let `useState` infer simple values, and use a union or object type for complex state. Type event handlers with the right React event type: `React.ChangeEvent<HTMLInputElement>`, `React.FormEvent<HTMLFormElement>`, `React.MouseEvent<HTMLButtonElement>`.

**Easy example:**
```tsx
type Status = "idle" | "loading" | "error";

type ButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
};

export function Button({ label, onClick, disabled = false }: ButtonProps) {
  return <button onClick={onClick} disabled={disabled}>{label}</button>;
}

export function NameForm({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState("");
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSave(name);
  }
  return (
    <form onSubmit={handleSubmit}>
      <input value={name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)} />
      <Button label="Save" onClick={() => onSave(name)} disabled={!name} />
    </form>
  );
}
```

**Deep dive:**
- Do not use `React.FC` by default; a plain function with typed props is simpler and composes better.
- `useState<Status>("idle")` narrows the state to the union. Use a discriminated union for state with data: `{ status: "error"; message: string }`.
- Generic components: `function List<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode })`.
- Prefer `unknown` for data from outside, then validate and narrow the type.
- Do not type handlers as `any`. The event type gives `e.target` and `e.currentTarget` correctly.
- `ComponentProps<"button">` lets you extend native props: `type Props = React.ComponentProps<"button"> & { variant: "primary" | "ghost" }`.

**Senior point:** Good prop types are the component API. Do not over-use `any` to silence errors; if a type is hard, fix the component boundary or model the state as a union.

![Animated: Q31. TypeScript: how do you type React props, state, and events?](images/anim-sec-13-33.svg)

---

## Q32. TypeScript: when do you use satisfies, as const, and discriminated unions?

**Short answer:** `as const` freezes literals into their exact value types. `satisfies Type` checks that a value matches a type while keeping the narrower inferred type. A discriminated union is a set of object types with a shared literal field (for example `type` or `status`) that lets TypeScript narrow the whole object in a `switch`.

**Easy example:**
```ts
type Route = { path: string; auth: boolean };
const routes = {
  home: { path: "/", auth: false },
  admin: { path: "/admin", auth: true },
} satisfies Record<string, Route>;
// routes.admin.path stays "/admin" (narrow), but typos are checked

const COLORS = ["red", "green", "blue"] as const;
type Color = (typeof COLORS)[number];    // "red" | "green" | "blue"

type Result =
  | { status: "ok"; data: string }
  | { status: "error"; message: string };

function handle(r: Result) {
  if (r.status === "ok") return r.data.toUpperCase();
  return r.message;                       // narrowed to error variant
}
```

**Deep dive:**
- `satisfies` validates the shape without widening the value to the annotated type. Great for config maps and constants.
- `as const` makes arrays readonly tuples and object properties readonly literal types. Do not cast to `as` for a type that may not be true.
- Discriminated unions often replace booleans like `loading`, `error`, `data` that allow impossible states.
- Add a `never` check in the default branch to catch a missing case at compile time.
- Type guards (`x is Foo`) and `in` checks narrow unions in runtime code.
- Keep unions small and flat. If a branch has many fields, split the type.

**Senior point:** Model impossible states out of existence with discriminated unions. Then a whole class of runtime bugs becomes a compile error.

![Animated: Q32. TypeScript: when do you use satisfies, as const, and discriminated unions?](images/anim-sec-13-34.svg)

---

## Q33. How should you configure TypeScript strictness and module resolution for an app?

**Short answer:** Turn on `strict: true` and keep it on. Add `noUncheckedIndexedAccess`, `noImplicitOverride`, and `forceConsistentCasingInFileNames` where practical. Use `module: "NodeNext"` (or `"Node16"`) for Node apps, and `moduleResolution: "Bundler"` for apps built by Vite, Next.js, or a bundler. Include only source files and keep `skipLibCheck: true` to avoid third-party type noise.

**Easy example:**
```json
// tsconfig.json (Node.js API)
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "outDir": "dist",
    "rootDir": "src",
    "skipLibCheck": true,
    "esModuleInterop": true,
    "sourceMap": true
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

**Deep dive:**
- `strict` enables `noImplicitAny`, `strictNullChecks`, `strictFunctionTypes`, and more. Do not turn it off for a deadline; fix types instead.
- `noUncheckedIndexedAccess` makes `arr[i]` return `T | undefined`, which catches real bugs but may need small checks.
- For Next.js, use the generated config and add `paths` such as `"@/*": ["./*"]`.
- For a mixed repo, use project references or separate `tsconfig` files for app, tests, and tools.
- `moduleResolution: "Bundler"` allows extensionless imports that bundlers support; `NodeNext` requires `.js` extensions in ESM imports.
- Run `tsc --noEmit` in CI and do not let editors show errors that CI never checks.

**Senior point:** Strict TypeScript is a team agreement. Start strict on new projects, and migrate old code file by file instead of disabling checks globally.

![Animated: Q33. How should you configure TypeScript strictness and module resolution for an app?](images/anim-sec-13-35.svg)

---

## Quick revision: top 10 JavaScript/TypeScript questions

1. `var` / `let` / `const`, hoisting, TDZ
2. Closures and stale closures
3. `this` rules and arrow functions
4. Prototypes and classes
5. `==` vs `===` and conversion traps
6. Microtasks vs tasks
7. `Promise.all` vs `allSettled`, concurrency limit
8. Types erased at runtime; validate input
9. Generics, unions, narrowing
10. Structural typing and `interface` vs `type`

![Animated: Quick revision: top 10 JavaScript/TypeScript questions](images/anim-sec-13-13.svg)
