// Builds one small looping animated flow diagram for each "Easy example" section
// in chapters 07..22. Usage: node make-easy-flows.mjs
import fs from 'node:fs';

const FLOWS = [
  {
    id: '01',
    title: 'Easy example: from git push to production',
    subtitle: 'A small change passes a few automatic gates. Each gate must pass before the next one starts.',
    steps: [
      { label: 'Push', lines: ['git push to main', 'CI starts'] },
      { label: 'Build & test', lines: ['install + unit tests', 'lint + type check'] },
      { label: 'Package', lines: ['build Docker image', 'push to registry'] },
      { label: 'Staging', lines: ['deploy to staging', 'run smoke tests'] },
      { label: 'Canary', lines: ['5% of users', 'watch errors + latency'] },
      { label: 'Done', lines: ['100% of traffic', 'or roll back fast'] },
    ],
    rule: ['Rule: small changes, automatic gates, fast rollback.', 'One red gate stops the whole pipeline.'],
  },
  {
    id: '02',
    title: 'Easy example: web app and database with Docker Compose',
    subtitle: 'One command starts both containers on a private network. The database keeps its data in a volume.',
    steps: [
      { label: 'compose up', lines: ['read compose file', 'start 2 services'] },
      { label: 'Network', lines: ['db and web join', 'same private network', 'reach by name'] },
      { label: 'Database', lines: ['postgres + volume', 'health check passes'] },
      { label: 'App', lines: ['build + start', 'waits for db', 'port 8080 open'] },
      { label: 'Use', lines: ['browser :8080', 'data in volume', 'survives restart'] },
    ],
    rule: ['Rule: services talk by service name, like http://db:5432.', 'Data lives in a volume, not in the container.'],
  },
  {
    id: '03',
    title: 'Easy example: a request reaches a Pod through a Service',
    subtitle: 'A Service has one stable name and IP. It sends traffic only to Pods that are ready.',
    steps: [
      { label: 'Client', lines: ['GET /api', 'via Ingress or Pod'] },
      { label: 'Service', lines: ['ClusterIP', 'stable virtual IP', 'selector: app=web'] },
      { label: 'Endpoints', lines: ['list of ready Pods', 'unready Pods removed'] },
      { label: 'kube-proxy', lines: ['route to one Pod', 'balance requests'] },
      { label: 'Pod', lines: ['app on port 3000', 'builds response'] },
      { label: 'Return', lines: ['response to client', 'next request any Pod'] },
    ],
    rule: ['Rule: Service = stable address + label selector.', 'Readiness decides which Pods get traffic.'],
  },
  {
    id: '04',
    title: 'Easy example: rate limit an API with Redis',
    subtitle: 'Count requests per user in a short window. Redis INCR is atomic, so two servers do not race.',
    steps: [
      { label: 'Request', lines: ['user 42 calls /api', 'key rl:42:1200'] },
      { label: 'INCR', lines: ['INCR key', 'first call sets 1'] },
      { label: 'EXPIRE', lines: ['first call sets', 'TTL 60 seconds'] },
      { label: 'Check', lines: ['count <= 100?', 'yes -> allow'] },
      { label: 'Limit', lines: ['over 100 -> 429', 'Retry-After header'] },
    ],
    rule: ['Rule: one atomic counter per user and window, with a TTL.', 'Return 429 when the count passes the limit.'],
  },
  {
    id: '05',
    title: 'Easy example: an order event goes through Kafka',
    subtitle: 'The key picks the partition. Replicas keep the data safe, and the consumer commits after work.',
    steps: [
      { label: 'Produce', lines: ['key = orderId', 'event OrderCreated'] },
      { label: 'Partition', lines: ['hash(key) % N', 'same key -> same', 'partition'] },
      { label: 'Broker', lines: ['leader appends', 'replicas copy'] },
      { label: 'Consumer', lines: ['group reads batch', 'process idempotently'] },
      { label: 'Commit', lines: ['commit offset', 'after success'] },
      { label: 'Replay', lines: ['on failure', 'read old offset'] },
    ],
    rule: ['Rule: key for order and locality, acks=all for safety.', 'Commit the offset only after the work succeeds.'],
  },
  {
    id: '06',
    title: 'Easy example: debug a slow API with metrics, logs, and traces',
    subtitle: 'Start from the alert. Narrow the scope with numbers, then find the exact slow step with a trace.',
    steps: [
      { label: 'Alert', lines: ['p95 latency > 2 s', 'page fires'] },
      { label: 'Metrics', lines: ['dashboard shows', 'which endpoint?'] },
      { label: 'Trace', lines: ['slow span:', 'DB query 1.8 s'] },
      { label: 'Logs', lines: ['filter by request id', 'find exact query'] },
      { label: 'Fix', lines: ['add index or cache', 'deploy'] },
      { label: 'Verify', lines: ['p95 back to 200 ms', 'alert clears'] },
    ],
    rule: ['Rule: metric says where, trace says which step, log says why.', 'Fix, then confirm with the same numbers.'],
  },
  {
    id: '07',
    title: 'Easy example: fetch three web pages in Python',
    subtitle: 'Do not wait in a line. Start all three network calls together, then collect the answers.',
    steps: [
      { label: 'Start', lines: ['3 URLs to fetch', 'call gather()'] },
      { label: 'Send all', lines: ['request 1 starts', 'request 2 starts', 'request 3 starts'] },
      { label: 'Wait together', lines: ['network waits', 'all at the same time', 'about 1 second'] },
      { label: 'Collect', lines: ['each reply arrives', 'results keep order', 'list of 3 pages'] },
      { label: 'Return', lines: ['total time ~1 s', 'not 3 x 1 s', 'print the statuses'] },
    ],
    rule: ['Rule: network waits overlap, so run I/O work together.', 'CPU-heavy work still needs processes.'],
  },
  {
    id: '08',
    title: 'Easy example: read a 2 GB file safely in Node.js',
    subtitle: 'Do not load the whole file into memory. Read it in small chunks and write each chunk out.',
    steps: [
      { label: 'Big file', lines: ['2 GB log file', 'do not readFile all', 'memory would blow up'] },
      { label: 'Open stream', lines: ['createReadStream', 'reads small chunks'] },
      { label: 'Chunk in', lines: ['64 KB at a time', 'process each chunk', 'memory stays low'] },
      { label: 'Write out', lines: ['pipeline to file', 'backpressure pauses', 'no data lost'] },
      { label: 'Done', lines: ['file copied safely', 'low memory used', 'handle errors'] },
    ],
    rule: ['Rule: use streams and pipeline for large data.', 'Backpressure pauses the reader when the writer is slow.'],
  },
  {
    id: '09',
    title: 'Easy example: a visitor opens a blog post in Django',
    subtitle: 'One request passes a few small layers. Each layer has one job.',
    steps: [
      { label: 'Browser', lines: ['GET /posts/1', 'asks for a page'] },
      { label: 'URLs', lines: ['match the path', 'pick the view'] },
      { label: 'View', lines: ['read post id', 'call the model'] },
      { label: 'ORM', lines: ['SELECT one post', 'database replies'] },
      { label: 'Template', lines: ['fill HTML', 'post title, body'] },
      { label: 'Response', lines: ['200 + HTML', 'browser renders it'] },
    ],
    rule: ['Rule: URL -> view -> model -> template -> response.', 'Keep the view thin; put rules in services.'],
  },
  {
    id: '10',
    title: 'Easy example: click the Like button in React',
    subtitle: 'A click changes state. React renders a new tree and updates only the changed text.',
    steps: [
      { label: 'Click', lines: ['user clicks Like', 'onClick runs'] },
      { label: 'State', lines: ['setLikes(likes + 1)', 'React schedules render'] },
      { label: 'Render', lines: ['build new tree', 'count is now 11'] },
      { label: 'Diff', lines: ['compare old and new', 'only one text differs'] },
      { label: 'Commit', lines: ['update one DOM node', 'screen shows 11'] },
    ],
    rule: ['Rule: state change -> render -> diff -> commit.', 'Never change state directly; call the setter.'],
  },
  {
    id: '11',
    title: 'Easy example: an API borrows a database connection',
    subtitle: 'A connection pool reuses a few open connections instead of opening a new one for every request.',
    steps: [
      { label: 'Request', lines: ['API needs the DB', 'ask the pool'] },
      { label: 'Pool', lines: ['borrow one idle', 'connection'] },
      { label: 'Query', lines: ['run SQL on it', 'get rows back'] },
      { label: 'Release', lines: ['return to pool', 'ready for reuse'] },
      { label: 'Wait', lines: ['if pool is empty', 'request queues up'] },
    ],
    rule: ['Rule: small pool, short queries, always release.', 'A leaked connection can stop the whole API.'],
  },
  {
    id: '12',
    title: 'Easy example: zero-downtime deploy with two servers',
    subtitle: 'Start the new version, check it, switch traffic, then stop the old one.',
    steps: [
      { label: 'Old v1', lines: ['serves all traffic', 'healthy'] },
      { label: 'Start v2', lines: ['new server starts', 'v1 still serves'] },
      { label: 'Health check', lines: ['v2 answers /health', 'status 200 OK'] },
      { label: 'Switch', lines: ['proxy sends to v2', 'v1 gets no new calls'] },
      { label: 'Stop v1', lines: ['finish in-flight work', 'then shut down'] },
    ],
    rule: ['Rule: start new -> health check -> switch -> drain old.', 'Never stop the old version first.'],
  },
  {
    id: '13',
    title: 'Easy example: cart total with filter, map, and reduce',
    subtitle: 'Each step takes an array and gives a smaller, cleaner array. The last step gives one number.',
    steps: [
      { label: 'Cart', lines: ['array of items', '{price, qty, stock}'] },
      { label: 'filter', lines: ['keep in-stock', 'drop the rest'] },
      { label: 'map', lines: ['price x qty', 'one number each'] },
      { label: 'reduce', lines: ['add all numbers', 'start from 0'] },
      { label: 'Result', lines: ['one total', '20 in the example'] },
    ],
    rule: ['Rule: map = change each item, filter = keep items, reduce = one value.', 'None of them change the original array.'],
  },
  {
    id: '14',
    title: 'Easy example: sign up and send a welcome email',
    subtitle: 'Validate the body, save the user, and return the response fast. The email runs after the response.',
    steps: [
      { label: 'POST /signup', lines: ['body: email', 'and password'] },
      { label: 'Pydantic', lines: ['validate fields', 'bad input -> 422'] },
      { label: 'Endpoint', lines: ['hash password', 'save user to DB'] },
      { label: 'Background', lines: ['queue send_email()', 'runs after reply'] },
      { label: 'Response', lines: ['201 + user data', 'user waits less'] },
    ],
    rule: ['Rule: do slow side work in a background task.', 'Validate input before your code runs.'],
  },
  {
    id: '15',
    title: 'Easy example: write a top-3 report in SQL',
    subtitle: 'Write the query in the order the database reads it. Each step filters or shapes the rows.',
    steps: [
      { label: 'FROM', lines: ['orders table', 'all rows'] },
      { label: 'WHERE', lines: ['paid orders only'] },
      { label: 'GROUP BY', lines: ['one group', 'per customer'] },
      { label: 'HAVING', lines: ['keep groups', 'with total > 100'] },
      { label: 'SELECT', lines: ['name, SUM(amount)'] },
      { label: 'ORDER + LIMIT', lines: ['sort by total desc', 'keep top 3'] },
    ],
    rule: ['Rule: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT.', 'Write SELECT first; read the logical order.'],
  },
  {
    id: '16',
    title: 'Easy example: open a short URL',
    subtitle: 'The hot path is short: cache first, database only on a miss, then redirect.',
    steps: [
      { label: 'Browser', lines: ['GET /abc123'] },
      { label: 'Edge', lines: ['CDN or load balancer', 'picks a healthy app'] },
      { label: 'App', lines: ['ask Redis for', 'short:abc123'] },
      { label: 'Hit', lines: ['URL found in 1 ms', 'no database call'] },
      { label: 'Miss', lines: ['read from DB', 'SET cache with TTL'] },
      { label: 'Redirect', lines: ['301 Location', 'long URL'] },
    ],
    rule: ['Rule: cache hot reads and keep the redirect path thin.', 'Cache hit = fast; cache miss = still works.'],
  },
  {
    id: '17',
    title: 'Easy example: create an account and log in',
    subtitle: 'Never store the password. Store a slow salted hash, then compare hashes on login.',
    steps: [
      { label: 'Signup', lines: ['email + password', 'check length'] },
      { label: 'Hash', lines: ['bcrypt or argon2', 'add a random salt'] },
      { label: 'Store', lines: ['email + hash only', 'plain password gone'] },
      { label: 'Login', lines: ['hash the input', 'compare hashes'] },
      { label: 'Session', lines: ['set HttpOnly cookie', 'user is logged in'] },
    ],
    rule: ['Rule: passwords are hashed, never stored or logged.', 'Use a slow salted hash, not MD5 or SHA-1.'],
  },
  {
    id: '18',
    title: 'Easy example: test an API endpoint with a real test DB',
    subtitle: 'Arrange the data, act with one request, assert the response, clean up.',
    steps: [
      { label: 'Setup', lines: ['open test DB', 'start transaction'] },
      { label: 'Arrange', lines: ['insert user + post'] },
      { label: 'Act', lines: ['client.get("/posts/1")'] },
      { label: 'Assert', lines: ['status is 200', 'JSON has the title'] },
      { label: 'Cleanup', lines: ['roll back', 'DB is clean again'] },
    ],
    rule: ['Rule: arrange -> act -> assert, then roll back.', 'Each test must pass alone and in any order.'],
  },
  {
    id: '19',
    title: 'Easy example: save and find a blog post in MongoDB',
    subtitle: 'Insert one document, index the field you search, then fetch it in one indexed lookup.',
    steps: [
      { label: 'Insert', lines: ['insertOne(post)', 'gets an _id'] },
      { label: 'Index', lines: ['createIndex', '{ slug: 1 }'] },
      { label: 'Query', lines: ['findOne', '{ slug: "hello" }'] },
      { label: 'Check', lines: ['explain() shows IXSCAN', 'not COLLSCAN'] },
      { label: 'Return', lines: ['one document', 'fast at any size'] },
    ],
    rule: ['Rule: model documents for your queries and index filter + sort fields.', 'Check new queries with explain().'],
  },
  {
    id: '20',
    title: 'Easy example: one GraphQL query gets a post and its author',
    subtitle: 'The schema is the contract. Resolvers fetch each field and DataLoader batches author lookups.',
    steps: [
      { label: 'Query', lines: ['post(id: 1)', 'title, author { name }'] },
      { label: 'Validate', lines: ['check the schema', 'unknown field -> error'] },
      { label: 'Post resolver', lines: ['load post by id'] },
      { label: 'Author resolver', lines: ['DataLoader batches', 'many ids, one query'] },
      { label: 'Response', lines: ['exact JSON shape', 'no extra fields'] },
    ],
    rule: ['Rule: resolvers fetch field by field; DataLoader stops N+1.', 'Ask only for the fields you need.'],
  },
  {
    id: '21',
    title: 'Easy example: a user opens your app on AWS',
    subtitle: 'Each box does one job: find the address, serve from the edge, route traffic, run the app, read data.',
    steps: [
      { label: 'DNS', lines: ['Route 53', 'domain -> IP alias'] },
      { label: 'CDN', lines: ['CloudFront edge', 'cached files fast'] },
      { label: 'Load balancer', lines: ['ALB picks', 'a healthy target'] },
      { label: 'Compute', lines: ['ECS task', 'or Lambda'] },
      { label: 'Database', lines: ['RDS read/write', 'private subnet'] },
      { label: 'Response', lines: ['goes back encrypted', 'user sees the page'] },
    ],
    rule: ['Rule: DNS -> CDN -> ALB -> app -> DB, each in a private layer where possible.', 'Health checks remove bad targets.'],
  },
  {
    id: '22',
    title: 'Easy example: place an order across services',
    subtitle: 'The order service saves the order and emits one event. Other services react to it.',
    steps: [
      { label: 'Gateway', lines: ['POST /orders', 'check token'] },
      { label: 'Order service', lines: ['validate items', 'save order'] },
      { label: 'Event', lines: ['OrderCreated', 'published to Kafka'] },
      { label: 'Payment', lines: ['consume event', 'charge card', 'emit PaymentFailed'] },
      { label: 'Inventory', lines: ['consume event', 'reserve stock', 'or compensate on failure'] },
    ],
    rule: ['Rule: one service owns its data; the rest use events.', 'Every step needs an idempotent consumer and a compensation.'],
  },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
  const cardH = 230;
  const titleChars = Math.max(14, Math.floor((w - 26) / 8.2));
  const detailChars = Math.max(16, Math.floor((w - 22) / 6.2));
  const dur = n * 2.2;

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
    const dLines = f.steps[i].lines.flatMap((ln) => wrap(ln, detailChars, 2)).slice(0, 4);

    cards += `<rect x="${x.toFixed(1)}" y="${cardY}" width="${w.toFixed(1)}" height="${cardH}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>\n`;
    cards += `  <circle cx="${cx.toFixed(1)}" cy="178" r="19" fill="${dark}"/>\n`;
    cards += `  <text x="${cx.toFixed(1)}" y="184" font-size="15" font-weight="700" fill="#ffffff" text-anchor="middle">${i + 1}</text>\n`;
    tLines.forEach((ln, j) => {
      cards += `  <text x="${cx.toFixed(1)}" y="${222 + j * 18}" font-size="13.5" font-weight="700" fill="${dark}" text-anchor="middle">${esc(ln)}</text>\n`;
    });
    const dStart = 222 + tLines.length * 18 + 12;
    dLines.forEach((ln, j) => {
      cards += `  <text x="${cx.toFixed(1)}" y="${dStart + j * 19}" font-size="11.5" fill="#334155" text-anchor="middle">${esc(ln)}</text>\n`;
    });
    highlights += `  <rect class="f${i}" x="${(x - 4).toFixed(1)}" y="${cardY - 4}" width="${(w + 8).toFixed(1)}" height="${cardH + 8}" rx="15" fill="none" stroke="#f59e0b" stroke-width="3.5"/>\n`;

    if (i < n - 1) {
      const ax1 = x + w + 1;
      const ax2 = x + w + gap - 1;
      arrows += `    <line x1="${ax1.toFixed(1)}" y1="${cardY + cardH / 2}" x2="${(ax2 - 6).toFixed(1)}" y2="${cardY + cardH / 2}"/><polygon points="${(ax2 - 8).toFixed(1)},${cardY + cardH / 2 - 5} ${ax2.toFixed(1)},${cardY + cardH / 2} ${(ax2 - 8).toFixed(1)},${cardY + cardH / 2 + 5}"/>\n`;
    }
  }

  const trackY = 398;
  const cx0 = left + w / 2;
  const cxN = left + (n - 1) * (w + gap) + w / 2;
  const subLines = wrap(f.subtitle, 118, 2);
  const subSvg = subLines
    .map((ln, j) => `<text x="40" y="${74 + j * 20}" font-size="14.5" fill="#475569">${esc(ln)}</text>`)
    .join('\n  ');
  const ruleY = 436;
  const ruleLines = f.rule.flatMap((r) => wrap(r, 112, 2)).slice(0, 3);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="580" viewBox="0 0 1200 580" font-family="Arial, Helvetica, sans-serif">
  <style>
    ${css.trim()}
  </style>
  <rect width="1200" height="580" fill="#ffffff"/>
  <text x="40" y="42" font-size="25" font-weight="700" fill="#0f172a">${esc(f.title)}</text>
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

  <rect x="40" y="${ruleY}" width="1120" height="112" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
${ruleLines
  .map((ln, j) => `  <text x="62" y="${ruleY + 30 + j * 24}" font-size="13.5" fill="#334155">${esc(ln)}</text>`)
  .join('\n')}
  <text x="40" y="566" font-size="11.5" fill="#64748b">Loops by itself. Follow the blue dot from step 1 to the last step. Read the full easy example in the chapter.</text>
</svg>
`;
}

let made = 0;
for (const f of FLOWS) {
  fs.writeFileSync(`images/anim-easy-${f.id}.svg`, makeSvg(f));
  made++;
}
console.log(`Generated ${made} easy example flow SVGs.`);
