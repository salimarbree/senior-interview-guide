// Builds looping Bangla flow diagrams for the "সহজ উদাহরণ" sections in bn/01..06.
// Each step says what happens (কী হচ্ছে) and why it happens (কেন হচ্ছে).
// Usage: node make-bn-flows.mjs
import fs from 'node:fs';

const FLOWS = [
  {
    id: '01',
    title: 'সহজ উদাহরণ: git push থেকে প্রোডাকশন',
    subtitle: 'ছোট একটি পরিবর্তন কয়েকটি স্বয়ংক্রিয় ধাপ পার হয়। প্রতিটি ধাপ সফল হলেই পরের ধাপ শুরু হয়।',
    steps: [
      { label: 'পুশ', what: 'মেইন ব্রাঞ্চে কোড যায়', why: 'ছোট পরিবর্তন দ্রুত টেস্ট করা যায়' },
      { label: 'বিল্ড ও টেস্ট', what: 'লিন্ট ও ইউনিট টেস্ট চলে', why: 'বাগ প্রোডাকশনে যাওয়ার আগেই ধরা পড়ে' },
      { label: 'প্যাকেজ', what: 'Docker ইমেজ তৈরি হয়', why: 'একবার বানালে সব জায়গায় একই ইমেজ যায়' },
      { label: 'স্টেজিং', what: 'ডিপ্লয় ও স্মোক টেস্ট', why: 'আসল ট্রাফিকের আগেই যাচাই হয়' },
      { label: 'ক্যানারি', what: '৫% ট্রাফিক নতুন ভার্সনে', why: 'সমস্যা হলে অল্প ইউজার ক্ষতিগ্রস্ত হয়' },
      { label: 'প্রোডাকশন', what: '১০০% ট্রাফিক বা রোলব্যাক', why: 'মেট্রিক খারাপ হলে দ্রুত ফেরা যায়' },
    ],
    notes: ['নিয়ম: ছোট পরিবর্তন, স্বয়ংক্রিয় ধাপ, দ্রুত রোলব্যাক।', 'একটি ধাপ লাল হলে পুরো পাইপলাইন থামে; পুরোনো ভার্সন চালু থাকে।'],
  },
  {
    id: '02',
    title: 'সহজ উদাহরণ: Docker Compose দিয়ে অ্যাপ ও ডাটাবেস',
    subtitle: 'একটি কমান্ডেই দুটি কনটেইনার চালু হয়। তারা একই নেটওয়ার্কে কথা বলে, আর ডাটা থাকে ভলিউমে।',
    steps: [
      { label: 'compose up', what: 'দুটি কনটেইনার চালু হয়', why: 'এক কমান্ডে পুরো অ্যাপ ওঠে' },
      { label: 'নেটওয়ার্ক', what: 'দুজন এক প্রাইভেট নেটওয়ার্কে', why: 'সার্ভিসের নামেই একে অন্যকে পায়' },
      { label: 'ডাটাবেস', what: 'Postgres ও একটি ভলিউম', why: 'কনটেইনার মুছলেও ডাটা থেকে যায়' },
      { label: 'অ্যাপ', what: 'অ্যাপ চালু, পোর্ট ৮০৮০', why: 'ডাটাবেস রেডি হলে তবেই শুরু হয়' },
      { label: 'ব্যবহার', what: 'ব্রাউজারে localhost:8080', why: 'রিস্টার্টেও ডাটা নষ্ট হয় না' },
    ],
    notes: ['নিয়ম: অন্য সার্ভিসকে ডাকুন সার্ভিসের নামে, যেমন http://db:5432।', 'ডাটা রাখুন ভলিউমে, কনটেইনারের ভেতরে নয়।'],
  },
  {
    id: '03',
    title: 'সহজ উদাহরণ: Service হয়ে পডে রিকোয়েস্ট',
    subtitle: 'Service-এর একটি স্থির নাম ও IP থাকে। সে শুধু সেই পডগুলোতে ট্রাফিক পাঠায় যেগুলো প্রস্তুত।',
    steps: [
      { label: 'ক্লায়েন্ট', what: 'GET /api পাঠায়', why: 'অ্যাপের সাথে কথা বলতে চায়' },
      { label: 'সার্ভিস', what: 'স্থির নাম ও ClusterIP', why: 'পড বদলালেও ঠিকানা এক থাকে' },
      { label: 'এন্ডপয়েন্ট', what: 'শুধু রেডি পডের তালিকা', why: 'অপ্রস্তুত পডে ট্রাফিক যায় না' },
      { label: 'kube-proxy', what: 'একটি রেডি পডে পাঠায়', why: 'লোড সব পডে ভাগ হয়ে যায়' },
      { label: 'পড', what: 'উত্তর তৈরি করে পাঠায়', why: 'ইউজার দ্রুত ফলাফল পায়' },
    ],
    notes: ['নিয়ম: Service = স্থির ঠিকানা + লেবেল সিলেক্টর।', 'কোন পড ট্রাফিক পাবে তা ঠিক করে readiness probe।'],
  },
  {
    id: '04',
    title: 'সহজ উদাহরণ: Redis দিয়ে API রেট লিমিট',
    subtitle: 'একটি ছোট সময়ে প্রতি ইউজারের রিকোয়েস্ট গোনা হয়। Redis-এর INCR একক ধাপ, তাই রেস হয় না।',
    steps: [
      { label: 'রিকোয়েস্ট', what: 'ইউজারের কী বানায়', why: 'প্রতি ইউজার আলাদা গোনা হয়' },
      { label: 'INCR', what: 'কাউন্টার ১ বাড়ায়', why: 'একক ধাপ, দুটি সার্ভার রেস করে না' },
      { label: 'EXPIRE', what: '৬০ সেকেন্ডের টাইমার', why: 'পুরোনো কী নিজে নিজে মুছে যায়' },
      { label: 'চেক', what: '১০০ বা কম? তাহলে অনুমতি', why: 'সীমার ভেতর সবাই কাজ করতে পারে' },
      { label: 'লিমিট', what: '১০০ ছাড়ালে 429', why: 'সার্ভারকে বাড়তি চাপ থেকে বাঁচায়' },
    ],
    notes: ['নিয়ম: প্রতি ইউজার ও উইন্ডোর জন্য একটি atomic কাউন্টার, সাথে TTL।', 'সীমা ছাড়ালে 429 দিন এবং Retry-After হেডার দিন।'],
  },
  {
    id: '05',
    title: 'সহজ উদাহরণ: Kafka দিয়ে অর্ডারের ইভেন্ট',
    subtitle: 'কী ঠিক করে পার্টিশন বেছে নেয়। রেপ্লিকা ডাটা নিরাপদ রাখে, আর কনজিউমার কাজ শেষে অফসেট কমিট করে।',
    steps: [
      { label: 'প্রোডিউস', what: 'key = orderId দিয়ে ইভেন্ট', why: 'একই অর্ডারের ইভেন্ট একসাথে থাকে' },
      { label: 'পার্টিশন', what: 'hash(key) দিয়ে পার্টিশন', why: 'একই কী সবসময় একই পার্টিশনে' },
      { label: 'ব্রোকার', what: 'লিডার লেখে, রেপ্লিকা কপি করে', why: 'একটি ব্রোকার গেলেও ডাটা থাকে' },
      { label: 'কনজিউমার', what: 'ব্যাচ পড়ে, কাজ করে', why: 'একাধিক কনজিউমার সমান ভাগে চলে' },
      { label: 'কমিট', what: 'কাজ শেষে অফসেট কমিট', why: 'ক্র্যাশ করলে আবার পড়া যায়, হারায় না' },
    ],
    notes: ['নিয়ম: ক্রমের জন্য কী, নিরাপত্তার জন্য acks=all।', 'কাজ সফল হলেই অফসেট কমিট করুন; বারবার এলে কাজটি idempotent রাখুন।'],
  },
  {
    id: '06',
    title: 'সহজ উদাহরণ: ধীর API খুঁজে বের করা',
    subtitle: 'অ্যালার্ট থেকে শুরু করুন। মেট্রিকে দেখুন কোথায়, ট্রেসে দেখুন কোন ধাপ, লগে দেখুন কেন।',
    steps: [
      { label: 'অ্যালার্ট', what: 'p95 লেটেন্সি ২ সেকেন্ডের বেশি', why: 'ইউজার ধীর গতি টের পাচ্ছে' },
      { label: 'মেট্রিক', what: 'কোন এন্ডপয়েন্ট ধীর দেখে', why: 'পুরো সিস্টেম নয়, নির্দিষ্ট অংশ খোঁজা যায়' },
      { label: 'ট্রেস', what: 'ধীর স্প্যান = DB কোয়েরি', why: 'ঠিক কোন ধাপে সময় যাচ্ছে বোঝা যায়' },
      { label: 'লগ', what: 'রিকোয়েস্ট আইডি দিয়ে খোঁজে', why: 'আসল কারণ (কোয়েরি বা এরর) দেখা যায়' },
      { label: 'ফিক্স', what: 'ইনডেক্স বা ক্যাশ যোগ করে ডিপ্লয়', why: 'মূল কারণ সরালে সমস্যা ফেরে না' },
      { label: 'যাচাই', what: 'p95 আবার ২০০ ms', why: 'একই মেট্রিকে সমাধানের প্রমাণ মেলে' },
    ],
    notes: ['নিয়ম: মেট্রিক বলে কোথায়, ট্রেস বলে কোন ধাপে, লগ বলে কেন।', 'ঠিক করার পর একই সংখ্যায় যাচাই করুন।'],
  },
  {
    id: '07',
    title: 'সহজ উদাহরণ: Python-এ তিনটি web page আনা',
    subtitle: 'Thread pool একসাথে কয়েকটি কাজ চালায়। I/O-র অপেক্ষায় থাকলে thread GIL ছেড়ে দেয়, তাই অপেক্ষা গুলো একসাথে চলে।',
    steps: [
      { label: 'অনুরোধ', what: 'তিনটি URL-এর তালিকা', why: 'প্রতিটির জন্য আলাদা অপেক্ষা করতে হবে না' },
      { label: 'thread pool', what: '৩টি worker নেয়', why: 'একসাথে কয়েকটি কাজ শুরু হয়' },
      { label: 'URL খোলা', what: 'প্রতিটি thread fetch করে', why: 'network অপেক্ষায় CPU খালি থাকে' },
      { label: 'GIL ছাড়া', what: 'I/O-তে GIL ছাড়ে', why: 'অন্য thread তখন কাজ চালাতে পারে' },
      { label: 'ফল জোড়া', what: 'তিনটি উত্তর একসাথে', why: 'ক্রম না মেনেই সব শেষ হয়' },
      { label: 'সময়', what: 'প্রায় এক URL-এর সময়', why: 'সিরিয়ালের চেয়ে অনেক দ্রুত' },
    ],
    notes: ['নিয়ম: I/O-ভারী কাজে thread বা asyncio, CPU-ভারী কাজে multiprocessing।', 'GIL একসাথে একটিই Python bytecode চালায়; তাই CPU কাজ thread-এ দ্রুত হয় না।'],
  },
  {
    id: '08',
    title: 'সহজ উদাহরণ: Node.js-এ ২ GB ফাইল নিরাপদে পড়া',
    subtitle: 'পুরো ফাইল memory-তে না নিয়ে ছোট ছোট chunk-এ পড়া ও লেখা হয়। Writer ধীর হলে backpressure reader-কে থামায়।',
    steps: [
      { label: 'Read stream', what: 'ফাইল খোলে, ৬৪ KB chunk', why: 'পুরো ২ GB একসাথে মেমোরিতে নেয় না' },
      { label: 'chunk', what: 'এক এক করে ডাটা আসে', why: 'মেমোরি ব্যবহার প্রায় এক chunk' },
      { label: 'pipeline', what: 'chunk লেখায় পাঠায়', why: 'error ও cleanup নিজেই সামলায়' },
      { label: 'backpressure', what: 'writer ধীর হলে থামে', why: 'বাফার উপচে মেমোরি বাড়ে না' },
      { label: 'drain', what: 'জায়গা খালি হলে আবার পড়ে', why: 'গতি দুই পাশে মিলিয়ে চলে' },
      { label: 'শেষ', what: 'ফাইল কপি সম্পন্ন', why: 'বড় ফাইলেও process বাঁচে' },
    ],
    notes: ['নিয়ম: বড় বা অজানা আকারের ডাটায় stream আর pipeline ব্যবহার করুন।', 'fs.readFile পুরো ফাইল মেমোরিতে নেয়; ২ GB ফাইলে process crash করতে পারে।'],
  },
  {
    id: '09',
    title: 'সহজ উদাহরণ: Django-তে একটি blog post খোলা',
    subtitle: 'একটি request কয়েকটি ছোট স্তর পার হয়। URL view বাছে, view model ডাকে, template HTML ভরে, Django response পাঠায়।',
    steps: [
      { label: 'GET /posts/1', what: 'ব্রাউজার request পাঠায়', why: 'ইউজার পোস্টটি দেখতে চায়' },
      { label: 'urls.py', what: 'path মিলিয়ে view বাছে', why: 'ঠিক কোন কোড চলবে তা ঠিক হয়' },
      { label: 'view', what: 'post id পড়ে model ডাকে', why: 'view শুধু সমন্বয় করে, পাতলা থাকে' },
      { label: 'ORM', what: 'SELECT চালায়, এক row', why: 'ডাটাবেস কাজ করে, Python নয়' },
      { label: 'template', what: 'title ও body বসে', why: 'HTML আলাদা রাখা সহজ' },
      { label: '200 OK', what: 'HTML response ফেরে', why: 'ব্রাউজার পোস্ট দেখায়' },
    ],
    notes: ['নিয়ম: URL route করে, view সমন্বয় করে, model ডাটার মালিক, template রেন্ডার করে।', 'অনুপস্থিত পোস্টে get_object_or_404 পরিষ্কার 404 দেয়।'],
  },
  {
    id: '10',
    title: 'সহজ উদাহরণ: React-এ Like বোতামে ক্লিক',
    subtitle: 'ক্লিকের পর state বদলায়, React নতুন UI হিসাব করে, শুধু বদলানো অংশ DOM-এ বসায়।',
    steps: [
      { label: 'ক্লিক', what: 'onClick হ্যান্ডলার চলে', why: 'ইউজার Like দিতে চায়' },
      { label: 'setState', what: 'count = count + 1', why: 'React state বদল জানে' },
      { label: 're-render', what: 'নতুন UI হিসাব হয়', why: 'state থেকেই UI আসে' },
      { label: 'diff', what: 'পুরোনো ও নতুন তুলনা', why: 'সব DOM না বদলে কম কাজ হয়' },
      { label: 'commit', what: 'শুধু বদলানো অংশ বসে', why: 'পেজ দ্রুত আপডেট হয়' },
      { label: 'paint', what: 'ব্রাউজার নতুন সংখ্যা দেখায়', why: 'ইউজার সাথে সাথে ফল দেখে' },
    ],
    notes: ['নিয়ম: state সরাসরি বদলাবেন না; setState বা setter ডাকুন।', 'একই state থেকে UI হিসাব হয়, তাই UI আর ডাটা আলাদা হয় না।'],
  },
  {
    id: '11',
    title: 'সহজ উদাহরণ: API একটি ডাটাবেস connection ধার করে',
    subtitle: 'Connection pool খোলা connection জমা রাখে। API একটি ধার নেয়, query চালায়, তারপর ফেরত দেয়।',
    steps: [
      { label: 'অনুরোধ', what: 'API-তে query আসে', why: 'ইউজার ডাটা চায়' },
      { label: 'pool', what: 'খালি connection খোঁজে', why: 'নতুন connection বানানো ধীর' },
      { label: 'ধার', what: 'একটি connection নেয়', why: 'একসাথে অনেক query চলে' },
      { label: 'query', what: 'SQL চালায়', why: 'ডাটাবেস কাজ শেষ করে' },
      { label: 'ফেরত', what: 'connection pool-এ যায়', why: 'পরের request পুনর্ব্যবহার করে' },
      { label: 'সীমা', what: 'সব ব্যস্ত হলে অপেক্ষা বা timeout', why: 'ডাটাবেস overload হয় না' },
    ],
    notes: ['নিয়ম: connection সবসময় finally-তে ফেরত দিন; নাহলে pool শেষ হয়ে যায়।', 'Pool আকার DB-র সর্বোচ্চ connection-এর নিচে রাখুন।'],
  },
  {
    id: '12',
    title: 'সহজ উদাহরণ: দুই সার্ভারে zero-downtime deploy',
    subtitle: 'নতুন ভার্সন আগে এক সার্ভারে ওঠে, health check পাস করে, তারপর ট্রাফিক বদলায়। পুরোনো সার্ভার চলমান request শেষ করে থামে।',
    steps: [
      { label: 'নতুন ভার্সন', what: 'server-2-তে চালু', why: 'পুরোনো এখনো ট্রাফিক নিচ্ছে' },
      { label: 'health check', what: '/health পাস করে', why: 'প্রস্তুত না হলে ট্রাফিক যায় না' },
      { label: 'LB বদল', what: 'ট্রাফিক server-2-তে', why: 'ইউজার নতুন ভার্সন পায়' },
      { label: 'drain', what: 'server-1 চলমান request শেষ করে', why: 'কোনো request মাঝপথে কাটে না' },
      { label: 'থামে', what: 'server-1 বন্ধ', why: 'নতুন ভার্সন একা চলে' },
      { label: 'পরের বার', what: 'একই ধাপ উল্টো দিকে', why: 'দুই সার্ভার পালাক্রমে deploy হয়' },
    ],
    notes: ['নিয়ম: আগে নতুন চালু, তারপর পুরোনো বন্ধ; উল্টো করলে downtime হয়।', 'Health check আর graceful shutdown ছাড়া zero-downtime সম্ভব নয়।'],
  },
  {
    id: '13',
    title: 'সহজ উদাহরণ: filter, map আর reduce দিয়ে cart total',
    subtitle: 'কার্টের আইটেম থেকে প্রথমে অকার্যকর বাদ, তারপর দাম হিসাব, শেষে সব যোগ। প্রতিটি ধাপ নতুন array বা এক মান দেয়।',
    steps: [
      { label: 'ইনপুট', what: 'কার্টের আইটেম তালিকা', why: 'কাঁচা ডাটা থেকে হিসাব শুরু' },
      { label: 'filter', what: 'available আইটেম রাখে', why: 'যা কেনা যাবে না তা বাদ' },
      { label: 'map', what: 'price × qty হিসাব', why: 'প্রতিটি আইটেমের মোট দাম' },
      { label: 'reduce', what: 'সব দাম যোগ', why: 'একটি total সংখ্যা দরকার' },
      { label: 'ফল', what: 'cart total', why: 'checkout-এ এই সংখ্যা যায়' },
    ],
    notes: ['নিয়ম: filter ও map নতুন array দেয়; মূল array বদলায় না।', 'প্রতিটি ধাপ ছোট ও আলাদা, তাই টেস্ট করা সহজ।'],
  },
  {
    id: '14',
    title: 'সহজ উদাহরণ: FastAPI-তে sign up ও welcome email',
    subtitle: 'Request আসে, Pydantic ইনপুট যাচাই করে, ইউজার সেভ হয়, email background task-এ যায়, তারপর response ফেরে।',
    steps: [
      { label: 'POST /signup', what: 'JSON body আসে', why: 'নতুন ইউজার তৈরি হবে' },
      { label: 'Pydantic', what: 'email ও password যাচাই', why: 'খারাপ ইনপুট আগেই বাতিল' },
      { label: 'DB সেভ', what: 'ইউজার INSERT হয়', why: 'অ্যাকাউন্ট এখন স্থায়ী' },
      { label: 'background', what: 'email কাজ queue-তে', why: 'সময় না নিয়ে response ফেরে' },
      { label: '201 Created', what: 'নতুন ইউজারের উত্তর', why: 'ক্লায়েন্ট জানে সফল হয়েছে' },
    ],
    notes: ['নিয়ম: ইনপুট মডেল দিয়ে যাচাই করুন, হাতে নয়।', 'ধীর কাজ (email, image) response-এর পথের বাইরে রাখুন।'],
  },
  {
    id: '15',
    title: 'সহজ উদাহরণ: SQL-এ top-3 রিপোর্ট',
    subtitle: 'ডাটাবেস একে একে ধাপ চালায়: কোন টেবিল, কোন শর্ত, কোন গ্রুপ, কোন ছাঁকনি, কোন কলাম, কোন ক্রম, কত row।',
    steps: [
      { label: 'FROM', what: 'orders টেবিল নেয়', why: 'ডাটার উৎস ঠিক হয়' },
      { label: 'WHERE', what: 'শুধু এই বছর', why: 'প্রয়োজন 없는 row বাদ' },
      { label: 'GROUP BY', what: 'customer অনুযায়ী দল', why: 'প্রতি customer-এর হিসাব দরকার' },
      { label: 'HAVING', what: 'sum > 10000 রাখে', why: 'দল-ভিত্তিক শর্ত' },
      { label: 'SELECT', what: 'customer, sum(total)', why: 'যে কলাম চাই শুধু তা' },
      { label: 'ORDER BY + LIMIT', what: 'বড় থেকে ছোট, top 3', why: 'রিপোর্টের উত্তর তৈরি' },
    ],
    notes: ['নিয়ম: WHERE row ছাঁকে, HAVING দল ছাঁকে।', 'ORDER BY আর LIMIT শেষে চলে; SELECT-এর alias WHERE-তে ব্যবহার করা যায় না।'],
  },
  {
    id: '16',
    title: 'সহজ উদাহরণ: একটি short URL খোলা',
    subtitle: 'লম্বা URL-এর ছোট কোড দেখে প্রথমে cache-এ খোঁজা হয়। না পেলে ডাটাবেসে যায়, ফল cache-এ রাখে, তারপর redirect দেয়।',
    steps: [
      { label: 'GET /abc123', what: 'short code আসে', why: 'ইউজার লিংকে ক্লিক করেছে' },
      { label: 'cache দেখে', what: 'Redis-এ কোড খোঁজে', why: 'বেশিরভাগ লিংক দ্রুত মেলে' },
      { label: 'miss হলে', what: 'DB-তে কোড খোঁজে', why: 'প্রথমবার বা cache expired হলে' },
      { label: 'cache ভরে', what: 'TTL সহ URL রাখে', why: 'পরেরবার দ্রুত হবে' },
      { label: '301 redirect', what: 'আসল URL-এ পাঠায়', why: 'ব্রাউজার গন্তব্যে পৌঁছায়' },
    ],
    notes: ['নিয়ম: cache-এ না মিললে DB, তারপর ফল cache-এ রাখুন।', '301 স্থায়ী redirect ব্রাউজার cache করে; count দরকার হলে 302 ভাবুন।'],
  },
  {
    id: '17',
    title: 'সহজ উদাহরণ: অ্যাকাউন্ট বানানো আর লগইন',
    subtitle: 'Password কখনো সরাসরি রাখা হয় না। Salt দিয়ে ধীর hash বানিয়ে রাখা হয়, লগইনে একই হিসাব করে তুলনা করা হয়।',
    steps: [
      { label: 'signup', what: 'email ও password আসে', why: 'নতুন অ্যাকাউন্ট তৈরি হবে' },
      { label: 'salt', what: 'random salt যোগ', why: 'একই password আলাদা hash হয়' },
      { label: 'hash', what: 'bcrypt/argon2 ধীর hash', why: 'চুরি হলে ভাঙা কঠিন' },
      { label: 'সেভ', what: 'hash DB-তে থাকে', why: 'আসল password কোথাও নেই' },
      { label: 'login', what: 'ইনপুট hash করে তুলনা', why: 'মিললে ইউজার প্রমাণ হয়' },
      { label: 'session', what: 'httpOnly cookie দেয়', why: 'JavaScript token চুরি করতে পারে না' },
    ],
    notes: ['নিয়ম: password কখনো encrypt বা plain রাখবেন না, শুধু ধীর salted hash।', 'Session cookie-তে Secure, HttpOnly আর SameSite দিন।'],
  },
  {
    id: '18',
    title: 'সহজ উদাহরণ: আসল test DB দিয়ে API endpoint টেস্ট',
    subtitle: 'প্রতিটি টেস্ট নিজের ডাটা বানায়, কাজ করে, ফল যাচাই করে, শেষে সব বাতিল হয় যাতে পরের টেস্ট পরিষ্কার পায়।',
    steps: [
      { label: 'test DB', what: 'আলাদা ডাটাবেস', why: 'আসল ডাটা নষ্ট হয় না' },
      { label: 'arrange', what: 'ইউজার ও ডাটা বানায়', why: 'টেস্টের দরকারি শুরু' },
      { label: 'act', what: 'API-তে request পাঠায়', why: 'আসল আচরণ যাচাই' },
      { label: 'assert', what: 'status ও body দেখে', why: 'প্রত্যাশিত ফল মেলে কি না' },
      { label: 'rollback', what: 'transaction ফিরে যায়', why: 'পরের টেস্ট পরিষ্কার শুরু' },
    ],
    notes: ['নিয়ম: বাইরের API নয়, নিজের কোড টেস্ট করুন; বাইরেরটা fake দিন।', 'একটি টেস্টে এক আচরণ মেলান, ব্যর্থ হলে কারণ সহজে বোঝা যায়।'],
  },
  {
    id: '19',
    title: 'সহজ উদাহরণ: MongoDB-তে blog post সেভ আর খোঁজা',
    subtitle: 'একটি document সেভ হয় এবং slug field-এ index থাকে। খোঁজার সময় index ব্যবহার হয় কি না explain দিয়ে দেখা যায়।',
    steps: [
      { label: 'insertOne', what: 'post document সেভ', why: 'সম্পর্কিত ডাটা একসাথে থাকে' },
      { label: 'index', what: 'slug-এ unique index', why: 'একই slug দুবার হয় না' },
      { label: 'find', what: 'slug দিয়ে খোঁজা', why: 'পোস্ট পেতে এক document পড়া' },
      { label: 'explain', what: 'IXSCAN দেখে', why: 'index ব্যবহার হচ্ছে কি না' },
      { label: 'ফল', what: 'document ফেরে', why: 'পোস্ট পেজ দেখানো যায়' },
    ],
    notes: ['নিয়ম: যা নিয়ে খোঁজা বা sort করবেন তাতে index দিন।', 'বারবার বদলানো ডাটায় embedded document বড় করবেন না।'],
  },
  {
    id: '20',
    title: 'সহজ উদাহরণ: এক GraphQL query-তে post আর author',
    subtitle: 'ক্লায়েন্ট চায় কোন field ঠিক করে দেয়। Server schema দিয়ে যাচাই করে, resolver ডাটা আনে, author গুলো এক batch-এ পড়ে।',
    steps: [
      { label: 'query', what: 'post ও author field চায়', why: 'এক request-এ দরকারি ডাটা' },
      { label: 'validate', what: 'schema-র সাথে মেলায়', why: 'ভুল field আগেই বাতিল' },
      { label: 'resolver', what: 'post ডাটা আনে', why: 'প্রতিটি field নিজের ডাটা জানে' },
      { label: 'batch', what: 'author একসাথে লোড', why: 'N+1 query এড়ায়' },
      { label: 'JSON', what: 'ঠিক চাওয়া আকারে উত্তর', why: 'বাড়তি field যায় না' },
    ],
    notes: ['নিয়ম: depth ও complexity সীমিত করুন, নাহলে একটি query server ক্লান্ত করে।', 'Resolver-এ N+1 এড়াতে DataLoader বা batch আনে।'],
  },
  {
    id: '21',
    title: 'সহজ উদাহরণ: AWS-এ ইউজার আপনার অ্যাপ খোলে',
    subtitle: 'Request প্রথমে DNS আর CDN-এ আসে, তারপর load balancer হয়ে অ্যাপে, অ্যাপ ডাটাবেস থেকে উত্তর বানায়।',
    steps: [
      { label: 'Route 53', what: 'ডোমেইন IP দেখায়', why: 'নাম থেকে ঠিকানা মেলে' },
      { label: 'CloudFront', what: 'CDN cache দেখে', why: 'কাছের server থেকে দ্রুত' },
      { label: 'ALB', what: 'সুস্থ অ্যাপে পাঠায়', why: 'কয়েকটি server জুড়ে ভাগ' },
      { label: 'অ্যাপ', what: 'EC2/ECS-এ চলে', why: 'Business logic এখানে' },
      { label: 'RDS', what: 'Private subnet-এ query', why: 'ডাটাবেস বাইরে থেকে ঢাকা' },
      { label: 'উত্তর', what: 'ইউজারের কাছে ফেরে', why: 'পেজ দেখা যায়' },
    ],
    notes: ['নিয়ম: Public subnet-এ শুধু ALB; অ্যাপ আর ডাটাবেস private subnet-এ।', 'IAM-এ সবচেয়ে কম permission দিন।'],
  },
  {
    id: '22',
    title: 'সহজ উদাহরণ: service জুড়ে order দেওয়া',
    subtitle: 'Order service অর্ডার সেভ করে event পাঠায়। Payment আর inventory service সেই event শুনে নিজের কাজ করে, ব্যর্থ হলে compensate হয়।',
    steps: [
      { label: 'order', what: 'অর্ডার সেভ হয়', why: 'ইউজার কিনতে চায়' },
      { label: 'event', what: 'OrderCreated পাঠায়', why: 'অন্য service জানে' },
      { label: 'payment', what: 'টাকা কাটে', why: 'দাম নিশ্চিত হয়' },
      { label: 'inventory', what: 'stock কমায়', why: 'জিনিস আছে কি না নিশ্চিত' },
      { label: 'ব্যর্থতা', what: 'compensate বা refund', why: 'আধা অর্ডার থাকে না' },
      { label: 'saga শেষ', what: 'অর্ডার confirmed', why: 'সব ধাপ মিলে সম্পূর্ণ' },
    ],
    notes: ['নিয়ম: প্রতিটি ধাপ idempotent করুন, যাতে retry দুবার ক্ষতি না করে।', 'Request ID ট্রেসিং দিয়ে এক অর্ডার সব service-এ খুঁজুন।'],
  },
  {
    id: '23',
    title: 'সহজ উদাহরণ: SQL না NoSQL — অর্ডার সিস্টেমে সিদ্ধান্ত',
    subtitle: 'ডাটার সম্পর্ক, transaction, query ধরন, scale আর consistency ধাপে ধাপে দেখে সঠিক database বাছুন।',
    steps: [
      { label: 'ডাটা আকার', what: 'order, item, payment জড়িত', why: 'সম্পর্ক আছে কি না দেখি' },
      { label: 'transaction', what: 'টাকা ও stock একসাথে', why: 'হ্যাঁ হলে ACID দরকার' },
      { label: 'query', what: 'JOIN আর report লাগে', why: 'এগুলো SQL-এ শক্তিশালী' },
      { label: 'scale', what: 'শত মিলিয়ন write?', why: 'অনেক হলে sharding ভাবি' },
      { label: 'consistency', what: 'strong দরকার?', why: 'টাকায় দুর্বল consistency নয়' },
      { label: 'সিদ্ধান্ত', what: 'PostgreSQL + Redis cache', why: 'চাহিদার সাথে মেলে' },
    ],
    notes: ['নিয়ম: জনপ্রিয়তা নয়, ডাটার চাহিদা দেখে বাছুন।', 'অনেক সিস্টেমে relational মূল ডাটা আর NoSQL বিশেষ ব্যবহারে থাকে।'],
  },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = `'Noto Sans Bengali', 'Hind Siliguri', 'Nirmala UI', 'Bangla Sangam MN', Arial, sans-serif`;
const ACCENTS = [
  ['#eff6ff', '#2563eb', '#1d4ed8'],
  ['#f5f3ff', '#7c3aed', '#6d28d9'],
  ['#fff7ed', '#ea580c', '#c2410c'],
  ['#ecfdf5', '#16a34a', '#15803d'],
  ['#fffbeb', '#d97706', '#92400e'],
];

function wrap(text, maxChars, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = (last.length > maxChars - 1 ? last.slice(0, maxChars - 1) : last) + '…';
  }
  return lines;
}

function makeSvg(f) {
  const n = f.steps.length;
  const left = 40;
  const right = 1160;
  const gap = 16;
  const w = (right - left - gap * (n - 1)) / n;
  const cardY = 140;
  const cardH = 286;
  const titleChars = Math.max(10, Math.floor((w - 20) / 8.4));
  const detailChars = Math.max(11, Math.floor((w - 18) / 6.0));
  const dur = n * 2.4;

  let css = '';
  let cards = '';
  let arrows = '';
  let highlights = '';
  for (let i = 0; i < n; i++) {
    const s = (i * 100) / n;
    const e = ((i + 1) * 100) / n;
    const kf =
      i === 0
        ? `0%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`
        : `0%, ${(s + 0.5).toFixed(1)}% { opacity: 0; } ${(s + 1.5).toFixed(1)}%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`;
    css += `@keyframes f${i} { ${kf} }\n    .f${i} { animation: f${i} ${dur}s linear infinite; }\n    `;

    const x = left + i * (w + gap);
    const cx = x + w / 2;
    const [fill, stroke, dark] = ACCENTS[i % ACCENTS.length];
    const tLines = wrap(f.steps[i].label, titleChars, 2);
    const whatLines = wrap('কী: ' + f.steps[i].what, detailChars, 2);
    const whyLines = wrap('কেন: ' + f.steps[i].why, detailChars, 2);

    cards += `<rect x="${x.toFixed(1)}" y="${cardY}" width="${w.toFixed(1)}" height="${cardH}" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>\n`;
    cards += `  <circle cx="${cx.toFixed(1)}" cy="178" r="19" fill="${dark}"/>\n`;
    cards += `  <text x="${cx.toFixed(1)}" y="184" font-size="15" font-weight="700" fill="#ffffff" text-anchor="middle">${i + 1}</text>\n`;
    let y = 222;
    tLines.forEach((ln) => {
      cards += `  <text x="${cx.toFixed(1)}" y="${y}" font-size="13.5" font-weight="700" fill="${dark}" text-anchor="middle">${esc(ln)}</text>\n`;
      y += 19;
    });
    y += 4;
    whatLines.forEach((ln, j) => {
      const label = ln.startsWith('কী: ');
      cards += `  <text x="${cx.toFixed(1)}" y="${y}" font-size="${label ? 11.5 : 11.2}" font-weight="${label ? 700 : 500}" fill="${label ? '#1d4ed8' : '#334155'}" text-anchor="middle">${esc(ln)}</text>\n`;
      y += 17;
    });
    y += 6;
    whyLines.forEach((ln, j) => {
      const label = ln.startsWith('কেন: ');
      cards += `  <text x="${cx.toFixed(1)}" y="${y}" font-size="${label ? 11.5 : 11.2}" font-weight="${label ? 700 : 500}" fill="${label ? '#c2410c' : '#334155'}" text-anchor="middle">${esc(ln)}</text>\n`;
      y += 17;
    });
    highlights += `  <rect class="f${i}" x="${(x - 4).toFixed(1)}" y="${cardY - 4}" width="${(w + 8).toFixed(1)}" height="${cardH + 8}" rx="17" fill="none" stroke="#f59e0b" stroke-width="3.5"/>\n`;

    if (i < n - 1) {
      const ax1 = x + w + 1;
      const ax2 = x + w + gap - 1;
      const ay = cardY + 140;
      arrows += `    <line x1="${ax1.toFixed(1)}" y1="${ay}" x2="${(ax2 - 6).toFixed(1)}" y2="${ay}"/><polygon points="${(ax2 - 8).toFixed(1)},${ay - 5} ${ax2.toFixed(1)},${ay} ${(ax2 - 8).toFixed(1)},${ay + 5}"/>\n`;
    }
  }

  const trackY = 464;
  const cx0 = left + w / 2;
  const cxN = left + (n - 1) * (w + gap) + w / 2;
  const subLines = wrap(f.subtitle, 104, 2);
  const subSvg = subLines
    .map((ln, j) => `<text x="40" y="${74 + j * 21}" font-size="14.5" fill="#475569">${esc(ln)}</text>`)
    .join('\n  ');
  const ruleY = 494;
  const ruleLines = f.notes.flatMap((r) => wrap(r, 110, 2)).slice(0, 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="${FONT}">
  <style>
    ${css.trim()}
  </style>
  <rect width="1200" height="630" fill="#ffffff"/>
  <text x="40" y="42" font-size="24" font-weight="700" fill="#0f172a">${esc(f.title)}</text>
  ${subSvg}

${cards.trim()}

  <g stroke="#94a3b8" stroke-width="2" fill="#94a3b8">
${arrows.trim()}
  </g>

${highlights.trim()}

  <line x1="${cx0.toFixed(1)}" y1="${trackY}" x2="${cxN.toFixed(1)}" y2="${trackY}" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>
${f.steps
  .map((_, i) => {
    const cx = left + i * (w + gap) + w / 2;
    return `  <circle cx="${cx.toFixed(1)}" cy="${trackY}" r="4.5" fill="#94a3b8"/>`;
  })
  .join('\n')}
  <circle r="8" fill="#1f6feb">
    <animateMotion dur="${dur}s" repeatCount="indefinite" calcMode="linear" path="M${cx0.toFixed(1)},${trackY} L${cxN.toFixed(1)},${trackY}"/>
  </circle>

  <rect x="40" y="${ruleY}" width="1120" height="96" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
${ruleLines
  .map((ln, j) => `  <text x="62" y="${ruleY + 32 + j * 26}" font-size="13.5" fill="#334155">${esc(ln)}</text>`)
  .join('\n')}
  <text x="40" y="616" font-size="11.5" fill="#64748b">ছবিটি নিজে নিজে চলছে। নীল বিন্দু ধাপ ১ থেকে শেষ ধাপে যায়। প্রতিটি কার্ডে আছে কী হচ্ছে ও কেন হচ্ছে।</text>
</svg>
`;
}

let made = 0;
for (const f of FLOWS) {
  fs.writeFileSync(`images/anim-bn-${f.id}.svg`, makeSvg(f));
  made++;
}
console.log(`Generated ${made} Bangla flow SVGs.`);
