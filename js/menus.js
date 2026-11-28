'use strict';
/* ===== Main Menu Sub-Screens: Blueprint Hangar, Tech Unlock Tree, Credits & Callsign Modal (extends HUD) ===== */
Object.assign(HUD, {
  /* ---- Mini Wireframe Jet SVG Helper (used in Tech Tree nodes) ---- */
  miniJetSVG(gKey) {
    const g = GLYPHS[gKey] || GLYPHS.arrow;
    let lines = '';
    for (let i = 0; i < g.length; i += 6) {
      const x0 = (50 + g[i] * 18.5).toFixed(1),     y0 = (53 - g[i + 2] * 18.5).toFixed(1);
      const x1 = (50 + g[i + 3] * 18.5).toFixed(1), y1 = (53 - g[i + 5] * 18.5).toFixed(1);
      lines += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
    }
    return `<svg viewBox="0 0 100 100" class="tt-jet-svg">${lines}</svg>`;
  },

  /* ---- Blueprint Hangar Submenu (Main Menu ONLY): 12 Aircraft + Broken Leader Lines + Unlock Awareness ---- */
  stepAircraft(dir) {
    if (GAME.state !== 'menu') return;
    const curId = this.hangarViewId || GAME.aircraft.id;
    const curIdx = Math.max(0, AIRCRAFT.findIndex(a => a.id === curId));
    const next = AIRCRAFT[(curIdx + dir + AIRCRAFT.length) % AIRCRAFT.length];
    this.selectHangarAircraft(next.id);
  },

  selectHangarAircraft(id) {
    this.hangarViewId = id;
    if (PROGRESSION.isAcUnlocked(id)) {
      GAME.setAircraft(id);
    } else {
      this.hangarSlot = 0;
      this.syncHangarUI();
    }
  },

  buildHangarSubmenu() {
    const modal = document.createElement('div');
    modal.id = 'hangarModal';
    modal.className = 'ctrl-modal';

    const rosterHtml = TECH_TREE.acBranches.map(br => `
      <div class="h-roster-grp">${br.title}</div>
      ${br.nodes.map(n => {
        const a = AIRCRAFT_BY_ID[n.id];
        if (!a) return '';
        return `
          <button class="h-ac-item" data-ac="${a.id}">
            <span class="h-ac-ico">${this.miniJetSVG(a.glyph)}</span>
            <span class="h-ac-q" aria-hidden="true">?</span>
            <span class="h-ac-info">
              <b>${a.name.split(' ')[0]}</b>
              <small>${a.engines}Д · ${a.slots}С</small>
            </span>
            <span class="h-ac-eq" title="Выбран для вылета">★</span>
          </button>
        `;
      }).join('')}
    `).join('');

    modal.innerHTML = `
      <div class="ctrl-card hangar-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">АНГАР ЭСКАДРИЛЬИ И СХЕМА ПОДВЕСОВ</div>
            <h2>АНГАР · ${AIRCRAFT.length} САМОЛЁТОВ И ПОДВЕСЫ</h2>
          </div>
          <div class="h-head-btns">
            <button class="hud-btn h-tree-jump" id="hangarBtnTree">★ ПРОКАЧКА</button>
            <button class="hud-btn ctrl-back" id="hangarBtnBack">← В МЕНЮ</button>
          </div>
        </div>

        <div class="h-workspace">
          <aside class="h-roster" id="hRoster">
            <div class="h-roster-head">
              <span class="h-roster-title">АВИАПАРК <b id="hRosterCnt">1/${AIRCRAFT.length}</b></span>
              <div class="h-roster-nav">
                <button class="h-rnav-btn" id="hPrevAc" title="Предыдущий (↑ / ←)">▲</button>
                <button class="h-rnav-btn" id="hNextAc" title="Следующий (↓ / →)">▼</button>
              </div>
            </div>
            <div class="h-roster-list" id="hTabs">${rosterHtml}</div>
          </aside>

          <div class="h-main">
            <div class="h-mode-bar" id="hModeBar">
              <button class="h-mode-btn active" data-hmode="weap" id="hModeWeap">⚔ ВООРУЖЕНИЕ · 3/3</button>
              <button class="h-mode-btn is-tuning" data-hmode="tuning" id="hModeTuning">⚙ ТЮНИНГ БОРТА · 0/3</button>
            </div>

            <div class="h-stage" id="hStage">
              <canvas class="h-3d-canvas" id="h3dCanvas"></canvas>
              <div class="h-stage-slots" id="hStageSlots"></div>
              <div class="h-3d-bar" id="h3dBar">
                <button class="h3d-btn active" data-hview="iso" title="Ракурс 3/4">3/4</button>
                <button class="h3d-btn" data-hview="belly" title="Осмотр пилонов и отсеков снизу">НИЗ</button>
                <button class="h3d-btn" data-hview="top" title="Чертёж сверху">ВЕРХ</button>
                <button class="h3d-btn" data-hview="side" title="Профиль сбоку">БОК</button>
                <button class="h3d-btn h3d-spin active" id="h3dAuto" title="Автовращение модели">↻</button>
              </div>
              <div class="h-3d-zoom" id="h3dZoom">
                <span class="h3d-hint">ЛКМ · ВРАЩЕНИЕ</span>
                <button class="h3d-btn" id="h3dOut" title="Отдалить">−</button>
                <button class="h3d-btn" id="h3dIn" title="Приблизить">+</button>
              </div>
              <div class="h-lock-bar" id="hLockBar"></div>
              <div class="h-test-toast" id="hTestToast"></div>
            </div>

            <div class="h-spec-bar">
              <div class="h-spec-info">
                <div class="h-spec-title">
                  <strong id="hAcName">MIRAGE 2000-5</strong>
                  <span class="h-spec-meta" id="hAcMeta">1 ДВИГ. · 1 ПОДВЕС · HP 88</span>
                </div>
                <p id="hAcDesc"></p>
              </div>
              <div class="h-spec-bars" id="hAcBars"></div>
            </div>
          </div>
        </div>

        <div id="hWeapSection">
          <div class="ctrl-sec hangar-bay-head">
            <span id="hangarBayTitle">ВЫБОР ВООРУЖЕНИЯ ДЛЯ СЛОТА [1]</span>
            <div class="h-bay-btns">
              <button class="hud-btn hangar-def-btn hangar-clear-btn" id="hangarSlotClear">✕ СНЯТЬ СЛОТ</button>
              <button class="hud-btn hangar-def-btn hangar-clear-btn" id="hangarWeapClearAll">✕ СНЯТЬ ВСЁ</button>
              <button class="hud-btn hangar-def-btn" id="hangarDefLoad">↺ СТАНДАРТ</button>
            </div>
          </div>
          <div class="h-weap-tree" id="hWeapGrid"></div>
        </div>

        <div id="hModSection" style="display:none">
          <div class="ctrl-sec hangar-bay-head">
            <span id="hangarModTitle">⚙ ПАССИВНЫЙ ТЮНИНГ БОРТА · ЯЧЕЙКА [I] ИЗ 3</span>
            <div class="h-bay-btns">
              <button class="hud-btn hangar-def-btn hangar-clear-btn" id="hangarModClear">✕ ОЧИСТИТЬ ЯЧЕЙКУ</button>
              <button class="hud-btn hangar-def-btn hangar-clear-btn" id="hangarModClearAll">✕ СНЯТЬ ВСЁ</button>
            </div>
          </div>
          <div class="hangar-spw-grid h-mod-grid" id="hModGrid"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.hangar = {
      modal, back: q('hangarBtnBack'), treeBtn: q('hangarBtnTree'), prev: q('hPrevAc'), next: q('hNextAc'),
      tabs: Array.from(modal.querySelectorAll('.h-ac-item')), rosterCnt: q('hRosterCnt'), rosterList: q('hTabs'),
      modeBar: q('hModeBar'), modeWeap: q('hModeWeap'), modeTuning: q('hModeTuning'),
      stage: q('hStage'), canvas3d: q('h3dCanvas'), stageSlots: q('hStageSlots'),
      bar3d: q('h3dBar'), zoom3d: q('h3dZoom'), autoBtn: q('h3dAuto'),
      viewBtns: Array.from(modal.querySelectorAll('[data-hview]')),
      lockBar: q('hLockBar'), testToast: q('hTestToast'),
      acName: q('hAcName'), acMeta: q('hAcMeta'), acDesc: q('hAcDesc'), acBars: q('hAcBars'),
      weapSec: q('hWeapSection'), bayTitle: q('hangarBayTitle'),
      slotClear: q('hangarSlotClear'), weapClearAll: q('hangarWeapClearAll'), defLoad: q('hangarDefLoad'), weapGrid: q('hWeapGrid'),
      modSec: q('hModSection'), modTitle: q('hangarModTitle'),
      modClear: q('hangarModClear'), modClearAll: q('hangarModClearAll'), modGrid: q('hModGrid')
    };

    const getCurHangarAc = () => {
      const viewId = (this.hangarViewId && AIRCRAFT_BY_ID[this.hangarViewId]) ? this.hangarViewId : GAME.aircraft.id;
      return AIRCRAFT_BY_ID[viewId] || GAME.aircraft;
    };

    for (const btn of this.hangar.tabs) {
      btn.onclick = () => { SFX.click(); this.selectHangarAircraft(btn.dataset.ac); };
    }
    this.hangar.modeWeap.onclick = () => {
      if (this.hangarMode === 'weap') return;
      SFX.click(); this.hangarMode = 'weap'; this.syncHangarUI();
    };
    this.hangar.modeTuning.onclick = () => {
      if (this.hangarMode === 'tuning') return;
      SFX.click(); this.hangarMode = 'tuning'; this.syncHangarUI();
    };
    this.hangar.prev.onclick = () => { SFX.click(); this.stepAircraft(-1); };
    this.hangar.next.onclick = () => { SFX.click(); this.stepAircraft(1); };
    this.hangar.slotClear.onclick = () => {
      SFX.click();
      const ac = getCurHangarAc();
      if (PROGRESSION.isAcUnlocked(ac.id)) GAME.setSlotWeapon(this.hangarSlot, null, ac);
    };
    this.hangar.weapClearAll.onclick = () => {
      SFX.click();
      const ac = getCurHangarAc();
      if (PROGRESSION.isAcUnlocked(ac.id)) GAME.clearAllWeapons(ac);
    };
    this.hangar.defLoad.onclick = () => {
      SFX.click();
      const ac = getCurHangarAc();
      if (PROGRESSION.isAcUnlocked(ac.id)) GAME.resetDefaultLoadout(ac);
    };
    this.hangar.modClear.onclick = () => {
      SFX.click();
      const ac = getCurHangarAc();
      if (PROGRESSION.isAcUnlocked(ac.id)) GAME.setTuningSlot(this.hangarModSlot, null, ac);
    };
    this.hangar.modClearAll.onclick = () => {
      SFX.click();
      const ac = getCurHangarAc();
      if (PROGRESSION.isAcUnlocked(ac.id)) GAME.clearAllTuning(ac);
    };
    this.hangar.treeBtn.onclick = () => { SFX.click(); this.openTechTree(); };
    this.hangar.back.onclick = () => { SFX.click(); this.closeHangar(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeHangar(); } };

    this.initHangar3D();
  },

  initHangar3D() {
    const cv = this.hangar.canvas3d;
    if (!cv) return;
    const h3 = this.hangar3d = {
      ctx: cv.getContext('2d'),
      yaw: 2.42, pitch: 0.42, zoom: 1.0,
      tYaw: 2.42, tPitch: 0.42, tZoom: 1.0,
      velYaw: 0, velPitch: 0,
      autoSpin: true, view: 'iso',
      dragging: false, moved: false,
      lastX: 0, lastY: 0, downX: 0, downY: 0,
      hoverSlot: -1, canvasHover: -1,
      raf: 0, lastMs: 0,
      ac: null, loadout: [], tuning: [null, null, null], mode: 'weap', unlocked: true, revealed: true,
      slotPts: [],
      colTmp: new THREE.Color()
    };

    const PRESETS = {
      iso:   { yaw: 2.42,  pitch: 0.42,  auto: true },
      belly: { yaw: 2.52,  pitch: -0.48, auto: false },
      top:   { yaw: 0.00,  pitch: 1.48,  auto: false },
      side:  { yaw: -1.57, pitch: 0.08,  auto: false }
    };
    const syncBar = () => {
      for (const b of this.hangar.viewBtns) b.classList.toggle('active', b.dataset.hview === h3.view);
      if (this.hangar.autoBtn) this.hangar.autoBtn.classList.toggle('active', !!h3.autoSpin);
    };
    const setView = (v) => {
      const pr = PRESETS[v] || PRESETS.iso;
      h3.view = v;
      // Shortest angular turn to target yaw
      const dY = Math.atan2(Math.sin(pr.yaw - h3.yaw), Math.cos(pr.yaw - h3.yaw));
      h3.tYaw = h3.yaw + dY;
      h3.tPitch = pr.pitch;
      h3.velYaw = 0; h3.velPitch = 0;
      h3.autoSpin = pr.auto;
      syncBar();
    };
    this._setHangar3DView = setView;

    for (const b of this.hangar.viewBtns) {
      b.onclick = () => { SFX.click(); setView(b.dataset.hview); };
    }
    if (this.hangar.autoBtn) {
      this.hangar.autoBtn.onclick = () => {
        SFX.click();
        h3.autoSpin = !h3.autoSpin;
        if (h3.autoSpin) { h3.velYaw = 0; h3.velPitch = 0; }
        syncBar();
      };
    }
    const zOut = document.getElementById('h3dOut'), zIn = document.getElementById('h3dIn');
    if (zOut) zOut.onclick = () => { SFX.click(); h3.tZoom = clamp(h3.tZoom - 0.14, 0.72, 1.55); };
    if (zIn)  zIn.onclick  = () => { SFX.click(); h3.tZoom = clamp(h3.tZoom + 0.14, 0.72, 1.55); };

    const toVirtual = (e) => {
      const r = cv.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * 720,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * 356
      };
    };
    const pickPylon = (vx, vy) => {
      if (!h3.revealed || !h3.slotPts.length) return -1;
      let best = -1, bestD2 = 28 * 28;
      for (let i = 0; i < h3.slotPts.length; i++) {
        const pt = h3.slotPts[i];
        if (!pt) continue;
        const dx = vx - pt.x, dy = vy - pt.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
      return best;
    };

    cv.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !h3.revealed) return;
      h3.dragging = true; h3.moved = false;
      h3.downX = h3.lastX = e.clientX;
      h3.downY = h3.lastY = e.clientY;
      h3.velYaw = 0; h3.velPitch = 0;
      cv.classList.add('dragging');
      if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
    });

    cv.addEventListener('pointermove', e => {
      if (h3.dragging) {
        const dx = e.clientX - h3.lastX, dy = e.clientY - h3.lastY;
        h3.lastX = e.clientX; h3.lastY = e.clientY;
        if (!h3.moved && Math.hypot(e.clientX - h3.downX, e.clientY - h3.downY) > 4) {
          h3.moved = true;
          h3.autoSpin = false;
          h3.view = 'custom';
          syncBar();
        }
        if (h3.moved) {
          const k = 0.0085 / Math.max(0.6, this.uiScale || 1);
          h3.tYaw += dx * k;
          h3.tPitch = clamp(h3.tPitch + dy * k, -1.25, 1.52);
          h3.velYaw = dx * k * 14;
          h3.velPitch = dy * k * 10;
        }
        return;
      }
      const v = toVirtual(e);
      const hit = pickPylon(v.x, v.y);
      if (hit !== h3.canvasHover) {
        h3.canvasHover = hit;
        cv.style.cursor = hit >= 0 ? 'pointer' : 'grab';
        this.syncHangSlotHoverClasses();
      }
    });

    const endDrag = (e) => {
      if (!h3.dragging) return;
      const wasMoved = h3.moved;
      h3.dragging = false; h3.moved = false;
      cv.classList.remove('dragging');
      if (cv.releasePointerCapture && e && e.pointerId != null) {
        try { cv.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      if (!wasMoved && e) {
        const v = toVirtual(e);
        const hit = pickPylon(v.x, v.y);
        if (hit >= 0) {
          SFX.click();
          if (h3.mode === 'tuning') this.hangarModSlot = hit;
          else this.hangarSlot = hit;
          this.syncHangarUI();
        }
      }
    };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('pointerleave', () => {
      if (!h3.dragging && h3.canvasHover !== -1) {
        h3.canvasHover = -1;
        cv.style.cursor = 'grab';
        this.syncHangSlotHoverClasses();
      }
    });
    cv.addEventListener('dblclick', () => {
      if (!h3.revealed) return;
      SFX.click();
      h3.tZoom = 1.0;
      setView('iso');
    });
  },

  startHangar3D() {
    const h3 = this.hangar3d;
    if (!h3 || h3.raf) return;
    h3.lastMs = performance.now();
    const tick = (ms) => {
      if (!this.hangarOpen) { h3.raf = 0; return; }
      const dt = clamp((ms - h3.lastMs) / 1000, 0, 0.05);
      h3.lastMs = ms;
      this.drawHangar3D(dt);
      h3.raf = requestAnimationFrame(tick);
    };
    h3.raf = requestAnimationFrame(tick);
  },

  stopHangar3D() {
    const h3 = this.hangar3d;
    if (h3 && h3.raf) {
      cancelAnimationFrame(h3.raf);
      h3.raf = 0;
    }
  },

  syncHangSlotHoverClasses() {
    const slotsEl = this.hangar && this.hangar.stageSlots;
    const h3 = this.hangar3d;
    if (!slotsEl || !h3) return;
    const hov = h3.hoverSlot >= 0 ? h3.hoverSlot : h3.canvasHover;
    for (const btn of slotsEl.querySelectorAll('.h-bp-slot')) {
      btn.classList.toggle('hov3d', +btn.dataset.slot === hov);
    }
  },

  openHangar() {
    if (GAME.state !== 'menu') return;
    this.hangarOpen = true;
    this.hangarViewId = GAME.aircraft.id;
    GAME.openSettingsDrawer(false);
    this.closeControls(true);
    this.closeTechTree(true);
    this.closeCredits(true);
    this.closeGuide(true);
    this.closeEncy(true);
    this.closeCallsign(true);
    this.syncHangarUI();
    if (this.hangar.modal) this.hangar.modal.classList.add('on');
    if (this.menu.root) this.menu.root.classList.add('hide');
    this.startHangar3D();
  },

  closeHangar(silent) {
    if (!this.hangarOpen) return;
    this.hangarOpen = false;
    this.stopHangar3D();
    if (this.hangar.modal) this.hangar.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
    }
  },

  setHangHover(idx) {
    if (this.hangar3d) {
      this.hangar3d.hoverSlot = idx;
      this.syncHangSlotHoverClasses();
    }
  },

  showHangarTestToast(msg) {
    const els = [this.hangar && this.hangar.testToast, this.tree && this.tree.testToast].filter(Boolean);
    if (!els.length) return;
    for (const el of els) { el.textContent = msg; el.classList.add('on'); }
    clearTimeout(this._testToastTimer);
    this._testToastTimer = setTimeout(() => { for (const el of els) el.classList.remove('on'); }, 3600);
  },

  renderHangarBlueprint(ac, loadout, tuningArr, acUnlocked, acRevealed) {
    const slotsEl = this.hangar.stageSlots;
    const h3 = this.hangar3d;
    if (!slotsEl) return;

    const mode = this.hangarMode === 'tuning' ? 'tuning' : 'weap';
    if (h3) {
      h3.ac = ac;
      h3.loadout = loadout ? loadout.slice() : [];
      h3.tuning = tuningArr ? tuningArr.slice() : [null, null, null];
      h3.mode = mode;
      h3.unlocked = !!acUnlocked;
      h3.revealed = !!acRevealed;
      h3.hoverSlot = -1;
      h3.canvasHover = -1;
    }
    if (this.hangar.bar3d)  this.hangar.bar3d.style.display  = acRevealed ? '' : 'none';
    if (this.hangar.zoom3d) this.hangar.zoom3d.style.display = acRevealed ? '' : 'none';

    const W = 720, H = 356;

    // Unrevealed (mystery) aircraft: hide silhouette, gun & hardpoints completely behind '?' + big padlock!
    if (!acRevealed) {
      if (h3) h3.slotPts = [];
      slotsEl.innerHTML = `
        <div class="h-stage-lock is-mystery">
          <svg viewBox="0 0 64 64" class="hsl-svg">
            <path class="cl-shackle" d="M22 26 V18 a10 10 0 0 1 20 0 V26"/>
            <rect class="cl-body" x="14" y="26" width="36" height="28" rx="4"/>
            <text x="32" y="47" text-anchor="middle" class="cl-q">?</text>
          </svg>
          <div class="hsl-title">ЗАСЕКРЕЧЕННЫЙ БОРТ · ???</div>
          <div class="hsl-sub">ОТКРОЙТЕ ПРЕДЫДУЩИЙ САМОЛЁТ В ВЕТКЕ ПРОКАЧКИ</div>
        </div>
      `;
      if (h3) this.drawHangar3D(0);
      return;
    }

    const ANCHORS = {
      tl: { ax: 184, ay: 68,  side: 'left' },
      ml: { ax: 184, ay: 152, side: 'left' },
      bl: { ax: 184, ay: 234, side: 'left' },
      tr: { ax: 536, ay: 68,  side: 'right' },
      mr: { ax: 536, ay: 152, side: 'right' },
      br: { ax: 536, ay: 234, side: 'right' },
      bc: { ax: 360, ay: 286, side: 'bottom' }
    };

    let slotsHtml = '';

    if (mode === 'tuning') {
      const tArr = tuningArr || [null, null, null];
      for (let i = 0; i < TUNING_SLOTS.length; i++) {
        const ts = TUNING_SLOTS[i];
        const anc = ANCHORS[ts.pos];
        const mid = tArr[i];
        const mod = mid ? (TUNING_BY_ID[mid] || null) : null;
        const isAct = i === this.hangarModSlot;
        const leftPct = (anc.ax / W * 100).toFixed(3);
        const topPct  = (anc.ay / H * 100).toFixed(3);
        const sideCls = anc.side === 'left' ? 'side-l' : anc.side === 'right' ? 'side-r' : 'side-b';
        slotsHtml += `
          <button class="h-bp-slot is-tuning ${sideCls}${isAct ? ' active' : ''}${!mod ? ' is-empty' : ''}${acUnlocked ? '' : ' preview-lock'}" data-slot="${i}" style="left:${leftPct}%;top:${topPct}%">
            <div class="hbs-top">
              <span class="hbs-num">[${ts.roman}]</span>
              <span class="hbs-pos">${ts.zone}</span>
              <span class="hbs-trig">${mod ? mod.short : '---'}</span>
            </div>
            <div class="hbs-body">
              ${modIconSVG(mod ? mod.icon : 'empty')}
              <strong>${mod ? mod.name : 'ПУСТО'}</strong>
            </div>
          </button>
        `;
      }
    } else {
      const hps = ac.hardpoints || [];
      for (let i = 0; i < ac.slots; i++) {
        const hp = hps[i] || { m: [0, -0.3], pos: 'bc', name: `ПИЛОН ${i + 1}` };
        const anc = ANCHORS[hp.pos] || ANCHORS.bc;
        const isAct = i === this.hangarSlot;
        const wid = loadout[i];
        const w = wid ? (WEAPON_BY_ID[wid] || null) : null;
        const isBomb = !!(w && w.cat === 'bomb');

        const leftPct = (anc.ax / W * 100).toFixed(3);
        const topPct  = (anc.ay / H * 100).toFixed(3);
        const sideCls = anc.side === 'left' ? 'side-l' : anc.side === 'right' ? 'side-r' : 'side-b';
        const triggerLbl = !w ? '---' : isBomb ? 'ПРОБЕЛ' : 'ПКМ';
        slotsHtml += `
          <button class="h-bp-slot ${sideCls}${isAct ? ' active' : ''}${isBomb ? ' bomb' : ''}${!w ? ' is-empty' : ''}${acUnlocked ? '' : ' preview-lock'}" data-slot="${i}" style="left:${leftPct}%;top:${topPct}%">
            <div class="hbs-top">
              <span class="hbs-num">[${i + 1}]</span>
              <span class="hbs-pos">${hp.name}</span>
              <span class="hbs-trig">${triggerLbl}</span>
            </div>
            <div class="hbs-body">
              ${weaponIconSVG(w ? w.icon : 'empty')}
              <strong>${w ? w.name : 'ПУСТО'}</strong>
            </div>
          </button>
        `;
      }
    }

    // Full-stage prominent padlock watermark when viewing a revealed-but-locked aircraft
    if (!acUnlocked) {
      const canBuy = PROGRESSION.canUnlockAc(ac.id);
      const shackle = canBuy
        ? '<path class="cl-shackle" d="M22 25 V17 a10 10 0 0 1 19 -3"/>'
        : '<path class="cl-shackle" d="M22 26 V18 a10 10 0 0 1 20 0 V26"/>';
      slotsHtml += `
        <div class="h-stage-lock${canBuy ? ' is-avail' : ''}">
          <svg viewBox="0 0 64 64" class="hsl-svg">
            ${shackle}
            <rect class="cl-body" x="14" y="26" width="36" height="28" rx="4"/>
            <circle class="cl-key" cx="32" cy="39" r="3.4"/>
            <path class="cl-key" d="M32 42.2 L32 48.5"/>
          </svg>
        </div>
      `;
    }

    slotsEl.innerHTML = slotsHtml;

    for (const btn of slotsEl.querySelectorAll('.h-bp-slot')) {
      const idx = +btn.dataset.slot;
      btn.onclick = () => {
        SFX.click();
        if (mode === 'tuning') this.hangarModSlot = idx;
        else this.hangarSlot = idx;
        this.syncHangarUI();
      };
      btn.onmouseenter = () => this.setHangHover(idx);
      btn.onmouseleave = () => this.setHangHover(-1);
    }
    if (h3) this.drawHangar3D(0);
  },

  /* ---- Interactive 3D Hangar Viewport Renderer (Rotating Wireframe Model + 3D Pylons/Stores + Live Leader Lines) ---- */
  drawHangar3D(dt) {
    const h3 = this.hangar3d;
    const cv = this.hangar && this.hangar.canvas3d;
    if (!h3 || !h3.ctx || !cv) return;

    const W = 720, H = 356, CX = 360, CY = 154;
    const rect = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rw = Math.max(360, Math.round((rect.width || W) * dpr));
    const rh = Math.max(178, Math.round((rect.height || H) * dpr));
    if (cv.width !== rw || cv.height !== rh) {
      cv.width = rw; cv.height = rh;
    }

    // Update smooth turntable inertia & auto-rotation
    if (dt > 0) {
      if (!h3.dragging) {
        if (h3.autoSpin && h3.revealed) {
          h3.tYaw += dt * 0.32;
        } else if (Math.abs(h3.velYaw) > 0.002 || Math.abs(h3.velPitch) > 0.002) {
          h3.tYaw += h3.velYaw * dt;
          h3.tPitch = clamp(h3.tPitch + h3.velPitch * dt, -1.25, 1.52);
          const damp = Math.exp(-dt * 5.8);
          h3.velYaw *= damp;
          h3.velPitch *= damp;
        }
      }
      const k = Math.min(1, dt * 13);
      h3.yaw   += (h3.tYaw   - h3.yaw)   * k;
      h3.pitch += (h3.tPitch - h3.pitch) * k;
      h3.zoom  += (h3.tZoom  - h3.zoom)  * k;
    }

    const ctx = h3.ctx;
    ctx.save();
    ctx.setTransform(rw / W, 0, 0, rh / H, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const hr = Math.round(PAL.hud.r * 255), hg = Math.round(PAL.hud.g * 255), hb = Math.round(PAL.hud.b * 255);
    const hudHex = CFG.colors.hud;
    const amberHex = CFG.colors.flare;
    const allyHex = CFG.colors.ally;
    const rgbaHud = a => `rgba(${hr},${hg},${hb},${a.toFixed(3)})`;

    // Subtle CAD blueprint backdrop grid
    ctx.strokeStyle = rgbaHud(0.065);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 40; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 36; y < H; y += 36) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    const ac = h3.ac || GAME.aircraft;
    const modelScale = ac && ac.id === 'b2' ? 0.86 : ac && ac.id === 'a10' ? 0.94 : 1.04;
    const cyA = Math.cos(h3.yaw), syA = Math.sin(h3.yaw);
    const cpA = Math.cos(h3.pitch), spA = Math.sin(h3.pitch);
    const camD = 9.5, fov = 495 * h3.zoom;

    const proj = (x, y, z) => {
      const sx = x * modelScale, sy = y * modelScale, sz = z * modelScale;
      const rx = sx * cyA + sz * syA;
      const rz = -sx * syA + sz * cyA;
      const camX = rx;
      const camY = sy * cpA + rz * spA;
      const depth = sy * spA - rz * cpA;
      const k = fov / Math.max(2.2, camD - depth);
      return { x: CX + camX * k, y: CY - camY * k, d: depth, k };
    };

    const drawSeg = (x0, y0, z0, x1, y1, z1) => {
      const a = proj(x0, y0, z0), b = proj(x1, y1, z1);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    };

    // 1. Holographic 3D Turntable Platform beneath the aircraft
    const pedY = -0.82;
    const pedRings = [1.18, 1.98, 2.52];
    ctx.save();
    for (let rIdx = 0; rIdx < pedRings.length; rIdx++) {
      const rad = pedRings[rIdx], segs = 40;
      ctx.strokeStyle = rgbaHud(rIdx === 1 ? 0.22 : 0.13);
      ctx.lineWidth = rIdx === 1 ? 1.15 : 0.9;
      ctx.setLineDash(rIdx === 2 ? [4, 5] : []);
      ctx.beginPath();
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * TAU;
        const p = proj(Math.cos(a) * rad, pedY, Math.sin(a) * rad);
        if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Turntable crosshairs & 30-degree compass ticks
    ctx.strokeStyle = rgbaHud(0.16);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    drawSeg(-2.52, pedY, 0, 2.52, pedY, 0);
    drawSeg(0, pedY, -2.52, 0, pedY, 2.52);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      drawSeg(ca * 2.34, pedY, sa * 2.34, ca * 2.52, pedY, sa * 2.52);
    }
    ctx.stroke();
    ctx.restore();

    // Unrevealed mystery aircraft: draw rotating holographic cage & stop
    if (!h3.revealed || !ac) {
      ctx.strokeStyle = rgbaHud(0.32);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const rM = 1.05;
      drawSeg(-rM, 0, 0, 0, rM, 0); drawSeg(rM, 0, 0, 0, rM, 0);
      drawSeg(0, 0, -rM, 0, rM, 0); drawSeg(0, 0, rM, 0, rM, 0);
      drawSeg(-rM, 0, 0, 0, -rM, 0); drawSeg(rM, 0, 0, 0, -rM, 0);
      drawSeg(0, 0, -rM, 0, -rM, 0); drawSeg(0, 0, rM, 0, -rM, 0);
      drawSeg(-rM, 0, 0, 0, 0, rM); drawSeg(0, 0, rM, rM, 0, 0);
      drawSeg(rM, 0, 0, 0, 0, -rM); drawSeg(0, 0, -rM, -rM, 0, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0075);
    const dimMul = h3.unlocked ? 1.0 : 0.42;

    // 2. 3D Aircraft Wireframe (depth-shaded in 2 clean passes: far edges dimmer, near edges razor-sharp)
    const gJet = GLYPHS[ac.glyph] || GLYPHS.arrow;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgbaHud(0.38 * dimMul);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i < gJet.length; i += 6) {
      const a = proj(gJet[i], gJet[i + 1], gJet[i + 2]);
      const b = proj(gJet[i + 3], gJet[i + 4], gJet[i + 5]);
      if ((a.d + b.d) * 0.5 < 0) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    }
    ctx.stroke();

    ctx.strokeStyle = rgbaHud(0.92 * dimMul);
    ctx.lineWidth = 1.5;
    ctx.shadowColor = rgbaHud(0.55 * dimMul);
    ctx.shadowBlur = 5;
    ctx.beginPath();
    for (let i = 0; i < gJet.length; i += 6) {
      const a = proj(gJet[i], gJet[i + 1], gJet[i + 2]);
      const b = proj(gJet[i + 3], gJet[i + 4], gJet[i + 5]);
      if ((a.d + b.d) * 0.5 >= 0) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 3D Engine Exhaust Nozzle Rings
    const nZ = -(ac.nozzleZ || 2.7) / 2.2;
    const nY = (ac.nozzleY || 0) / 2.2;
    const nX = (ac.nozzleX || 0.48) / 2.2;
    const nSides = ac.engines === 1 ? [0] : [-1, 1];
    const nRad = ac.engines === 1 ? 0.16 : 0.125;
    ctx.strokeStyle = amberHex;
    ctx.globalAlpha = 0.78 * dimMul;
    ctx.lineWidth = 1.3;
    for (const s of nSides) {
      const cxN = s * nX;
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * TAU;
        const p = proj(cxN + Math.cos(a) * nRad, nY + Math.sin(a) * nRad, nZ);
        if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 3. 3D Pylons, Recessed Stealth Bays & Actual 3D Weapon Store Models (STORE_GLYPHS)
    const ANCHORS = {
      tl: { ax: 184, ay: 68,  side: 'left' },
      ml: { ax: 184, ay: 152, side: 'left' },
      bl: { ax: 184, ay: 234, side: 'left' },
      tr: { ax: 536, ay: 68,  side: 'right' },
      mr: { ax: 536, ay: 152, side: 'right' },
      br: { ax: 536, ay: 234, side: 'right' },
      bc: { ax: 360, ay: 286, side: 'bottom' }
    };

    const hps = ac.hardpoints || [];
    const isTuningMode = h3.mode === 'tuning';
    const hovIdx = h3.hoverSlot >= 0 ? h3.hoverSlot : h3.canvasHover;
    const actIdx = isTuningMode ? this.hangarModSlot : this.hangarSlot;
    const hasStoreGlyphs = typeof STORE_GLYPHS !== 'undefined';
    const hasStoreColor = typeof storeColor === 'function';
    const colorToCss = (c, al) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${al.toFixed(3)})`;

    const drawStore3D = (glyphArr, ox, oy, oz, scL) => {
      if (!glyphArr) return;
      for (let j = 0; j < glyphArr.length; j += 6) {
        drawSeg(
          ox + glyphArr[j] * scL,     oy + glyphArr[j + 1] * scL, oz + glyphArr[j + 2] * scL,
          ox + glyphArr[j + 3] * scL, oy + glyphArr[j + 4] * scL, oz + glyphArr[j + 5] * scL
        );
      }
    };

    h3.slotPts = [];
    // Draw inactive pylons first, then hovered, then active on top so highlights never get buried
    const order = [];
    for (let i = 0; i < ac.slots; i++) order.push(i);
    if (!isTuningMode) {
      order.sort((a, b) => {
        const ra = a === actIdx ? 2 : a === hovIdx ? 1 : 0;
        const rb = b === actIdx ? 2 : b === hovIdx ? 1 : 0;
        return ra - rb;
      });
    }

    for (const i of order) {
      const hp = hps[i] || { m: [0, -0.3], pos: 'bc', name: `ПИЛОН ${i + 1}` };
      const anc = ANCHORS[hp.pos] || ANCHORS.bc;
      const wid = h3.loadout[i];
      const w = wid ? (WEAPON_BY_ID[wid] || null) : null;
      const isBomb = !!(w && w.cat === 'bomb');
      const isAct = !isTuningMode && i === actIdx;
      const isHov = !isTuningMode && i === hovIdx;
      const isHi = isAct || isHov;
      const storeDim = isTuningMode ? 0.52 : 1.0;

      const isBay = !!(hp.name && hp.name.includes('ОТСЕК'));
      const isCenter = !isBay && Math.abs(hp.m[0]) < 0.08;
      const mx = hp.m[0], mz = hp.m[1];
      const topY = isBay ? -0.10 : isCenter ? -0.15 : -0.02;
      const railY = isBay ? -0.20 : isCenter ? -0.32 : -0.22;
      const storeY = isBay ? -0.26 : isCenter ? -0.40 : -0.30;
      const stScale = isBay ? 0.78 : 0.98;

      const pMount = proj(mx, storeY, mz);
      if (!isTuningMode) h3.slotPts[i] = pMount;

      const hiCol = isBomb ? amberHex : (isAct ? '#ffffff' : hudHex);

      // 3a. Pylon strut or recessed stealth bay doors
      ctx.save();
      ctx.strokeStyle = isHi ? hiCol : rgbaHud(0.55 * dimMul);
      ctx.lineWidth = isHi ? 1.85 : 1.05;
      if (isHi) { ctx.shadowColor = isBomb ? amberHex : hudHex; ctx.shadowBlur = 7; }
      ctx.beginPath();
      if (isBay) {
        const bw = 0.24, bl = 0.42;
        const doorOpen = isHi ? 1.0 : 0.55;
        const doorDrop = 0.06 + doorOpen * 0.16;
        const doorOut  = 0.04 + doorOpen * 0.08;
        drawSeg(mx - bw, topY, mz + bl, mx + bw, topY, mz + bl);
        drawSeg(mx - bw, topY, mz - bl, mx + bw, topY, mz - bl);
        for (const s of [-1, 1]) {
          const hx = mx + s * bw, ex = mx + s * (bw + doorOut), ey = topY - doorDrop;
          drawSeg(hx, topY, mz + bl, hx, topY, mz - bl);
          drawSeg(ex, ey, mz + bl, ex, ey, mz - bl);
          drawSeg(hx, topY, mz + bl, ex, ey, mz + bl);
          drawSeg(hx, topY, mz - bl, ex, ey, mz - bl);
        }
      } else {
        const pl = 0.28;
        drawSeg(mx, topY, mz + pl * 0.9, mx, railY, mz + pl * 0.65);
        drawSeg(mx, topY, mz - pl * 0.9, mx, railY, mz - pl * 0.85);
        drawSeg(mx, railY, mz + pl, mx, railY, mz - pl);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3b. Fixed hardware rack + actual 3D store glyph (or empty pylon outline)
      if (wid && hasStoreGlyphs && STORE_GLYPHS[wid]) {
        const fixedG = wid === 'rktl' ? STORE_GLYPHS.rktl_pod : wid === 'mk82' ? STORE_GLYPHS.mk82_rack : wid === 'aam4' ? STORE_GLYPHS.aam4_rack : null;
        if (fixedG) {
          ctx.strokeStyle = isHi ? hiCol : rgbaHud(0.68 * dimMul);
          ctx.lineWidth = isHi ? 1.45 : 1.0;
          ctx.beginPath();
          drawStore3D(fixedG, mx, storeY, mz, stScale);
          ctx.stroke();
        }
        let stCss = isBomb ? amberHex : allyHex;
        if (hasStoreColor) {
          storeColor(wid, h3.colTmp);
          if (isAct) h3.colTmp.lerp(PAL.white, 0.35 + pulse * 0.20);
          else if (isHov) h3.colTmp.lerp(PAL.white, 0.25);
          stCss = colorToCss(h3.colTmp, (isHi ? 1.0 : 0.84) * dimMul * storeDim);
        }
        ctx.strokeStyle = stCss;
        ctx.lineWidth = isAct ? 2.2 : isHov ? 1.85 : 1.3;
        if (isHi) {
          ctx.shadowColor = isBomb ? amberHex : (wid === 'tls' ? allyHex : hudHex);
          ctx.shadowBlur = isAct ? (9 + pulse * 5) : 6;
        }
        ctx.beginPath();
        drawStore3D(STORE_GLYPHS[wid], mx, storeY, mz, stScale);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (isHi) {
        // Dashed empty mount outline so player sees the selected empty hardpoint clearly
        ctx.strokeStyle = rgbaHud(0.75 * dimMul);
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        drawSeg(mx, storeY, mz + 0.36, mx, storeY, mz - 0.36);
        drawSeg(mx - 0.12, storeY, mz, mx + 0.12, storeY, mz);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 3c. Pulsing holographic reticle ring around highlighted pylon & store
      if (isHi) {
        const ringR = (isAct ? 14.5 : 11.5) + (isAct ? pulse * 3.0 : 0);
        ctx.strokeStyle = isBomb ? amberHex : '#ffffff';
        ctx.lineWidth = isAct ? 1.7 : 1.3;
        ctx.beginPath();
        ctx.arc(pMount.x, pMount.y, ringR, 0, TAU);
        ctx.stroke();
        // 4 short tactical corner ticks around active pylon ring
        if (isAct) {
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI * 0.5 + Math.PI * 0.25;
            const ca = Math.cos(a), sa = Math.sin(a);
            ctx.moveTo(pMount.x + ca * (ringR - 3), pMount.y + sa * (ringR - 3));
            ctx.lineTo(pMount.x + ca * (ringR + 5), pMount.y + sa * (ringR + 5));
          }
          ctx.stroke();
        }
      }

      // 3d. Dynamic broken leader line from projected 3D pylon -> anchored slot box (Weapons mode only)
      if (!isTuningMode) {
        const ax = anc.ax, ay = anc.ay;
        const pmx = pMount.x, pmy = pMount.y;
        let pts;
        if (anc.side === 'left') {
          const elbowX = Math.min(pmx - 16, Math.max(ax + 16, lerp(ax, pmx, 0.42)));
          pts = [[pmx, pmy], [elbowX, ay], [ax, ay]];
        } else if (anc.side === 'right') {
          const elbowX = Math.max(pmx + 16, Math.min(ax - 16, lerp(ax, pmx, 0.42)));
          pts = [[pmx, pmy], [elbowX, ay], [ax, ay]];
        } else {
          const midY = Math.max(pmy + 18, ay - 22);
          pts = [[pmx, pmy], [pmx, midY], [ax, midY], [ax, ay]];
        }

        const drawPoly = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.stroke();
        };

        if (isHi) {
          ctx.strokeStyle = isBomb ? 'rgba(255,230,160,0.28)' : rgbaHud(0.24);
          ctx.lineWidth = 5;
          drawPoly();
        }
        ctx.strokeStyle = isHi ? (isBomb ? amberHex : hudHex) : rgbaHud(0.42 * dimMul);
        ctx.lineWidth = isHi ? 2.0 : 1.2;
        drawPoly();

        // Mount point dot + slot terminal dot
        ctx.fillStyle = isAct ? (isBomb ? amberHex : '#ffffff') : rgbaHud(0.85 * dimMul);
        ctx.beginPath(); ctx.arc(pmx, pmy, isAct ? 3.2 : 2.3, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ax, ay, 2.6, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 3e. Tuning Mode: 3D Internal Subsystem Nodes (Airframe / Engine / Avionics) + Live Leader Lines to 3 Tuning Cells!
    if (isTuningMode) {
      const tArr = h3.tuning || [null, null, null];
      const nodeCoords = [
        [0, 0.14, 0.22],             // Cell I [def]: Airframe / Hull & Pilot
        [0, nY, nZ * 0.86],          // Cell II [eng]: Engine / Exhaust & Actuators
        [0, 0.06, 1.15]              // Cell III [wpn]: Nose Avionics / Seeker / Gun
      ];
      const tOrder = [0, 1, 2].sort((a, b) => {
        const ra = a === actIdx ? 2 : a === hovIdx ? 1 : 0;
        const rb = b === actIdx ? 2 : b === hovIdx ? 1 : 0;
        return ra - rb;
      });
      for (const i of tOrder) {
        const ts = TUNING_SLOTS[i];
        const anc = ANCHORS[ts.pos];
        const mid = tArr[i];
        const mod = mid ? (TUNING_BY_ID[mid] || null) : null;
        const isAct = i === actIdx;
        const isHov = i === hovIdx;
        const isHi = isAct || isHov;
        const [nx, ny, nz] = nodeCoords[i];
        const pNode = proj(nx, ny, nz);
        h3.slotPts[i] = pNode;

        ctx.save();
        // 3D wireframe octahedron / subsystem beacon inside the aircraft
        const nRad3 = isAct ? 0.22 : (mod ? 0.17 : 0.13);
        ctx.strokeStyle = isHi ? amberHex : (mod ? 'rgba(255,230,160,0.68)' : rgbaHud(0.45 * dimMul));
        ctx.lineWidth = isAct ? 1.85 : 1.15;
        if (isHi) { ctx.shadowColor = amberHex; ctx.shadowBlur = isAct ? (9 + pulse * 5) : 6; }
        ctx.beginPath();
        drawSeg(nx - nRad3, ny, nz, nx, ny + nRad3, nz);
        drawSeg(nx + nRad3, ny, nz, nx, ny + nRad3, nz);
        drawSeg(nx, ny, nz - nRad3, nx, ny + nRad3, nz);
        drawSeg(nx, ny, nz + nRad3, nx, ny + nRad3, nz);
        drawSeg(nx - nRad3, ny, nz, nx, ny - nRad3, nz);
        drawSeg(nx + nRad3, ny, nz, nx, ny - nRad3, nz);
        drawSeg(nx, ny, nz - nRad3, nx, ny - nRad3, nz);
        drawSeg(nx, ny, nz + nRad3, nx, ny - nRad3, nz);
        drawSeg(nx - nRad3, ny, nz, nx, ny, nz + nRad3);
        drawSeg(nx, ny, nz + nRad3, nx + nRad3, ny, nz);
        drawSeg(nx + nRad3, ny, nz, nx, ny, nz - nRad3);
        drawSeg(nx, ny, nz - nRad3, nx - nRad3, ny, nz);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Pulsing tactical reticle ring around active/hovered subsystem node
        if (isHi) {
          const ringR = (isAct ? 14.5 : 11.5) + (isAct ? pulse * 3.0 : 0);
          ctx.strokeStyle = isAct ? '#ffffff' : amberHex;
          ctx.lineWidth = isAct ? 1.7 : 1.3;
          ctx.beginPath(); ctx.arc(pNode.x, pNode.y, ringR, 0, TAU); ctx.stroke();
          if (isAct) {
            ctx.beginPath();
            for (let k = 0; k < 4; k++) {
              const a = k * Math.PI * 0.5 + Math.PI * 0.25;
              const ca = Math.cos(a), sa = Math.sin(a);
              ctx.moveTo(pNode.x + ca * (ringR - 3), pNode.y + sa * (ringR - 3));
              ctx.lineTo(pNode.x + ca * (ringR + 5), pNode.y + sa * (ringR + 5));
            }
            ctx.stroke();
          }
        }

        // Dynamic broken leader line to Tuning Cell card
        const ax = anc.ax, ay = anc.ay;
        const pmx = pNode.x, pmy = pNode.y;
        let pts;
        if (anc.side === 'left') {
          const elbowX = Math.min(pmx - 16, Math.max(ax + 16, lerp(ax, pmx, 0.42)));
          pts = [[pmx, pmy], [elbowX, ay], [ax, ay]];
        } else if (anc.side === 'right') {
          const elbowX = Math.max(pmx + 16, Math.min(ax - 16, lerp(ax, pmx, 0.42)));
          pts = [[pmx, pmy], [elbowX, ay], [ax, ay]];
        } else {
          const midY = Math.max(pmy + 18, ay - 22);
          pts = [[pmx, pmy], [pmx, midY], [ax, midY], [ax, ay]];
        }
        const drawPoly = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.stroke();
        };
        if (isHi) {
          ctx.strokeStyle = 'rgba(255,230,160,0.30)';
          ctx.lineWidth = 5;
          drawPoly();
        }
        ctx.strokeStyle = isHi ? amberHex : (mod ? 'rgba(255,230,160,0.52)' : rgbaHud(0.42 * dimMul));
        ctx.lineWidth = isHi ? 2.0 : 1.2;
        drawPoly();

        ctx.fillStyle = isAct ? '#ffffff' : (mod ? amberHex : rgbaHud(0.85 * dimMul));
        ctx.beginPath(); ctx.arc(pmx, pmy, isAct ? 3.2 : 2.3, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ax, ay, 2.6, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    // 4. Top Cannon Caption (cleanly hidden if top lockBar is active)
    if (h3.unlocked) {
      const effGun3d = +(ac.gun.dmg * GAME.getTuningBonuses(ac).gunDmgMul).toFixed(2);
      const gunLbl = `ЛКМ · ${ac.gun.name} · УРОН ${effGun3d}`;
      const shownGun = (typeof I18N !== 'undefined' && I18N.lang !== 'ru') ? I18N.tr(gunLbl) : gunLbl;
      ctx.fillStyle = rgbaHud(0.78);
      ctx.font = '700 10px "Bahnschrift", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(shownGun, CX, 9);
    }

    ctx.restore();
  },

  syncHangarUI() {
    if (!this.hangar.modal) return;
    const viewId = (this.hangarViewId && AIRCRAFT_BY_ID[this.hangarViewId]) ? this.hangarViewId : GAME.aircraft.id;
    const ac = AIRCRAFT_BY_ID[viewId] || GAME.aircraft;
    const acUnlocked = PROGRESSION.isAcUnlocked(ac.id);
    const acRevealed = PROGRESSION.isAcRevealed(ac.id);
    const l = GAME.getLoadoutFor(ac);
    const tArr = GAME.getTuningFor(ac);
    if (this.hangarSlot >= ac.slots) this.hangarSlot = 0;
    const isTuning = this.hangarMode === 'tuning';

    if (this.hangar.treeBtn) {
      this.hangar.treeBtn.textContent = `★ ПРОКАЧКА (${PROGRESSION.sp} ОЧК.)`;
    }
    if (this.hangar.modeWeap && this.hangar.modeTuning) {
      const eqW = l.filter(Boolean).length;
      const eqT = tArr.filter(Boolean).length;
      this.hangar.modeWeap.textContent = acRevealed ? `⚔ ВООРУЖЕНИЕ · ${eqW}/${ac.slots}` : '⚔ ВООРУЖЕНИЕ · ???';
      this.hangar.modeTuning.textContent = acRevealed ? `⚙ ТЮНИНГ БОРТА · ${eqT}/3` : '⚙ ТЮНИНГ БОРТА · ???';
      this.hangar.modeWeap.classList.toggle('active', !isTuning);
      this.hangar.modeTuning.classList.toggle('active', isTuning);
    }
    if (this.hangar.weapSec) this.hangar.weapSec.style.display = isTuning ? 'none' : '';
    if (this.hangar.modSec)  this.hangar.modSec.style.display  = isTuning ? '' : 'none';

    // 1. Left Ace Combat aircraft roster (3 Tech Tree branches, live silhouette/status & auto-scroll)
    if (this.hangar.rosterCnt) {
      this.hangar.rosterCnt.textContent = `${PROGRESSION.unlockedAc.length}/${AIRCRAFT.length}`;
    }
    let activeRosterBtn = null;
    for (const b of this.hangar.tabs) {
      const id = b.dataset.ac;
      const unl = PROGRESSION.isAcUnlocked(id);
      const rev = PROGRESSION.isAcRevealed(id);
      const canBuy = !unl && rev && PROGRESSION.canUnlockAc(id);
      const a = AIRCRAFT_BY_ID[id];
      const isAct = id === ac.id;
      if (isAct) activeRosterBtn = b;
      b.classList.toggle('active', isAct);
      b.classList.toggle('equipped', id === GAME.aircraft.id);
      b.classList.toggle('locked', !unl);
      b.classList.toggle('avail', canBuy);
      b.classList.toggle('mystery', !rev);
      const bold = b.querySelector('b');
      const small = b.querySelector('small');
      if (bold && a) bold.textContent = rev ? a.name : '???';
      if (small && a) {
        if (unl) {
          const eqW = GAME.getLoadoutFor(a).filter(Boolean).length;
          small.textContent = `${a.engines}Д · ${eqW}/${a.slots}С`;
        } else if (rev) {
          const cost = AC_NODE[id] ? AC_NODE[id].cost : 0;
          small.textContent = canBuy ? `★ ${cost} ОЧК.` : `🔒 ${cost} ОЧК.`;
        } else {
          small.textContent = '🔒 ???';
        }
      }
    }
    if (activeRosterBtn && this.hangarOpen && activeRosterBtn.scrollIntoView) {
      activeRosterBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    // 2. Blueprint SVG + surrounding slots + lock bar if viewing a locked aircraft
    this.renderHangarBlueprint(ac, l, tArr, acUnlocked, acRevealed);

    if (this.hangar.lockBar) {
      if (acUnlocked) {
        this.hangar.lockBar.classList.remove('on');
        this.hangar.lockBar.innerHTML = '';
      } else if (!acRevealed) {
        const node = AC_NODE[ac.id];
        const reqAc = node && node.req ? AIRCRAFT_BY_ID[node.req] : null;
        const reqVis = node && node.req && PROGRESSION.isAcRevealed(node.req);
        const hint = reqVis && reqAc ? `ОТКРОЙТЕ ${reqAc.name}` : 'ОТКРОЙТЕ ПРЕДЫДУЩИЙ САМОЛЁТ В ВЕТКЕ';
        this.hangar.lockBar.classList.add('on');
        this.hangar.lockBar.innerHTML = `
          <span>🔒 ЗАСЕКРЕЧЕНО · ${hint}</span>
          <button class="hud-btn" id="hGoTreeBtn">★ В ДРЕВО ПРОКАЧКИ</button>
        `;
        document.getElementById('hGoTreeBtn').onclick = () => { SFX.click(); this.openTechTree(); };
      } else {
        const node = AC_NODE[ac.id];
        const canBuy = PROGRESSION.canUnlockAc(ac.id);
        this.hangar.lockBar.classList.add('on');
        if (canBuy) {
          this.hangar.lockBar.innerHTML = `
            <span>🔒 ${ac.name} НЕ ОТКРЫТ</span>
            <button class="hud-btn h-unlock-now" id="hUnlockAcBtn">★ ОТКРЫТЬ ЗА ${node.cost} ОЧК. (ЕСТЬ ${PROGRESSION.sp})</button>
          `;
          document.getElementById('hUnlockAcBtn').onclick = () => {
            if (PROGRESSION.unlockAc(ac.id)) {
              GAME.setAircraft(ac.id);
              this.syncTechTreeUI();
            }
          };
        } else {
          this.hangar.lockBar.innerHTML = `
            <span>🔒 НУЖНО ${node ? node.cost : 0} ОЧК. (У ТЕБЯ ${PROGRESSION.sp})</span>
            <button class="hud-btn" id="hGoTreeBtn">★ В ДРЕВО ПРОКАЧКИ</button>
          `;
          document.getElementById('hGoTreeBtn').onclick = () => { SFX.click(); this.openTechTree(); };
        }
      }
    }

    // 3. Aircraft specs bar (masked if mystery!)
    if (!acRevealed) {
      this.hangar.acName.textContent = '??? · ЗАСЕКРЕЧЕННЫЙ САМОЛЁТ';
      this.hangar.acMeta.textContent = 'ДАННЫЕ СКРЫТЫ · ОТКРОЙТЕ СОСЕДА В ДРЕВЕ ПРОКАЧКИ';
      this.hangar.acDesc.textContent = 'Характеристики, внешний вид и доступные подвесы этого самолёта раскроются после покупки предыдущей модели в ветке.';
      this.hangar.acBars.innerHTML = `
        <div><span>СКОРОСТЬ</span><i><b style="width:0%"></b></i><em>???</em></div>
        <div><span>МАНЁВР</span><i><b style="width:0%"></b></i><em>???</em></div>
        <div><span>БРОНЯ</span><i><b style="width:0%"></b></i><em>???</em></div>
        <div><span>ШТОПОР</span><i><b style="width:0%"></b></i><em>???</em></div>
      `;
      if (this.hangar.bayTitle) this.hangar.bayTitle.textContent = 'ВООРУЖЕНИЕ ЗАСЕКРЕЧЕНО';
      if (this.hangar.slotClear) this.hangar.slotClear.style.display = 'none';
      if (this.hangar.weapClearAll) this.hangar.weapClearAll.style.display = 'none';
      if (this.hangar.defLoad) this.hangar.defLoad.style.display = 'none';
      this.hangar.weapGrid.innerHTML = `<div class="h-myst-bay">🔒 СПИСОК ПОДВЕСОВ СКРЫТ — СНАЧАЛА ОТКРОЙТЕ ПРЕДЫДУЩИЙ САМОЛЁТ В ВЕТКЕ ПРОКАЧКИ</div>`;
      if (this.hangar.modTitle) this.hangar.modTitle.textContent = '⚙ ТЮНИНГ ЗАСЕКРЕЧЕН';
      if (this.hangar.modGrid) this.hangar.modGrid.innerHTML = `<div class="h-myst-bay">🔒 ЯЧЕЙКИ ТЮНИНГА СТАНУТ ДОСТУПНЫ ПОСЛЕ ОТКРЫТИЯ БОРТА</div>`;
      if (this.hangar.modClear) this.hangar.modClear.style.display = 'none';
      if (this.hangar.modClearAll) this.hangar.modClearAll.style.display = 'none';
      return;
    }

    const tb = GAME.getTuningBonuses(ac);
    const effHp = Math.round(ac.hp * tb.hpMul);
    const hpBonusTxt = effHp > ac.hp ? ` (+${effHp - ac.hp})` : '';
    const effGun = +(ac.gun.dmg * tb.gunDmgMul).toFixed(2);
    const baseKmh = GAME.getMaxSpeedKmh(ac, null);
    const effKmh  = GAME.getMaxSpeedKmh(ac, tb);
    const spdBoosted = effKmh > baseKmh + 5;
    const spdBar = clamp(Math.round(effKmh / (AC_REF_MAX.kmh || 2450) * 100), 8, 100);
    const agiBar = Math.min(100, Math.round(ac.bars.agi * tb.agiMul));
    const armBar = clamp(Math.round(effHp / (AC_REF_MAX.hp || 185) * 100), 10, 100);
    const stbBar = Math.min(100, Math.round(ac.bars.stb * tb.spinMul));

    this.hangar.acName.textContent = ac.name;
    this.hangar.acMeta.textContent = `${ac.engines === 1 ? '1 ДВИГ.' : '2 ДВИГ.'} · ${slotsLabel(ac.slots)} · ${effKmh} КМ/Ч · HP ${effHp}${hpBonusTxt} · ПУШКА ${effGun}`;
    this.hangar.acDesc.textContent = ac.desc;
    this.hangar.acBars.innerHTML = `
      <div><span>СКОРОСТЬ</span><i><b style="width:${spdBar}%"${spdBoosted ? ' class="boosted"' : ''}></b></i><em${spdBoosted ? ' class="boosted"' : ''}>${effKmh} км/ч</em></div>
      <div><span>МАНЁВР</span><i><b style="width:${agiBar}%"${agiBar > ac.bars.agi ? ' class="boosted"' : ''}></b></i><em${agiBar > ac.bars.agi ? ' class="boosted"' : ''}>${agiBar}%</em></div>
      <div><span>БРОНЯ</span><i><b style="width:${armBar}%"${effHp > ac.hp ? ' class="boosted"' : ''}></b></i><em${effHp > ac.hp ? ' class="boosted"' : ''}>${effHp} HP</em></div>
      <div><span>ШТОПОР</span><i><b style="width:${stbBar}%"${stbBar > ac.bars.stb ? ' class="boosted"' : ''}></b></i><em${stbBar > ac.bars.stb ? ' class="boosted"' : ''}>${stbBar}%</em></div>
    `;

    // 4. Armory weapon tree (fixed 3 Tech Tree branches, Tier I -> IV top-to-bottom; never shuffles across aircraft)
    const hp = (ac.hardpoints && ac.hardpoints[this.hangarSlot]) ? ac.hardpoints[this.hangarSlot] : { name: `ПИЛОН ${this.hangarSlot + 1}` };
    if (this.hangar.bayTitle) {
      this.hangar.bayTitle.textContent = acUnlocked
        ? `СЛОТ [${this.hangarSlot + 1}] · ${hp.name} — ВЫБЕРИ ВООРУЖЕНИЕ`
        : `ПРЕДПРОСМОТР ВООРУЖЕНИЯ ${ac.name} (ОТКРОЙ САМОЛЁТ ДЛЯ ОСНАЩЕНИЯ)`;
    }
    const hasAnyWeap = l.some(Boolean);
    if (this.hangar.slotClear) this.hangar.slotClear.style.display = (acUnlocked && !!l[this.hangarSlot]) ? '' : 'none';
    if (this.hangar.weapClearAll) this.hangar.weapClearAll.style.display = (acUnlocked && hasAnyWeap) ? '' : 'none';
    if (this.hangar.defLoad) this.hangar.defLoad.style.display = (acUnlocked && PROGRESSION.unlockedWeap.length > 0) ? '' : 'none';

    const equipped = l[this.hangarSlot];
    const catTag = c => c === 'msl' ? 'ПКМ · ЗАХВАТ' : c === 'bomb' ? 'ПРОБЕЛ · СБРОС' : 'ПКМ · СПЕЦ';
    const tierNums = ['I', 'II', 'III', 'IV'];

    const renderWeapCard = (wNode, tierIdx) => {
      const w = WEAPON_BY_ID[wNode.id];
      if (!w) return '';
      const allowed = ac.allowed.includes(w.id);
      const wUnl = PROGRESSION.isWeapUnlocked(w.id);
      const wRev = PROGRESSION.isWeapRevealed(w.id);
      const canBuyW = allowed && !wUnl && PROGRESSION.canUnlockWeap(w.id);
      const isAct = acUnlocked && allowed && wUnl && w.id === equipped;
      const tLbl = tierNums[tierIdx] || String(tierIdx + 1);
      const tierBadge = `<span class="h-tier-pill t-${tierIdx + 1}">${tLbl}</span>`;

      // Mystery hidden weapon: stays in its fixed Tech Tree tier position without spoiling name/stats!
      if (!wRev) {
        const reqW = wNode.req ? WEAPON_BY_ID[wNode.req] : null;
        const reqVis = wNode.req && PROGRESSION.isWeapRevealed(wNode.req);
        const pill = !allowed ? 'НЕ ПОДХОДИТ' : (reqVis && reqW ? `НУЖЕН ${reqW.name}` : 'ЗАСЕКРЕЧЕНО');
        return `
          <button class="hangar-spw-btn locked mystery" data-weap="${w.id}">
            <div class="hangar-w-top">
              ${tierBadge}
              ${weaponIconSVG('mystery')}
              <strong>???</strong>
              <span class="ctrl-mode-tag">???</span>
            </div>
            <div class="hangar-spw-sub">ЗАСЕКРЕЧЕННЫЙ МОДУЛЬ</div>
            <p>Откройте предыдущий модуль в ветке прокачки, чтобы увидеть характеристики.</p>
            ${cardLockOverlay('mystery', pill)}
          </button>
        `;
      }

      let tagText = catTag(w.cat);
      let extraCls = '';
      let lockHtml = '';
      if (!allowed) {
        tagText = 'НЕ ПОДХОДИТ';
        extraCls = ' locked incompat';
        lockHtml = cardLockOverlay('incompat', 'НЕ ПОДХОДИТ');
      } else if (!wUnl) {
        if (canBuyW) {
          tagText = `★ ${wNode.cost} ОЧК.`;
          extraCls = ' unlockable';
          lockHtml = cardLockOverlay('available', `★ ОТКРЫТЬ · ${wNode.cost} ОЧК.`);
        } else {
          tagText = `${wNode.cost} ОЧК.`;
          extraCls = ' locked';
          lockHtml = cardLockOverlay('locked', `НУЖНО ${wNode.cost} ОЧК.`);
        }
      } else if (!acUnlocked) {
        extraCls = ' locked';
        lockHtml = cardLockOverlay('locked', 'ОТКРОЙТЕ САМОЛЁТ');
      }

      return `
        <button class="hangar-spw-btn${isAct ? ' active' : ''}${extraCls}" data-weap="${w.id}">
          <div class="hangar-w-top">
            ${tierBadge}
            ${weaponIconSVG(w.icon)}
            <strong>${w.name}</strong>
            <span class="ctrl-mode-tag">${tagText}</span>
          </div>
          <div class="hangar-spw-sub">${w.title} · <b>УРОН ${weaponDmgLabel(w)}</b> · КД ${(w.cd * tb.weapCdMul).toFixed(1)}с</div>
          <p>${w.desc}</p>
          ${lockHtml}
        </button>
      `;
    };

    // Fixed 3-column Tech Tree layout (A2A | Bombs | Strike & Specials), Tier I -> IV top-to-bottom!
    this.hangar.weapGrid.innerHTML = TECH_TREE.weapBranches.map(col => `
      <div class="h-weap-col">
        <div class="h-weap-col-title">${col.title}</div>
        ${col.nodes.map((n, idx) => `
          ${idx > 0 ? '<div class="h-weap-conn" aria-hidden="true">▼</div>' : ''}
          ${renderWeapCard(n, idx)}
        `).join('')}
      </div>
    `).join('');

    for (const btn of this.hangar.weapGrid.querySelectorAll('.hangar-spw-btn')) {
      btn.onclick = () => {
        const wid = btn.dataset.weap;
        if (!ac.allowed.includes(wid)) return;
        if (!PROGRESSION.isWeapUnlocked(wid)) {
          if (PROGRESSION.canUnlockWeap(wid)) {
            PROGRESSION.unlockWeap(wid);
            if (acUnlocked) GAME.setSlotWeapon(this.hangarSlot, wid, ac);
            this.syncHangarUI();
            this.syncTechTreeUI();
            this.updateMenu();
            this.syncWeaponBar();
          } else {
            SFX.click();
            this.openTechTree('weap');
          }
          return;
        }
        if (!acUnlocked) return;
        SFX.click();
        GAME.setSlotWeapon(this.hangarSlot, wid, ac);
      };
    }

    // 5. Passive Tuning: Dedicated 3-card Branch Grid for the selected slot (exact Tech Tree order!)
    if (this.hangar.modGrid) {
      const slotMeta = TUNING_SLOTS[this.hangarModSlot] || TUNING_SLOTS[0];
      if (this.hangar.modTitle) {
        this.hangar.modTitle.textContent = acUnlocked
          ? `⚙ ЯЧЕЙКА [${slotMeta.roman}] · ${slotMeta.branch} — ВЫБЕРИ МОДИФИКАЦИЮ`
          : `⚙ ЯЧЕЙКА [${slotMeta.roman}] · ${slotMeta.branch} (ОТКРОЙТЕ САМОЛЁТ ДЛЯ УСТАНОВКИ)`;
      }
      if (this.hangar.modClear) {
        this.hangar.modClear.style.display = (acUnlocked && !!tArr[this.hangarModSlot]) ? '' : 'none';
      }
      if (this.hangar.modClearAll) {
        this.hangar.modClearAll.style.display = (acUnlocked && tArr.some(Boolean)) ? '' : 'none';
      }

      const eqMod = tArr[this.hangarModSlot];
      const branch = TECH_TREE.modBranches[this.hangarModSlot];
      const slotMods = branch
        ? branch.nodes.map(n => TUNING_BY_ID[n.id]).filter(Boolean)
        : TUNING_MODS.filter(m => m.cat === slotMeta.cat);

      const modTierNums = ['I', 'II', 'III', 'IV'];
      this.hangar.modGrid.innerHTML = slotMods.map((m, mIdx) => {
        const mUnl = PROGRESSION.isModUnlocked(m.id);
        const mRev = PROGRESSION.isModRevealed(m.id);
        const canBuyM = !mUnl && PROGRESSION.canUnlockMod(m.id);
        const inThisSlot = acUnlocked && mUnl && m.id === eqMod;
        const mTierBadge = `<span class="h-tier-pill t-${mIdx + 1}">${modTierNums[mIdx] || String(mIdx + 1)}</span>`;

        if (!mRev) {
          const reqM = m.req ? TUNING_BY_ID[m.req] : null;
          const pill = reqM && PROGRESSION.isModRevealed(m.req) ? `НУЖЕН ${reqM.short}` : 'ЗАСЕКРЕЧЕНО';
          return `
            <button class="hangar-spw-btn locked mystery" data-mod="${m.id}">
              <div class="hangar-w-top">
                ${mTierBadge}
                ${modIconSVG('mystery')}
                <strong>???</strong>
                <span class="ctrl-mode-tag">???</span>
              </div>
              <div class="hangar-spw-sub">ЗАСЕКРЕЧЕННЫЙ ТЮНИНГ</div>
              <p>Откройте предыдущую модификацию за очки прокачки.</p>
              ${cardLockOverlay('mystery', pill)}
            </button>
          `;
        }

        let tagTxt = m.tag;
        let extraCls = '';
        let lockHtml = '';
        if (!mUnl) {
          if (canBuyM) {
            tagTxt = `★ ${m.cost} ОЧК.`;
            extraCls = ' unlockable';
            lockHtml = cardLockOverlay('available', `★ ОТКРЫТЬ · ${m.cost} ОЧК.`);
          } else {
            tagTxt = `${m.cost} ОЧК.`;
            extraCls = ' locked';
            lockHtml = cardLockOverlay('locked', `НУЖНО ${m.cost} ОЧК.`);
          }
        } else if (!acUnlocked) {
          extraCls = ' locked';
          lockHtml = cardLockOverlay('locked', 'ОТКРОЙТЕ САМОЛЁТ');
        }

        return `
          <button class="hangar-spw-btn${inThisSlot ? ' active' : ''}${extraCls}" data-mod="${m.id}">
            <div class="hangar-w-top">
              ${mTierBadge}
              ${modIconSVG(m.icon)}
              <strong>${m.name}</strong>
              <span class="ctrl-mode-tag">${tagTxt}</span>
            </div>
            <div class="hangar-spw-sub"><b>${m.tag}</b></div>
            <p>${m.desc}</p>
            ${lockHtml}
          </button>
        `;
      }).join('');

      for (const mb of this.hangar.modGrid.querySelectorAll('.hangar-spw-btn[data-mod]')) {
        mb.onclick = () => {
          const mid = mb.dataset.mod;
          if (!PROGRESSION.isModUnlocked(mid)) {
            if (PROGRESSION.canUnlockMod(mid)) {
              PROGRESSION.unlockMod(mid);
              if (acUnlocked) GAME.setTuningSlot(this.hangarModSlot, mid, ac);
              this.syncHangarUI();
              this.syncTechTreeUI();
              this.updateMenu();
            } else {
              SFX.click();
              this.openTechTree('mod');
            }
            return;
          }
          if (!acUnlocked) return;
          SFX.click();
          GAME.setTuningSlot(this.hangarModSlot, mid, ac);
        };
      }
    }
  },

  /* ===== Interactive Tech Unlock Tree Modal (Aircraft Tree + Weapons Tree + Profile Level/XP/SP) ===== */
  buildTechTreeSubmenu() {
    const modal = document.createElement('div');
    modal.id = 'treeModal';
    modal.className = 'ctrl-modal';
    modal.innerHTML = `
      <div class="ctrl-card tree-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">КАРЬЕРА ПИЛОТА И ДРЕВО ИССЛЕДОВАНИЙ</div>
            <h2>ДРЕВО ПРОКАЧКИ</h2>
          </div>
          <div class="h-head-btns">
            <button class="hud-btn" id="ttBtnHangar">✈ АНГАР</button>
            <button class="hud-btn ctrl-back" id="ttBtnBack">← В МЕНЮ</button>
          </div>
        </div>

        <div class="tt-profile">
          <div class="tt-lvl-box">
            <span class="tt-lvl-lbl">УРОВЕНЬ</span>
            <strong id="ttLvl">1</strong>
          </div>
          <div class="tt-xp-wrap">
            <div class="tt-xp-top">
              <span id="ttXpTxt">XP 0 / 120</span>
              <span id="ttNextHint">+2 ОЧКА ЗА КАЖДЫЙ УРОВЕНЬ</span>
            </div>
            <div class="tt-xp-bar"><i id="ttXpFill"></i></div>
          </div>
          <div class="tt-sp-box">
            <span class="tt-sp-lbl">ОЧКИ ПРОКАЧКИ</span>
            <strong id="ttSp">1</strong>
          </div>
          <button class="hud-btn tt-respec" id="ttBtnRespec" title="Вернуть все потраченные очки (уровень и XP сохранятся)">↺ СБРОС ОЧКОВ</button>
        </div>

        <div class="tt-tabs">
          <button class="tt-tab active" id="ttTabAc">✈ САМОЛЁТЫ <small id="ttAcCnt">1/12</small></button>
          <button class="tt-tab" id="ttTabWeap">🚀 ВООРУЖЕНИЕ <small id="ttWeapCnt">0/12</small></button>
          <button class="tt-tab" id="ttTabMod">⚙ ТЮНИНГ <small id="ttModCnt">0/9</small></button>
        </div>

        <div class="h-test-toast tt-toast" id="ttTestToast"></div>
        <div class="tt-body" id="ttBody"></div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.tree = {
      modal, back: q('ttBtnBack'), hangarBtn: q('ttBtnHangar'), respec: q('ttBtnRespec'),
      lvl: q('ttLvl'), xpTxt: q('ttXpTxt'), xpFill: q('ttXpFill'), sp: q('ttSp'),
      tabAc: q('ttTabAc'), tabWeap: q('ttTabWeap'), tabMod: q('ttTabMod'), acCnt: q('ttAcCnt'), weapCnt: q('ttWeapCnt'), modCnt: q('ttModCnt'),
      body: q('ttBody'), testToast: q('ttTestToast')
    };

    this.tree.tabAc.onclick = () => { SFX.click(); this.treeTab = 'ac'; this.syncTechTreeUI(); };
    this.tree.tabWeap.onclick = () => { SFX.click(); this.treeTab = 'weap'; this.syncTechTreeUI(); };
    this.tree.tabMod.onclick = () => { SFX.click(); this.treeTab = 'mod'; this.syncTechTreeUI(); };
    this.tree.respec.onclick = () => {
      PROGRESSION.respec();
      if (!PROGRESSION.isAcUnlocked(GAME.aircraft.id)) GAME.setAircraft(STARTER_AC[0]);
      this.hangarViewId = GAME.aircraft.id;
      this.syncTechTreeUI();
      this.syncHangarUI();
      this.updateMenu();
      this.syncWeaponBar();
    };
    this.tree.hangarBtn.onclick = () => { SFX.click(); this.openHangar(); };
    this.tree.back.onclick = () => { SFX.click(); this.closeTechTree(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeTechTree(); } };
  },

  openTechTree(tab) {
    if (GAME.state !== 'menu') return;
    this.treeOpen = true;
    if (tab === 'ac' || tab === 'weap' || tab === 'mod') this.treeTab = tab;
    GAME.openSettingsDrawer(false);
    this.closeControls(true);
    this.closeHangar(true);
    this.closeCredits(true);
    this.closeGuide(true);
    this.closeEncy(true);
    this.closeCallsign(true);
    this.syncTechTreeUI();
    if (this.tree.modal) this.tree.modal.classList.add('on');
    if (this.menu.root) this.menu.root.classList.add('hide');
  },

  closeTechTree(silent) {
    if (!this.treeOpen) return;
    this.treeOpen = false;
    if (this.tree.modal) this.tree.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
      this.updateMenu();
    }
  },

  syncTechTreeUI() {
    if (!this.tree.modal) return;
    const reqXP = PROGRESSION.xpForNext(PROGRESSION.level);
    this.tree.lvl.textContent = String(PROGRESSION.level);
    this.tree.xpTxt.textContent = `XP ${PROGRESSION.xp} / ${reqXP} (ВСЕГО ${PROGRESSION.totalXP})`;
    this.tree.xpFill.style.width = `${clamp(PROGRESSION.xp / reqXP * 100, 0, 100).toFixed(1)}%`;
    this.tree.sp.textContent = String(PROGRESSION.sp);
    this.tree.acCnt.textContent = `${PROGRESSION.unlockedAc.length}/${AIRCRAFT.length}`;
    this.tree.weapCnt.textContent = `${PROGRESSION.unlockedWeap.length}/${WEAPONS.length}`;
    if (this.tree.modCnt) this.tree.modCnt.textContent = `${PROGRESSION.unlockedMods.length}/${TUNING_MODS.length}`;
    this.tree.tabAc.classList.toggle('active', this.treeTab === 'ac');
    this.tree.tabWeap.classList.toggle('active', this.treeTab === 'weap');
    if (this.tree.tabMod) this.tree.tabMod.classList.toggle('active', this.treeTab === 'mod');

    if (this.treeTab === 'ac') {
      const ttTierNums = ['I', 'II', 'III', 'IV'];
      const acTierPill = idx => idx < 0
        ? '<span class="h-tier-pill t-base" title="Базовый борт">★</span>'
        : `<span class="h-tier-pill t-${idx + 1}">${ttTierNums[idx] || String(idx + 1)}</span>`;

      const renderAcNode = (node, tierIdx) => {
        const a = AIRCRAFT_BY_ID[node.id];
        const unl = PROGRESSION.isAcUnlocked(node.id);
        const rev = PROGRESSION.isAcRevealed(node.id);
        const eq = GAME.aircraft.id === node.id;
        const can = PROGRESSION.canUnlockAc(node.id);
        const reqAc = node.req ? AIRCRAFT_BY_ID[node.req] : null;
        const reqVis = node.req && PROGRESSION.isAcRevealed(node.req);
        const tierBadge = acTierPill(tierIdx);

        // Mystery unrevealed aircraft node: hide silhouette, name & specs behind '?' + full-card lock!
        if (!rev) {
          const pill = (reqVis && reqAc) ? `НУЖЕН ${reqAc.name.split(' ')[0]}` : 'ОТКРОЙТЕ СОСЕДА';
          return `
            <button class="tt-node locked mystery" data-ac="${a.id}" disabled>
              <div class="tt-n-head">
                <div class="tt-q-box">?</div>
                <div class="tt-n-info">
                  <div class="tt-n-title"><strong>???</strong>${tierBadge}</div>
                  <small>ЗАСЕКРЕЧЕННЫЙ БОРТ</small>
                  <span>Откройте предыдущий узел</span>
                </div>
              </div>
              <div class="tt-n-foot">???</div>
              ${cardLockOverlay('mystery', pill)}
            </button>
          `;
        }

        const cls = unl ? (eq ? 'unlocked equipped' : 'unlocked') : can ? 'available' : 'locked';
        let foot = '', lockHtml = '';
        if (eq) foot = '✓ ВЫБРАН В АНГАРЕ';
        else if (unl) foot = '✓ ОТКРЫТ · НАЖМИ ВЫБРАТЬ';
        else if (can) {
          foot = `★ ОТКРЫТЬ · ${node.cost} ОЧК.`;
          lockHtml = cardLockOverlay('available', `★ ОТКРЫТЬ · ${node.cost} ОЧК.`);
        } else {
          foot = `НУЖНО ${node.cost} ОЧК.`;
          lockHtml = cardLockOverlay('locked', `НУЖНО ${node.cost} ОЧК.`);
        }

        return `
          <button class="tt-node ${cls}" data-ac="${a.id}">
            <div class="tt-n-head">
              ${this.miniJetSVG(a.glyph)}
              <div class="tt-n-info">
                <div class="tt-n-title"><strong>${a.name}</strong>${tierBadge}</div>
                <small>${a.engines} ДВИГ. · ${slotsLabel(a.slots)} · HP ${a.hp}</small>
                <span>${a.role}</span>
              </div>
            </div>
            <div class="tt-n-foot">${foot}</div>
            ${lockHtml}
          </button>
        `;
      };

      const b0 = TECH_TREE.acBranches[0];
      const b1 = TECH_TREE.acBranches[1];
      const b2 = TECH_TREE.acBranches[2];
      const rootNode = b0.nodes[0]; // starter root
      const cols = [
        { title: b0.title, nodes: b0.nodes.slice(1) },
        { title: b1.title, nodes: b1.nodes },
        { title: b2.title, nodes: b2.nodes }
      ];

      this.tree.body.innerHTML = `
        <div class="tt-root-wrap">
          <div class="tt-root-label">БАЗОВЫЙ ИСТРЕБИТЕЛЬ ЭСКАДРИЛЬИ</div>
          ${renderAcNode(rootNode, -1)}
          <div class="tt-fork"><i></i></div>
        </div>
        <div class="tt-cols">
          ${cols.map(col => `
            <div class="tt-col">
              <div class="tt-col-title">${col.title}</div>
              ${col.nodes.map((n, idx) => `
                ${idx > 0 ? '<div class="tt-conn">▼</div>' : '<div class="tt-conn top">▼</div>'}
                ${renderAcNode(n, idx)}
              `).join('')}
            </div>
          `).join('')}
        </div>
      `;

      for (const btn of this.tree.body.querySelectorAll('.tt-node[data-ac]')) {
        btn.onclick = () => {
          const id = btn.dataset.ac;
          if (PROGRESSION.isAcUnlocked(id)) {
            SFX.click();
            GAME.setAircraft(id);
            this.hangarViewId = id;
            this.syncTechTreeUI();
            this.updateMenu();
          } else if (PROGRESSION.unlockAc(id)) {
            GAME.setAircraft(id);
            this.hangarViewId = id;
            this.syncTechTreeUI();
            this.syncHangarUI();
            this.updateMenu();
            this.syncWeaponBar();
          }
        };
      }
    } else if (this.treeTab === 'weap') {
      // Weapon Unlock Tree (3 columns) — starter tier is now locked & purchasable; deeper nodes hidden behind '?' until neighbor unlocked!
      const ttTierNums = ['I', 'II', 'III', 'IV'];
      const renderWeapNode = (node, tierIdx) => {
        const w = WEAPON_BY_ID[node.id];
        const unl = PROGRESSION.isWeapUnlocked(node.id);
        const rev = PROGRESSION.isWeapRevealed(node.id);
        const can = PROGRESSION.canUnlockWeap(node.id);
        const reqW = node.req ? WEAPON_BY_ID[node.req] : null;
        const reqVis = node.req && PROGRESSION.isWeapRevealed(node.req);
        const tierBadge = `<span class="h-tier-pill t-${tierIdx + 1}">${ttTierNums[tierIdx] || String(tierIdx + 1)}</span>`;

        if (!rev) {
          const pill = (reqVis && reqW) ? `НУЖЕН ${reqW.name}` : 'ОТКРОЙТЕ СОСЕДА';
          return `
            <button class="tt-node tt-weap locked mystery" data-weap="${w.id}" disabled>
              <div class="tt-n-head">
                <div class="tt-q-box sm">?</div>
                <div class="tt-n-info">
                  <div class="tt-n-title"><strong>???</strong>${tierBadge}</div>
                  <small>ЗАСЕКРЕЧЕННЫЙ МОДУЛЬ</small>
                  <span>Откройте предыдущий узел</span>
                </div>
              </div>
              <div class="tt-w-desc">Данные скрыты до исследования соседнего модуля в ветке.</div>
              <div class="tt-n-foot">???</div>
              ${cardLockOverlay('mystery', pill)}
            </button>
          `;
        }

        const cls = unl ? 'unlocked' : can ? 'available' : 'locked';
        let foot = '', lockHtml = '';
        if (unl) foot = '✓ ОТКРЫТО ДЛЯ ПОДВЕСКИ';
        else if (can) {
          foot = `★ ОТКРЫТЬ · ${node.cost} ОЧК.`;
          lockHtml = cardLockOverlay('available', `★ ОТКРЫТЬ · ${node.cost} ОЧК.`);
        } else {
          foot = `НУЖНО ${node.cost} ОЧК.`;
          lockHtml = cardLockOverlay('locked', `НУЖНО ${node.cost} ОЧК.`);
        }

        return `
          <button class="tt-node tt-weap ${cls}" data-weap="${w.id}">
            <div class="tt-n-head">
              ${weaponIconSVG(w.icon)}
              <div class="tt-n-info">
                <div class="tt-n-title"><strong>${w.name}</strong>${tierBadge}</div>
                <small>${w.title}</small>
                <span><b>УРОН ${weaponDmgLabel(w)}</b> · КД ${w.cd.toFixed(1)}с · ${w.cat === 'bomb' ? 'ПРОБЕЛ' : 'ПКМ'}</span>
              </div>
            </div>
            <div class="tt-w-desc">${w.desc}</div>
            <div class="tt-n-foot">${foot}</div>
            ${lockHtml}
          </button>
        `;
      };

      this.tree.body.innerHTML = `
        <div class="tt-cols">
          ${TECH_TREE.weapBranches.map(col => `
            <div class="tt-col">
              <div class="tt-col-title">${col.title}</div>
              ${col.nodes.map((n, idx) => `
                ${idx > 0 ? '<div class="tt-conn">▼</div>' : ''}
                ${renderWeapNode(n, idx)}
              `).join('')}
            </div>
          `).join('')}
        </div>
      `;

      for (const btn of this.tree.body.querySelectorAll('.tt-node[data-weap]')) {
        btn.onclick = () => {
          const id = btn.dataset.weap;
          if (PROGRESSION.unlockWeap(id)) {
            this.syncTechTreeUI();
            this.syncHangarUI();
            this.updateMenu();
            this.syncWeaponBar();
          }
        };
      }
    } else {
      // Passive Tuning Unlock Tree (3 columns, 9 mods)
      const ttTierNums = ['I', 'II', 'III', 'IV'];
      const renderModNode = (node, tierIdx) => {
        const m = TUNING_BY_ID[node.id];
        const unl = PROGRESSION.isModUnlocked(node.id);
        const rev = PROGRESSION.isModRevealed(node.id);
        const can = PROGRESSION.canUnlockMod(node.id);
        const reqM = node.req ? TUNING_BY_ID[node.req] : null;
        const tierBadge = `<span class="h-tier-pill t-${tierIdx + 1}">${ttTierNums[tierIdx] || String(tierIdx + 1)}</span>`;

        if (!rev) {
          const pill = reqM && PROGRESSION.isModRevealed(node.req) ? `НУЖЕН ${reqM.short}` : 'ОТКРОЙТЕ СОСЕДА';
          return `
            <button class="tt-node tt-weap locked mystery" data-mod="${m.id}" disabled>
              <div class="tt-n-head">
                <div class="tt-q-box sm">?</div>
                <div class="tt-n-info">
                  <div class="tt-n-title"><strong>???</strong>${tierBadge}</div>
                  <small>ЗАСЕКРЕЧЕННЫЙ ТЮНИНГ</small>
                  <span>Откройте предыдущий узел</span>
                </div>
              </div>
              <div class="tt-w-desc">Данные скрыты до исследования предыдущего модуля.</div>
              <div class="tt-n-foot">???</div>
              ${cardLockOverlay('mystery', pill)}
            </button>
          `;
        }

        const cls = unl ? 'unlocked' : can ? 'available' : 'locked';
        let foot = '', lockHtml = '';
        const slotMeta = TUNING_SLOT_BY_CAT[m.cat];
        if (unl) foot = slotMeta ? `✓ ОТКРЫТО · ЯЧЕЙКА [${slotMeta.roman}] ${slotMeta.zone}` : '✓ ОТКРЫТО ДЛЯ АНГАРА';
        else if (can) {
          foot = `★ ОТКРЫТЬ · ${node.cost} ОЧК.`;
          lockHtml = cardLockOverlay('available', `★ ОТКРЫТЬ · ${node.cost} ОЧК.`);
        } else {
          foot = `НУЖНО ${node.cost} ОЧК.`;
          lockHtml = cardLockOverlay('locked', `НУЖНО ${node.cost} ОЧК.`);
        }

        return `
          <button class="tt-node tt-weap ${cls}" data-mod="${m.id}">
            <div class="tt-n-head">
              ${modIconSVG(m.icon)}
              <div class="tt-n-info">
                <div class="tt-n-title"><strong>${m.name}</strong>${tierBadge}</div>
                <small>ПАССИВНАЯ МОДИФИКАЦИЯ</small>
                <span><b>${m.tag}</b></span>
              </div>
            </div>
            <div class="tt-w-desc">${m.desc}</div>
            <div class="tt-n-foot">${foot}</div>
            ${lockHtml}
          </button>
        `;
      };

      this.tree.body.innerHTML = `
        <div class="tt-cols">
          ${TECH_TREE.modBranches.map(col => `
            <div class="tt-col">
              <div class="tt-col-title">${col.title}</div>
              ${col.nodes.map((n, idx) => `
                ${idx > 0 ? '<div class="tt-conn">▼</div>' : ''}
                ${renderModNode(n, idx)}
              `).join('')}
            </div>
          `).join('')}
        </div>
      `;

      for (const btn of this.tree.body.querySelectorAll('.tt-node[data-mod]')) {
        btn.onclick = () => {
          const id = btn.dataset.mod;
          if (PROGRESSION.unlockMod(id)) {
            this.syncTechTreeUI();
            this.syncHangarUI();
            this.updateMenu();
          }
        };
      }
    }
  },


  /* ===== Credits / Authors Submenu Modal (Main Menu) ===== */
  buildCreditsSubmenu() {
    const modal = document.createElement('div');
    modal.id = 'creditsModal';
    modal.className = 'ctrl-modal';
    modal.innerHTML = `
      <div class="ctrl-card credits-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">ИСТОРИЯ ПРОЕКТА И СОЗДАТЕЛИ</div>
            <h2>АВТОРЫ</h2>
          </div>
          <button class="hud-btn ctrl-back" id="credBtnBack">← В МЕНЮ</button>
        </div>

        <div class="cred-intro" data-i18n-html>Изначально <b>Wireframe Skies</b> создавались, как интерактивные живые обои для <b>Wallpaper Engine</b>.<br>На их основе проект был переработан и превращён в полноценную игру.</div>

        <div class="ctrl-sec">РАЗРАБОТКА ИГРЫ</div>
        <div class="cred-grid">
          <div class="cred-box accent">
            <span class="cred-role">АВТОР ИГРОВОЙ ВЕРСИИ</span>
            <div class="cred-name">ZVX</div>
            <p class="cred-desc">Идея превращения обоев в полноценный авиасимулятор, геймдизайн и развитие игры.</p>
            <a class="cred-link" href="https://www.twitch.tv/vzvxv" target="_blank" rel="noopener noreferrer">https://www.twitch.tv/vzvxv</a>
          </div>
          <div class="cred-box">
            <span class="cred-role">СОТРУДНИЧЕСТВО В РАЗРАБОТКЕ</span>
            <div class="cred-name">Gemini Neon</div>
            <p class="cred-desc">Совместная разработка игровых систем, физики полёта, вооружения, ИЛС и интерфейса.</p>
          </div>
        </div>

        <div class="ctrl-sec">ПЕРВОИСТОЧНИК (ОРИГИНАЛЬНЫЕ ОБОИ)</div>
        <div class="cred-box origin">
          <span class="cred-role">ОРИГИНАЛЬНЫЕ ОБОИ ДЛЯ WALLPAPER ENGINE</span>
          <div class="cred-name">wladbelsky</div>
          <p class="cred-desc" data-i18n-html>Автор оригинальных обоев <b>Wireframe Skies</b> для <b>Wallpaper Engine</b> — визуального стиля, процедурного ландшафта и базовой сцены воздушного боя.</p>
          <a class="cred-link" href="https://github.com/wladbelsky/wireframe-skies" target="_blank" rel="noopener noreferrer">https://github.com/wladbelsky/wireframe-skies</a>
        </div>

        <div class="cred-foot">
          <span>WIREFRAME SKIES · ЭСКАДРИЛЬЯ «СТРАЙДЕР»</span>
          <b>${window.GAME_VERSION || ''}</b>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.credits = { modal, back: q('credBtnBack') };
    this.credits.back.onclick = () => { SFX.click(); this.closeCredits(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeCredits(); } };
  },

  openCredits() {
    if (GAME.state !== 'menu') return;
    this.creditsOpen = true;
    GAME.openSettingsDrawer(false);
    this.closeControls(true);
    this.closeHangar(true);
    this.closeTechTree(true);
    this.closeGuide(true);
    this.closeEncy(true);
    this.closeCallsign(true);
    if (this.credits.modal) this.credits.modal.classList.add('on');
    if (this.menu.root) this.menu.root.classList.add('hide');
  },

  closeCredits(silent) {
    if (!this.creditsOpen) return;
    this.creditsOpen = false;
    if (this.credits.modal) this.credits.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
    }
  },


  /* ===== Pilot Callsign Prompt Modal (Shown after module loading & editable from Main Menu) ===== */
  buildCallsignModal() {
    const modal = document.createElement('div');
    modal.id = 'callsignModal';
    modal.className = 'ctrl-modal';
    modal.innerHTML = `
      <div class="ctrl-card cs-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">СТРАЙДЕР ОС // ИДЕНТИФИКАЦИЯ ПИЛОТА</div>
            <h2 id="csTitle">ВВЕДИТЕ ПОЗЫВНОЙ</h2>
          </div>
          <button class="hud-btn ctrl-back" id="csBtnSkip">ПРОПУСТИТЬ</button>
        </div>

        <p class="cs-desc" data-i18n-html>Укажите свой позывной — он заменит слово <b>«ПРОФИЛЬ»</b> в главном меню.<br>Поддерживается русский и английский текст, цифры и символы <code>- _ .</code></p>

        <div class="cs-input-wrap">
          <input type="text" id="csInput" class="cs-input" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Например: Беркут / Viper-1">
          <span class="cs-count" id="csCount">0 / 16</span>
        </div>
        <div class="cs-err" id="csErr"></div>

        <div class="cs-actions">
          <button class="hud-btn cs-submit" id="csBtnOk">✓ ПОДТВЕРДИТЬ ПОЗЫВНОЙ</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.callsign = {
      modal, title: q('csTitle'), input: q('csInput'),
      count: q('csCount'), err: q('csErr'),
      ok: q('csBtnOk'), skip: q('csBtnSkip')
    };

    const syncCount = () => {
      const clean = PROGRESSION.sanitizeCallsign(this.callsign.input.value);
      this.callsign.count.textContent = `${clean.length} / 16`;
      if (clean.length > 0) this.callsign.err.textContent = '';
    };

    const submit = () => {
      const clean = PROGRESSION.sanitizeCallsign(this.callsign.input.value);
      if (!clean) {
        SFX.warn();
        this.callsign.err.textContent = '⚠ Введите позывной (RU / EN буквы или цифры)';
        this.callsign.input.focus();
        return;
      }
      PROGRESSION.setCallsign(clean);
      SFX.unlockNode();
      this.updateMenu();
      this.closeCallsign();
    };

    this.callsign.input.addEventListener('input', syncCount);
    this.callsign.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Escape') { e.preventDefault(); SFX.click(); this.closeCallsign(); }
    });
    this.callsign.ok.onclick = submit;
    this.callsign.skip.onclick = () => { SFX.click(); this.closeCallsign(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeCallsign(); } };
  },

  /* ===== Startup Step 1: Language Selection Modal (RU / EN-US / KK) ===== */
  buildLangModal() {
    const modal = document.createElement('div');
    modal.id = 'langModal';
    modal.className = 'ctrl-modal';
    const cards = (typeof I18N !== 'undefined' ? I18N.LANGS : []).map(l => `
      <button class="lang-card" data-lang="${l.id}" data-no-i18n>
        <span class="lang-code">${l.code}</span>
        <div class="lang-info">
          <strong>${l.name}</strong>
          <small>${l.sub}</small>
        </div>
        <span class="lang-chk">✓</span>
      </button>
    `).join('');
    modal.innerHTML = `
      <div class="ctrl-card lang-modal-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">СТРАЙДЕР ОС // ВЫБОР ЯЗЫКА</div>
            <h2>ВЫБЕРИТЕ ЯЗЫК</h2>
          </div>
          <span class="lang-step-tag" data-no-i18n>1 / 3</span>
        </div>

        <p class="cs-desc">Выберите язык интерфейса игры. Вы всегда сможете изменить его позже в настройках.</p>

        <div class="lang-grid" id="langGrid">${cards}</div>

        <div class="cs-actions">
          <button class="hud-btn cs-submit" id="langBtnOk">✓ ПРОДОЛЖИТЬ</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.langModal = {
      modal,
      ok: q('langBtnOk'),
      cards: Array.from(modal.querySelectorAll('.lang-card'))
    };

    const syncCards = () => {
      const cur = typeof I18N !== 'undefined' ? I18N.lang : 'ru';
      for (const c of this.langModal.cards) c.classList.toggle('active', c.dataset.lang === cur);
    };

    const confirmLang = () => {
      SFX.unlockNode();
      if (typeof I18N !== 'undefined') I18N.setLang(I18N.lang, true);
      this.closeLangModal(true);
      this.openEarlyAccess();
    };

    for (const c of this.langModal.cards) {
      c.onclick = () => {
        SFX.unlock();
        SFX.click();
        if (typeof I18N !== 'undefined') I18N.setLang(c.dataset.lang, false);
        syncCards();
      };
      c.ondblclick = confirmLang;
    }
    this.langModal.ok.onclick = confirmLang;
    this.langModal.confirm = confirmLang;
    this.langModal.sync = syncCards;
    syncCards();
  },

  openLangModal() {
    if (GAME.state !== 'menu') return;
    this.langOpen = true;
    GAME.openSettingsDrawer(false);
    this.closeControls(true);
    this.closeHangar(true);
    this.closeTechTree(true);
    this.closeCredits(true);
    this.closeGuide(true);
    this.closeEncy(true);
    this.closeCallsign(true);
    this.closeEarlyAccess(true);
    if (this.langModal.sync) this.langModal.sync();
    if (this.langModal.modal) this.langModal.modal.classList.add('on');
    if (this.menu.root) this.menu.root.classList.add('hide');
    if (typeof I18N !== 'undefined') I18N.translateDOM(this.langModal.modal);
  },

  closeLangModal(silent) {
    if (!this.langOpen) return;
    this.langOpen = false;
    if (this.langModal.modal) this.langModal.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
      this.updateMenu();
    }
  },

  /* ===== Startup Step 2: Early Access Notice Modal ===== */
  buildEarlyAccessModal() {
    const modal = document.createElement('div');
    modal.id = 'earlyAccessModal';
    modal.className = 'ctrl-modal';
    modal.innerHTML = `
      <div class="ctrl-card ea-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">СТРАЙДЕР ОС // УВЕДОМЛЕНИЕ</div>
            <h2>РАННИЙ ДОСТУП</h2>
          </div>
          <span class="ea-pill">РАННИЙ ДОСТУП</span>
        </div>

        <div class="ea-body">
          <p class="ea-desc" data-i18n-html>Игра <b>Wireframe Skies</b> находится в <b>раннем доступе</b> и всё ещё активно разрабатывается.</p>
          <p class="ea-desc dim">Новые самолёты, вооружение, механики, баланс, графика и переводы продолжают дорабатываться и улучшаться. Возможны изменения и временные недочёты.</p>
          <p class="ea-thanks">Спасибо за тестирование и поддержку проекта!</p>
        </div>

        <div class="cs-actions">
          <button class="hud-btn cs-submit ea-submit" id="eaBtnOk">✓ ПОНЯТНО · ПРОДОЛЖИТЬ</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    const confirmEA = () => {
      SFX.unlock();
      SFX.click();
      try { sessionStorage.setItem(I18N.EA_SESS_KEY, '1'); } catch (e) {}
      this.closeEarlyAccess(true);
      if (GAME.state === 'menu' && !PROGRESSION.callsign) {
        this.openCallsign(false);
      } else if (GAME.state === 'menu' && this.menu.root) {
        this.menu.root.classList.remove('hide');
        this.updateMenu();
      }
    };
    this.eaModal = { modal, ok: q('eaBtnOk'), confirm: confirmEA };
    this.eaModal.ok.onclick = confirmEA;
  },

  openEarlyAccess() {
    if (GAME.state !== 'menu') return;
    this.eaOpen = true;
    GAME.openSettingsDrawer(false);
    this.closeControls(true);
    this.closeHangar(true);
    this.closeTechTree(true);
    this.closeCredits(true);
    this.closeGuide(true);
    this.closeEncy(true);
    this.closeCallsign(true);
    if (this.eaModal.modal) this.eaModal.modal.classList.add('on');
    if (this.menu.root) this.menu.root.classList.add('hide');
    if (typeof I18N !== 'undefined') I18N.translateDOM(this.eaModal.modal);
  },

  closeEarlyAccess(silent) {
    if (!this.eaOpen) return;
    this.eaOpen = false;
    if (this.eaModal.modal) this.eaModal.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
      this.updateMenu();
    }
  },

  onBootFinished() {
    if (this.callsignPrompted) return;
    this.callsignPrompted = true;
    if (GAME.state !== 'menu') return;
    // Step 1: Choose 1 of 3 languages -> Step 2: Early Access Notice -> Step 3: Callsign
    if (typeof I18N !== 'undefined' && !I18N.hasSaved()) {
      this.openLangModal();
      return;
    }
    let eaShown = false;
    try { eaShown = sessionStorage.getItem(I18N.EA_SESS_KEY) === '1'; } catch (e) {}
    if (!eaShown) {
      this.openEarlyAccess();
      return;
    }
    if (!PROGRESSION.callsign) {
      this.openCallsign(false);
    }
  },

  openCallsign(isEdit) {
    if (GAME.state !== 'menu') return;
    this.callsignOpen = true;
    GAME.openSettingsDrawer(false);
    this.closeControls(true);
    this.closeHangar(true);
    this.closeTechTree(true);
    this.closeCredits(true);
    this.closeGuide(true);
    this.closeEncy(true);
    if (this.callsign.title) this.callsign.title.textContent = isEdit ? 'СМЕНА ПОЗЫВНОГО' : 'ВВЕДИТЕ ПОЗЫВНОЙ';
    if (this.callsign.skip)  this.callsign.skip.textContent  = isEdit ? '✕ ОТМЕНА' : 'ПРОПУСТИТЬ';
    if (this.callsign.input) {
      this.callsign.input.value = PROGRESSION.callsign || '';
      this.callsign.count.textContent = `${(PROGRESSION.callsign || '').length} / 16`;
      this.callsign.err.textContent = '';
    }
    if (this.callsign.modal) this.callsign.modal.classList.add('on');
    if (this.menu.root) this.menu.root.classList.add('hide');
    setTimeout(() => {
      if (this.callsignOpen && this.callsign.input) {
        this.callsign.input.focus();
        this.callsign.input.select();
      }
    }, 40);
  },

  closeCallsign(silent) {
    if (!this.callsignOpen) return;
    this.callsignOpen = false;
    if (this.callsign.modal) this.callsign.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
      this.updateMenu();
    }
  }
});
