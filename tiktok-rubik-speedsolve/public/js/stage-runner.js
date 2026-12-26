'use strict';

// Showcase helper & frame112 layout metrics required by Arena.render and Rooms.render
window.Showcase = (() => {
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  function diamond(c, x, y, r, col, star = false) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      const rad = i % 2 ? r * (star ? 0.29 : 0.6) : r;
      c.lineTo(x + cos(a) * rad, y + sin(a) * rad);
    }
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  function band(c, w, h, r, color, size) {
    c.lineWidth = size;
    c.strokeStyle = color;
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, r);
    c.stroke();
  }
  const colors = ['#ff6378', '#ffc145', '#fff68d', '#32ffc4', '#76c6ff', '#b488ff', '#ff96ea'];
  let previous;
  let landing = 0;
  let at = -10;
  function track(s, t) {
    const seq = s.shelf?.[0]?.seq || 0;
    if (previous !== undefined && seq && seq !== previous) {
      at = t;
      landing = seq;
    }
    previous = seq;
  }
  function frame(c, j, x, y, w, h, t, slot = 'rack', r = 11) {
    if (!j || w < 10) return;
    const e = Themes.get(j, slot);
    const i = e.i || 0;
    const A = e.accent;
    const L = e.light;
    const S = e.second || e.mid;
    const phase = t * (0.54 + i * 0.028) + (j.seq || 0) * 0.618;
    const z = Math.max(0.64, Math.min(1.16, w / 82));
    const W = w * 0.5;
    const H = h * 0.5;
    c.save();
    c.translate(x, y);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    band(c, w, h, r, e.deep, 7 * z);
    const g = c.createLinearGradient(-W, -H, W, H);
    if (i === 2) {
      for (let n = 0; n < 7; n++) g.addColorStop(n / 6, colors[((n + Math.floor(phase * 2)) % 7 + 7) % 7]);
    } else {
      g.addColorStop(0, L);
      g.addColorStop(0.2, A);
      g.addColorStop(0.48, S);
      g.addColorStop(0.76, L);
      g.addColorStop(1, A);
    }
    band(c, w, h, r, g, 4.6 * z);
    band(c, w - 5 * z, h - 5 * z, Math.max(1, r - 2), L, 1.06 * z);
    const perimeter = 2 * (w + h) - 1.7168 * r;
    c.setLineDash([perimeter * 0.068, perimeter * 0.432]);
    c.lineDashOffset = -phase * perimeter * 0.39;
    band(c, w, h, r, '#ffffff', 2 * z);
    c.setLineDash([]);
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      c.translate(W - r * 0.58, -H + r * 0.52);
      c.scale(z, z);
      c.fillStyle = e.deep;
      c.beginPath();
      c.arc(0, 0, 6.8, 0, tau);
      c.fill();
      if (i === 1) {
        c.beginPath();
        c.moveTo(0, 6);
        c.bezierCurveTo(-16, -3, -4, -11, 0, -5);
        c.bezierCurveTo(4, -11, 16, -3, 0, 6);
        c.fillStyle = '#ff729f';
        c.fill();
      } else if (i === 5) {
        c.beginPath();
        c.moveTo(-6, 1);
        c.quadraticCurveTo(-2, -4, -2, -12 - 2 * sin(t * 9));
        c.quadraticCurveTo(8, -3, 5, 3);
        c.quadraticCurveTo(0, 10, -6, 1);
        c.fillStyle = '#ff8127';
        c.fill();
      } else if (i === 6) {
        c.strokeStyle = A;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-15, -4);
        c.lineTo(-5, -4);
        c.lineTo(4, 5);
        c.lineTo(4, 16);
        c.stroke();
        c.fillStyle = L;
        c.fillRect(-2.6, -2.6, 5.2, 5.2);
      } else if (i === 7 || i === 8) {
        c.fillStyle = i === 7 ? S : e.deep;
        c.beginPath();
        c.arc(0, 0, 5, 0, tau);
        c.fill();
        c.strokeStyle = L;
        c.lineWidth = 1.9;
        c.beginPath();
        c.ellipse(0, 0, 10, 3, -0.48, 0, tau);
        c.stroke();
      } else {
        diamond(c, 0, 0, i === 4 ? 9 : 7, A);
        if (i === 3 || i === 9) {
          c.fillStyle = '#ffe49a';
          for (let a = 0; a < 3; a++) {
            c.beginPath();
            c.moveTo(-2, a * 3 - 3);
            c.quadraticCurveTo(4, 0, 12 - 2 * a, -10 + a * 5);
            c.quadraticCurveTo(10 - 2 * a, 1 + a * 3, 0, 2 + a * 2);
            c.fill();
          }
        }
      }
      diamond(c, -1, -1, 2.8, L, true);
      c.restore();
    }
    if (slot === 'rack' && h > 36 && j.seq === landing && t >= at && t - at < 1.18) {
      const life = (t - at) / 1.18;
      c.save();
      c.globalAlpha *= (1 - life) ** 1.4;
      band(c, w + 13 * life, h + 14 * life, r + life * 6, L, 3 * z);
      for (let n = 0; n < 7 + (i > 3 ? 6 : 0); n++) {
        const a = n * 2.4 + j.seq;
        const px = (W + life * 14) * cos(a);
        const py = (H + life * 17) * sin(a) - 12 * life;
        diamond(c, px, py, z * (6 - 3 * life), n % 2 ? L : A, true);
      }
      c.restore();
    }
    const u = Math.sin(phase * 2.7) * 0.5 + 0.5;
    diamond(c, W - r - (w - 2 * r) * u, -H, (3.6 + sin(phase * 6) * 2.2) * z, '#fff', true);
    if (i >= 3 || i === 1) {
      for (let n = 0; n < 3; n++) {
        const p = (phase * 0.79 + n * 0.31) % 1;
        c.globalAlpha *= Math.max(0, sin(PI * p));
        diamond(c, (n === 1 ? -1 : 1) * (W + 3 + 2 * cos(n + t * 4)), H * 0.66 - p * h * 0.82, 2.5 + 2 * p, L, true);
      }
    }
    c.restore();
  }
  function idle(c, s, p, t) {
    if (s.len || (s.active && s.active.kind !== 'warm') || s.demo) return;
    const vi = p.lang === 'vi';
    const rules = p.invite || p.rules?.filter(r => r.on && r.kind !== 'gift') || [];
    const r = rules.find(a => a.kind === 'chat');
    const word = (r?.word || '').trim();
    const follow = rules.some(a => a.kind === 'follow');
    const text = r
      ? (word ? (vi ? 'Chat “' + word + '” để tham gia' : 'Type “' + word + '” to join') : (vi ? 'Chat để tham gia' : 'Chat to join'))
      : follow ? (vi ? 'Theo dõi để tham gia' : 'Follow to join')
        : (vi ? 'Tặng quà để tham gia' : 'Send a gift to join');
    c.save();
    if (s.active) {
      const fade = 1 - Cut.ease(1.5, 2.25, s.age);
      if (!fade) { c.restore(); return; }
      c.globalAlpha = fade;
    }
    c.translate(360, 640 + 3 * sin(t * 2.4));
    c.font = '900 38px "Segoe UI",system-ui,sans-serif';
    const w = Math.min(622, Math.max(365, c.measureText(text).width + 123));
    const grad = c.createLinearGradient(0, -40, 0, 40);
    grad.addColorStop(0, '#23454c');
    grad.addColorStop(1, '#0a1c32');
    c.shadowColor = '#0d102864';
    c.shadowOffsetY = 8;
    c.shadowBlur = 14;
    c.fillStyle = grad;
    c.beginPath();
    c.roundRect(-w / 2, -39, w, 78, 33);
    c.fill();
    c.shadowBlur = c.shadowOffsetY = 0;
    band(c, w, 78, 33, '#ffce79', 3);
    band(c, w - 9, 69, 29, '#fff6dc56', 1);
    const x = -w / 2 + 47;
    c.beginPath();
    c.roundRect(x - 19, -16, 39, 28, 9);
    c.moveTo(x - 11, 10);
    c.lineTo(x - 11, 19);
    c.lineTo(x, 11);
    c.fillStyle = '#9ef4d3';
    c.fill();
    for (let n = -1; n <= 1; n++) {
      c.beginPath();
      c.arc(x + 10 * n, -2 - 2.3 * sin(5 * t - n), 2.9, 0, tau);
      c.fillStyle = '#17404a';
      c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff4dc';
    c.fillText(text, 18, -1, w - 111);
    for (const i of [-1, 1]) {
      diamond(c, i * (w / 2 - 3), 0, 8 + sin(t * 4) * 2, '#fff4c1', true);
      diamond(c, i * (w / 2 + 12), -13, 4, '#fff', true);
    }
    c.restore();
  }
  return { frame, idle, diamond, track };
})();

window.frame112 = function frame112(s, p) {
  const inset = (p.inset || 0) / 100;
  const shrunk = 1 - 2 * inset;
  const withLine = !!(p.activity || p.banner || (!p.hostCard && p.clock));
  const zoom = shrunk * (withLine ? 0.934 : 1);
  const dx = 360 * (1 - zoom);
  const dy = 854 * (1 - zoom) - 344 * (1 - shrunk);
  return { zoom, dx, dy, withLine, inset };
};

window.StageRunner = (() => {
  const STAGE_W = 1080;
  const STAGE_H = 1920;
  const LOGICAL_W = 720;
  const LOGICAL_H = 1280;
  const SCALE = STAGE_W / LOGICAL_W; // 1.5 exact Full HD

  let baseEl, frontEl, bCtx, fCtx;
  let sound = null;
  let isStageMode = false;
  let profile = null;
  let state = null;
  let stateAt = performance.now();
  let lastRoomSerial = null;
  let upcomingSeq = null;
  let needRedraw = true;
  let drawTime = 0;
  let frameCount = 0;
  let fpsAt = performance.now();
  let currentFps = 60;
  let paintErrors = 0;
  let onFpsCallback = null;

  function drawLabels(g, s, p, t) {
    const { zoom, dy, withLine, inset } = window.frame112(s, p);
    const { box } = Model;
    const vi = p.lang === 'vi';
    const r = Arena.studios[s.space?.id ?? p.roomId] || Arena.studios[16];

    if (withLine) {
      const recent = p.activity ? (s.activity || []) : [];
      const ticker = recent.map(row => ({ row }));
      if (p.banner) ticker.unshift({ text: p.banner });
      if (!ticker.length) {
        ticker.push({
          text: s.channel?.handle
            ? '@' + s.channel.handle
            : (p.brand || (vi ? 'RUBIK SPEEDSOLVE LIVE' : 'Rubik Speedsolve Live'))
        });
      }
      const item = ticker[Math.floor(t / 4) % ticker.length] || ticker[0];
      const timed = !p.hostCard && p.clock;
      const row = item.row;
      const limit = (1 - 2 * inset) * 666 - 20 - (timed ? 114 : 0);
      const x = 360 - 333 * (1 - 2 * inset);
      const y = dy + 223 * zoom - 23;
      const gift = row?.kind === 'gift';

      g.save();
      g.translate(x, y);
      box(g, 0, -17, limit + 20 + (timed ? 114 : 0), 34, 14, r.deep + 'f8');
      g.fillStyle = gift ? r.light : '#fff';
      g.font = '700 19px "Segoe UI",Arial,sans-serif';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      const im = gift && row.pic ? Tray.picture(row.pic) : null;
      if (im) g.drawImage(im, 9, -14, 28, 28);
      const tx = item.text || [
        row.nick,
        gift ? ' · ' : '  ',
        row.text,
        gift ? ' ×' + (row.pending ? '…' : Cut.compactCount(row.count || 1)) : ''
      ].join('');
      const ox = im ? 43 : 12;
      g.beginPath();
      g.rect(ox, -17, limit + 7 - ox, 34);
      g.clip();
      const chars = Array.from(tx);
      while (chars.length > 1 && g.measureText(chars.join('')).width > limit - ox - 10) chars.pop();
      g.fillText(chars.join('') + (chars.length < Array.from(tx).length ? '…' : ''), ox, 0);
      g.restore();

      if (timed) {
        g.save();
        g.font = 'bold 19px Arial';
        g.textBaseline = 'middle';
        g.textAlign = 'right';
        g.fillStyle = r.light;
        g.fillText(new Date(Date.now() + 25200000).toISOString().slice(11, 19), 720 - x - 12, y);
        g.restore();
      }
    }

    // Green safe-zone guides shown ONLY in Cockpit preview, never on LIVE Stage output
    if (!isStageMode && p.guides) {
      g.save();
      g.strokeStyle = '#21ff84';
      g.lineWidth = 3;
      g.shadowColor = '#005424';
      g.shadowBlur = 4;
      const outline = (x, y, w, h) => {
        g.beginPath();
        g.roundRect(x, y, w, h, 28);
        g.stroke();
      };
      outline(9, 215, 698, 648);
      if (Worlds.format(p, r).right) outline(400, 870, 286, 314);
      if (inset) {
        g.setLineDash([7, 9]);
        g.strokeStyle = '#ffe679';
        g.strokeRect(inset * 720, 214, 720 - 1440 * inset, 970);
      }
      g.restore();
    }
  }

  function renderFrame(s, p, extra = 0) {
    if (!s || !p || !bCtx || !fCtx) return;
    const t = s.time + extra;
    const age = s.age + extra * (s.active?.pace || 1);
    const j = s.active;
    const m = j ? Cut.moment(j.n, age, j.kind === 'warm', j) : null;

    Showcase.track(s, t);

    bCtx.setTransform(1, 0, 0, 1, 0, 0);
    bCtx.clearRect(0, 0, STAGE_W, STAGE_H);
    fCtx.setTransform(1, 0, 0, 1, 0, 0);
    fCtx.clearRect(0, 0, STAGE_W, STAGE_H);

    bCtx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    fCtx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

    const vp = window.frame112(s, p);
    for (const c of [bCtx, fCtx]) {
      c.save();
      c.translate(vp.dx, vp.dy);
      c.scale(vp.zoom, vp.zoom);
    }

    const active = Arena.render(bCtx, fCtx, s, p, t, m, LOGICAL_W, LOGICAL_H, vp);

    for (const c of [bCtx, fCtx]) c.restore();

    if (active) {
      drawLabels(fCtx, s, p, t);
      if (s.space && lastRoomSerial !== s.space.serial) {
        if (lastRoomSerial !== null && s.space.phase < 0.4 && p.roomAudio && !s.paused && sound) {
          sound.loadRooms?.();
          sound.play('room' + (s.space.id % 5), 0.56);
        }
        lastRoomSerial = s.space.serial;
      }
    } else {
      Rooms.render(bCtx, fCtx, s, p, t, m, null, LOGICAL_W, LOGICAL_H, sound);
      Showcase.idle(fCtx, s, p, t);
      Arena.channelPanel(fCtx, s, p, Arena.studios[s.space?.id ?? p.roomId]);
    }

    if (sound) {
      sound.currentRoom = s.space?.id;
      sound.event(j, m, s.paused, s.manualOnly, s.total);
    }

    frameCount++;
    const now = performance.now();
    if (now - fpsAt >= 1500) {
      currentFps = Math.round((frameCount * 1000) / (now - fpsAt));
      fpsAt = now;
      frameCount = 0;
      if (onFpsCallback) onFpsCallback(currentFps, Arena.active());
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    try {
      if (state && profile && (needRedraw || state.space?.phase < 1 || !state.paused || now - drawTime > 220)) {
        const extra = state.paused ? 0 : Math.max(0, Math.min(0.24, (now - stateAt) / 1000)) * (profile.speed || 1);
        renderFrame(state, profile, extra);
        drawTime = now;
        needRedraw = false;
      }
      paintErrors = 0;
    } catch (err) {
      if (!paintErrors++) console.warn('[StageRunner] Frame error:', err);
    }
  }

  function init({ stageMode = false, onFps = null } = {}) {
    isStageMode = Boolean(stageMode);
    onFpsCallback = onFps;
    baseEl = document.getElementById('base');
    frontEl = document.getElementById('front');
    baseEl.width = STAGE_W;
    baseEl.height = STAGE_H;
    frontEl.width = STAGE_W;
    frontEl.height = STAGE_H;

    bCtx = baseEl.getContext('2d', { alpha: true });
    fCtx = frontEl.getContext('2d');

    // Stage output (TikTok LIVE Studio) starts unmuted; Cockpit starts muted so admin doesn't hear echo
    sound = new AudioDesk(!isStageMode);
    if (isStageMode) {
      const unlock = () => {
        if (!sound.muted) {
          sound.start();
          sound.ready?.then(() => sound.loadRooms?.());
        }
      };
      unlock();
      window.addEventListener('pointerdown', unlock, { once: true });
    }

    for (const c of [baseEl, frontEl]) {
      c.addEventListener('contextrestored', () => {
        Rooms.reset();
        needRedraw = true;
      });
    }
    document.addEventListener('visibilitychange', () => {
      needRedraw = true;
    });

    requestAnimationFrame(loop);
  }

  function setProfile(p) {
    if (!p) return;
    profile = { ...p, layout: 'room', arena: true };
    Rooms.reset();
    if (profile.board) {
      for (const r of Themes.strip(profile.rules)) {
        if (r.kind === 'gift' && r.mode === 'id' && r.known) {
          Tray.picture('icons/' + r.id + '.webp');
        }
      }
    }
    if (sound) {
      sound.change(profile);
      if (!sound.muted && sound.ctx) sound.loadRooms?.();
    }
    needRedraw = true;
  }

  function setState(s, immediate = false) {
    if (!s) return;
    const now = performance.now();
    if (!state || immediate || state.active?.seq !== s.active?.seq || state.paused !== s.paused) {
      needRedraw = true;
    } else if (!s.paused && profile && s.active && s.age >= state.age) {
      const forward = Math.min(0.22, Math.max(0, (now - stateAt) / 1000)) * (profile.speed || 1);
      const delta = state.age + forward * (s.active.pace || 1) - s.age;
      if (Math.abs(delta) < 0.05) {
        s.age += delta * 0.7;
        s.time += (state.time + forward - s.time) * 0.7;
      }
    }
    state = s;
    stateAt = now;

    if (s.active) {
      Tray.face(s.active);
      if (s.active.giftPic) Tray.picture(s.active.giftPic);
    }
    for (const lane of ['gift', 'free']) {
      for (const j of s.lanes?.[lane]?.preview?.slice(0, 3) || []) {
        if (j.pic) Tray.picture(j.pic);
      }
    }
    if (profile?.shelf) {
      for (const j of (s.shelf || []).slice(0, 6)) {
        if (j.pic) Tray.picture(j.pic);
      }
    }
    if (s.channel?.pic) Tray.picture(s.channel.pic);

    if (s.next?.[0] && upcomingSeq !== s.next[0].seq) {
      const nextJob = s.next[0];
      upcomingSeq = nextJob.seq;
      const warm = () => {
        if (nextJob.seq === upcomingSeq) Rooms.prepare(nextJob);
      };
      if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 900 });
      else setTimeout(warm, 40);
    }
  }

  function setMuted(muted) {
    if (!sound) return;
    sound.mute(Boolean(muted));
    if (!muted) {
      sound.start();
      sound.ready?.then(() => sound.loadRooms?.());
    }
  }

  function isMuted() {
    return sound ? sound.muted : true;
  }

  return {
    init,
    setProfile,
    setState,
    setMuted,
    isMuted,
    getFps: () => currentFps
  };
})();
