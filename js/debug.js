'use strict';
/* ===== Universal [F4] Debug Sandbox Menu & Auth Modal (extends HUD) ===== */
Object.assign(HUD, {
  /* ===== Universal Debug Menu Modal (Toggle with F4 from ANY screen) ===== */
  buildDebugMenu() {
    const modal = document.createElement('div');
    modal.id = 'debugModal';
    modal.className = 'ctrl-modal';

    const rivalBtns = RIVAL_KEYS.map(k => {
      const ty = ENEMY_TYPES[k];
      return `<button class="dbg-spawn-btn rival" data-spawn="${k}"><b>${ty.names[0]}</b><small>УР.${ty.minLvl}+ · HP ${ty.hp}</small></button>`;
    }).join('');

    const regKeys = ['fighter', 'bomber', 'attacker', 'transport', 'heli', 'drone', 'sam', 'aagun', 'tank', 'radar', 'frigate', 'destroyer', 'carrier'];
    const regLabels = {
      fighter: 'Истребитель', bomber: 'Бомбардировщик', attacker: 'Штурмовик', transport: 'Транспорт',
      heli: 'Вертолёт', drone: 'Дрон MQ-101', sam: 'ЗРК (SAM)', aagun: 'Зенитка (AA)',
      tank: 'Танк', radar: 'РЛС', frigate: 'Фрегат', destroyer: 'Эсминец', carrier: 'Авианосец'
    };
    const regBtns = regKeys.map(k => {
      const ty = ENEMY_TYPES[k];
      const tag = ty.cls === 'air' ? 'ВОЗД' : ty.cls === 'sea' ? 'МОРЕ' : 'ЗЕМЛЯ';
      return `<button class="dbg-spawn-btn" data-spawn="${k}"><b>${regLabels[k]}</b><small>${tag} · HP ${ty.hp}</small></button>`;
    }).join('');

    const bossBtns = BOSS_KINDS.map(k => {
      const ty = ENEMY_TYPES[k];
      const tag = ty.cls === 'air' ? 'ВОЗД' : ty.cls === 'sea' ? 'МОРЕ' : 'ЗЕМЛЯ';
      return `<button class="dbg-spawn-btn boss" data-spawn="${k}"><b>${ty.names[0]}</b><small>${tag} · БОСС</small></button>`;
    }).join('');

    modal.innerHTML = `
      <div class="ctrl-card dbg-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">ТАКТИЧЕСКАЯ ПЕСОЧНИЦА И ДИАГНОСТИКА · [F4]</div>
            <h2>ДЕБАГ-МЕНЮ</h2>
          </div>
          <button class="hud-btn ctrl-back" id="dbgBtnClose">✕ ЗАКРЫТЬ [F4]</button>
        </div>

        <div class="dbg-status" id="dbgStatus">
          <span id="dbgStatEnemies">ВРАГОВ: 0</span>
          <span id="dbgStatProf">ПРОФИЛЬ: УР. 1 · XP 0 · ОЧК. 1</span>
          <span id="dbgStatFlags">БЕССМ: ВЫКЛ · БЕЗ КД: ВЫКЛ</span>
          <span id="dbgStatWx">ПОГОДА: ЯСНО</span>
        </div>
        <div class="dbg-toast" id="dbgToast"></div>

        <div class="ctrl-sec">БОЙ, ЧИТЫ И БЫСТРЫЕ ДЕЙСТВИЯ</div>
        <div class="dbg-actions">
          <button class="dbg-act-btn" id="dbgGod">🛡 БЕССМЕРТИЕ: ВЫКЛ</button>
          <button class="dbg-act-btn" id="dbgNoCd">⚡ БЕЗ КД: ВЫКЛ</button>
          <button class="dbg-act-btn" id="dbgRanges">◎ РАДИУСЫ ВРАГОВ: ВЫКЛ</button>
          <button class="dbg-act-btn" id="dbgChunks">▦ ЧАНКИ ЛАНДШАФТА: ВЫКЛ</button>
          <button class="dbg-act-btn" id="dbgHeal">❤ ПОЛНЫЙ РЕМОНТ (100%)</button>
          <button class="dbg-act-btn warn" id="dbgDmgSys">🔧 ТЕСТ: ПОВРЕДИТЬ СИСТЕМЫ</button>
          <button class="dbg-act-btn gold" id="dbgTailTest">🎯 ТЕСТ: ВРАГ НА ХВОСТ</button>
          <button class="dbg-act-btn warn" id="dbgSharkTest">🦈 ТЕСТ: АТАКА АКУЛЫ</button>
          <button class="dbg-act-btn" id="dbgAllies">✈ ВЫЗВАТЬ СОЮЗНИКОВ</button>
          <button class="dbg-act-btn" id="dbgBoostAlt">⬆ ВЫСОТА +1000 М</button>
          <button class="dbg-act-btn" id="dbgClearSpin">↺ СНЯТЬ ШТОПОР</button>
          <button class="dbg-act-btn warn" id="dbgBoomAll">💥 ВЗОРВАТЬ ВСЕХ ВРАГОВ</button>
          <button class="dbg-act-btn warn" id="dbgClearAll">🧹 ОЧИСТИТЬ ВСЕХ ВРАГОВ</button>
        </div>

        <div class="ctrl-sec">ПРОФИЛЬ, ПРОКАЧКА И ТЕСТ-РЕЖИМ</div>
        <div class="dbg-actions">
          <button class="dbg-act-btn gold" id="dbgTestUnlock">★ ТЕСТ: ОТКРЫТЬ ВСЁ</button>
          <button class="dbg-act-btn" id="dbgXp100">+100 XP</button>
          <button class="dbg-act-btn" id="dbgXp500">+500 XP</button>
          <button class="dbg-act-btn" id="dbgLvlUp">+1 УРОВЕНЬ</button>
          <button class="dbg-act-btn" id="dbgSp5">+5 ОЧКОВ</button>
          <button class="dbg-act-btn warn" id="dbgResetProf">🗑 СБРОС ПРОГРЕССА</button>
          <button class="dbg-act-btn" id="dbgExitTemp">↩ ВЕРНУТЬСЯ В ОСНОВУ</button>
        </div>

        <div class="ctrl-sec">ПОГОДА И АТМОСФЕРА</div>
        <div class="dbg-wx-row">
          <button class="dbg-wx-btn" data-wx="auto">АВТО</button>
          <button class="dbg-wx-btn" data-wx="0.15">ЯСНО</button>
          <button class="dbg-wx-btn" data-wx="0.48">ОБЛАЧНО</button>
          <button class="dbg-wx-btn" data-wx="0.68">ДОЖДЬ</button>
          <button class="dbg-wx-btn" data-wx="0.94">ШТОРМ</button>
          <button class="dbg-wx-btn gold" id="dbgLightning">⚡ УДАР МОЛНИИ</button>
          <button class="dbg-wx-btn" id="dbgCelestial">☾ СВЕТИЛО: АВТО</button>
        </div>

        <div class="ctrl-sec dbg-spawn-head">
          <span>СПАВН ВРАГОВ — СОПЕРНИКИ (НАШИ САМОЛЁТЫ · ИИ СОЮЗНИКОВ · УР. 3+)</span>
          <div class="dbg-spawn-opts">
            <div class="dbg-cnt-group">
              <button class="dbg-cnt-btn" data-cnt="1">x1</button>
              <button class="dbg-cnt-btn active" data-cnt="2">x2</button>
              <button class="dbg-cnt-btn" data-cnt="4">x4</button>
            </div>
            <label class="dbg-ace-chk"><input type="checkbox" id="dbgAceChk"><span>КАК АСЫ (+HP)</span></label>
          </div>
        </div>
        <div class="dbg-grid">${rivalBtns}</div>

        <div class="ctrl-sec">СПАВН ОБЫЧНЫХ ВРАГОВ (ВОЗДУХ · ЗЕМЛЯ · МОРЕ)</div>
        <div class="dbg-grid">${regBtns}</div>

        <div class="ctrl-sec">СПАВН БОССОВ (ВСЕ 9 СУПЕРБОССОВ)</div>
        <div class="dbg-grid bosses">${bossBtns}</div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.dbg = {
      modal, close: q('dbgBtnClose'), toast: q('dbgToast'),
      statEnemies: q('dbgStatEnemies'), statProf: q('dbgStatProf'), statFlags: q('dbgStatFlags'), statWx: q('dbgStatWx'),
      god: q('dbgGod'), noCd: q('dbgNoCd'), ranges: q('dbgRanges'), chunks: q('dbgChunks'), heal: q('dbgHeal'), dmgSys: q('dbgDmgSys'), tailTest: q('dbgTailTest'), sharkTest: q('dbgSharkTest'), allies: q('dbgAllies'),
      boostAlt: q('dbgBoostAlt'), clearSpin: q('dbgClearSpin'), boomAll: q('dbgBoomAll'), clearAll: q('dbgClearAll'),
      testUnlock: q('dbgTestUnlock'), xp100: q('dbgXp100'), xp500: q('dbgXp500'), lvlUp: q('dbgLvlUp'), sp5: q('dbgSp5'), resetProf: q('dbgResetProf'), exitTemp: q('dbgExitTemp'),
      lightning: q('dbgLightning'), celestial: q('dbgCelestial'), aceChk: q('dbgAceChk'),
      cntBtns: Array.from(modal.querySelectorAll('.dbg-cnt-btn')),
      wxBtns: Array.from(modal.querySelectorAll('.dbg-wx-btn[data-wx]')),
      spawnBtns: Array.from(modal.querySelectorAll('.dbg-spawn-btn'))
    };

    const note = msg => this.showDebugToast(msg);

    this.dbg.close.onclick = () => { SFX.click(); this.closeDebug(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeDebug(); } };

    for (const b of this.dbg.cntBtns) {
      b.onclick = () => { SFX.click(); this.dbgCount = +b.dataset.cnt; this.syncDebugUI(); };
    }
    this.dbg.aceChk.onchange = () => { this.dbgAce = this.dbg.aceChk.checked; };

    this.dbg.god.onclick = () => { SFX.click(); GAME.setGodMode(); this.syncDebugUI(); note(GAME.godMode ? '🛡 БЕССМЕРТИЕ ВКЛЮЧЕНО' : '🛡 БЕССМЕРТИЕ ВЫКЛЮЧЕНО'); };
    this.dbg.noCd.onclick = () => { SFX.click(); GAME.setNoCooldown(); this.syncDebugUI(); note(GAME.noCooldown ? '⚡ РЕЖИМ БЕЗ ПЕРЕЗАРЯДКИ ВКЛЮЧЕН' : '⚡ ПЕРЕЗАРЯДКА ВОЗВРАЩЕНА'); };
    this.dbg.ranges.onclick = () => { SFX.click(); GAME.setDebugRanges(); this.syncDebugUI(); note(GAME.debugRanges ? '◎ ПОКАЗ РАДИУСОВ ВРАГОВ ВКЛЮЧЕН (3D + РАДАР)' : '◎ ПОКАЗ РАДИУСОВ ВРАГОВ ВЫКЛЮЧЕН'); };
    this.dbg.chunks.onclick = () => { SFX.click(); GAME.setDebugChunks(); this.syncDebugUI(); note(GAME.debugChunks ? '▦ ПОКАЗ ЧАНКОВ ВКЛЮЧЕН (3D + МАТРИЦА 7×7 + РАДАР)' : '▦ ПОКАЗ ЧАНКОВ ВЫКЛЮЧЕН'); };
    this.dbg.heal.onclick = () => {
      SFX.unlockNode();
      GAME.hp = GAME.maxHp;
      GAME.repairSystems(1);
      if (!GAME.alive && GAME.state === 'play') GAME.startPlay(false);
      this.syncDebugUI();
      note(`❤ КОРПУС И ВСЕ СИСТЕМЫ ВОССТАНОВЛЕНЫ: ${GAME.hp}/${GAME.maxHp} HP`);
    };
    this.dbg.dmgSys.onclick = () => {
      GAME.debugDamageSystems();
      this.syncDebugUI();
      note('🔧 СИСТЕМЫ ПОВРЕЖДЕНЫ: КРЫЛО · ДВИГАТЕЛЬ · ИЛС');
    };
    this.dbg.tailTest.onclick = () => {
      if (GAME.state !== 'play') { SFX.warn(); note('⚠ ЗАПУСТИ ПОЛЁТ ЧТОБЫ ПРОТЕСТИРОВАТЬ ВРАГА НА ХВОСТЕ'); return; }
      if (ENEMIES.debugSpawnTailHunter()) {
        this.syncDebugUI();
        note('🎯 ВРАГ ПОСАЖЕН НА ХВОСТ! ЗАКРОЙ [F4]');
      } else {
        SFX.warn(); note('⚠ НЕ УДАЛОСЬ ЗАСПАВНИТЬ ПРЕСЛЕДОВАТЕЛЯ');
      }
    };
    this.dbg.sharkTest.onclick = () => {
      if (GAME.state !== 'play' || !GAME.alive) { SFX.warn(); note('⚠ ЗАПУСТИ ПОЛЁТ ЧТОБЫ ВЫЗВАТЬ АКУЛУ'); return; }
      this.closeDebug();
      GAME.triggerSharkAttack(true);
    };
    this.dbg.allies.onclick = () => {
      SFX.radio();
      CFG.allies = true;
      const made = ALLIES.airGroup(4);
      this.syncDebugUI();
      note(made > 0 ? `✈ ВЫЗВАНО СОЮЗНОЕ ЗВЕНО (${made})` : '✈ ЛИМИТ СОЮЗНИКОВ ДОСТИГНУТ');
    };
    this.dbg.boostAlt.onclick = () => {
      SFX.click();
      const p0 = SQUAD.planes[0];
      p0.pos.y = Math.min(CEIL - 10, p0.pos.y + 100);
      p0.speed = Math.max(p0.speed, 38);
      p0.vel.copy(p0.dir).multiplyScalar(p0.speed);
      ROUTE.syncToPlane(p0);
      note(`⬆ ВЫСОТА ПОДНЯТА ДО ${Math.round(p0.pos.y * 10)} М`);
    };
    this.dbg.clearSpin.onclick = () => {
      SFX.click();
      GAME.inSpin = false; GAME.spinEnergy = 0; GAME.spinGrace = 2.0; GAME.stalling = false;
      const p0 = SQUAD.planes[0];
      p0.speed = Math.max(p0.speed, AERO_CRUISE);
      p0.vel.copy(p0.dir).multiplyScalar(p0.speed);
      note('↺ ШТОПОР СНЯТ, СКОРОСТЬ ВОССТАНОВЛЕНА');
    };
    this.dbg.boomAll.onclick = () => {
      SFX.kill();
      const n = ENEMIES.debugClear(true);
      this.syncDebugUI();
      note(`💥 УНИЧТОЖЕНО ВРАГОВ: ${n}`);
    };
    this.dbg.clearAll.onclick = () => {
      SFX.click();
      const n = ENEMIES.debugClear(false);
      this.syncDebugUI();
      note(`🧹 УДАЛЕНО ВРАГОВ: ${n}`);
    };

    this.dbg.testUnlock.onclick = () => {
      GAME.triggerTestUnlockAll();
      this.syncDebugUI();
      note(PROGRESSION.testMode ? '★ ТЕСТ-РЕЖИМ ВКЛ: ВСЁ ОТКРЫТО (ПОВТОРНОЕ НАЖАТИЕ ВЕРНЁТ ПРОФИЛЬ)' : '↺ ТЕСТ-РЕЖИМ ВЫКЛ: ПРОФИЛЬ ВОЗВРАЩЁН');
    };
    this.dbg.xp100.onclick = () => { SFX.click(); GAME.debugGrantXP(100); this.syncDebugUI(); note('+100 XP НАЧИСЛЕНО'); };
    this.dbg.xp500.onclick = () => { SFX.click(); GAME.debugGrantXP(500); this.syncDebugUI(); note('+500 XP НАЧИСЛЕНО'); };
    this.dbg.lvlUp.onclick = () => { GAME.debugGrantLevel(1); this.syncDebugUI(); note(`★ УРОВЕНЬ ПОВЫШЕН ДО ${PROGRESSION.level} (+${SP_PER_LEVEL} ОЧК.)`); };
    this.dbg.sp5.onclick   = () => { GAME.debugGrantSP(5); this.syncDebugUI(); note(`★ +5 ОЧКОВ ПРОКАЧКИ (ВСЕГО ${PROGRESSION.sp})`); };
    this.dbg.resetProf.onclick = () => { GAME.resetProgress(); this.syncDebugUI(); note('🗑 ВРЕМЕННЫЙ ДЕБАГ-ПРОФИЛЬ СБРОШЕН (ОСНОВА НЕ ЗАТРОНУТА)'); };
    this.dbg.exitTemp.onclick = () => { SFX.click(); GAME.exitDebugProfile(); this.closeDebug(); };

    for (const b of this.dbg.wxBtns) {
      b.onclick = () => {
        SFX.click();
        const v = b.dataset.wx;
        if (v === 'auto') { ATMOS.wxOverride = null; note('ПОГОДА: АВТО (ДИНАМИЧЕСКАЯ)'); }
        else { ATMOS.wxOverride = parseFloat(v); ATMOS.wx = ATMOS.wxOverride; ATMOS.update(0.016); note(`ПОГОДА УСТАНОВЛЕНА: ${b.textContent}`); }
        this.updateBadges();
        this.syncDebugUI();
      };
    }
    this.dbg.lightning.onclick = () => {
      const ref = GAME.state === 'play' ? SQUAD.planes[0].pos : ROUTE.pos;
      ATMOS.spawnLightning(ref);
      SFX.thunder(0.95);
      note('⚡ РАЗРЯД МОЛНИИ ЗАПУЩЕН');
    };
    if (this.dbg.celestial) {
      this.dbg.celestial.onclick = () => {
        SFX.click();
        const m = ATMOS.cycleCelestialMode();
        this.syncDebugUI();
        note(m === 'moon' ? '☾ СВЕТИЛО: ЛУНА' : m === 'sun' ? '☀ СВЕТИЛО: СОЛНЦЕ' : '☾ СВЕТИЛО: АВТО (ПО ТЕМЕ)');
      };
    }

    for (const b of this.dbg.spawnBtns) {
      b.onclick = () => {
        const key = b.dataset.spawn;
        const ty = ENEMY_TYPES[key];
        if (!ty) return;
        const made = ENEMIES.debugSpawn(key, this.dbgCount, this.dbgAce);
        if (made > 0) {
          if (ty.boss) SFX.boss(); else SFX.click();
          const tag = this.dbgAce && !ty.boss && ty.cls === 'air' ? ' [АС]' : '';
          note(`✓ ЗАСПАВНЕН: ${ty.names[0]}${made > 1 ? ' x' + made : ''}${tag}`);
        } else {
          SFX.warn();
          note('⚠ НЕ УДАЛОСЬ ЗАСПАВНИТЬ (ЛИМИТ ПУЛА)');
        }
        this.syncDebugUI();
      };
    }
  },

  showDebugToast(msg) {
    const el = this.dbg && this.dbg.toast;
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(this._dbgToastT);
    this._dbgToastT = setTimeout(() => el.classList.remove('on'), 3200);
  },

  buildDebugAuthModal() {
    const modal = document.createElement('div');
    modal.id = 'dbgAuthModal';
    modal.className = 'ctrl-modal';
    modal.innerHTML = `
      <div class="ctrl-card cs-card">
        <div class="ctrl-head">
          <div>
            <div class="ctrl-kicker">ДОСТУП ОГРАНИЧЕН · [F4]</div>
            <h2>ПАРОЛЬ ДЕБАГ-МЕНЮ</h2>
          </div>
          <button class="hud-btn ctrl-back" id="dbgAuthCancel">✕ ОТМЕНА</button>
        </div>

        <p class="cs-desc" data-i18n-html>Для открытия дебаг-меню введите пароль.<br>При входе будет создан <b>временный дебаг-профиль</b> — прокачка и сохранения основы останутся нетронутыми.</p>

        <div class="cs-input-wrap">
          <input type="password" id="dbgAuthInput" class="cs-input" maxlength="16" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="Введите пароль...">
        </div>
        <div class="cs-err" id="dbgAuthErr"></div>

        <div class="cs-actions">
          <button class="hud-btn cs-submit" id="dbgAuthOk">✓ ОТКРЫТЬ ДЕБАГ</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const q = id => document.getElementById(id);
    this.dbgAuth = {
      modal, input: q('dbgAuthInput'), err: q('dbgAuthErr'),
      ok: q('dbgAuthOk'), cancel: q('dbgAuthCancel')
    };

    const submit = () => {
      const val = String(this.dbgAuth.input.value || '').trim();
      if (val !== '171220') {
        SFX.warn();
        this.dbgAuth.err.textContent = '⚠ НЕВЕРНЫЙ ПАРОЛЬ';
        this.dbgAuth.input.focus();
        this.dbgAuth.input.select();
        return;
      }
      SFX.unlockNode();
      this.debugAuthed = true;
      GAME.enterDebugProfile();
      this.closeDebugAuth(true);
      this.openDebug(true);
      this.showDebugToast('★ ВРЕМЕННЫЙ ДЕБАГ-ПРОФИЛЬ АКТИВЕН (ОСНОВА В БЕЗОПАСНОСТИ)');
    };

    this.dbgAuth.input.addEventListener('input', () => { this.dbgAuth.err.textContent = ''; });
    this.dbgAuth.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Escape') { e.preventDefault(); SFX.click(); this.closeDebugAuth(); }
    });
    this.dbgAuth.ok.onclick = submit;
    this.dbgAuth.cancel.onclick = () => { SFX.click(); this.closeDebugAuth(); };
    modal.onclick = e => { if (e.target === modal) { SFX.click(); this.closeDebugAuth(); } };
  },

  openDebugAuth() {
    if (this.dbgAuthOpen) return;
    this.dbgAuthOpen = true;
    GAME.openSettingsDrawer(false);
    if (GAME.state === 'play') {
      this.debugWasPaused = GAME.paused;
      GAME.paused = true;
      GAME.keys = {}; GAME.mouseL = GAME.mouseR = false; GAME.mouseDX = GAME.mouseDY = 0;
      GAME.closeWheel(false);
      GAME.resetOrdCam(false);
      GAME.releaseLock();
      this.hideModal();
    }
    if (this.dbgAuth.input) { this.dbgAuth.input.value = ''; this.dbgAuth.err.textContent = ''; }
    if (this.dbgAuth.modal) this.dbgAuth.modal.classList.add('on');
    setTimeout(() => { if (this.dbgAuthOpen && this.dbgAuth.input) this.dbgAuth.input.focus(); }, 35);
  },

  closeDebugAuth(silent) {
    if (!this.dbgAuthOpen) return;
    this.dbgAuthOpen = false;
    if (this.dbgAuth.modal) this.dbgAuth.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'play') {
      GAME.paused = this.debugWasPaused;
      if (!GAME.alive) this.showModal(GAME.deathTitle || 'БОРТ УНИЧТОЖЕН', true);
      else if (GAME.paused) this.showModal('ПАУЗА', false);
      else GAME.requestLock();
    }
  },

  toggleDebug() {
    if (this.debugOpen) { this.closeDebug(); return; }
    if (this.dbgAuthOpen) { this.closeDebugAuth(); return; }
    if (!this.debugAuthed) { this.openDebugAuth(); return; }
    this.openDebug();
  },

  openDebug(fromAuth) {
    if (this.debugOpen) return;
    this.debugOpen = true;
    GAME.openSettingsDrawer(false);
    if (GAME.state === 'play') {
      if (!fromAuth) this.debugWasPaused = GAME.paused;
      GAME.paused = true;
      GAME.keys = {}; GAME.mouseL = GAME.mouseR = false; GAME.mouseDX = GAME.mouseDY = 0;
      GAME.closeWheel(false);
      GAME.resetOrdCam(false);
      GAME.releaseLock();
      this.hideModal();
    }
    this.syncDebugUI();
    if (this.dbg.modal) this.dbg.modal.classList.add('on');
  },

  closeDebug(silent) {
    if (!this.debugOpen) return;
    this.debugOpen = false;
    if (this.dbg.modal) this.dbg.modal.classList.remove('on');
    if (silent) return;
    if (GAME.state === 'play') {
      GAME.paused = this.debugWasPaused;
      if (!GAME.alive) this.showModal(GAME.deathTitle || 'БОРТ УНИЧТОЖЕН', true);
      else if (GAME.paused) this.showModal('ПАУЗА', false);
      else GAME.requestLock();
    }
  },

  syncDebugUI() {
    if (!this.dbg.modal) return;
    const reqXP = PROGRESSION.xpForNext(PROGRESSION.level);
    this.dbg.statEnemies.textContent = `ВРАГОВ: ${ENEMIES.alive} (СОПЕРНИКИ: ${ENEMIES.list.filter(e => e.alive && e.ty.rival).length})`;
    this.dbg.statProf.textContent = `${PROGRESSION.tempMode ? '[ВРЕМ.] ' : ''}УР. ${PROGRESSION.level} · XP ${PROGRESSION.xp}/${reqXP} · ОЧК. ${PROGRESSION.sp}`;
    this.dbg.statFlags.textContent = `БЕССМ: ${GAME.godMode ? 'ВКЛ' : 'ВЫКЛ'} · БЕЗ КД: ${GAME.noCooldown ? 'ВКЛ' : 'ВЫКЛ'} · РАД: ${GAME.debugRanges ? 'ВКЛ' : 'ВЫКЛ'} · ЧНК: ${GAME.debugChunks ? 'ВКЛ' : 'ВЫКЛ'}`;
    this.dbg.statWx.textContent = `ПОГОДА: ${ATMOS.wxState}${ATMOS.wxOverride != null ? ' (ФИКС)' : ''}`;

    this.dbg.god.textContent = `🛡 БЕССМЕРТИЕ: ${GAME.godMode ? 'ВКЛ' : 'ВЫКЛ'}`;
    this.dbg.god.classList.toggle('active', GAME.godMode);
    this.dbg.noCd.textContent = `⚡ БЕЗ КД: ${GAME.noCooldown ? 'ВКЛ' : 'ВЫКЛ'}`;
    this.dbg.noCd.classList.toggle('active', GAME.noCooldown);
    this.dbg.ranges.textContent = `◎ РАДИУСЫ ВРАГОВ: ${GAME.debugRanges ? 'ВКЛ' : 'ВЫКЛ'}`;
    this.dbg.ranges.classList.toggle('active', GAME.debugRanges);
    this.dbg.chunks.textContent = `▦ ЧАНКИ ЛАНДШАФТА: ${GAME.debugChunks ? 'ВКЛ' : 'ВЫКЛ'}`;
    this.dbg.chunks.classList.toggle('active', GAME.debugChunks);
    this.dbg.testUnlock.textContent = PROGRESSION.testMode ? '↺ ТЕСТ: ВЕРНУТЬ ПРОФИЛЬ' : '★ ТЕСТ: ОТКРЫТЬ ВСЁ';
    this.dbg.testUnlock.classList.toggle('active', PROGRESSION.testMode);
    this.dbg.aceChk.checked = this.dbgAce;

    for (const b of this.dbg.cntBtns) b.classList.toggle('active', +b.dataset.cnt === this.dbgCount);
    for (const b of this.dbg.wxBtns) {
      const isAuto = b.dataset.wx === 'auto';
      const on = isAuto ? (ATMOS.wxOverride == null) : (ATMOS.wxOverride != null && Math.abs(ATMOS.wxOverride - parseFloat(b.dataset.wx)) < 0.05);
      b.classList.toggle('active', on);
    }
    if (this.dbg.celestial) {
      const cm = ATMOS.celestialMode || 'auto';
      this.dbg.celestial.textContent = cm === 'moon' ? '☾ СВЕТИЛО: ЛУНА' : cm === 'sun' ? '☀ СВЕТИЛО: СОЛНЦЕ' : '☾ СВЕТИЛО: АВТО';
      this.dbg.celestial.classList.toggle('active', cm !== 'auto');
    }
  }
});
