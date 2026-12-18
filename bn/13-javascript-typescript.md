# ১৩. JavaScript ও TypeScript (সিনিয়র রোল)

![JavaScript ও TypeScript runtime](../images/js-typescript.png)

**অ্যানিমেশন** (নিজে নিজে লুপ হয়): sync code আগে চলে, তারপর promise microtask, তারপর timer macrotask। Console ক্রম দেখায়।

![অ্যানিমেশন: promise ও setTimeout-এর ক্রম](../images/anim-js-async-order.svg)

## সহজ কথায়

- JavaScript call stack-এ একবারে একটি function চালায়।
- ধীর কাজ queue-তে অপেক্ষা করে। Promise timer-এর আগে চলে।
- Closure হলো এমন function যা তার আশপাশের variable মনে রাখে।
- `this` নির্ভর করে function কীভাবে ডাকা হলো, কোথায় লেখা হলো তাতে নয়।
- TypeScript build time-এ type দেখে। Runtime-এ আসল ইউজার input দেখে না।
- Edge-এ ডাটা validate করুন। `any` নয়, `unknown` ব্যবহার করুন।

**ফ্রি ভিডিও দেখুন:**
- [JavaScript closures explained](https://www.youtube.com/results?search_query=javascript+closures+explained)
- [JavaScript event loop and microtasks](https://www.youtube.com/results?search_query=javascript+event+loop+microtasks+explained)
- [TypeScript for beginners](https://www.youtube.com/results?search_query=typescript+tutorial+for+beginners)

![অ্যানিমেশন: সহজ কথায়](../images/anim-bn-sec-13-1.svg)

---

## সহজ উদাহরণ: filter, map আর reduce দিয়ে cart total

**ছোট উত্তর:** `filter` শুধু stock-এ থাকা item রাখে। `map` প্রতিটি item-কে price × quantity সংখ্যায় বদলায়। `reduce` সেই সংখ্যাগুলো যোগ করে এক total বানায়।

**ধাপে ধাপে:**
1. cart item-এর array দিয়ে শুরু। প্রতিটিতে `price`, `qty`, `stock`।
2. `filter` stock-এ নেই এমন item বাদ দেয়।
3. `map` প্রতিটি বাকি item-কে `price * qty`-তে বদলায়।
4. `reduce` ০ থেকে শুরু করে সংখ্যা যোগ করে।
5. একটি total পাওয়া যায়। মূল array বদলায় না।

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

![চলমান ফ্লো: cart-এ filter, map, reduce](../images/anim-bn-13.svg)

**কী হচ্ছে:** প্রতিটি method নতুন array দেয়, তাই ছোট ধাপ চেইন করা যায়।

**কেন হচ্ছে:** `reduce` initial value (`0`) নেয়। না দিলে খালি array error দেয়। Side effect বা `break` দরকার হলে `for...of`।

**ইন্টারভিউ টিপ:** বলুন, "map প্রতিটি item বদলায়, filter item রাখে, reduce এক মান বানায়।"

![অ্যানিমেশন: সহজ উদাহরণ: filter, map আর reduce দিয়ে cart total](../images/anim-bn-sec-13-2.svg)

---

## প্রশ্ন ১. var, let, const, hoisting আর temporal dead zone ব্যাখ্যা করুন।

**ছোট উত্তর:** `let` আর `const` block-scoped, নিজের লাইনের আগে পড়া যায় না। `var` function-scoped আর function-এর শুরুতে `undefined` হয়। ডিফল্টে `const`, বদলালে `let`, `var` এড়ান।

**বিস্তারিত:**
- **Hoisting:** declaration compile time-এ scope-এর উপরে যায়। `var` `undefined` হয়; `let`/`const`/`class` hoist হয় কিন্তু initialize হয় না।
- **Temporal dead zone (TDZ):** scope-এ ঢোকা আর declaration লাইনের মাঝের সময়। সেখানে নাম পড়লে `ReferenceError`।
- `function` declaration পুরোপুরি hoist হয়, আগে ডাকা যায়। `const`-এর function expression যায় না।
- `const` binding আবার assign করা ঠেকায়, object বদলানো নয়:
```js
const user = { name: "Ana" };
user.name = "Bia"; // OK
user = {};          // TypeError
```
- Loop-এ closure: `let` প্রতি iteration-এ নতুন binding দেয়; `var` একটাই শেয়ার করে।
```js
for (let i = 0; i < 3; i++) setTimeout(() => console.log(i)); // 0 1 2
for (var i = 0; i < 3; i++) setTimeout(() => console.log(i));  // 3 3 3
```

![অ্যানিমেশন: প্রশ্ন ১. var, let, const, hoisting আর temporal dead zone ব্যাখ্যা করুন।](../images/anim-bn-sec-13-3.svg)

---

## প্রশ্ন ২. Closure কী? বাস্তব ব্যবহার আর সাধারণ বাগ দিন।

**ছোট উত্তর:** Closure হলো function আর যেখানে তৈরি হয়েছিল সেই scope-এর variable। Outer function ফিরে গেলেও function সেই variable ব্যবহার করে। Closure state লুকায়, কিন্তু বড় ডাটা জীবিত রাখতে বা পুরোনো মান ধরে রাখতে পারে।

**বিস্তারিত:**
- ব্যবহার: callback, event handler, module pattern (private variable), function factory, memoization।
```js
function makeCounter() {
  let count = 0;                 // private state
  return { inc: () => ++count, get: () => count };
}
```
- **Stale closure বাগ:** callback পুরোনো মান ধরে রেখেছে।
```js
// BUG: the interval always sees the first value
useEffect(() => {
  const id = setInterval(() => console.log(count), 1000);
  return () => clearInterval(id);
}, []); // FIX: add count to deps, or read from a ref
```
- **Memory:** closure পুরো outer scope জীবিত রাখে। বড় array ধরা ছোট handler তাকে মুক্ত হতে দেয় না।
- Async callback-এ loop-এ `let` দিয়ে প্রতি iteration-এর মান ধরুন বা argument হিসেবে দিন:
```js
items.forEach((item) => setTimeout(() => send(item), 100)); // safe
```

![অ্যানিমেশন: প্রশ্ন ২. Closure কী? বাস্তব ব্যবহার আর সাধারণ বাগ দিন।](../images/anim-bn-sec-13-4.svg)

---

## প্রশ্ন ৩. `this` কীভাবে কাজ করে, আর arrow function আলাদা কীভাবে?

**ছোট উত্তর:** `this` ঠিক হয় function ডাকার সময়। Method call `this`-কে object করে। সাধারণ call strict mode-এ `undefined` বা global object করে। Arrow function-এর নিজের `this` নেই; বাইরের `this` ব্যবহার করে।

**বিস্তারিত:**
- নিয়ম, ক্রমে:
  1. `new Fn()` → নতুন object।
  2. `obj.method()` → `obj`।
  3. `fn.call(x)` / `apply` / `bind` → `x`।
  4. সাধারণ `fn()` → strict mode-এ `undefined`।
- **হারানো `this`:**
```js
const user = {
  name: "Ana",
  greet() { return "Hi " + this.name; },
};
setTimeout(user.greet, 10);        // TypeError: cannot read name of undefined
setTimeout(() => user.greet(), 10); // OK
setTimeout(user.greet.bind(user), 10); // OK
```
- Arrow function যেখানে লেখা সেখান থেকে `this` নেয়। Object method বা constructor হিসেবে ব্যবহার করবেন না।
- `bind` নতুন function দেয়; `call` আর `apply` এখনই ডাকে। `call` এক এক argument, `apply` array।
- Class strict mode ব্যবহার করে, তাই method-এ `this`-এর global fallback নেই।

![অ্যানিমেশন: প্রশ্ন ৩. this কীভাবে কাজ করে, আর arrow function আলাদা কীভাবে?](../images/anim-bn-sec-13-5.svg)

---

## প্রশ্ন ৪. JavaScript-এ prototype আর class ব্যাখ্যা করুন।

**ছোট উত্তর:** Object prototype chain দিয়ে অন্য object থেকে উত্তরাধিকার পায়। Class হলো prototype-এর উপরে syntax। `class` method prototype-এ থাকে আর শেয়ার হয়; instance field প্রতি object-এ থাকে।

**বিস্তারিত:**
- প্রতিটি object-এর prototype-এ internal link থাকে। Lookup `null` পর্যন্ত চেইনে ওঠে।
- `Object.create(proto)` দেওয়া prototype-এর object বানায়। `Object.getPrototypeOf` পড়ে। `Object.hasOwn` নিজের field দেখে।
- Class উদাহরণ:
```js
class User {
  #id;                       // private field
  constructor(id, name) { this.#id = id; this.name = name; }
  greet() { return `Hi ${this.name}`; }   // on User.prototype
  static create(name) { return new User(crypto.randomUUID(), name); }
}
```
- `extends` prototype chain সেট করে। `super()` parent constructor ডাকে। `super()` ছাড়া subclass `this` ব্যবহার করতে পারে না।
- `instanceof` prototype chain দেখে; realm আর plain object-এ ব্যর্থ হয়।
- `Object.prototype` বা built-in prototype নোংরা করবেন না। সব object ভাঙে।
- `#private` field বাইরে থেকে পড়া যায় না। পুরোনো `_name` রীতির চেয়ে পরিষ্কার।

![অ্যানিমেশন: প্রশ্ন ৪. JavaScript-এ prototype আর class ব্যাখ্যা করুন।](../images/anim-bn-sec-13-6.svg)

---

## প্রশ্ন ৫. Equality আর type conversion ব্যাখ্যা করুন।

**ছোট উত্তর:** `===` মান আর type দুটোই দেখে। `==` আগে type বদলায়। সবসময় `===`, শুধু `null` আর `undefined` একসাথে দেখতে `x == null`।

**বিস্তারিত:**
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
- `+` সংখ্যা যোগ করে বা string জোড়ে। এক পাশে string হলে জোড়ে।
- Object থেকে primitive-এ `valueOf`/`toString`। তাই `[1] + 1 === "11"`।
- `typeof null` `"object"` দেয় (পুরোনো বাগ)। `x === null` দিয়ে দেখুন।
- Array-এর `typeof` `"object"`। `Array.isArray(x)` ব্যবহার করুন।
- `Number.isNaN(x)` conversion করে না। পুরোনো global `isNaN("abc")` `true`, কারণ আগে বদলায়।
- কপি: `{ ...obj }` আর `[...arr]` shallow। Nested object শেয়ার হয়। Plain ডাটার deep copy-তে `structuredClone`।

![অ্যানিমেশন: প্রশ্ন ৫. Equality আর type conversion ব্যাখ্যা করুন।](../images/anim-bn-sec-13-7.svg)

---

## প্রশ্ন ৬. Microtask আর task queue-র পার্থক্য?

**ছোট উত্তর:** Task (macrotask) timer আর I/O থেকে আসে। Microtask promise আর `queueMicrotask` থেকে। প্রতিটি task আর callback-এর পরে engine পরের task আর render-এর আগে সব microtask চালায়।

**বিস্তারিত:**
```js
console.log("1");
setTimeout(() => console.log("2"), 0);
Promise.resolve().then(() => console.log("3"));
console.log("4");
// Output: 1, 4, 3, 2
```
- লম্বা microtask chain render আর timer আটকে দিতে পারে। Promise chain ছোট রাখুন।
- `await` microtask হিসেবে ফেরে। `await`-এর পরের code পরে চলে, এখন নয়।
- Render task-এর মাঝে হয়, microtask-এর মাঝে নয়। দ্রুত microtask loop-ও paint ব্লক করে।
- Node.js-এ আরও phase (timer, poll, check) আর `process.nextTick`, যা promise-এর আগে চলে। [08-nodejs.md](08-nodejs.md) দেখুন।
- ভারী CPU কাজ ব্রাউজারেও একই thread ব্লক করে। ভারী client কাজে Web Worker।

![অ্যানিমেশন: প্রশ্ন ৬. Microtask আর task queue-র পার্থক্য?](../images/anim-bn-sec-13-8.svg)

---

## প্রশ্ন ৭. Async কাজ parallel-এ কীভাবে চালাবেন, আর আংশিক ব্যর্থতা কীভাবে সামলাবেন?

**ছোট উত্তর:** সব সফল হতে হবে হলে `Promise.all`, সব ফল চাইলে `Promise.allSettled`, প্রথম শেষ হলে `Promise.race`, প্রথম সফল হলে `Promise.any`। বড় batch-এ concurrency সীমিত করুন।

**বিস্তারিত:**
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
- `for` loop-এ `await` একবারে একটি চালায়। প্রতিটি ধাপ আগেরটার উপর নির্ভর করলে তবেই ঠিক।
- `Promise.all` প্রথম error-এ reject করে, কিন্তু বাকি promise চলতে থাকে। দরকারে `AbortController` দিয়ে বাতিল করুন।
- সবসময় timeout দিন: `fetch(url, { signal: AbortSignal.timeout(3000) })`।
- Error handling ভুলবেন না: unhandled rejection Node crash করতে পারে।

![অ্যানিমেশন: প্রশ্ন ৭. Async কাজ parallel-এ কীভাবে চালাবেন, আর আংশিক ব্যর্থতা কীভাবে সামলাবেন](../images/anim-bn-sec-13-9.svg)

---

## প্রশ্ন ৮. TypeScript: type কী দেখে, আর runtime validation কেন দরকার?

**ছোট উত্তর:** TypeScript compile time-এ type দেখে তারপর মুছে দেয়। Runtime-এ JavaScript-এ type নেই। API, form, file, env var থেকে ডাটা যেকোনো কিছু হতে পারে, তাই edge-এ validate করুন।

**বিস্তারিত:**
- `strict: true` `strictNullChecks`, `noImplicitAny` আরও চালু করে। নতুন code-এ সবসময় চালু রাখুন।
- `any` check বন্ধ করে। `unknown` নিরাপদ: ব্যবহারের আগে narrow করতে হবে।
```ts
function parse(input: unknown) {
  if (typeof input === "string") return input.trim();
  throw new Error("Expected a string");
}
```
- Boundary-তে Zod বা Valibot দিয়ে validate করুন, তারপর type infer করুন:
```ts
const UserSchema = z.object({ id: z.string(), email: z.string().email() });
type User = z.infer<typeof UserSchema>;
const user = UserSchema.parse(await res.json()); // throws on bad data
```
- `as User` প্রতিশ্রুতি, যাচাই নয়। ডাটার আকার ভুল হলে বাগ হয়।
- `@ts-expect-error` আসল error লুকায়। শুধু comment আর ভালো কারণে ব্যবহার করুন।
- Type পুরোপুরি মুছে যায়: runtime check নেই, `interface`/`type`-এর runtime class নেই।

![অ্যানিমেশন: প্রশ্ন ৮. TypeScript: type কী দেখে, আর runtime validation কেন দরকার?](../images/anim-bn-sec-13-10.svg)

---

## প্রশ্ন ৯. Generics, union, narrowing আর utility type ব্যাখ্যা করুন।

**ছোট উত্তর:** Generics এক function লিখে অনেক type-এ চালায় আর type-গুলো জুড়ে রাখে। Union কয়েকটি type দেয়। Narrowing দেখে কোনটি আছে। Utility type বিদ্যমান type বদলায়।

**বিস্তারিত:**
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
- **Narrowing:** `typeof`, `instanceof`, `in`, literal-এ `===`, custom type guard `x is User`, আর exhaustive `never` check।
- Literal `kind`/`status` সহ **discriminated union** state (loading, success, error) মডেলের সবচেয়ে পরিষ্কার উপায়।
- **Utility type:** `Partial<T>`, `Required<T>`, `Pick`, `Omit`, `Record`, `Readonly`, `ReturnType`, `Awaited`।
- **`as const`** literal type রাখে আর array readonly করে।
- ছোট output চাইলে `enum` এড়ান; string union বা `as const` object সহজ।
- Readonly array/object (`readonly T[]`, `Readonly<T>`) ভুল বদল ঠেকায়। শেয়ার করা API-তে ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ৯. Generics, union, narrowing আর utility type ব্যাখ্যা করুন।](../images/anim-bn-sec-13-11.svg)

---

## প্রশ্ন ১০. interface বনাম type, আর "structural typing" মানে কী?

**ছোট উত্তর:** দুটোই object-এর আকার বর্ণনা করে। `interface` খোলা (merge করা যায়) আর public API-তে সাধারণ। `type` union, tuple, mapped বা conditional type-ও বানাতে পারে। TypeScript নাম নয়, আকার মেলায়।

**বিস্তারিত:**
- Structural typing: object-এর দরকারি আকার থাকলে type মেলে। Class বা interface-এর নাম গুরুত্বপূর্ণ নয়।
```ts
interface Point { x: number; y: number }
const p = { x: 1, y: 2, z: 3 };
const q: Point = p; // OK: extra fields are allowed for a variable
const r: Point = { x: 1, y: 2, z: 3 }; // Error: excess property check on a literal
```
- `interface` extend আর declaration-merge করা যায় (library type-এ দরকারি)।
- `type` union (`type Id = string | number`), function type, tuple আর mapped type-এ ভালো।
- একই নামের duplicate interface নীরবে merge হয়। দরকারি বা বাগ হতে পারে।
- বাস্তবে টিমে একটাই রীতি বেছে নিন।
- Branded type ID মেশানো ঠেকায়: `type UserId = string & { __brand: "UserId" }`।

![অ্যানিমেশন: প্রশ্ন ১০. interface বনাম type, আর "structural typing" মানে কী?](../images/anim-bn-sec-13-12.svg)

---

## প্রশ্ন ১১. Scenario: callback ভুল মান log করে, বা method "cannot read properties of undefined" throws করে। কীভাবে debug করবেন?

**উত্তরের গঠন:**
1. ভুল মান হলে stale closure সন্দেহ করুন: function পুরোনো variable ধরে রেখেছে।
2. Callback কোথায় তৈরি হলো দেখুন। বাইরের scope থেকে state/props পড়ছে কি না দেখুন।
3. Breakpoint বা callback-এ `console.log` দিয়ে reproduce করুন। ধরা মান আর বর্তমান মান দুটোই log করুন।
4. সমাধান: ref থেকে পড়ুন (React-এ `useRef`), মান argument হিসেবে দিন, সঠিক dependency দিন, বা functional state update (`setCount(c => c + 1)`)।
5. `this` error-এ method কীভাবে ডাকা হচ্ছে দেখুন। Callback হিসেবে পাঠানো `obj.method` `obj` হারায়। Arrow wrapper বা `.bind(obj)` দিয়ে ঠিক করুন।
6. Outer মান বদলানোর পরে callback ডাকা টেস্ট দিন, যাতে বাগ ফিরে না আসে।

![অ্যানিমেশন: প্রশ্ন ১১. Scenario: callback ভুল মান log করে, বা method "cannot read properties](../images/anim-bn-sec-13-13.svg)

---

## প্রশ্ন ১২. Async JavaScript-এ error কীভাবে সামলাবেন?

**ছোট উত্তর:** `await`-এর সাথে `try/catch`, সব promise rejection সামলান, আর একটি কেন্দ্রীয় error boundary দিন। Callback আর promise মেশাবেন না। Stack log করুন, `AbortController` দিয়ে timeout দিন, খালি catch ব্লক এড়ান।

**বিস্তারিত:**
- `try/catch`-এ `await` sync throw আর rejected promise দুটোই ধরে।
- `.catch()` ছাড়া `.then()` unhandled rejection হয়। Process-level listener দিয়ে log করুন।
- `Promise.all`-এ একটি rejection সব reject করে। সব ফল গুরুত্বপূর্ণ হলে `Promise.allSettled`।
- `fetch`-এ `AbortSignal.timeout(5000)` দিয়ে timeout দিন। নাহলে request অনন্তকাল আটকে থাকতে পারে।
- Express-এ কেন্দ্রীয় error handler (`next(err)`) বা React-এ error boundary। Error গিলবেন না।
- String নয়, `Error` object throw করুন। `requestId`, `userId`-র মতো context field দিন।
- Retry-তে শুধু idempotent operation আর network error, backoff আর limit সহ।

![অ্যানিমেশন: প্রশ্ন ১২. Async JavaScript-এ error কীভাবে সামলাবেন?](../images/anim-bn-sec-13-14.svg)

---

## প্রশ্ন ১৩. `map`, `filter`, `reduce` কীভাবে কাজ করে, আর কখন কোনটি?

**ছোট উত্তর:** `map` প্রতিটি item বদলে নতুন array দেয়। `filter` test পাস করা item রাখে। `reduce` item-গুলো এক মানে মেলায়। কোনোটিই মূল array বদলায় না।

**উদাহরণ:**
```js
const nums = [1, 2, 3, 4];
const doubled = nums.map((n) => n * 2);        // [2, 4, 6, 8]
const evens = nums.filter((n) => n % 2 === 0); // [2, 4]
const sum = nums.reduce((acc, n) => acc + n, 0); // 10
```

**বিস্তারিত:**
- পড়ার মতো ডাটা বদলাতে ধাপ চেইন করুন। প্রতিটি নতুন array ছোট, টেস্টযোগ্য ধাপ।
- `reduce`-এ সবসময় initial value দিন: `0`, `[]`, বা `{}`। না দিলে খালি array error দেয়।
- আগে থামতে `find`, `some`, `every`। Nested list-এ `flatMap`।
- Side effect বা `break` দরকার হলে `for...of` ভালো।
- React-এ `items.map(...)` list বানায়। প্রতিটি item-এ স্থির `key` দিন।

![অ্যানিমেশন: প্রশ্ন ১৩. map, filter, reduce কীভাবে কাজ করে, আর কখন কোনটি?](../images/anim-bn-sec-13-15.svg)

---

## প্রশ্ন ১৪. Destructuring, spread আর rest কী?

**ছোট উত্তর:** Destructuring object বা array থেকে মান বের করে variable-এ রাখে। Spread array বা object থেকে item বের করে কপি করে। Rest বাকি item নতুন array বা object-এ জমায়।

**উদাহরণ:**
```js
const user = { name: "Ana", role: "admin", city: "Dhaka" };

const { name, ...rest } = user;         // name = "Ana", rest = { role, city }
const copy = { ...user, role: "editor" }; // shallow copy with one change
const [first, ...others] = [1, 2, 3];    // first = 1, others = [2, 3]

function sum(...nums) {
  return nums.reduce((a, b) => a + b, 0);
}
```

**বিস্তারিত:**
- Spread আর rest দুটোই shallow। Nested object শেয়ার হয়। Deep copy-তে `structuredClone`।
- Default মান: `const { role = "user" } = user;`।
- Function props সরাসরি destructure: `function Card({ title, children }) {}`।
- Rest pattern-এ শেষে থাকতে হবে। `const [...rest, last] = arr` error।
- Spread array আর string-এ কাজ করে। Method বা prototype কপি করে না।

![অ্যানিমেশন: প্রশ্ন ১৪. Destructuring, spread আর rest কী?](../images/anim-bn-sec-13-16.svg)

---

## প্রশ্ন ১৫. null আর undefined-এর পার্থক্য?

**ছোট উত্তর:** `undefined` মানে variable-এ এখনো মান নেই বা property অনুপস্থিত। `null` হলো খালি মান যা ডেভেলপার ইচ্ছা করে দেন। দুটোই falsy, কিন্তু এক নয়।

**উদাহরণ:**
```js
let a;              // undefined (no value assigned)
const b = null;     // null (empty on purpose)
const o = {};
o.x;                // undefined (missing property)

a == null;          // true (matches both)
a === undefined;    // true
```

**বিস্তারিত:**
- `typeof null` `"object"` দেয়। পুরোনো ভাষার বাগ। `value === null` দিয়ে দেখুন।
- Function-এর default মান শুধু `undefined`-এ কাজ করে। `null` default এড়িয়ে যায়।
- `JSON.stringify` object-এর `undefined` property বাদ দেয়, `null` রাখে।
- Optional chaining chain ভাঙলে `undefined` দেয়। Fallback-এ `??`।
- "মান নেই" বোঝাতে `null` পছন্দ করুন। `undefined` মানে "সেট করা হয়নি"।
- আলাদা করতে `===`। দুটো একসাথে দেখতে `== null`।

![অ্যানিমেশন: প্রশ্ন ১৫. null আর undefined-এর পার্থক্য?](../images/anim-bn-sec-13-17.svg)

---

## প্রশ্ন ১৬. JavaScript-এ event delegation কী?

**ছোট উত্তর:** Event delegation parent element-এ একটি listener বসায়। Listener `event.target` আর bubbling দেখে কোন child ক্লিক হয়েছে। বর্তমান আর ভবিষ্যতের child-এ কাজ করে।

**উদাহরণ:**
```js
document.querySelector("#list").addEventListener("click", (e) => {
  const btn = e.target.closest("button.delete");
  if (!btn) return;
  removeItem(btn.dataset.id);
});
```

**বিস্তারিত:**
- একটি listener অনেক child সামলায়। Re-render-এ memory বাঁচে।
- `closest()` নিকটতম মিলে যাওয়া parent বা নিজেকে খুঁজে।
- পুরোনো code-এ `e.target` text node হতে পারে। Element-এ `closest` ব্যবহার করুন।
- `stopPropagation()` bubbling থামিয়ে delegation ভাঙে। Delegated list-এ এড়ান।
- Focus আর blur bubble করে না। `focusin`/`focusout` বা capture mode।
- Shadow DOM host-এ event retarget করে। Shadow root পার হলে composed path দেখুন।

![অ্যানিমেশন: প্রশ্ন ১৬. JavaScript-এ event delegation কী?](../images/anim-bn-sec-13-18.svg)

---

## প্রশ্ন ১৭. Optional chaining আর nullish coalescing কী?

**ছোট উত্তর:** `?.` বাম পাশ `null` বা `undefined` হলে থেমে `undefined` দেয়। `??` শুধু `null` বা `undefined`-এ ডান পাশ দেয়। সংখ্যা আর খালি string-এ `??` `||`-এর চেয়ে নিরাপদ।

**উদাহরণ:**
```js
const city = user?.address?.city;   // no throw
const port = config.port ?? 3000;   // 0 stays 0
const name = input ?? "guest";      // "" stays ""
input || "guest";                  // "" becomes "guest"
const id = res?.data?.[0]?.id;
```

**বিস্তারিত:**
- `?.` বাকি chain short-circuit করে। Missing validation লুকাতে বেশি ব্যবহার করবেন না।
- `||` `0`, `""`, `false`, `NaN`-কেও অনুপস্থিত ধরে। `??` ধরে না।
- `??=` শুধু বাম পাশ `null`/`undefined` হলে assign করে।
- TypeScript `??`-এর পরে narrow করে: বাম পাশ nullish না হলে non-null থাকে।
- External input boundary-তে validate করুন। Optional chaining crash ঠেকায়, খারাপ ডাটা ঠিক করে না।
- বন্ধনী ছাড়া `??` আর `||` একসাথে মেশানো যায় না। বিভ্রান্তিকর code ঠেকাতে এই নিয়ম।

![অ্যানিমেশন: প্রশ্ন ১৭. Optional chaining আর nullish coalescing কী?](../images/anim-bn-sec-13-19.svg)

---

## অতিরিক্ত প্রশ্ন ১: `for...of`, `for...in` আর `forEach`-এর পার্থক্য?

**ছোট উত্তর:** `for...of` iterable-এর মান (array, string, Map) নিয়ে চলে আর `break`/`await` সমর্থন করে। `for...in` object-এর enumerable key (string) নিয়ে চলে — array-তে ব্যবহার করবেন না। `forEach` প্রতিটি item-এ callback চালায়, কিন্তু `break` বা `await` কাজ করে না।

**বিস্তারিত:**
- Array-তে `for...in` index string দেয় আর prototype property-ও আসতে পারে।
- `forEach`-এ `return` শুধু callback থেকে বেরোয়, পুরো loop থেকে নয়।
- Async loop-এ `for...of` + `await` পরপর চলে; parallel চাইলে `Promise.all`।
- Object-এর key-এ `Object.keys`/`Object.entries` + `for...of` পরিষ্কার।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ১: for...of, for...in আর forEach-এর পার্থক্য?](../images/anim-bn-sec-13-20.svg)

---

## অতিরিক্ত প্রশ্ন ২: Shallow copy আর deep copy কীভাবে করবেন?

**ছোট উত্তর:** `{ ...obj }`, `Object.assign`, `[...arr]` shallow — শুধু উপরের স্তর কপি করে, nested object শেয়ার থাকে। Deep copy-তে `structuredClone(obj)` (আধুনিক) বা library (lodash `cloneDeep`)।

**বিস্তারিত:**
- `JSON.parse(JSON.stringify(obj))` deep copy করে, কিন্তু `Date`, `Map`, `Set`, `undefined`, function হারায়।
- `structuredClone` Date, Map, Set, ArrayBuffer কপি করে; function কপি করে না।
- React state আপডেটে nested object বদলাতে পুরো পথ কপি করুন, নাহলে render হয় না।
- বড় object ঘন ঘন deep copy করলে performance খরচ বাড়ে।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ২: Shallow copy আর deep copy কীভাবে করবেন?](../images/anim-bn-sec-13-21.svg)

---

## অতিরিক্ত প্রশ্ন ৩: TypeScript-এ `unknown` আর `any`-এর পার্থক্য?

**ছোট উত্তর:** `any` সব check বন্ধ করে — যেকোনো কিছু করা যায়। `unknown` নিরাপদ: যেকোনো কিছু হতে পারে, কিন্তু ব্যবহারের আগে type narrow করতে হবে।

**বিস্তারিত:**
- API response, `JSON.parse`, `catch` error-এ `unknown` ব্যবহার করুন।
- `typeof`, `instanceof`, Zod schema দিয়ে narrow করুন।
- `any` একবার ঢুকলে পুরো call chain-এ ছড়ায়।
- `catch (e: unknown)`-এ `e instanceof Error` দেখে message নিন।

![অ্যানিমেশন: অতিরিক্ত প্রশ্ন ৩: TypeScript-এ unknown আর any-এর পার্থক্য?](../images/anim-bn-sec-13-22.svg)

---

## Scenario প্রশ্ন

**"React-এ button ক্লিক করলে পুরোনো count দেখায়।"**
- Stale closure: handler পুরোনো state ধরে রেখেছে।
- Functional update `setCount(c => c + 1)` ব্যবহার করুন।
- Effect dependency ঠিক করুন বা ref থেকে পড়ুন।

**"API থেকে আসা ডাটায় `undefined` error, TypeScript ঠিক ছিল।"**
- TypeScript runtime-এ কিছু check করে না।
- Response Zod দিয়ে validate করুন।
- Optional chaining শুধু crash ঠেকায়, ডাটার আকার ঠিক করে না।

![অ্যানিমেশন: Scenario প্রশ্ন](../images/anim-bn-sec-13-23.svg)

---

## দ্রুত রিভিশন: JavaScript/TypeScript-এর সেরা ১০ প্রশ্ন

1. `var` / `let` / `const`, hoisting, TDZ
2. Closure আর stale closure
3. `this` নিয়ম আর arrow function
4. Prototype আর class
5. `==` বনাম `===` আর conversion trap
6. Microtask বনাম task
7. `Promise.all` বনাম `allSettled`, concurrency limit
8. Runtime-এ type মুছে যায়; input validate করুন
9. Generics, union, narrowing
10. Structural typing আর `interface` বনাম `type`

![অ্যানিমেশন: দ্রুত রিভিশন: JavaScript/TypeScript-এর সেরা ১০ প্রশ্ন](../images/anim-bn-sec-13-24.svg)
