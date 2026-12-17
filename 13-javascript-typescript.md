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
