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

## প্রশ্ন ১৮. JavaScript-এ Map, Set, WeakMap আর Symbol কখন ব্যবহার করবেন?

**ছোট উত্তর:** Key string না হলে, বা insertion order আর size দরকার হলে `Map`। Unique মান আর দ্রুত সদস্যতা যাচাইয়ে `Set`। `WeakMap` আর `WeakSet` object দুর্বলভাবে ধরে রাখে, তাই garbage collection আটকায় না। `Symbol` এমন unique key বানায় যা string key-এর সাথে সংঘর্ষ করে না।

**উদাহরণ:**
```js
const cache = new Map();
cache.set(userId, { name: "Ada" });
cache.has(userId);                 // true
cache.delete(userId);

const unique = [...new Set(["a", "b", "a"])];  // ["a", "b"]

const meta = new WeakMap();
function attach(el, data) { meta.set(el, data); }  // el garbage collect হতে পারে

const ID = Symbol("id");
const obj = { [ID]: 123 };
obj[ID];                           // 123, সাধারণ string key থেকে লুকানো
```

**বিস্তারিত:**
- Object-এর key string বা symbol। `Map` যেকোনো মানকে key রাখে, object-সহ, আর key-কে string-এ বদলায় না।
- `Set` আর `Map` insertion order রাখে। `new Set(arr)` দিয়ে duplicate মুছে আবার array বানানো সাধারণ প্যাটার্ন।
- `WeakMap`-এর key অবশ্যই object। DOM node বা class instance-এর মতো প্রতি-object গোপন ডাটায় ব্যবহার করুন, memory leak ছাড়াই।
- `WeakMap` iterable নয় আর `size` নেই, কারণ entry যেকোনো সময় হারাতে পারে।
- `Symbol` key `JSON.stringify` আর `Object.keys` এড়িয়ে যায়, যা internal flag-এর জন্য ভালো।
- সাধারণ record-এ `Object.keys` / `Object.entries`; key dynamic বা non-string হলে `Map`।

**সিনিয়র উত্তর:** বড় hot path-এ `Set.has` `array.includes`-এর চেয়ে অনেক দ্রুত (O(1) বনাম O(n))। অভ্যাস নয়, কাজের জন্য structure বাছুন।

![অ্যানিমেশন: প্রশ্ন ১৮. JavaScript-এ Map, Set, WeakMap আর Symbol কখন ব্যবহার করবেন?](../images/anim-bn-sec-13-32.svg)

---

## প্রশ্ন ১৯. Debounce আর throttle-এর পার্থক্য কী?

**ছোট উত্তর:** Debounce N মিলিসেকেন্ড ধরে কল বন্ধ হওয়ার অপেক্ষা করে, তারপর একবার চালায়। Search input আর form validation-এ ব্যবহার করুন। Throttle কল চলতে থাকলেও প্রতি N মিলিসেকেন্ডে সর্বোচ্চ একবার চালায়। Scroll, resize, আর mouse move event-এ ব্যবহার করুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- অনেক input একসাথে এলে যেখানে শেষ মানটাই দরকার, সেখানে debounce। নিয়মিত আপডেট দরকার হলে throttle।
- Timer handle রাখুন আর unmount-এ clear করুন। React-এ `useEffect` থেকে cleanup ফেরত দিন।
- পুরোনো async ফল বাতিল বা উপেক্ষা করুন: request sequence number রাখুন আর পুরোনো response বাদ দিন।
- Leading আর trailing option আচরণ বদলায়। প্রথম কল সাথে সাথে চলবে কি না ঠিক করুন।
- জটিল ক্ষেত্রে নিজে লিখবেন না; ছোট টেস্ট করা utility বা framework helper ব্যবহার করুন।
- Server code-এ rate limiter আর debounce এক নয়। সঠিক tool ব্যবহার করুন।

**সিনিয়র উত্তর:** Debounce load কমায়, কিন্তু feedback-ও দেরি করায়। Search box-এ loading state দেখান আর নিশ্চিত করুন শেষ keystroke-এর ফলই জেতে।

![অ্যানিমেশন: প্রশ্ন ১৯. Debounce আর throttle-এর পার্থক্য কী?](../images/anim-bn-sec-13-31.svg)

---

## প্রশ্ন ২০. Currying কী, আর কখন কাজে লাগে?

**ছোট উত্তর:** Currying অনেক argument নেওয়া function-কে এক এক argument নেওয়া function-এর শিকলে বদলায়। Partial application এখন কিছু argument ঠিক করে বাকিটার জন্য function ফেরত দেয়। দুটোই function পুনর্ব্যবহার আর ছোট, composable helper বানাতে সাহায্য করে।

**উদাহরণ:**
```js
// Curried add
const add = (a) => (b) => a + b;
add(2)(3);                      // 5

// bind দিয়ে partial application
function log(level, module, message) {
  console.log(`[${level}] [${module}] ${message}`);
}
const infoAuth = log.bind(null, "INFO", "auth");
infoAuth("login ok");

// পুনর্ব্যবহারযোগ্য validator
const hasMinLength = (min) => (value) => value.length >= min;
const isValidName = hasMinLength(3);
["Al", "Ada"].filter(isValidName);   // ["Ada"]
```

**বিস্তারিত:**
- Currying এক-argument function নিয়ে; partial application একসাথে কয়েকটি argument ঠিক করতে পারে। মানুষ প্রায়ই দুটো শব্দ একই ভাবার্থে ব্যবহার করে।
- `map`, `filter`, আর callback-এ config আগে থেকে ভরতে চাইলে কাজে লাগে।
- গভীর point-free code-এর বদলে স্পষ্ট curried helper লিখুন। পড়ার সহজতাই চতুরতার চেয়ে ভালো।
- TypeScript type দেখতে `(a: number) => (b: number) => number`।
- Logging বা middleware-এ factory function (`createLogger(module)`) প্রায়ই currying-এর চেয়ে পরিষ্কার।
- তিনটির বেশি argument বা option object সহজ হলে currying এড়ান।

**সিনিয়র উত্তর:** ছোট curried helper module boundary-তে দারুণ। বড় codebase-এ অতিরিক্ত point-free style stack trace আর code search কঠিন করে।

![অ্যানিমেশন: প্রশ্ন ২০. Currying কী, আর কখন কাজে লাগে?](../images/anim-bn-sec-13-25.svg)

---

## প্রশ্ন ২১. Generator আর iterator কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** Iterator `next()` দিয়ে এক এক করে মান দেয়। Generator (`function*`) `yield` দিয়ে iterator লেখে। বড় বা অলস (lazy) sequence প্রসেস করতে, custom iterable বানাতে, আর `for await...of` দিয়ে async flow লিখতে generator ব্যবহার করুন।

**উদাহরণ:**
```js
function* range(start, end) {
  for (let i = start; i < end; i++) yield i;
}
for (const n of range(1, 1000000)) {
  if (n > 3) break;              // ৪টি মানের পর থামে, memory ছোট থাকে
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

**বিস্তারিত:**
- Generator `yield`-এ থামে আর `next()`-এ আবার চলে। বড় array memory-তে না বানানো অলস pipeline-এ কাজে লাগে।
- `yield*` আরেকটি generator-এ কাজ দেয়।
- Async generator `for await...of` দিয়ে চলে, paginated API আর streaming ডাটায় দারুণ।
- Loop ভাঙলে iterator-এর `return()` cleanup চালায় (যেমন generator-এর `finally`)।
- Custom iterable `[Symbol.iterator]() { return { next() {...} }; }` বাস্তবায়ন করে।
- Laziness বা custom iteration সুবিধা না দিলে সাধারণ array loop-এর বদলে generator ব্যবহার করবেন না।

**সিনিয়র উত্তর:** এক এক করে মান দরকার হলে generator data flow পরিষ্কার করে। বড় export job-এ সব row memory-তে না নিয়ে async generator প্রায়ই পরিষ্কার।

![অ্যানিমেশন: প্রশ্ন ২১. Generator আর iterator কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-13-26.svg)

---

## প্রশ্ন ২২. ESM আর CommonJS module-এর পার্থক্য কী?

**ছোট উত্তর:** ESM (`import`/`export`) JavaScript-এর অফিসিয়াল module সিস্টেম: static import, ডিফল্টে strict mode, top-level `await`, আর live binding। CommonJS (`require`/`module.exports`) Node-এর পুরোনো সিস্টেম: synchronous loading আর dynamic require। নতুন কোডে ESM ব্যবহার করুন, আর library হলে দুটোই সমর্থন করুন।

**উদাহরণ:**
```js
// ESM
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
export const name = "api";
export default function handler() {}

// Dynamic import (দুটোতেই চলে)
const mod = await import("./plugins/plugin.js");

// CommonJS
const path = require("node:path");
module.exports = { handler };
```

**বিস্তারিত:**
- ESM import কোড চলার আগেই resolve হয়, যা tree shaking আর static analysis সম্ভব করে। CommonJS function বা condition-এর ভেতরে `require` করতে পারে।
- ESM strict mode-এ চলে আর `__dirname` বা `__filename` দেয় না। `import.meta.url`-এর সাথে `fileURLToPath` ব্যবহার করুন।
- ESM-এ `require` নেই (`createRequire` ব্যবহার না করলে)। CommonJS-এ `import` চলে না।
- Package-এ `"type": "module"` দিলে `.js` ফাইল ESM হয়। অন্যটির জন্য `.cjs` বা `.mjs`।
- CommonJS থেকে named import-এ `default` interop লাগতে পারে। Library-র doc দেখুন আর নিজের Node version-এ টেস্ট করুন।
- কারণ ছাড়া module সিস্টেম মেশাবেন না। এতে resolution বাগ আর বিভ্রান্তিকর error হয়।

**সিনিয়র উত্তর:** নতুন Node service-এ ESM নিন আর প্রতি package-এ একই style রাখুন। Repo-তে সিদ্ধান্ত লিখে রাখুন, যাতে tooling আর টেস্ট মেলে।

![অ্যানিমেশন: প্রশ্ন ২২. ESM আর CommonJS module-এর পার্থক্য কী?](../images/anim-bn-sec-13-27.svg)

---

## প্রশ্ন ২৩. TypeScript: Zod দিয়ে API input কীভাবে যাচাই করবেন আর type পুনর্ব্যবহার করবেন?

**ছোট উত্তর:** Zod দিয়ে runtime schema বানান, input parse করুন, আর `z.infer` দিয়ে schema থেকে TypeScript type নিন। শুধু type runtime-এ ডাটা যাচাই করে না: JSON request তা ভাঙতে পারে। Boundary-তে যাচাই করুন: HTTP input, env var, queue message, আর third-party response।

**উদাহরণ:**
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

**বিস্তারিত:**
- অবৈধ ডাটায় `parse` throw করে; `safeParse` `{ success, data, error }` দেয়। Request handler-এ `safeParse` ব্যবহার করুন, যাতে বিস্তারিতসহ 400 দিতে পারেন।
- Parse-এর পর যাচাই করা ডাটার type ঠিক থাকে। আগে external input-কে `unknown` ভাবুন।
- একই schema type আর validation দুটোতেই ব্যবহার করুন: এক উৎস, কোনো drift নেই।
- Environment variable startup-এ একবার যাচাই করুন, যেমন `DATABASE_URL` আর `PORT`, আর না থাকলে দ্রুত fail করুন।
- Mass assignment ঝুঁকি থাকলে অজানা field বাদ দিন বা নাকচ করুন (`z.object({...}).strict()`)।
- Raw validation error internal schema নাম ফাঁস করলে সরাসরি দেখাবেন না; নিরাপদ response-এ বদলান।

**সিনিয়র উত্তর:** TypeScript compile-time type-এর নিশ্চয়তা দেয়, runtime নিরাপত্তার নয়। প্রতিটি API boundary-তে runtime চেক দরকার, আর shared schema type সৎ রাখার সবচেয়ে সস্তা উপায়।

![অ্যানিমেশন: প্রশ্ন ২৩. TypeScript: Zod দিয়ে API input কীভাবে যাচাই করবেন আর type পুনর্ব্যবহ](../images/anim-bn-sec-13-28.svg)

---

## প্রশ্ন ২৪. TypeScript: keyof, typeof, indexed access, mapped type, আর conditional type কী?

**ছোট উত্তর:** `keyof T` `T`-এর key-এর union দেয়। `typeof value` variable বা object-এর type দেয়। `T["key"]` হলো indexed access type। Mapped type key-এর union থেকে নতুন object type বানায়। Conditional type `extends ? :` দিয়ে type বাছে। এগুলো মিলেই পুনর্ব্যবহারযোগ্য utility type বানায়।

**উদাহরণ:**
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

// Nested field type নিরাপদে নিন
type UserId = User["id"];
```

**বিস্তারিত:**
- `keyof` আর indexed access দিয়ে `function get<T, K extends keyof T>(obj: T, key: K): T[K]` লেখা যায়। এটি type-safe property access।
- `[K in keyof T]`-সহ mapped type `readonly`, `?`, বা value type বদলাতে পারে। `as` remapping দিয়ে key নাম বদলানো যায়।
- Conditional type union-এর উপর distribute করে। `Exclude`, `Extract`, `ReturnType`, আর `Awaited` এগুলো দিয়েই বানানো।
- App service-এ খুব জটিল type-level কোড লিখবেন না; debug কঠিন আর compile ধীর হয়।
- Type-level টেস্ট বা ছোট consumer ফাইল দিয়ে type টেস্ট করুন, যাতে refactor inference না ভাঙে।
- Public type সহজ আর পড়ার মতো রাখুন। Type ব্যাখ্যা করতে প্যারাগ্রাফ লাগলে নির্দিষ্ট interface ব্যবহার করুন।

**সিনিয়র উত্তর:** Advanced type library লেখক আর shared helper-এর হাতিয়ার। App code-এ পরিষ্কার type আর runtime validation চতুর conditional type-এর চেয়ে বেশি বাগ আটকায়।

![অ্যানিমেশন: প্রশ্ন ২৪. TypeScript: keyof, typeof, indexed access, mapped type, আর conditiona](../images/anim-bn-sec-13-29.svg)

---

## প্রশ্ন ২৫. JavaScript-এ date আর time zone কীভাবে সামলাবেন?

**ছোট উত্তর:** Timestamp UTC-তে (বা `Z`-সহ ISO 8601 string) রাখুন, শুধু দেখানোর সময় user-এর time zone-এ বদলান, আর server-এর local time zone-এর উপর কখনো ভরসা করবেন না। দেখানোর জন্য স্পষ্ট `timeZone`-সহ `Intl.DateTimeFormat`, আর date হিসাবে date-fns-tz, Luxon, বা Day.js-এর মতো library। Runtime সমর্থন করলে নতুন `Temporal` API দেখুন।

**উদাহরণ:**
```js
// UTC-তে রাখুন
const now = new Date();
const iso = now.toISOString();             // "2026-12-18T10:00:00.000Z"

// নির্দিষ্ট zone-এ দেখান
const fmt = new Intl.DateTimeFormat("bn-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
fmt.format(new Date(iso));

// Non-standard string parse করা এড়ান
new Date("2026-12-18");          // UTC midnight, local midnight নয়
new Date(2026, 11, 18);           // local time; অন্য zone-এ সরে যেতে পারে
```

**বিস্তারিত:**
- `Date` হলো সময়ের একটি instant (epoch থেকে মিলিসেকেন্ড) আর local-time getter। Getter মেশিনের time zone-এর উপর নির্ভর করে।
- Database-এ UTC রাখুন (PostgreSQL-এ `timestamptz`) আর API-তে ISO string পাঠান।
- জন্মদিন বা all-day event-এ timestamp নয়, সাধারণ date (`YYYY-MM-DD`) রাখুন, যাতে দিন সরে না যায়।
- `new Date("YYYY-MM-DD")` UTC midnight; `new Date(2026, 11, 18)` local midnight। মেশালে এক দিন কম-বেশি বাগ হয়।
- DST (daylight saving time) দিনের দৈর্ঘ্য আর offset বদলায়। `24 * 60 * 60 * 1000` নয়, time-zone-aware library দিয়ে দিন যোগ করুন।
- Server আর টেস্টে `TZ=UTC` দিন, আর দুটি time zone-এর user দিয়ে টেস্ট করুন।

**সিনিয়র উত্তর:** Project-এ নিয়ম লিখে রাখুন: UTC-তে রাখুন, নামকরা zone-এ দেখান, আর শুধু ক্যালেন্ডারের মানে সাধারণ date রাখুন। বেশিরভাগ date বাগ এই তিনটি মেশানো থেকেই আসে।

![অ্যানিমেশন: প্রশ্ন ২৫. JavaScript-এ date আর time zone কীভাবে সামলাবেন?](../images/anim-bn-sec-13-30.svg)

---

## প্রশ্ন ২৬. ArrayBuffer আর typed array কী, আর কখন ব্যবহার করবেন?

**ছোট উত্তর:** `ArrayBuffer` হলো কাঁচা bytes-এর নির্দিষ্ট ব্লক। Typed array (`Uint8Array`, `Int32Array`, `Float64Array`) আর `DataView` সেই bytes-কে সংখ্যা হিসেবে পড়ে ও লেখে। Binary ডাটা, ছবি ও অডিও প্রসেসিং, ফাইল ফরম্যাট, WebSocket, আর performance-গুরুত্বপূর্ণ সংখ্যার কাজে ব্যবহার করুন। Node.js-এ `Buffer` হলো `Uint8Array`-এর subclass।

**উদাহরণ:**
```js
const buf = new ArrayBuffer(8);
const view = new DataView(buf);
view.setInt32(0, 1024);              // ডিফল্টে big-endian
view.setInt32(4, 2048);
console.log(view.getInt32(0));       // 1024

const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes
const text = new TextEncoder().encode("hello");
const back = new TextDecoder().decode(text);

// Node Buffer হলো Uint8Array
const b = Buffer.from("hello", "utf8");
console.log(b.length, b.toString("hex"));
```

**বিস্তারিত:**
- Typed array একই buffer শেয়ার করে। `subarray()` কপি না করে view বানায়; `slice()` কপি করে।
- Typed array-র element size আর type নির্দিষ্ট। `DataView` দিয়ে network বা ফাইল ফরম্যাটে byte order (`littleEndian` flag) বাছা যায়।
- Worker-এ পাঠানো `ArrayBuffer` sender থেকে বিচ্ছিন্ন (detached) হয়ে যায়। ব্রাউজারে `SharedArrayBuffer`-এ cross-origin isolation লাগে।
- Binary protocol পড়ার সময় endianness গুরুত্বপূর্ণ। `DataView` তা স্পষ্ট করে।
- UTF-8 রূপান্তরে `TextEncoder` / `TextDecoder`; হাতে code point ম্যাপ করবেন না।
- সাধারণ JSON আর string ডাটায় typed array জটিলতা বাড়ায়। Payload সত্যিই bytes হলে ব্যবহার করুন।

**সিনিয়র উত্তর:** Binary বাগ চুপচাপ থাকে: একটা ভুল offset পুরো ফাইল সরা দেয়। লেখা প্রতিটি parser-এর জন্য জানা bytes দিয়ে ছোট টেস্ট লিখুন।

![অ্যানিমেশন: প্রশ্ন ২৬. ArrayBuffer আর typed array কী, আর কখন ব্যবহার করবেন?](../images/anim-bn-sec-13-40.svg)

---

## প্রশ্ন ২৭. JavaScript-এ garbage collection কীভাবে কাজ করে, আর memory leak-এর কারণ কী?

**ছোট উত্তর:** JavaScript engine mark-and-sweep garbage collection ব্যবহার করে: কোনো live reference থেকে object-এ পৌঁছানো না গেলে সেটি মুক্ত হয়। Leak হয় যখন কিছু এমন reference ধরে রাখে যা ধরা উচিত নয়: ভুলে যাওয়া timer, global variable, event listener, সীমাহীন cache, আর বিচ্ছিন্ন DOM node।

**উদাহরণ:**
```js
// Leak: module-level cache-এ array চিরকাল বাড়ে
const cache = new Map();
function save(key, value) { cache.set(key, value); }

// সমাধান: LRU দিয়ে size সীমিত করুন বা পুরোনো entry মুছুন
function saveBounded(key, value) {
  cache.set(key, value);
  if (cache.size > 1000) cache.delete(cache.keys().next().value);
}

// Leak: listener কখনো সরানো হয় না
window.addEventListener("resize", handler);
// সমাধান: component unmount-এ সরান
window.removeEventListener("resize", handler);
```

**বিস্তারিত:**
- Node.js-এ Chrome DevTools-সহ `--inspect`, heap snapshot নিন, আর একই কাজ বারবার করার পর retained object তুলনা করুন।
- Closure variable-কে ততদিন বাঁচিয়ে রাখে যতদিন function পৌঁছানোর মতো থাকে। Timer callback পুরো request object memory-তে ধরে রাখতে পারে।
- `clearInterval` ছাড়া `setInterval` Node আর ব্রাউজার দুটোতেই সাধারণ leak।
- Cache-এ size limit আর TTL দরকার। সীমাহীন Map memory বাড়ার বড় কারণ।
- WeakMap আর WeakSet object-এ ডাটা রাখে collection না আটকেই।
- ব্রাউজারে JS reference থাকলে বিচ্ছিন্ন DOM node বেঁচে থাকে; memory tab দেখুন।

**সিনিয়র উত্তর:** Memory leak ধীরে দেখা দেয়: দিনের পর দিন RSS বাড়ে, তারপর pod OOM-kill হয়। সময়ের সাথে memory ট্র্যাক করুন আর hot path load-test করুন।

![অ্যানিমেশন: প্রশ্ন ২৭. JavaScript-এ garbage collection কীভাবে কাজ করে, আর memory leak-এর কার](../images/anim-bn-sec-13-39.svg)

---

## প্রশ্ন ২৮. Object.is, NaN, আর Map key-তে equality কীভাবে কাজ করে?

**ছোট উত্তর:** `===`-এ `NaN` নিজের সমান নয় আর `+0 === -0` সত্য। `Object.is` দুটোই ঠিক করে: `Object.is(NaN, NaN)` সত্য আর `Object.is(+0, -0)` মিথ্যা। `Map` আর `Set` SameValueZero নিয়ম ব্যবহার করে: `NaN`-এর সাথে `NaN` মেলে, আর `+0` ও `-0` একই key।

**উদাহরণ:**
```js
NaN === NaN;              // false
Object.is(NaN, NaN);      // true
Object.is(0, -0);         // false
0 === -0;                 // true

const set = new Set([NaN, NaN, +0, -0]);
console.log(set.size);    // 2 (একটি NaN, একটি zero)

const m = new Map();
m.set(NaN, "unknown");
console.log(m.get(NaN));  // "unknown"
```

**বিস্তারিত:**
- প্রায় সব equality চেকে `===` ব্যবহার করুন। `null` আর `undefined` দুটোই ধরতে স্পষ্ট `x == null` ছাড়া `==` এড়ান।
- Object আর array `===`-এ reference দিয়ে তুলনা হয়, content দিয়ে নয়: `{} === {}` মিথ্যা।
- React আর state library-তে পরিবর্তন ধরতে `Object.is` কাজে লাগে, কারণ এটি `NaN` আর signed zero ঠিক সামলায়।
- Deep equality-তে recursive বা library চেক (`deepEqual`) দরকার, আর cycle সামলাতে হবে।
- `Map` key SameValueZero-এ তুলনা হয়, তাই একই field-এর দুটি আলাদা object আলাদা key।
- `Object.is` object-এর deep তুলনার বিকল্প নয়।

**সিনিয়র উত্তর:** দুটি object মানে সমান হতে হলে একটি key (যেমন ID) ঠিক করুন আর Map বা Set-এ সেই key ব্যবহার করুন।

![অ্যানিমেশন: প্রশ্ন ২৮. Object.is, NaN, আর Map key-তে equality কীভাবে কাজ করে?](../images/anim-bn-sec-13-33.svg)

---

## প্রশ্ন ২৯. কোন আধুনিক array আর object helper জানা উচিত?

**ছোট উত্তর:** `flat` আর `flatMap` nested array সমান করে, `at` ঋণাত্মক index দিয়ে শেষ থেকে পড়ে, `findLast` / `findLastIndex` শেষ থেকে খোঁজে, `Object.groupBy` callback দিয়ে item দল করে, আর `structuredClone` cycle-সহ ডাটার deep copy করে। এগুলো পুরোনো অনেক utility function-এর কাজ করে।

**উদাহরণ:**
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

**বিস্তারিত:**
- `Object.groupBy` null prototype-সহ object দেয়; key string না হলে `Map.groupBy` ব্যবহার করুন।
- `structuredClone` function আর DOM node-এ throw করে, আর cycle ও Map/Set সামলায়। JSON clone সেগুলো হারায়।
- `[...arr].reverse().find(...)` array কপি করে; `findLast` পরিষ্কার।
- `flatMap` হলো `map` তারপর `flat(1)`। Flatten না চাইলে সাধারণ `map`।
- পুরোনো ব্রাউজার দরকার হলে runtime আর TypeScript lib target দেখুন; polyfill বা utility ব্যবহার করুন।
- Loop পড়তে সহজ হলে আধুনিক helper loop-এর বিকল্প নয়।

**সিনিয়র উত্তর:** আধুনিক built-in dependency কমায়। এক লাইনের কাজে library যোগ করার আগে দেখুন ভাষা বা runtime-এ সেটি আছে কি না।

![অ্যানিমেশন: প্রশ্ন ২৯. কোন আধুনিক array আর object helper জানা উচিত?](../images/anim-bn-sec-13-34.svg)

---

## প্রশ্ন ৩০. Intl দিয়ে text, সংখ্যা, তারিখ, আর তালিকা কীভাবে ফরম্যাট করবেন?

**ছোট উত্তর:** `Intl` API locale নিয়মে সংখ্যা ফরম্যাট করে `Intl.NumberFormat` দিয়ে, তারিখ `Intl.DateTimeFormat` দিয়ে, আপেক্ষিক সময় `Intl.RelativeTimeFormat` দিয়ে, ভাষা-সচেতন তুলনা `Intl.Collator` দিয়ে, আর plural `Intl.PluralRules` দিয়ে। এটি ব্রাউজার আর Node-এ বিল্ট-ইন, তাই দেখানোর জন্য library লাগে না।

**উদাহরণ:**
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

**বিস্তারিত:**
- Formatter object cache করুন। Loop-এ নতুন `Intl.NumberFormat` বানানো ধীর।
- তারিখে সবসময় স্পষ্ট `timeZone` দিন। না দিলে server-এর zone output-এ ঢুকে যায়।
- বাংলা সংখ্যা (`bn-BD`) বনাম বাংলা লেখায় ইংরেজি সংখ্যা চাইলে `numberingSystem` বা locale tag দিন।
- `Intl.Collator` accent আর non-Latin script-এ সঠিক sort order দেয়: `arr.sort(new Intl.Collator("bn").compare)`।
- `Intl` ফরম্যাটিং runtime-এর ICU ডাটার উপর নির্ভর করে। Server আর client-এ output দেখুন, কারণ version আলাদা হতে পারে।
- `Intl.Segmenter` text-কে grapheme, word, বা sentence-এ ভাগ করে, যা search আর character গণনায় সাহায্য করে।

**সিনিয়র উত্তর:** দেখানোর ফরম্যাট presentation layer-এর কাজ, database-এর নয়। UTC আর সংখ্যা ডাটা হিসেবে রাখুন; user-এর কাছে একবার ফরম্যাট করুন।

![অ্যানিমেশন: প্রশ্ন ৩০. Intl দিয়ে text, সংখ্যা, তারিখ, আর তালিকা কীভাবে ফরম্যাট করবেন?](../images/anim-bn-sec-13-35.svg)

---

## প্রশ্ন ৩১. TypeScript: React prop, state, আর event কীভাবে type করবেন?

**ছোট উত্তর:** Prop-কে interface বা type দিয়ে type করুন, দরকারে `children: React.ReactNode` দিন। সাধারণ মানে `useState`-কে infer করতে দিন, জটিল state-এ union বা object type দিন। Event handler-কে সঠিক React event type দিন: `React.ChangeEvent<HTMLInputElement>`, `React.FormEvent<HTMLFormElement>`, `React.MouseEvent<HTMLButtonElement>`।

**উদাহরণ:**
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

**বিস্তারিত:**
- ডিফল্টে `React.FC` ব্যবহার করবেন না; typed prop-সহ সাধারণ function সহজ আর ভালো compose করে।
- `useState<Status>("idle")` state-কে union-এ সীমিত করে। ডাটাসহ state-এ discriminated union: `{ status: "error"; message: string }`।
- Generic component: `function List<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode })`।
- বাইরের ডাটায় `unknown` দিন, তারপর যাচাই করে type সংকুচিত করুন।
- Handler-কে `any` type করবেন না। Event type `e.target` আর `e.currentTarget` ঠিক দেয়।
- `ComponentProps<"button">` দিয়ে native prop বাড়ান: `type Props = React.ComponentProps<"button"> & { variant: "primary" | "ghost" }`।

**সিনিয়র উত্তর:** ভালো prop type হলো component-এর API। Error চাপা দিতে `any` বাড়াবাড়ি করবেন না; type কঠিন হলে component boundary ঠিক করুন বা state-কে union হিসেবে মডেল করুন।

![অ্যানিমেশন: প্রশ্ন ৩১. TypeScript: React prop, state, আর event কীভাবে type করবেন?](../images/anim-bn-sec-13-36.svg)

---

## প্রশ্ন ৩২. TypeScript: satisfies, as const, আর discriminated union কখন ব্যবহার করবেন?

**ছোট উত্তর:** `as const` literal-কে তার সঠিক মানের type-এ জমিয়ে দেয়। `satisfies Type` মান type-এর সাথে মেলে কি না দেখে, কিন্তু সংকীর্ণ inferred type ধরে রাখে। Discriminated union হলো শেয়ার করা literal field (`type` বা `status`)-সহ object type-এর সেট, যা `switch`-এ পুরো object সংকুচিত করতে দেয়।

**উদাহরণ:**
```ts
type Route = { path: string; auth: boolean };
const routes = {
  home: { path: "/", auth: false },
  admin: { path: "/admin", auth: true },
} satisfies Record<string, Route>;
// routes.admin.path থাকে "/admin" (সংকীর্ণ), কিন্তু ভুল লেখা ধরা পড়ে

const COLORS = ["red", "green", "blue"] as const;
type Color = (typeof COLORS)[number];    // "red" | "green" | "blue"

type Result =
  | { status: "ok"; data: string }
  | { status: "error"; message: string };

function handle(r: Result) {
  if (r.status === "ok") return r.data.toUpperCase();
  return r.message;                       // error variant-এ সংকুচিত
}
```

**বিস্তারিত:**
- `satisfies` মানকে annotated type-এ চওড়া না করেই গঠন যাচাই করে। Config map আর constant-এ দারুণ।
- `as const` array-কে readonly tuple আর object property-কে readonly literal type বানায়। সত্য না হতে পারে এমন type-এ `as` cast করবেন না।
- Discriminated union প্রায়ই `loading`, `error`, `data` বুলিয়ানের বদলে অসম্ভব state আটকায়।
- Compile time-এ বাদ পড়া case ধরতে default branch-এ `never` চেক দিন।
- Type guard (`x is Foo`) আর `in` চেক runtime কোডে union সংকুচিত করে।
- Union ছোট আর সমতল রাখুন। এক branch-এ অনেক field থাকলে type ভাগ করুন।

**সিনিয়র উত্তর:** Discriminated union দিয়ে অসম্ভব state মডেল থেকেই সরিয়ে দিন। তখন এক শ্রেণির runtime বাগ compile error হয়ে যায়।

![অ্যানিমেশন: প্রশ্ন ৩২. TypeScript: satisfies, as const, আর discriminated union কখন ব্যবহার ক](../images/anim-bn-sec-13-37.svg)

---

## প্রশ্ন ৩৩. অ্যাপের জন্য TypeScript strictness আর module resolution কীভাবে সেট করবেন?

**ছোট উত্তর:** `strict: true` চালু করুন আর চালু রাখুন। সম্ভব হলে `noUncheckedIndexedAccess`, `noImplicitOverride`, আর `forceConsistentCasingInFileNames` যোগ করুন। Node অ্যাপে `module: "NodeNext"` (বা `"Node16"`), আর Vite, Next.js, বা bundler-এ বানানো অ্যাপে `moduleResolution: "Bundler"`। শুধু source ফাইল include করুন আর third-party type কোলাহল এড়াতে `skipLibCheck: true` রাখুন।

**উদাহরণ:**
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

**বিস্তারিত:**
- `strict` চালু করে `noImplicitAny`, `strictNullChecks`, `strictFunctionTypes` আরও অনেক কিছু। Deadline-এ এটি বন্ধ করবেন না; type ঠিক করুন।
- `noUncheckedIndexedAccess` `arr[i]`-কে `T | undefined` বানায়, যা আসল বাগ ধরে, তবে ছোট চেক লাগতে পারে।
- Next.js-এ তৈরি config ব্যবহার করুন আর `"@/*": ["./*"]`-এর মতো `paths` যোগ করুন।
- মিশ্র repo-তে app, test, আর tool-এর জন্য project reference বা আলাদা `tsconfig`।
- `moduleResolution: "Bundler"` bundler-এর মতো extension ছাড়া import দেয়; `NodeNext`-এ ESM import-এ `.js` extension লাগে।
- CI-তে `tsc --noEmit` চালান, আর editor যে error দেখায় CI সেটি না দেখে থাকতে দেবেন না।

**সিনিয়র উত্তর:** Strict TypeScript team-এর চুক্তি। নতুন project-এ strict শুরু করুন, আর পুরোনো কোড global চেক বন্ধ না করে ফাইল ধরে ধরে migrate করুন।

![অ্যানিমেশন: প্রশ্ন ৩৩. অ্যাপের জন্য TypeScript strictness আর module resolution কীভাবে সেট কর](../images/anim-bn-sec-13-38.svg)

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
