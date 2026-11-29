'use strict';
/* ===== Expanded Visual Settings Center (5 Tabs: Controls, Graphics & HUD, Audio, Colors w/ Live Preview, Profile) ===== */
(function () {
  const COLOR_KEY = 'wireframeSkies.colors.v2';
  const GFX_KEY   = 'wireframeSkies.graphics.v1';
  const PREFS_KEY = 'wireframeSkies.prefs.v1';
  const A11Y_KEY  = 'wireframeSkies.a11y.v1';

  const DEFAULT_A11Y = {
    uiScale: 100, fontScale: 100, radarScale: 100, wheelScale: 100, lineScale: 100,
    highContrast: false, reduceMotion: false, cbMode: 'none'
  };

  const CB_PALETTES = {
    protan: {
      friend: '#38d6ff', enemy: '#ffd026', ally: '#c2f0ff',
      grid: '#1d4f9e', landFill: '#242a34', land: '#e8f1fa', bg: '#01050d', cloud: '#dce6f2',
      hud: '#5ce1ff', warn: '#ffe135', missile: '#ffffff', flare: '#fff080'
    },
    deutan: {
      friend: '#42c8ff', enemy: '#ff9914', ally: '#d6c2ff',
      grid: '#1c4b8f', landFill: '#242832', land: '#e8eef5', bg: '#01050d', cloud: '#dce4ef',
      hud: '#52e0ff', warn: '#ffa61a', missile: '#ffffff', flare: '#ffe875'
    },
    tritan: {
      friend: '#2effc3', enemy: '#ff3b5c', ally: '#ffb8cc',
      grid: '#126b6e', landFill: '#26282c', land: '#f0f5f4', bg: '#020709', cloud: '#dde8e6',
      hud: '#4dffcf', warn: '#ff3855', missile: '#ffffff', flare: '#ffc2cf'
    },
    highc: {
      friend: '#55ff33', enemy: '#ffee00', ally: '#00f0ff',
      grid: '#2458ad', landFill: '#14181e', land: '#ffffff', bg: '#000000', cloud: '#ffffff',
      hud: '#ffffff', warn: '#ff3355', missile: '#ffffff', flare: '#ffee00'
    }
  };

  const PRESETS = [
    {
      id: 'tactical', name: 'ТАКТИКА',
      colors: {
        friend: '#46ff78', enemy: '#ff5a2e', ally: '#4fd4ff',
        grid: '#2c6fd0', landFill: '#2f3236', land: '#d4dce2', bg: '#02060f', cloud: '#d4dae0',
        hud: '#42ff72', warn: '#ff5233', missile: '#e8f6ff', flare: '#ffe6a0'
      }
    },
    {
      id: 'amber', name: 'ЯНТАРЬ',
      colors: {
        friend: '#ffbe44', enemy: '#ff3b30', ally: '#5cd6ff',
        grid: '#1d4f8a', landFill: '#36302a', land: '#e8c99b', bg: '#080504', cloud: '#d8d2c8',
        hud: '#ffb838', warn: '#ff3b30', missile: '#fff2cc', flare: '#ffdf73'
      }
    },
    {
      id: 'arctic', name: 'АРКТИКА',
      colors: {
        friend: '#52e8ff', enemy: '#ff4f6a', ally: '#7bffb8',
        grid: '#2877c7', landFill: '#3b444f', land: '#e6f4ff', bg: '#030b16', cloud: '#eef3f8',
        hud: '#6ce8ff', warn: '#ff4a68', missile: '#ffffff', flare: '#ffeaa8'
      }
    },
    {
      id: 'alert', name: 'ТРЕВОГА',
      colors: {
        friend: '#ff7052', enemy: '#ffeb55', ally: '#70c2ff',
        grid: '#5c2638', landFill: '#2b2428', land: '#d9a3ad', bg: '#0c0206', cloud: '#c8bcc2',
        hud: '#ff5c47', warn: '#ffe64d', missile: '#ffd6cc', flare: '#fff099'
      }
    },
    {
      id: 'crt', name: 'РЕТРО CRT',
      colors: {
        friend: '#3dff6e', enemy: '#ff5533', ally: '#9bffb0',
        grid: '#176632', landFill: '#1d2b21', land: '#82ff9e', bg: '#010a04', cloud: '#b8ccc0',
        hud: '#39ff6a', warn: '#ff4d2e', missile: '#ccffd8', flare: '#e2ff99'
      }
    },
    {
      id: 'cyber', name: 'НЕОН КИБЕР',
      colors: {
        friend: '#38f8ff', enemy: '#ff2e93', ally: '#b07cff',
        grid: '#3a2288', landFill: '#1a132c', land: '#d8c4ff', bg: '#050212', cloud: '#c4b8e6',
        hud: '#4cf8ff', warn: '#ff3878', missile: '#ffffff', flare: '#ffe066'
      }
    }
  ];

  const COLOR_GROUPS = [
    {
      title: 'Юниты и авиация',
      items: [
        ['friend',   'Звено (игрок и ведомые)'],
        ['enemy',    'Враги и боссы'],
        ['ally',     'Союзные силы']
      ]
    },
    {
      title: 'Карта и окружение',
      items: [
        ['grid',     'Вода и сетка моря'],
        ['landFill', 'Суша (заливка)'],
        ['land',     'Берег, рельеф и города'],
        ['bg',       'Небо и туман'],
        ['cloud',    'Высотные облака']
      ]
    },
    {
      title: 'ИЛС (HUD) и эффекты',
      items: [
        ['hud',      'Цвет ИЛС и радара'],
        ['warn',     'Захват цели и тревога'],
        ['missile',  'Ракеты'],
        ['flare',    'Пушка, трассеры и ловушки']
      ]
    }
  ];

  const KEYBIND_GROUPS = [
    {
      title: '✈ ПОЛЁТ И ТЯГА',
      items: [
        { act: 'pitchUp',     label: 'Тангаж вверх (ручной манёвр)' },
        { act: 'pitchDown',   label: 'Тангаж вниз (ручной манёвр)' },
        { act: 'rollLeft',    label: 'Крен влево' },
        { act: 'rollRight',   label: 'Крен вправо' },
        { act: 'yawLeft',     label: 'Рысканье влево (выход из штопора)' },
        { act: 'yawRight',    label: 'Рысканье вправо (выход из штопора)' },
        { act: 'afterburner', label: 'Форсаж (135% тяги)' },
        { act: 'airbrake',    label: 'Воздушный тормоз и сброс тяги' },
        { fixed: 'Мышь / Колесо', label: 'Прицел и плавная регулировка тяги' }
      ]
    },
    {
      title: '🎯 ВООРУЖЕНИЕ И КАМЕРА СНАРЯДА',
      items: [
        { act: 'fireGun',     label: 'Огонь из курсовой пушки' },
        { act: 'fireWeapon',  label: 'Пуск ракеты / спецвооружения (удерж. — камера)' },
        { act: 'dropBomb',    label: 'Сброс бомбы (удерж. — камера бомбы)' },
        { act: 'flares',      label: 'Отстрел тепловых ловушек (ЛТЦ)' },
        { act: 'slot1',       label: 'Выбор подвеса — слот 1' },
        { act: 'slot2',       label: 'Выбор подвеса — слот 2' },
        { act: 'slot3',       label: 'Выбор подвеса — слот 3' },
        { act: 'slot4',       label: 'Выбор подвеса — слот 4' },
        { act: 'slot5',       label: 'Выбор подвеса — слот 5' }
      ]
    },
    {
      title: '👁 ПРИЦЕЛИВАНИЕ, ОБЗОР, КРЫЛО И ИНТЕРФЕЙС',
      items: [
        { act: 'lockAim',     label: 'Выбор цели под прицелом (ручной приоритет)' },
        { act: 'cycleTarget', label: 'Смена цели по кругу (ручной приоритет)' },
        { act: 'autoTarget',  label: 'Автозахват ближайшей цели (вкл/выкл · сброс ручной)' },
        { act: 'wheel',       label: 'Круговое меню крыла (зажать)' },
        { act: 'camera',      label: 'Переключение вида камеры' },
        { act: 'freeLook',    label: 'Свободный обзор мышью (зажать)' },
        { act: 'padlock',     label: 'Слежение за целью взглядом' },
        { act: 'radar',       label: 'Масштаб радара' },
        { act: 'horizon',     label: 'Авиагоризонт вкл/выкл' },
        { act: 'mute',        label: 'Звук вкл/выкл' },
        { act: 'pause',       label: 'Пауза (Esc работает всегда)' }
      ]
    }
  ];

  const colorStore = {
    load() { try { return JSON.parse(localStorage.getItem(COLOR_KEY) || '{}') || {}; } catch (e) { return {}; } },
    save(o) { try { localStorage.setItem(COLOR_KEY, JSON.stringify(o)); } catch (e) {} },
    clear() { try { localStorage.removeItem(COLOR_KEY); } catch (e) {} }
  };

  const prefsStore = {
    load() { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}; } catch (e) { return {}; } },
    save(o) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(o)); } catch (e) {} },
    clear() { try { localStorage.removeItem(PREFS_KEY); } catch (e) {} }
  };

  const a11yStore = {
    load() { try { return JSON.parse(localStorage.getItem(A11Y_KEY) || '{}') || {}; } catch (e) { return {}; } },
    save(o) { try { localStorage.setItem(A11Y_KEY, JSON.stringify(o)); } catch (e) {} },
    clear() { try { localStorage.removeItem(A11Y_KEY); } catch (e) {} }
  };

  /* ---- Restore saved colors, graphics & extended gameplay/HUD preferences ---- */
  const savedColors = colorStore.load();
  for (const k in DEFAULT_COLORS) {
    if (typeof savedColors[k] === 'string' && /^#[0-9a-f]{6}$/i.test(savedColors[k])) CFG.colors[k] = savedColors[k];
  }
  try {
    const g = localStorage.getItem(GFX_KEY);
    if (g === 'low' || g === 'high') CFG.graphics = g;
  } catch (e) {}

  const savedPrefs = prefsStore.load();
  if (typeof savedPrefs.labels === 'boolean')    CFG.labels = savedPrefs.labels;
  if (typeof savedPrefs.dropLines === 'boolean') CFG.dropLines = savedPrefs.dropLines;
  if (typeof savedPrefs.allies === 'boolean')    CFG.allies = savedPrefs.allies;
  if (typeof savedPrefs.trail === 'number' && Number.isFinite(savedPrefs.trail))     CFG.trail = clamp(Math.round(savedPrefs.trail), 0, 24);
  if (typeof savedPrefs.density === 'number' && Number.isFinite(savedPrefs.density)) CFG.density = clamp(Math.round(savedPrefs.density), 40, 180);
  if (typeof savedPrefs.squad === 'string' && savedPrefs.squad.trim()) {
    const cleanSq = savedPrefs.squad.toUpperCase().replace(/[^A-ZА-ЯЁӘҒҚҢӨҰҮҺІ0-9 \-]/g, '').trim().slice(0, 14);
    if (cleanSq) CFG.squad = cleanSq;
  }
  if (typeof HUD !== 'undefined') {
    if (typeof savedPrefs.showHorizon === 'boolean') HUD.showHorizon = savedPrefs.showHorizon;
    if (typeof savedPrefs.radarIdx === 'number' && savedPrefs.radarIdx >= 0 && savedPrefs.radarIdx < RADAR_RANGES.length) {
      HUD.radarIdx = savedPrefs.radarIdx;
    }
  }
  if (typeof GAME !== 'undefined') {
    if (typeof savedPrefs.camIdx === 'number' && savedPrefs.camIdx >= 0 && savedPrefs.camIdx < CAM_MODES.length) {
      GAME.camIdx = savedPrefs.camIdx;
    }
  }
  const savedA11y = a11yStore.load();
  if (CFG.a11y) {
    if (typeof savedA11y.uiScale === 'number' && Number.isFinite(savedA11y.uiScale))     CFG.a11y.uiScale = clamp(Math.round(savedA11y.uiScale), 80, 150);
    if (typeof savedA11y.fontScale === 'number' && Number.isFinite(savedA11y.fontScale)) CFG.a11y.fontScale = clamp(Math.round(savedA11y.fontScale), 100, 150);
    if (typeof savedA11y.radarScale === 'number' && Number.isFinite(savedA11y.radarScale)) CFG.a11y.radarScale = clamp(Math.round(savedA11y.radarScale), 80, 180);
    if (typeof savedA11y.wheelScale === 'number' && Number.isFinite(savedA11y.wheelScale)) CFG.a11y.wheelScale = clamp(Math.round(savedA11y.wheelScale), 80, 160);
    if (typeof savedA11y.lineScale === 'number' && Number.isFinite(savedA11y.lineScale)) CFG.a11y.lineScale = clamp(Math.round(savedA11y.lineScale), 100, 200);
    if (typeof savedA11y.highContrast === 'boolean') CFG.a11y.highContrast = savedA11y.highContrast;
    if (typeof savedA11y.reduceMotion === 'boolean') CFG.a11y.reduceMotion = savedA11y.reduceMotion;
    if (typeof savedA11y.cbMode === 'string' && (savedA11y.cbMode === 'none' || CB_PALETTES[savedA11y.cbMode])) CFG.a11y.cbMode = savedA11y.cbMode;
  }
  applySettings();
  if (typeof HUD !== 'undefined' && HUD.updateBadges) HUD.updateBadges();

  function savePrefs() {
    prefsStore.save({
      labels: CFG.labels,
      dropLines: CFG.dropLines,
      allies: CFG.allies,
      trail: CFG.trail,
      density: CFG.density,
      squad: CFG.squad,
      showHorizon: typeof HUD !== 'undefined' ? HUD.showHorizon : true,
      radarIdx: typeof HUD !== 'undefined' ? HUD.radarIdx : 1,
      camIdx: typeof GAME !== 'undefined' ? GAME.camIdx : 0
    });
  }

  /* ---- Build Expanded 5-Tab Settings Modal (#cfg) ---- */
  const modal = document.createElement('div');
  modal.id = 'cfg';
  modal.className = 'ctrl-modal cfg-modal';

  const keyGroupsHtml = KEYBIND_GROUPS.map(g => `
    <div class="cfg-kgrp">
      <div class="cfg-kgrp-title">${g.title}</div>
      <div class="ctrl-keys">
        ${g.items.map(it => it.act
          ? `<div class="ctrl-key-row is-bindable">
               <button type="button" class="cfg-bind-btn" data-bind-act="${it.act}" title="ЛКМ — назначить · ПКМ — сбросить">---</button>
               <span>${it.label}</span>
             </div>`
          : `<div class="ctrl-key-row"><kbd>${it.fixed}</kbd><span>${it.label}</span></div>`
        ).join('')}
      </div>
    </div>
  `).join('');

  const presetsHtml = PRESETS.map(p => `
    <button class="cfg-preset-card" data-preset="${p.id}">
      <div class="cpc-top">
        <strong>${p.name}</strong>
        <span class="cpc-act">✓</span>
      </div>
      <div class="cpc-dots">
        <i style="background:${p.colors.bg};border-color:${p.colors.grid}"></i>
        <i style="background:${p.colors.friend}"></i>
        <i style="background:${p.colors.enemy}"></i>
        <i style="background:${p.colors.ally}"></i>
        <i style="background:${p.colors.hud}"></i>
      </div>
    </button>
  `).join('');

  const colorGroupsHtml = COLOR_GROUPS.map(g => `
    <div class="cfg-col-group">
      <div class="cfg-subsec">${g.title}</div>
      <div class="cfg-col-grid">
        ${g.items.map(([k, label]) => `
          <label class="cfg-col-card" data-ckey="${k}">
            <span class="ccc-swatch" id="cfgSw_${k}"></span>
            <span class="ccc-info">
              <span class="ccc-lab">${label}</span>
              <b class="ccc-hex" id="cfgHex_${k}">#000000</b>
            </span>
            <input type="color" class="ccc-inp" id="cfgCol_${k}" data-ckey="${k}">
          </label>
        `).join('')}
      </div>
    </div>
  `).join('');

  modal.innerHTML = `
    <div class="ctrl-card cfg-card">
      <div class="ctrl-head">
        <div>
          <div class="ctrl-kicker">ЦЕНТР КОНФИГУРАЦИИ · СТРАЙДЕР ОС</div>
          <h2>НАСТРОЙКИ ИГРЫ</h2>
        </div>
        <div class="cfg-head-right">
          <div class="cfg-lang-mini" id="cfgLangMini" data-no-i18n>
            <button class="cfg-lmini-btn" data-lang="ru" title="Русский">RU</button>
            <button class="cfg-lmini-btn" data-lang="en" title="English (US)">EN</button>
            <button class="cfg-lmini-btn" data-lang="kk" title="Қазақша">KK</button>
          </div>
          <button class="hud-btn ctrl-back" id="cfgBtnClose">← НАЗАД [ESC]</button>
        </div>
      </div>

      <div class="cfg-tabs" id="cfgTabs">
        <button class="cfg-tab active" data-stab="controls"><span>🎮</span><b>УПРАВЛЕНИЕ</b></button>
        <button class="cfg-tab" data-stab="graphics"><span>🖥</span><b>ГРАФИКА И ИЛС</b></button>
        <button class="cfg-tab" data-stab="a11y"><span>♿</span><b>ДОСТУПНОСТЬ</b></button>
        <button class="cfg-tab" data-stab="audio"><span>🔊</span><b>ЗВУК</b></button>
        <button class="cfg-tab" data-stab="colors"><span>🎨</span><b>ЦВЕТА И ТЕМЫ</b></button>
        <button class="cfg-tab" data-stab="profile"><span>👤</span><b>ПРОФИЛЬ</b></button>
      </div>

      <div class="cfg-panels">
        <!-- TAB 1: CONTROLS (Merged Controls Submenu + Interactive Mouse Pad) -->
        <div class="cfg-panel active" data-spanel="controls">
          <div class="ctrl-sec">РЕЖИМ УПРАВЛЕНИЯ МЫШЬЮ</div>
          <div class="ctrl-modes">
            <button class="ctrl-mode-btn" id="cfgModeExp" data-mode="mouse_expert">
              <div class="ctrl-mode-top">
                <strong>МЫШЬ ЭКСПЕРТ</strong>
                <span class="ctrl-mode-tag">ПО УМОЛЧАНИЮ · 6-DOF</span>
              </div>
              <p>Свободный пилотаж: мышь ведёт прицел в плоскости кабины без автовыравнивания горизонта. Крен полностью на A / D.</p>
            </button>
            <button class="ctrl-mode-btn" id="cfgModeWT" data-mode="mouse">
              <div class="ctrl-mode-top">
                <strong>МЫШЬ (АРКАДА)</strong>
                <span class="ctrl-mode-tag">ИНСТРУКТОР</span>
              </div>
              <p>Стабилизированный инструктор: наводишь прицел — самолёт сам мягко закладывает крен в вираже и держит горизонт. WASD перехватывают ручной манёвр.</p>
            </button>
          </div>

          <div class="cfg-ctrl-grid">
            <div class="cfg-box">
              <div class="cfg-slider-row">
                <div class="csr-head">
                  <span>Чувствительность мыши</span>
                  <b class="csr-pill" id="cfgSensVal">100%</b>
                </div>
                <input type="range" class="cfg-range" id="cfgSens" min="40" max="220" step="5" value="100">
                <div class="csr-ticks"><span>40% · ПЛАВНО</span><span>100%</span><span>220% · РЕЗКО</span></div>
              </div>

              <label class="cfg-switch-row" for="cfgInv">
                <span class="csw-text">
                  <strong>Инверсия тангажа</strong>
                  <small>Мышь вверх — пикировать вниз (как в классических авиасимах)</small>
                </span>
                <span class="cfg-switch">
                  <input type="checkbox" id="cfgInv">
                  <i></i>
                </span>
              </label>

              <label class="cfg-switch-row" for="cfgAutoTgt">
                <span class="csw-text">
                  <strong>Автозахват ближайшей цели</strong>
                  <small>Сам выбирает врага ближе к прицелу; ручной выбор ставит на паузу до сбития цели</small>
                </span>
                <span class="cfg-switch">
                  <input type="checkbox" id="cfgAutoTgt">
                  <i></i>
                </span>
              </label>
            </div>

            <div class="cfg-box cfg-aimpad-box">
              <div class="cap-head">
                <span>ИНТЕРАКТИВНЫЙ ТЕСТ ОТКЛИКА МЫШИ</span>
                <small id="cfgPadHint">ПРОВЕДИ КУРСОРОМ</small>
              </div>
              <div class="cfg-aimpad" id="cfgAimPad">
                <div class="cap-cross-h"></div>
                <div class="cap-cross-v"></div>
                <div class="cap-ring"></div>
                <div class="cap-dot" id="cfgAimDot"></div>
              </div>
            </div>
          </div>

          <div class="ctrl-sec cfg-bind-head">
            <span>НАЗНАЧЕНИЕ КЛАВИШ (ЛКМ — ИЗМЕНИТЬ · ПКМ — СБРОС)</span>
            <button type="button" class="hud-btn hangar-def-btn" id="cfgResetBinds">↺ СБРОСИТЬ КЛАВИШИ</button>
          </div>
          <div class="cfg-bind-note" id="cfgBindNote"></div>
          ${keyGroupsHtml}
        </div>

        <!-- TAB 2: GRAPHICS, DISPLAY & GAMEPLAY HUD -->
        <div class="cfg-panel" data-spanel="graphics">
          <div class="ctrl-sec">КАЧЕСТВО ГРАФИКИ И ВОДЫ</div>
          <div class="cfg-gfx-cards">
            <button class="cfg-gfx-card" id="cfgGfxLow">
              <div class="cgc-top"><strong>НИЗКИЕ</strong><span>МАКС. FPS</span></div>
              <p>Классическая 1-слойная векторная вода, DPR ≤ 1.0 — максимальная плавность на любом ПК.</p>
            </button>
            <button class="cfg-gfx-card" id="cfgGfxHigh">
              <div class="cgc-top"><strong>ВЫСОКИЕ</strong><span>РЕКОМЕНДУЕТСЯ</span></div>
              <p>Анимированная вода с 3D-волнами, рябью и высокой чёткостью линий (DPR ≤ 1.5).</p>
            </button>
          </div>

          <div class="ctrl-sec">ОТОБРАЖЕНИЕ ИЛС И ПОЛЯ БОЯ</div>
          <div class="cfg-toggles-grid">
            <label class="cfg-switch-row" for="cfgLabels">
              <span class="csw-text"><strong>Подписи юнитов</strong><small>Названия врагов, союзников и позывные</small></span>
              <span class="cfg-switch"><input type="checkbox" id="cfgLabels"><i></i></span>
            </label>
            <label class="cfg-switch-row" for="cfgDrops">
              <span class="csw-text"><strong>Линии высоты</strong><small>Вертикальные маркеры до земли / моря</small></span>
              <span class="cfg-switch"><input type="checkbox" id="cfgDrops"><i></i></span>
            </label>
            <label class="cfg-switch-row" for="cfgHorizon">
              <span class="csw-text"><strong>Авиагоризонт [G]</strong><small>Шкала тангажа в центре прицела ИЛС</small></span>
              <span class="cfg-switch"><input type="checkbox" id="cfgHorizon"><i></i></span>
            </label>
            <label class="cfg-switch-row" for="cfgAllies">
              <span class="csw-text"><strong>Союзные силы</strong><small>Флоты, колонны и звенья союзников на карте</small></span>
              <span class="cfg-switch"><input type="checkbox" id="cfgAllies"><i></i></span>
            </label>
          </div>

          <div class="ctrl-sec">КАМЕРА, РАДАР И ДИНАМИКА СЦЕНЫ</div>
          <div class="cfg-ctrl-grid">
            <div class="cfg-box">
              <div class="cfg-slider-row">
                <div class="csr-head">
                  <span>Длина инверсионных следов</span>
                  <b class="csr-pill" id="cfgTrailVal">14 С</b>
                </div>
                <input type="range" class="cfg-range" id="cfgTrail" min="0" max="24" step="1" value="14">
                <div class="csr-ticks"><span>ВЫКЛ</span><span>14 С</span><span>24 С</span></div>
              </div>

              <div class="cfg-slider-row">
                <div class="csr-head">
                  <span>Плотность врагов в бою</span>
                  <b class="csr-pill" id="cfgDensVal">100%</b>
                </div>
                <input type="range" class="cfg-range" id="cfgDens" min="40" max="180" step="10" value="100">
                <div class="csr-ticks"><span>40% · СПОКОЙНО</span><span>100%</span><span>180% · ХАОС</span></div>
              </div>
            </div>

            <div class="cfg-box cfg-seg-box">
              <div class="cfg-subsec">Масштаб радара [M]</div>
              <div class="cfg-seg-row" id="cfgRadarSeg">
                <button class="cfg-seg-btn" data-ridx="0">5.5 КМ</button>
                <button class="cfg-seg-btn" data-ridx="1">9.5 КМ</button>
                <button class="cfg-seg-btn" data-ridx="2">15.0 КМ</button>
              </div>
              <div class="cfg-subsec" style="margin-top:12px">Вид камеры [C]</div>
              <div class="cfg-seg-row wrap" id="cfgCamSeg">
                <button class="cfg-seg-btn" data-cidx="0">ПОГОНЯ</button>
                <button class="cfg-seg-btn" data-cidx="1">БЛИЖНЯЯ</button>
                <button class="cfg-seg-btn" data-cidx="2">КАБИНА</button>
                <button class="cfg-seg-btn" data-cidx="3">ТАКТИКА</button>
                <button class="cfg-seg-btn" data-cidx="4">КИНО</button>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 3: ACCESSIBILITY (LOW VISION, FONT & UI SCALING, HIGH CONTRAST, COLORBLIND) -->
        <div class="cfg-panel" data-spanel="a11y">
          <div class="a11y-quick">
            <div class="a11y-quick-txt">
              <strong>БЫСТРЫЕ ПРЕСЕТЫ ЭКРАНА И ЗРЕНИЯ</strong>
              <small>4K Монитор (110% / 110% · радар 130% · TAB 140%) или Крупный и чёткий с высоким контрастом</small>
            </div>
            <div class="a11y-quick-btns">
              <button class="hud-btn a11y-preset-4k" id="cfgA11y4k">🖥 4K МОНИТОР</button>
              <button class="hud-btn a11y-preset-btn" id="cfgA11yPreset">👁 КРУПНЫЙ И ЧЁТКИЙ</button>
              <button class="hud-btn cfg-reset-inline" id="cfgA11yReset">↺ СБРОС</button>
            </div>
          </div>

          <div class="ctrl-sec">МАСШТАБ ИНТЕРФЕЙСА, ШРИФТА И 3D-ЛИНИЙ</div>
          <div class="cfg-box">
            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Масштаб интерфейса (меню, окна, ИЛС и радар)</span>
                <b class="csr-pill" id="cfgUiScaleVal">100%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgUiScale" min="80" max="150" step="5" value="100">
              <div class="csr-ticks"><span>80% · КОМПАКТНО</span><span>100%</span><span>150% · КРУПНО</span></div>
            </div>

            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Размер шрифта (текст, телеметрия ИЛС и 3D-подписи в небе)</span>
                <b class="csr-pill" id="cfgFontScaleVal">100%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgFontScale" min="100" max="150" step="5" value="100">
              <div class="csr-ticks"><span>100% · СТАНДАРТ</span><span>125%</span><span>150% · МАКС.</span></div>
            </div>

            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Размер мини-радара</span>
                <b class="csr-pill" id="cfgRadarScaleVal">100%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgRadarScale" min="80" max="180" step="10" value="100">
              <div class="csr-ticks"><span>80% · МЕЛКИЙ</span><span>100%</span><span>180% · КРУПНЫЙ</span></div>
            </div>

            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Размер окна команд крыла [TAB]</span>
                <b class="csr-pill" id="cfgWheelScaleVal">100%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgWheelScale" min="80" max="160" step="10" value="100">
              <div class="csr-ticks"><span>80% · МЕЛКОЕ</span><span>100%</span><span>160% · КРУПНОЕ</span></div>
            </div>

            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Толщина 3D-линий, прицела и маркеров целей</span>
                <b class="csr-pill" id="cfgLineScaleVal">100%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgLineScale" min="100" max="200" step="10" value="100">
              <div class="csr-ticks"><span>100% · СТАНДАРТ</span><span>150%</span><span>200% · ЖИРНЫЕ</span></div>
            </div>
          </div>

          <div class="ctrl-sec">ЧИТАЕМОСТЬ И КОМФОРТ ЗРЕНИЯ</div>
          <div class="cfg-toggles-grid">
            <label class="cfg-switch-row" for="cfgHighContrast">
              <span class="csw-text">
                <strong>Высокая контрастность</strong>
                <small>Плотные тёмные подложки под меню и ИЛС, максимально яркий текст и чёткие рамки</small>
              </span>
              <span class="cfg-switch"><input type="checkbox" id="cfgHighContrast"><i></i></span>
            </label>
            <label class="cfg-switch-row" for="cfgReduceMotion">
              <span class="csw-text">
                <strong>Уменьшение вспышек и тряски</strong>
                <small>Отключает тряску камеры, вспышки урона, помехи ИЛС, RGB-сдвиг и яркие молнии</small>
              </span>
              <span class="cfg-switch"><input type="checkbox" id="cfgReduceMotion"><i></i></span>
            </label>
          </div>

          <div class="ctrl-sec">РЕЖИМ ЦВЕТОВОЙ АДАПТАЦИИ (ДАЛЬТОНИЗМ И КОНТРАСТ)</div>
          <div class="cfg-box">
            <div class="cfg-seg-row wrap" id="cfgCbSeg">
              <button class="cfg-seg-btn" data-cb="none">СТАНДАРТ</button>
              <button class="cfg-seg-btn" data-cb="protan">ПРОТАНОПИЯ</button>
              <button class="cfg-seg-btn" data-cb="deutan">ДЕЙТЕРАНОПИЯ</button>
              <button class="cfg-seg-btn" data-cb="tritan">ТРИТАНОПИЯ</button>
              <button class="cfg-seg-btn" data-cb="highc">МАКС. КОНТРАСТ</button>
            </div>
            <div class="a11y-cb-note">Автоматически подбирает контрастную палитру для врагов, союзников, звена и ИЛС. Тонко изменить любой цвет можно во вкладке «Цвета и темы».</div>
          </div>
        </div>

        <!-- TAB 3: AUDIO & LIVE SFX TEST -->
        <div class="cfg-panel" data-spanel="audio">
          <div class="ctrl-sec">ЗВУКОВОЙ СИНТЕЗАТОР И ДВИГАТЕЛИ</div>
          <div class="cfg-box">
            <label class="cfg-switch-row" for="cfgSoundOn">
              <span class="csw-text">
                <strong>Звук в игре [N]</strong>
                <small>Включает или полностью отключает эффекты, сирены и турбины</small>
              </span>
              <span class="cfg-switch"><input type="checkbox" id="cfgSoundOn"><i></i></span>
            </label>

            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Общая громкость эффектов</span>
                <b class="csr-pill" id="cfgVolVal">85%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgVol" min="0" max="140" step="5" value="85">
              <div class="csr-ticks"><span>0%</span><span>85%</span><span>140%</span></div>
            </div>

            <div class="cfg-slider-row">
              <div class="csr-head">
                <span>Громкость двигателей и ветра</span>
                <b class="csr-pill" id="cfgEngVal">80%</b>
              </div>
              <input type="range" class="cfg-range" id="cfgEng" min="0" max="140" step="5" value="80">
              <div class="csr-ticks"><span>0%</span><span>80%</span><span>140%</span></div>
            </div>
          </div>

          <div class="ctrl-sec">ПРОВЕРКА ЗВУКОВ В РЕАЛЬНОМ ВРЕМЕНИ</div>
          <div class="cfg-snd-tests">
            <button class="hud-btn cfg-test-btn" id="cfgTstGun">▶ ПУШКА</button>
            <button class="hud-btn cfg-test-btn" id="cfgTstMsl">▶ ПУСК РАКЕТЫ</button>
            <button class="hud-btn cfg-test-btn" id="cfgTstLock">▶ ЗАХВАТ ГСН</button>
            <button class="hud-btn cfg-test-btn" id="cfgTstWarn">▶ ТРЕВОГА</button>
          </div>
        </div>

        <!-- TAB 4: COLORS & THEMES WITH LIVE VECTOR PREVIEW -->
        <div class="cfg-panel" data-spanel="colors">
          <div class="cfg-preview-bar" id="cfgColorPreview">
            <svg viewBox="0 0 560 112" class="cpv-svg" id="cfgPrevSvg">
              <rect x="0" y="0" width="560" height="112" id="cpvBg"/>
              <!-- Sea grid -->
              <g id="cpvGrid" stroke-width="1" opacity="0.55">
                <line x1="0" y1="68" x2="560" y2="68"/><line x1="0" y1="84" x2="560" y2="84"/><line x1="0" y1="102" x2="560" y2="102"/>
                <line x1="60" y1="68" x2="10" y2="112"/><line x1="150" y1="68" x2="120" y2="112"/><line x1="250" y1="68" x2="245" y2="112"/>
                <line x1="350" y1="68" x2="365" y2="112"/><line x1="450" y1="68" x2="495" y2="112"/>
              </g>
              <!-- Landmass + coastline -->
              <polygon points="340,74 395,52 455,60 515,44 560,64 560,112 315,112" id="cpvLandFill"/>
              <polyline points="340,74 395,52 455,60 515,44 560,64" fill="none" stroke-width="1.8" id="cpvLand"/>
              <!-- Clouds -->
              <g id="cpvCloud" fill="none" stroke-width="1.2" opacity="0.65">
                <polygon points="62,24 106,18 140,26 112,34 72,32"/>
                <polygon points="365,20 422,14 468,24 434,32 380,30"/>
              </g>
              <!-- Friend jet + missile + flare -->
              <g id="cpvFriend" fill="none" stroke-width="2">
                <polygon points="150,52 130,66 138,54 128,44"/>
                <line x1="138" y1="54" x2="102" y2="64" stroke-dasharray="4 3" opacity="0.6"/>
              </g>
              <line x1="154" y1="50" x2="232" y2="42" stroke-width="2" id="cpvMissile"/>
              <circle cx="122" cy="64" r="3" id="cpvFlare"/>
              <circle cx="110" cy="68" r="2.2" id="cpvFlare2"/>
              <!-- Ally jet -->
              <polygon points="94,40 78,48 84,41 78,34" fill="none" stroke-width="1.8" id="cpvAlly"/>
              <!-- Enemy jet + lock diamond -->
              <polygon points="295,38 315,30 307,40 315,48" fill="none" stroke-width="2" id="cpvEnemy"/>
              <polygon points="304,22 322,40 304,58 286,40" fill="none" stroke-width="1.6" id="cpvWarn"/>
              <!-- HUD overlay brackets -->
              <g id="cpvHud" fill="none" stroke-width="1.6">
                <polyline points="20,24 20,12 36,12"/><polyline points="540,24 540,12 524,12"/>
                <polyline points="20,88 20,100 36,100"/><polyline points="540,88 540,100 524,100"/>
                <circle cx="235" cy="54" r="14" opacity="0.75"/>
                <line x1="214" y1="54" x2="221" y2="54"/><line x1="249" y1="54" x2="256" y2="54"/>
              </g>
              <text x="30" y="26" font-size="9.5" font-family="Bahnschrift, Consolas, monospace" id="cpvHudTxt">ИЛС · ПРЕДПРОСМОТР ПАЛИТРЫ В РЕАЛЬНОМ ВРЕМЕНИ</text>
              <text x="328" y="34" font-size="9" font-family="Bahnschrift, Consolas, monospace" id="cpvWarnTxt">ЗАХВАТ</text>
            </svg>
          </div>

          <div class="ctrl-sec">ГОТОВЫЕ ЦВЕТОВЫЕ СХЕМЫ</div>
          <div class="cfg-preset-grid" id="cfgPresetGrid">${presetsHtml}</div>

          <div class="ctrl-sec">ТОНКАЯ НАСТРОЙКА ЦВЕТОВ</div>
          ${colorGroupsHtml}

          <div class="cfg-foot-actions">
            <button class="hud-btn cfg-reset-inline" id="cfgResetColors">↺ СБРОСИТЬ ЦВЕТА ПО УМОЛЧАНИЮ</button>
          </div>
        </div>

        <!-- TAB 5: PROFILE, SQUADRON & SYSTEM RESET -->
        <div class="cfg-panel" data-spanel="profile">
          <div class="ctrl-sec">ЯЗЫК ИНТЕРФЕЙСА</div>
          <div class="cfg-lang-grid" id="cfgLangGrid" data-no-i18n>
            <button class="cfg-lang-card" data-lang="ru"><b>RU</b><span>Русский</span><small>Основной</small></button>
            <button class="cfg-lang-card" data-lang="en"><b>EN</b><span>English (US)</span><small>United States</small></button>
            <button class="cfg-lang-card" data-lang="kk"><b>KK</b><span>Қазақша</span><small>Қазақстан</small></button>
          </div>

          <div class="ctrl-sec">ПРОФИЛЬ ПИЛОТА</div>
          <div class="cfg-prof-card">
            <div class="cprc-main">
              <div class="cprc-name-row">
                <strong id="cfgProfName">ПРОФИЛЬ</strong>
                <button class="hud-btn cprc-edit" id="cfgEditCs">✎ СМЕНИТЬ ПОЗЫВНОЙ</button>
              </div>
              <div class="cprc-meta" id="cfgProfMeta">УРОВЕНЬ 1 · ОЧКИ: 1 · РЕКОРД: 0</div>
              <div class="cprc-bar"><i id="cfgProfBar"></i></div>
              <div class="cprc-sub" id="cfgProfSub">XP 0 / 120 · ОТКРЫТО 1/12 САМОЛЁТОВ</div>
            </div>
          </div>

          <div class="ctrl-sec">ПОЗЫВНОЙ ЭСКАДРИЛЬИ</div>
          <div class="cfg-box cfg-squad-box">
            <label for="cfgSquadIn">Название эскадрильи (отображается у ведомых и в радиоэфире):</label>
            <div class="cfg-squad-row">
              <input type="text" id="cfgSquadIn" class="cs-input cfg-sq-inp" maxlength="14" autocomplete="off" spellcheck="false" value="СТРАЙДЕР">
              <button class="hud-btn" id="cfgSquadSave">✓ ПРИМЕНИТЬ</button>
            </div>
          </div>

          <div class="ctrl-sec">СБРОС НАСТРОЕК И ДАННЫХ</div>
          <div class="cfg-danger-grid">
            <button class="cfg-btn cfg-reset" id="cfgResetAll">↺ СБРОСИТЬ ВСЕ НАСТРОЙКИ (УПРАВЛЕНИЕ, ГРАФИКА, ЦВЕТА)</button>
            <button class="cfg-btn cfg-reset" id="cfgResetProg">🗑 СБРОСИТЬ ПРОГРЕСС ПРОФИЛЯ (УРОВЕНЬ, XP, АНГАР)</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const q = id => document.getElementById(id);
  const tabBtns = Array.from(modal.querySelectorAll('.cfg-tab'));
  const panels  = Array.from(modal.querySelectorAll('.cfg-panel'));

  let activeTab = 'controls';
  let openedFrom = 'menu';

  function setRangeFill(inp) {
    if (!inp) return;
    const min = parseFloat(inp.min) || 0, max = parseFloat(inp.max) || 100, val = parseFloat(inp.value) || 0;
    const pct = clamp((val - min) / Math.max(0.001, max - min) * 100, 0, 100);
    inp.style.setProperty('--pct', `${pct.toFixed(1)}%`);
  }

  function setTab(tab) {
    if (!tab) return;
    activeTab = tab;
    for (const b of tabBtns) b.classList.toggle('active', b.dataset.stab === tab);
    for (const p of panels)  p.classList.toggle('active', p.dataset.spanel === tab);
  }
  for (const b of tabBtns) {
    b.onclick = () => { if (typeof SFX !== 'undefined') SFX.click(); setTab(b.dataset.stab); };
  }

  /* ---- Live Color Preview SVG Updater ---- */
  function syncColorPreview() {
    const c = CFG.colors;
    const setAttr = (id, attr, val) => { const e = q(id); if (e) e.setAttribute(attr, val); };
    setAttr('cpvBg',       'fill',   c.bg);
    setAttr('cpvGrid',     'stroke', c.grid);
    setAttr('cpvLandFill', 'fill',   c.landFill);
    setAttr('cpvLand',     'stroke', c.land);
    setAttr('cpvCloud',    'stroke', c.cloud);
    setAttr('cpvFriend',   'stroke', c.friend);
    setAttr('cpvAlly',     'stroke', c.ally);
    setAttr('cpvEnemy',    'stroke', c.enemy);
    setAttr('cpvMissile',  'stroke', c.missile);
    setAttr('cpvFlare',    'fill',   c.flare);
    setAttr('cpvFlare2',   'fill',   c.flare);
    setAttr('cpvWarn',     'stroke', c.warn);
    setAttr('cpvWarnTxt',  'fill',   c.warn);
    setAttr('cpvHud',      'stroke', c.hud);
    setAttr('cpvHudTxt',   'fill',   c.hud);

    for (const k in DEFAULT_COLORS) {
      const hex = (c[k] || DEFAULT_COLORS[k]).toUpperCase();
      const inp = q(`cfgCol_${k}`), sw = q(`cfgSw_${k}`), hx = q(`cfgHex_${k}`);
      if (inp) inp.value = hex.toLowerCase();
      if (sw)  sw.style.background = hex;
      if (hx)  hx.textContent = hex;
    }

    for (const btn of modal.querySelectorAll('.cfg-preset-card')) {
      const p = PRESETS.find(x => x.id === btn.dataset.preset);
      const match = p && Object.keys(p.colors).every(k => (CFG.colors[k] || '').toLowerCase() === p.colors[k].toLowerCase());
      btn.classList.toggle('active', !!match);
    }
  }

  function applyColorMap(map) {
    for (const k in DEFAULT_COLORS) CFG.colors[k] = map[k] || DEFAULT_COLORS[k];
    colorStore.save(CFG.colors);
    applySettings();
    syncColorPreview();
  }

  /* ---- Bind Tab 1: Controls & Interactive Aim Response Test Pad ---- */
  const modeExp = q('cfgModeExp'), modeWT = q('cfgModeWT');
  const sensIn  = q('cfgSens'),    sensVal = q('cfgSensVal');
  const invChk  = q('cfgInv');
  const aimPad  = q('cfgAimPad'),  aimDot  = q('cfgAimDot'), padHint = q('cfgPadHint');

  modeExp.onclick = () => { if (typeof SFX !== 'undefined') SFX.click(); GAME.setCtrlMode('mouse_expert'); syncAll(); };
  modeWT.onclick  = () => { if (typeof SFX !== 'undefined') SFX.click(); GAME.setCtrlMode('mouse'); syncAll(); };
  sensIn.oninput  = () => { GAME.setMouseSens(+sensIn.value); syncAll(); };
  invChk.onchange = () => { if (typeof SFX !== 'undefined') SFX.click(); GAME.setInvertPitch(invChk.checked); syncAll(); };

  const autoTgtChk = q('cfgAutoTgt');
  autoTgtChk.onchange = () => { if (typeof SFX !== 'undefined') SFX.click(); GAME.setAutoTarget(autoTgtChk.checked); syncAll(); };

  /* ---- Interactive Keybind Remapping (Keyboard & Mouse Buttons) ---- */
  const bindBtns = Array.from(modal.querySelectorAll('.cfg-bind-btn[data-bind-act]'));
  const bindNote = q('cfgBindNote');
  const resetBindsBtn = q('cfgResetBinds');
  let capturingAct = null, bindNoteT = 0;

  function showBindNote(msg) {
    if (!bindNote) return;
    bindNote.textContent = msg || '';
    bindNote.classList.toggle('on', !!msg);
    clearTimeout(bindNoteT);
    if (msg) bindNoteT = setTimeout(() => { bindNote.classList.remove('on'); }, 3200);
  }

  function cancelBindCapture() {
    if (!capturingAct) return;
    capturingAct = null;
    syncBindsUI();
  }

  function syncBindsUI() {
    if (typeof GAME === 'undefined' || !GAME.binds) return;
    for (const b of bindBtns) {
      const act = b.dataset.bindAct;
      const isCap = capturingAct === act;
      const code = GAME.binds[act] || DEFAULT_BINDS[act];
      b.classList.toggle('listening', isCap);
      b.classList.toggle('modified', !isCap && code !== DEFAULT_BINDS[act]);
      b.textContent = isCap ? 'НАЖМИТЕ КЛАВИШУ...' : keyCodeLabel(code, false);
    }
  }

  function finishCapture(code) {
    if (!capturingAct || typeof GAME === 'undefined') return;
    const act = capturingAct;
    capturingAct = null;
    if (code === 'Escape') {
      if (typeof SFX !== 'undefined') SFX.click();
      showBindNote('НАЗНАЧЕНИЕ ОТМЕНЕНО');
      syncBindsUI();
      return;
    }
    if (code === 'F4') {
      if (typeof SFX !== 'undefined') SFX.warn();
      showBindNote('⚠ КЛАВИША [F4] ЗАРЕЗЕРВИРОВАНА');
      syncBindsUI();
      return;
    }
    const swapped = GAME.setKeybind(act, code);
    if (typeof SFX !== 'undefined') SFX.unlockNode();
    const lbl = keyCodeLabel(code, false);
    showBindNote(swapped ? `✓ НАЗНАЧЕНО [${lbl}] (ОБМЕН КОНФЛИКТУЮЩЕЙ КЛАВИШИ)` : `✓ КЛАВИША НАЗНАЧЕНА: [${lbl}]`);
    syncBindsUI();
  }

  for (const b of bindBtns) {
    b.onclick = e => {
      e.stopPropagation();
      if (capturingAct) return;
      if (typeof SFX !== 'undefined') SFX.click();
      capturingAct = b.dataset.bindAct;
      showBindNote('НАЖМИТЕ ЛЮБУЮ КЛАВИШУ ИЛИ КНОПКУ МЫШИ · [ESC] ОТМЕНА');
      syncBindsUI();
    };
    b.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      if (capturingAct) { cancelBindCapture(); return; }
      if (typeof GAME !== 'undefined') {
        if (typeof SFX !== 'undefined') SFX.click();
        GAME.resetKeybinds(b.dataset.bindAct);
        showBindNote(`↺ ВОЗВРАЩЕНА КЛАВИША ПО УМОЛЧАНИЮ: [${GAME.keyLbl(b.dataset.bindAct)}]`);
      }
    });
  }

  resetBindsBtn.onclick = e => {
    e.stopPropagation();
    cancelBindCapture();
    if (typeof SFX !== 'undefined') SFX.click();
    if (typeof GAME !== 'undefined') GAME.resetKeybinds();
    showBindNote('↺ ВСЕ КЛАВИШИ ВОССТАНОВЛЕНЫ ПО УМОЛЧАНИЮ');
  };

  window.addEventListener('keydown', e => {
    if (!capturingAct) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    finishCapture(e.code);
  }, true);

  window.addEventListener('mousedown', e => {
    if (!capturingAct) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    finishCapture(`Mouse${e.button}`);
  }, true);

  if (aimPad && aimDot) {
    aimPad.addEventListener('mousemove', e => {
      const r = aimPad.getBoundingClientRect();
      const nx = clamp(((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2, -1, 1);
      const ny = clamp(((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2, -1, 1);
      const gain = GAME.mouseSens / 100;
      const pw = aimPad.clientWidth || r.width, ph = aimPad.clientHeight || r.height;
      const sx = clamp(nx * gain, -1, 1) * (pw * 0.42);
      const sy = clamp((GAME.invertPitch ? -ny : ny) * gain, -1, 1) * (ph * 0.40);
      aimDot.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      if (padHint) padHint.textContent = `${GAME.mouseSens}%${GAME.invertPitch ? ' · ИНВ.' : ''}`;
    });
    aimPad.addEventListener('mouseleave', () => {
      aimDot.style.transform = 'translate(0px, 0px)';
      if (padHint) padHint.textContent = 'ПРОВЕДИ КУРСОРОМ';
    });
  }

  /* ---- Bind Tab 2: Graphics & HUD ---- */
  const gfxLow = q('cfgGfxLow'), gfxHigh = q('cfgGfxHigh');
  const labelsChk = q('cfgLabels'), dropsChk = q('cfgDrops'), horChk = q('cfgHorizon'), alliesChk = q('cfgAllies');
  const trailIn = q('cfgTrail'), trailVal = q('cfgTrailVal');
  const densIn  = q('cfgDens'),  densVal  = q('cfgDensVal');

  function setGraphics(qv) {
    CFG.graphics = qv === 'low' ? 'low' : 'high';
    try { localStorage.setItem(GFX_KEY, CFG.graphics); } catch (e) {}
    if (typeof SFX !== 'undefined') SFX.click();
    applySettings();
    syncAll();
  }
  gfxLow.onclick  = () => setGraphics('low');
  gfxHigh.onclick = () => setGraphics('high');

  labelsChk.onchange = () => { if (typeof SFX !== 'undefined') SFX.click(); CFG.labels = labelsChk.checked; savePrefs(); };
  dropsChk.onchange  = () => { if (typeof SFX !== 'undefined') SFX.click(); CFG.dropLines = dropsChk.checked; savePrefs(); };
  horChk.onchange    = () => { if (typeof SFX !== 'undefined') SFX.click(); if (typeof HUD !== 'undefined') HUD.showHorizon = horChk.checked; savePrefs(); };
  alliesChk.onchange = () => { if (typeof SFX !== 'undefined') SFX.click(); CFG.allies = alliesChk.checked; savePrefs(); };

  trailIn.oninput = () => { CFG.trail = +trailIn.value; trailVal.textContent = CFG.trail === 0 ? 'ВЫКЛ' : `${CFG.trail} С`; setRangeFill(trailIn); savePrefs(); };
  densIn.oninput  = () => { CFG.density = +densIn.value; densVal.textContent = `${CFG.density}%`; setRangeFill(densIn); savePrefs(); };

  for (const b of modal.querySelectorAll('#cfgRadarSeg .cfg-seg-btn')) {
    b.onclick = () => {
      if (typeof SFX !== 'undefined') SFX.click();
      if (typeof HUD !== 'undefined') { HUD.radarIdx = +b.dataset.ridx; HUD.rMapT = 0; HUD.updateBadges(); }
      savePrefs(); syncAll();
    };
  }
  for (const b of modal.querySelectorAll('#cfgCamSeg .cfg-seg-btn')) {
    b.onclick = () => {
      if (typeof SFX !== 'undefined') SFX.click();
      if (typeof GAME !== 'undefined') { GAME.camIdx = +b.dataset.cidx; if (typeof CAM !== 'undefined') CAM.chaseInit = false; }
      if (typeof HUD !== 'undefined') HUD.updateBadges();
      savePrefs(); syncAll();
    };
  }

  /* ---- Bind Accessibility Tab (UI Scale, Font Scale, Line Thickness, High Contrast, Reduce Motion, Colorblind) ---- */
  const uiScaleIn = q('cfgUiScale'), uiScaleVal = q('cfgUiScaleVal');
  const fontScaleIn = q('cfgFontScale'), fontScaleVal = q('cfgFontScaleVal');
  const radarScaleIn = q('cfgRadarScale'), radarScaleVal = q('cfgRadarScaleVal');
  const wheelScaleIn = q('cfgWheelScale'), wheelScaleVal = q('cfgWheelScaleVal');
  const lineScaleIn = q('cfgLineScale'), lineScaleVal = q('cfgLineScaleVal');
  const hcChk = q('cfgHighContrast'), rmChk = q('cfgReduceMotion');

  function saveAndApplyA11y() {
    a11yStore.save(CFG.a11y);
    applySettings();
    if (typeof HUD !== 'undefined' && HUD.updateBadges) HUD.updateBadges();
  }

  uiScaleIn.oninput = () => {
    CFG.a11y.uiScale = clamp(+uiScaleIn.value, 80, 150);
    uiScaleVal.textContent = `${CFG.a11y.uiScale}%`;
    setRangeFill(uiScaleIn);
    saveAndApplyA11y();
  };
  fontScaleIn.oninput = () => {
    CFG.a11y.fontScale = clamp(+fontScaleIn.value, 100, 150);
    fontScaleVal.textContent = `${CFG.a11y.fontScale}%`;
    setRangeFill(fontScaleIn);
    saveAndApplyA11y();
  };
  radarScaleIn.oninput = () => {
    CFG.a11y.radarScale = clamp(+radarScaleIn.value, 80, 180);
    radarScaleVal.textContent = `${CFG.a11y.radarScale}%`;
    setRangeFill(radarScaleIn);
    saveAndApplyA11y();
  };
  wheelScaleIn.oninput = () => {
    CFG.a11y.wheelScale = clamp(+wheelScaleIn.value, 80, 160);
    wheelScaleVal.textContent = `${CFG.a11y.wheelScale}%`;
    setRangeFill(wheelScaleIn);
    saveAndApplyA11y();
  };
  lineScaleIn.oninput = () => {
    CFG.a11y.lineScale = clamp(+lineScaleIn.value, 100, 200);
    lineScaleVal.textContent = `${CFG.a11y.lineScale}%`;
    setRangeFill(lineScaleIn);
    saveAndApplyA11y();
  };
  hcChk.onchange = () => {
    if (typeof SFX !== 'undefined') SFX.click();
    CFG.a11y.highContrast = hcChk.checked;
    saveAndApplyA11y();
  };
  rmChk.onchange = () => {
    if (typeof SFX !== 'undefined') SFX.click();
    CFG.a11y.reduceMotion = rmChk.checked;
    if (rmChk.checked && typeof HUD !== 'undefined' && HUD.clearChroma) HUD.clearChroma();
    saveAndApplyA11y();
  };

  for (const b of modal.querySelectorAll('#cfgCbSeg .cfg-seg-btn')) {
    b.onclick = () => {
      if (typeof SFX !== 'undefined') SFX.click();
      const mode = b.dataset.cb || 'none';
      CFG.a11y.cbMode = mode;
      a11yStore.save(CFG.a11y);
      if (mode === 'none') {
        applyColorMap(DEFAULT_COLORS);
      } else if (CB_PALETTES[mode]) {
        applyColorMap(CB_PALETTES[mode]);
      }
      syncAll();
    };
  }

  const a11y4kBtn = q('cfgA11y4k');
  const a11yPresetBtn = q('cfgA11yPreset');

  a11y4kBtn.onclick = () => {
    if (typeof SFX !== 'undefined') SFX.unlockNode();
    CFG.a11y.uiScale = 110;
    CFG.a11y.fontScale = 110;
    CFG.a11y.radarScale = 130;
    CFG.a11y.wheelScale = 140;
    CFG.a11y.lineScale = 100;
    CFG.a11y.highContrast = false;
    saveAndApplyA11y();
    syncAll();
  };

  a11yPresetBtn.onclick = () => {
    if (typeof SFX !== 'undefined') SFX.unlockNode();
    CFG.a11y.uiScale = 120;
    CFG.a11y.fontScale = 125;
    CFG.a11y.radarScale = 135;
    CFG.a11y.wheelScale = 130;
    CFG.a11y.lineScale = 140;
    CFG.a11y.highContrast = true;
    saveAndApplyA11y();
    syncAll();
  };

  q('cfgA11yReset').onclick = () => {
    if (typeof SFX !== 'undefined') SFX.click();
    const hadCb = CFG.a11y.cbMode && CFG.a11y.cbMode !== 'none';
    Object.assign(CFG.a11y, DEFAULT_A11Y);
    a11yStore.clear();
    if (hadCb) applyColorMap(DEFAULT_COLORS);
    else saveAndApplyA11y();
    syncAll();
  };

  /* ---- Bind Tab 3: Audio & Live Tests ---- */
  const sndChk = q('cfgSoundOn');
  const volIn  = q('cfgVol'), volVal = q('cfgVolVal');
  const engIn  = q('cfgEng'), engVal = q('cfgEngVal');

  sndChk.onchange = () => {
    if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.setMuted(!sndChk.checked); if (!SFX.muted) SFX.click(); }
    if (typeof HUD !== 'undefined') HUD.updateBadges();
    syncAll();
  };
  volIn.oninput = () => {
    const v = +volIn.value; volVal.textContent = `${v}%`; setRangeFill(volIn);
    if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.setVolume(v / 100); }
  };
  engIn.oninput = () => {
    const v = +engIn.value; engVal.textContent = `${v}%`; setRangeFill(engIn);
    if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.setEngineVol(v / 100); }
  };

  q('cfgTstGun').onclick  = () => { if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.gun(); } };
  q('cfgTstMsl').onclick  = () => { if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.missile(); } };
  q('cfgTstLock').onclick = () => { if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.lock(); } };
  q('cfgTstWarn').onclick = () => { if (typeof SFX !== 'undefined') { SFX.unlock(); SFX.warn(); } };

  /* ---- Bind Tab 4: Colors & Themes ---- */
  for (const b of modal.querySelectorAll('.cfg-preset-card')) {
    b.onclick = () => {
      const p = PRESETS.find(x => x.id === b.dataset.preset);
      if (!p) return;
      if (typeof SFX !== 'undefined') SFX.click();
      if (CFG.a11y && CFG.a11y.cbMode !== 'none') { CFG.a11y.cbMode = 'none'; a11yStore.save(CFG.a11y); }
      applyColorMap(p.colors);
      syncAll();
    };
  }
  for (const inp of modal.querySelectorAll('.ccc-inp')) {
    inp.oninput = () => {
      const k = inp.dataset.ckey;
      CFG.colors[k] = inp.value;
      colorStore.save(CFG.colors);
      applySettings();
      syncColorPreview();
    };
  }
  q('cfgResetColors').onclick = () => {
    if (typeof SFX !== 'undefined') SFX.click();
    colorStore.clear();
    applyColorMap(DEFAULT_COLORS);
  };

  /* ---- Bind Language Switchers (Header Mini Bar + Profile Tab Cards) ---- */
  const langBtns = Array.from(modal.querySelectorAll('[data-lang]'));
  function syncLangButtons() {
    const cur = typeof I18N !== 'undefined' ? I18N.lang : 'ru';
    for (const b of langBtns) b.classList.toggle('active', b.dataset.lang === cur);
  }
  for (const b of langBtns) {
    b.onclick = () => {
      if (typeof SFX !== 'undefined') SFX.click();
      if (typeof I18N !== 'undefined') I18N.setLang(b.dataset.lang, true);
      syncLangButtons();
    };
  }

  /* ---- Bind Tab 5: Profile, Squadron & Resets ---- */
  const sqIn = q('cfgSquadIn'), sqSave = q('cfgSquadSave');
  const applySquad = () => {
    const clean = String(sqIn.value || '').toUpperCase().replace(/[^A-ZА-ЯЁӘҒҚҢӨҰҮҺІ0-9 \-]/g, '').trim().slice(0, 14) || 'СТРАЙДЕР';
    CFG.squad = clean;
    sqIn.value = clean;
    savePrefs();
    applySettings();
    if (typeof SFX !== 'undefined') SFX.unlockNode();
    sqSave.textContent = '✓ СОХРАНЕНО';
    setTimeout(() => { sqSave.textContent = '✓ ПРИМЕНИТЬ'; }, 1500);
  };
  sqSave.onclick = applySquad;
  sqIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applySquad(); } });

  q('cfgEditCs').onclick = () => {
    if (typeof SFX !== 'undefined') SFX.click();
    if (typeof GAME !== 'undefined' && GAME.state === 'menu' && typeof HUD !== 'undefined') {
      SETTINGS_UI.close(true);
      HUD.openCallsign(true);
    }
  };

  // Safe 2-step Reset All Settings
  const resetAllBtn = q('cfgResetAll');
  let allArm = false, allTimer = 0;
  resetAllBtn.onclick = () => {
    if (!allArm) {
      if (typeof SFX !== 'undefined') SFX.click();
      allArm = true;
      resetAllBtn.textContent = '⚠ НАЖМИ ЕЩЁ РАЗ ДЛЯ СБРОСА НАСТРОЕК';
      clearTimeout(allTimer);
      allTimer = setTimeout(() => { allArm = false; resetAllBtn.textContent = '↺ СБРОСИТЬ ВСЕ НАСТРОЙКИ (УПРАВЛЕНИЕ, ГРАФИКА, ЦВЕТА)'; }, 4000);
      return;
    }
    clearTimeout(allTimer); allArm = false;
    colorStore.clear(); prefsStore.clear(); a11yStore.clear();
    if (CFG.a11y) Object.assign(CFG.a11y, DEFAULT_A11Y);
    try { localStorage.removeItem(GFX_KEY); } catch (e) {}
    CFG.graphics = 'high'; CFG.labels = true; CFG.dropLines = true; CFG.allies = true;
    CFG.trail = 14; CFG.density = 100; CFG.squad = 'СТРАЙДЕР';
    if (typeof GAME !== 'undefined') { GAME.setCtrlMode('mouse_expert'); GAME.setMouseSens(100); GAME.setInvertPitch(false); GAME.setAutoTarget(true); GAME.resetKeybinds(); GAME.camIdx = 0; }
    if (typeof HUD !== 'undefined') { HUD.showHorizon = true; HUD.radarIdx = 1; HUD.updateBadges(); }
    if (typeof SFX !== 'undefined') { SFX.setMuted(false); SFX.setVolume(0.85); SFX.setEngineVol(0.80); SFX.unlockNode(); }
    applyColorMap(DEFAULT_COLORS);
    syncAll();
    resetAllBtn.textContent = '✓ НАСТРОЙКИ ВОССТАНОВЛЕНЫ ПО УМОЛЧАНИЮ';
    allTimer = setTimeout(() => { resetAllBtn.textContent = '↺ СБРОСИТЬ ВСЕ НАСТРОЙКИ (УПРАВЛЕНИЕ, ГРАФИКА, ЦВЕТА)'; }, 2400);
  };

  // Safe 2-step Reset Profile Progress
  const resetProgBtn = q('cfgResetProg');
  let progArm = false, progTimer = 0;
  resetProgBtn.onclick = () => {
    if (!progArm) {
      if (typeof SFX !== 'undefined') SFX.click();
      progArm = true;
      resetProgBtn.textContent = '⚠ НАЖМИ ЕЩЁ РАЗ ДЛЯ СБРОСА ПРОГРЕССА';
      clearTimeout(progTimer);
      progTimer = setTimeout(() => { progArm = false; resetProgBtn.textContent = '🗑 СБРОСИТЬ ПРОГРЕСС ПРОФИЛЯ (УРОВЕНЬ, XP, АНГАР)'; }, 4000);
      return;
    }
    clearTimeout(progTimer); progArm = false;
    if (typeof GAME !== 'undefined' && GAME.resetProgress) GAME.resetProgress();
    syncAll();
    resetProgBtn.textContent = '✓ ПРОГРЕСС ПОЛНОСТЬЮ СБРОШЕН';
    progTimer = setTimeout(() => { resetProgBtn.textContent = '🗑 СБРОСИТЬ ПРОГРЕСС ПРОФИЛЯ (УРОВЕНЬ, XP, АНГАР)'; }, 2600);
  };

  /* ---- Master UI Sync ---- */
  function syncAll() {
    // Controls
    if (typeof GAME !== 'undefined') {
      modeExp.classList.toggle('active', GAME.ctrlMode === 'mouse_expert');
      modeWT.classList.toggle('active',  GAME.ctrlMode === 'mouse');
      sensIn.value = String(GAME.mouseSens);
      sensVal.textContent = `${GAME.mouseSens}%`;
      setRangeFill(sensIn);
      invChk.checked = GAME.invertPitch;
      autoTgtChk.checked = !!GAME.autoTarget;
      syncBindsUI();
    }
    // Graphics & HUD
    const isLow = CFG.graphics === 'low';
    gfxLow.classList.toggle('active', isLow);
    gfxHigh.classList.toggle('active', !isLow);
    labelsChk.checked = !!CFG.labels;
    dropsChk.checked  = !!CFG.dropLines;
    horChk.checked    = typeof HUD !== 'undefined' ? !!HUD.showHorizon : true;
    alliesChk.checked = !!CFG.allies;
    trailIn.value = String(CFG.trail); trailVal.textContent = CFG.trail === 0 ? 'ВЫКЛ' : `${CFG.trail} С`; setRangeFill(trailIn);
    densIn.value  = String(CFG.density); densVal.textContent = `${CFG.density}%`; setRangeFill(densIn);
    for (const b of modal.querySelectorAll('#cfgRadarSeg .cfg-seg-btn')) {
      b.classList.toggle('active', typeof HUD !== 'undefined' && +b.dataset.ridx === HUD.radarIdx);
    }
    for (const b of modal.querySelectorAll('#cfgCamSeg .cfg-seg-btn')) {
      b.classList.toggle('active', typeof GAME !== 'undefined' && +b.dataset.cidx === GAME.camIdx);
    }
    // Accessibility
    if (CFG.a11y) {
      uiScaleIn.value = String(CFG.a11y.uiScale); uiScaleVal.textContent = `${CFG.a11y.uiScale}%`; setRangeFill(uiScaleIn);
      fontScaleIn.value = String(CFG.a11y.fontScale); fontScaleVal.textContent = `${CFG.a11y.fontScale}%`; setRangeFill(fontScaleIn);
      radarScaleIn.value = String(CFG.a11y.radarScale); radarScaleVal.textContent = `${CFG.a11y.radarScale}%`; setRangeFill(radarScaleIn);
      wheelScaleIn.value = String(CFG.a11y.wheelScale); wheelScaleVal.textContent = `${CFG.a11y.wheelScale}%`; setRangeFill(wheelScaleIn);
      lineScaleIn.value = String(CFG.a11y.lineScale); lineScaleVal.textContent = `${CFG.a11y.lineScale}%`; setRangeFill(lineScaleIn);
      hcChk.checked = !!CFG.a11y.highContrast;
      rmChk.checked = !!CFG.a11y.reduceMotion;
      for (const b of modal.querySelectorAll('#cfgCbSeg .cfg-seg-btn')) {
        b.classList.toggle('active', b.dataset.cb === (CFG.a11y.cbMode || 'none'));
      }
      const a = CFG.a11y;
      a11y4kBtn.classList.toggle('active', a.uiScale === 110 && a.fontScale === 110 && a.radarScale === 130 && a.wheelScale === 140 && a.lineScale === 100 && !a.highContrast);
      a11yPresetBtn.classList.toggle('active', a.uiScale === 120 && a.fontScale === 125 && a.radarScale === 135 && a.wheelScale === 130 && a.lineScale === 140 && !!a.highContrast);
    }
        // Audio
    if (typeof SFX !== 'undefined') {
      sndChk.checked = !SFX.muted;
      const vp = Math.round(SFX.volume * 100), ep = Math.round(SFX.engineVol * 100);
      volIn.value = String(vp); volVal.textContent = `${vp}%`; setRangeFill(volIn);
      engIn.value = String(ep); engVal.textContent = `${ep}%`; setRangeFill(engIn);
    }
    // Colors
    syncColorPreview();
    // Language
    syncLangButtons();
    // Profile
    if (typeof PROGRESSION !== 'undefined') {
      const reqXP = PROGRESSION.xpForNext(PROGRESSION.level);
      q('cfgProfName').textContent = PROGRESSION.displayName;
      q('cfgProfMeta').textContent = `УРОВЕНЬ ${PROGRESSION.level} · ОЧКИ: ${PROGRESSION.sp} · РЕКОРД: ${typeof GAME !== 'undefined' ? GAME.hiScore : 0}`;
      q('cfgProfBar').style.width  = `${clamp(PROGRESSION.xp / reqXP * 100, 0, 100).toFixed(1)}%`;
      q('cfgProfSub').textContent  = `XP ${PROGRESSION.xp} / ${reqXP} · САМОЛЁТОВ ${PROGRESSION.unlockedAc.length}/${AIRCRAFT.length} · ОРУЖИЯ ${PROGRESSION.unlockedWeap.length}/${WEAPONS.length} · ТЮНИНГА ${PROGRESSION.unlockedMods.length}/${TUNING_MODS.length}`;
      const editBtn = q('cfgEditCs');
      if (editBtn) editBtn.style.display = (typeof GAME !== 'undefined' && GAME.state === 'menu') ? '' : 'none';
    }
    sqIn.value = CFG.squad || 'СТРАЙДЕР';
  }

  /* ---- Open / Close Lifecycle ---- */
  function openSettings(tab, from) {
    openedFrom = from || (typeof GAME !== 'undefined' && GAME.state === 'menu' ? 'menu' : 'pause');
    if (tab) setTab(tab);
    if (typeof HUD !== 'undefined') {
      HUD.settingsOpen = true;
      HUD.closeHangar(true);
      HUD.closeTechTree(true);
      HUD.closeGuide(true);
      HUD.closeEncy(true);
      HUD.closeCredits(true);
      HUD.closeCallsign(true);
      if (openedFrom === 'menu' && HUD.menu && HUD.menu.root) HUD.menu.root.classList.add('hide');
      if (openedFrom === 'pause' && HUD.el && HUD.el.modal)   HUD.el.modal.classList.remove('on');
    }
    syncAll();
    modal.classList.add('on', 'open');
  }

  function closeSettings(silent) {
    cancelBindCapture();
    const wasOpen = modal.classList.contains('on');
    modal.classList.remove('on', 'open');
    if (typeof HUD !== 'undefined') HUD.settingsOpen = false;
    if (!wasOpen || silent) return;
    if (typeof GAME !== 'undefined' && typeof HUD !== 'undefined') {
      if (openedFrom === 'menu' && GAME.state === 'menu' && HUD.menu && HUD.menu.root) {
        HUD.menu.root.classList.remove('hide');
        HUD.updateMenu();
      } else if (openedFrom === 'pause' && GAME.state === 'play') {
        if (!GAME.alive) HUD.showModal(GAME.deathTitle || 'БОРТ УНИЧТОЖЕН', true);
        else if (GAME.paused) HUD.showModal('ПАУЗА', false);
      }
    }
  }

  q('cfgBtnClose').onclick = () => { if (typeof SFX !== 'undefined') SFX.click(); closeSettings(false); };
  modal.onclick = e => { if (e.target === modal) { if (typeof SFX !== 'undefined') SFX.click(); closeSettings(false); } };

  window.SETTINGS_UI = {
    open: openSettings,
    close: closeSettings,
    isOpen: () => modal.classList.contains('on'),
    isCapturing: () => !!capturingAct,
    sync: syncAll
  };
  window.syncControlSettingsUI = syncAll;
  syncAll();
  if (typeof I18N !== 'undefined') {
    I18N.startObserver();
    I18N.apply();
  }
})();
