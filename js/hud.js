'use strict';
/* ===== Fighter Jet HUD, Main Menu, Dynamic 1..5 Weapon Bar, Wingman Wheel & Tactical Radar ===== */
const _hProj = new V3(), _hLead = new V3(), _hU0 = new V3(), _hR0 = new V3(), _hVel = new V3();
const RADAR_RANGES = [550, 950, 1500];
const RADAR_RES = 28;
const SPEED_RAYS = (() => {
  const arr = [], N = 68;
  let s = 94217;
  const sr = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < N; i++) {
    // Cluster extra rays toward the 4 diagonal screen corners while keeping full 360° perimeter coverage
    let ang = (i / N) * TAU + (sr() - 0.5) * 0.065;
    if (i >= 44) {
      const corner = (i % 4) * (Math.PI * 0.5) + Math.PI * 0.25;
      ang = corner + (sr() - 0.5) * 0.52;
    }
    const cornerW = Math.abs(Math.sin(2 * ang)); // 1.0 in corners, 0.0 on cardinal axes
    arr.push({
      ang,
      ca: Math.cos(ang),
      sa: Math.sin(ang),
      cornerW,
      phase: sr(),
      spd: 1.55 + sr() * 1.45,
      lenK: 0.72 + sr() * 0.68,
      width: 0.85 + sr() * 0.85,
      thr: cornerW > 0.55 ? sr() * 0.62 : (0.28 + sr() * 0.62)
    });
  }
  return arr;
})();

const CLOUD_WISPS = (() => {
  const arr = [], N = 34;
  let s = 48151;
  const sr = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * TAU + (sr() - 0.5) * 0.14;
    arr.push({
      ca: Math.cos(ang),
      sa: Math.sin(ang),
      cornerW: Math.abs(Math.sin(2 * ang)),
      phase: sr(),
      spd: 1.45 + sr() * 1.55,
      size: 16 + sr() * 34,
      stretch: 2.2 + sr() * 2.4,
      alpha: 0.45 + sr() * 0.55
    });
  }
  return arr;
})();

let HUD_FONT = '600 13px "Bahnschrift", "Consolas", "Lucida Console", monospace';
let HUD_FONT_SM = '600 11px "Bahnschrift", "Consolas", "Lucida Console", monospace';
let HUD_FONT_LG = '700 16px "Bahnschrift", "Consolas", "Lucida Console", monospace';

function slotsLabel(n) {
  return n === 1 ? '1 ПОДВЕС' : n < 5 ? `${n} ПОДВЕСА` : `${n} ПОДВЕСОВ`;
}

function weaponDmgLabel(w) {
  if (!w) return '';
  if (w.id === 'tls') return `${w.dmg}/ТИК`;
  if (w.cluster > 1) return `${w.dmg}×${w.cluster}`;
  if (w.salvo > 1) return `${w.dmg}×${w.salvo}`;
  if (w.count > 1) return `${w.dmg}×${w.count}`;
  return String(w.dmg);
}

function weaponIconSVG(kind) {
  switch (kind) {
    case 'gun':
      return `<svg viewBox="0 0 36 22" class="w-ico"><line x1="4" y1="7" x2="24" y2="7"/><line x1="4" y1="11" x2="30" y2="11"/><line x1="4" y1="15" x2="24" y2="15"/><path d="M29 11 L33 9 M29 11 L33 13"/></svg>`;
    case 'msl':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M6 11 L26 11 L32 11 M26 8 L32 11 L26 14"/><path d="M8 6 L12 11 L8 16 M18 8 L20 11 L18 14"/></svg>`;
    case 'bvr':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M4 11 L33 11 L27 8 M33 11 L27 14"/><path d="M7 6 L11 11 L7 16 M16 7 L19 11 L16 15"/></svg>`;
    case 'qaam':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M5 15 Q16 15 22 9 L31 6"/><path d="M26 5 L31 6 L29 11"/><circle cx="31" cy="6" r="2"/></svg>`;
    case 'aam4':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M6 5 L28 5 L24 3 M6 9 L31 9 L27 7 M6 13 L31 13 L27 15 M6 17 L28 17 L24 19"/></svg>`;
    case 'agm':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M6 6 L24 14 L29 16"/><path d="M22 16 L29 16 L26 10"/><line x1="4" y1="19" x2="32" y2="19"/></svg>`;
    case 'lagm':
      return `<svg viewBox="0 0 36 22" class="w-ico"><polygon points="6,8 25,8 32,11 25,14 6,14"/><path d="M10 4 L15 8 M10 18 L15 14 M4 11 L6 11"/></svg>`;
    case 'bomb':
      return `<svg viewBox="0 0 36 22" class="w-ico"><ellipse cx="21" cy="11" rx="9" ry="5"/><path d="M7 6 L13 9 L13 13 L7 16 Z"/></svg>`;
    case 'fab':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M12 6 L25 6 Q32 11 25 16 L12 16 Z"/><path d="M5 5 L12 8 M5 17 L12 14 M5 5 L5 17"/></svg>`;
    case 'cbu':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M6 7 L19 7 L23 11 L19 15 L6 15 Z"/><circle cx="27" cy="6" r="1.6"/><circle cx="31" cy="11" r="1.6"/><circle cx="27" cy="16" r="1.6"/></svg>`;
    case 'faeb':
      return `<svg viewBox="0 0 36 22" class="w-ico"><circle cx="18" cy="11" r="8"/><circle cx="18" cy="11" r="3.5"/><line x1="18" y1="1" x2="18" y2="5"/><line x1="18" y1="17" x2="18" y2="21"/><line x1="8" y1="11" x2="12" y2="11"/><line x1="24" y1="11" x2="28" y2="11"/></svg>`;
    case 'rktl':
      return `<svg viewBox="0 0 36 22" class="w-ico"><rect x="6" y="5" width="12" height="12" rx="2"/><line x1="21" y1="7" x2="31" y2="7"/><line x1="21" y1="11" x2="33" y2="11"/><line x1="21" y1="15" x2="31" y2="15"/></svg>`;
    case 'tls':
      return `<svg viewBox="0 0 36 22" class="w-ico"><line x1="3" y1="11" x2="33" y2="11"/><path d="M24 5 L30 11 L24 17 M15 7 L19 11 L15 15"/></svg>`;
    case 'empty':
      return `<svg viewBox="0 0 36 22" class="w-ico w-empty"><line x1="8" y1="11" x2="28" y2="11" stroke-dasharray="4 3"/></svg>`;
    case 'mystery':
      return `<svg viewBox="0 0 36 22" class="w-ico w-myst"><rect x="7" y="2" width="22" height="18" rx="3" stroke-dasharray="3 2"/><text x="18" y="15.5" text-anchor="middle" font-size="13" font-weight="bold" fill="currentColor" stroke="none">?</text></svg>`;
    default:
      return `<svg viewBox="0 0 36 22" class="w-ico"><circle cx="18" cy="11" r="6"/></svg>`;
  }
}


function modIconSVG(kind) {
  switch (kind) {
    case 'armor':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M18 2 L28 5 V11 C28 16 23 19 18 21 C13 19 8 16 8 11 V5 Z"/><path d="M18 6 V16 M13 11 H23"/></svg>`;
    case 'repair':
      return `<svg viewBox="0 0 36 22" class="w-ico"><circle cx="18" cy="11" r="7.5" stroke-dasharray="6 3"/><path d="M18 7 V15 M14 11 H22"/></svg>`;
    case 'gsuit':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M10 18 L14 6 H22 L26 18"/><circle cx="18" cy="4" r="2"/><path d="M12 12 H24"/></svg>`;
    case 'engine':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M5 7 H21 L27 11 L21 15 H5 Z"/><path d="M27 8 L33 11 L27 14 M28 11 H34"/></svg>`;
    case 'agile':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M7 15 C11 5 25 5 29 15"/><path d="M24 12 L29 15 L31 9"/><path d="M13 17 L18 11 L23 17"/></svg>`;
    case 'flares':
      return `<svg viewBox="0 0 36 22" class="w-ico"><circle cx="11" cy="15" r="2.2"/><circle cx="18" cy="9" r="2.6"/><circle cx="26" cy="14" r="2.2"/><path d="M18 3 V6 M18 12 V15 M13 9 H15 M21 9 H23"/></svg>`;
    case 'seeker':
      return `<svg viewBox="0 0 36 22" class="w-ico"><circle cx="18" cy="11" r="7.5"/><circle cx="18" cy="11" r="2.5"/><path d="M18 1 V5 M18 17 V21 M8 11 H12 M24 11 H28"/></svg>`;
    case 'guncool':
      return `<svg viewBox="0 0 36 22" class="w-ico"><line x1="4" y1="8" x2="26" y2="8"/><line x1="4" y1="14" x2="26" y2="14"/><path d="M10 5 V17 M16 5 V17 M22 5 V17 M29 11 L33 8 M29 11 L33 14"/></svg>`;
    case 'reload':
      return `<svg viewBox="0 0 36 22" class="w-ico"><path d="M26 9 A8 8 0 1 0 25 15"/><path d="M22 9 H27 V4"/></svg>`;
    case 'mystery':
      return weaponIconSVG('mystery');
    default:
      return weaponIconSVG('empty');
  }
}

/* Full-card SVG padlock overlay so locked / buyable / mystery items are unmistakably clear */
function cardLockOverlay(mode, label) {
  // mode: 'mystery' | 'locked' | 'available' | 'incompat'
  const isOpen = mode === 'available';
  const shackle = isOpen
    ? '<path class="cl-shackle" d="M22 25 V17 a10 10 0 0 1 19 -3"/>'
    : '<path class="cl-shackle" d="M22 26 V18 a10 10 0 0 1 20 0 V26"/>';
  const center = mode === 'mystery'
    ? '<text x="32" y="47" text-anchor="middle" class="cl-q">?</text>'
    : '<circle class="cl-key" cx="32" cy="39" r="3.4"/><path class="cl-key" d="M32 42.2 L32 48.5"/>';
  return `
    <div class="card-lock cl-${mode}" aria-hidden="true">
      <svg viewBox="0 0 64 64" class="cl-svg">
        ${shackle}
        <rect class="cl-body" x="14" y="26" width="36" height="28" rx="4"/>
        ${center}
      </svg>
      ${label ? `<span class="cl-pill">${label}</span>` : ''}
    </div>
  `;
}

const HUD = {
  el: {}, menu: {}, ctrl: {}, hangar: {}, tree: {}, guide: {}, ency: {}, credits: {}, callsign: {},
  controlsOpen: false, controlsFrom: 'menu', settingsOpen: false,
  hangarOpen: false, hangarMode: 'weap', hangarSlot: 0, hangarModSlot: 0, hangarViewId: null,
  treeOpen: false, treeTab: 'ac',
  guideOpen: false, guideTab: 'flight',
  encyOpen: false, encySide: 'enemy', encyCat: 'all', encyView: 'iso', encyQuery: '',
  creditsOpen: false,
  langModal: {}, eaModal: {}, langOpen: false, eaOpen: false, callsignOpen: false, callsignPrompted: false,
  dbg: {}, dbgAuth: {}, debugOpen: false, dbgAuthOpen: false, debugAuthed: false, debugWasPaused: false, dbgCount: 2, dbgAce: false,
  hCanvas: null, hCtx: null, hW: 0, hH: 0, hPR: 1, uiScale: 1, radarScale: 1, wheelScale: 1,
  rCanvas: null, rCtx: null, rSize: 164,
  rMap: null, rMapCtx: null, rMapImg: null, rMapT: 0, rMapRange: 0,
  radarIdx: 1,
  showHorizon: true,
  _lastPrompt: '', _lastPromptCls: '', _dom: {},
  get radarRange() { return RADAR_RANGES[this.radarIdx]; },

  init() {
    this.buildMenu();
    this.buildHangarSubmenu();
    this.buildTechTreeSubmenu();
    this.buildGuideSubmenu();
    this.buildEncySubmenu();
    this.buildCreditsSubmenu();
    this.buildLangModal();
    this.buildEarlyAccessModal();
    this.buildCallsignModal();
    this.buildDebugAuthModal();
    this.buildDebugMenu();
    this.buildHUD();
    this.resize();
  },

  resize() {
    const rawW = Math.max(1, window.innerWidth);
    const rawH = Math.max(1, window.innerHeight);
    const a11y = (typeof CFG !== 'undefined' && CFG.a11y) ? CFG.a11y : {};
    const uMul = clamp((a11y.uiScale || 100) / 100, 0.80, 1.50);
    const fMul = clamp((a11y.fontScale || 100) / 100, 1.00, 1.50);
    const rMul = clamp((a11y.radarScale || 100) / 100, 0.80, 1.80);
    const wMul = clamp((a11y.wheelScale || 100) / 100, 0.80, 1.60);
    const baseU = clamp(Math.min(rawH / 1080, rawW / 1600), 0.62, 2.25);
    const u = clamp(baseU * uMul, 0.55, 2.65);
    this.uiScale = u;
    this.fontScale = fMul;
    this.radarScale = rMul;
    const vh = rawH / u, vw = rawW / u;
    this.wheelScale = Math.min(wMul, Math.max(0.75, (Math.min(vw, vh) * 0.46) / 254));
    document.documentElement.style.setProperty('--ui', u.toFixed(4));
    document.documentElement.style.setProperty('--fs', fMul.toFixed(4));
    document.documentElement.style.setProperty('--radar', rMul.toFixed(4));
    const fFam = '"Bahnschrift", "Consolas", "Lucida Console", monospace';
    const fWgt = a11y.highContrast ? '700' : '600';
    HUD_FONT    = `${fWgt} ${Math.round(13 * fMul)}px ${fFam}`;
    HUD_FONT_SM = `${fWgt} ${Math.round(11 * fMul)}px ${fFam}`;
    HUD_FONT_LG = `700 ${Math.round(16 * fMul)}px ${fFam}`;
    if (!this.hCanvas) return;
    const isLow = typeof CFG !== 'undefined' && CFG.graphics === 'low';
    this.hPR = (isLow || (rawW * rawH >= 3000 * 1700)) ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this._fxGradW = 0; this._fxGradH = 0;
    // Virtual 1080p-normalized logical coordinates so HUD & Fighter Reticle scale identically on 720p, 1080p, 2K & 4K!
    this.hW = rawW / u;
    this.hH = rawH / u;
    this.hCanvas.width = Math.max(1, Math.floor(rawW * this.hPR));
    this.hCanvas.height = Math.max(1, Math.floor(rawH * this.hPR));
    if (this.rCanvas) {
      const s = Math.max(1, Math.floor(this.rSize * rMul * u * this.hPR));
      this.rCanvas.width = s;
      this.rCanvas.height = s;
    }
  },

  /* ---- Transparent Main Menu ---- */
  buildMenu() {
    const root = document.createElement('div');
    root.id = 'mainMenu';
    root.innerHTML = `
      <div class="menu-wrap">
        <div class="menu-kicker">ТАКТИЧЕСКИЙ АВИАСИМУЛЯТОР</div>
        <div class="menu-title-row">
          <h1 class="menu-title">WIREFRAME<br>SKIES</h1>
          <span class="menu-ea-badge" id="menuEaBadge">РАННИЙ ДОСТУП</span>
        </div>
        <div class="menu-sub">ЭСКАДРИЛЬЯ «СТРАЙДЕР» · БОЕВОЙ ЭФИР</div>
        <div class="menu-prof" id="menuProf">
          <div class="mp-top">
            <span class="mp-id"><span id="mpLvl">ПРОФИЛЬ · УРОВЕНЬ 1</span><button class="mp-edit" id="mpEditCs" title="Сменить позывной">✎</button></span>
            <b id="mpSp">ОЧКИ: 1</b>
          </div>
          <div class="mp-bar"><i id="mpFill"></i></div>
          <div class="mp-xp" id="mpXp">XP 0 / 120</div>
        </div>
        <div class="menu-best" id="menuBest"></div>
        <div class="menu-btns">
          <button class="menu-btn primary" id="mBtnPlay"><span>▶ ИГРАТЬ</span><small>ВВОД</small></button>
          <button class="menu-btn" id="mBtnHangar"><span>✈ АНГАР</span><small id="mHangarVal">F-16C · 3 ПОДВЕСА</small></button>
          <button class="menu-btn" id="mBtnTree"><span>★ ПРОКАЧКА</span><small id="mTreeVal">ДРЕВО · 1 ОЧК.</small></button>
          <button class="menu-btn" id="mBtnGuide"><span>📘 ОБУЧЕНИЕ</span><small>ПОДСКАЗКИ И МЕХАНИКИ</small></button>
          <button class="menu-btn" id="mBtnEncy"><span>📖 ЭНЦИКЛОПЕДИЯ</span><small>О ТЕХНИКЕ</small></button>
          <button class="menu-btn" id="mBtnSettings"><span>⚙ НАСТРОЙКИ</span><small id="mCtrlVal">УПРАВЛЕНИЕ, ГРАФИКА, ЦВЕТА</small></button>
          <button class="menu-btn" id="mBtnWall"><span>👁 РЕЖИМ ОБОЕВ</span><small>АВТОПИЛОТ</small></button>
          <button class="menu-btn" id="mBtnCredits"><span>✦ АВТОРЫ</span><small>О ПРОЕКТЕ</small></button>
        </div>
        <div class="menu-hint menu-ver">
          ВЕРСИЯ ИГРЫ: <b>${window.GAME_VERSION || ''}</b>
        </div>
      </div>
      <div class="menu-corner-bar" id="menuCorner">
        <a class="ms-btn ms-changelog" id="mBtnChangelog" href="changelog.html" target="_blank" rel="noopener noreferrer">
          <span class="ms-ico">▤</span><span>ИСТОРИЯ ВЕРСИЙ</span><span class="ms-ext">↗</span>
        </a>
        <div class="menu-support" id="menuSupport">
          <div class="ms-pop" id="mSupportPop">
            <div class="ms-note">Добровольная поддержка развития игры</div>
            <a class="ms-link" href="https://boosty.to/zvx/donate" target="_blank" rel="noopener noreferrer">
              <span class="ms-link-info"><strong data-no-i18n>Boosty</strong><small>Поддержка на Boosty</small></span>
              <span class="ms-arr">↗</span>
            </a>
            <a class="ms-link" href="https://yoomoney.ru/fundraise/1LPL4SLOERU.261126" target="_blank" rel="noopener noreferrer">
              <span class="ms-link-info"><strong>ЮMoney</strong><small>Перевод через ЮMoney</small></span>
              <span class="ms-arr">↗</span>
            </a>
          </div>
          <button class="ms-btn" id="mBtnSupport" type="button" aria-expanded="false">
            <span class="ms-ico">♡</span><span>ПОДДЕРЖАТЬ ПРОЕКТ</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    const q = id => document.getElementById(id);
    this.menu = {
      root, best: q('menuBest'), ctrlVal: q('mCtrlVal'),
      mpLvl: q('mpLvl'), mpEditCs: q('mpEditCs'), mpSp: q('mpSp'), mpFill: q('mpFill'), mpXp: q('mpXp'),
      play: q('mBtnPlay'), hangar: q('mBtnHangar'), hangarVal: q('mHangarVal'),
      tree: q('mBtnTree'), treeVal: q('mTreeVal'),
      guide: q('mBtnGuide'), ency: q('mBtnEncy'),
      settings: q('mBtnSettings'), wall: q('mBtnWall'), changelog: q('mBtnChangelog'), credits: q('mBtnCredits'),
      support: q('menuSupport'), supportBtn: q('mBtnSupport')
    };
    this.menu.play.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); GAME.startPlay(false); };
    this.menu.hangar.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); this.openHangar(); };
    this.menu.tree.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); this.openTechTree(); };
    this.menu.guide.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); this.openGuide(); };
    this.menu.ency.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); this.openEncy(); };
    this.menu.settings.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); GAME.openSettingsDrawer(true); };
    this.menu.wall.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); GAME.enterWallpaper(); };
    if (this.menu.changelog) this.menu.changelog.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); };
    this.menu.credits.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); this.openCredits(); };
    if (this.menu.mpEditCs) this.menu.mpEditCs.onclick = () => { SFX.unlock(); SFX.click(); this.closeSupport(); this.openCallsign(true); };
    if (this.menu.supportBtn) {
      this.menu.supportBtn.onclick = e => {
        e.stopPropagation();
        SFX.unlock(); SFX.click();
        const open = this.menu.support.classList.toggle('open');
        this.menu.supportBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      document.addEventListener('click', e => {
        if (this.menu.support && this.menu.support.classList.contains('open') && !this.menu.support.contains(e.target)) {
          this.closeSupport();
        }
      });
    }
  },

  closeSupport() {
    if (!this.menu || !this.menu.support) return;
    this.menu.support.classList.remove('open');
    if (this.menu.supportBtn) this.menu.supportBtn.setAttribute('aria-expanded', 'false');
  },

  openControls(from) {
    if (window.SETTINGS_UI) window.SETTINGS_UI.open('controls', from || (GAME.state === 'menu' ? 'menu' : 'pause'));
  },

  closeControls(silent) {
    this.controlsOpen = false;
    if (silent && window.SETTINGS_UI && window.SETTINGS_UI.isOpen()) window.SETTINGS_UI.close(true);
  },

  syncControlUI() {
    if (typeof window.syncControlSettingsUI === 'function') window.syncControlSettingsUI();
  },

  /* ---- Fighter HUD Container (Dynamic 1..5 Weapon Bar + Flash Action Prompts + Ordnance Cam Banner) ---- */
  buildHUD() {
    const root = document.createElement('div');
    root.id = 'hud';
    if (GAME.state !== 'play') root.classList.add('off');
    root.innerHTML = `
      <canvas id="hudHorizon"></canvas>
      <div class="hud-flash" id="hudFlash"></div>
      <div class="hud-g-fx" id="hudGFx"><div class="hud-gloc-lbl" id="hudGlocLbl">ПОТЕРЯ СОЗНАНИЯ</div></div>
      <div class="hud-radar-wrap" id="hudRadarWrap">
        <canvas id="hudRadar"></canvas>
        <div class="hud-radar-tag" id="hudRadarTag">[M] РАДАР 9.5 КМ</div>
      </div>
      <div class="hud-top">
        <div class="hud-ordcam" id="hudOrdCam">◎ КАМЕРА ВООРУЖЕНИЯ · АВТОПИЛОТ АКТИВЕН</div>
        <div class="hud-lvlup" id="hudLvlUp">★ УРОВЕНЬ ПОВЫШЕН!</div>
        <div class="hud-boss" id="hudBoss">
          <div class="hud-boss-name" id="hudBossName">БОСС</div>
          <div class="hud-boss-bar"><i id="hudBossFill"></i></div>
        </div>
        <div class="hud-warn" id="hudWarn">⚠ РАКЕТА НА ХВОСТЕ — ЖМИ [X] ЛОВУШКИ!</div>
      </div>
      <div class="hud-lockhint" id="hudLockHint">КЛИКНИ ПО ЭКРАНУ ДЛЯ ЗАХВАТА МЫШИ</div>
      <div class="hud-tr">
        <div class="hud-score" id="hudScore">000000</div>
        <div class="hud-sub" id="hudSub">СБИТО 0 · РЕКОРД 0</div>
        <div class="hud-xp"><span id="hudXpTxt">УР. 1 · ОПЫТ 0/120</span><div class="hud-xp-bar"><i id="hudXpFill"></i></div></div>
        <div class="hud-badges" id="hudBadges"></div>
        <div class="hud-feed" id="hudFeed"></div>
      </div>
      <div class="hud-bottom-dock" id="hudDock">
        <div class="hud-wtoast" id="hudWToast"></div>
        <div class="hud-wprompts" id="hudWPrompts">
          <span class="wp-pill gun" id="wpGun">[ЛКМ] ПУШКА</span>
          <span class="wp-pill act" id="wpAct">[ПКМ] ПУСК</span>
        </div>
        <div class="hud-wbar" id="hudWbar">
          <div class="hud-wslot" data-slot="0" id="wSlot0"><span class="ws-num">1</span><span class="ws-key" id="wKey0">ПКМ</span><div class="ws-ico" id="wIco0"></div><div class="ws-name" id="wName0"></div><div class="ws-bar"><i id="wFill0"></i></div></div>
          <div class="hud-wslot" data-slot="1" id="wSlot1"><span class="ws-num">2</span><span class="ws-key" id="wKey1">ПКМ</span><div class="ws-ico" id="wIco1"></div><div class="ws-name" id="wName1"></div><div class="ws-bar"><i id="wFill1"></i></div></div>
          <div class="hud-wslot" data-slot="2" id="wSlot2"><span class="ws-num">3</span><span class="ws-key" id="wKey2">ПРБ</span><div class="ws-ico" id="wIco2"></div><div class="ws-name" id="wName2"></div><div class="ws-bar"><i id="wFill2"></i></div></div>
          <div class="hud-wslot" data-slot="3" id="wSlot3"><span class="ws-num">4</span><span class="ws-key" id="wKey3">ПКМ</span><div class="ws-ico" id="wIco3"></div><div class="ws-name" id="wName3"></div><div class="ws-bar"><i id="wFill3"></i></div></div>
          <div class="hud-wslot" data-slot="4" id="wSlot4"><span class="ws-num">5</span><span class="ws-key" id="wKey4">ПРБ</span><div class="ws-ico" id="wIco4"></div><div class="ws-name" id="wName4"></div><div class="ws-bar"><i id="wFill4"></i></div></div>
        </div>
      </div>
      <button class="hud-autopilot" id="hudAutoBtn">РЕЖИМ ОБОЕВ — [ESC] ИЛИ [O] В ГЛАВНОЕ МЕНЮ</button>
      <div class="hud-modal" id="hudModal">
        <div class="hud-card" id="hudCard">
          <h2 id="hudModalTitle">ПАУЗА</h2>
          <div class="hud-stats" id="hudStats"></div>
          <div class="hud-btns">
            <button class="hud-btn" id="btnResume">▶ ПРОДОЛЖИТЬ</button>
            <button class="hud-btn" id="btnRestart">↻ ЗАНОВО</button>
            <button class="hud-btn" id="btnSettings">⚙ НАСТРОЙКИ</button>
            <button class="hud-btn" id="btnMenu">⌂ В МЕНЮ</button>
          </div>
        </div>
        <div class="death-credit" id="hudDeathCredit">
          <div class="dc-author">АВТОР ИГРЫ: <b>ZVX</b></div>
          <a class="dc-link" href="https://www.twitch.tv/vzvxv/about" target="_blank" rel="noopener noreferrer">https://www.twitch.tv/vzvxv/about</a>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    const q = id => document.getElementById(id);
    this.el = {
      root, flash: q('hudFlash'), gFx: q('hudGFx'), glocLbl: q('hudGlocLbl'), ordCam: q('hudOrdCam'), lvlUp: q('hudLvlUp'), xpTxt: q('hudXpTxt'), xpFill: q('hudXpFill'),
      boss: q('hudBoss'), bossName: q('hudBossName'), bossFill: q('hudBossFill'),
      warn: q('hudWarn'), lockHint: q('hudLockHint'), score: q('hudScore'), sub: q('hudSub'),
      badges: q('hudBadges'), feed: q('hudFeed'),
      radarWrap: q('hudRadarWrap'), radarTag: q('hudRadarTag'),
      wToast: q('hudWToast'), wpGun: q('wpGun'), wpAct: q('wpAct'),
      wSlots: [0, 1, 2, 3, 4].map(i => ({ el: q(`wSlot${i}`), key: q(`wKey${i}`), ico: q(`wIco${i}`), name: q(`wName${i}`), fill: q(`wFill${i}`) })),
      modal: q('hudModal'), card: q('hudCard'), title: q('hudModalTitle'), stats: q('hudStats'),
      btnResume: q('btnResume'), btnRestart: q('btnRestart'),
      btnSettings: q('btnSettings'), btnMenu: q('btnMenu'), autoBtn: q('hudAutoBtn'), deathCredit: q('hudDeathCredit')
    };
    // Pre-bake 64x64 soft mist puff sprite once (eliminates 42 per-frame radial gradients during cloud fly-through!)
    const pc = document.createElement('canvas'); pc.width = 64; pc.height = 64;
    const pg = pc.getContext('2d');
    const rg = pg.createRadialGradient(32, 32, 3, 32, 32, 32);
    rg.addColorStop(0.0, 'rgba(244, 251, 255, 0.85)');
    rg.addColorStop(0.55, 'rgba(228, 242, 255, 0.40)');
    rg.addColorStop(1.0, 'rgba(228, 242, 255, 0)');
    pg.fillStyle = rg; pg.fillRect(0, 0, 64, 64);
    this._cloudPuff = pc;

    this.hCanvas = q('hudHorizon');
    this.hCtx = this.hCanvas.getContext('2d');
    this.rCanvas = q('hudRadar');
    this.rCtx = this.rCanvas.getContext('2d');
    if (typeof I18N !== 'undefined' && I18N.hookCanvas) { I18N.hookCanvas(this.hCtx); I18N.hookCanvas(this.rCtx); }

    this.rMap = document.createElement('canvas');
    this.rMap.width = this.rMap.height = RADAR_RES;
    this.rMapCtx = this.rMap.getContext('2d');
    this.rMapImg = this.rMapCtx.createImageData(RADAR_RES, RADAR_RES);

    this.el.btnResume.onclick = () => { SFX.click(); GAME.togglePause(false); };
    this.el.btnRestart.onclick = () => { SFX.click(); GAME.startPlay(true); };
    this.el.btnSettings.onclick = () => { SFX.click(); GAME.openSettingsDrawer(true); };
    this.el.btnMenu.onclick = () => { SFX.click(); GAME.returnToMenu(); };
    this.el.autoBtn.onclick = () => { SFX.click(); GAME.returnToMenu(); };
  },

  syncWeaponBar() {
    if (!this.el.wSlots) return;
    const ac = GAME.aircraft, l = GAME.loadout;
    const kGun = GAME.keyLbl('fireGun'), kWpn = GAME.keyLbl('fireWeapon'), kBmb = GAME.keyLbl('dropBomb', true);
    if (this.el.wpGun) this.el.wpGun.textContent = `[${kGun}] ${ac.gun.short}`;
    for (let i = 0; i < 5; i++) {
      const s = this.el.wSlots[i];
      const show = i < ac.slots;
      s.el.style.display = show ? '' : 'none';
      if (!show) continue;
      const wid = l[i];
      const w = wid ? (WEAPON_BY_ID[wid] || null) : null;
      s.ico.innerHTML = weaponIconSVG(w ? w.icon : 'empty');
      s.name.textContent = w ? w.name : 'ПУСТО';
      s.key.textContent = !w ? '---' : w.cat === 'bomb' ? kBmb : kWpn;
      const numEl = s.el.querySelector('.ws-num');
      if (numEl) numEl.textContent = GAME.keyLbl('slot' + (i + 1), true);
      s.el.classList.toggle('active', GAME.activeSlot === i);
      s.el.classList.toggle('bomb', !!(w && w.cat === 'bomb'));
      s.el.classList.toggle('empty', !w);
    }
  },

  updateWeaponBarAndPrompts() {
    if (!this.el.wSlots) return;
    const ac = GAME.aircraft, l = GAME.loadout, D = this._dom;
    const cdMul = GAME.getTuningBonuses().weapCdMul;
    for (let i = 0; i < ac.slots; i++) {
      const s = this.el.wSlots[i];
      const wid = l[i];
      const w = wid ? (WEAPON_BY_ID[wid] || null) : null;
      const wStr = !w ? '0%' : (GAME.slotCd[i] <= 0 ? '100.0%' : `${(clamp(1 - GAME.slotCd[i] / Math.max(0.1, w.cd * cdMul), 0, 1) * 100).toFixed(1)}%`);
      const isCd = !!(w && GAME.slotCd[i] > 0);
      const kw = `sw${i}`, kc = `sc${i}`;
      if (D[kw] !== wStr) { D[kw] = wStr; s.fill.style.width = wStr; }
      if (D[kc] !== isCd) { D[kc] = isCd; s.el.classList.toggle('cd', isCd); }
    }

    // Live Gun Heat / Overheat pill ([ЛКМ] M61 + inline bottom heat gauge)
    if (this.el.wpGun) {
      const gh = clamp(GAME.gunHeat || 0, 0, 1);
      const ghPct = Math.round(gh * 100);
      const gOh = !!GAME.gunOverheated;
      const gHot = !gOh && gh >= 0.65;
      const gShort = ac.gun.short;
      const kGunL = GAME.keyLbl('fireGun');
      const gTxt = gOh ? `⚠ ${gShort} ПЕРЕГРЕВ ${ghPct}%` : gHot ? `[${kGunL}] ${gShort} · ${ghPct}%` : `[${kGunL}] ${gShort}`;
      const gCls = gOh ? 'wp-pill gun overheat' : gHot ? 'wp-pill gun hot' : 'wp-pill gun';
      const ghCss = `${ghPct}%`;
      if (D.wpGunTxt !== gTxt) { D.wpGunTxt = gTxt; this.el.wpGun.textContent = gTxt; }
      if (D.wpGunCls !== gCls) { D.wpGunCls = gCls; this.el.wpGun.className = gCls; }
      if (D.wpGunFill !== ghCss) { D.wpGunFill = ghCss; this.el.wpGun.style.setProperty('--gh', ghCss); }
    }

    // Flash toast above weapon prompts
    const wt = this.el.wToast;
    if (wt) {
      const on = GAME.weapToastT > 0;
      const txt = on ? GAME.weapToast : '';
      const warn = on && !!GAME.weapToastWarn;
      if (D.wtOn !== on) { D.wtOn = on; wt.classList.toggle('on', on); }
      if (D.wtWarn !== warn) { D.wtWarn = warn; wt.classList.toggle('warn', warn); }
      if (on && D.wtTxt !== txt) { D.wtTxt = txt; wt.textContent = txt; }
    }

    // Contextual flash-style action prompt for selected weapon (tells player exactly what to press!)
    const w = GAME.getActiveWeapon();
    const cd = GAME.slotCd[GAME.activeSlot] || 0;
    const bombFlying = !!(GAME.lastBomb && GAME.lastBomb.on);
    const mslFlying  = !!(GAME.lastMissile && GAME.lastMissile.on);

    const kB = GAME.keyLbl('dropBomb'), kW = GAME.keyLbl('fireWeapon'), kL = GAME.keyLbl('lockAim'), kG = GAME.keyLbl('fireGun');
    let text = '', cls = 'wp-pill act';
    if (GAME.ordCam.active) {
      const k = GAME.ordCam.type === 'bomb' ? kB : kW;
      text = `ОТПУСТИ [${k}] ДЛЯ ВОЗВРАТА В КАБИНУ`;
      cls = 'wp-pill act pulse';
    } else if (w && w.cat === 'bomb') {
      if (cd <= 0) {
        text = `[${kB}] СБРОС ${w.name} · УДЕРЖ. [${kB}] КАМЕРА`;
        cls = 'wp-pill act bomb-rdy';
      } else if (bombFlying) {
        text = `◎ УДЕРЖ. [${kB}] — КАМЕРА БОМБЫ (${GAME.lastBombName})`;
        cls = 'wp-pill act pulse';
      } else {
        text = `${w.name} ПЕРЕЗАРЯДКА ${cd.toFixed(1)} С`;
        cls = 'wp-pill act dim';
      }
    } else if (w && w.guided) {
      if (GAME.locked && cd <= 0) {
        text = `◆ [${kW}] ПУСК ${w.name} · УДЕРЖ. [${kW}] КАМЕРА`;
        cls = 'wp-pill act lock-rdy';
      } else if (mslFlying && cd > 0) {
        text = `◎ УДЕРЖ. [${kW}] — КАМЕРА РАКЕТЫ (${GAME.lastMissileName})`;
        cls = 'wp-pill act pulse';
      } else if (GAME.lockProgress > 0.02) {
        text = `ЗАХВАТ ГСН ${Math.round(GAME.lockProgress * 100)}% — ДЕРЖИ ЦЕЛЬ`;
        cls = 'wp-pill act seek';
      } else if (!GAME.target) {
        text = `[${kL}] ВЫБРАТЬ ЦЕЛЬ ДЛЯ ${w.name}`;
        cls = 'wp-pill act dim';
      } else if (cd > 0) {
        text = `${w.name} ПЕРЕЗАРЯДКА ${cd.toFixed(1)} С`;
        cls = 'wp-pill act dim';
      } else {
        text = `НАВЕДИ ПРИЦЕЛ НА ЦЕЛЬ ДЛЯ ЗАХВАТА ${w.name}`;
        cls = 'wp-pill act dim';
      }
    } else if (w) {
      if (cd <= 0) {
        text = w.id === 'rktl'
          ? `[${kW}] ЗАЛП ${w.name} · УДЕРЖ. [${kW}] КАМЕРА`
          : `[${kW}] АКТИВИРОВАТЬ ${w.name}`;
        cls = 'wp-pill act ready';
      } else if (mslFlying && w.id === 'rktl') {
        text = `◎ УДЕРЖ. [${kW}] — КАМЕРА НАР`;
        cls = 'wp-pill act pulse';
      } else {
        text = `${w.name} ПЕРЕЗАРЯДКА ${cd.toFixed(1)} С`;
        cls = 'wp-pill act dim';
      }
    } else if (!PROGRESSION.unlockedWeap.length) {
      text = 'НЕТ ПОДВЕСОВ · ОТКРОЙТЕ МОДУЛИ В [★ ПРОКАЧКА]';
      cls = 'wp-pill act dim';
    } else if (l.some(Boolean)) {
      text = 'СЛОТ ПУСТ · [1–5] ДРУГОЙ СЛОТ';
      cls = 'wp-pill act dim';
    } else {
      text = `БЕЗ ПОДВЕСОВ · ТОЛЬКО ПУШКА [${kG}]`;
      cls = 'wp-pill act dim';
    }

    if (this.el.wpAct && (text !== this._lastPrompt || cls !== this._lastPromptCls)) {
      this.el.wpAct.textContent = text;
      this.el.wpAct.className = cls;
      this._lastPrompt = text;
      this._lastPromptCls = cls;
    }
  },

  applyState() {
    document.body.classList.toggle('mode-wallpaper', GAME.state === 'wallpaper');
    const menuHidden = GAME.state !== 'menu' || this.controlsOpen || this.settingsOpen || this.hangarOpen || this.treeOpen || this.guideOpen || this.encyOpen || this.creditsOpen || this.callsignOpen || this.langOpen || this.eaOpen;
    if (menuHidden) this.closeSupport();
    if (this.menu.root) this.menu.root.classList.toggle('hide', menuHidden);
    if (this.el.root) this.el.root.classList.toggle('off', GAME.state !== 'play');
  },

  updateMenu() {
    if (!this.menu.root) return;
    if (this.menu.ctrlVal) this.menu.ctrlVal.textContent = `${CTRL_LABELS[GAME.ctrlMode]} · ГРАФИКА`;
    if (this.menu.hangarVal) {
      const acM = GAME.aircraft, eqCnt = GAME.loadout.filter(Boolean).length;
      const loadTxt = eqCnt === 0 ? 'БЕЗ ПОДВЕСОВ' : eqCnt < acM.slots ? `${eqCnt}/${acM.slots} ПОДВ.` : slotsLabel(acM.slots);
      this.menu.hangarVal.textContent = `${acM.name.split(' ')[0]} · ${loadTxt}`;
    }
    const reqXP = PROGRESSION.xpForNext(PROGRESSION.level);
    if (this.menu.mpLvl)  this.menu.mpLvl.textContent = `${PROGRESSION.displayName} · УРОВЕНЬ ${PROGRESSION.level}`;
    if (this.menu.mpSp)   this.menu.mpSp.textContent  = `ОЧКИ: ${PROGRESSION.sp}`;
    if (this.menu.mpFill) this.menu.mpFill.style.width = `${clamp(PROGRESSION.xp / reqXP * 100, 0, 100).toFixed(1)}%`;
    if (this.menu.mpXp)   this.menu.mpXp.textContent  = `XP ${PROGRESSION.xp} / ${reqXP} · ОТКРЫТО ${PROGRESSION.unlockedAc.length}/${AIRCRAFT.length} САМ.`;
    if (this.menu.treeVal) {
      this.menu.treeVal.textContent = PROGRESSION.sp > 0 ? `ДОСТУПНО ${PROGRESSION.sp} ОЧК.!` : `УР. ${PROGRESSION.level} · ДРЕВО`;
      this.menu.tree.classList.toggle('has-sp', PROGRESSION.sp > 0);
    }
    this.menu.best.textContent = GAME.hiScore > 0
      ? `ЛУЧШИЙ СЧЁТ: ${GAME.hiScore}`
      : 'АВТОПИЛОТ АКТИВЕН · НАЖМИ ИГРАТЬ ДЛЯ ПЕРЕХВАТА';
  },

  updateBadges() {
    if (!this.el.badges) return;
    const wx = typeof ATMOS !== 'undefined' ? ATMOS.wxState : 'ЯСНО';
    const wxStyle = wx === 'ШТОРМ' ? ' style="border-color:var(--warn);color:var(--warn)"' : '';
    const ordTxt = (typeof SQUAD_ORDERS !== 'undefined' && SQUAD_ORDERS[SQUAD.order]) ? SQUAD_ORDERS[SQUAD.order] : 'СВОБ. ОХОТА';
    const fmtTxt = (typeof SQUAD_FORMATIONS !== 'undefined' && SQUAD_FORMATIONS[SQUAD.form]) ? SQUAD_FORMATIONS[SQUAD.form] : 'КЛИН';
    this.el.badges.innerHTML = `
      <span class="hud-badge">${GAME.aircraft.name.split(' ')[0]}</span>
      ${GAME.activeTuning.some(Boolean) ? `<span class="hud-badge" style="border-color:rgba(255,230,160,.65);color:#ffe6a0">⚙ ${GAME.activeTuning.filter(Boolean).map(id => TUNING_BY_ID[id].short).join(' · ')}</span>` : ''}
      <span class="hud-badge">${(SQUAD.order === 'form' || SQUAD.order === 'escort') ? `[${GAME.keyLbl('wheel')}] КРЫЛО: ${ordTxt} · ${fmtTxt}` : `[${GAME.keyLbl('wheel')}] КРЫЛО: ${ordTxt}`}</span>
      <span class="hud-badge">[${GAME.keyLbl('camera')}] КАМЕРА: ${CAM_LABELS[GAME.camMode]}</span>
      <span class="hud-badge"${GAME.autoTarget && GAME.autoTargetManual ? ' style="border-color:#ffe6a0;color:#ffe6a0"' : !GAME.autoTarget ? ' style="opacity:.62"' : ''}>[${GAME.keyLbl('autoTarget')}] АВТОЦЕЛЬ: ${GAME.autoTarget ? (GAME.autoTargetManual ? 'РУЧН.' : 'ВКЛ') : 'ВЫКЛ'}</span>
      ${GAME.padlock ? `<span class="hud-badge" style="border-color:#ffe6a0;color:#ffe6a0">[${GAME.keyLbl('padlock')}] СЛЕЖЕНИЕ</span>` : ''}
      <span class="hud-badge"${wxStyle}>ПОГОДА: ${wx}</span>
      <span class="hud-badge">[${GAME.keyLbl('mute')}] ЗВУК: ${SFX.muted ? 'ВЫКЛ' : 'ВКЛ'}</span>
      ${GAME.godMode ? '<span class="hud-badge" style="border-color:#ffe6a0;color:#ffe6a0">БЕССМ.</span>' : ''}
      ${GAME.noCooldown ? '<span class="hud-badge" style="border-color:#ffe6a0;color:#ffe6a0">БЕЗ КД</span>' : ''}
      ${GAME.debugRanges ? '<span class="hud-badge" style="border-color:#ffe6a0;color:#ffe6a0">РАДИУСЫ</span>' : ''}
      ${GAME.debugChunks ? '<span class="hud-badge" style="border-color:#4fd4ff;color:#4fd4ff">ЧАНКИ</span>' : ''}
      ${PROGRESSION.tempMode ? '<span class="hud-badge" style="border-color:#ffe6a0;color:#ffe6a0">ДЕБАГ-ПРОФИЛЬ</span>' : ''}
    `;
    if (this.el.radarTag) this.el.radarTag.textContent = `[${GAME.keyLbl('radar')}] РАДАР ${(this.radarRange / 100).toFixed(1)} КМ`;
  },

  cycleRadar() {
    this.radarIdx = (this.radarIdx + 1) % RADAR_RANGES.length;
    this.rMapT = 0;
    this.updateBadges();
  },

  toggleHorizon() { this.showHorizon = !this.showHorizon; },

  renderFeed(list) {
    if (this.el.feed) this.el.feed.innerHTML = list.map(f => `<div class="${f.cls}">${f.text}</div>`).join('');
  },

  showModal(title, isDead) {
    const H = this.el;
    H.title.textContent = title;
    H.card.classList.toggle('dead', isDead);
    if (H.deathCredit) H.deathCredit.classList.toggle('on', !!isDead);
    H.btnResume.style.display = isDead ? 'none' : '';
    const mins = Math.floor(GAME.runT / 60), secs = Math.floor(GAME.runT % 60).toString().padStart(2, '0');
    H.stats.innerHTML = `
      <span>СЧЁТ</span><span>${GAME.score}</span>
      <span>РЕКОРД</span><span>${GAME.hiScore}</span>
      <span>СБИТО ЦЕЛЕЙ</span><span>${GAME.kills}</span>
      <span>БОССОВ</span><span>${GAME.bossKills}</span>
      <span>МАКС. ПЕРЕГРУЗКА</span><span>${GAME.maxG.toFixed(1)} G</span>
      <span>ВРЕМЯ В БОЮ</span><span>${mins}:${secs}</span>
      <span>ПОЛУЧЕНО XP</span><span>+${GAME.runXP} XP</span>
      <span>УРОВЕНЬ ПРОФИЛЯ</span><span>УР. ${PROGRESSION.level} (${PROGRESSION.sp} ОЧК.)</span>
    `;
    H.modal.classList.add('on');
  },

  hideModal() {
    if (this.el.modal) this.el.modal.classList.remove('on');
  },

  /* ---- Main per-frame HUD update (DOM-cached to avoid redundant style/layout work) ---- */
  draw() {
    if (GAME.state !== 'play') return;
    const H = this.el, p = SQUAD.planes[0], D = this._dom;
    const flashOn = GAME.flashT > 0 && !(CFG.a11y && CFG.a11y.reduceMotion);
    if (D.flash !== flashOn) { D.flash = flashOn; H.flash.classList.toggle('on', flashOn); }

    if (D.score !== GAME.score) { D.score = GAME.score; H.score.textContent = String(GAME.score).padStart(6, '0'); }
    if (D.kills !== GAME.kills || D.hi !== GAME.hiScore) {
      D.kills = GAME.kills; D.hi = GAME.hiScore;
      H.sub.textContent = `СБИТО ${GAME.kills} · РЕКОРД ${GAME.hiScore}`;
    }
    if (D.lvl !== PROGRESSION.level || D.xp !== PROGRESSION.xp || D.sp !== PROGRESSION.sp) {
      D.lvl = PROGRESSION.level; D.xp = PROGRESSION.xp; D.sp = PROGRESSION.sp;
      const reqXP = PROGRESSION.xpForNext(PROGRESSION.level);
      if (H.xpTxt)  H.xpTxt.textContent = `УР. ${PROGRESSION.level} · XP ${PROGRESSION.xp}/${reqXP} · ОЧК. ${PROGRESSION.sp}`;
      if (H.xpFill) H.xpFill.style.width = `${clamp(PROGRESSION.xp / reqXP * 100, 0, 100).toFixed(1)}%`;
    }
    if (H.lvlUp) {
      const luOn = GAME.lvlBannerT > 0;
      if (D.luOn !== luOn) { D.luOn = luOn; H.lvlUp.classList.toggle('on', luOn); }
      if (luOn && D.luTxt !== GAME.lvlBanner) { D.luTxt = GAME.lvlBanner; H.lvlUp.textContent = GAME.lvlBanner; }
    }
    this.updateWeaponBarAndPrompts();

    // G-LOC Blackout Tunnel Vision & Negative-G Redout Overlay
    if (H.gFx) {
      const bo = GAME.alive ? GAME.gBlackout : 0;
      const ro = GAME.alive ? GAME.gRedout : 0;
      const gloc = GAME.alive && GAME.glocT > 0;
      let bg = 'none', lblOn = false, lblTxt = '';
      if (gloc && GAME.glocRed) {
        const a = clamp(0.70 + ro * 0.24, 0.70, 0.94);
        bg = `radial-gradient(circle, rgba(135,10,6,${(a * 0.82).toFixed(2)}) 0%, rgba(180,14,8,${a.toFixed(2)}) 65%, rgba(95,4,4,0.98) 100%)`;
        lblOn = true; lblTxt = `КРАСНАЯ ПЕЛЕНА (${GAME.glocT.toFixed(1)} С)`;
      } else if (gloc) {
        const a = clamp(0.78 + bo * 0.20, 0.78, 0.98);
        bg = `radial-gradient(circle, rgba(0,0,0,${(a * 0.90).toFixed(2)}) 0%, rgba(0,0,0,${a.toFixed(2)}) 65%, rgba(0,0,0,0.99) 100%)`;
        lblOn = true;
        lblTxt = GAME.glocHiSpd
          ? `ОТКЛЮЧКА · СВЕРХЗВУК (${GAME.glocT.toFixed(1)} С)`
          : `ПОТЕРЯ СОЗНАНИЯ (${GAME.glocT.toFixed(1)} С)`;
      } else if (bo > 0.03) {
        const inner = Math.max(4, Math.round(64 - bo * 60));
        const edgeA = clamp(bo * 1.15, 0, 0.98);
        const midA  = clamp(bo * 0.72, 0, 0.85);
        bg = `radial-gradient(circle, rgba(0,0,0,${(bo * 0.25).toFixed(2)}) ${inner}%, rgba(0,0,0,${midA.toFixed(2)}) ${Math.min(92, inner + 28)}%, rgba(0,0,0,${edgeA.toFixed(2)}) 100%)`;
      } else if (ro > 0.03) {
        const pulse = 0.88 + Math.sin(T * 12) * 0.12;
        const inner = Math.max(10, Math.round(62 - ro * 48));
        bg = `radial-gradient(circle, rgba(160,12,8,${(ro * 0.24 * pulse).toFixed(2)}) ${inner}%, rgba(215,24,14,${(ro * 0.74 * pulse).toFixed(2)}) 100%)`;
      }
      if (D.gBg !== bg) { D.gBg = bg; H.gFx.style.background = bg; }
      if (H.glocLbl) {
        if (D.glocOn !== lblOn) { D.glocOn = lblOn; H.glocLbl.classList.toggle('on', lblOn); }
        if (lblOn && D.glocTxt !== lblTxt) { D.glocTxt = lblTxt; H.glocLbl.textContent = lblTxt; }
      }
    }

    // Move radar into 3D cockpit MFD when in [C] КАБИНА mode (hide floating top-left radar)
    const inCockpit = GAME.alive && GAME.camMode === 'cockpit' && !GAME.ordCam.active;
    if (H.radarWrap && D.inCockpit !== inCockpit) {
      D.inCockpit = inCockpit;
      H.radarWrap.style.display = inCockpit ? 'none' : '';
    }

    // Ordnance Camera / Launch Handover / Free Look / Padlock / Evasion Corridor Top Banner
    if (H.ordCam) {
      const oc = GAME.ordCam;
      const showTakeover = GAME.alive && GAME.takeoverT > 0 && !oc.active;
      const showFree = GAME.alive && GAME.freeLook && !oc.active && !showTakeover;
      const showPad  = GAME.alive && GAME.padlock && GAME.target && GAME.target.alive && !oc.active && !showTakeover && !showFree;
      const showCorr = GAME.alive && GAME.corridor && GAME.corridor.active && !oc.active && !showTakeover && !showFree && !showPad;
      const ordOn = oc.active || showTakeover || showFree || showPad || showCorr;
      let ordTxt = '';
      if (oc.active) {
        const lbl = oc.type === 'bomb' ? 'КАМЕРА БОМБЫ' : 'КАМЕРА РАКЕТЫ';
        const state = (oc.obj && oc.obj.on) ? 'В ПОЛЁТЕ' : '★ ВЗРЫВ';
        ordTxt = `◎ ${lbl}: ${oc.name} (${state}) · АВТОПИЛОТ АКТИВЕН`;
      } else if (showTakeover) {
        ordTxt = `◎ АВТОПИЛОТ: ВЫРАВНИВАНИЕ БОРТА · ПЕРЕДАЧА УПРАВЛЕНИЯ...`;
      } else if (showFree) {
        ordTxt = `◎ СВОБОДНЫЙ ОБЗОР [${GAME.keyLbl('freeLook')}] · [${GAME.keyLbl('lockAim')}] СЛЕЖЕНИЕ ЗА ЦЕЛЬЮ`;
      } else if (showPad) {
        ordTxt = `◎ СЛЕЖЕНИЕ [${GAME.keyLbl('padlock')}]: ${GAME.target.name} · [${GAME.keyLbl('padlock')}] ОТМЕНА`;
      } else if (showCorr) {
        const c = GAME.corridor;
        ordTxt = `◈ КОРИДОР УХОДА [${c.idx}/${c.total}] · ${c.style} · ${Math.max(0, c.life).toFixed(1)} С`;
      }
      if (D.ordOn !== ordOn) { D.ordOn = ordOn; H.ordCam.classList.toggle('on', ordOn); }
      if (ordOn && D.ordTxt !== ordTxt) { D.ordTxt = ordTxt; H.ordCam.textContent = ordTxt; }
    }

    const boss = BOSSES.boss;
    const bossOn = !!boss && !GAME.ordCam.active;
    if (D.bossOn !== bossOn) { D.bossOn = bossOn; H.boss.classList.toggle('on', bossOn); }
    if (bossOn) {
      const bhp = Math.ceil(boss.hp);
      if (D.bossName !== boss.name || D.bossHp !== bhp) {
        D.bossName = boss.name; D.bossHp = bhp;
        H.bossName.textContent = `⚠ ${boss.name} (${bhp}/${boss.ty.hp})`;
        H.bossFill.style.width = `${clamp(boss.hp / boss.ty.hp * 100, 0, 100).toFixed(1)}%`;
      }
    }

    const pullUp = GAME.alive && !GAME.ordCam.active && GAME.takeoverT <= 0 && p.agl < 16 && p.vel.y < -3.5;
    let warnTxt = '';
    if (GAME.alive && GAME.glocT > 0 && !GAME.ordCam.active) {
      warnTxt = GAME.glocRed
        ? '⚠ КРАСНАЯ ПЕЛЕНА — ПИЛОТ ВЫВЕДЕН ИЗ СТРОЯ!'
        : GAME.glocHiSpd
          ? '⚠ ПОТЕРЯ СОЗНАНИЯ — ВИРАЖ >2000 КМ/Ч!'
          : '⚠ ПОТЕРЯ СОЗНАНИЯ — СНИЗЬ ПЕРЕГРУЗКУ!';
    } else if (GAME.alive && GAME.inSpin && !GAME.ordCam.active) {
      const oppKey = `[${GAME.keyLbl(GAME.spinDir > 0 ? 'yawLeft' : 'yawRight')}]`;
      const dirTxt = GAME.spinDir > 0 ? '► ПРАВЫЙ' : '◄ ЛЕВЫЙ';
      warnTxt = `⚠ ШТОПОР ${dirTxt} — ЖМИ ${oppKey} + [${GAME.keyLbl('pitchDown')}] НОС ВНИЗ + [${GAME.keyLbl('afterburner')}]`;
    } else if (GAME.threatCount > 0) {
      warnTxt = `⚠ РАКЕТА НА ХВОСТЕ (${GAME.threatCount}) — ЖМИ [${GAME.keyLbl('flares')}] ЛОВУШКИ!`;
    } else if (GAME.alive && GAME.tailThreat > 0 && !GAME.ordCam.active) {
      warnTxt = `⚠ НА ХВОСТЕ: ${GAME.tailHunterName || 'ИСТРЕБИТЕЛЬ'} — ОГОНЬ ИЗ ПУШКИ!`;
    } else if (pullUp) {
      warnTxt = '⚠ ТЯНИ ВВЕРХ — ЗЕМЛЯ!';
    } else if (GAME.alive && GAME.altEngineOff && !GAME.ordCam.active) {
      warnTxt = '⚠ ВЫСОТА >8000 М — ДВИГАТЕЛЬ ОТКЛЮЧЁН! ПОЛЁТ ПО ИНЕРЦИИ';
    } else if (GAME.alive && GAME.stalling && !GAME.ordCam.active) {
      warnTxt = '⚠ СВАЛИВАНИЕ — [SHIFT] ГАЗ / НОС ВНИЗ!';
    } else if (GAME.alive && GAME.overspeed > 0.02 && !GAME.ordCam.active) {
      warnTxt = GAME.overspeedStress > 0.70
        ? `⚠ КРИТ. ФЛАТТЕР ПЛАНЕРА (${GAME.kmh} КМ/Ч) — СБРОСЬ СКОРОСТЬ!`
        : `⚠ ПРЕВЫШЕНИЕ СКОРОСТИ VNE (${GAME.kmh} КМ/Ч) — [CTRL] ТОРМОЗ!`;
    } else if (GAME.alive && GAME.kmh > 2000 && Math.abs(GAME.gLoad) > 4.6 && (GAME.gBlackout > 0.22 || GAME.gRedout > 0.22) && !GAME.ordCam.active) {
      warnTxt = `⚠ КРИТ. ПЕРЕГРУЗКА ${GAME.gLoad.toFixed(1)}G (>2000 КМ/Ч) — СБРОСЬ ГАЗ!`;
    } else if (GAME.alive && GAME.gBlackout > 0.55 && !GAME.ordCam.active) {
      warnTxt = `⚠ ПЕРЕГРУЗКА ${GAME.gLoad.toFixed(1)}G — ОСЛАБЬ ВИРАЖ`;
    } else if (GAME.alive && GAME.gRedout > 0.45 && !GAME.ordCam.active) {
      warnTxt = `⚠ ОТРИЦ. ПЕРЕГРУЗКА ${GAME.gLoad.toFixed(1)}G — КРАСНАЯ ПЕЛЕНА!`;
    } else if (GAME.alive && GAME.gDazeT > 0.35 && !GAME.ordCam.active) {
      warnTxt = `⚠ ДЕЗОРИЕНТАЦИЯ ПОСЛЕ ПЕРЕГРУЗКИ (${GAME.gDazeT.toFixed(1)} С)`;
    } else if (GAME.alive && GAME.altStarve > 0.01 && !GAME.ordCam.active) {
      const lossPct = Math.round((1 - (GAME.thrEffMul != null ? GAME.thrEffMul : 1)) * 100);
      warnTxt = `⚠ ВЫСОТА >6000 М — ДВИГАТЕЛЬ ГЛОХНЕТ (ТЯГА -${lossPct}%)`;
    }
    const warnOn = warnTxt.length > 0;
    if (D.warnOn !== warnOn) { D.warnOn = warnOn; H.warn.classList.toggle('on', warnOn); }
    if (warnOn && D.warnTxt !== warnTxt) { D.warnTxt = warnTxt; H.warn.textContent = warnTxt; }

    const lockHintOn = GAME.alive && !GAME.paused && GAME.takeoverT <= 0 && !this.controlsOpen && !this.settingsOpen && !this.hangarOpen && !this.treeOpen && !this.debugOpen && !this.dbgAuthOpen && !GAME.ptrLocked && CAM.transDur <= 0;
    if (D.lockHint !== lockHintOn) { D.lockHint = lockHintOn; H.lockHint.classList.toggle('on', lockHintOn); }

    this.drawRadar(p);
    this.drawFighterHUD(p, pullUp);
  },

  clearChroma() {
    if (typeof LINES !== 'undefined' && LINES.uniforms && LINES.uniforms.uChroma) LINES.uniforms.uChroma.value = 0;
    if (typeof TERRAIN !== 'undefined' && TERRAIN.uniforms && TERRAIN.uniforms.uChroma) TERRAIN.uniforms.uChroma.value = 0;
  },

  /* ---- Targeting-Pod Frame Overlay while watching Bomb/Missile Cam ---- */
  drawOrdnanceOverlay(ctx, W, H, G, G_DIM, G_GLOW, AMBER) {
    const oc = GAME.ordCam;
    const m = 38, b = 26;
    ctx.save();
    ctx.strokeStyle = G_DIM;
    ctx.lineWidth = 1.6;
    // 4 tactical optical camera corner brackets
    ctx.beginPath();
    ctx.moveTo(m, m + b); ctx.lineTo(m, m); ctx.lineTo(m + b, m);
    ctx.moveTo(W - m - b, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + b);
    ctx.moveTo(W - m, H - m - b); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m - b, H - m);
    ctx.moveTo(m + b, H - m); ctx.lineTo(m, H - m); ctx.lineTo(m, H - m - b);
    ctx.stroke();

    // Small live ordnance telemetry tag
    ctx.font = HUD_FONT_SM;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    if (oc.obj && oc.obj.on) {
      const obj = oc.obj;
      const agl = Math.max(0, Math.round((obj.p.y - TERRAIN.height(obj.p.x, obj.p.z)) * 10));
      const spdKmh = Math.round(oc.type === 'bomb' ? GAME.speedToKmh(obj.v.length()) : obj.speed * 26);
      ctx.fillStyle = G;
      ctx.fillText(`${oc.name} · ВЫС ${agl} М · СКР ${spdKmh} КМ/Ч · АВТОПИЛОТ`, W * 0.5, H - 104);
    } else {
      ctx.fillStyle = AMBER;
      ctx.fillText(`★ ПОПАДАНИЕ ПОДТВЕРЖДЕНО · ${oc.name} · АВТОПИЛОТ`, W * 0.5, H - 104);
    }
    ctx.restore();
  },

  /* ---- Concentric Bullseye Radial Wingman Wheel (Inner 6 Orders + Blooming Outer 5-Formation Target Ring) ---- */
  drawWingmanWheel(ctx, cx, cy, G, G_DIM, G_GLOW, hr, hg, hb) {
    const hubR = 50, innerOutR = 146;
    const outerInR = 156, outerOutR = 232;
    const AMBER = CFG.colors.flare;
    const CYAN = CFG.colors.ally;
    const aAnim = clamp(GAME.wheelOuterAnim || 0, 0, 1);
    const easeA = 1 - Math.pow(1 - aAnim, 3);
    const curOuterOutR = lerp(innerOutR + 6, outerOutR, easeA);
    const curOuterInR  = lerp(innerOutR + 2, outerInR, easeA);
    const bgR = aAnim > 0.02 ? (curOuterOutR + 10) : (innerOutR + 10);

    const ws = this.wheelScale || 1;
    const hc = !!(CFG.a11y && CFG.a11y.highContrast);
    ctx.save();
    if (Math.abs(ws - 1) > 0.005) {
      ctx.translate(cx, cy);
      ctx.scale(ws, ws);
      ctx.translate(-cx, -cy);
    }
    // Circular tactical backdrop
    ctx.fillStyle = hc ? 'rgba(0, 6, 10, 0.94)' : 'rgba(2, 9, 12, 0.80)';
    ctx.beginPath();
    ctx.arc(cx, cy, bgR, 0, TAU);
    ctx.fill();

    // Subtle bullseye target guide ring around inner wheel
    ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.28)`;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, innerOutR + 4, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // 1. OUTER CONCENTRIC TARGET RING — 5 Formations (blooms smoothly when hovering БОЕВОЙ СТРОЙ / ТОЛЬКО СТРОЙ!)
    if (aAnim > 0.02) {
      const nF = WHEEL_FORM_ORDERS.length;
      const stepF = TAU / nF;
      const lrF = (curOuterInR + curOuterOutR) * 0.5;
      const latchedOrd = GAME.wheelLatchedOrd >= 0 ? WHEEL_AI_ORDERS[GAME.wheelLatchedOrd] : null;

      ctx.save();
      ctx.globalAlpha = clamp(aAnim * 1.15, 0, 1);
      for (let i = 0; i < nF; i++) {
        const item = WHEEL_FORM_ORDERS[i];
        const aMid = -Math.PI * 0.5 + i * stepF;
        const aStart = aMid - stepF * 0.5 + 0.024;
        const aEnd   = aMid + stepF * 0.5 - 0.024;
        const isHov = GAME.wheelRing === 'outer' && GAME.wheelFormSel === i;
        const isFix = item.id === SQUAD.form;

        ctx.beginPath();
        ctx.arc(cx, cy, curOuterOutR, aStart, aEnd);
        ctx.arc(cx, cy, curOuterInR, aEnd, aStart, true);
        ctx.closePath();

        if (isHov) {
          ctx.fillStyle = 'rgba(79, 212, 255, 0.30)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
        } else if (isFix) {
          ctx.fillStyle = 'rgba(255, 224, 130, 0.16)';
          ctx.strokeStyle = AMBER;
          ctx.lineWidth = 1.8;
        } else {
          ctx.fillStyle = 'rgba(4, 16, 20, 0.78)';
          ctx.strokeStyle = 'rgba(79, 212, 255, 0.45)';
          ctx.lineWidth = 1.1;
        }
        ctx.fill();
        ctx.stroke();

        if (isFix) {
          ctx.save();
          ctx.strokeStyle = AMBER;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(cx, cy, curOuterOutR - 2.5, aStart + 0.02, aEnd - 0.02);
          ctx.stroke();
          ctx.restore();
        }

        // Formation label + mini 4-plane wireframe pattern diagram
        if (aAnim > 0.35) {
          const lx = cx + Math.cos(aMid) * lrF;
          const ly = cy + Math.sin(aMid) * lrF;
          const dots = item.dots;
          if (dots) {
            const dCol = isHov ? '#ffffff' : isFix ? AMBER : CYAN;
            ctx.fillStyle = dCol;
            for (let k = 0; k < dots.length; k++) {
              const dx = lx + dots[k][0], dy = ly - 15 + dots[k][1] * 0.75;
              ctx.beginPath();
              ctx.moveTo(dx, dy - 2.6); ctx.lineTo(dx + 2.2, dy + 2.2); ctx.lineTo(dx - 2.2, dy + 2.2);
              ctx.closePath(); ctx.fill();
            }
          }
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isHov ? '#ffffff' : isFix ? AMBER : '#d8f6ff';
          ctx.font = (isHov || isFix)
            ? '700 11px "Bahnschrift", Consolas, monospace'
            : '600 10.5px "Bahnschrift", Consolas, monospace';
          ctx.fillText(isFix ? `● ${item.label}` : item.label, lx, ly + 4);

          ctx.font = '600 8.5px "Bahnschrift", Consolas, monospace';
          ctx.fillStyle = isHov ? '#eaffff' : isFix ? '#fff4cc' : 'rgba(180, 232, 255, 0.72)';
          ctx.fillText(item.sub, lx, ly + 16);
        }
      }

      // Header above outer ring indicating which formation order is being configured
      if (latchedOrd) {
        ctx.font = '700 11px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = CYAN;
        ctx.fillText(`◎ ФОРМАЦИЯ · ${latchedOrd.label}`, cx, cy - curOuterOutR - 10);
      }
      ctx.restore();
    } else {
      // Standard top header above primary ring
      ctx.font = '700 11px "Bahnschrift", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = G;
      ctx.fillText('ПРИКАЗЫ КРЫЛА', cx, cy - innerOutR - 12);
    }

    // 2. INNER PRIMARY RING — 6 Cohesive Combat Orders
    const nO = WHEEL_AI_ORDERS.length;
    const stepO = TAU / nO;
    const lrO = (hubR + innerOutR) * 0.525;

    for (let i = 0; i < nO; i++) {
      const item = WHEEL_AI_ORDERS[i];
      const aMid = -Math.PI * 0.5 + i * stepO;
      const aStart = aMid - stepO * 0.5 + 0.026;
      const aEnd   = aMid + stepO * 0.5 - 0.026;
      const isHovInner = GAME.wheelRing === 'inner' && GAME.wheelSel === i;
      const isLatched  = GAME.wheelOuterOpen && GAME.wheelLatchedOrd === i;
      const isFix      = item.id === SQUAD.order;

      ctx.beginPath();
      ctx.arc(cx, cy, innerOutR, aStart, aEnd);
      ctx.arc(cx, cy, hubR, aEnd, aStart, true);
      ctx.closePath();

      if (isHovInner) {
        ctx.fillStyle = `rgba(${hr},${hg},${hb},0.34)`;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
      } else if (isLatched) {
        ctx.fillStyle = 'rgba(79, 212, 255, 0.22)';
        ctx.strokeStyle = CYAN;
        ctx.lineWidth = 2.2;
      } else if (isFix) {
        ctx.fillStyle = 'rgba(255, 224, 130, 0.16)';
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 1.9;
      } else {
        ctx.fillStyle = 'rgba(6, 20, 18, 0.74)';
        ctx.strokeStyle = G_DIM;
        ctx.lineWidth = 1.1;
      }
      ctx.fill();
      ctx.stroke();

      // Active order accent arc
      if (isFix) {
        ctx.save();
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, innerOutR - 2.5, aStart + 0.02, aEnd - 0.02);
        ctx.stroke();
        ctx.restore();
      }

      // Outward chevron indicator on formation-capable orders (hints that pushing outward opens the 2nd target ring!)
      if (item.hasForm) {
        const cr = innerOutR - 9;
        const rx = cx + Math.cos(aMid) * cr, ry = cy + Math.sin(aMid) * cr;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(aMid);
        ctx.strokeStyle = (isHovInner || isLatched) ? '#ffffff' : CYAN;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-2.5, -4); ctx.lineTo(2.5, 0); ctx.lineTo(-2.5, 4);
        ctx.stroke();
        ctx.restore();
      }

      // Sector text label
      const lx = cx + Math.cos(aMid) * lrO;
      const ly = cy + Math.sin(aMid) * lrO;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = (isHovInner || isLatched) ? '#ffffff' : isFix ? AMBER : G;
      ctx.font = (isHovInner || isLatched || isFix)
        ? '700 10.5px "Bahnschrift", Consolas, monospace'
        : '600 10px "Bahnschrift", Consolas, monospace';
      ctx.fillText(isFix ? `● ${item.label}` : item.label, lx, ly - 5.5);

      ctx.font = '600 8.5px "Bahnschrift", Consolas, monospace';
      ctx.fillStyle = (isHovInner || isLatched) ? '#eafff0' : isFix ? '#fff4cc' : G_DIM;
      ctx.fillText(item.sub, lx, ly + 6.5);
    }

    // 3. CENTER STATUS HUB
    ctx.beginPath();
    ctx.arc(cx, cy, hubR - 4, 0, TAU);
    ctx.fillStyle = 'rgba(2, 11, 10, 0.96)';
    ctx.fill();
    ctx.strokeStyle = GAME.wheelRing === 'outer' ? CYAN : GAME.wheelRing ? G : AMBER;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (GAME.wheelRing === 'outer' && GAME.wheelFormSel >= 0 && GAME.wheelSel >= 0) {
      ctx.fillStyle = CYAN;
      ctx.font = '700 9px "Bahnschrift", Consolas, monospace';
      ctx.fillText(WHEEL_AI_ORDERS[GAME.wheelSel].label, cx, cy - 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "Bahnschrift", Consolas, monospace';
      ctx.fillText(WHEEL_FORM_ORDERS[GAME.wheelFormSel].label, cx, cy + 7);
    } else if (GAME.wheelRing === 'inner' && GAME.wheelSel >= 0) {
      const o = WHEEL_AI_ORDERS[GAME.wheelSel];
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 9.5px "Bahnschrift", Consolas, monospace';
      ctx.fillText(o.label, cx, cy - 7);
      ctx.fillStyle = o.hasForm ? CYAN : G;
      ctx.font = '700 9px "Bahnschrift", Consolas, monospace';
      ctx.fillText(o.hasForm ? `◎ ${SQUAD_FORMATIONS[SQUAD.form]}` : o.sub, cx, cy + 8);
    } else {
      const curAi = SQUAD_ORDERS[SQUAD.order] || 'СВОБ. ОХОТА';
      const hasF = SQUAD.order === 'form' || SQUAD.order === 'escort';
      ctx.fillStyle = AMBER;
      ctx.font = '700 9px "Bahnschrift", Consolas, monospace';
      ctx.fillText('● ' + curAi.slice(0, 12), cx, hasF ? cy - 7 : cy);
      if (hasF) {
        ctx.fillStyle = CYAN;
        ctx.fillText('◎ ' + (SQUAD_FORMATIONS[SQUAD.form] || 'КЛИН'), cx, cy + 8);
      }
    }

    // 4. VIRTUAL CURSOR RAY + RETICLE DOT
    const maxVisR = aAnim > 0.05 ? curOuterOutR : innerOutR;
    const dCur = Math.hypot(GAME.wheelX, GAME.wheelY);
    const clampedD = Math.min(dCur, maxVisR);
    const px = dCur > 1e-4 ? cx + (GAME.wheelX / dCur) * clampedD : cx;
    const py = dCur > 1e-4 ? cy + (GAME.wheelY / dCur) * clampedD : cy;
    ctx.strokeStyle = GAME.wheelRing === 'outer' ? CYAN : GAME.wheelRing ? '#ffffff' : G_DIM;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, 4.2, 0, TAU); ctx.fill();

    // 5. BOTTOM MICRO-HINT
    ctx.fillStyle = G_DIM;
    ctx.font = '600 10px "Bahnschrift", Consolas, monospace';
    const kWh = GAME.keyLbl('wheel');
    const hintTxt = GAME.wheelOuterOpen
      ? `ВЫВЕДИ КУРСОР НА ВНЕШНИЙ КРУГ ДЛЯ ФОРМАЦИИ · ОТПУСТИ [${kWh}] · [ПКМ] ОТМЕНА`
      : `НАВЕДИ НА «СТРОЙ» ДЛЯ ВТОРОГО КРУГА ФОРМАЦИЙ · ОТПУСТИ [${kWh}] · [ПКМ] ОТМЕНА`;
    ctx.fillText(hintTxt, cx, cy + bgR + 14);

    ctx.restore();
  },

  /* ---- Authentic Military Fighter Jet HUD ---- */
  drawFighterHUD(p, pullUp) {
    const hCtx = this.hCtx;
    let ctx = hCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.hCanvas.width, this.hCanvas.height);
    if (!GAME.alive) return;

    const pr = this.hPR, W = this.hW, H = this.hH;
    const cx = W * 0.5, cy = H * 0.5;
    const hr = Math.round(PAL.hud.r * 255), hg = Math.round(PAL.hud.g * 255), hb = Math.round(PAL.hud.b * 255);
    const a11y = (typeof CFG !== 'undefined' && CFG.a11y) ? CFG.a11y : {};
    const hc = !!a11y.highContrast;
    const rm = !!a11y.reduceMotion;
    const fs = this.fontScale || 1;
    const lwK = clamp((a11y.lineScale || 100) / 100, 1.0, 1.85);
    const G = CFG.colors.hud;
    const G_DIM = `rgba(${hr}, ${hg}, ${hb}, ${hc ? '0.88' : '0.55'})`;
    const G_SOFT = `rgba(${hr}, ${hg}, ${hb}, ${hc ? '0.50' : '0.28'})`;
    const G_GLOW = `rgba(${hr}, ${hg}, ${hb}, ${hc ? '0.95' : '0.78'})`;
    const WARN = CFG.colors.warn;
    const AMBER = CFG.colors.flare;

    const sc = pr * (this.uiScale || 1);
    ctx.save();
    ctx.scale(sc, sc);

    // Damaged Avionics / HUD CRT Glitch Jitter & Static Scanlines (disabled in Reduce Motion mode)
    if (!rm && GAME.sysDmg.hud > 0.05 && GAME.hudGlitchAmt > 0.05) {
      const ga = GAME.hudGlitchAmt;
      if (Math.random() < ga * 0.22) {
        // Brief horizontal scanline dropout
        ctx.fillStyle = `rgba(${hr}, ${hg}, ${hb}, ${(0.08 + ga * 0.14).toFixed(3)})`;
        for (let k = 0; k < 5; k++) {
          ctx.fillRect(0, rand(0, H), W, rand(1.5, 4.5));
        }
        ctx.restore();
        return;
      }
      ctx.translate(rand(-4, 4) * ga, rand(-2, 2) * ga);
      ctx.fillStyle = `rgba(${hr}, ${hg}, ${hb}, ${(0.06 + ga * 0.12).toFixed(3)})`;
      for (let k = 0; k < 4; k++) ctx.fillRect(rand(0, W * 0.4), rand(0, H), rand(W * 0.2, W * 0.65), rand(1, 2.5));
    }

    // Clean Optical Pod overlay while watching Bomb/Missile Cam!
    if (GAME.ordCam.active) {
      this.drawOrdnanceOverlay(ctx, W, H, G, G_DIM, G_GLOW, AMBER);
      ctx.restore();
      return;
    }

    const isCockpit = GAME.camMode === 'cockpit';
    const isFlightCam = GAME.camMode !== 'tactical' && GAME.camMode !== 'cinematic';

    const boxH = clamp(H * (isCockpit ? 0.78 : 0.70), 260, 600);
    const boxW = clamp(Math.min(W * 0.56, boxH * 1.12), 300, 680);
    const halfW = boxW * 0.5, halfH = boxH * 0.5;
    const topY = Math.max(26, cy - halfH);
    const botY = Math.min(H - 96, cy + halfH);
    const leftX = cx - halfW * 0.78;
    const rightX = cx + halfW * 0.78;

    _hVel.copy(p.vel);
    if (_hVel.lengthSq() > 1) _hVel.normalize(); else _hVel.copy(p.dir);

    const hdgFloat = ((-Math.atan2(p.dir.x, p.dir.z) / DEG) % 360 + 360) % 360;
    const hdgInt = Math.round(hdgFloat) % 360;
    const kmhFloat = GAME.speedToKmh(p.speed);
    const kmh = Math.round(kmhFloat);
    const altMSL = Math.max(0, Math.round(p.pos.y * 10));
    const altAGL = Math.max(0, Math.round(p.agl * 10));
    const fpmPitch = Math.asin(clamp(_hVel.y, -0.999, 0.999));
    const hRot = Math.atan2(CAM.right.y, CAM.upv.y);

    let planeRoll = 0;
    _hU0.copy(UP).addScaledVector(p.dir, -p.dir.y);
    if (_hU0.lengthSq() > 0.004) {
      _hU0.normalize();
      _hR0.crossVectors(p.dir, _hU0).normalize();
      planeRoll = Math.atan2(p.up.dot(_hR0), p.up.dot(_hU0));
    }
    const inverted = p.up.y < -0.15;

    let nx = cx, ny = cy, hasNose = false;
    let fx = cx, fy = cy, hasFpm = false;
    if (isFlightCam) {
      _hProj.copy(p.pos).addScaledVector(p.dir, 220).project(camera);
      if (_hProj.z < 1) { nx = (_hProj.x * 0.5 + 0.5) * W; ny = (-_hProj.y * 0.5 + 0.5) * H; hasNose = true; }
      _hProj.copy(p.pos).addScaledVector(_hVel, 220).project(camera);
      if (_hProj.z < 1) { fx = (_hProj.x * 0.5 + 0.5) * W; fy = (-_hProj.y * 0.5 + 0.5) * H; hasFpm = true; }
    }

    const t = GAME.target && GAME.target.alive ? GAME.target : null;
    const tDist = t ? t.pos.distanceTo(p.pos) : 0;
    const activeW = GAME.getActiveWeapon();

    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = G;
    ctx.fillStyle = G;

    // 3D Vector Cockpit frame is rendered in true 3D space via GAME.drawCockpit3D()

    // Lazily cache screen-space vignette gradients per viewport size (0 per-frame CanvasGradient allocations!)
    if ((this._fxGradW !== W || this._fxGradH !== H) && ((typeof ATMOS !== 'undefined' && ATMOS.cloudVeil > 0.01) || GAME.hiSpeedK > 0.008)) {
      this._fxGradW = W; this._fxGradH = H;
      const cornerR = Math.hypot(cx, cy), minD = Math.min(W, H);
      const cvg = ctx.createRadialGradient(cx, cy, minD * 0.36, cx, cy, cornerR * 1.05);
      cvg.addColorStop(0.0, 'rgba(232, 244, 255, 0)');
      cvg.addColorStop(0.55, 'rgba(226, 240, 252, 0.15)');
      cvg.addColorStop(1.0, 'rgba(238, 248, 255, 0.42)');
      this._cloudVeilGrad = cvg;
      const svg = ctx.createRadialGradient(cx, cy, minD * 0.38, cx, cy, cornerR * 1.04);
      svg.addColorStop(0.0, 'rgba(2, 8, 16, 0)');
      svg.addColorStop(0.62, 'rgba(2, 10, 20, 0.14)');
      svg.addColorStop(1.0, 'rgba(1, 6, 14, 0.46)');
      this._speedVigGrad = svg;
    }

    // Cloud-Layer Fly-Through: cached edge veil + GPU-sprite mist puffs (zero per-frame gradient allocations!)
    if (typeof ATMOS !== 'undefined' && ATMOS.cloudVeil > 0.01 && isFlightCam) {
      const cv = ATMOS.cloudVeil;
      const vpX = hasNose ? lerp(cx, clamp(nx, W * 0.34, W * 0.66), 0.20) : cx;
      const vpY = hasNose ? lerp(cy, clamp(ny, H * 0.34, H * 0.66), 0.20) : cy;
      const puff = this._cloudPuff;

      ctx.save();
      if (this._cloudVeilGrad) {
        ctx.globalAlpha = cv;
        ctx.fillStyle = this._cloudVeilGrad;
        ctx.fillRect(0, 0, W, H);
      }
      if (puff) {
        // 2. Soft drifting edge mist clouds around perimeter corners (8 sprites)
        const baseRad = Math.min(W, H) * 0.24;
        ctx.globalAlpha = cv * 0.24;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + Math.sin(T * 1.3 + k) * 0.08;
          const rad = baseRad * (1 + (k & 1) * 0.32);
          ctx.drawImage(puff, cx + Math.cos(a) * (W * 0.46) - rad, cy + Math.sin(a) * (H * 0.46) - rad, rad * 2, rad * 2);
        }
        // 3. Accelerated streaming fog flakes whipping outward toward the edges (monotonic phase, 0 gradients)
        const spdK = clamp(p.speed / 30, 0.75, 2.5);
        const cPhase = GAME.cloudPhase;
        for (let i = 0; i < CLOUD_WISPS.length; i++) {
          const w = CLOUD_WISPS[i];
          const tx = Math.abs(w.ca) > 1e-4 ? ((w.ca > 0 ? W - vpX : vpX) / Math.abs(w.ca)) : 9999;
          const ty = Math.abs(w.sa) > 1e-4 ? ((w.sa > 0 ? H - vpY : vpY) / Math.abs(w.sa)) : 9999;
          const edgeD = Math.min(tx, ty);
          const u = (cPhase * w.spd + w.phase) % 1;
          const d0 = edgeD * lerp(0.32, 1.06, u * Math.sqrt(u));
          const env = Math.sin(u * Math.PI) * smoothstep(0.05, 0.42, u);
          const al = env * cv * w.alpha * (0.28 + 0.26 * w.cornerW);
          if (al < 0.015) continue;
          const rx = w.size * (0.55 + u * 1.15) * w.stretch * (0.7 + spdK * 0.35);
          const ry = w.size * (0.26 + u * 0.48);
          ctx.globalAlpha = al;
          ctx.setTransform(sc * w.ca, sc * w.sa, -sc * w.sa, sc * w.ca, (vpX + w.ca * d0) * sc, (vpY + w.sa * d0) * sc);
          ctx.drawImage(puff, -rx, -ry, rx * 2, ry * 2);
        }
      }
      ctx.restore();
    }

    // High-Speed Vignette + Batched Corner Radial Speed Lines (> 1500 km/h; 0 per-frame gradients, 2 batched strokes!)
    if (GAME.hiSpeedK > 0.008 && isFlightCam) {
      const sk = GAME.hiSpeedK;
      const vpX = hasNose ? lerp(cx, clamp(nx, W * 0.30, W * 0.70), 0.22) : cx;
      const vpY = hasNose ? lerp(cy, clamp(ny, H * 0.30, H * 0.70), 0.22) : cy;

      ctx.save();
      if (this._speedVigGrad) {
        ctx.globalAlpha = sk;
        ctx.fillStyle = this._speedVigGrad;
        ctx.fillRect(0, 0, W, H);
      }

      const sPhase = GAME.speedPhase;
      ctx.globalAlpha = 1;
      ctx.lineCap = 'round';

      // Pass A: softer full streaks; Pass B: bright outer tips (creates clean tapered fade with just 2 batched draw calls!)
      const lwBase = 1.15 + sk * 0.65;
      ctx.strokeStyle = `rgba(205, 242, 255, ${(0.18 + sk * 0.24).toFixed(3)})`;
      ctx.lineWidth = lwBase;
      ctx.beginPath();
      for (let i = 0; i < SPEED_RAYS.length; i++) {
        const r = SPEED_RAYS[i];
        if (sk <= r.thr) continue;
        const tx = Math.abs(r.ca) > 1e-4 ? ((r.ca > 0 ? W - vpX : vpX) / Math.abs(r.ca)) : 9999;
        const ty = Math.abs(r.sa) > 1e-4 ? ((r.sa > 0 ? H - vpY : vpY) / Math.abs(r.sa)) : 9999;
        const edgeD = Math.min(tx, ty);
        const u = (sPhase * r.spd + r.phase) % 1;
        const minHead = lerp(0.84, 0.66, r.cornerW);
        const r1 = edgeD * lerp(minHead, 1.06, u);
        const len = edgeD * (0.09 + sk * 0.17) * r.lenK * (0.72 + 0.55 * r.cornerW);
        const r0 = Math.max(edgeD * lerp(0.70, 0.46, r.cornerW), r1 - len);
        if (r1 - r0 < 6) continue;
        ctx.moveTo(vpX + r.ca * r0, vpY + r.sa * r0);
        ctx.lineTo(vpX + r.ca * r1, vpY + r.sa * r1);
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.24 + sk * 0.36).toFixed(3)})`;
      ctx.lineWidth = lwBase * 1.18;
      ctx.beginPath();
      for (let i = 0; i < SPEED_RAYS.length; i++) {
        const r = SPEED_RAYS[i];
        if (sk <= r.thr) continue;
        const tx = Math.abs(r.ca) > 1e-4 ? ((r.ca > 0 ? W - vpX : vpX) / Math.abs(r.ca)) : 9999;
        const ty = Math.abs(r.sa) > 1e-4 ? ((r.sa > 0 ? H - vpY : vpY) / Math.abs(r.sa)) : 9999;
        const edgeD = Math.min(tx, ty);
        const u = (sPhase * r.spd + r.phase) % 1;
        const minHead = lerp(0.84, 0.66, r.cornerW);
        const r1 = edgeD * lerp(minHead, 1.06, u);
        const len = edgeD * (0.09 + sk * 0.17) * r.lenK * (0.72 + 0.55 * r.cornerW);
        const r0 = Math.max(edgeD * lerp(0.70, 0.46, r.cornerW), r1 - len);
        if (r1 - r0 < 6) continue;
        const rm = lerp(r0, r1, 0.55);
        ctx.moveTo(vpX + r.ca * rm, vpY + r.sa * rm);
        ctx.lineTo(vpX + r.ca * r1, vpY + r.sa * r1);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* ---- 2. Top Heading Tape ---- */
    {
      const tapeW = clamp(boxW * 0.54, 210, 340);
      const tapeY = topY + 26;
      const pxPerDeg = tapeW / 46;

      ctx.font = HUD_FONT_LG; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(String(hdgInt).padStart(3, '0'), cx, tapeY - 6);

      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - 5, tapeY + 11); ctx.lineTo(cx, tapeY + 4); ctx.lineTo(cx + 5, tapeY + 11); ctx.stroke();

      ctx.save(); ctx.beginPath(); ctx.rect(cx - tapeW * 0.5, tapeY - 22, tapeW, 30); ctx.clip();
      ctx.lineWidth = 1.3; ctx.font = HUD_FONT_SM; ctx.textBaseline = 'bottom';
      const baseDeg = Math.floor(hdgFloat / 5) * 5;
      for (let d = baseDeg - 30; d <= baseDeg + 30; d += 5) {
        const x = cx + (d - hdgFloat) * pxPerDeg;
        if (Math.abs(x - cx) < 22) continue;
        const major = ((d % 10) + 10) % 10 === 0;
        ctx.beginPath(); ctx.moveTo(x, tapeY); ctx.lineTo(x, tapeY - (major ? 7 : 4)); ctx.stroke();
        if (major) {
          const disp = (((d % 360) + 360) % 360) / 10;
          const card = disp === 0 ? 'С' : disp === 9 ? 'В' : disp === 18 ? 'Ю' : disp === 27 ? 'З' : String(Math.round(disp)).padStart(2, '0');
          ctx.fillText(card, x, tapeY - 9);
        }
      }
      if (t) {
        const tHdg = ((-Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z) / DEG) % 360 + 360) % 360;
        let dAng = tHdg - hdgFloat;
        while (dAng > 180) dAng -= 360;
        while (dAng < -180) dAng += 360;
        const bx = clamp(cx + dAng * pxPerDeg, cx - tapeW * 0.5 + 5, cx + tapeW * 0.5 - 5);
        ctx.save(); ctx.strokeStyle = GAME.locked ? WARN : G; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(bx, tapeY + 1); ctx.lineTo(bx + 4, tapeY + 5); ctx.lineTo(bx, tapeY + 9); ctx.lineTo(bx - 4, tapeY + 5); ctx.closePath(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.strokeStyle = G_DIM; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(cx - tapeW * 0.5, tapeY); ctx.lineTo(cx - 20, tapeY); ctx.moveTo(cx + 20, tapeY); ctx.lineTo(cx + tapeW * 0.5, tapeY); ctx.stroke();
      ctx.strokeStyle = G;
    }

    /* ---- 3. Left Airspeed Box (КМ/Ч) + Vertical Tape + Sound Barrier (0.8–1.0M) + Red Vne Overspeed Zone + Throttle ---- */
    const sosKmh = GAME.speedOfSoundKmh(altMSL);
    const sbMin = sosKmh * 0.80, sbMax = sosKmh * 1.00;
    const inSoundBarrier = kmhFloat >= sbMin && kmhFloat <= sbMax;
    const vneKmh = GAME.vneKmh || GAME.getVneKmh();
    const isOverspeed = GAME.overspeed > 0.01;
    {
      const spdY = cy - boxH * 0.14, tapeX = leftX - 8, tapeH = clamp(boxH * 0.34, 110, 180), pxPerKmh = tapeH / 480;
      const tTop = spdY - tapeH * 0.5, tBot = spdY + tapeH * 0.5;
      ctx.save(); ctx.beginPath(); ctx.rect(tapeX - 58, tTop, 62, tapeH); ctx.clip();

      // Base tape spine
      ctx.strokeStyle = G_DIM; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tapeX, tTop); ctx.lineTo(tapeX, tBot); ctx.stroke();

      // White transonic / sound barrier range indicator (0.80..1.00 Mach)
      const ySbTop = spdY - (sbMax - kmhFloat) * pxPerKmh;
      const ySbBot = spdY - (sbMin - kmhFloat) * pxPerKmh;
      if (ySbBot >= tTop && ySbTop <= tBot) {
        const y0 = Math.max(tTop, ySbTop), y1 = Math.min(tBot, ySbBot);
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(tapeX - 10, y0, 10, Math.max(1, y1 - y0));
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.fillRect(tapeX - 1.6, y0, 3.2, Math.max(2, y1 - y0));
        // Crisp white start (0.8M) and end (1.0M) boundary brackets
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.0;
        ctx.beginPath();
        if (ySbBot >= tTop && ySbBot <= tBot) { ctx.moveTo(tapeX - 13, ySbBot); ctx.lineTo(tapeX + 2, ySbBot); }
        if (ySbTop >= tTop && ySbTop <= tBot) { ctx.moveTo(tapeX - 13, ySbTop); ctx.lineTo(tapeX + 2, ySbTop); }
        ctx.stroke();
        ctx.restore();
      }

      // Red Vne overspeed danger zone above maximum structural airspeed
      const yVne = spdY - (vneKmh - kmhFloat) * pxPerKmh;
      if (yVne >= tTop) {
        const yEnd = Math.min(tBot, yVne);
        if (yEnd > tTop) {
          ctx.save();
          ctx.fillStyle = 'rgba(255, 82, 51, 0.22)';
          ctx.fillRect(tapeX - 10, tTop, 10, yEnd - tTop);
          ctx.fillStyle = WARN;
          ctx.fillRect(tapeX - 1.6, tTop, 3.0, yEnd - tTop);
          if (yVne <= tBot) {
            ctx.strokeStyle = WARN; ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(tapeX - 14, yVne); ctx.lineTo(tapeX + 2, yVne); ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Speed ticks & labels (red above Vne, crisp white inside 0.8..1.0 Mach)
      ctx.font = HUD_FONT_SM; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      const baseKmh = Math.floor(kmhFloat / 50) * 50;
      for (let v = baseKmh - 300; v <= baseKmh + 300; v += 50) {
        if (v < 0) continue;
        const y = spdY - (v - kmhFloat) * pxPerKmh;
        if (Math.abs(y - spdY) < 13) continue;
        const inVne = v >= vneKmh;
        const inSB = !inVne && v >= sbMin && v <= sbMax;
        ctx.strokeStyle = inVne ? WARN : inSB ? '#ffffff' : G;
        ctx.fillStyle = inVne ? WARN : inSB ? '#ffffff' : G;
        ctx.lineWidth = (inVne || inSB) ? 1.5 : 1.2;
        const major = v % 100 === 0;
        ctx.beginPath(); ctx.moveTo(tapeX, y); ctx.lineTo(tapeX - (major ? 9 : 5), y); ctx.stroke();
        if (major) ctx.fillText(String(v), tapeX - 12, y);
      }
      ctx.restore();

      const lowSpd = GAME.stalling || GAME.inSpin || kmh < Math.round((GAME.aircraft.stallKmh || 240) * 1.25);
      const ovBlink = isOverspeed && (Math.floor(T * 8) % 2 === 0);
      const boxCol = isOverspeed ? (ovBlink ? WARN : '#ffffff') : lowSpd ? WARN : inSoundBarrier ? '#ffffff' : G;
      const sBoxH = Math.round(9 * fs), sBoxW = Math.round(58 * fs);
      ctx.lineWidth = 1.5 * lwK; ctx.strokeStyle = boxCol;
      ctx.beginPath(); ctx.moveTo(tapeX + 2, spdY); ctx.lineTo(tapeX + 8, spdY - sBoxH); ctx.lineTo(tapeX + sBoxW, spdY - sBoxH); ctx.lineTo(tapeX + sBoxW, spdY + sBoxH); ctx.lineTo(tapeX + 8, spdY + sBoxH); ctx.closePath();
      if (hc) { ctx.fillStyle = 'rgba(0, 6, 10, 0.82)'; ctx.fill(); }
      ctx.stroke();
      ctx.fillStyle = boxCol;
      ctx.font = HUD_FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(kmh), tapeX + sBoxW - 4, spdY + 0.5);

      ctx.font = HUD_FONT_SM; ctx.textAlign = 'left';
      ctx.fillStyle = isOverspeed ? WARN : inSoundBarrier ? '#ffffff' : G_DIM;
      ctx.fillText(isOverspeed ? (GAME.overspeedStress > 0.35 ? `VNE ${Math.round(GAME.overspeedStress * 100)}%` : 'VNE!') : 'КМ/Ч', tapeX + 8, spdY + sBoxH + Math.round(9 * fs));

      const altOff = !!GAME.altEngineOff;
      const effThr = altOff ? 0 : GAME.thrActual * (GAME.thrEffMul != null ? GAME.thrEffMul : 1);
      const thrPct = altOff ? 0 : Math.round(effThr * 100), isAB = effThr > 1.04;
      const altFail = !altOff && GAME.altStarve > 0.01;
      const thrCol = altOff ? ((Math.floor(T * 6) % 2 === 0) ? WARN : '#ffffff') : GAME.airbrake ? WARN : altFail ? ((Math.floor(T * 8) % 2 === 0 || GAME.altFlameout > 0.25) ? WARN : AMBER) : isAB ? AMBER : G;
      ctx.fillStyle = thrCol;
      const thrY = spdY - sBoxH - Math.round(9 * fs);
      ctx.fillText(altOff ? 'ВЫКЛ 0%' : GAME.airbrake ? `ТОРМ ${thrPct}%` : altFail ? `СБОЙ ${thrPct}%` : isAB ? `ФОРС ${thrPct}%` : `ТЯГА ${thrPct}%`, tapeX + 8, thrY);

      // Compact smooth throttle gauge (actual spool fill + MIL detent + white wheel target pip)
      const tbX = tapeX + 8, tbY = thrY - Math.round(12 * fs), tbW = Math.round(50 * fs), tbH = Math.round(4 * fs);
      const actF = altOff ? 0 : clamp((effThr - 0.12) / 1.23, 0, 1);
      const setF = clamp((GAME.thrSetting - 0.12) / 1.23, 0, 1);
      const milX = tbX + ((1.0 - 0.12) / 1.23) * tbW;
      ctx.strokeStyle = G_SOFT; ctx.lineWidth = 1;
      ctx.strokeRect(tbX, tbY, tbW, tbH);
      ctx.fillStyle = thrCol;
      ctx.fillRect(tbX + 1, tbY + 1, Math.max(0, (tbW - 2) * actF), tbH - 2);
      ctx.strokeStyle = AMBER; ctx.beginPath(); ctx.moveTo(milX, tbY - 1); ctx.lineTo(milX, tbY + tbH + 1); ctx.stroke();
      const pipX = tbX + setF * tbW;
      ctx.fillStyle = '#ffffff';      ctx.fillRect(pipX - 1, tbY - 1.5, 2, tbH + 3);

      ctx.fillStyle = G; ctx.strokeStyle = G;    }

    /* ---- 4. Right Altitude Box + Vertical Tape + Thin-Air 8000–10000m Danger Band + VSI + Radar Altitude ---- */
    {
      const altY = cy - boxH * 0.14, tapeX = rightX + 8, tapeH = clamp(boxH * 0.34, 110, 180), pxPerM = tapeH / 800;
      const aTop = altY - tapeH * 0.5, aBot = altY + tapeH * 0.5;
      ctx.save(); ctx.beginPath(); ctx.rect(tapeX - 4, aTop, 64, tapeH); ctx.clip();
      ctx.strokeStyle = G_DIM; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tapeX, aTop); ctx.lineTo(tapeX, aBot); ctx.stroke();

      // Highlight 6000..8000 m sputter zone (amber) & 8000..10000 m engine cutoff zone (red) on the altitude tape
      const yThin = altY - (6000 - altMSL) * pxPerM;
      const yCut  = altY - (8000 - altMSL) * pxPerM;
      const yCeil = altY - (10000 - altMSL) * pxPerM;
      if (yThin >= aTop && yCut <= aBot) {
        const y0 = Math.max(aTop, yCut), y1 = Math.min(aBot, yThin);
        ctx.fillStyle = 'rgba(255, 230, 160, 0.14)';
        ctx.fillRect(tapeX, y0, 10, Math.max(1, y1 - y0));
        ctx.fillStyle = AMBER;
        ctx.fillRect(tapeX - 1.0, y0, 2.4, Math.max(2, y1 - y0));
      }
      if (yCut >= aTop && yCeil <= aBot) {
        const y0 = Math.max(aTop, yCeil), y1 = Math.min(aBot, yCut);
        ctx.fillStyle = 'rgba(255, 82, 51, 0.20)';
        ctx.fillRect(tapeX, y0, 10, Math.max(1, y1 - y0));
        ctx.fillStyle = WARN;
        ctx.fillRect(tapeX - 1.2, y0, 2.8, Math.max(2, y1 - y0));
      }

      ctx.font = HUD_FONT_SM; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const baseM = Math.floor(altMSL / 100) * 100;
      for (let v = baseM - 600; v <= baseM + 600; v += 100) {
        if (v < 0 || v > 10000) continue;
        const y = altY - (v - altMSL) * pxPerM;
        if (Math.abs(y - altY) < 13) continue;
        const tickCol = v >= 8000 ? WARN : v >= 6000 ? AMBER : G;
        ctx.strokeStyle = tickCol;
        ctx.fillStyle = tickCol;
        ctx.beginPath(); ctx.moveTo(tapeX, y); ctx.lineTo(tapeX + (v % 500 === 0 ? 9 : 5), y); ctx.stroke();
        if (v % 200 === 0) ctx.fillText(String(v), tapeX + 11, y);
      }
      ctx.restore();

      const altCol = GAME.altEngineOff ? WARN : GAME.altStarve > 0.01 ? AMBER : G;
      const aBoxH = Math.round(9 * fs), aBoxW = Math.round(64 * fs);
      ctx.lineWidth = 1.5 * lwK; ctx.strokeStyle = altCol;
      ctx.beginPath(); ctx.moveTo(tapeX - 2, altY); ctx.lineTo(tapeX - 8, altY - aBoxH); ctx.lineTo(tapeX - aBoxW, altY - aBoxH); ctx.lineTo(tapeX - aBoxW, altY + aBoxH); ctx.lineTo(tapeX - 8, altY + aBoxH); ctx.closePath();
      if (hc) { ctx.fillStyle = 'rgba(0, 6, 10, 0.82)'; ctx.fill(); }
      ctx.stroke();
      ctx.fillStyle = altCol;
      ctx.font = HUD_FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(altMSL), tapeX - 11, altY + 0.5);
      ctx.fillStyle = G; ctx.strokeStyle = G;

      ctx.font = HUD_FONT_SM;
      const vsiInt = Math.round(GAME.vsi);
      ctx.fillText(`${vsiInt >= 0 ? '+' : ''}${vsiInt} М/С`, tapeX - 8, altY - aBoxH - Math.round(9 * fs));

      const lowAlt = altAGL < 220;
      ctx.fillStyle = lowAlt ? WARN : G;      ctx.fillText(`РВ ${String(altAGL).padStart(4, ' ')}`, tapeX - 8, altY + aBoxH + Math.round(12 * fs));
      ctx.fillStyle = G;    }

    /* ---- 5. Lower-Left Aerodynamic Telemetry Stack ---- */
    {
      const lx = leftX + 2, ly = cy + boxH * 0.08, lh = Math.round(17 * fs);
      ctx.font = HUD_FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const highAoa = Math.abs(GAME.aoa) > 16;
      ctx.fillStyle = GAME.stalling || GAME.inSpin ? WARN : highAoa ? AMBER : G;
      ctx.fillText(`α  ${GAME.aoa.toFixed(1)}`, lx, ly);

      ctx.fillStyle = inSoundBarrier ? '#ffffff' : GAME.mach >= 1.0 ? AMBER : G;
      ctx.fillText(`M  ${GAME.mach.toFixed(2)}`, lx, ly + lh);

      const gCrit = Math.abs(GAME.gLoad) >= 9.0 || (GAME.kmh > 2000 && Math.abs(GAME.gLoad) > 4.8);
      ctx.fillStyle = gCrit ? WARN : Math.abs(GAME.gLoad) > 6.0 ? AMBER : G;
      ctx.fillText(`G  ${GAME.gLoad.toFixed(1)}`, lx, ly + lh * 2);

      ctx.fillStyle = G; ctx.font = HUD_FONT_SM;
      ctx.fillText(`МАКС G ${GAME.maxG.toFixed(1)}`, lx, ly + lh * 3 + 4);

      const hpPct = Math.ceil((GAME.hp / GAME.maxHp) * 100), hpCrit = hpPct <= 30, hpY = ly + lh * 4 + 10;
      ctx.fillStyle = hpCrit ? WARN : G;      ctx.fillText(`КОРПУС ${String(hpPct).padStart(3, ' ')}%`, lx, hpY);

      const barW = Math.round(78 * fs), barH = Math.round(5 * fs), barY = hpY + Math.round(9 * fs);
      ctx.strokeStyle = hpCrit ? WARN : G_DIM; ctx.lineWidth = Math.max(1, lwK * 0.9);
      ctx.strokeRect(lx, barY, barW, barH);
      ctx.fillRect(lx + 1, barY + 1, Math.max(0, (barW - 2) * clamp(GAME.hp / GAME.maxHp, 0, 1)), Math.max(1, barH - 2));

      // Localized Subsystem Damage indicators (WNG / ENG / HUD)
      const sd = GAME.sysDmg;
      const dmgTags = [];
      if (sd.wing   > 0.05) dmgTags.push([sd.wingSide > 0 ? 'КРЛ-П' : 'КРЛ-Л', sd.wing]);
      if (sd.engine > 0.05) dmgTags.push(['ДВИГ', sd.engine]);
      if (sd.hud    > 0.05) dmgTags.push(['ИЛС', sd.hud]);
      if (dmgTags.length) {
        const tagH = Math.round(12 * fs);
        const sy = barY + barH + Math.round(10 * fs);
        ctx.font = `700 ${Math.round(10 * fs)}px "Bahnschrift", Consolas, monospace`;
        let sx = lx;
        const blink = (Math.floor(T * 5) % 2) === 0;
        for (const [tag, sev] of dmgTags) {
          const crit = sev >= 0.60;
          const col = crit ? (blink ? WARN : '#ffffff') : AMBER;
          ctx.fillStyle = col; ctx.strokeStyle = col;
          const tw = Math.round(tag.length * 6.5 * fs + 8);
          ctx.lineWidth = 1;
          ctx.strokeRect(sx, sy - tagH * 0.5, tw, tagH);
          ctx.fillText(tag, sx + 4, sy + 0.5);
          sx += tw + 5;
        }
      }
      ctx.fillStyle = G; ctx.strokeStyle = G;    }

    /* ---- 6. Lower-Right Mode, Lock/CCIP Status, Flares, Target & Clock ---- */
    {
      const rx = rightX - 2, ry = cy + boxH * 0.08, lh = Math.round(17 * fs);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';

      ctx.font = HUD_FONT;
      let modeLbl = activeW ? activeW.name : GAME.aircraft.gun.short;
      let modeCol = G;
      if (GAME.laserT > 0) { modeLbl = 'ЛАЗЕР ОГОНЬ'; modeCol = AMBER; }
      else if (activeW && activeW.cat === 'bomb') { modeLbl = `СБРОС ${activeW.name}`; modeCol = AMBER; }
      else if (activeW && activeW.guided) {
        if (GAME.locked) { modeLbl = `${activeW.name} ЗАХВАТ`; modeCol = WARN; }
        else if (GAME.lockProgress > 0.02) { modeLbl = `ПОИСК ${Math.round(GAME.lockProgress * 100)}%`; modeCol = AMBER; }
      }
      ctx.fillStyle = modeCol;      ctx.fillText(modeLbl, rx, ry);

      ctx.font = HUD_FONT_SM;
      if (activeW && activeW.guided) {
        const bw = Math.round(82 * fs), bh = Math.round(6 * fs), bx = rx - bw, by = ry + lh - Math.round(bh * 0.5);
        ctx.strokeStyle = GAME.locked ? WARN : G_SOFT; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = GAME.locked ? WARN : AMBER; ctx.fillRect(bx + 1, by + 1, (bw - 2) * clamp(GAME.lockProgress, 0, 1), Math.max(1, bh - 2));
      } else if (activeW && activeW.cat === 'bomb') {
        ctx.fillStyle = AMBER;        ctx.fillText(`РАДИУС ${activeW.radius} М`, rx, ry + lh);
      } else {
        ctx.fillStyle = G_DIM;
        ctx.fillText(activeW ? activeW.title.slice(0, 18) : GAME.aircraft.gun.name, rx, ry + lh);
      }

      const flrMax = GAME.getTuningBonuses().flareMax;
      const flrCh = GAME.flareCharges;
      const flrRdy = flrCh > 0;
      const kFlr = GAME.keyLbl('flares');
      const flrTxt = flrMax > 1
        ? (flrCh >= flrMax ? `[${kFlr}] ЛТЦ ${flrCh}/${flrMax}` : `[${kFlr}] ЛТЦ ${flrCh}/${flrMax} ${GAME.flareCd.toFixed(1)}С`)
        : `[${kFlr}] ЛТЦ ${flrRdy ? 'ГОТ' : GAME.flareCd.toFixed(1) + 'С'}`;
      ctx.fillStyle = flrRdy ? G : G_DIM;      ctx.fillText(flrTxt, rx, ry + lh * 2 + 2);

      ctx.fillStyle = t ? (GAME.locked ? WARN : G) : G_DIM;
      ctx.fillText(t ? `${(tDist / 100).toFixed(1)} КМ ${t.name}` : `[${GAME.keyLbl('lockAim')}] НЕТ ЦЕЛИ`, rx, ry + lh * 3 + 4);

      const mm = String(Math.floor(GAME.runT / 60)).padStart(2, '0');
      const ss = String(Math.floor(GAME.runT % 60)).padStart(2, '0');
      const cs = String(Math.floor((GAME.runT % 1) * 100)).padStart(2, '0');
      ctx.fillStyle = G_DIM;      ctx.fillText(`ВР ${mm}.${ss}.${cs}`, rx, ry + lh * 4 + 4);
      ctx.fillStyle = G; ctx.strokeStyle = G;
    }

    /* ---- 7. Pitch Ladder, True FPM, CCIP Drop Line, Gun Sight, Mouse Aim Ring & Bank Scale ---- */
    if (isFlightCam && hasNose) {
      const pxPerRad = (H * 0.5) / Math.tan(camera.fov * DEG * 0.5);
      const ladX = hasFpm ? fx : nx, ladY = hasFpm ? fy : ny;

      if (this.showHorizon) {
        const clipR = Math.min(halfW * 0.72, halfH * 0.78);
        ctx.save(); ctx.beginPath(); ctx.rect(cx - clipR, topY + 34, clipR * 2, (botY - topY) - 66); ctx.clip();
        ctx.translate(ladX, ladY); ctx.rotate(hRot);

        const stepDeg = isCockpit ? 5 : 10, gap = isCockpit ? 38 : 34, rungW = isCockpit ? 46 : 38, horizW = isCockpit ? 130 : 102;
        ctx.font = HUD_FONT_SM; ctx.textBaseline = 'middle';

        for (let deg = -80; deg <= 80; deg += stepDeg) {
          const y = (fpmPitch - deg * DEG) * pxPerRad;
          if (Math.abs(y) > clipR + 30) continue;
          const fade = clamp(1 - Math.abs(y) / (clipR * 1.08), 0, 1);
          const a = (isCockpit ? 0.85 : 0.65) * fade;
          if (a < 0.04) continue;
          ctx.strokeStyle = `rgba(${hr}, ${hg}, ${hb}, ${a.toFixed(3)})`;
          ctx.fillStyle = ctx.strokeStyle;

          if (deg === 0) {
            ctx.lineWidth = 1.7; ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(-gap - horizW, y); ctx.lineTo(-gap, y); ctx.moveTo(gap, y); ctx.lineTo(gap + horizW, y); ctx.stroke();
          } else {
            const up = deg > 0, tick = up ? 7 : -7;
            ctx.lineWidth = 1.35; ctx.setLineDash(up ? [] : [5, 4]);
            ctx.beginPath();
            ctx.moveTo(-gap - rungW, y); ctx.lineTo(-gap, y); ctx.lineTo(-gap, y + tick);
            ctx.moveTo(gap + rungW, y); ctx.lineTo(gap, y); ctx.lineTo(gap, y + tick);
            ctx.stroke();
            ctx.setLineDash([]);
            const lbl = String(Math.abs(deg));
            ctx.textAlign = 'right'; ctx.fillText(lbl, -gap - rungW - 5, y);
            ctx.textAlign = 'left';  ctx.fillText(lbl, gap + rungW + 5, y);
          }
        }
        ctx.restore();
      }

      if (hasFpm) {
        ctx.save(); ctx.translate(clamp(fx, 28, W - 28), clamp(fy, 28, H - 28)); ctx.rotate(hRot);
        ctx.strokeStyle = GAME.stalling || GAME.inSpin ? WARN : G_DIM;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, TAU); ctx.moveTo(-16, 0); ctx.lineTo(-6.5, 0); ctx.moveTo(6.5, 0); ctx.lineTo(16, 0); ctx.moveTo(0, -6.5); ctx.lineTo(0, -13); ctx.stroke();
        ctx.restore();
      }

      if (GAME.ccip.valid) {
        _hProj.copy(GAME.ccip.pos).project(camera);
        if (_hProj.z < 1) {
          const ix = (_hProj.x * 0.5 + 0.5) * W, iy = (-_hProj.y * 0.5 + 0.5) * H;
          if (ix > -60 && ix < W + 60 && iy > -60 && iy < H + 60) {
            ctx.save();
            ctx.strokeStyle = `rgba(${hr}, ${hg}, ${hb}, 0.72)`; ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]);
            ctx.beginPath(); ctx.moveTo(ladX, ladY); ctx.lineTo(ix, iy); ctx.stroke(); ctx.setLineDash([]);
            ctx.strokeStyle = AMBER; ctx.fillStyle = AMBER; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(ix, iy, 11, 0, TAU); ctx.stroke();
            ctx.beginPath(); ctx.arc(ix, iy, 2.0, 0, TAU); ctx.fill();
            ctx.font = HUD_FONT_SM; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(`СБРОС [${GAME.keyLbl('dropBomb')}] · ${GAME.ccip.time.toFixed(1)} С`, ix + 15, iy);
            ctx.restore();
          }
        }
      }

      const sightR = isCockpit ? 26 : 21;
      ctx.save(); ctx.translate(nx, ny);
      ctx.strokeStyle = G; ctx.lineWidth = (isCockpit ? 2.2 : 1.8) * lwK;
      ctx.beginPath(); ctx.arc(0, 0, sightR, 0, TAU); ctx.stroke();

      if (t && tDist < 420) {
        const rangeFrac = clamp(1 - tDist / 420, 0.05, 1);
        ctx.strokeStyle = GAME.locked ? WARN : G; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, 0, sightR - 3.5, -Math.PI * 0.5, -Math.PI * 0.5 + rangeFrac * TAU); ctx.stroke();
        ctx.strokeStyle = G;      }

      ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -sightR); ctx.lineTo(0, -sightR - 8); ctx.moveTo(-sightR, 0); ctx.lineTo(-sightR - 11, 0); ctx.moveTo(sightR, 0); ctx.lineTo(sightR + 11, 0); ctx.moveTo(0, sightR); ctx.lineTo(0, sightR + 5); ctx.stroke();

      if (GAME.hitMarkT > 0) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        const hsz = 9;
        ctx.beginPath(); ctx.moveTo(-hsz, -hsz); ctx.lineTo(-4, -4); ctx.moveTo(hsz, -hsz); ctx.lineTo(4, -4); ctx.moveTo(-hsz, hsz); ctx.lineTo(-4, 4); ctx.moveTo(hsz, hsz); ctx.lineTo(4, 4); ctx.stroke();
      }

      // Gun Barrel Thermal Arc around lower reticle rim (instant peripheral feedback without clutter!)
      if (GAME.gunHeat > 0.02 || GAME.gunOverheated) {
        const gh = clamp(GAME.gunHeat, 0, 1);
        const oh = !!GAME.gunOverheated;
        const arcR = sightR + 6;
        const span = 112 * DEG;
        const a0 = Math.PI * 0.5 - span * 0.5;
        const a1 = Math.PI * 0.5 + span * 0.5;
        const blinkG = (Math.floor(T * 8) % 2) === 0;
        const gCol = oh ? (blinkG ? WARN : '#ffffff') : gh >= 0.70 ? AMBER : G;

        ctx.strokeStyle = oh ? 'rgba(255, 82, 51, 0.30)' : G_SOFT;
        ctx.lineWidth = 2.6 * lwK;
        ctx.beginPath(); ctx.arc(0, 0, arcR, a0, a1); ctx.stroke();

        ctx.strokeStyle = gCol;
        ctx.lineWidth = (oh ? 3.2 : 2.8) * lwK;
        ctx.beginPath(); ctx.arc(0, 0, arcR, a0, a0 + span * gh); ctx.stroke();

        if (oh) {
          ctx.font = HUD_FONT_SM; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillStyle = gCol;
          ctx.fillText('ПЕРЕГРЕВ', 0, arcR + 6);
        }
      }
      ctx.restore();

      if (!GAME.wheelOpen && GAME.takeoverT <= 0) {
        _hProj.copy(p.pos).addScaledVector(GAME.aimDir, 220).project(camera);
        if (_hProj.z < 1) {
          const ax = clamp((_hProj.x * 0.5 + 0.5) * W, 24, W - 24);
          const ay = clamp((-_hProj.y * 0.5 + 0.5) * H, 24, H - 24);
          const distAim = Math.hypot(ax - nx, ay - ny);
          ctx.save();
          if (distAim > sightR + 14) {
            ctx.strokeStyle = `rgba(${hr}, ${hg}, ${hb}, 0.42)`; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(nx + (ax - nx) / distAim * (sightR + 2), ny + (ay - ny) / distAim * (sightR + 2)); ctx.lineTo(ax - (ax - nx) / distAim * 16, ay - (ay - ny) / distAim * 16); ctx.stroke(); ctx.setLineDash([]);
          }
          ctx.strokeStyle = G; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(ax, ay, 15, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#eafff0'; ctx.beginPath(); ctx.arc(ax, ay, 1.6, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }

      {
        const rollR = clamp(boxH * 0.33, 114, 170), rcy = cy + 2;
        ctx.save(); ctx.strokeStyle = G_DIM; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cx, rcy, rollR, Math.PI * 0.5 - 45 * DEG, Math.PI * 0.5 + 45 * DEG); ctx.stroke();
        for (const aDeg of [-45, -30, -15, 0, 15, 30, 45]) {
          const a = Math.PI * 0.5 + aDeg * DEG, len = aDeg === 0 ? 9 : (aDeg % 30 === 0 ? 7 : 4);
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * rollR, rcy + Math.sin(a) * rollR); ctx.lineTo(cx + Math.cos(a) * (rollR + len), rcy + Math.sin(a) * (rollR + len)); ctx.stroke();
        }
        const pa = Math.PI * 0.5 + clamp(-planeRoll, -45 * DEG, 45 * DEG);
        const px = cx + Math.cos(pa) * (rollR - 2), py = rcy + Math.sin(pa) * (rollR - 2);
        ctx.save(); ctx.translate(px, py); ctx.rotate(pa + Math.PI * 0.5);
        ctx.fillStyle = inverted ? WARN : G;        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4.5, 8); ctx.lineTo(4.5, 8); ctx.closePath(); ctx.fill();
        ctx.restore();
        if (inverted) {
          ctx.font = HUD_FONT_SM; ctx.textAlign = 'center'; ctx.fillStyle = WARN;          ctx.fillText(`ПЕРЕВЁРНУТ · ${Math.round(planeRoll / DEG)}°`, cx, rcy + rollR + 18);
        }
        ctx.restore();
      }

      if (pullUp && (Math.floor(T * 8) % 2) === 0) {
        ctx.save(); ctx.strokeStyle = WARN; ctx.lineWidth = 2.6;
        const bx = 54;
        ctx.beginPath(); ctx.moveTo(cx - bx, cy - bx); ctx.lineTo(cx + bx, cy + bx); ctx.moveTo(cx + bx, cy - bx); ctx.lineTo(cx - bx, cy + bx); ctx.stroke();
        ctx.restore();
      }
    }

    /* ---- 8. Target Designator + Progressive Seeker Lock Reticle + LCOS Gun Lead ---- */
    if (t) {
      _hProj.copy(t.pos).project(camera);
      const inFront = _hProj.z < 1;
      const sx = (_hProj.x * 0.5 + 0.5) * W, sy = (-_hProj.y * 0.5 + 0.5) * H;
      const onScr = inFront && sx > 24 && sx < W - 24 && sy > 24 && sy < H - 24;

      if (onScr) {
        const seeking = !GAME.locked && GAME.lockProgress > 0.02;
        const col = GAME.locked ? WARN : seeking ? AMBER : G;
        ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.7 * lwK;

        const bs = 18, c = 7;
        ctx.save(); ctx.translate(sx, sy);
        if (GAME.locked) ctx.rotate(Math.PI * 0.25);
        ctx.beginPath();
        ctx.moveTo(-bs, -bs + c); ctx.lineTo(-bs, -bs); ctx.lineTo(-bs + c, -bs);
        ctx.moveTo(bs - c, -bs);  ctx.lineTo(bs, -bs);  ctx.lineTo(bs, -bs + c);
        ctx.moveTo(bs, bs - c);   ctx.lineTo(bs, bs);   ctx.lineTo(bs - c, bs);
        ctx.moveTo(-bs + c, bs);  ctx.lineTo(-bs, bs);  ctx.lineTo(-bs, bs - c);
        ctx.stroke(); ctx.restore();

        if (seeking) {
          const sr = lerp(38, 21, GAME.lockProgress);
          ctx.save(); ctx.translate(sx, sy); ctx.strokeStyle = AMBER; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(0, 0, sr, -Math.PI * 0.5, -Math.PI * 0.5 + GAME.lockProgress * TAU); ctx.stroke();
          ctx.rotate(T * 4.5); ctx.lineWidth = 1.2;
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI * 0.5;
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * (sr + 3), Math.sin(a) * (sr + 3)); ctx.lineTo(Math.cos(a) * (sr + 9), Math.sin(a) * (sr + 9)); ctx.stroke();
          }
          ctx.restore();
        }

        ctx.font = HUD_FONT_SM; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        const stTag = GAME.locked ? 'ЗАХВАТ ' : seeking ? `ПОИСК ${Math.round(GAME.lockProgress * 100)}% ` : '';
        ctx.fillText(`${stTag}${t.name}`, sx + 22, sy - 4);
        ctx.textBaseline = 'top';
        ctx.fillText(`${(tDist / 100).toFixed(1)} КМ · HP ${Math.ceil(t.hp)}`, sx + 22, sy + 2);

        if (isFlightCam && tDist < 280) {
          _hLead.copy(t.pos).addScaledVector(t.vel, tDist / 195).project(camera);
          if (_hLead.z < 1) {
            const lx = (_hLead.x * 0.5 + 0.5) * W, ly = (-_hLead.y * 0.5 + 0.5) * H;
            ctx.strokeStyle = 'rgba(255, 224, 130, 0.55)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(lx, ly); ctx.stroke(); ctx.setLineDash([]);
            ctx.strokeStyle = AMBER; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(lx, ly, 8, 0, TAU); ctx.stroke();
            ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(lx, ly, 1.5, 0, TAU); ctx.fill();
          }
        }
        ctx.restore();
      } else {
        let dx = _hProj.x, dy = -_hProj.y;
        if (!inFront) { dx = -dx; dy = -dy; }
        const ang = Math.atan2(dy, dx);
        const rx = Math.min(W * 0.42, halfW + 44), ry = Math.min(H * 0.40, halfH + 24);
        const ax = cx + Math.cos(ang) * rx, ay = cy + Math.sin(ang) * ry;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang + Math.PI * 0.5);
        ctx.fillStyle = WARN;        ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 7); ctx.lineTo(0, 3); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    // Screen-space Sonic Boom shockwave ring + RGB Chromatic Aberration impulse when piercing Mach 1.0
    if (GAME.sonicPulse > 0.01 || GAME.chromaPulse > 0.01) {
      const sp = GAME.sonicPulse;
      const cp = GAME.chromaPulse;
      ctx.save();
      if (sp > 0.01) {
        const u = 1 - sp;
        const maxDim = Math.hypot(W, H) * 0.55;
        const rRing = lerp(42, maxDim, 1 - Math.pow(1 - u, 2.4));
        const rInner = rRing * 0.76;
        const rgbSplit = cp > 0.01 ? (3.5 + cp * 13.0) : 0;

        if (rgbSplit > 0.2) {
          ctx.globalCompositeOperation = 'lighter';
          // Outer Red-shifted chromatic shockwave fringe
          ctx.strokeStyle = `rgba(255, 62, 92, ${(cp * 0.68).toFixed(3)})`;
          ctx.lineWidth = 1.6 + cp * 2.8;
          ctx.beginPath(); ctx.arc(cx - rgbSplit * 0.45, cy, rRing + rgbSplit, 0, TAU); ctx.stroke();
          // Inner Cyan/Blue-shifted chromatic shockwave fringe
          ctx.strokeStyle = `rgba(56, 214, 255, ${(cp * 0.72).toFixed(3)})`;
          ctx.lineWidth = 1.6 + cp * 2.8;
          ctx.beginPath(); ctx.arc(cx + rgbSplit * 0.45, cy, Math.max(12, rRing - rgbSplit), 0, TAU); ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }

        ctx.strokeStyle = `rgba(225, 248, 255, ${(sp * 0.74).toFixed(3)})`;
        ctx.lineWidth = 1.5 + sp * 3.5;
        ctx.beginPath(); ctx.arc(cx, cy, rRing, 0, TAU); ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${(sp * 0.40).toFixed(3)})`;
        ctx.lineWidth = 1.0 + sp * 1.4;
        ctx.beginPath(); ctx.arc(cx, cy, rInner, 0, TAU); ctx.stroke();

        // Peripheral Mach compression rays around the ring (1 batched stroke!)
        const rays = 16, rTip = rRing + 28 * sp;
        ctx.beginPath();
        for (let k = 0; k < rays; k++) {
          const a = (k / rays) * TAU, ca = Math.cos(a), sa = Math.sin(a);
          ctx.moveTo(cx + ca * rInner, cy + sa * rInner);
          ctx.lineTo(cx + ca * rTip, cy + sa * rTip);
        }
        ctx.stroke();
      }

      // Brief peripheral Red/Cyan corner burst streaks during Mach 1.0 chromatic aberration spike (2 batched strokes!)
      if (cp > 0.02 && !rm) {
        const cEnv = cp * cp;
        const cornerD = Math.hypot(cx, cy);
        const shift = 4.5 * cp, shift15 = shift * 1.5;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.3 + cp * 1.1;

        ctx.strokeStyle = `rgba(255, 58, 88, ${(cEnv * 0.44).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const r = SPEED_RAYS[(i * 2 + 1) % SPEED_RAYS.length];
          const r0 = cornerD * (0.58 + (i % 3) * 0.07), r1 = cornerD * 1.02;
          ctx.moveTo(cx + r.ca * r0 - shift, cy + r.sa * r0);
          ctx.lineTo(cx + r.ca * r1 - shift15, cy + r.sa * r1);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(52, 224, 255, ${(cEnv * 0.46).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const r = SPEED_RAYS[(i * 2 + 1) % SPEED_RAYS.length];
          const r0 = cornerD * (0.58 + (i % 3) * 0.07), r1 = cornerD * 1.02;
          ctx.moveTo(cx + r.ca * r0 + shift, cy + r.sa * r0);
          ctx.lineTo(cx + r.ca * r1 + shift15, cy + r.sa * r1);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Helper: true 4-corner 3D perspective-correct MFD warp via cached offscreen buffer + 4x4 3D subdivided triangle mesh
    // Keeps all 4 corners (tl, tr, bl, br) locked 100% flush inside the 3D cockpit bezel at any Alt Free-Look / Padlock angle!
    const projectMfd = (quad, sw, sh, drawFn) => {
      if (!quad || !quad.valid) return;
      const N = 4, N1 = N + 1;
      if (!this._mfdGrid || this._mfdGrid.length !== N1 * N1) {
        this._mfdGrid = Array.from({ length: N1 * N1 }, () => ({ x: 0, y: 0, ok: false }));
      }
      const grid = this._mfdGrid;
      const tl = quad.tl, tr = quad.tr, bl = quad.bl, br = quad.br;
      let okCnt = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

      for (let j = 0; j <= N; j++) {
        const v = j / N, v0 = 1 - v;
        for (let i = 0; i <= N; i++) {
          const u = i / N, u0 = 1 - u;
          const w00 = u0 * v0, w10 = u * v0, w01 = u0 * v, w11 = u * v;
          _hProj.set(
            tl.x * w00 + tr.x * w10 + bl.x * w01 + br.x * w11,
            tl.y * w00 + tr.y * w10 + bl.y * w01 + br.y * w11,
            tl.z * w00 + tr.z * w10 + bl.z * w01 + br.z * w11
          ).applyMatrix4(camera.matrixWorldInverse);
          const pt = grid[j * N1 + i];
          if (_hProj.z < -0.14) {
            _hProj.applyMatrix4(camera.projectionMatrix);
            const sx = (_hProj.x * 0.5 + 0.5) * W;
            const sy = (-_hProj.y * 0.5 + 0.5) * H;
            pt.x = sx; pt.y = sy;
            pt.ok = Number.isFinite(sx) && Number.isFinite(sy) && _hProj.z > -1 && _hProj.z < 1;
            if (pt.ok) {
              if (sx < minX) minX = sx;
              if (sx > maxX) maxX = sx;
              if (sy < minY) minY = sy;
              if (sy > maxY) maxY = sy;
              okCnt++;
            }
          } else {
            pt.ok = false;
          }
        }
      }
      if (okCnt < 3 || maxX < -4 || minX > W + 4 || maxY < -4 || minY > H + 4) return;

      // Verify at least one front-facing visible triangle exists before rendering the MFD texture
      let totalArea = 0;
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const p00 = grid[j * N1 + i], p10 = grid[j * N1 + i + 1];
          const p01 = grid[(j + 1) * N1 + i], p11 = grid[(j + 1) * N1 + i + 1];
          if (p00.ok && p10.ok && p01.ok) {
            const det1 = (p10.x - p00.x) * (p01.y - p00.y) - (p10.y - p00.y) * (p01.x - p00.x);
            if (det1 > 0.5) totalArea += det1 * 0.5;
          }
          if (p11.ok && p01.ok && p10.ok) {
            const det2 = (p01.x - p11.x) * (p10.y - p11.y) - (p01.y - p11.y) * (p10.x - p11.x);
            if (det2 > 0.5) totalArea += det2 * 0.5;
          }
        }
      }
      if (totalArea <= 160 || totalArea >= W * H * 0.85) return;

      // Render MFD once onto reusable 2x supersampled scratch canvas (0 per-frame allocations)
      const mScale = 2;
      const needW = Math.ceil(sw * mScale) + 4, needH = Math.ceil(sh * mScale) + 4;
      if (!this._mfdBuf) {
        const mc = document.createElement('canvas');
        mc.width = Math.max(512, needW);
        mc.height = Math.max(512, needH);
        const mctx = mc.getContext('2d');
        if (typeof I18N !== 'undefined' && I18N.hookCanvas) I18N.hookCanvas(mctx);
        this._mfdBuf = mc;
        this._mfdCtx = mctx;
      } else if (this._mfdBuf.width < needW || this._mfdBuf.height < needH) {
        this._mfdBuf.width = Math.max(this._mfdBuf.width, needW);
        this._mfdBuf.height = Math.max(this._mfdBuf.height, needH);
      }
      const mCanvas = this._mfdBuf, mCtx = this._mfdCtx;
      mCtx.setTransform(mScale, 0, 0, mScale, 0, 0);
      mCtx.clearRect(0, 0, sw + 2, sh + 2);
      mCtx.globalAlpha = 1;
      mCtx.globalCompositeOperation = 'source-over';
      mCtx.setLineDash([]);
      mCtx.lineCap = 'square';
      mCtx.lineJoin = 'miter';

      ctx = mCtx;
      try {
        drawFn(sw, sh);
      } finally {
        ctx = hCtx;
      }

      const du = sw / N, dv = sh / N;
      const maxTriArea = W * H * 0.5;
      const cTL = grid[0], cTR = grid[N], cBL = grid[N * N1], cBR = grid[N * N1 + N];
      const clipOuter = cTL.ok && cTR.ok && cBR.ok && cBL.ok;

      hCtx.save();
      if (clipOuter) {
        hCtx.beginPath();
        hCtx.moveTo(cTL.x, cTL.y);
        hCtx.lineTo(cTR.x, cTR.y);
        hCtx.lineTo(cBR.x, cBR.y);
        hCtx.lineTo(cBL.x, cBL.y);
        hCtx.closePath();
        hCtx.clip();
      }

      const warpTri = (x0, y0, x1, y1, x2, y2, a, b, c, d, e, f, dx0, dy0, dw, dh) => {
        const det = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
        if (det <= 0.25 || det > maxTriArea) return;
        // Micro-expand triangle 0.65px from centroid to eliminate internal diagonal AA hairlines
        const mcx = (x0 + x1 + x2) / 3, mcy = (y0 + y1 + y2) / 3;
        let d0x = x0 - mcx, d0y = y0 - mcy, l0 = Math.hypot(d0x, d0y) || 1;
        let d1x = x1 - mcx, d1y = y1 - mcy, l1 = Math.hypot(d1x, d1y) || 1;
        let d2x = x2 - mcx, d2y = y2 - mcy, l2 = Math.hypot(d2x, d2y) || 1;
        const pad = 0.65;
        hCtx.save();
        hCtx.beginPath();
        hCtx.moveTo(x0 + d0x / l0 * pad, y0 + d0y / l0 * pad);
        hCtx.lineTo(x1 + d1x / l1 * pad, y1 + d1y / l1 * pad);
        hCtx.lineTo(x2 + d2x / l2 * pad, y2 + d2y / l2 * pad);
        hCtx.closePath();
        hCtx.clip();
        hCtx.transform(a, b, c, d, e, f);
        hCtx.drawImage(mCanvas, dx0 * mScale, dy0 * mScale, dw * mScale, dh * mScale, dx0, dy0, dw, dh);
        hCtx.restore();
      };

      for (let j = 0; j < N; j++) {
        const v0 = j * dv, v1 = v0 + dv;
        const dy0 = Math.max(0, v0 - 1), dh = Math.min(sh, v1 + 1) - dy0;
        for (let i = 0; i < N; i++) {
          const p00 = grid[j * N1 + i], p10 = grid[j * N1 + i + 1];
          const p01 = grid[(j + 1) * N1 + i], p11 = grid[(j + 1) * N1 + i + 1];
          const u0 = i * du, u1 = u0 + du;
          const dx0 = Math.max(0, u0 - 1), dw = Math.min(sw, u1 + 1) - dx0;
          if (p00.ok && p10.ok && p01.ok) {
            const a = (p10.x - p00.x) / du, b = (p10.y - p00.y) / du;
            const c = (p01.x - p00.x) / dv, d = (p01.y - p00.y) / dv;
            warpTri(p00.x, p00.y, p10.x, p10.y, p01.x, p01.y, a, b, c, d, p00.x - a * u0 - c * v0, p00.y - b * u0 - d * v0, dx0, dy0, dw, dh);
          }
          if (p11.ok && p01.ok && p10.ok) {
            const a = (p11.x - p01.x) / du, b = (p11.y - p01.y) / du;
            const c = (p11.x - p10.x) / dv, d = (p11.y - p10.y) / dv;
            warpTri(p11.x, p11.y, p01.x, p01.y, p10.x, p10.y, a, b, c, d, p11.x - a * u1 - c * v1, p11.y - b * u1 - d * v1, dx0, dy0, dw, dh);
          }
        }
      }
      hCtx.restore();
    };

    // Live 3D Cockpit Left MFD (SYS: Wireframe Damage Schematic + Breach Halos + Live Hardpoint Dots + AB Glow + CRT Sweep)
    if (isCockpit && GAME.cockpitLeftMfd && GAME.cockpitLeftMfd.valid) {
      projectMfd(GAME.cockpitLeftMfd, 164, 164, (S) => {
        const ac = GAME.aircraft, sd = GAME.sysDmg, blinkM = (Math.floor(T * 6) % 2) === 0;
        ctx.fillStyle = 'rgba(2, 11, 10, 0.91)';
        ctx.fillRect(0, 0, S, S);
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.12)`; ctx.lineWidth = 1;
        for (let k = 1; k < 4; k++) {
          const pG = S * k / 4;
          ctx.beginPath(); ctx.moveTo(pG, 0); ctx.lineTo(pG, S); ctx.moveTo(0, pG); ctx.lineTo(S, pG); ctx.stroke();
        }
        // Subtle animated CRT refresh scanline
        const scanY = (T * 38) % S;
        ctx.fillStyle = `rgba(${hr},${hg},${hb},0.06)`;
        ctx.fillRect(0, scanY, S, 3);

        ctx.font = '700 10px "Bahnschrift", Consolas, monospace';
        ctx.fillStyle = G; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('СИСТ', 6, 5);
        ctx.textAlign = 'right';
        ctx.fillStyle = (GAME.hp / Math.max(1, GAME.maxHp)) < 0.35 ? WARN : G;
        ctx.fillText(`HP ${Math.ceil(GAME.hp / Math.max(1, GAME.maxHp) * 100)}%`, S - 6, 5);

        const gl = GLYPHS[ac.glyph] || GLYPHS.arrow;
        const jcx = S * 0.41, jcy = S * 0.49;
        const jsc = ac.id === 'b2' ? 14.2 : ac.id === 'a10' ? 15.8 : 18.0;
        ctx.lineWidth = 1.55;
        for (let i = 0; i < gl.length; i += 6) {
          const x0 = gl[i], z0 = gl[i + 2], x1 = gl[i + 3], z1 = gl[i + 5];
          const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
          let col = G;
          if (sd.wing > 0.05 && isWingSegment(ac, sd.wingSide, x0, z0, x1, z1)) col = blinkM ? WARN : AMBER;
          else if (sd.engine > 0.05 && mz < -0.55 && Math.abs(mx) < 0.72) col = blinkM ? WARN : AMBER;
          else if (sd.hud > 0.05 && mz > 0.65 && Math.abs(mx) < 0.42) col = blinkM ? WARN : AMBER;
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(jcx + x0 * jsc, jcy - z0 * jsc);
          ctx.lineTo(jcx + x1 * jsc, jcy - z1 * jsc);
          ctx.stroke();
        }

        // Pulsing red alert halo seated strictly on each aircraft's actual damaged zone
        const dmgRing = (dx, dy) => {
          ctx.strokeStyle = blinkM ? WARN : AMBER; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(dx, dy, 8.5 + Math.sin(T * 10) * 2.2, 0, TAU); ctx.stroke();
        };
        if (sd.wing > 0.05) {
          const wpM = wingLocalXZ(ac, sd.wingSide, 0.58, 0.48);
          dmgRing(jcx + wpM.x * jsc, jcy - wpM.z * jsc);
        }
        if (sd.engine > 0.05) dmgRing(jcx, jcy + (ac.id === 'b2' ? 10 : 22));
        if (sd.hud > 0.05)    dmgRing(jcx, jcy - (ac.id === 'b2' ? 14 : 20));

        if (GAME.thrActual > 1.04 && !GAME.altEngineOff) {
          const abLen = 10 + Math.sin(T * 42) * 3.5;
          const tailY = jcy + 27;
          const drawNoz = (sx, halfW, isDmg) => {
            let l = abLen, col = AMBER;
            if (isDmg && sd.engine > 0.05) {
              if (GAME.engCough > 0.12) { l *= clamp(1 - GAME.engCough * 0.78, 0.15, 1); col = WARN; }
              else if (GAME.engBackfire > 0.12) { l *= 1.15 + GAME.engBackfire * 0.55; col = WARN; }
            }
            ctx.strokeStyle = col; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(jcx + sx - halfW, tailY); ctx.lineTo(jcx + sx, tailY + l); ctx.lineTo(jcx + sx + halfW, tailY); ctx.stroke();
          };
          if (ac.engines === 1) drawNoz(0, 4, true);
          else { drawNoz(-6, 3, false); drawNoz(6, 3, true); }
        }

        const hps = ac.hardpoints || [], lArr = GAME.loadout;
        for (let i = 0; i < ac.slots; i++) {
          const hp = hps[i];
          if (!hp || !hp.m) continue;
          const hx = jcx + hp.m[0] * jsc, hy = jcy - hp.m[1] * jsc;
          const hasW = !!(lArr && lArr[i]);
          const isAct = i === GAME.activeSlot;
          const onCd = (GAME.slotCd[i] || 0) > 0;
          ctx.fillStyle = !hasW ? G_SOFT : onCd ? AMBER : isAct ? '#ffffff' : G;
          ctx.beginPath(); ctx.arc(hx, hy, isAct ? 3.4 : 2.3, 0, TAU); ctx.fill();
          if (isAct) {
            ctx.strokeStyle = AMBER; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.arc(hx, hy, 5.6, 0, TAU); ctx.stroke();
          }
        }

        ctx.font = '700 8.5px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = Math.abs(GAME.aoa) > 15 ? AMBER : G_DIM;
        ctx.fillText(`α${GAME.aoa.toFixed(0)}°`, 5, 22);
        ctx.fillStyle = Math.abs(GAME.gLoad) > 5.8 ? WARN : G_DIM;
        ctx.fillText(`${GAME.gLoad.toFixed(1)}G`, 5, 33);
        const mfdOff = !!GAME.altEngineOff;
        const mfdEffT = mfdOff ? 0 : GAME.thrActual * (GAME.thrEffMul != null ? GAME.thrEffMul : 1);
        ctx.fillStyle = mfdOff || GAME.airbrake ? WARN : GAME.altStarve > 0.01 ? AMBER : mfdEffT > 1.04 ? AMBER : G_DIM;
        ctx.fillText(mfdOff ? 'ВЫКЛ' : `${Math.round(mfdEffT * 100)}%`, 5, 44);

        const thrF = mfdOff ? 0 : clamp(mfdEffT / 1.35, 0.04, 1);
        const thrBarCol = mfdOff ? WARN : GAME.altStarve > 0.01 ? AMBER : mfdEffT > 1.04 ? AMBER : G;
        const gF   = clamp(Math.abs(GAME.gLoad) / 9.0, 0.04, 1);
        const hpF  = clamp(GAME.hp / Math.max(1, GAME.maxHp), 0, 1);
        const mBars = (ac.id === 'b2')
          ? [
              ['1', thrF, thrBarCol],
              ['2', thrF, thrBarCol],
              ['К', hpF,  hpF < 0.35 ? WARN : G]
            ]
          : [
              ['Т', thrF, thrBarCol],
              ['G', gF,   Math.abs(GAME.gLoad) > 5.8 ? WARN : G],
              ['К', hpF,  hpF < 0.35 ? WARN : G]
            ];
        const bTop = 26, bH = 98;
        ctx.font = '700 9px "Bahnschrift", Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        for (let i = 0; i < mBars.length; i++) {
          const bx = S - 42 + i * 13;
          ctx.strokeStyle = G_SOFT; ctx.lineWidth = 1; ctx.strokeRect(bx, bTop, 8, bH);
          const fh = bH * mBars[i][1];
          ctx.fillStyle = mBars[i][2]; ctx.fillRect(bx + 1, bTop + bH - fh + 1, 6, Math.max(1, fh - 2));
          ctx.fillStyle = G_DIM; ctx.fillText(mBars[i][0], bx + 4, bTop + bH + 3);
        }

        ctx.font = '700 9.5px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        const dList = [];
        if (sd.wing > 0.05) dList.push('КРЛ');
        if (sd.engine > 0.05 || GAME.altStarve > 0.01 || GAME.altEngineOff) dList.push('ДВГ');
        if (sd.hud > 0.05) dList.push('ИЛС');
        if (dList.length) {
          ctx.fillStyle = blinkM ? WARN : '#ffffff';
          ctx.fillText(`СБОЙ: ${dList.join(' ')}`, 6, S - 4);
        } else {
          const mods = GAME.activeTuning.filter(Boolean).map(id => TUNING_BY_ID[id].short);
          ctx.fillStyle = mods.length ? AMBER : G_DIM;
          ctx.fillText(mods.length ? `ТЮН: ${mods.join('·')}` : 'СИСТЕМЫ В НОРМЕ', 6, S - 4);
        }
      });
    }

    // Live 3D Cockpit Center UFC (WPN: Active Weapon / Flares / Live Pitch+Roll ADI w/ Bank Arc / Stores Strip / Caution)
    if (isCockpit && GAME.cockpitCenterMfd && GAME.cockpitCenterMfd.valid) {
      projectMfd(GAME.cockpitCenterMfd, 210, 112, (SW, SH) => {
        const blinkM = (Math.floor(T * 6) % 2) === 0;
        ctx.fillStyle = 'rgba(2, 11, 10, 0.90)';
        ctx.fillRect(0, 0, SW, SH);
        ctx.strokeStyle = G_SOFT; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(SW, 24); ctx.moveTo(0, SH - 22); ctx.lineTo(SW, SH - 22); ctx.stroke();

        ctx.font = '700 11px "Bahnschrift", Consolas, monospace'; ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = activeW ? (activeW.cat === 'bomb' ? AMBER : G) : G_DIM;
        ctx.fillText(activeW ? `ОРЖ ${activeW.name}` : `ПШК ${GAME.aircraft.gun.short}`, 8, 12);
        const ufcFlrMax = GAME.getTuningBonuses().flareMax;
        const ufcFlrCh = GAME.flareCharges;
        ctx.textAlign = 'right';
        ctx.fillStyle = ufcFlrCh > 0 ? G : AMBER;
        ctx.fillText(
          ufcFlrMax > 1
            ? (ufcFlrCh > 0 ? `ЛТЦ ${ufcFlrCh}/${ufcFlrMax}` : `ЛТЦ ${GAME.flareCd.toFixed(1)}`)
            : (ufcFlrCh > 0 ? 'ЛТЦ ГОТ' : `ЛТЦ ${GAME.flareCd.toFixed(1)}`),
          SW - 8, 12
        );

        // Center-Left: Live Pitch + Roll ADI Artificial Horizon Ball + Roll Caret
        const adiX = 38, adiY = 55, adiR = 23;
        ctx.save();
        ctx.beginPath(); ctx.arc(adiX, adiY, adiR, 0, TAU); ctx.clip();
        ctx.translate(adiX, adiY);
        ctx.rotate(hRot);
        const pOff = clamp(fpmPitch * 24, -18, 18);
        ctx.fillStyle = `rgba(${hr},${hg},${hb},0.18)`;
        ctx.fillRect(-adiR - 4, pOff, (adiR + 4) * 2, adiR + 24);
        ctx.strokeStyle = G; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-adiR, pOff); ctx.lineTo(adiR, pOff); ctx.stroke();
        ctx.strokeStyle = G_DIM; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-9, pOff - 8); ctx.lineTo(9, pOff - 8);
        ctx.moveTo(-5, pOff - 15); ctx.lineTo(5, pOff - 15);
        ctx.moveTo(-9, pOff + 8); ctx.lineTo(9, pOff + 8);
        ctx.moveTo(-5, pOff + 15); ctx.lineTo(5, pOff + 15);
        ctx.stroke();
        // Top bank pointer triangle rotating with horizon
        ctx.fillStyle = AMBER;
        ctx.beginPath(); ctx.moveTo(0, -adiR + 2); ctx.lineTo(-3, -adiR + 7); ctx.lineTo(3, -adiR + 7); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = G_SOFT; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(adiX, adiY, adiR, 0, TAU); ctx.stroke();
        ctx.strokeStyle = AMBER; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(adiX - 8, adiY); ctx.lineTo(adiX - 3, adiY); ctx.lineTo(adiX, adiY + 3); ctx.lineTo(adiX + 3, adiY); ctx.lineTo(adiX + 8, adiY); ctx.stroke();

        // Center-Right: Compact 1..5 Hardpoint Stores Grid + Active Weapon Reload / Seeker Lock Bar
        const sCnt = GAME.aircraft.slots, lArr = GAME.loadout;
        const stX0 = 70, stW = SW - 78, stY = 31;
        const cellW = Math.min(25, Math.floor((stW - (sCnt - 1) * 3) / Math.max(1, sCnt)));
        ctx.font = '700 8.5px "Bahnschrift", Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = 0; i < sCnt; i++) {
          const sx = stX0 + i * (cellW + 3);
          const wid = lArr[i];
          const wObj = wid ? WEAPON_BY_ID[wid] : null;
          const isAct = i === GAME.activeSlot;
          const onCd = (GAME.slotCd[i] || 0) > 0;
          ctx.fillStyle = isAct ? `rgba(${hr},${hg},${hb},0.28)` : 'rgba(0,0,0,0.35)';
          ctx.fillRect(sx, stY, cellW, 20);
          ctx.strokeStyle = !wid ? G_SOFT : isAct ? AMBER : onCd ? G_DIM : G;
          ctx.lineWidth = isAct ? 1.5 : 1;
          ctx.strokeRect(sx, stY, cellW, 20);
          ctx.fillStyle = !wid ? G_SOFT : onCd ? AMBER : isAct ? '#ffffff' : G;
          const sLbl = wObj ? (wObj.cat === 'bomb' ? 'B' : wObj.id === 'tls' ? 'L' : wObj.id === 'rktl' ? 'R' : 'M') + (i + 1) : String(i + 1);
          ctx.fillText(sLbl, sx + cellW * 0.5, stY + 10);
        }
        if (activeW) {
          const cd = GAME.slotCd[GAME.activeSlot] || 0;
          const maxCd = Math.max(0.1, activeW.cd * GAME.getTuningBonuses().weapCdMul);
          const frac = cd <= 0 ? 1 : clamp(1 - cd / maxCd, 0, 1);
          ctx.strokeStyle = G_SOFT; ctx.lineWidth = 1; ctx.strokeRect(stX0, 56, stW, 7);
          ctx.fillStyle = cd <= 0 ? (GAME.locked ? WARN : G) : AMBER;
          ctx.fillRect(stX0 + 1, 57, (stW - 2) * frac, 5);
          // Thin seeker lock progress bar underneath when using guided missile
          if (activeW.guided && GAME.lockProgress > 0.01) {
            ctx.fillStyle = GAME.locked ? WARN : AMBER;
            ctx.fillRect(stX0, 66, stW * clamp(GAME.lockProgress, 0, 1), 3);
          }
        }
        ctx.font = '600 8.5px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'left'; ctx.fillStyle = G_DIM;
        ctx.fillText(`КУРС ${String(hdgInt).padStart(3, '0')}° · ${kmh}`, stX0, 78);

        ctx.font = '700 10.5px "Bahnschrift", Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (GAME.threatCount > 0) {
          ctx.fillStyle = blinkM ? WARN : '#ffffff';
          ctx.fillText(`⚠ РАКЕТА (${GAME.threatCount}) · [${GAME.keyLbl('flares')}]`, SW * 0.5, SH - 11);
        } else if (GAME.tailThreat > 0) {
          ctx.fillStyle = blinkM ? WARN : AMBER;
          ctx.fillText(GAME.corridor.active ? `◈ КОРИДОР ${GAME.corridor.idx}/${GAME.corridor.total} · ${GAME.corridor.life.toFixed(1)}С` : '⚠ ВРАГ НА ХВОСТЕ!', SW * 0.5, SH - 11);
        } else if (GAME.overspeed > 0.02) {
          ctx.fillStyle = blinkM ? WARN : '#ffffff';
          ctx.fillText(`⚠ ПРЕВЫШЕНИЕ VNE ${kmh}`, SW * 0.5, SH - 11);
        } else if (GAME.gunOverheated) {
          ctx.fillStyle = blinkM ? WARN : '#ffffff';
          ctx.fillText(`⚠ ${GAME.aircraft.gun.short}: ПЕРЕГРЕВ ${Math.round(GAME.gunHeat * 100)}%`, SW * 0.5, SH - 11);
        } else if (GAME.locked) {
          ctx.fillStyle = WARN;
          ctx.fillText('◆ ПУСК · ЗАХВАТ', SW * 0.5, SH - 11);
        } else {
          ctx.fillStyle = G_DIM;
          ctx.fillText(`${GAME.aircraft.name.split(' ')[0]} · МАХ ${GAME.mach.toFixed(2)}`, SW * 0.5, SH - 11);
        }
      });
    }

    // Live 3D Cockpit MFD Radar (Right MFD)
    if (isCockpit && GAME.cockpitRadar && GAME.cockpitRadar.valid && this.rCanvas) {
      projectMfd(GAME.cockpitRadar, this.rSize, this.rSize, (S) => {
        ctx.fillStyle = 'rgba(2, 11, 10, 0.90)';
        ctx.fillRect(0, 0, S, S);
        ctx.drawImage(this.rCanvas, 0, 0, S, S);
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.60)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(S * 0.5, S * 0.5, S * 0.5 - 2, 0, TAU); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5, cA = Math.cos(a), sA = Math.sin(a);
          ctx.beginPath();
          ctx.moveTo(S * 0.5 + cA * (S * 0.5 - 8), S * 0.5 + sA * (S * 0.5 - 8));
          ctx.lineTo(S * 0.5 + cA * (S * 0.5 - 2), S * 0.5 + sA * (S * 0.5 - 2));
          ctx.stroke();
        }
        ctx.font = '700 10px "Bahnschrift", Consolas, monospace';
        ctx.fillStyle = G;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('РЛС', 5, 4);
        ctx.textAlign = 'right';
        ctx.fillText(`${(this.radarRange / 100).toFixed(1)}КМ`, S - 5, 4);
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = G_DIM;
        ctx.fillText(`[${GAME.keyLbl('radar')}] МАСШТ`, 5, S - 3);
        if (GAME.tailThreat > 0) {
          ctx.textAlign = 'right';
          ctx.fillStyle = (Math.floor(T * 6) % 2) === 0 ? WARN : '#ffffff';
          ctx.fillText('ХВОСТ!', S - 5, S - 3);
        } else if (t) {
          ctx.textAlign = 'right';
          ctx.fillStyle = GAME.locked ? WARN : AMBER;
          ctx.fillText(`${(tDist / 100).toFixed(1)}КМ`, S - 5, S - 3);
        }
      });
    }

    // Live 4th 3D Cockpit MFD — Aircraft-Adaptive 360° RWR (Round ALR-69/SERVAL, Soviet SPO-15 Bereza, Hex Proto, Standard)
    if (isCockpit && GAME.cockpitRwrMfd && GAME.cockpitRwrMfd.valid) {
      const rStyle = (GAME.cockpitMeta && GAME.cockpitMeta.rwrStyle) || 'square';
      const isRound = rStyle === 'round';
      const isBereza = rStyle === 'bereza';
      const isHex = rStyle === 'hex';
      projectMfd(GAME.cockpitRwrMfd, isRound ? 132 : 148, isRound ? 132 : 118, (SW, SH) => {
        const blinkM = (Math.floor(T * 7) % 2) === 0;
        const rCx = SW * 0.5, rCy = isRound ? SH * 0.5 : (SH * 0.5 + 3);
        const rR = isRound ? (SW * 0.45) : 44;

        ctx.save();
        if (isRound) {
          ctx.beginPath(); ctx.arc(rCx, rCy, SW * 0.48, 0, TAU); ctx.clip();
        }
        ctx.fillStyle = 'rgba(2, 10, 10, 0.92)';
        ctx.fillRect(0, 0, SW, SH);

        // Expanding RWR scan pulse ring
        const pulseR = ((T * 28) % rR);
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},${(0.24 * (1 - pulseR / rR)).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(rCx, rCy, pulseR, 0, TAU); ctx.stroke();

        // Outer geometry: Hexagonal (Su-47 / SR-72), Bereza 10-sector arc (MiG-31), or Classic Dual Ring
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.34)`; ctx.lineWidth = 1;
        if (isHex) {
          for (const rf of [1.0, 0.54]) {
            ctx.beginPath();
            for (let k = 0; k <= 6; k++) {
              const a = (k / 6) * TAU - Math.PI * 0.5;
              const hx = rCx + Math.cos(a) * rR * rf, hy = rCy + Math.sin(a) * rR * rf;
              if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
            }
            ctx.stroke();
          }
        } else {
          ctx.beginPath(); ctx.arc(rCx, rCy, rR, 0, TAU); ctx.arc(rCx, rCy, rR * 0.52, 0, TAU); ctx.stroke();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU, r0 = (k % 3 === 0) ? rR - 6 : rR - 3;
            ctx.beginPath();
            ctx.moveTo(rCx + Math.cos(a) * r0, rCy + Math.sin(a) * r0);
            ctx.lineTo(rCx + Math.cos(a) * rR, rCy + Math.sin(a) * rR);
            ctx.stroke();
          }
        }

        // Center ownship symbol (aircraft cross, or Bereza mini jet silhouette)
        ctx.strokeStyle = isBereza ? AMBER : G; ctx.lineWidth = 1.4;
        if (isBereza) {
          ctx.beginPath();
          ctx.moveTo(rCx, rCy - 9); ctx.lineTo(rCx, rCy + 8);
          ctx.moveTo(rCx - 8, rCy + 1); ctx.lineTo(rCx + 8, rCy + 1);
          ctx.moveTo(rCx - 4, rCy + 7); ctx.lineTo(rCx + 4, rCy + 7);
          ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(rCx - 5, rCy); ctx.lineTo(rCx + 5, rCy); ctx.moveTo(rCx, rCy - 5); ctx.lineTo(rCx, rCy + 5); ctx.stroke();
        }

        const hdgR = Math.atan2(p.dir.x, p.dir.z);
        const sH = Math.sin(hdgR), cH = Math.cos(hdgR);
        const plotBearing = (wx, wz, maxDist) => {
          const dx = wx - p.pos.x, dz = wz - p.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > maxDist || dist < 0.5) return null;
          const right = -dx * cH + dz * sH;
          const fwd   =  dx * sH + dz * cH;
          const frac = clamp(dist / maxDist, 0.18, 0.90);
          const ang = Math.atan2(right, fwd);
          return [rCx + Math.sin(ang) * rR * frac, rCy - Math.cos(ang) * rR * frac, ang];
        };

        ctx.font = '700 9px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

        let nHostile = 0;
        const berezaSectors = isBereza ? new Uint8Array(12) : null;
        for (const e of ENEMIES.list) {
          if (!e.alive) continue;
          const pt = plotBearing(e.pos.x, e.pos.z, 480);
          if (!pt) continue;
          nHostile++;
          if (isBereza) {
            const sIdx = ((Math.round((pt[2] / TAU) * 12) % 12) + 12) % 12;
            berezaSectors[sIdx] = Math.max(berezaSectors[sIdx], (e.tailGunT > 0 && e.target === p) ? 2 : 1);
          } else {
            const isTail = e.tailGunT > 0 && e.target === p;
            const isSam  = e.type === 'sam' || e.ty.cls === 'sea';
            const isBoss = !!e.ty.boss;
            ctx.fillStyle = isTail ? (blinkM ? WARN : '#ffffff') : isBoss ? AMBER : isSam ? AMBER : G;
            const sym = isTail ? '6' : isBoss ? 'B' : e.ty.cls === 'sea' ? '⚓' : isSam ? 'S' : '▲';
            ctx.fillText(sym, pt[0], pt[1]);
            if (isTail) {
              ctx.strokeStyle = WARN; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.arc(pt[0], pt[1], 7, 0, TAU); ctx.stroke();
            }
          }
        }
        // Soviet SPO-15 Bereza lit directional perimeter LEDs!
        if (isBereza) {
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU - Math.PI * 0.5;
            const lx = rCx + Math.cos(a) * (rR - 7), ly = rCy + Math.sin(a) * (rR - 7);
            const lv = berezaSectors[k];
            ctx.fillStyle = lv === 2 ? (blinkM ? WARN : '#ffffff') : lv === 1 ? AMBER : `rgba(${hr},${hg},${hb},0.18)`;
            ctx.beginPath(); ctx.arc(lx, ly, lv > 0 ? 3.8 : 2.1, 0, TAU); ctx.fill();
          }
        }

        for (const m of MISSILES.pool) {
          if (!m.on || !m.enemy || m.target !== p || m.age >= m.lock) continue;
          const pt = plotBearing(m.p.x, m.p.z, 420);
          if (!pt) continue;
          ctx.strokeStyle = blinkM ? WARN : '#ffffff'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(rCx, rCy); ctx.lineTo(pt[0], pt[1]); ctx.stroke();
          ctx.fillStyle = blinkM ? '#ffffff' : WARN;
          ctx.fillText('M', pt[0], pt[1]);
        }

        if (!isRound) {
          ctx.font = '700 9.5px "Bahnschrift", Consolas, monospace';
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillStyle = isBereza ? AMBER : G;
          ctx.fillText(isBereza ? 'СПО-15' : 'СПО', 5, 4);
          ctx.textAlign = 'right';
          if (GAME.threatCount > 0) {
            ctx.fillStyle = blinkM ? WARN : '#ffffff';
            ctx.fillText('ПУСК!', SW - 5, 4);
          } else if (GAME.tailThreat > 0) {
            ctx.fillStyle = blinkM ? WARN : AMBER;
            ctx.fillText('УГРОЗА', SW - 5, 4);
          } else {
            ctx.fillStyle = nHostile > 0 ? AMBER : G_DIM;
            ctx.fillText(nHostile > 0 ? `${nHostile}` : 'ЧИСТО', SW - 5, 4);
          }
          const rFlrMax = GAME.getTuningBonuses().flareMax;
          for (let k = 0; k < rFlrMax; k++) {
            ctx.fillStyle = k < GAME.flareCharges ? G : G_SOFT;
            ctx.fillRect(6 + k * 9, SH - 9, 6, 5);
          }
        } else {
          // Compact round bezel status tag at bottom of circular RWR
          ctx.font = '700 8.5px "Bahnschrift", Consolas, monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillStyle = GAME.threatCount > 0 ? (blinkM ? WARN : '#ffffff') : G;
          ctx.fillText(GAME.threatCount > 0 ? 'ПУСК!' : 'СПО', rCx, SH - 6);
        }
        ctx.restore();
      });
    }
    // Procedural Evasion Corridor Next-Gate HUD Waypoint / Off-Screen Guidance Arrow
    if (GAME.corridor && GAME.corridor.active && isFlightCam) {
      const cg = GAME.corridor.gates[GAME.corridor.idx];
      if (cg) {
        const CYAN = CFG.colors.ally;
        const gd = cg.pos.distanceTo(p.pos);
        _hProj.copy(cg.pos).project(camera);
        const inFront = _hProj.z < 1;
        const gx = (_hProj.x * 0.5 + 0.5) * W, gy = (-_hProj.y * 0.5 + 0.5) * H;
        const onScr = inFront && gx > 28 && gx < W - 28 && gy > 28 && gy < H - 28;
        ctx.save();
        ctx.strokeStyle = CYAN; ctx.fillStyle = CYAN;        if (onScr) {
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(gx, gy - 11); ctx.lineTo(gx + 11, gy); ctx.lineTo(gx, gy + 11); ctx.lineTo(gx - 11, gy);
          ctx.closePath(); ctx.stroke();
          ctx.font = HUD_FONT_SM; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText(`◈ ВРАТА ${GAME.corridor.idx + 1}/${GAME.corridor.total} · ${(gd / 100).toFixed(1)} КМ · ${Math.max(0, GAME.corridor.life).toFixed(1)}С`, gx, gy - 14);
        } else {
          let dx = _hProj.x, dy = -_hProj.y;
          if (!inFront) { dx = -dx; dy = -dy; }
          const ang = Math.atan2(dy, dx);
          const rx = Math.min(W * 0.41, halfW + 38), ry = Math.min(H * 0.39, halfH + 22);
          const ax = cx + Math.cos(ang) * rx, ay = cy + Math.sin(ang) * ry;
          ctx.save();
          ctx.translate(ax, ay); ctx.rotate(ang + Math.PI * 0.5);
          ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 7); ctx.lineTo(0, 3); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
          ctx.restore();
          ctx.font = HUD_FONT_SM; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`ВРАТА ${GAME.corridor.idx + 1}/${GAME.corridor.total}`, ax - Math.cos(ang) * 24, ay - Math.sin(ang) * 24);
        }
        ctx.restore();
      }
    }

    // Off-screen Nose Direction Chevron during Free Look (Alt) or Padlock (V) so pilot never loses orientation!
    if ((GAME.freeLook || GAME.padlock) && isFlightCam) {
      _hProj.copy(p.pos).addScaledVector(p.dir, 220).project(camera);
      const noseInFront = _hProj.z < 1;
      const nnx = (_hProj.x * 0.5 + 0.5) * W, nny = (-_hProj.y * 0.5 + 0.5) * H;
      const noseOnScr = noseInFront && nnx > 26 && nnx < W - 26 && nny > 26 && nny < H - 26;
      if (!noseOnScr) {
        let dx = _hProj.x, dy = -_hProj.y;
        if (!noseInFront) { dx = -dx; dy = -dy; }
        const ang = Math.atan2(dy, dx);
        const rx = Math.min(W * 0.43, halfW + 52), ry = Math.min(H * 0.41, halfH + 30);
        const ax = cx + Math.cos(ang) * rx, ay = cy + Math.sin(ang) * ry;
        ctx.save();
        ctx.translate(ax, ay); ctx.rotate(ang + Math.PI * 0.5);
        ctx.fillStyle = G;        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 7); ctx.lineTo(0, 3); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.font = HUD_FONT_SM; ctx.fillStyle = G; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('НОС', ax - Math.cos(ang) * 20, ay - Math.sin(ang) * 20);
        ctx.restore();
      }
    }

    // Debug Enemy Engagement Ranges: screen-space telemetry labels & compact legend
    if (GAME.debugRanges && ENEMIES.getRanges) {
      ctx.save();
      ctx.font = '600 10.5px "Bahnschrift", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const e of ENEMIES.list) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(p.pos);
        if (d > 950) continue;
        const ranges = ENEMIES.getRanges(e);
        if (!ranges.length) continue;
        _hProj.copy(e.pos).project(camera);
        if (_hProj.z >= 1) continue;
        const ex = (_hProj.x * 0.5 + 0.5) * W, ey = (-_hProj.y * 0.5 + 0.5) * H;
        if (ex < 24 || ex > W - 24 || ey < 24 || ey > H - 24) continue;
        const insideAny = ranges.some(rg => d <= rg.r);
        const parts = ranges.map(rg => `${rg.tag} ${rg.r}(${(rg.r / SEA_CELL).toFixed(1).replace(/\.0$/, '')}кл)`);
        const txt = `${parts.join(' · ')} | Д:${Math.round(d)}(${(d / SEA_CELL).toFixed(1)}кл)`;
        const tw = ctx.measureText(txt).width + 10;
        const by = ey + 14;
        ctx.fillStyle = insideAny ? 'rgba(42, 8, 6, 0.82)' : 'rgba(2, 10, 12, 0.72)';
        ctx.fillRect(ex - tw * 0.5, by - 2, tw, 15);
        ctx.fillStyle = insideAny ? WARN : AMBER;
        ctx.fillText(txt, ex, by);
      }
      // Compact legend strip at bottom-left
      const leg = `◎ РАДИУСЫ ВРАГОВ (1 МОР.КЛ = ${SEA_CELL} ЕД) · ПЛМ КОРАБЛЕЙ: ${SHIP_MG_CELLS_MIN}–${SHIP_MG_CELLS_MAX} КЛ (${SHIP_MG_CELLS_MIN * SEA_CELL}–${SHIP_MG_CELLS_MAX * SEA_CELL}) · ЖЁЛТ: ПЛМ/ПВО · ОРАНЖ: ЗРК/РАК · КРАСН: БОСС`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(2, 10, 12, 0.76)';
      const lw = ctx.measureText(leg).width + 14;
      ctx.fillRect(14, H - 30, lw, 18);
      ctx.fillStyle = AMBER;
      ctx.fillText(leg, 21, H - 15);
      ctx.restore();
    }

    // Debug Terrain Chunks: 3D center labels + live 6x6 frustum/fog culling matrix & stats strip
    if (GAME.debugChunks && TERRAIN.getChunkDebugInfo) {
      const ci = TERRAIN.getChunkDebugInfo(camera);
      if (ci) {
        const CYAN = CFG.colors.ally;
        ctx.save();
        ctx.font = '600 10.5px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        let curIx = -1, curIz = -1;
        for (const c of ci.items) {
          const isCur = p.pos.x >= c.minX && p.pos.x < c.maxX && p.pos.z >= c.minZ && p.pos.z < c.maxZ;
          if (isCur) { curIx = c.ix; curIz = c.iz; }
          if (c.status !== 'drawn') continue;
          const cyW = TERRAIN.height(c.cx, c.cz) + 10;
          _hProj.set(c.cx, cyW, c.cz).project(camera);
          if (_hProj.z >= 1) continue;
          const sx = (_hProj.x * 0.5 + 0.5) * W, sy = (-_hProj.y * 0.5 + 0.5) * H;
          if (sx < 28 || sx > W - 28 || sy < 28 || sy > H - 28) continue;
          const lbl = isCur ? `[${c.wx},${c.wz}] ★` : `[${c.wx},${c.wz}]`;
          const tw = ctx.measureText(lbl).width + 8;
          ctx.fillStyle = isCur ? 'rgba(6, 28, 34, 0.84)' : 'rgba(2, 10, 14, 0.68)';
          ctx.fillRect(sx - tw * 0.5, sy - 7, tw, 14);
          ctx.fillStyle = isCur ? '#ffffff' : CYAN;
          ctx.fillText(lbl, sx, sy);
        }

        // Bottom-left compact 7x7 chunk culling matrix + live stats strip
        const stripY = GAME.debugRanges ? H - 52 : H - 30;
        const cellSz = 12, gap = 2, gridPx = ci.n * cellSz + (ci.n - 1) * gap;
        const boxW2 = gridPx + 14, boxH2 = gridPx + 26;
        const bx0 = 14, by0 = stripY - boxH2 - 6;

        ctx.fillStyle = 'rgba(2, 10, 14, 0.82)';
        ctx.fillRect(bx0, by0, boxW2, boxH2);
        ctx.strokeStyle = 'rgba(79, 212, 255, 0.50)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx0, by0, boxW2, boxH2);

        ctx.font = '700 9.5px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = CYAN;
        ctx.fillText(`▦ ЧАНКИ ${ci.n}×${ci.n}`, bx0 + 7, by0 + 4);

        const gx0 = bx0 + 7, gy0 = by0 + 18;
        for (const c of ci.items) {
          const rx = gx0 + c.ix * (cellSz + gap);
          const ry = gy0 + c.iz * (cellSz + gap);
          if (c.status === 'drawn') ctx.fillStyle = 'rgba(79, 212, 255, 0.72)';
          else if (c.status === 'frustum') ctx.fillStyle = 'rgba(255, 230, 160, 0.30)';
          else ctx.fillStyle = 'rgba(80, 95, 110, 0.22)';
          ctx.fillRect(rx, ry, cellSz, cellSz);
          if (c.ix === curIx && c.iz === curIz) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(rx + 0.5, ry + 0.5, cellSz - 1, cellSz - 1);
          }
        }
        // Player dot + camera look arrow inside the 6x6 chunk map (world +X right, +Z down)
        const lg = TERRAIN.landGroup.position;
        const span = ci.n * ci.size;
        const uP = clamp((p.pos.x - (lg.x - span * 0.5)) / span, 0, 1);
        const vP = clamp((p.pos.z - (lg.z - span * 0.5)) / span, 0, 1);
        const pmx = gx0 + uP * gridPx, pmy = gy0 + vP * gridPx;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pmx, pmy);
        ctx.lineTo(pmx + p.dir.x * 11, pmy + p.dir.z * 11);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(pmx, pmy, 2.4, 0, TAU); ctx.fill();

        const culled = ci.frustum + ci.fog;
        const culledPct = Math.round((culled / Math.max(1, ci.total)) * 100);
        const legC = `▦ ЧАНКИ (${ci.size} ЕД): РИС ${ci.drawn}/${ci.total} · КАМЕРА -${ci.frustum} · ТУМАН -${ci.fog} · ОТСЕЧЕНО ${culledPct}% · ГОЛУБ: В КАДРЕ · ЖЁЛТ: ЗА КАМЕРОЙ`;
        ctx.font = '600 10.5px "Bahnschrift", Consolas, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(2, 10, 14, 0.78)';
        const lwC = ctx.measureText(legC).width + 14;
        ctx.fillRect(14, stripY, lwC, 18);
        ctx.fillStyle = CYAN;
        ctx.fillText(legC, 21, stripY + 15);
        ctx.restore();
      }
    }

    if (GAME.wheelOpen) {
      this.drawWingmanWheel(ctx, cx, cy, G, G_DIM, G_GLOW, hr, hg, hb);
    }

    ctx.restore();
  },

  /* ---- Circular Mini-Radar ---- */
  refreshRadarTerrain(p, sinH, cosH, range) {
    const data = this.rMapImg.data;
    const N = RADAR_RES, half = N * 0.5, scale = range / half;
    const px = p.pos.x, pz = p.pos.z;
    for (let j = 0; j < N; j++) {
      const fy = (half - (j + 0.5)) * scale;
      for (let i = 0; i < N; i++) {
        const fx = ((i + 0.5) - half) * scale;
        const idx = (j * N + i) * 4;
        if (fx * fx + fy * fy > range * range * 1.05) { data[idx + 3] = 0; continue; }
        const wx = px - cosH * fx + sinH * fy;
        const wz = pz + sinH * fx + cosH * fy;
        const lv = TERRAIN.land(wx, wz);
        if (lv > 0) {
          const sh = 0.85 + Math.min(1, lv * 2.5) * 0.75;
          data[idx]     = Math.min(255, PAL.landFill.r * 255 * sh + PAL.hud.r * 28);
          data[idx + 1] = Math.min(255, PAL.landFill.g * 255 * sh + PAL.hud.g * 28);
          data[idx + 2] = Math.min(255, PAL.landFill.b * 255 * sh + PAL.hud.b * 28);
          data[idx + 3] = 128;
        } else if (lv > -0.025) {
          data[idx] = Math.round(PAL.land.r * 255); data[idx + 1] = Math.round(PAL.land.g * 255); data[idx + 2] = Math.round(PAL.land.b * 255); data[idx + 3] = 165;
        } else {
          data[idx] = Math.round(PAL.grid.r * 95); data[idx + 1] = Math.round(PAL.grid.g * 95); data[idx + 2] = Math.round(PAL.grid.b * 95); data[idx + 3] = 110;
        }
      }
    }
    this.rMapCtx.putImageData(this.rMapImg, 0, 0);
  },

  drawRadar(p) {
    const ctx = this.rCtx;
    if (!ctx) return;
    const S = this.rSize, R = S * 0.5 - 2, cx = S * 0.5, cy = S * 0.5;
    const range = this.radarRange;
    const heading = ROUTE.heading;
    const sinH = Math.sin(heading), cosH = Math.cos(heading);

    if (T - this.rMapT > 0.12 || this.rMapRange !== range) {
      this.rMapT = T; this.rMapRange = range;
      this.refreshRadarTerrain(p, sinH, cosH, range);
    }

    const rSc = this.hPR * (this.uiScale || 1) * (this.radarScale || 1);
    ctx.save();
    ctx.setTransform(rSc, 0, 0, rSc, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    ctx.drawImage(this.rMap, cx - R, cy - R, R * 2, R * 2);

    const hr = Math.round(PAL.hud.r * 255), hg = Math.round(PAL.hud.g * 255), hb = Math.round(PAL.hud.b * 255);
    ctx.fillStyle = `rgba(${hr},${hg},${hb},0.09)`;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, -Math.PI * 0.5 - 32 * DEG, -Math.PI * 0.5 + 32 * DEG); ctx.closePath(); ctx.fill();

    // Subtle rotating CRT radar sweep beam
    const swA = (T * 1.65) % TAU - Math.PI * 0.5;
    ctx.fillStyle = `rgba(${hr},${hg},${hb},0.10)`;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, swA - 0.35, swA); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.48)`; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(swA) * R, cy + Math.sin(swA) * R); ctx.stroke();

    ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.28)`; ctx.lineWidth = 1;
    for (const frac of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(cx, cy, R * frac, 0, TAU); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();

    const scale = R / range;
    const toRadar = (wx, wz) => {
      const dx = wx - p.pos.x, dz = wz - p.pos.z;
      const right = -dx * cosH + dz * sinH, fwd = dx * sinH + dz * cosH;
      return [cx + right * scale, cy - fwd * scale, right * right + fwd * fwd];
    };

    for (const a of ALLIES.list) {
      if (!a.alive) continue;
      const [rx, ry, d2] = toRadar(a.pos.x, a.pos.z);
      if (d2 > range * range) continue;
      ctx.fillStyle = CFG.colors.ally;
      if (a.plane) {
        const relH = Math.atan2(a.plane.dir.x, a.plane.dir.z) - heading;
        ctx.save(); ctx.translate(rx, ry); ctx.rotate(-relH);
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(3, 3); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else ctx.fillRect(rx - 2, ry - 2, 4, 4);
    }

    for (let i = 1; i < SQUAD.planes.length; i++) {
      const w = SQUAD.planes[i];
      const [rx, ry, d2] = toRadar(w.pos.x, w.pos.z);
      if (d2 > range * range) continue;
      const relH = Math.atan2(w.dir.x, w.dir.z) - heading;
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(-relH);
      ctx.fillStyle = CFG.colors.friend;
      ctx.beginPath(); ctx.moveTo(0, -4.5); ctx.lineTo(3.2, 3.5); ctx.lineTo(0, 1.5); ctx.lineTo(-3.2, 3.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    if (GAME.debugChunks && TERRAIN.landGroup) {
      const lg = TERRAIN.landGroup.position;
      const halfSpan = CHUNK_N * CHUNK_SIZE * 0.5;
      ctx.save();
      ctx.strokeStyle = CFG.colors.ally;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.0;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i <= CHUNK_N; i++) {
        const wx = lg.x - halfSpan + i * CHUNK_SIZE;
        const wz = lg.z - halfSpan + i * CHUNK_SIZE;
        const [ax, ay] = toRadar(wx, lg.z - halfSpan), [bx, by] = toRadar(wx, lg.z + halfSpan);
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
        const [cx1, cy1] = toRadar(lg.x - halfSpan, wz), [dx1, dy1] = toRadar(lg.x + halfSpan, wz);
        ctx.moveTo(cx1, cy1); ctx.lineTo(dx1, dy1);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const blink = (Math.floor(T * 6) % 2) === 0;
    if (GAME.debugRanges && ENEMIES.getRanges) {
      ctx.save();
      for (const e of ENEMIES.list) {
        if (!e.alive) continue;
        const [erx, ery] = toRadar(e.pos.x, e.pos.z);
        const dP = e.pos.distanceTo(p.pos);
        for (const rg of ENEMIES.getRanges(e)) {
          const radPx = rg.r * scale;
          if (Math.hypot(erx - cx, ery - cy) - radPx > R + 4) continue;
          const isShort = rg.kind === 'mg' || rg.kind === 'aa' || rg.kind === 'gun';
          const inZ = dP <= rg.r;
          ctx.strokeStyle = inZ ? (blink ? '#ffffff' : CFG.colors.warn) : (isShort ? CFG.colors.flare : CFG.colors.enemy);
          ctx.globalAlpha = inZ ? 0.92 : (isShort ? 0.62 : 0.34);
          ctx.lineWidth = inZ ? 1.5 : 1.0;
          ctx.setLineDash(isShort ? [] : [3, 3]);
          ctx.beginPath();
          ctx.arc(erx, ery, radPx, 0, TAU);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
    for (const e of ENEMIES.list) {
      if (!e.alive) continue;
      let [rx, ry, d2] = toRadar(e.pos.x, e.pos.z);
      const isTgt = e === GAME.target, isBoss = !!e.ty.boss;
      if (d2 > range * range) {
        if (!isTgt && !isBoss) continue;
        const ang = Math.atan2(ry - cy, rx - cx);
        rx = cx + Math.cos(ang) * (R - 5); ry = cy + Math.sin(ang) * (R - 5);
      }
      if (isBoss) {
        ctx.strokeStyle = blink ? '#ffffff' : CFG.colors.enemy; ctx.fillStyle = CFG.colors.enemy; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(rx, ry - 6); ctx.lineTo(rx + 6, ry); ctx.lineTo(rx, ry + 6); ctx.lineTo(rx - 6, ry); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (e.plane) {
        const relH = Math.atan2(e.plane.dir.x, e.plane.dir.z) - heading;
        ctx.save(); ctx.translate(rx, ry); ctx.rotate(-relH);
        ctx.fillStyle = e.ace ? CFG.colors.flare : CFG.colors.enemy;
        if (e.ty.rival) {
          ctx.beginPath(); ctx.moveTo(0, -5.5); ctx.lineTo(4.0, 3.8); ctx.lineTo(0, 1.4); ctx.lineTo(-4.0, 3.8); ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9; ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(0, -4.5); ctx.lineTo(3.2, 3.5); ctx.lineTo(-3.2, 3.5); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else { ctx.fillStyle = CFG.colors.enemy; ctx.fillRect(rx - 2.4, ry - 2.4, 4.8, 4.8); }
      if (isTgt) {
        ctx.strokeStyle = GAME.locked ? '#ffffff' : CFG.colors.hud; ctx.lineWidth = 1.4;
        const b = isBoss ? 8.5 : 6.5; ctx.strokeRect(rx - b, ry - b, b * 2, b * 2);
      }
    }

    // Draw active procedural evasion corridor route on radar
    if (GAME.corridor && GAME.corridor.active && GAME.corridor.gates.length) {
      const gates = GAME.corridor.gates;
      ctx.save();
      ctx.strokeStyle = CFG.colors.ally;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      let started = false;
      for (let i = GAME.corridor.idx; i < gates.length; i++) {
        const [gx, gy] = toRadar(gates[i].pos.x, gates[i].pos.z);
        if (!started) { ctx.moveTo(cx, cy); ctx.lineTo(gx, gy); started = true; }
        else ctx.lineTo(gx, gy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = GAME.corridor.idx; i < gates.length; i++) {
        const [gx, gy, d2] = toRadar(gates[i].pos.x, gates[i].pos.z);
        if (d2 > range * range * 1.15) continue;
        const isNext = i === GAME.corridor.idx;
        ctx.strokeStyle = isNext ? '#ffffff' : CFG.colors.ally;
        ctx.lineWidth = isNext ? 1.8 : 1.2;
        ctx.beginPath(); ctx.arc(gx, gy, isNext ? 4.2 : 2.6, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }

    // Highlight active tail-hunters with pulsing alert ring on radar
    for (const e of ENEMIES.list) {
      if (!e.alive || !(e.tailGunT > 0)) continue;
      const [rx, ry, d2] = toRadar(e.pos.x, e.pos.z);
      if (d2 > range * range) continue;
      ctx.strokeStyle = blink ? '#ffffff' : CFG.colors.warn;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(rx, ry, 7.5, 0, TAU); ctx.stroke();
    }

    for (const m of MISSILES.pool) {
      if (!m.on) continue;
      const [rx, ry, d2] = toRadar(m.p.x, m.p.z);
      if (d2 > range * range) continue;
      const isThreat = m.enemy && m.target === p && m.age < m.lock;
      const vr = (-m.d.x * cosH + m.d.z * sinH), vf = (m.d.x * sinH + m.d.z * cosH);
      ctx.strokeStyle = isThreat ? (blink ? '#ffffff' : CFG.colors.warn) : (m.enemy ? CFG.colors.enemy : CFG.colors.missile);
      ctx.lineWidth = isThreat ? 2.0 : 1.2;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - vr * 7, ry + vf * 7); ctx.stroke();
    }

    const nx = cx + sinH * (R - 9), ny = cy - cosH * (R - 9);
    ctx.font = 'bold 10px Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = CFG.colors.hud; ctx.fillText('С', nx, ny);

    ctx.fillStyle = '#eafff0';
    ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4.5, cy + 5); ctx.lineTo(cx, cy + 2.2); ctx.lineTo(cx - 4.5, cy + 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
};
