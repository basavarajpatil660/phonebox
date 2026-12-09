import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const legacyDir = path.join(root, 'www-legacy');
const templatesPath = path.join(root, 'agent', 'PhoneBox.Agent', 'templates.json');
const outDir = path.join(__dirname, 'ff68-screenshots');

fs.mkdirSync(outDir, { recursive: true });

const templates = JSON.parse(fs.readFileSync(templatesPath, 'utf8'));
const byId = Object.fromEntries(templates.map((t) => [t.id, t]));

const SHORTCUTS = [
  ['terminal', 'Terminal', '⌨️', '#4b5563'],
  ['code', 'VS Code', '📝', '#2f80ed'],
  ['browser', 'Browser', '🌐', '#0ea5e9'],
  ['files', 'Files', '📁', '#e5b84b'],
  ['music', 'Spotify', '🎧', '#1db954'],
  ['chat', 'Discord', '💬', '#6366f1'],
  ['snip', 'Snip', '✂️', '#14b8a6'],
  ['taskmgr', 'Task Manager', '📊', '#22c55e'],
  ['mute', 'Mute', '🔇', '#f59e0b'],
  ['screenoff', 'Screen Off', '🌙', '#8b5cf6'],
  ['lock', 'Lock', '🔒', '#ef4444'],
  ['settings', 'Settings', '⚙️', '#94a3b8'],
].map(([id, label, icon, color]) => ({
  id,
  label,
  icon,
  color,
  cmd: id === 'mute' ? 'builtin:mute' : 'demo',
  args: null,
  toggle: false,
}));

const PAGE_IDS = ['home', 'deck', 'music', 'ai', 'work', 'system', 'procs'];
const pages = PAGE_IDS.filter((id) => byId[id]).map((id) => {
  const t = byId[id];
  const seen = {};
  return {
    id,
    title: t.title,
    icon: t.icon,
    enabled: true,
    widgets: t.widgets.map((w) => {
      const n = (seen[w.type] = (seen[w.type] || 0) + 1);
      return { ...w, id: n === 1 ? w.type : `${w.type}-${n}` };
    }),
  };
});

pages.push({
  id: 'gaming',
  title: 'Gaming',
  icon: '🎮',
  enabled: true,
  widgets: [
    { id: 'steam-1', type: 'steam', x: 0, y: 0, w: 5, h: 6 },
    { id: 'steam-lib-1', type: 'steam-library', x: 5, y: 0, w: 7, h: 6 },
  ],
});

const mockConfig = {
  version: 1,
  config: {
    codexBar: { providers: ['claude', 'codex', 'antigravity', 'grok'], rotate: false, pageSize: 4, rotateInterval: 8 },
    weather: { city: 'Tallinn', lat: 59.437, lon: 24.745, unit: 'celsius' },
    night: { enabled: false, start: '00:30', end: '07:30', brightness: 0.02 },
    display: {
      showSeconds: true,
      hour12: false,
      idleReturnSec: 0,
      vibrate: false,
      volumeKeys: false,
      orientation: 'landscape',
      theme: 'default',
      accent: '#2dd4bf',
      artTint: true,
    },
    shortcuts: SHORTCUTS,
    pages,
  },
};

const now = () => Date.now();
const n = now();

const mockState = {
  ts: n,
  host: 'DESK-PC',
  os: 'windows',
  cfgVersion: 1,
  evSeq: 1,
  events: [],
  pc: {
    cpu: 34,
    cpuName: 'AMD Ryzen 9 7950X 16-Core Processor',
    cpuTemp: 58,
    cpuPower: 68,
    ramUsedGb: 22.4,
    ramTotalGb: 64,
    swapUsedGb: 1.6,
    swapTotalGb: 8,
    netDownBps: 4.8e6,
    netUpBps: 420e3,
    uptimeSec: 3 * 86400 + 5 * 3600 + 1200,
    seq: Math.floor(n / 1000),
    disks: [
      { name: 'C:', usedGb: 612, totalGb: 1000 },
      { name: 'D:', usedGb: 1450, totalGb: 2000 },
      { name: 'E:', usedGb: 310, totalGb: 4000 },
    ],
    gpu: {
      name: 'NVIDIA GeForce RTX 4080',
      util: 42,
      temp: 56,
      power: 112,
      powerLimit: 320,
      clock: 2520,
      fan: 34,
      vramUsed: 5.8,
      vramTotal: 16,
      vendor: 'nvidia',
      source: 'nvidia-smi+windows',
      integrated: false,
    },
    gpus: [
      {
        name: 'NVIDIA GeForce RTX 4080',
        util: 42,
        temp: 56,
        power: 112,
        powerLimit: 320,
        clock: 2520,
        fan: 34,
        vramUsed: 5.8,
        vramTotal: 16,
        vendor: 'nvidia',
        integrated: false,
      },
    ],
  },
  media: {
    app: 'Spotify',
    title: 'Midnight City (Instrumental Edit)',
    artist: 'M83 — Hurry Up, We’re Dreaming',
    album: 'Hurry Up, We’re Dreaming',
    durMs: 244000,
    posMs: 112000,
    playing: true,
    canSeek: true,
    artId: 1,
  },
  audio: { volume: 64, muted: false },
  ping: { host: '1.1.1.1', ms: 12, avgMs: 12, lossPct: 0 },
  privacy: { mic: false, camera: false, micApps: [], cameraApps: [] },
  obs: { streaming: false, recording: false, recordPaused: false },
  toggles: {},
  cycles: {},
};

const mockWork = {
  sessions: [
    { id: 'claude:1', tool: 'claude', name: 'api-gateway', project: 'api-gateway', status: 'busy', waitingFor: null, since: n - 4 * 60e3, startedAt: n - 3 * 3600e3, pid: 4211 },
    { id: 'claude:2', tool: 'claude', name: 'docs-site', project: 'docs-site', status: 'waiting', waitingFor: 'approve a file edit', since: n - 2 * 60e3, startedAt: n - 2 * 3600e3, pid: 4422 },
    { id: 'codex:3', tool: 'codex', name: 'mobile-app', project: 'mobile-app', status: 'busy', waitingFor: null, since: n - 11 * 60e3, startedAt: n - 3 * 3600e3, pid: 4633, model: 'gpt-5-codex', totalTokens: 187000 },
    { id: 'claude:4', tool: 'claude', name: 'infra', project: 'infra', status: 'shell', waitingFor: null, since: n - 60e3, startedAt: n - 3600e3, pid: 4844 },
    { id: 'cursor:5', tool: 'cursor', name: 'phonebox', project: 'phonebox', status: 'busy', waitingFor: null, since: n - 3 * 60e3, startedAt: n - 3600e3, pid: 5055 },
    { id: 'antigravity:6', tool: 'antigravity', name: 'legacy-kiosk', project: 'legacy-kiosk', status: 'busy', waitingFor: null, since: n - 2 * 60e3, startedAt: n - 3600e3, pid: 5266 },
    { id: 'claude:7', tool: 'claude', name: 'design-system', project: 'design-system', status: 'idle', waitingFor: null, since: n - 125 * 60e3, startedAt: n - 5 * 3600e3, pid: 5477 },
  ],
  github: {
    user: 'octocat',
    notifications: 4,
    error: null,
    updatedAt: n - 90e3,
    reviewRequests: [
      { repo: 'acme/api', number: 412, title: 'Rate limiter for public endpoints', author: 'hubot', updated: n - 3600e3 },
      { repo: 'acme/web', number: 1288, title: 'Dark mode for the dashboard', author: 'monalisa', updated: n - 7200e3 },
    ],
    myPrs: [
      { repo: 'acme/api', number: 409, title: 'Cache user sessions in Redis', ci: 'SUCCESS', review: 'APPROVED', updated: n - 1800e3 },
      { repo: 'acme/web', number: 1281, title: 'Faster image uploads', ci: 'PENDING', updated: n - 5400e3 },
      { repo: 'acme/cli', number: 53, title: 'New "deploy" command', ci: 'FAILURE', review: 'CHANGES_REQUESTED', updated: n - 9000e3 },
    ],
    notificationItems: [],
  },
};

const mockQuotas = {
  providers: [
    {
      id: 'claude',
      name: 'Claude',
      plan: 'Max 5x',
      updatedAt: n - 120e3,
      extra: '',
      error: null,
      codex: null,
      source: 'local',
      limits: [
        { label: '5-hour session', percent: 34, resetsAt: n + 2.6 * 3600e3, windowSec: 18000 },
        { label: 'Weekly', percent: 52, resetsAt: n + 3.2 * 86400e3, windowSec: 604800 },
      ],
    },
    {
      id: 'codex',
      name: 'Codex',
      plan: 'Pro',
      updatedAt: n - 300e3,
      extra: 'Credits: 1,250',
      error: null,
      source: 'local',
      codex: { model: 'gpt-5-codex', effort: 'high', totalTokens: 187000, lastInput: 42000, contextWindow: 256000 },
      limits: [
        { label: '5-hour session', percent: 12, resetsAt: n + 4.1 * 3600e3, windowSec: 18000 },
        { label: 'Weekly', percent: 27, resetsAt: n + 5.5 * 86400e3, windowSec: 604800 },
      ],
    },
    {
      id: 'antigravity',
      name: 'Antigravity',
      plan: 'Ultra',
      updatedAt: n - 60e3,
      extra: '',
      error: null,
      source: 'local',
      limits: [
        { label: 'Session', percent: 45, resetsAt: n + 1.5 * 3600e3, windowSec: 18000 },
        { label: 'Weekly', percent: 61, resetsAt: n + 4 * 86400e3, windowSec: 604800 },
      ],
    },
    {
      id: 'grok',
      name: 'Grok',
      plan: 'SuperGrok',
      updatedAt: n - 90e3,
      extra: 'Grok Build 28%',
      error: null,
      source: 'local',
      limits: [{ label: 'Weekly', percent: 41, resetsAt: n + 4.2 * 86400e3, windowSec: 604800 }],
    },
  ],
};

const mockProcs = {
  total: 312,
  groupCount: 141,
  groups: [
    ['code', 'Visual Studio Code', 9, 6.2, 2100],
    ['chrome', 'Google Chrome', 14, 4.8, 3400],
    ['node', 'Node.js', 6, 3.9, 1200],
    ['claude', 'Claude', 7, 2.7, 1800],
    ['docker', 'Docker Desktop', 4, 2.1, 2600],
    ['spotify', 'Spotify', 5, 1.4, 420],
    ['discord', 'Discord', 6, 1.1, 610],
    ['explorer', 'Windows Explorer', 3, 0.9, 380],
    ['obs64', 'OBS Studio', 1, 0.8, 520],
    ['slack', 'Slack', 5, 0.6, 700],
    ['steam', 'Steam', 3, 0.4, 340],
  ].map(([name, title, count, cpu, memMb]) => ({ name, title, count, cpu, memMb, locked: name === 'explorer', hasIcon: false })),
};

const mockSteam = {
  enabled: true,
  snapshot: {
    connected: true,
    error: null,
    totalFriends: 4,
    onlineCount: 2,
    updated: n,
    friends: [
      { id: '76561198000000001', name: 'Ada', state: 1, game: 'Hades II', hasAvatar: false, lastLogoff: null },
      { id: '76561198000000002', name: 'Linus', state: 1, game: 'Factorio', hasAvatar: false, lastLogoff: null },
      { id: '76561198000000003', name: 'Grace', state: 0, game: null, hasAvatar: false, lastLogoff: Math.floor(n / 1000) - 7200 },
    ],
    activity: [
      { id: '76561198000000001', name: 'Ada', hasAvatar: false, kind: 'playing', game: 'Hades II', at: n - 180000 },
      { id: '76561198000000002', name: 'Linus', hasAvatar: false, kind: 'playing', game: 'Factorio', at: n - 600000 },
    ],
  },
};

const mockSteamLibrary = {
  enabled: true,
  found: true,
  error: null,
  running: '900010',
  games: [
    ['900010', 'Harbor Lights', 0, 'ready', null],
    ['900020', 'Starfall Tactics', 26, 'ready', null],
    ['900030', 'Moss Garden', 74, 'updating', 0.42],
    ['900040', 'Deep Circuit', 300, 'ready', null],
    ['900050', 'Paper Comet', 900, 'update', null],
    ['900060', 'Lantern Keep', 1200, 'ready', null],
  ].map(([id, name, hoursAgo, state, progress]) => ({
    id,
    name,
    lastPlayed: Math.floor(n / 1000) - hoursAgo * 3600,
    sizeGb: 12.5,
    state,
    progress,
    cover: false,
  })),
  others: [
    { id: 'x:0a1b2c3d4e5f6071', name: 'Ember Road', source: 'epic', cover: false, shortcuts: [] },
  ],
};

function stripUnsupportedForFF68(css) {
  function removeAtBlock(input, regex) {
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(input))) {
      const brace = input.indexOf('{', m.index);
      if (brace < 0) break;
      let depth = 0;
      let end = -1;
      for (let i = brace; i < input.length; i++) {
        if (input[i] === '{') depth++;
        else if (input[i] === '}') {
          depth--;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
      if (end < 0) break;
      out += input.slice(last, m.index);
      last = end;
      regex.lastIndex = end;
    }
    return out + input.slice(last);
  }

  function unwrapAtBlock(input, regex) {
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(input))) {
      const brace = input.indexOf('{', m.index);
      if (brace < 0) break;
      let depth = 0;
      let end = -1;
      for (let i = brace; i < input.length; i++) {
        if (input[i] === '{') depth++;
        else if (input[i] === '}') {
          depth--;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
      if (end < 0) break;
      out += input.slice(last, m.index);
      out += input.slice(brace + 1, end - 1);
      last = end;
      regex.lastIndex = end;
    }
    return out + input.slice(last);
  }

  let res = css;
  res = removeAtBlock(res, /@container\b[^{]*\{/gi);
  res = unwrapAtBlock(res, /@supports\s+not\s*\(\s*width\s*:\s*min\(1px\s*,\s*2px\)\s*\)\s*\{/gi);
  res = unwrapAtBlock(res, /@supports\s+not\s*\(\s*color\s*:\s*color-mix\([^)]*\)\s*\)\s*\{/gi);
  res = res.replace(/([;{])\s*(?:aspect-ratio\s*:[^;{}]*|[a-z-]+\s*:[^;{}]*(?:clamp\(|(?<![a-z-])min\(|(?<![a-z-])max\(|cq(?:w|h|min|max)\b|color-mix\()[^;{}]*)/gi, '$1');
  return res;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const ART_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs>' +
  '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5f6d"/><stop offset=".55" stop-color="#7b2ff7"/><stop offset="1" stop-color="#12c2e9"/></linearGradient>' +
  '</defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="130" r="64" fill="#ffd86f"/></svg>';

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/agent/api/config') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockConfig));
    return;
  }
  if (urlPath === '/agent/api/state') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockState));
    return;
  }
  if (urlPath === '/agent/api/work') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockWork));
    return;
  }
  if (urlPath === '/agent/api/quotas') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockQuotas));
    return;
  }
  if (urlPath === '/agent/api/procs') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockProcs));
    return;
  }
  if (urlPath === '/agent/api/steam') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockSteam));
    return;
  }
  if (urlPath === '/agent/api/steam/library') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(mockSteamLibrary));
    return;
  }
  if (urlPath === '/agent/api/art') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    res.end(ART_SVG);
    return;
  }
  if (urlPath === '/agent/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`event: state\ndata: ${JSON.stringify(mockState)}\n\n`);
    res.write(`event: work\ndata: ${JSON.stringify(mockWork)}\n\n`);
    return;
  }

  let rel = urlPath.startsWith('/kiosk/') ? urlPath.slice('/kiosk/'.length) : urlPath.replace(/^\/+/, '');
  if (!rel || rel === 'kiosk') rel = 'index.html';
  const filePath = path.join(legacyDir, rel);
  if (!filePath.startsWith(legacyDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  if (rel === 'kiosk.css') {
    res.end(stripUnsupportedForFF68(fs.readFileSync(filePath, 'utf8')));
  } else {
    fs.createReadStream(filePath).pipe(res);
  }
});

function findBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('No Chrome/Edge binary found');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'Eval error');
    return r.result?.value;
  }
  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  await new Promise((resolve) => server.listen(8789, '127.0.0.1', resolve));
  const browserBin = findBrowser();
  const userDataDir = path.join(__dirname, '.ff68-profile');
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}

  const proc = spawn(
    browserBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=9229',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let cdp;
  try {
    let targets = null;
    for (let i = 0; i < 40; i++) {
      try {
        const resp = await fetch('http://127.0.0.1:9229/json/list');
        const list = await resp.json();
        targets = list.find((t) => t.type === 'page');
        if (targets) break;
      } catch {}
      await sleep(150);
    }
    if (!targets) throw new Error('Browser CDP did not start');

    cdp = new CDP(targets.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1024,
      height: 471,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        (function() {
          var orig = window.CSS && window.CSS.supports ? window.CSS.supports.bind(window.CSS) : function() { return false; };
          if (window.CSS) {
            window.CSS.supports = function(prop, val) {
              var s = val !== undefined ? (prop + ':' + val) : String(prop);
              if (/cq[wh]|cqmin|cqmax|min\\(|max\\(|clamp\\(|aspect-ratio|color-mix\\(/i.test(s)) return false;
              return orig(prop, val);
            };
          }
        })();
      `,
    });

    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8789/kiosk/' });
    await sleep(2000);

    // Dismiss charge banner if present so it doesn't obscure top cards during layout inspection
    await cdp.eval(`(() => { const b = document.getElementById('pbChargeBanner'); if (b) b.click(); })()`);

    const pagerMetrics = await cdp.eval(`(() => {
      const p = document.getElementById('pager');
      const cs = p ? getComputedStyle(p) : null;
      return p ? {
        clientWidth: p.clientWidth,
        scrollWidth: p.scrollWidth,
        overflowX: cs.overflowX,
        overflowY: cs.overflowY,
        pageCount: p.querySelectorAll('.page').length
      } : null;
    })()`);
    console.log('Pager metrics:', JSON.stringify(pagerMetrics));

    const pageCount = pagerMetrics ? pagerMetrics.pageCount : 0;
    for (let i = 0; i < pageCount; i++) {
      const info = await cdp.eval(`(() => {
        const p = document.getElementById('pager');
        const pagesEls = p ? Array.from(p.querySelectorAll('.page')) : [];
        const target = pagesEls[${i}];
        const dots = document.querySelectorAll('#dots .dot');
        if (${i} === 0 && dots.length > 1) { dots[1].click(); dots[0].click(); }
        else if (dots[${i}]) dots[${i}].click();
        else if (p && target) p.scrollLeft = ${i} * (p.clientWidth || 1024);
        const title = (dots[${i}] && dots[${i}].textContent && dots[${i}].textContent.trim()) || (target && target.dataset.page) || 'page-${i}';
        return { idx: ${i}, id: (target && target.dataset && target.dataset.page) || 'p${i}', title, scrollLeft: p ? p.scrollLeft : -1 };
      })()`);
      await sleep(400);
      const safeName = `${String(i + 1).padStart(2, '0')}-${info.id.replace(/[^a-z0-9_-]/gi, '_')}.png`;
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(outDir, safeName), Buffer.from(shot.data, 'base64'));
      console.log('Saved', safeName, JSON.stringify(info));
    }

    // Open All Pages grid
    await cdp.eval(`(() => { const b = document.querySelector('.page-all'); if (b) b.click(); })()`);
    await sleep(400);
    const ovShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, '99-overview.png'), Buffer.from(ovShot.data, 'base64'));
    console.log('Saved 99-overview.png');
  } finally {
    if (cdp) cdp.close();
    proc.kill();
    server.close();
    await sleep(400);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
