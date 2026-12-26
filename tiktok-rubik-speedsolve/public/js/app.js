'use strict';

(() => {
  const params = new URLSearchParams(location.search);
  const isStageMode = params.get('view') === 'stage' || location.pathname === '/stage' || location.pathname === '/stage.html';

  if (isStageMode) {
    document.body.classList.add('stage-mode');
  }

  // Fit 1080x1920 #game-stage cleanly inside #stage-viewport with exact aspect ratio
  const viewportEl = document.getElementById('stage-viewport');
  const stageEl = document.getElementById('game-stage');
  function fitStage() {
    if (!viewportEl || !stageEl) return;
    const rect = viewportEl.getBoundingClientRect();
    const pad = isStageMode ? 0 : 12;
    const availW = Math.max(100, rect.width - pad);
    const availH = Math.max(100, rect.height - pad);
    const scale = Math.min(availW / 1080, availH / 1920);
    stageEl.style.transform = `scale(${scale})`;
  }
  const ro = new ResizeObserver(fitStage);
  ro.observe(viewportEl);
  window.addEventListener('resize', fitStage);
  fitStage();

  // Initialize 3D StageRunner
  const fpsBadge = document.getElementById('stage-fps-badge');
  StageRunner.init({
    stageMode: isStageMode,
    onFps: (fps, is3d) => {
      if (fpsBadge) {
        fpsBadge.textContent = `${is3d ? '3D WebGL' : '2D'} · ${fps} FPS`;
      }
    }
  });

  // WebSocket client with auto-reconnect
  let ws = null;
  let currentProfile = null;
  let currentTiers = [];
  let customSimAvatar = '';

  function sendWs(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function connectWs() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${location.host}`);

    ws.onmessage = (ev) => {
      let msg = null;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'init':
          currentProfile = msg.profile;
          currentTiers = msg.tiers || [];
          StageRunner.setProfile(currentProfile);
          StageRunner.setState(msg.state, true);
          if (!isStageMode) {
            updateStudioUrl(msg.port);
            syncCockpitProfile(currentProfile);
            renderSimButtons(currentTiers);
            renderTiersEditor(currentTiers);
            syncMeta(msg.stats, msg.record, msg.queues, msg.activity);
            syncTikTokStatus(msg.tiktok);
          }
          break;

        case 'profile':
          currentProfile = msg.profile;
          if (Array.isArray(msg.tiers)) currentTiers = msg.tiers;
          StageRunner.setProfile(currentProfile);
          if (!isStageMode) {
            syncCockpitProfile(currentProfile);
            renderSimButtons(currentTiers);
            renderTiersEditor(currentTiers);
          }
          break;

        case 'state':
          StageRunner.setState(msg.state, Boolean(msg.immediate));
          if (!isStageMode && msg.state) {
            const kpiQueue = document.getElementById('kpi-queue');
            if (kpiQueue) kpiQueue.textContent = String(msg.state.len || 0);
            const btnPause = document.getElementById('btn-toggle-pause');
            if (btnPause) btnPause.textContent = msg.state.paused ? '▶ Tiếp tục' : '⏸ Tạm dừng';
          }
          break;

        case 'meta':
          if (!isStageMode) {
            syncMeta(msg.stats, msg.record, msg.queues, msg.activity);
          }
          break;

        case 'tiktok_status':
          if (!isStageMode) syncTikTokStatus(msg);
          break;

        default:
          break;
      }
    };

    ws.onclose = () => {
      setTimeout(connectWs, 1200);
    };
  }
  connectWs();

  if (isStageMode) return;

  // ==================== STUDIO COCKPIT CONTROLLER ====================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function updateStudioUrl(port) {
    const p = port || location.port || 3895;
    const url = `http://lvh.me:${p}/?view=stage`;
    const input = $('input-studio-url');
    if (input) input.value = url;
  }

  // Build 12 Scenic Worlds + 16 Arena Lighting Tones visual cards using extracted ROOM_PREVIEWS
  function buildSpaceGrids() {
    const worldsGrid = $('worlds-grid');
    const tonesGrid = $('tones-grid');
    const names = window.ROOM_NAMES || [];
    const previews = window.ROOM_PREVIEWS || [];
    if (!worldsGrid || !tonesGrid) return;

    const makeCard = (roomId) => {
      const name = names[roomId] || `Phòng ${roomId + 1}`;
      const img = previews[roomId] || '';
      return `<button type="button" class="room-card" data-room="${roomId}" title="${esc(name)}">
        <img src="${img}" alt="${esc(name)}" loading="lazy" />
        <span>${esc(name)}</span>
      </button>`;
    };

    worldsGrid.innerHTML = Worlds.styles.map(w => makeCard(w.id)).join('');
    tonesGrid.innerHTML = Array.from({ length: 16 }, (_, i) => makeCard(i)).join('');

    document.querySelectorAll('.room-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const roomId = Number(btn.dataset.room);
        sendWs({ type: 'room_pick', roomId });
      });
    });

    // Build 9 visual photo cards for switching 3D hand & accessory styles
    const handsGrid = $('hands-grid');
    if (handsGrid && Array.isArray(Worlds.handCatalog)) {
      handsGrid.innerHTML = Worlds.handCatalog.map(h => `
        <button type="button" class="hand-card" data-coat="${esc(h.id)}" title="${esc(h.name + ' — ' + h.sub)}">
          <img src="${esc(h.img)}" alt="${esc(h.name)}" loading="lazy" />
          <span>${esc(h.name)}</span>
        </button>
      `).join('');
      handsGrid.querySelectorAll('.hand-card').forEach(btn => {
        btn.addEventListener('click', () => {
          pushProfilePatch({ coat: btn.dataset.coat });
        });
      });
    }
  }
  buildSpaceGrids();

  function syncCockpitProfile(p) {
    if (!p) return;
    const names = window.ROOM_NAMES || [];
    const world = Worlds.styles[p.roomId - 16];
    const metaEl = $('active-room-meta');
    if (metaEl) {
      metaEl.textContent = `${names[p.roomId] || 'Không gian'} · ${world?.desc || 'Ánh sáng cổ điển sàn thi đấu'}`;
    }

    document.querySelectorAll('.room-card').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.room) === p.roomId);
    });

    const coatVal = p.coat || 'anhguotzan';
    document.querySelectorAll('.hand-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.coat === coatVal);
    });
    const handItem = (Worlds.handCatalog || []).find(h => h.id === coatVal);
    const handMeta = $('active-hand-meta');
    if (handMeta) {
      handMeta.textContent = handItem ? `${handItem.name} · ${handItem.sub}` : `Tùy chọn: ${coatVal}`;
    }

    const f = Worlds.format(p, world || {});
    const hintEl = $('layout-hint-text');
    if (hintEl) {
      hintEl.textContent = `Bố cục đang dùng: ${f.id + 1} · ${f.name} — ${f.hint}`;
    }

    setVal('sel-frame', String(p.frame ?? -1));
    setVal('sel-coat', coatVal);
    setVal('sel-inset', String(p.inset ?? 0));
    setVal('sel-stand-plan', String(p.standPlan ?? -1));
    setChk('chk-guides', Boolean(p.guides));
    setChk('chk-room-auto', Boolean(p.roomAuto));
    setVal('input-room-minutes', String(p.roomMinutes || 5));
    setChk('chk-room-audio', p.roomAudio !== false);
    setChk('chk-gift-world', p.giftWorld !== false);
    setChk('chk-host-card', p.hostCard !== false);

    setVal('range-speed', String(p.speed ?? 1.0));
    setText('lbl-speed', `${Number(p.speed ?? 1.0).toFixed(2)}x`);
    const fPct = Math.max(60, Math.min(140, Math.round(Number(p.fingerSize ?? 100))));
    setVal('range-finger-size', String(fPct));
    setText('lbl-finger-size', `${fPct}%`);
    setVal('range-volume', String(p.volume ?? 72));
    setText('lbl-vol', `${Math.round(p.volume ?? 72)}%`);
    setVal('range-power-volume', String(p.powerVolume ?? 68));
    setText('lbl-power-vol', `${Math.round(p.powerVolume ?? 68)}%`);

    setChk('chk-auto-demo', p.autoDemo !== false);
    setChk('chk-follow-enabled', p.followEnabled !== false);
    setChk('chk-comment-enabled', p.commentEnabled !== false);
    setChk('chk-board', p.board !== false);
    setChk('chk-shelf', p.shelf !== false);
    setChk('chk-confetti', p.confetti !== false);
    setChk('chk-activity', p.activity !== false);

    setVal('sel-comment-mode', p.commentFilterMode || 'all');
    setVal('sel-stage-lang', p.lang || 'vi');
    if (document.activeElement !== $('input-comment-kws')) setVal('input-comment-kws', p.commentKeywords || '');
    if (document.activeElement !== $('input-brand')) setVal('input-brand', p.brand || 'RUBIK SPEEDSOLVE');
    if (document.activeElement !== $('input-banner')) setVal('input-banner', p.banner || '');
  }

  function setVal(id, val) {
    const el = $(id);
    if (el && el.value !== val) el.value = val;
  }
  function setChk(id, val) {
    const el = $(id);
    if (el) el.checked = Boolean(val);
  }
  function setText(id, txt) {
    const el = $(id);
    if (el) el.textContent = txt;
  }

  function pushProfilePatch(patch) {
    sendWs({ type: 'update_profile', profile: patch });
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = document.getElementById('tab-' + btn.dataset.tab);
      if (pane) pane.classList.add('active');
    });
  });

  // Top bar actions
  const btnAudio = $('btn-admin-audio');
  btnAudio?.addEventListener('click', () => {
    const nextMuted = !StageRunner.isMuted();
    StageRunner.setMuted(nextMuted);
    btnAudio.textContent = nextMuted ? '🔇 Loa Admin: TẮT' : '🔊 Loa Admin: BẬT';
    btnAudio.classList.toggle('primary', !nextMuted);
  });

  $('btn-room-next-top')?.addEventListener('click', () => sendWs({ type: 'room_next' }));
  $('btn-room-next')?.addEventListener('click', () => sendWs({ type: 'room_next' }));
  $('btn-skip-top')?.addEventListener('click', () => sendWs({ type: 'skip_turn' }));
  $('btn-sim-skip')?.addEventListener('click', () => sendWs({ type: 'skip_turn' }));

  // Copy Studio URL
  $('btn-copy-studio')?.addEventListener('click', async () => {
    const val = $('input-studio-url')?.value || `http://lvh.me:${location.port || 3895}/?view=stage`;
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      $('input-studio-url')?.select();
      document.execCommand('copy');
    }
    const btn = $('btn-copy-studio');
    const orig = btn.textContent;
    btn.textContent = '✅ Đã Copy!';
    setTimeout(() => { btn.textContent = orig; }, 1600);
  });

  // TikTok Connect / Disconnect
  $('btn-connect-live')?.addEventListener('click', () => {
    const u = $('input-tiktok-user')?.value.trim();
    sendWs({ type: 'connect_tiktok', username: u });
  });
  $('input-tiktok-user')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('btn-connect-live')?.click();
  });
  $('btn-disconnect-live')?.addEventListener('click', () => {
    sendWs({ type: 'disconnect_tiktok' });
  });

  function syncTikTokStatus(tk) {
    if (!tk) return;
    const badge = $('live-status-badge');
    const errEl = $('live-error-msg');
    const btnConn = $('btn-connect-live');
    const btnDisc = $('btn-disconnect-live');
    if (tk.username && !$('input-tiktok-user').value) {
      $('input-tiktok-user').value = tk.username;
    }

    badge.className = 'status-badge ' + (tk.status || 'disconnected');
    if (tk.status === 'connected') {
      badge.textContent = `LIVE @${tk.username}`;
      btnConn.classList.add('hidden');
      btnDisc.classList.remove('hidden');
    } else if (tk.status === 'connecting') {
      badge.textContent = 'Đang kết nối...';
      btnConn.classList.add('hidden');
      btnDisc.classList.remove('hidden');
    } else if (tk.status === 'error') {
      badge.textContent = 'Lỗi kết nối';
      btnConn.classList.remove('hidden');
      btnDisc.classList.add('hidden');
    } else {
      badge.textContent = 'Chưa kết nối';
      btnConn.classList.remove('hidden');
      btnDisc.classList.add('hidden');
    }

    if (tk.error) {
      errEl.textContent = tk.error;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
  }

  // Space & Control bindings
  $('sel-frame')?.addEventListener('change', (e) => pushProfilePatch({ frame: Number(e.target.value) }));
  $('sel-coat')?.addEventListener('change', (e) => pushProfilePatch({ coat: e.target.value }));
  $('sel-inset')?.addEventListener('change', (e) => pushProfilePatch({ inset: Number(e.target.value) }));
  $('sel-stand-plan')?.addEventListener('change', (e) => pushProfilePatch({ standPlan: Number(e.target.value) }));
  $('chk-guides')?.addEventListener('change', (e) => pushProfilePatch({ guides: e.target.checked }));
  $('chk-room-auto')?.addEventListener('change', (e) => pushProfilePatch({ roomAuto: e.target.checked }));
  $('input-room-minutes')?.addEventListener('change', (e) => pushProfilePatch({ roomMinutes: Math.max(1, Number(e.target.value) || 5) }));
  $('chk-room-audio')?.addEventListener('change', (e) => pushProfilePatch({ roomAudio: e.target.checked }));
  $('chk-gift-world')?.addEventListener('change', (e) => pushProfilePatch({ giftWorld: e.target.checked }));
  $('chk-host-card')?.addEventListener('change', (e) => pushProfilePatch({ hostCard: e.target.checked }));

  $('range-speed')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    setText('lbl-speed', `${v.toFixed(2)}x`);
    pushProfilePatch({ speed: v });
  });
  function applyFingerSizePct(rawPct) {
    const pct = Math.max(60, Math.min(140, Math.round(Number(rawPct) || 100)));
    setVal('range-finger-size', String(pct));
    setText('lbl-finger-size', `${pct}%`);
    if (currentProfile) {
      currentProfile = { ...currentProfile, fingerSize: pct };
      StageRunner.setProfile(currentProfile);
    }
    pushProfilePatch({ fingerSize: pct });
  }
  $('range-finger-size')?.addEventListener('input', (e) => applyFingerSizePct(e.target.value));
  $('btn-finger-dec')?.addEventListener('click', () => applyFingerSizePct((Number($('range-finger-size')?.value) || 100) - 5));
  $('btn-finger-inc')?.addEventListener('click', () => applyFingerSizePct((Number($('range-finger-size')?.value) || 100) + 5));
  $('btn-finger-reset')?.addEventListener('click', () => applyFingerSizePct(100));
  $('range-volume')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    setText('lbl-vol', `${v}%`);
    pushProfilePatch({ volume: v });
  });
  $('range-power-volume')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    setText('lbl-power-vol', `${v}%`);
    pushProfilePatch({ powerVolume: v });
  });

  $('chk-auto-demo')?.addEventListener('change', (e) => pushProfilePatch({ autoDemo: e.target.checked }));
  $('chk-follow-enabled')?.addEventListener('change', (e) => pushProfilePatch({ followEnabled: e.target.checked }));
  $('chk-comment-enabled')?.addEventListener('change', (e) => pushProfilePatch({ commentEnabled: e.target.checked }));
  $('chk-board')?.addEventListener('change', (e) => pushProfilePatch({ board: e.target.checked }));
  $('chk-shelf')?.addEventListener('change', (e) => pushProfilePatch({ shelf: e.target.checked }));
  $('chk-confetti')?.addEventListener('change', (e) => pushProfilePatch({ confetti: e.target.checked }));
  $('chk-activity')?.addEventListener('change', (e) => pushProfilePatch({ activity: e.target.checked }));

  $('sel-comment-mode')?.addEventListener('change', (e) => pushProfilePatch({ commentFilterMode: e.target.value }));
  $('sel-stage-lang')?.addEventListener('change', (e) => pushProfilePatch({ lang: e.target.value }));
  $('input-comment-kws')?.addEventListener('change', (e) => pushProfilePatch({ commentKeywords: e.target.value }));
  $('input-brand')?.addEventListener('change', (e) => pushProfilePatch({ brand: e.target.value.trim() || 'RUBIK SPEEDSOLVE' }));
  $('input-banner')?.addEventListener('change', (e) => pushProfilePatch({ banner: e.target.value.trim() }));

  // Host photo & Sim avatar uploads
  async function uploadDataUrl(file, kind) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const resp = await fetch('/api/upload-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUrl: reader.result, kind })
          });
          const data = await resp.json();
          if (data.ok) resolve(data.url);
          else reject(new Error(data.error || 'Upload failed'));
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  $('file-host-photo')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { await uploadDataUrl(file, 'host'); } catch (err) { console.warn(err); }
  });

  $('file-sim-avatar')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { customSimAvatar = await uploadDataUrl(file, 'sim'); } catch (err) { console.warn(err); }
  });
  $('btn-clear-sim-avatar')?.addEventListener('click', () => {
    customSimAvatar = '';
    const inp = $('file-sim-avatar');
    if (inp) inp.value = '';
  });

  // Danger / Reset actions
  $('btn-toggle-pause')?.addEventListener('click', () => sendWs({ type: 'toggle_pause' }));
  $('btn-reset-best')?.addEventListener('click', () => sendWs({ type: 'reset_best' }));
  $('btn-reset-shelf')?.addEventListener('click', () => sendWs({ type: 'reset_shelf' }));
  $('btn-reset-stats')?.addEventListener('click', () => sendWs({ type: 'reset_stats' }));
  $('btn-clear-queues')?.addEventListener('click', () => sendWs({ type: 'clear_queues' }));

  // Simulator buttons
  function renderSimButtons(tiers) {
    const grid = $('sim-gift-grid');
    if (!grid) return;
    grid.innerHTML = tiers.map(t => {
      const fx = Themes.map[t.effect] || Themes.list[0];
      const iconHtml = t.giftId
        ? `<img src="/icons/${esc(t.giftId)}.webp" alt="${esc(t.viName)}" />`
        : `<div class="icon-fallback">${fx.icon}</div>`;
      return `<button type="button" class="sim-gift-btn" data-tier="${esc(t.id)}" style="border-color:${fx.accent}55">
        ${iconHtml}
        <div class="sim-gift-info">
          <div class="sim-gift-name">${esc(t.viName || t.name)}</div>
          <div class="sim-gift-meta">${t.cubeSize}×${t.cubeSize} · ${t.minCoins} xu · ${esc(fx.name)}</div>
        </div>
      </button>`;
    }).join('');

    grid.querySelectorAll('.sim-gift-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        sendWs({
          type: 'simulate_gift',
          tierId: btn.dataset.tier,
          username: $('sim-username')?.value.trim() || 'Bảo Nam',
          count: Number($('sim-combo')?.value || 1),
          avatarUrl: customSimAvatar,
          instant: true
        });
      });
    });
  }

  $('btn-sim-follow')?.addEventListener('click', () => {
    sendWs({
      type: 'simulate_follow',
      username: $('sim-username')?.value.trim() || 'Fan Mới Follow',
      avatarUrl: customSimAvatar
    });
  });

  $('btn-sim-comment')?.addEventListener('click', () => {
    sendWs({
      type: 'simulate_comment',
      username: $('sim-username')?.value.trim() || 'Viewer Chat',
      comment: 'Me',
      avatarUrl: customSimAvatar
    });
  });

  $('btn-sim-like')?.addEventListener('click', () => {
    sendWs({
      type: 'simulate_like',
      username: $('sim-username')?.value.trim() || 'Fan Thả Tim',
      likeCount: 500,
      avatarUrl: customSimAvatar
    });
  });

  // Tiers editor
  function renderTiersEditor(tiers) {
    const list = $('tiers-editor-list');
    if (!list) return;
    const fxOpts = Themes.list.map(fx => `<option value="${fx.id}">${fx.icon} ${esc(fx.name)}</option>`).join('');
    list.innerHTML = tiers.map((t, idx) => {
      const fx = Themes.map[t.effect] || Themes.list[0];
      const pic = t.giftId
        ? `<img src="/icons/${esc(t.giftId)}.webp" alt="" />`
        : `<div class="tier-emoji">${fx.icon}</div>`;
      return `<div class="tier-row" data-idx="${idx}">
        ${pic}
        <input type="text" class="t-name" value="${esc(t.viName || t.name)}" />
        <input type="number" class="t-size" min="2" max="150" value="${t.cubeSize}" title="Cỡ khối (2..150)" />
        <input type="number" class="t-coins" min="1" max="999999" value="${t.minCoins}" title="Số xu tối thiểu" />
        <select class="t-effect">${fxOpts}</select>
        <label class="tier-toggle" title="Bật/tắt mốc quà">
          <input type="checkbox" class="t-on" ${t.on !== false ? 'checked' : ''} /> Bật
        </label>
      </div>`;
    }).join('');

    list.querySelectorAll('.tier-row').forEach((row, idx) => {
      const sel = row.querySelector('.t-effect');
      if (sel) sel.value = tiers[idx].effect || 'classic';
    });
  }

  $('btn-save-tiers')?.addEventListener('click', () => {
    const rows = document.querySelectorAll('#tiers-editor-list .tier-row');
    const updated = currentTiers.map((t, idx) => {
      const row = rows[idx];
      if (!row) return t;
      return {
        ...t,
        viName: row.querySelector('.t-name')?.value.trim() || t.viName,
        cubeSize: Math.max(2, Math.min(150, Number(row.querySelector('.t-size')?.value) || t.cubeSize)),
        minCoins: Math.max(1, Number(row.querySelector('.t-coins')?.value) || t.minCoins),
        effect: row.querySelector('.t-effect')?.value || t.effect,
        on: Boolean(row.querySelector('.t-on')?.checked)
      };
    });
    sendWs({ type: 'update_tiers', tiers: updated });
    const btn = $('btn-save-tiers');
    const orig = btn.textContent;
    btn.textContent = '✅ Đã Lưu!';
    setTimeout(() => { btn.textContent = orig; }, 1400);
  });

  $('btn-reset-tiers')?.addEventListener('click', () => {
    sendWs({ type: 'reset_tiers' });
  });

  // Meta KPIs, Queue & Activity Log
  function syncMeta(stats, record, queues, activity) {
    if (stats) {
      setText('kpi-solves', String(stats.totalSolves || 0));
      setText('kpi-gifts', `${stats.totalGifts || 0} · ${stats.totalCoins || 0} xu`);
    }
    if (record && record.seconds) {
      setText('kpi-best', `${Number(record.seconds).toFixed(2)}s`);
    } else {
      setText('kpi-best', '–.––');
    }

    if (queues) {
      const combined = [
        ...(queues.gift || []).map(j => ({ ...j, _lane: 'gift' })),
        ...(queues.free || []).map(j => ({ ...j, _lane: j.kind === 'follow' ? 'follow' : 'chat' }))
      ];
      setText('kpi-queue', String(combined.length));
      setText('lbl-queue-total', String(combined.length));
      const qEl = $('cockpit-queue-list');
      if (qEl) {
        if (!combined.length) {
          qEl.innerHTML = '<div class="empty-note">Hàng đợi đang trống (Auto Demo chạy nền)</div>';
        } else {
          qEl.innerHTML = combined.map(j => {
            const label = j._lane === 'gift' ? (j.giftName || 'Quà') : j._lane === 'follow' ? 'Follow' : 'Chat';
            return `<div class="list-item">
              <span><strong>${esc(j.nick)}</strong> · ${j.n}×${j.n}</span>
              <span class="tag ${j._lane}">${esc(label)}</span>
            </div>`;
          }).join('');
        }
      }
    }

    if (Array.isArray(activity)) {
      const logEl = $('cockpit-log-list');
      if (logEl) {
        if (!activity.length) {
          logEl.innerHTML = '<div class="empty-note">Chưa có sự kiện LIVE</div>';
        } else {
          logEl.innerHTML = activity.map(a => {
            const time = a.ts ? new Date(a.ts).toLocaleTimeString('vi-VN', { hour12: false }) : '';
            return `<div class="list-item">
              <span><strong>${esc(a.nick)}</strong>: ${esc(a.text)}${a.count > 1 ? ` ×${a.count}` : ''}</span>
              <span class="tag ${esc(a.kind || 'chat')}">${esc(time)}</span>
            </div>`;
          }).join('');
        }
      }
    }
  }
})();
