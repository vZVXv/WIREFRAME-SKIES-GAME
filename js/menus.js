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

    const tabsHtml = AIRCRAFT.map(a => `
      <button class="h-tab" data-ac="${a.id}">
        <b>${a.name.split(' ')[0]}</b>
        <small>${a.engines}Д · ${a.slots}С</small>
      </button>
    `).join('');

    modal.innerHTML = `
      <div class="ctrl-card hangar-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">АНГАР ЭСКАДРИЛЬИ И СХЕМА ПОДВЕСОВ</div>
            <h2>АНГАР · 12 САМОЛЁТОВ И ПОДВЕСЫ</h2>
          </div>
          <div class="h-head-btns">
            <button class="hud-btn h-tree-jump" id="hangarBtnTree">★ ПРОКАЧКА</button>
            <button class="hud-btn ctrl-back" id="hangarBtnBack">← В МЕНЮ</button>
          </div>
        </div>

        <div class="h-ac-nav">
          <button class="hud-btn h-arrow" id="hPrevAc" title="Предыдущий (←)">◄</button>
          <div class="h-tabs" id="hTabs">${tabsHtml}</div>
          <button class="hud-btn h-arrow" id="hNextAc" title="Следующий (→)">►</button>
        </div>

        <div class="h-stage" id="hStage">
          <svg class="h-bp-svg" id="hBpSvg" viewBox="0 0 720 356" preserveAspectRatio="xMidYMid meet"></svg>
          <div class="h-stage-slots" id="hStageSlots"></div>
          <div class="h-lock-bar" id="hLockBar"></div>
          <div class="h-test-toast" id="hTestToast"></div>
        </div>

        <div class="h-spec-bar">
          <div class="h-spec-info">
            <div class="h-spec-title">
              <strong id="hAcName">F-16C VIPER</strong>
              <span class="h-spec-meta" id="hAcMeta">1 ДВИГ. · 3 ПОДВЕСА · HP 92</span>
            </div>
            <p id="hAcDesc"></p>
          </div>
          <div class="h-spec-bars" id="hAcBars"></div>
        </div>

        <div class="ctrl-sec hangar-bay-head">
          <span id="hangarBayTitle">ВЫБОР ВООРУЖЕНИЯ ДЛЯ СЛОТА [1]</span>
          <button class="hud-btn hangar-def-btn" id="hangarDefLoad">↺ СТАНДАРТ. ПОДВЕСКА</button>
        </div>
        <div class="hangar-spw-grid" id="hWeapGrid"></div>

        <div class="ctrl-sec hangar-bay-head">
          <span id="hangarModTitle">⚙ ПАССИВНЫЙ ТЮНИНГ БОРТА · 3 ЯЧЕЙКИ МОДИФИКАЦИЙ</span>
          <button class="hud-btn hangar-def-btn" id="hangarModClear">✕ ОЧИСТИТЬ ЯЧЕЙКУ</button>
        </div>
        <div class="h-tuning-slots" id="hTuningSlots"></div>
        <div class="hangar-spw-grid h-mod-grid" id="hModGrid"></div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.hangar = {
      modal, back: q('hangarBtnBack'), treeBtn: q('hangarBtnTree'), prev: q('hPrevAc'), next: q('hNextAc'),
      tabs: Array.from(modal.querySelectorAll('.h-tab')),
      bpSvg: q('hBpSvg'), stageSlots: q('hStageSlots'), lockBar: q('hLockBar'), testToast: q('hTestToast'),
      acName: q('hAcName'), acMeta: q('hAcMeta'), acDesc: q('hAcDesc'), acBars: q('hAcBars'),
      bayTitle: q('hangarBayTitle'), defLoad: q('hangarDefLoad'), weapGrid: q('hWeapGrid'),
      modTitle: q('hangarModTitle'), modClear: q('hangarModClear'), tuningSlots: q('hTuningSlots'), modGrid: q('hModGrid')
    };

    for (const btn of this.hangar.tabs) {
      btn.onclick = () => { SFX.click(); this.selectHangarAircraft(btn.dataset.ac); };
    }
    this.hangar.prev.onclick = () => { SFX.click(); this.stepAircraft(-1); };
    this.hangar.next.onclick = () => { SFX.click(); this.stepAircraft(1); };
    this.hangar.defLoad.onclick = () => { SFX.click(); GAME.resetDefaultLoadout(); };
    this.hangar.modClear.onclick = () => {
      SFX.click();
      const viewId = (this.hangarViewId && AIRCRAFT_BY_ID[this.hangarViewId]) ? this.hangarViewId : GAME.aircraft.id;
      const ac = AIRCRAFT_BY_ID[viewId] || GAME.aircraft;
      if (PROGRESSION.isAcUnlocked(ac.id)) GAME.setTuningSlot(this.hangarModSlot, null, ac);
    };
    this.hangar.treeBtn.onclick = () => { SFX.click(); this.openTechTree(); };
    this.hangar.back.onclick = () => { SFX.click(); this.closeHangar(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeHangar(); } };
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
  },

  closeHangar(silent) {
    if (!this.hangarOpen) return;
    this.hangarOpen = false;
    if (this.hangar.modal) this.hangar.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'menu' && this.menu.root) {
      this.menu.root.classList.remove('hide');
    }
  },

  setHangHover(idx) {
    if (!this.hangar.bpSvg) return;
    for (const el of this.hangar.bpSvg.querySelectorAll('[data-hp]')) {
      el.classList.toggle('hov', +el.dataset.hp === idx);
    }
  },

  showHangarTestToast(msg) {
    const els = [this.hangar && this.hangar.testToast, this.tree && this.tree.testToast].filter(Boolean);
    if (!els.length) return;
    for (const el of els) { el.textContent = msg; el.classList.add('on'); }
    clearTimeout(this._testToastTimer);
    this._testToastTimer = setTimeout(() => { for (const el of els) el.classList.remove('on'); }, 3600);
  },

  renderHangarBlueprint(ac, loadout, acUnlocked, acRevealed) {
    const svg = this.hangar.bpSvg;
    const slotsEl = this.hangar.stageSlots;
    if (!svg || !slotsEl) return;

    const W = 720, H = 356, CX = 360, CY = 148, SC = 56;
    let out = `<g class="bp-grid">`;
    for (let x = 40; x < W; x += 40) out += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
    for (let y = 36; y < H; y += 36) out += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
    out += `<circle cx="${CX}" cy="${CY}" r="74" class="bp-ring"/>`;
    out += `<circle cx="${CX}" cy="${CY}" r="134" class="bp-ring"/>`;
    out += `<line x1="${CX}" y1="12" x2="${CX}" y2="274" class="bp-axis"/>`;
    out += `<line x1="205" y1="${CY}" x2="515" y2="${CY}" class="bp-axis"/>`;
    out += `</g>`;

    // Unrevealed (mystery) aircraft: hide silhouette, gun & hardpoints completely behind '?' + big padlock!
    if (!acRevealed) {
      out += `<g class="bp-mystery-bg"><circle cx="${CX}" cy="${CY}" r="56" class="bp-ring"/></g>`;
      svg.innerHTML = out;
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

    const g = GLYPHS[ac.glyph] || GLYPHS.arrow;
    out += `<g class="bp-jet${acUnlocked ? '' : ' locked'}">`;
    for (let i = 0; i < g.length; i += 6) {
      const x0 = (CX + g[i] * SC).toFixed(1),     y0 = (CY - g[i + 2] * SC).toFixed(1);
      const x1 = (CX + g[i + 3] * SC).toFixed(1), y1 = (CY - g[i + 5] * SC).toFixed(1);
      out += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
    }
    const nY = CY + (ac.nozzleZ || 2.7) * SC * 0.56;
    if (ac.engines === 1) {
      out += `<circle cx="${CX}" cy="${nY.toFixed(1)}" r="4" class="bp-nozzle"/>`;
    } else {
      const nx = (ac.nozzleX || 0.48) * SC * 0.78;
      out += `<circle cx="${(CX - nx).toFixed(1)}" cy="${nY.toFixed(1)}" r="3.4" class="bp-nozzle"/>`;
      out += `<circle cx="${(CX + nx).toFixed(1)}" cy="${nY.toFixed(1)}" r="3.4" class="bp-nozzle"/>`;
    }
    out += `</g>`;

    out += `<g class="bp-gun-tag"><text x="${CX}" y="17" text-anchor="middle">ЛКМ · ${ac.gun.name} · УРОН ${ac.gun.dmg}</text></g>`;

    const hps = ac.hardpoints || [];
    let slotsHtml = '';

    for (let i = 0; i < ac.slots; i++) {
      const hp = hps[i] || { m: [0, -0.3], pos: 'bc', name: `ПИЛОН ${i + 1}` };
      const anc = ANCHORS[hp.pos] || ANCHORS.bc;
      const mx = CX + hp.m[0] * SC, my = CY - hp.m[1] * SC;
      const ax = anc.ax, ay = anc.ay;
      const isAct = i === this.hangarSlot;
      const wid = loadout[i];
      const w = wid ? (WEAPON_BY_ID[wid] || null) : null;
      const isBomb = !!(w && w.cat === 'bomb');

      let pts;
      if (anc.side === 'left') {
        const avail = Math.max(28, mx - ax - 24);
        const dx = clamp(Math.abs(ay - my), 26, avail);
        pts = [[mx, my], [mx - dx, ay], [ax, ay]];
      } else if (anc.side === 'right') {
        const avail = Math.max(28, ax - mx - 24);
        const dx = clamp(Math.abs(ay - my), 26, avail);
        pts = [[mx, my], [mx + dx, ay], [ax, ay]];
      } else {
        pts = [[mx, my], [mx + 26, my + 26], [mx + 26, ay - 22], [ax, ay]];
      }

      const ptStr = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      const gCls = `bp-lead${isAct ? ' active' : ''}${isBomb ? ' bomb' : ''}`;
      out += `<g class="${gCls}" data-hp="${i}">`;
      out += `<polyline points="${ptStr}" class="bp-line-glow"/>`;
      out += `<polyline points="${ptStr}" class="bp-line"/>`;
      out += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${isAct ? 6.5 : 4.8}" class="bp-mount-ring"/>`;
      out += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="2.3" class="bp-mount-dot"/>`;
      out += `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.6" class="bp-term-dot"/>`;
      out += `</g>`;

      const leftPct = (ax / W * 100).toFixed(3);
      const topPct  = (ay / H * 100).toFixed(3);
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

    svg.innerHTML = out;
    slotsEl.innerHTML = slotsHtml;

    for (const btn of slotsEl.querySelectorAll('.h-bp-slot')) {
      const idx = +btn.dataset.slot;
      btn.onclick = () => { SFX.click(); this.hangarSlot = idx; this.syncHangarUI(); };
      btn.onmouseenter = () => this.setHangHover(idx);
      btn.onmouseleave = () => this.setHangHover(-1);
    }
  },

  syncHangarUI() {
    if (!this.hangar.modal) return;
    const viewId = (this.hangarViewId && AIRCRAFT_BY_ID[this.hangarViewId]) ? this.hangarViewId : GAME.aircraft.id;
    const ac = AIRCRAFT_BY_ID[viewId] || GAME.aircraft;
    const acUnlocked = PROGRESSION.isAcUnlocked(ac.id);
    const acRevealed = PROGRESSION.isAcRevealed(ac.id);
    const l = GAME.getLoadoutFor(ac);
    if (this.hangarSlot >= ac.slots) this.hangarSlot = 0;

    if (this.hangar.treeBtn) {
      this.hangar.treeBtn.textContent = `★ ПРОКАЧКА (${PROGRESSION.sp} ОЧК.)`;
    }

    // 1. Top 12 aircraft tabs (hide unrevealed aircraft names behind '???')
    for (const b of this.hangar.tabs) {
      const id = b.dataset.ac;
      const unl = PROGRESSION.isAcUnlocked(id);
      const rev = PROGRESSION.isAcRevealed(id);
      const a = AIRCRAFT_BY_ID[id];
      b.classList.toggle('active', id === ac.id);
      b.classList.toggle('equipped', id === GAME.aircraft.id);
      b.classList.toggle('locked', !unl);
      b.classList.toggle('mystery', !rev);
      const bold = b.querySelector('b');
      const small = b.querySelector('small');
      if (bold && a) bold.textContent = rev ? a.name.split(' ')[0] : '???';
      if (small && a) small.textContent = unl ? `${a.engines}Д · ${a.slots}С` : rev ? `🔒 ${AC_NODE[id] ? AC_NODE[id].cost : 0} ОЧК.` : '🔒 ???';
    }

    // 2. Blueprint SVG + surrounding slots + lock bar if viewing a locked aircraft
    this.renderHangarBlueprint(ac, l, acUnlocked, acRevealed);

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
      if (this.hangar.defLoad) this.hangar.defLoad.style.display = 'none';
      this.hangar.weapGrid.innerHTML = `<div class="h-myst-bay">🔒 СПИСОК ПОДВЕСОВ СКРЫТ — СНАЧАЛА ОТКРОЙТЕ ПРЕДЫДУЩИЙ САМОЛЁТ В ВЕТКЕ ПРОКАЧКИ</div>`;
      if (this.hangar.tuningSlots) this.hangar.tuningSlots.innerHTML = '';
      if (this.hangar.modGrid) this.hangar.modGrid.innerHTML = `<div class="h-myst-bay">🔒 ЯЧЕЙКИ ТЮНИНГА СТАНУТ ДОСТУПНЫ ПОСЛЕ ОТКРЫТИЯ БОРТА</div>`;
      if (this.hangar.modClear) this.hangar.modClear.style.display = 'none';
      return;
    }

    const tb = GAME.getTuningBonuses(ac);
    const effHp = Math.round(ac.hp * tb.hpMul);
    const hpBonusTxt = effHp > ac.hp ? ` (+${effHp - ac.hp})` : '';
    const effGun = +(ac.gun.dmg * tb.gunDmgMul).toFixed(2);
    const baseKmh = GAME.getMaxSpeedKmh(ac, null);
    const effKmh  = GAME.getMaxSpeedKmh(ac, tb);
    const spdBoosted = effKmh > baseKmh + 5;
    const spdBar = clamp(Math.round(effKmh / 2500 * 100), 8, 100);
    const agiBar = Math.min(100, Math.round(ac.bars.agi * tb.agiMul));
    const armBar = clamp(Math.round(effHp / 185 * 100), 10, 100);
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

    // 4. Armory weapon list (allowed & unlocked first, then revealed-locked, then mystery hidden, then incompatible)
    const hp = (ac.hardpoints && ac.hardpoints[this.hangarSlot]) ? ac.hardpoints[this.hangarSlot] : { name: `ПИЛОН ${this.hangarSlot + 1}` };
    if (this.hangar.bayTitle) {
      this.hangar.bayTitle.textContent = acUnlocked
        ? `СЛОТ [${this.hangarSlot + 1}] · ${hp.name} — ВЫБЕРИ ВООРУЖЕНИЕ`
        : `ПРЕДПРОСМОТР ВООРУЖЕНИЯ ${ac.name} (ОТКРОЙ САМОЛЁТ ДЛЯ ОСНАЩЕНИЯ)`;
    }
    if (this.hangar.defLoad) this.hangar.defLoad.style.display = (acUnlocked && PROGRESSION.unlockedWeap.length > 0) ? '' : 'none';

    const equipped = l[this.hangarSlot];
    const catTag = c => c === 'msl' ? 'ПКМ · ЗАХВАТ' : c === 'bomb' ? 'ПРОБЕЛ · СБРОС' : 'ПКМ · СПЕЦ';
    const rankW = w => {
      if (!ac.allowed.includes(w.id)) return 3;
      if (PROGRESSION.isWeapUnlocked(w.id)) return 0;
      return PROGRESSION.isWeapRevealed(w.id) ? 1 : 2;
    };
    const sorted = WEAPONS.slice().sort((a, b) => rankW(a) - rankW(b));

    this.hangar.weapGrid.innerHTML = sorted.map(w => {
      const allowed = ac.allowed.includes(w.id);
      const wUnl = PROGRESSION.isWeapUnlocked(w.id);
      const wRev = PROGRESSION.isWeapRevealed(w.id);
      const wNode = WEAP_NODE[w.id];
      const canBuyW = allowed && !wUnl && PROGRESSION.canUnlockWeap(w.id);
      const isAct = acUnlocked && allowed && wUnl && w.id === equipped;

      // Mystery hidden weapon: never spoil name, icon or description until prerequisite neighbor is unlocked!
      if (!wRev) {
        const reqW = wNode && wNode.req ? WEAPON_BY_ID[wNode.req] : null;
        const reqVis = wNode && wNode.req && PROGRESSION.isWeapRevealed(wNode.req);
        const pill = !allowed ? 'НЕ ПОДХОДИТ' : (reqVis && reqW ? `НУЖЕН ${reqW.name}` : 'ЗАСЕКРЕЧЕНО');
        return `
          <button class="hangar-spw-btn locked mystery" data-weap="${w.id}">
            <div class="hangar-w-top">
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
        extraCls = ' locked';
        lockHtml = cardLockOverlay('incompat', 'НЕ ПОДХОДИТ');
      } else if (!wUnl) {
        if (canBuyW) {
          tagText = `★ ${wNode.cost} ОЧК.`;
          extraCls = ' unlockable';
          lockHtml = cardLockOverlay('available', `★ ОТКРЫТЬ · ${wNode.cost} ОЧК.`);
        } else {
          tagText = `${wNode ? wNode.cost : 0} ОЧК.`;
          extraCls = ' locked';
          lockHtml = cardLockOverlay('locked', `НУЖНО ${wNode ? wNode.cost : 0} ОЧК.`);
        }
      } else if (!acUnlocked) {
        extraCls = ' locked';
        lockHtml = cardLockOverlay('locked', 'ОТКРОЙТЕ САМОЛЁТ');
      }

      return `
        <button class="hangar-spw-btn${isAct ? ' active' : ''}${extraCls}" data-weap="${w.id}">
          <div class="hangar-w-top">
            ${weaponIconSVG(w.icon)}
            <strong>${w.name}</strong>
            <span class="ctrl-mode-tag">${tagText}</span>
          </div>
          <div class="hangar-spw-sub">${w.title} · <b>УРОН ${weaponDmgLabel(w)}</b> · КД ${w.cd.toFixed(1)}с</div>
          <p>${w.desc}</p>
          ${lockHtml}
        </button>
      `;
    }).join('');

    for (const btn of this.hangar.weapGrid.querySelectorAll('.hangar-spw-btn')) {
      btn.onclick = () => {
        const wid = btn.dataset.weap;
        if (!ac.allowed.includes(wid)) return;
        if (!PROGRESSION.isWeapUnlocked(wid)) {
          if (PROGRESSION.canUnlockWeap(wid)) {
            PROGRESSION.unlockWeap(wid);
            if (acUnlocked) GAME.setSlotWeapon(this.hangarSlot, wid);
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
        GAME.setSlotWeapon(this.hangarSlot, wid);
      };
    }

    // 5. Passive Tuning: 3 Modification Slots + 9 Mods Grid (unlocked via Skill Points!)
    if (this.hangar.tuningSlots && this.hangar.modGrid) {
      const tArr = GAME.getTuningFor(ac);
      const roman = ['I', 'II', 'III'];
      if (this.hangar.modTitle) {
        this.hangar.modTitle.textContent = acUnlocked
          ? `⚙ ПАССИВНЫЙ ТЮНИНГ БОРТА · ЯЧЕЙКА [${roman[this.hangarModSlot]}] ИЗ 3`
          : `⚙ ПАССИВНЫЙ ТЮНИНГ (ОТКРОЙТЕ САМОЛЁТ ДЛЯ УСТАНОВКИ)`;
      }
      if (this.hangar.modClear) {
        this.hangar.modClear.style.display = (acUnlocked && tArr[this.hangarModSlot]) ? '' : 'none';
      }

      this.hangar.tuningSlots.innerHTML = [0, 1, 2].map(idx => {
        const mid = tArr[idx];
        const mod = mid ? TUNING_BY_ID[mid] : null;
        const isAct = idx === this.hangarModSlot;
        return `
          <button class="h-tslot${isAct ? ' active' : ''}${mod ? ' filled' : ' is-empty'}" data-tslot="${idx}">
            <div class="hts-top">
              <span>ЯЧЕЙКА [${roman[idx]}]</span>
              ${mod ? `<b class="hts-tag">${mod.tag}</b>` : '<small>ПУСТО</small>'}
            </div>
            <div class="hts-body">
              ${modIconSVG(mod ? mod.icon : 'empty')}
              <strong>${mod ? mod.name : 'ВЫБРАТЬ МОДИФИКАЦИЮ'}</strong>
            </div>
          </button>
        `;
      }).join('');

      for (const sb of this.hangar.tuningSlots.querySelectorAll('.h-tslot')) {
        sb.onclick = () => { SFX.click(); this.hangarModSlot = +sb.dataset.tslot; this.syncHangarUI(); };
      }

      const eqMod = tArr[this.hangarModSlot];
      const rankM = m => PROGRESSION.isModUnlocked(m.id) ? 0 : (PROGRESSION.isModRevealed(m.id) ? 1 : 2);
      const sortedMods = TUNING_MODS.slice().sort((a, b) => rankM(a) - rankM(b));

      this.hangar.modGrid.innerHTML = sortedMods.map(m => {
        const mUnl = PROGRESSION.isModUnlocked(m.id);
        const mRev = PROGRESSION.isModRevealed(m.id);
        const canBuyM = !mUnl && PROGRESSION.canUnlockMod(m.id);
        const inThisSlot = acUnlocked && mUnl && m.id === eqMod;
        const inOtherSlot = acUnlocked && mUnl && !inThisSlot && tArr.includes(m.id);

        if (!mRev) {
          const reqM = m.req ? TUNING_BY_ID[m.req] : null;
          const pill = reqM && PROGRESSION.isModRevealed(m.req) ? `НУЖЕН ${reqM.short}` : 'ЗАСЕКРЕЧЕНО';
          return `
            <button class="hangar-spw-btn locked mystery" data-mod="${m.id}">
              <div class="hangar-w-top">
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
        } else if (inOtherSlot) {
          tagTxt = '✓ УСТАНОВЛЕНО';
          extraCls = ' equipped-other';
        }

        return `
          <button class="hangar-spw-btn${inThisSlot ? ' active' : ''}${extraCls}" data-mod="${m.id}">
            <div class="hangar-w-top">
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
      if (!PROGRESSION.isAcUnlocked(GAME.aircraft.id)) GAME.setAircraft('f16');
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
      const renderAcNode = node => {
        const a = AIRCRAFT_BY_ID[node.id];
        const unl = PROGRESSION.isAcUnlocked(node.id);
        const rev = PROGRESSION.isAcRevealed(node.id);
        const eq = GAME.aircraft.id === node.id;
        const can = PROGRESSION.canUnlockAc(node.id);
        const reqAc = node.req ? AIRCRAFT_BY_ID[node.req] : null;
        const reqVis = node.req && PROGRESSION.isAcRevealed(node.req);

        // Mystery unrevealed aircraft node: hide silhouette, name & specs behind '?' + full-card lock!
        if (!rev) {
          const pill = (reqVis && reqAc) ? `НУЖЕН ${reqAc.name.split(' ')[0]}` : 'ОТКРОЙТЕ СОСЕДА';
          return `
            <button class="tt-node locked mystery" data-ac="${a.id}" disabled>
              <div class="tt-n-head">
                <div class="tt-q-box">?</div>
                <div class="tt-n-info">
                  <strong>???</strong>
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
                <strong>${a.name}</strong>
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
      const rootNode = b0.nodes[0]; // f16
      const cols = [
        { title: b0.title, nodes: b0.nodes.slice(1) },
        { title: b1.title, nodes: b1.nodes },
        { title: b2.title, nodes: b2.nodes }
      ];

      this.tree.body.innerHTML = `
        <div class="tt-root-wrap">
          <div class="tt-root-label">БАЗОВЫЙ ИСТРЕБИТЕЛЬ ЭСКАДРИЛЬИ</div>
          ${renderAcNode(rootNode)}
          <div class="tt-fork"><i></i></div>
        </div>
        <div class="tt-cols">
          ${cols.map(col => `
            <div class="tt-col">
              <div class="tt-col-title">${col.title}</div>
              ${col.nodes.map((n, idx) => `
                ${idx > 0 ? '<div class="tt-conn">▼</div>' : '<div class="tt-conn top">▼</div>'}
                ${renderAcNode(n)}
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
      const renderWeapNode = node => {
        const w = WEAPON_BY_ID[node.id];
        const unl = PROGRESSION.isWeapUnlocked(node.id);
        const rev = PROGRESSION.isWeapRevealed(node.id);
        const can = PROGRESSION.canUnlockWeap(node.id);
        const reqW = node.req ? WEAPON_BY_ID[node.req] : null;
        const reqVis = node.req && PROGRESSION.isWeapRevealed(node.req);

        if (!rev) {
          const pill = (reqVis && reqW) ? `НУЖЕН ${reqW.name}` : 'ОТКРОЙТЕ СОСЕДА';
          return `
            <button class="tt-node tt-weap locked mystery" data-weap="${w.id}" disabled>
              <div class="tt-n-head">
                <div class="tt-q-box sm">?</div>
                <div class="tt-n-info">
                  <strong>???</strong>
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
                <strong>${w.name}</strong>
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
                ${renderWeapNode(n)}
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
      const renderModNode = node => {
        const m = TUNING_BY_ID[node.id];
        const unl = PROGRESSION.isModUnlocked(node.id);
        const rev = PROGRESSION.isModRevealed(node.id);
        const can = PROGRESSION.canUnlockMod(node.id);
        const reqM = node.req ? TUNING_BY_ID[node.req] : null;

        if (!rev) {
          const pill = reqM && PROGRESSION.isModRevealed(node.req) ? `НУЖЕН ${reqM.short}` : 'ОТКРОЙТЕ СОСЕДА';
          return `
            <button class="tt-node tt-weap locked mystery" data-mod="${m.id}" disabled>
              <div class="tt-n-head">
                <div class="tt-q-box sm">?</div>
                <div class="tt-n-info">
                  <strong>???</strong>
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
        if (unl) foot = '✓ ОТКРЫТО ДЛЯ 3 ЯЧЕЕК В АНГАРЕ';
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
                <strong>${m.name}</strong>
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
                ${renderModNode(n)}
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
          <b>${window.GAME_VERSION || 'BETA v3.1.4 · СБОРКА 145'}</b>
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
