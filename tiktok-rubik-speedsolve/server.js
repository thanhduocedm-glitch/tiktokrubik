'use strict';

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { WebSocketServer } = require('ws');

const Cut = require('./public/engine/cuts.js');
const Themes = require('./public/engine/themes.js');

let TikTokLiveLib = null;
try {
  TikTokLiveLib = require('tiktok-live-connector');
} catch (err) {
  console.warn('[TikTok] tiktok-live-connector chưa được cài:', err.message);
}

const PORT = Number(process.env.PORT) || 3895;
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');
const ICONS_DIR = path.join(__dirname, 'public', 'icons');

let GIFT_CATALOG = [];
try {
  GIFT_CATALOG = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'gifts.json'), 'utf8'));
} catch {
  GIFT_CATALOG = [];
}
const GIFT_BY_ID = new Map(GIFT_CATALOG.map(g => [String(g.id), g]));

const DEFAULT_TIERS = [
  {
    id: '5655',
    giftId: '5655',
    mode: 'id',
    name: 'Rose',
    viName: 'Hoa hồng',
    cubeSize: 3,
    minCoins: 1,
    effect: 'classic',
    visible: true,
    on: true,
    keywords: ['rose', 'hoa hồng', 'hoa hong', 'tiktok', 'gg', 'ice cream', 'heart me', 'thích']
  },
  {
    id: '5487',
    giftId: '5487',
    mode: 'id',
    name: 'Finger Heart',
    viName: 'Bắn tim',
    cubeSize: 4,
    minCoins: 5,
    effect: 'love',
    visible: true,
    on: true,
    keywords: ['finger heart', 'bắn tim', 'ban tim', 'confetti', 'perfume']
  },
  {
    id: '9947',
    giftId: '9947',
    mode: 'id',
    name: 'Friendship Necklace',
    viName: 'Vòng cổ tình bạn',
    cubeSize: 5,
    minCoins: 10,
    effect: 'rainbow',
    visible: true,
    on: true,
    keywords: ['friendship', 'vòng cổ', 'vong co', 'rosa', 'rainbow']
  },
  {
    id: '5879',
    giftId: '5879',
    mode: 'id',
    name: 'Doughnut',
    viName: 'Bánh vòng',
    cubeSize: 6,
    minCoins: 30,
    effect: 'diamond',
    visible: true,
    on: true,
    keywords: ['doughnut', 'donut', 'bánh vòng', 'banh vong', 'bánh rán', 'banh ran', 'cap', 'hat', 'crown']
  },
  {
    id: '5660',
    giftId: '5660',
    mode: 'id',
    name: 'Hand Hearts',
    viName: 'Thả tim',
    cubeSize: 7,
    minCoins: 100,
    effect: 'fire',
    visible: true,
    on: true,
    keywords: ['hand heart', 'hand hearts', 'thả tim', 'tha tim', 'mishka', 'butterfly', 'love bang']
  },
  {
    id: '6267',
    giftId: '6267',
    mode: 'id',
    name: 'Corgi',
    viName: 'Chó Corgi',
    cubeSize: 8,
    minCoins: 299,
    effect: 'tech',
    visible: true,
    on: true,
    keywords: ['corgi', 'chó corgi', 'shiba', 'dog', 'boxing', 'găng tay']
  },
  {
    id: '7168',
    giftId: '7168',
    mode: 'id',
    name: 'Money Gun',
    viName: 'Súng bắn tiền',
    cubeSize: 9,
    minCoins: 500,
    effect: 'galaxy',
    visible: true,
    on: true,
    keywords: ['money gun', 'súng bắn tiền', 'sung ban tien', 'galaxy', 'ngân hà', 'ngan ha', 'rocket']
  },
  {
    id: 'hole_1000',
    giftId: '',
    mode: 'price',
    name: 'Black Hole 1000+',
    viName: 'Hắc động 1000+ xu',
    cubeSize: 10,
    minCoins: 1000,
    effect: 'hole',
    visible: false,
    on: true,
    keywords: ['whale', 'cá voi', 'black hole', 'hắc động', 'castle']
  },
  {
    id: 'myth_5000',
    giftId: '',
    mode: 'price',
    name: 'Mythic 5000+',
    viName: 'Thần thoại 5000+ xu',
    cubeSize: 12,
    minCoins: 5000,
    effect: 'myth',
    visible: false,
    on: true,
    keywords: ['lion', 'sư tử', 'universe', 'vũ trụ', 'falcon', 'myth']
  }
];

const DEFAULT_PROFILE = {
  lang: 'vi',
  layout: 'room',
  arena: true,
  roomId: 15,           // 15 = Sàn thi đấu (@anhguotzan dark neon studio), 16..27 = 12 Không gian thi đấu, 0..14 = Tông sáng khác
  frame: -1,            // -1 = Theo phòng, 0..4 = 5 Bố cục LIVE
  coat: 'anhguotzan',   // 20 3D hand styles (anhguotzan, photo1, hand_watch, ..., pro_gloves) | natural | auto
  fingerSize: 100,      // 60..140 (%) — điều chỉnh độ nhỏ / to của ngón tay 3D
  inset: 0,             // 0 | 6 | 10 | 12
  guides: false,        // Khung xanh an toàn (chỉ hiện khi xem trước ở Cockpit)
  standPlan: -1,        // -1 = Theo phòng, 0..5 = Hai tầng / Cánh cung / Ngang hàng / Bậc trái / Bậc phải / So le
  roomAuto: false,
  roomMinutes: 5,
  roomAudio: true,
  giftWorld: true,
  hostCard: true,
  board: true,
  shelf: true,
  confetti: true,
  activity: true,
  clock: false,
  banner: '',
  brand: 'RUBIK SPEEDSOLVE',
  hostPhotoUrl: '',
  hostName: 'RUBIK LIVE',
  speed: 1.0,
  volume: 72,
  powerVolume: 68,
  music: 0,
  voice: 0,
  autoDemo: true,
  commentEnabled: true,
  commentFilterMode: 'all', // 'all' | 'keywords'
  commentKeywords: 'me, tôi, toi, tui, rubik, cube, xoay',
  followEnabled: true,
  followPriorityFront: true,
  likePointsMultiplier: 15,
  maxComboPerGift: 15
};

const DEMO_PLAYERS = [
  { nick: 'Bảo Nam', art: 0, n: 3 },
  { nick: 'Minh Anh', art: 1, n: 3 },
  { nick: 'Hải Đăng', art: 2, n: 4 },
  { nick: 'Thảo Vy', art: 3, n: 3 },
  { nick: 'Tuấn Kiệt', art: 0, n: 3 },
  { nick: 'Linh Nhi', art: 1, n: 3 },
  { nick: 'Gia Huy', art: 2, n: 3 },
  { nick: 'Khánh Vy', art: 3, n: 4 }
];

function buildRulesFromTiers(profile, tiers) {
  const rules = [];
  for (const t of tiers) {
    if (t.mode === 'id' && t.giftId) {
      rules.push({
        kind: 'gift',
        mode: 'id',
        id: String(t.giftId),
        known: true,
        n: clampGrid(t.cubeSize),
        effect: Themes.valid(t.effect) ? t.effect : 'classic',
        on: t.on !== false,
        visible: t.visible !== false
      });
    } else {
      rules.push({
        kind: 'gift',
        mode: 'price',
        min: Math.max(1, Number(t.minCoins) || 1),
        max: 999999,
        n: clampGrid(t.cubeSize),
        effect: Themes.valid(t.effect) ? t.effect : 'classic',
        on: t.on !== false,
        visible: false
      });
    }
  }
  if (profile.followEnabled) {
    rules.push({ kind: 'follow', n: 3, effect: 'gold', on: true, visible: false });
  }
  if (profile.commentEnabled) {
    const firstWord = profile.commentFilterMode === 'keywords'
      ? String(profile.commentKeywords || '').split(',')[0]?.trim() || ''
      : '';
    rules.push({ kind: 'chat', word: firstWord, n: 3, effect: 'classic', on: true, visible: false });
  }
  return rules;
}

function clampGrid(n) {
  const v = Math.round(Number(n) || 3);
  return Math.max(Cut.minGrid, Math.min(Cut.maxGrid, v));
}

function localIconPath(giftId) {
  const id = String(giftId || '').trim();
  if (!id) return '';
  const fp = path.join(ICONS_DIR, `${id}.webp`);
  if (fs.existsSync(fp)) return `icons/${id}.webp`;
  return '';
}

function loadPersisted() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const profile = { ...DEFAULT_PROFILE, ...(raw.profile || {}) };
      // Normalize numeric bounds
      profile.roomId = Math.max(0, Math.min(27, Number.isFinite(Number(profile.roomId)) ? Number(profile.roomId) : 16));
      profile.frame = Number.isFinite(Number(profile.frame)) ? Number(profile.frame) : -1;
      profile.standPlan = Number.isFinite(Number(profile.standPlan)) ? Number(profile.standPlan) : -1;
      profile.inset = [0, 6, 10, 12].includes(Number(profile.inset)) ? Number(profile.inset) : 0;
      profile.fingerSize = Math.max(60, Math.min(140, Math.round(Number(profile.fingerSize ?? 100))));
      profile.speed = Math.max(0.4, Math.min(2.5, Number(profile.speed) || 1.0));
      profile.volume = Math.max(0, Math.min(100, Number(profile.volume ?? 72)));
      profile.powerVolume = Math.max(0, Math.min(100, Number(profile.powerVolume ?? 68)));
      profile.roomMinutes = Math.max(1, Math.min(1440, Number(profile.roomMinutes) || 5));

      let tiers = DEFAULT_TIERS.map(t => ({ ...t }));
      if (Array.isArray(raw.tiers) && raw.tiers.length === DEFAULT_TIERS.length && raw.tiers[0].giftId === '5655') {
        tiers = raw.tiers.map((t, i) => ({
          ...DEFAULT_TIERS[i],
          ...t,
          cubeSize: clampGrid(t.cubeSize ?? DEFAULT_TIERS[i].cubeSize),
          minCoins: Math.max(1, Number(t.minCoins ?? DEFAULT_TIERS[i].minCoins) || 1),
          effect: Themes.valid(t.effect) ? t.effect : DEFAULT_TIERS[i].effect
        }));
      }

      const stats = {
        totalSolves: 0,
        totalGifts: 0,
        totalCoins: 0,
        totalComments: 0,
        totalFollows: 0,
        totalLikes: 0,
        ...(raw.stats || {})
      };
      const record = raw.record && Number(raw.record.seconds) > 0
        ? { seconds: Number(raw.record.seconds), nick: String(raw.record.nick || 'RubikPro') }
        : null;
      const shelf = Array.isArray(raw.shelf) ? raw.shelf.slice(0, 16) : [];
      const total = Number.isFinite(Number(raw.total)) ? Number(raw.total) : shelf.length;

      return { profile, tiers, stats, record, shelf, total };
    }
  } catch (err) {
    console.error('[State] Lỗi đọc state.json:', err.message);
  }
  return {
    profile: { ...DEFAULT_PROFILE },
    tiers: DEFAULT_TIERS.map(t => ({ ...t })),
    stats: {
      totalSolves: 0,
      totalGifts: 0,
      totalCoins: 0,
      totalComments: 0,
      totalFollows: 0,
      totalLikes: 0
    },
    record: null,
    shelf: [],
    total: 0
  };
}

let saveTimer = null;
function savePersisted(immediate = false) {
  const payload = {
    profile: store.profile,
    tiers: store.tiers,
    stats: store.stats,
    record: store.record,
    shelf: store.shelf.slice(0, 16),
    total: store.total
  };
  const writeNow = () => {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STATE_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.error('[State] Lỗi lưu state.json:', err.message);
    }
  };
  if (immediate) {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    writeNow();
    return;
  }
  if (!saveTimer) {
    saveTimer = setTimeout(() => {
      saveTimer = null;
      writeNow();
    }, 800);
  }
}

const store = loadPersisted();

// Runtime engine state (authoritative timeline shared by Cockpit & TikTok LIVE Studio Stage)
let seqCounter = Math.max(100, ...store.shelf.map(j => Number(j.seq) || 0));
let demoIdx = 0;
let roomSerial = 1;
let lastRoomRotateAt = Date.now();
let lastTickMs = Date.now();
let stageClock = 0;

const runtime = {
  active: null,
  age: 0,
  paused: false,
  giftQueue: [],
  freeQueue: [],
  activity: [],
  space: {
    id: store.profile.roomId,
    serial: roomSerial,
    phase: 1,
    instant: true
  },
  channel: {
    live: false,
    waiting: false,
    handle: '',
    nick: store.profile.hostName || 'RUBIK LIVE',
    pic: store.profile.hostPhotoUrl || '',
    art: 0
  }
};

// Seed 2 showcase cubes onto pedestals if shelf is completely empty on first launch
if (store.shelf.length === 0) {
  const seedJobs = [
    {
      seq: ++seqCounter,
      nick: 'Minh Anh',
      who: 'seed:1',
      art: 1,
      pic: '',
      id: '5487',
      giftPic: localIconPath('5487'),
      giftName: 'Bắn tim',
      count: 1,
      repeat: 1,
      n: 4,
      kind: 'gift',
      effect: 'love',
      pace: 1,
      seed: seqCounter,
      ordinal: 1,
      series: 1,
      slip: false
    },
    {
      seq: ++seqCounter,
      nick: 'Bảo Nam',
      who: 'seed:2',
      art: 0,
      pic: '',
      id: '5879',
      giftPic: localIconPath('5879'),
      giftName: 'Bánh vòng',
      count: 1,
      repeat: 1,
      n: 6,
      kind: 'gift',
      effect: 'diamond',
      pace: 1,
      seed: seqCounter,
      ordinal: 1,
      series: 1,
      slip: false
    }
  ];
  store.shelf = seedJobs;
  store.total = seedJobs.length;
  store.record = { seconds: 2.38, nick: 'Bảo Nam' };
}

function makeProfilePayload() {
  return {
    ...store.profile,
    layout: 'room',
    arena: true,
    rules: buildRulesFromTiers(store.profile, store.tiers)
  };
}

function summarizeLane(queue) {
  const seen = new Set();
  const preview = [];
  for (const item of queue) {
    seen.add(item.who || item.nick);
    if (preview.length < 4) {
      preview.push({
        seq: item.seq,
        nick: item.nick,
        who: item.who,
        art: item.art,
        pic: item.pic,
        n: item.n,
        kind: item.kind,
        effect: item.effect,
        repeat: item.repeat || 1,
        id: item.id || '',
        giftName: item.giftName || ''
      });
    }
  }
  return {
    total: queue.length,
    people: seen.size,
    preview
  };
}

function makeStatePayload() {
  const next = [...runtime.giftQueue, ...runtime.freeQueue].slice(0, 6);
  return {
    active: runtime.active,
    age: runtime.age,
    time: stageClock,
    paused: runtime.paused,
    manualOnly: false,
    demo: runtime.active?.kind === 'warm',
    total: store.total,
    len: runtime.giftQueue.length + runtime.freeQueue.length,
    record: store.record,
    shelf: store.shelf.slice(0, 12),
    next,
    lanes: {
      free: summarizeLane(runtime.freeQueue),
      gift: summarizeLane(runtime.giftQueue)
    },
    space: { ...runtime.space },
    channel: {
      ...runtime.channel,
      pic: runtime.channel.pic || store.profile.hostPhotoUrl || '',
      nick: runtime.channel.nick || store.profile.hostName || 'RUBIK LIVE'
    },
    activity: runtime.activity.slice(0, 8)
  };
}

function pushActivity(entry) {
  runtime.activity.unshift({
    ts: Date.now(),
    kind: entry.kind || 'chat',
    nick: String(entry.nick || 'Viewer'),
    text: String(entry.text || ''),
    pic: entry.pic || '',
    count: entry.count || 1,
    pending: false
  });
  if (runtime.activity.length > 20) runtime.activity.length = 20;
}

function createJob({
  nick,
  who,
  pic = '',
  art = null,
  n = 3,
  kind = 'chat',
  effect = 'classic',
  giftId = '',
  giftPic = '',
  giftName = '',
  count = 1,
  repeat = 1
}) {
  const seq = ++seqCounter;
  const grid = clampGrid(n);
  const chosenArt = Number.isInteger(art) ? ((art % 4) + 4) % 4 : (seq % 4);
  const resolvedGiftPic = giftPic || localIconPath(giftId);
  return {
    seq,
    nick: String(nick || 'Viewer').trim() || 'Viewer',
    who: String(who || nick || `u:${seq}`),
    art: chosenArt,
    pic: String(pic || ''),
    id: String(giftId || ''),
    giftPic: resolvedGiftPic,
    giftName: String(giftName || ''),
    count: Math.max(1, Number(count) || 1),
    repeat: Math.max(1, Number(repeat) || 1),
    n: grid,
    kind,
    effect: Themes.valid(effect) ? effect : 'classic',
    pace: 1,
    seed: seq * 2654435761 >>> 0,
    ordinal: 1,
    series: 1,
    slip: false
  };
}

function spawnWarmDemoJob() {
  const sample = DEMO_PLAYERS[demoIdx % DEMO_PLAYERS.length];
  demoIdx++;
  return createJob({
    nick: sample.nick,
    who: `demo:${sample.nick}`,
    art: sample.art,
    n: sample.n,
    kind: 'warm',
    effect: 'classic'
  });
}

function startNextJob(forceImmediate = false) {
  if (runtime.giftQueue.length > 0) {
    runtime.active = runtime.giftQueue.shift();
    runtime.age = 0;
    return true;
  }
  if (runtime.freeQueue.length > 0) {
    runtime.active = runtime.freeQueue.shift();
    runtime.age = 0;
    return true;
  }
  if (store.profile.autoDemo && (!runtime.active || forceImmediate)) {
    runtime.active = spawnWarmDemoJob();
    runtime.age = 0;
    return true;
  }
  runtime.active = null;
  runtime.age = 0;
  return false;
}

function finishActiveJob(job) {
  if (!job) return;
  const dur = Cut.duration(job.n, job.kind === 'warm');
  const solveSecs = Number((dur.cut / (job.pace || 1)).toFixed(2));

  if (job.kind !== 'warm') {
    store.stats.totalSolves += 1;
    if (store.profile.shelf) {
      store.shelf.unshift(job);
      if (store.shelf.length > 16) store.shelf.length = 16;
      store.total += 1;
    }
    if (!store.record || (job.n === 3 && solveSecs > 0.3 && solveSecs < store.record.seconds)) {
      store.record = { seconds: solveSecs, nick: job.nick };
    }
    savePersisted();
  } else if (store.profile.shelf && store.shelf.length < 4) {
    store.shelf.unshift(job);
    store.total += 1;
  }
}

function switchRoom(targetId, instant = false) {
  const id = Math.max(0, Math.min(27, Number(targetId) || 0));
  store.profile.roomId = id;
  roomSerial++;
  runtime.space = {
    id,
    serial: roomSerial,
    phase: instant ? 1 : 0,
    instant: Boolean(instant)
  };
  lastRoomRotateAt = Date.now();
  savePersisted(true);
  broadcastProfile();
  broadcastState(true);
}

function rotateNextRoom() {
  const cur = store.profile.roomId;
  let next;
  if (cur >= 16) {
    next = 16 + ((cur - 16 + 1) % 12);
  } else {
    next = (cur + 1) % 16;
  }
  switchRoom(next, false);
}

function enqueueJob(job, { priority = 'free', front = false, interruptDemo = false } = {}) {
  if (priority === 'gift') {
    runtime.giftQueue.push(job);
  } else if (front) {
    runtime.freeQueue.unshift(job);
  } else {
    runtime.freeQueue.push(job);
  }

  // Keep queues bounded
  if (runtime.giftQueue.length > 200) runtime.giftQueue.length = 200;
  if (runtime.freeQueue.length > 200) runtime.freeQueue.length = 200;

  if (!runtime.active || (interruptDemo && runtime.active.kind === 'warm')) {
    startNextJob(true);
  }
  broadcastState(true);
  broadcastCockpitMeta();
}

function resolveGiftTier(giftId, giftName, singleCoins) {
  const idStr = String(giftId || '').trim();
  const nameLower = String(giftName || '').trim().toLowerCase();
  const enabledTiers = store.tiers.filter(t => t.on !== false);

  // 1. Exact TikTok gift ID match
  if (idStr) {
    const byId = enabledTiers.find(t => t.mode === 'id' && String(t.giftId) === idStr);
    if (byId) return byId;
  }

  // 2. Exact name or keyword match
  for (let i = enabledTiers.length - 1; i >= 0; i--) {
    const t = enabledTiers[i];
    if (nameLower && (nameLower === t.name.toLowerCase() || nameLower === String(t.viName || '').toLowerCase())) {
      return t;
    }
  }
  for (let i = enabledTiers.length - 1; i >= 0; i--) {
    const t = enabledTiers[i];
    const kws = Array.isArray(t.keywords) ? t.keywords : [];
    if (nameLower && kws.some(kw => kw && nameLower.includes(kw.toLowerCase()))) {
      if (singleCoins >= t.minCoins || singleCoins <= 1) return t;
    }
  }

  // 3. Coin price band fallback
  const coins = Math.max(1, Number(singleCoins) || 1);
  let matched = enabledTiers[0] || store.tiers[0];
  for (const t of enabledTiers) {
    if (coins >= Number(t.minCoins || 1)) matched = t;
  }
  return matched;
}

// Start initial demo job right away so stage is immediately alive
if (store.profile.autoDemo) {
  startNextJob(true);
}

// Authoritative tick loop (100ms)
let tickBroadcastCounter = 0;
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.25, Math.max(0, (now - lastTickMs) / 1000));
  lastTickMs = now;

  if (runtime.space.phase < 1) {
    runtime.space.phase = Math.min(1, runtime.space.phase + dt / 0.8);
  }

  // Auto rotate space
  if (store.profile.roomAuto && !runtime.paused) {
    const intervalMs = Math.max(1, Number(store.profile.roomMinutes) || 5) * 60 * 1000;
    if (now - lastRoomRotateAt >= intervalMs) {
      rotateNextRoom();
    }
  }

  let stateChanged = false;
  if (!runtime.paused) {
    const spd = Math.max(0.4, Math.min(2.5, Number(store.profile.speed) || 1));
    stageClock += dt * spd;

    if (runtime.active) {
      const pace = runtime.active.pace || 1;
      runtime.age += dt * spd * pace;
      const dur = Cut.duration(runtime.active.n, runtime.active.kind === 'warm');

      // If a real viewer enters while warm demo is running and past reveal, move smoothly
      if (runtime.active.kind === 'warm' && (runtime.giftQueue.length > 0 || runtime.freeQueue.length > 0) && runtime.age > dur.reveal) {
        startNextJob(true);
        stateChanged = true;
      } else if (runtime.age >= dur.end) {
        finishActiveJob(runtime.active);
        startNextJob(false);
        stateChanged = true;
      }
    } else if (runtime.giftQueue.length > 0 || runtime.freeQueue.length > 0 || store.profile.autoDemo) {
      startNextJob(true);
      stateChanged = true;
    }
  }

  tickBroadcastCounter++;
  if (stateChanged || tickBroadcastCounter >= 2) {
    tickBroadcastCounter = 0;
    broadcastState(false);
    if (stateChanged) broadcastCockpitMeta();
  }
}, 100);

// === Express + HTTP + WebSocket Server ===
function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    h.startsWith('169.254.') ||
    h.endsWith('.local') ||
    h.includes(':')
  );
}

function pickBestImageUrls(...imageModels) {
  const urls = [];
  for (const m of imageModels) {
    if (!m) continue;
    const list = m.urlList || m.url || (Array.isArray(m) ? m : (typeof m === 'string' ? [m] : []));
    for (const u of list) {
      if (typeof u === 'string' && /^https?:\/\//i.test(u) && !urls.includes(u)) {
        urls.push(u);
      }
    }
  }
  const scoreUrl = (u) => {
    let s = 0;
    if (/\.heic(\?|$)/i.test(u)) s -= 1000;
    if (/1080[:x]1080/i.test(u)) s += 500;
    else if (/720[:x]720/i.test(u)) s += 420;
    else if (/480[:x]480|360[:x]360/i.test(u)) s += 260;
    else if (/200[:x]200/i.test(u)) s += 120;
    else if (/100[:x]100/i.test(u)) s += 20;
    else s += 300;
    if (/\.(jpe?g|png)(\?|$)/i.test(u)) s += 40;
    else if (/\.webp(\?|$)/i.test(u)) s += 30;
    return s;
  };
  return urls.sort((a, b) => scoreUrl(b) - scoreUrl(a)).slice(0, 6);
}

function buildProxyUrl(urls) {
  if (!urls || urls.length === 0) return '';
  return `/api/avatar?${urls.map(u => `u=${encodeURIComponent(u)}`).join('&')}`;
}

const app = express();
app.use(express.json({ limit: '15mb' }));
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.removeHeader('X-Frame-Options');
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

app.get(['/stage', '/stage.html'], (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/stage-urls', (_req, res) => {
  res.json({
    studio: `http://lvh.me:${PORT}/?view=stage`,
    stage: `http://lvh.me:${PORT}/stage`,
    local: `http://localhost:${PORT}/?view=stage`
  });
});

app.get('/api/gifts', (_req, res) => {
  res.json(GIFT_CATALOG.slice(0, 120));
});

// RAM-cached HD CORS-safe avatar proxy
const avatarCache = new Map();
const MAX_AVATAR_CACHE = 220;

app.get('/api/avatar', async (req, res) => {
  const list = [];
  if (typeof req.query.url === 'string') list.push(req.query.url);
  if (Array.isArray(req.query.u)) list.push(...req.query.u);
  else if (typeof req.query.u === 'string') list.push(req.query.u);
  if (list.length === 0) return res.status(400).end();

  const cacheKey = list[0];
  const cached = avatarCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 20 * 60 * 1000) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(cached.buf);
  }

  for (const rawUrl of list) {
    try {
      const parsed = new URL(rawUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) continue;
      if (isBlockedHost(parsed.hostname)) continue;

      const resp = await fetch(parsed.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Referer': 'https://www.tiktok.com/',
          'Accept': 'image/webp,image/png,image/jpeg,image/*;q=0.8'
        }
      });
      if (!resp.ok) continue;
      const contentType = (resp.headers.get('content-type') || 'image/jpeg').toLowerCase();
      if (!contentType.startsWith('image/') || contentType.includes('heic')) continue;

      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 64) continue;

      if (avatarCache.size >= MAX_AVATAR_CACHE) {
        avatarCache.delete(avatarCache.keys().next().value);
      }
      avatarCache.set(cacheKey, { buf, contentType, ts: Date.now() });

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.send(buf);
    } catch {
      // Try next URL
    }
  }
  res.status(502).end();
});

app.post('/api/upload-image', (req, res) => {
  try {
    const { dataUrl, kind } = req.body || {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Ảnh không hợp lệ' });
    }
    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return res.status(400).json({ error: 'Định dạng base64 không hợp lệ' });

    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const rawExt = match[1].toLowerCase().replace('jpeg', 'jpg');
    const ext = ['png', 'jpg', 'webp', 'gif'].includes(rawExt) ? rawExt : 'png';
    const prefix = kind === 'host' ? 'host' : 'avatar';
    const fname = `${prefix}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fname), Buffer.from(match[2], 'base64'));
    const url = `/uploads/${fname}`;

    if (kind === 'host') {
      store.profile.hostPhotoUrl = url;
      store.profile.hostCard = true;
      runtime.channel.pic = url;
      savePersisted(true);
      broadcastProfile();
      broadcastState(true);
    }
    res.json({ ok: true, url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    port: PORT,
    roomId: store.profile.roomId,
    record: store.record,
    stats: store.stats,
    queueLength: runtime.giftQueue.length + runtime.freeQueue.length,
    tiktok: {
      status: tiktokStatus,
      username: tiktokUsername,
      error: tiktokError
    }
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let tiktokConnection = null;
let tiktokUsername = '';
let tiktokStatus = 'disconnected';
let tiktokError = '';
const giftStreakTracker = new Map();
const recentFollowTracker = new Map();

function broadcast(payload) {
  const msg = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(msg);
  }
}

function broadcastProfile() {
  broadcast({ type: 'profile', profile: makeProfilePayload(), tiers: store.tiers });
}

function broadcastState(immediate = false) {
  broadcast({ type: 'state', state: makeStatePayload(), immediate });
}

function broadcastCockpitMeta() {
  broadcast({
    type: 'meta',
    stats: store.stats,
    record: store.record,
    queues: {
      gift: runtime.giftQueue.slice(0, 30),
      free: runtime.freeQueue.slice(0, 30)
    },
    activity: runtime.activity.slice(0, 20)
  });
}

function broadcastStatus() {
  broadcast({
    type: 'tiktok_status',
    status: tiktokStatus,
    username: tiktokUsername,
    error: tiktokError
  });
}

function disconnectTikTok() {
  if (tiktokConnection) {
    try { tiktokConnection.disconnect(); } catch {}
    tiktokConnection = null;
  }
  giftStreakTracker.clear();
  tiktokStatus = 'disconnected';
  tiktokError = '';
  runtime.channel.live = false;
  runtime.channel.waiting = false;
  broadcastStatus();
  broadcastState(true);
}

function shouldAcceptComment(commentText) {
  if (!store.profile.commentEnabled) return false;
  if (store.profile.commentFilterMode !== 'keywords') return true;
  const kws = String(store.profile.commentKeywords || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  if (kws.length === 0) return true;
  const text = String(commentText || '').trim().toLowerCase();
  return kws.some(kw => text === kw || text.includes(kw));
}

async function resolveTikTokRoomId(uniqueId) {
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  // 1. Clean TikTok API-Live endpoint (avoids poisoned cookie jar from blocked /live HTML)
  try {
    const r = await fetch(
      `https://www.tiktok.com/api-live/user/room/?aid=1988&sourceType=54&uniqueId=${encodeURIComponent(uniqueId)}`,
      {
        headers: {
          'User-Agent': ua,
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Referer': `https://www.tiktok.com/@${encodeURIComponent(uniqueId)}/live`
        },
        signal: AbortSignal.timeout(8000)
      }
    );
    if (r.ok) {
      const json = await r.json().catch(() => null);
      const userObj = json?.data?.user || null;
      const liveRoom = json?.data?.liveRoom || null;
      const rid = userObj?.roomId || liveRoom?.roomId || '';
      const status = liveRoom?.status ?? userObj?.status ?? 0;
      if (rid && /^\d{10,}$/.test(String(rid))) {
        return { roomId: String(rid), status: Number(status), source: 'api-live', user: userObj };
      }
      if (userObj && !rid) {
        return { roomId: '', status: 4, source: 'api-live', user: userObj };
      }
    }
  } catch (err) {
    console.warn('[TikTok RoomLookup api-live]', err?.message || err);
  }

  // 2. Fallback: Profile HTML (__UNIVERSAL_DATA_FOR_REHYDRATION__)
  try {
    const r = await fetch(`https://www.tiktok.com/@${encodeURIComponent(uniqueId)}`, {
      headers: {
        'User-Agent': ua,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000)
    });
    if (r.ok) {
      const html = await r.text();
      const m = html.match(/"roomId"\s*:\s*"(\d{10,})"/);
      if (m) return { roomId: m[1], status: 2, source: 'profile-html', user: null };
    }
  } catch (err) {
    console.warn('[TikTok RoomLookup profile-html]', err?.message || err);
  }
  return null;
}

async function connectTikTok(rawUsername) {
  let cleanUser = String(rawUsername || '').trim();
  // Support pasting full TikTok URL (e.g. https://www.tiktok.com/@user/live)
  const urlMatch = cleanUser.match(/tiktok\.com\/@([a-zA-Z0-9._]+)/i);
  if (urlMatch) cleanUser = urlMatch[1];
  cleanUser = cleanUser.replace(/^@+/, '').split(/[/?#]/)[0].trim();

  if (!cleanUser) {
    tiktokStatus = 'error';
    tiktokError = 'Vui lòng nhập @username TikTok đang phát LIVE.';
    broadcastStatus();
    return;
  }

  disconnectTikTok();

  if (!TikTokLiveLib) {
    tiktokStatus = 'error';
    tiktokError = 'Thiếu gói tiktok-live-connector. Chạy npm install để cài.';
    broadcastStatus();
    return;
  }

  // Disable Euler business-plan RoomId fallback so library doesn't fail with HTTP 401
  if (TikTokLiveLib.RoomIdRouteConfig) {
    TikTokLiveLib.RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;
  }

  const ConnectorCtor = TikTokLiveLib.TikTokLiveConnection || TikTokLiveLib.WebcastPushConnection;
  if (!ConnectorCtor) {
    tiktokStatus = 'error';
    tiktokError = 'Phiên bản tiktok-live-connector không tương thích.';
    broadcastStatus();
    return;
  }

  tiktokUsername = cleanUser;
  tiktokStatus = 'connecting';
  tiktokError = '';
  runtime.channel.handle = cleanUser;
  runtime.channel.waiting = true;
  runtime.channel.live = false;
  broadcastStatus();
  broadcastState(true);

  // Resolve Room ID directly first (bypasses blocked /live HTML SIGI_STATE tag!)
  let directRoomId = /^\d{10,}$/.test(cleanUser) ? cleanUser : '';
  let resolvedMeta = null;
  if (!directRoomId) {
    resolvedMeta = await resolveTikTokRoomId(cleanUser);
    if (resolvedMeta?.roomId) {
      directRoomId = resolvedMeta.roomId;
      console.log(`[TikTok] Đã tìm thấy Room ID ${directRoomId} cho @${cleanUser} (${resolvedMeta.source}, status=${resolvedMeta.status})`);
    } else if (resolvedMeta && resolvedMeta.status === 4) {
      tiktokStatus = 'error';
      tiktokError = `Kênh @${cleanUser} hiện không phát LIVE (đang offline).`;
      runtime.channel.live = false;
      runtime.channel.waiting = false;
      broadcastStatus();
      broadcastState(true);
      return;
    }
  }

  const conn = new ConnectorCtor(cleanUser, {
    processInitialData: false,
    enableExtendedGiftInfo: true,
    fetchRoomInfoOnConnect: false,
    requestPollingIntervalMs: 1000
  });
  tiktokConnection = conn;

  const extractUser = (data) => {
    const u = data.user || {};
    const userId = String(u.idStr || u.id || u.userId || data.userId || u.displayId || data.uniqueId || Math.random());
    const uniqueId = u.displayId || u.uniqueId || data.uniqueId || 'viewer';
    const nickname = u.nickname || data.nickname || uniqueId;
    const avatarUrls = pickBestImageUrls(
      u.avatarLarge,
      u.avatarJpg,
      u.avatarMedium,
      u.profilePicture,
      data.userDetails?.profilePictureUrls,
      data.profilePictureUrl,
      u.avatarThumb
    );
    return {
      userId,
      uniqueId,
      nickname,
      avatarUrl: buildProxyUrl(avatarUrls)
    };
  };

  conn.on('chat', (data) => {
    const user = extractUser(data);
    const comment = String(data.content ?? data.comment ?? '').trim();
    if (!comment || !shouldAcceptComment(comment)) return;

    store.stats.totalComments += 1;
    pushActivity({ kind: 'chat', nick: user.nickname, text: comment, pic: user.avatarUrl });

    const job = createJob({
      nick: user.nickname || user.uniqueId,
      who: user.userId,
      pic: user.avatarUrl,
      n: 3,
      kind: 'chat',
      effect: 'classic'
    });
    enqueueJob(job, { priority: 'free', front: false, interruptDemo: true });
    savePersisted();
  });

  conn.on('follow', (data) => {
    if (!store.profile.followEnabled) return;
    const user = extractUser(data);

    const lastTs = recentFollowTracker.get(user.userId) || 0;
    if (Date.now() - lastTs < 5 * 60 * 1000) return;
    recentFollowTracker.set(user.userId, Date.now());
    if (recentFollowTracker.size > 600) {
      recentFollowTracker.delete(recentFollowTracker.keys().next().value);
    }

    store.stats.totalFollows += 1;
    pushActivity({ kind: 'follow', nick: user.nickname, text: 'Đã Follow kênh', pic: user.avatarUrl });

    const job = createJob({
      nick: user.nickname || user.uniqueId,
      who: user.userId,
      pic: user.avatarUrl,
      n: 3,
      kind: 'follow',
      effect: 'gold'
    });
    enqueueJob(job, {
      priority: 'free',
      front: Boolean(store.profile.followPriorityFront),
      interruptDemo: true
    });
    savePersisted();
  });

  conn.on('like', (data) => {
    const user = extractUser(data);
    const likeCount = Math.max(1, Number(data.likeCount || 1));
    store.stats.totalLikes += likeCount;
    if (likeCount >= 15) {
      pushActivity({ kind: 'like', nick: user.nickname, text: `Thả ${likeCount} tim`, pic: user.avatarUrl, count: likeCount });
    }
    broadcastCockpitMeta();
  });

  conn.on('gift', (data) => {
    const user = extractUser(data);
    const giftObj = data.gift || {};
    const ext = data.extendedGiftInfo || {};
    const details = data.giftDetails || {};

    const giftId = String(data.giftId || giftObj.id || details.id || '');
    const catalogGift = GIFT_BY_ID.get(giftId);
    const giftName = giftObj.name || ext.name || data.giftName || details.giftName || catalogGift?.name || 'Quà tặng';
    const giftIconUrls = pickBestImageUrls(
      giftObj.image,
      giftObj.icon,
      ext.image,
      details.giftImage,
      data.giftPictureUrl
    );
    const giftPic = localIconPath(giftId) || buildProxyUrl(giftIconUrls);

    const diamondCount = Math.max(
      1,
      Number(giftObj.diamondCount ?? ext.diamond_count ?? data.diamondCount ?? details.diamondCount ?? catalogGift?.coins ?? 1)
    );
    const repeatCount = Math.max(1, Number(data.repeatCount || data.comboCount || 1));
    const giftType = Number(giftObj.type ?? ext.type ?? data.giftType ?? 0);
    const repeatEnd = Boolean(data.repeatEnd);

    const streakKey = `${user.userId}:${giftId}:${data.groupId || 'g'}`;
    let deltaCount = repeatCount;
    if (giftType === 1 || giftObj.combo) {
      const prev = giftStreakTracker.get(streakKey) || 0;
      deltaCount = Math.max(0, repeatCount - prev);
      if (repeatEnd) giftStreakTracker.delete(streakKey);
      else giftStreakTracker.set(streakKey, repeatCount);
      if (deltaCount === 0) return;
    }

    const tier = resolveGiftTier(giftId, giftName, diamondCount);
    const maxCap = Math.max(1, Math.min(30, Number(store.profile.maxComboPerGift) || 15));
    const queueCopies = Math.min(deltaCount, maxCap);
    const totalCoins = diamondCount * deltaCount;

    store.stats.totalGifts += deltaCount;
    store.stats.totalCoins += totalCoins;

    pushActivity({
      kind: 'gift',
      nick: user.nickname,
      text: `${tier.viName || giftName} (${tier.cubeSize}×${tier.cubeSize})`,
      pic: giftPic,
      count: deltaCount
    });

    console.log(`[TikTok GIFT] @${user.uniqueId} -> ${giftName} #${giftId} x${deltaCount} (${totalCoins} xu) => ${tier.cubeSize}x${tier.cubeSize} [${tier.effect}]`);

    for (let i = 0; i < queueCopies; i++) {
      const job = createJob({
        nick: user.nickname || user.uniqueId,
        who: user.userId,
        pic: user.avatarUrl,
        n: tier.cubeSize,
        kind: 'gift',
        effect: tier.effect,
        giftId: giftId || tier.giftId || '',
        giftPic,
        giftName: tier.viName || giftName,
        count: deltaCount,
        repeat: queueCopies > 1 ? (queueCopies - i) : 1
      });
      enqueueJob(job, { priority: 'gift', interruptDemo: true });
    }
    savePersisted();
  });

  conn.on('disconnected', () => {
    if (tiktokConnection === conn) {
      tiktokStatus = 'disconnected';
      runtime.channel.live = false;
      runtime.channel.waiting = false;
      broadcastStatus();
      broadcastState(true);
    }
  });

  conn.on('streamEnd', () => {
    if (tiktokConnection === conn) {
      tiktokStatus = 'disconnected';
      tiktokError = 'Phiên LIVE đã kết thúc.';
      runtime.channel.live = false;
      runtime.channel.waiting = false;
      broadcastStatus();
      broadcastState(true);
    }
  });

  conn.on('error', (err) => {
    console.warn('[TikTok Error]', err?.message || err);
  });

  try {
    const roomState = directRoomId ? await conn.connect(directRoomId) : await conn.connect();
    if (tiktokConnection === conn) {
      tiktokStatus = 'connected';
      tiktokError = '';
      runtime.channel.live = true;
      runtime.channel.waiting = false;
      runtime.channel.handle = cleanUser;

      const owner = roomState?.roomInfo?.owner || resolvedMeta?.user;
      if (owner) {
        runtime.channel.nick = owner.nickname || cleanUser;
        const ownerPics = pickBestImageUrls(
          owner.avatar_large,
          owner.avatarLarger,
          owner.avatar_medium,
          owner.avatarMedium,
          owner.avatar_thumb,
          owner.avatarThumb
        );
        if (ownerPics.length > 0 && !store.profile.hostPhotoUrl) {
          runtime.channel.pic = buildProxyUrl(ownerPics);
        }
      }

      broadcastStatus();
      broadcastState(true);
      console.log(`[TikTok] Đã kết nối LIVE @${cleanUser} (roomId: ${roomState?.roomId || directRoomId || 'ok'})`);
    }
  } catch (err) {
    if (tiktokConnection === conn) {
      tiktokStatus = 'error';
      const rawMsg = String(err?.message || '');
      if (/offline|isn't online|status.*4/i.test(rawMsg)) {
        tiktokError = `Kênh @${cleanUser} hiện không phát LIVE (đang offline).`;
      } else if (/SIGI_STATE|Failed to retrieve Room ID/i.test(rawMsg)) {
        tiktokError = `Không lấy được Room ID của @${cleanUser}. Kiểm tra lại tên kênh đang LIVE hoặc thử kết nối lại sau vài giây.`;
      } else {
        tiktokError = rawMsg || 'Không thể kết nối LIVE (kiểm tra lại @username đang live).';
      }
      runtime.channel.live = false;
      runtime.channel.waiting = false;
      tiktokConnection = null;
      broadcastStatus();
      broadcastState(true);
    }
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({
    type: 'init',
    port: PORT,
    profile: makeProfilePayload(),
    state: makeStatePayload(),
    tiers: store.tiers,
    stats: store.stats,
    record: store.record,
    queues: {
      gift: runtime.giftQueue.slice(0, 30),
      free: runtime.freeQueue.slice(0, 30)
    },
    activity: runtime.activity.slice(0, 20),
    tiktok: {
      status: tiktokStatus,
      username: tiktokUsername,
      error: tiktokError
    }
  }));

  ws.on('message', (raw) => {
    let msg = null;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'connect_tiktok':
        connectTikTok(msg.username);
        break;

      case 'disconnect_tiktok':
        disconnectTikTok();
        break;

      case 'update_profile': {
        const patch = msg.profile || {};
        const prevRoom = store.profile.roomId;
        Object.assign(store.profile, patch);
        store.profile.layout = 'room';
        store.profile.arena = true;
        store.profile.roomId = Math.max(0, Math.min(27, Number(store.profile.roomId) || 0));
        store.profile.frame = Number.isFinite(Number(store.profile.frame)) ? Number(store.profile.frame) : -1;
        store.profile.standPlan = Number.isFinite(Number(store.profile.standPlan)) ? Number(store.profile.standPlan) : -1;
        store.profile.inset = [0, 6, 10, 12].includes(Number(store.profile.inset)) ? Number(store.profile.inset) : 0;
        store.profile.fingerSize = Math.max(60, Math.min(140, Math.round(Number(store.profile.fingerSize ?? 100))));
        store.profile.speed = Math.max(0.4, Math.min(2.5, Number(store.profile.speed) || 1.0));
        store.profile.volume = Math.max(0, Math.min(100, Number(store.profile.volume ?? 72)));
        store.profile.powerVolume = Math.max(0, Math.min(100, Number(store.profile.powerVolume ?? 68)));
        store.profile.roomMinutes = Math.max(1, Math.min(1440, Number(store.profile.roomMinutes) || 5));

        if (patch.hostName !== undefined) runtime.channel.nick = String(patch.hostName || 'RUBIK LIVE');
        if (store.profile.roomId !== prevRoom) {
          roomSerial++;
          runtime.space = { id: store.profile.roomId, serial: roomSerial, phase: 0, instant: false };
          lastRoomRotateAt = Date.now();
        }
        savePersisted(true);
        broadcastProfile();
        broadcastState(true);
        break;
      }

      case 'room_pick':
        switchRoom(msg.roomId, false);
        break;

      case 'room_next':
        rotateNextRoom();
        break;

      case 'update_tiers': {
        if (Array.isArray(msg.tiers) && msg.tiers.length > 0) {
          store.tiers = msg.tiers.map((t, i) => ({
            ...(DEFAULT_TIERS[i] || DEFAULT_TIERS[0]),
            ...t,
            cubeSize: clampGrid(t.cubeSize ?? DEFAULT_TIERS[i]?.cubeSize ?? 3),
            minCoins: Math.max(1, Number(t.minCoins) || 1),
            effect: Themes.valid(t.effect) ? t.effect : (DEFAULT_TIERS[i]?.effect || 'classic')
          }));
          savePersisted(true);
          broadcastProfile();
        }
        break;
      }

      case 'reset_tiers':
        store.tiers = DEFAULT_TIERS.map(t => ({ ...t }));
        savePersisted(true);
        broadcastProfile();
        break;

      case 'simulate_gift': {
        const tier = store.tiers.find(t => t.id === msg.tierId) || store.tiers[0];
        const count = Math.max(1, Math.min(10, Number(msg.count) || 1));
        const username = String(msg.username || 'Khách VIP').trim() || 'Khách VIP';
        const giftId = tier.giftId || '5655';
        const giftPic = localIconPath(giftId);
        const totalCoins = (Number(tier.minCoins) || 1) * count;

        store.stats.totalGifts += count;
        store.stats.totalCoins += totalCoins;
        pushActivity({
          kind: 'gift',
          nick: username,
          text: `${tier.viName || tier.name} (${tier.cubeSize}×${tier.cubeSize})`,
          pic: giftPic,
          count
        });

        for (let i = 0; i < count; i++) {
          const job = createJob({
            nick: username,
            who: `sim:${username.toLowerCase()}`,
            pic: msg.avatarUrl || '',
            n: tier.cubeSize,
            kind: 'gift',
            effect: tier.effect,
            giftId,
            giftPic,
            giftName: tier.viName || tier.name,
            count,
            repeat: count > 1 ? (count - i) : 1
          });
          enqueueJob(job, { priority: 'gift', interruptDemo: true });
        }
        // Jump straight to this gift if requested or if current job is warm demo
        if (msg.instant && runtime.active && runtime.active.kind === 'warm') {
          startNextJob(true);
        }
        savePersisted();
        broadcastState(true);
        broadcastCockpitMeta();
        break;
      }

      case 'simulate_follow': {
        const username = String(msg.username || 'Fan Mới Follow').trim() || 'Fan Mới Follow';
        store.stats.totalFollows += 1;
        pushActivity({ kind: 'follow', nick: username, text: 'Theo dõi kênh (3×3 Hoàng kim)', pic: msg.avatarUrl || '' });
        const job = createJob({
          nick: username,
          who: `sim-f:${username.toLowerCase()}`,
          pic: msg.avatarUrl || '',
          n: 3,
          kind: 'follow',
          effect: 'gold'
        });
        enqueueJob(job, { priority: 'free', front: true, interruptDemo: true });
        savePersisted();
        break;
      }

      case 'simulate_comment': {
        const username = String(msg.username || 'Viewer Chat').trim() || 'Viewer Chat';
        const comment = String(msg.comment || 'Me').trim() || 'Me';
        store.stats.totalComments += 1;
        pushActivity({ kind: 'chat', nick: username, text: comment, pic: msg.avatarUrl || '' });
        const job = createJob({
          nick: username,
          who: `sim-c:${username.toLowerCase()}`,
          pic: msg.avatarUrl || '',
          n: 3,
          kind: 'chat',
          effect: 'classic'
        });
        enqueueJob(job, { priority: 'free', front: false, interruptDemo: true });
        savePersisted();
        break;
      }

      case 'simulate_like': {
        const username = String(msg.username || 'Fan Thả Tim').trim() || 'Fan Thả Tim';
        const likeCount = Math.max(1, Number(msg.likeCount) || 500);
        store.stats.totalLikes += likeCount;
        pushActivity({ kind: 'like', nick: username, text: `Thả ${likeCount} tim`, pic: msg.avatarUrl || '', count: likeCount });
        broadcastState(true);
        broadcastCockpitMeta();
        savePersisted();
        break;
      }

      case 'skip_turn':
        startNextJob(true);
        broadcastState(true);
        broadcastCockpitMeta();
        break;

      case 'toggle_pause':
        runtime.paused = !runtime.paused;
        broadcastState(true);
        break;

      case 'clear_queues':
        runtime.giftQueue = [];
        runtime.freeQueue = [];
        broadcastState(true);
        broadcastCockpitMeta();
        break;

      case 'reset_best':
        store.record = null;
        savePersisted(true);
        broadcastState(true);
        broadcastCockpitMeta();
        break;

      case 'reset_shelf':
        store.shelf = [];
        store.total = 0;
        savePersisted(true);
        broadcastState(true);
        broadcastCockpitMeta();
        break;

      case 'reset_stats':
        store.stats = {
          totalSolves: 0,
          totalGifts: 0,
          totalCoins: 0,
          totalComments: 0,
          totalFollows: 0,
          totalLikes: 0
        };
        runtime.activity = [];
        savePersisted(true);
        broadcastState(true);
        broadcastCockpitMeta();
        break;

      default:
        break;
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`==================================================`);
  console.log(`  RUBIK SPEEDSOLVE LIVE — Server đang chạy!`);
  console.log(`  Admin Cockpit : http://localhost:${PORT}`);
  console.log(`  TikTok Studio : http://lvh.me:${PORT}/?view=stage`);
  console.log(`==================================================`);
});
