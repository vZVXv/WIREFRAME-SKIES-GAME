'use strict';
/* ===== Game Data Catalog: 12 Aircraft, 12 Weapons, 9 Tuning Mods, Tech Tree & Pilot Progression ===== */
const CAM_MODES = ['chase', 'close', 'cockpit', 'tactical', 'cinematic'];
const CAM_LABELS = { chase: 'ПОГОНЯ', close: 'БЛИЖНЯЯ', cockpit: 'КАБИНА', tactical: 'ТАКТИКА', cinematic: 'КИНО' };
const CTRL_MODES = ['mouse_expert', 'mouse'];
const CTRL_LABELS = { mouse_expert: 'МЫШЬ ЭКСПЕРТ', mouse: 'МЫШЬ (АРКАДА)' };
const HI_KEY = 'wireframeSkies.hiScore.v1';
const CTRL_KEY = 'wireframeSkies.controls.v2';
const CTRL_KEY_OLD = 'wireframeSkies.controls.v1';
const HANGAR_KEY = 'wireframeSkies.hangar.v4';
const PROFILE_KEY = 'wireframeSkies.profile.v1';

/* ---- Concentric Bullseye Radial Wingman Wheel (Hold TAB + Mouse): Inner 6 Orders + Outer 5-Formation Ring on Formation Orders ---- */
const WHEEL_AI_ORDERS = [
  { id: 'attack', label: 'АТАКА ЦЕЛИ',   sub: 'ФОКУС НА ЦЕЛЬ' },
  { id: 'cover',  label: 'ПРИКРЫТИЕ',    sub: 'ОХРАНА ХВОСТА' },
  { id: 'free',   label: 'СВОБ. ОХОТА',  sub: 'АВТОНОМИЯ' },
  { id: 'ground', label: 'ПО НАЗЕМНЫМ',  sub: 'ФЛОТ И ПВО' },
  { id: 'escort', label: 'БОЕВОЙ СТРОЙ', sub: 'СТРОЙ + ОГОНЬ', hasForm: true },
  { id: 'form',   label: 'ТОЛЬКО СТРОЙ', sub: 'БЕЗ ОГНЯ',      hasForm: true }
];
const WHEEL_FORM_ORDERS = [
  { id: 'finger',  label: 'КЛИН',    sub: 'V-СТРОЙ',        dots: [[0, -6], [-6, 1], [6, 1], [11, 7]] },
  { id: 'diamond', label: 'РОМБ',    sub: 'ПЛОТНАЯ ГРУППА', dots: [[0, -7], [-6, 0], [6, 0], [0, 7]] },
  { id: 'echelon', label: 'ПЕЛЕНГ',  sub: 'УСТУП ВПРАВО',   dots: [[-8, -6], [-3, -2], [2, 2], [7, 6]] },
  { id: 'abreast', label: 'ФРОНТ',   sub: 'В ШЕРЕНГУ',      dots: [[-9, 0], [-3, 0], [3, 0], [9, 0]] },
  { id: 'trail',   label: 'КОЛОННА', sub: 'ГУСЬКОМ',        dots: [[0, -8], [0, -3], [0, 2], [0, 7]] }
];

/* ---- 12 Playable Aircraft with Model-Specific Hardpoint Slots (1..5), Exact Blueprint Mounts & Restricted Arsenals ---- */
const AIRCRAFT = [
  {
    id: 'mirage', name: 'MIRAGE 2000-5', role: 'ДЕЛЬТА-ПЕРЕХВАТЧИК', glyph: 'mirage', engines: 1,
    slots: 1, allowed: ['aim9x', 'qaam', 'aim120', 'mk82', 'rktl'], defLoadout: ['aim9x'],
    hardpoints: [{ m: [0.00, -0.35], pos: 'br', name: 'ЦЕНТР. ПИЛОН' }],
    desc: 'Базовая лёгкая бесхвостка: 1 слот обвеса, молниеносный крен и сдвоенные 30-мм пушки DEFA.',
    hp: 88, thrust: 1.06, topSpd: 1.10, agility: 1.06, roll: 1.22, stallSpd: 16.4, stallKmh: 250, maxKmh: 1850, spinResist: 0.94,
    nozzleX: 0, nozzleY: 0, nozzleZ: 2.8,
    gun: { name: '2x DEFA 30mm', short: 'DEFA', cd: 0.086, dmg: 0.25, speed: 184, spread: 0.009, heavy: false, heat: 0.0280, cool: 0.33, ohCool: 0.23 },
    bars: { spd: 76, agi: 85, arm: 48, stb: 68 }
  },
  {
    id: 'gripen', name: 'JAS 39 GRIPEN', role: 'ДЕЛЬТА С ПГО', glyph: 'gripen', engines: 1,
    slots: 2, allowed: ['aim9x', 'qaam', 'aim120', 'agm65', 'mk82'], defLoadout: ['aim9x', 'mk82'],
    hardpoints: [{ m: [-0.84, -0.76], pos: 'ml', name: 'ЛЕВОЕ КРЫЛО' }, { m: [0.84, -0.76], pos: 'mr', name: 'ПРАВОЕ КРЫЛО' }],
    desc: 'Компактный однодвигательный истребитель с канардами (2 подвеса). Высочайшая стойкость к штопору и точный пилотаж.',
    hp: 90, thrust: 0.96, topSpd: 0.98, agility: 1.12, roll: 1.16, stallSpd: 13.6, stallKmh: 225, maxKmh: 1620, spinResist: 1.24,
    nozzleX: 0, nozzleY: 0, nozzleZ: 2.8,
    gun: { name: 'BK-27 27mm', short: 'BK27', cd: 0.082, dmg: 0.25, speed: 192, spread: 0.007, heavy: false, heat: 0.0255, cool: 0.35, ohCool: 0.25 },
    bars: { spd: 67, agi: 90, arm: 49, stb: 90 }
  },
  {
    id: 'f16', name: 'F-16C VIPER', role: 'ЛЁГКИЙ ИСТРЕБИТЕЛЬ', glyph: 'f16', engines: 1,
    slots: 3, allowed: ['aim9x', 'aim120', 'agm65', 'mk82', 'cbu87', 'rktl'], defLoadout: ['aim9x', 'mk82', 'rktl'],
    hardpoints: [{ m: [-0.96, -0.56], pos: 'ml', name: 'ЛЕВОЕ КРЫЛО' }, { m: [0.96, -0.56], pos: 'mr', name: 'ПРАВОЕ КРЫЛО' }, { m: [0.00, -0.25], pos: 'bc', name: 'ЦЕНТР. ПИЛОН' }],
    desc: 'Многоцелевой однодвигательный истребитель (3 подвеса). Отличный отклик, быстрый крен и универсальность.',
    hp: 92, thrust: 1.00, topSpd: 1.00, agility: 1.08, roll: 1.14, stallSpd: 14.8, stallKmh: 240, maxKmh: 1650, spinResist: 1.05,
    nozzleX: 0, nozzleY: 0, nozzleZ: 2.75,
    gun: { name: 'M61A1 20mm', short: 'M61', cd: 0.070, dmg: 0.20, speed: 196, spread: 0.008, heavy: false, heat: 0.0205, cool: 0.34, ohCool: 0.24 },
    bars: { spd: 68, agi: 86, arm: 50, stb: 78 }
  },
  {
    id: 'mig31', name: 'MIG-31B FOXHOUND', role: 'ВЫСОТНЫЙ ПЕРЕХВАТЧИК', glyph: 'mig31', engines: 2,
    slots: 2, allowed: ['aim9x', 'aim120', 'aam4', 'lagm'], defLoadout: ['aim120', 'aam4'],
    hardpoints: [{ m: [-0.80, -0.72], pos: 'ml', name: 'ЛЕВЫЙ ПИЛОН' }, { m: [0.80, -0.72], pos: 'mr', name: 'ПРАВЫЙ ПИЛОН' }],
    desc: 'Рекордная скорость и мощнейший форсаж. 2 слота под дальнобойные ракеты перехвата — без бомбовой нагрузки.',
    hp: 120, thrust: 1.28, topSpd: 1.26, agility: 0.80, roll: 0.86, stallSpd: 18.8, stallKmh: 290, maxKmh: 2450, spinResist: 0.80,
    nozzleX: 0.52, nozzleY: 0, nozzleZ: 2.85,
    gun: { name: 'ГШ-6-23 23mm', short: 'ГШ23', cd: 0.056, dmg: 0.16, speed: 215, spread: 0.011, heavy: false, heat: 0.0215, cool: 0.36, ohCool: 0.24 },
    bars: { spd: 100, agi: 58, arm: 65, stb: 54 }
  },
  {
    id: 'sr72', name: 'SR-72 DARKSTAR', role: 'ГИПЕРЗВУК. ПЕРЕХВАТЧИК', glyph: 'sr72', engines: 2,
    slots: 3, allowed: ['aim9x', 'aim120', 'qaam', 'aam4', 'lagm', 'tls'], defLoadout: ['aim120', 'aam4', 'lagm'],
    hardpoints: [{ m: [-0.72, -0.45], pos: 'ml', name: 'ЛЕВЫЙ ОТСЕК' }, { m: [0.72, -0.45], pos: 'mr', name: 'ПРАВЫЙ ОТСЕК' }, { m: [0.00, -0.18], pos: 'bc', name: 'ГЛАВНЫЙ ОТСЕК' }],
    desc: 'Гиперзвуковой стелс-перехватчик с ПВРД: рекордная скорость (~2950 км/ч) и 3 внутренних отсека под дальнобойные ракеты.',
    hp: 116, thrust: 1.42, topSpd: 1.38, agility: 0.86, roll: 0.94, stallSpd: 19.2, stallKmh: 300, maxKmh: 2950, spinResist: 0.88,
    nozzleX: 0.70, nozzleY: 0.02, nozzleZ: 3.34,
    gun: { name: '25mm Гиперпушка', short: '25ММ', cd: 0.062, dmg: 0.22, speed: 235, spread: 0.007, heavy: false, heat: 0.0220, cool: 0.36, ohCool: 0.25 },
    bars: { spd: 100, agi: 64, arm: 63, stb: 58 }
  },
  {
    id: 'f22', name: 'F-22A RAPTOR', role: 'СТЕЛС-ИСТРЕБИТЕЛЬ', glyph: 'f22', engines: 2,
    slots: 3, allowed: ['aim9x', 'aim120', 'qaam', 'aam4', 'mk82', 'tls'], defLoadout: ['aim9x', 'aim120', 'mk82'],
    hardpoints: [{ m: [-0.68, -0.25], pos: 'ml', name: 'ЛЕВЫЙ ОТСЕК' }, { m: [0.68, -0.25], pos: 'mr', name: 'ПРАВЫЙ ОТСЕК' }, { m: [0.00, -0.48], pos: 'bc', name: 'ГЛАВНЫЙ ОТСЕК' }],
    desc: 'Двухдвигательный стелс 5-го поколения (3 внутренних отсека). Ставка на воздушный бой и точечные удары.',
    hp: 105, thrust: 1.06, topSpd: 1.06, agility: 1.04, roll: 1.05, stallSpd: 15.2, stallKmh: 240, maxKmh: 1950, spinResist: 1.08,
    nozzleX: 0.48, nozzleY: 0, nozzleZ: 2.7,
    gun: { name: 'M61A2 20mm', short: 'M61', cd: 0.070, dmg: 0.20, speed: 196, spread: 0.007, heavy: false, heat: 0.0195, cool: 0.36, ohCool: 0.25 },
    bars: { spd: 81, agi: 84, arm: 57, stb: 80 }
  },
  {
    id: 'su35', name: 'SU-35S FLANKER', role: 'СВЕРХМАНЁВРЕННЫЙ', glyph: 'su35', engines: 2,
    slots: 4, allowed: ['aim9x', 'qaam', 'aim120', 'aam4', 'agm65', 'fab500', 'rktl', 'tls'], defLoadout: ['qaam', 'aam4', 'fab500', 'tls'],
    hardpoints: [{ m: [-0.72, -0.22], pos: 'tl', name: 'ЛЕВ. ВНУТР. ПИЛОН' }, { m: [0.72, -0.22], pos: 'tr', name: 'ПРАВ. ВНУТР. ПИЛОН' }, { m: [-1.26, -0.72], pos: 'bl', name: 'ЛЕВ. ВНЕШН. ПИЛОН' }, { m: [1.26, -0.72], pos: 'br', name: 'ПРАВ. ВНЕШН. ПИЛОН' }],
    desc: 'Тяжёлый истребитель с ОВТ (4 подвеса): лучший радиус виража, но легко сорвать в штопор на малой скорости.',
    hp: 98, thrust: 1.10, topSpd: 1.08, agility: 1.16, roll: 1.12, stallSpd: 14.5, stallKmh: 230, maxKmh: 1920, spinResist: 0.90,
    nozzleX: 0.56, nozzleY: 0, nozzleZ: 2.75,
    gun: { name: 'ГШ-30-1 30mm', short: 'ГШ30', cd: 0.090, dmg: 0.26, speed: 185, spread: 0.007, heavy: false, heat: 0.0310, cool: 0.32, ohCool: 0.22 },
    bars: { spd: 79, agi: 96, arm: 53, stb: 64 }
  },
  {
    id: 'su57', name: 'SU-57 FELON', role: 'ИСТРЕБИТЕЛЬ 5+ ПОК.', glyph: 'su57', engines: 2,
    slots: 4, allowed: ['aim9x', 'qaam', 'aim120', 'aam4', 'lagm', 'fab500', 'faeb', 'tls'], defLoadout: ['aim120', 'aam4', 'faeb', 'tls'],
    hardpoints: [{ m: [0.00, 0.42], pos: 'tl', name: 'ПЕРЕДН. ОТСЕК' }, { m: [0.00, -0.10], pos: 'tr', name: 'ЗАДНИЙ ОТСЕК' }, { m: [-1.16, -0.62], pos: 'bl', name: 'ЛЕВОЕ КРЫЛО' }, { m: [1.16, -0.62], pos: 'br', name: 'ПРАВОЕ КРЫЛО' }],
    desc: '4 слота универсального вооружения, сверхманёвренность и высокая скорость — охотник на асов и супербоссов.',
    hp: 108, thrust: 1.14, topSpd: 1.15, agility: 1.14, roll: 1.14, stallSpd: 14.4, stallKmh: 230, maxKmh: 2050, spinResist: 0.98,
    nozzleX: 0.60, nozzleY: 0, nozzleZ: 2.75,
    gun: { name: '9-А1-4071К 30mm', short: '30ММ', cd: 0.084, dmg: 0.26, speed: 190, spread: 0.007, heavy: false, heat: 0.0265, cool: 0.34, ohCool: 0.24 },
    bars: { spd: 85, agi: 94, arm: 58, stb: 74 }
  },
  {
    id: 'shinden', name: 'SU-47 BERKUT', role: 'ПРОТОТИП · ОБР. КРЫЛО', glyph: 'shinden', engines: 1,
    slots: 4, allowed: ['aim9x', 'qaam', 'aim120', 'aam4', 'agm65', 'lagm', 'mk82', 'tls'], defLoadout: ['qaam', 'aam4', 'aim120', 'tls'],
    hardpoints: [{ m: [-1.26, 0.14], pos: 'tl', name: 'ЛЕВ. ВНЕШН. КРЫЛО' }, { m: [1.26, 0.14], pos: 'tr', name: 'ПРАВ. ВНЕШН. КРЫЛО' }, { m: [-0.84, -0.18], pos: 'bl', name: 'ЛЕВ. ВНУТР. КРЫЛО' }, { m: [0.84, -0.18], pos: 'br', name: 'ПРАВ. ВНУТР. КРЫЛО' }],
    desc: 'Экспериментальный истребитель с крылом обратной стреловидности и ПГО. Абсолютная манёвренность в БВБ.',
    hp: 106, thrust: 1.18, topSpd: 1.16, agility: 1.24, roll: 1.22, stallSpd: 12.8, stallKmh: 215, maxKmh: 2120, spinResist: 1.18,
    nozzleX: 0, nozzleY: 0, nozzleZ: 2.85,
    gun: { name: '25mm GAU-X', short: 'GAUX', cd: 0.068, dmg: 0.28, speed: 204, spread: 0.006, heavy: false, heat: 0.0195, cool: 0.37, ohCool: 0.26 },
    bars: { spd: 88, agi: 99, arm: 57, stb: 88 }
  },
  {
    id: 'f35', name: 'F-35A LIGHTNING II', role: 'УДАРНЫЙ СТЕЛС', glyph: 'f35', engines: 1,
    slots: 4, allowed: ['aim9x', 'aim120', 'agm65', 'lagm', 'mk82', 'fab500', 'cbu87', 'faeb'], defLoadout: ['aim120', 'agm65', 'fab500', 'faeb'],
    hardpoints: [{ m: [-0.34, 0.10], pos: 'tl', name: 'ЛЕВ. ВНУТР. ОТСЕК' }, { m: [0.34, 0.10], pos: 'tr', name: 'ПРАВ. ВНУТР. ОТСЕК' }, { m: [-0.98, -0.52], pos: 'bl', name: 'ЛЕВОЕ КРЫЛО' }, { m: [0.98, -0.52], pos: 'br', name: 'ПРАВОЕ КРЫЛО' }],
    desc: 'Мощнейший одиночный двигатель F135 и 4 ударных слота под тяжёлые бомбы и высокоточные ракеты.',
    hp: 112, thrust: 1.08, topSpd: 1.02, agility: 0.98, roll: 1.00, stallSpd: 15.2, stallKmh: 240, maxKmh: 1700, spinResist: 1.14,
    nozzleX: 0, nozzleY: 0, nozzleZ: 2.75,
    gun: { name: 'GAU-22 25mm', short: 'GAU22', cd: 0.075, dmg: 0.25, speed: 190, spread: 0.008, heavy: false, heat: 0.0225, cool: 0.34, ohCool: 0.24 },
    bars: { spd: 70, agi: 76, arm: 61, stb: 84 }
  },
  {
    id: 'a10', name: 'A-10C THUNDERBOLT', role: 'ШТУРМОВИК', glyph: 'a10', engines: 2,
    slots: 5, allowed: ['aim9x', 'agm65', 'lagm', 'mk82', 'fab500', 'cbu87', 'faeb', 'rktl'], defLoadout: ['aim9x', 'agm65', 'mk82', 'cbu87', 'faeb'],
    hardpoints: [{ m: [-1.56, 0.18], pos: 'tl', name: 'ЛЕВ. ВНЕШН. ПИЛОН' }, { m: [1.56, 0.18], pos: 'tr', name: 'ПРАВ. ВНЕШН. ПИЛОН' }, { m: [-0.92, 0.10], pos: 'bl', name: 'ЛЕВ. ВНУТР. ПИЛОН' }, { m: [0.92, 0.10], pos: 'br', name: 'ПРАВ. ВНУТР. ПИЛОН' }, { m: [0.00, -0.05], pos: 'bc', name: 'ЦЕНТР. ПИЛОН' }],
    desc: '5 подвесов! Бронированный штурмовик с 30-мм GAU-8, тоннами бомб и минимальной скоростью сваливания.',
    hp: 158, thrust: 0.82, topSpd: 0.78, agility: 0.94, roll: 0.88, stallSpd: 11.8, stallKmh: 195, maxKmh: 706, spinResist: 1.38,
    nozzleX: 0.92, nozzleY: 0.55, nozzleZ: 2.2,
    gun: { name: 'GAU-8 30mm', short: 'GAU8', cd: 0.066, dmg: 0.38, speed: 180, spread: 0.012, heavy: true, heat: 0.0155, cool: 0.30, ohCool: 0.21 },
    bars: { spd: 29, agi: 70, arm: 85, stb: 94 }
  },
  {
    id: 'f117', name: 'F-117A NIGHTHAWK', role: 'СТЕЛС-ШТУРМОВИК', glyph: 'f117', engines: 2,
    slots: 3, allowed: ['aim9x', 'agm65', 'lagm', 'mk82', 'fab500', 'cbu87', 'faeb'], defLoadout: ['agm65', 'fab500', 'faeb'],
    hardpoints: [{ m: [-0.36, -0.10], pos: 'ml', name: 'ЛЕВЫЙ ОТСЕК' }, { m: [0.36, -0.10], pos: 'mr', name: 'ПРАВЫЙ ОТСЕК' }, { m: [0.00, -0.52], pos: 'bc', name: 'ЦЕНТР. ОТСЕК' }],
    desc: 'Гранёный тактический стелс-бомбардировщик: 3 внутренних ударных отсека, высокая устойчивость и точные ночные налёты.',
    hp: 132, thrust: 0.90, topSpd: 0.88, agility: 0.88, roll: 0.92, stallSpd: 13.0, stallKmh: 230, maxKmh: 993, spinResist: 1.30,
    nozzleX: 0.44, nozzleY: 0, nozzleZ: 2.25,
    gun: { name: '20mm Стелс-блок', short: '20ММ', cd: 0.078, dmg: 0.18, speed: 192, spread: 0.009, heavy: false, heat: 0.0280, cool: 0.29, ohCool: 0.21 },
    bars: { spd: 41, agi: 66, arm: 71, stb: 92 }
  },
  {
    id: 'b2', name: 'B-2A SPIRIT', role: 'СТРАТЕГ. БОМБАРДИРОВЩИК', glyph: 'b2', engines: 2,
    slots: 5, allowed: ['aim9x', 'agm65', 'lagm', 'mk82', 'fab500', 'cbu87', 'faeb'], defLoadout: ['mk82', 'fab500', 'cbu87', 'faeb', 'lagm'],
    hardpoints: [{ m: [-0.88, 0.22], pos: 'tl', name: 'ЛЕВ. ПЕРЕДН. ОТСЕК' }, { m: [0.88, 0.22], pos: 'tr', name: 'ПРАВ. ПЕРЕДН. ОТСЕК' }, { m: [-0.56, -0.14], pos: 'bl', name: 'ЛЕВ. БОМБООТСЕК' }, { m: [0.56, -0.14], pos: 'br', name: 'ПРАВ. БОМБООТСЕК' }, { m: [0.00, 0.04], pos: 'bc', name: 'РОТОРНЫЙ ОТСЕК' }],
    desc: 'Летающее крыло: колоссальная живучесть и вместительные внутренние бомбоотсеки под любые бомбы и крылатые ракеты.',
    hp: 185, thrust: 0.88, topSpd: 0.84, agility: 0.74, roll: 0.74, stallSpd: 11.2, stallKmh: 215, maxKmh: 970, spinResist: 1.48,
    nozzleX: 0.95, nozzleY: 0.05, nozzleZ: 1.55,
    gun: { name: '30mm Оборона', short: '30ММ', cd: 0.082, dmg: 0.32, speed: 188, spread: 0.011, heavy: true, heat: 0.0235, cool: 0.31, ohCool: 0.22 },
    bars: { spd: 40, agi: 52, arm: 100, stb: 98 }
  }
];
const AIRCRAFT_BY_ID = {};
for (const a of AIRCRAFT) AIRCRAFT_BY_ID[a.id] = a;

/* ---- Exact Per-Aircraft Main Wing Geometry (Glyph Space, +X Side) for 3D Damage, Smoke, Vortices & MFD Schematic ---- */
const WING_GEO = {
  f16:     { rX: 0.42, rLeadZ: 0.36, rTrailZ: -0.78, tX: 1.40, tLeadZ: -0.45, tTrailZ: -0.82 },
  mirage:  { rX: 0.36, rLeadZ: 0.56, rTrailZ: -1.18, tX: 1.34, tLeadZ: -1.04, tTrailZ: -1.24 },
  gripen:  { rX: 0.36, rLeadZ: 0.32, rTrailZ: -1.18, tX: 1.34, tLeadZ: -0.85, tTrailZ: -1.14 },
  mig31:   { rX: 0.52, rLeadZ: 0.20, rTrailZ: -1.00, tX: 1.34, tLeadZ: -0.75, tTrailZ: -1.05 },
  sr72:    { rX: 0.54, rLeadZ: 0.24, rTrailZ: -1.26, tX: 1.48, tLeadZ: -0.82, tTrailZ: -1.14 },
  f22:     { rX: 0.46, rLeadZ: 0.60, rTrailZ: -0.82, tX: 1.46, tLeadZ: -0.35, tTrailZ: -0.95 },
  su35:    { rX: 0.54, rLeadZ: 0.45, rTrailZ: -0.78, tX: 1.60, tLeadZ: -0.55, tTrailZ: -0.92 },
  su57:    { rX: 0.64, rLeadZ: 0.55, rTrailZ: -0.85, tX: 1.64, tLeadZ: -0.45, tTrailZ: -0.95 },
  shinden: { rX: 0.44, rLeadZ: 0.08, rTrailZ: -0.58, tX: 1.68, tLeadZ:  0.44, tTrailZ:  0.20 },
  f35:     { rX: 0.46, rLeadZ: 0.62, rTrailZ: -0.76, tX: 1.40, tLeadZ: -0.25, tTrailZ: -0.82 },
  a10:     { rX: 0.28, rLeadZ: 0.65, rTrailZ: -0.25, tX: 1.98, tLeadZ:  0.48, tTrailZ: -0.18 },
  f117:    { rX: 0.58, rLeadZ: 0.98, rTrailZ: -0.44, tX: 1.58, tLeadZ: -0.78, tTrailZ: -1.04 },
  b2:      { rX: 0.58, rLeadZ: 0.96, rTrailZ: -0.48, tX: 2.28, tLeadZ: -0.58, tTrailZ: -0.88 }
};
for (const a of AIRCRAFT) a.wingGeo = WING_GEO[a.id] || WING_GEO.f16;

function wingLocalXZ(ac, side, spanFrac, chordFrac, out) {
  const w = (ac && ac.wingGeo) || WING_GEO.f16;
  const s = side >= 0 ? 1 : -1;
  const f = clamp(spanFrac, 0, 1);
  const c = clamp(chordFrac, 0, 1);
  const gx = s * lerp(w.rX, w.tX, f);
  const zl = lerp(w.rLeadZ, w.tLeadZ, f);
  const zt = lerp(w.rTrailZ, w.tTrailZ, f);
  const gz = lerp(zl, zt, c);
  if (out) { out.x = gx; out.z = gz; return out; }
  return { x: gx, z: gz };
}

function isWingSegment(ac, side, x0, z0, x1, z1) {
  const w = (ac && ac.wingGeo) || WING_GEO.f16;
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  const ax = Math.abs(mx);
  if ((mx * side) <= 0 || ax < w.rX * 0.92) return false;
  if (Math.max(Math.abs(x0), Math.abs(x1)) < w.rX * 1.05) return false;
  const f = clamp((ax - w.rX) / Math.max(0.05, w.tX - w.rX), 0, 1);
  const zl = lerp(w.rLeadZ, w.tLeadZ, f);
  const zt = lerp(w.rTrailZ, w.tTrailZ, f);
  return mz >= (zt - 0.16) && mz <= (zl + 0.16);
}


/* ---- 12 Selectable Weapons with Realistic Missile Physics (burnTime, accel, drag, grav, seekerCos, loft, proxR) ---- */
const WEAPONS = [
  // Guided Missiles
  { id: 'aim9x',  name: 'AIM-9X',  cat: 'msl',  guided: true,  title: 'ИК РАКЕТА БЛИЖНЕГО БОЯ',      cd: 2.3, lockTime: 0.65, range: 390, cone: 0.72, maxSpd: 102, turn: 5.4, burnTime: 2.1, maxLife: 6.2, accel: 76, drag: 0.0024, grav: 7.5, turnBleed: 0.20, seekerCos: 0.08,  proxR: 5.5, loft: 0,    dmg: 1.5, splash: 0,  salvo: 1, scale: 1.0,  icon: 'msl',  desc: 'Быстрый ИК-захват (0.65 с), резвый разгонный двигатель (2.1 с) и манёвренность в БВБ.' },
  { id: 'aim120', name: 'AIM-120', cat: 'msl',  guided: true,  title: 'ДАЛЬНЯЯ РАДАРНАЯ РАКЕТА',     cd: 3.6, lockTime: 1.05, range: 650, cone: 0.80, maxSpd: 126, turn: 3.8, burnTime: 3.6, maxLife: 9.5, accel: 64, drag: 0.0014, grav: 6.5, turnBleed: 0.28, seekerCos: 0.26,  proxR: 5.8, loft: 0.14, dmg: 2.5, splash: 0,  salvo: 1, scale: 1.05, icon: 'bvr',  desc: 'Дальний перехват с горкой (лофтом) до 6.5 км, мощный двигатель 3.6 с, 2 урона.' },
  { id: 'qaam',   name: 'QAAM',    cat: 'msl',  guided: true,  title: 'СВЕРХМАНЁВРЕННАЯ РАКЕТА',     cd: 4.2, lockTime: 0.55, range: 360, cone: 0.62, maxSpd: 106, turn: 7.4, burnTime: 2.8, maxLife: 7.4, accel: 82, drag: 0.0022, grav: 6.8, turnBleed: 0.14, seekerCos: -0.25, proxR: 6.2, loft: 0,    dmg: 2.5, splash: 0,  salvo: 1, scale: 1.0,  icon: 'qaam', desc: 'Всеракурсная ГСН и ОВТ: докручивает даже при резких разворотах асов.' },
  { id: 'aam4',   name: '4AAM',    cat: 'msl',  guided: true,  title: 'ЗАЛП 4x ВОЗДУХ-ВОЗДУХ',       cd: 7.2, lockTime: 0.95, range: 540, cone: 0.58, maxSpd: 112, turn: 4.9, burnTime: 3.0, maxLife: 8.2, accel: 70, drag: 0.0018, grav: 7.0, turnBleed: 0.22, seekerCos: 0.15,  proxR: 5.6, loft: 0.08, dmg: 1.5, splash: 0,  salvo: 4, scale: 0.95, icon: 'aam4', desc: 'После захвата запускает до 4 самонаводящихся ракет с лофтом по целям впереди.' },
  { id: 'agm65',  name: 'AGM-65',  cat: 'msl',  guided: true,  title: 'РАКЕТА «ВОЗДУХ-ЗЕМЛЯ»',       cd: 4.4, lockTime: 0.85, range: 560, cone: 0.76, maxSpd: 94,  turn: 4.0, burnTime: 3.2, maxLife: 8.8, accel: 54, drag: 0.0018, grav: 7.2, turnBleed: 0.24, seekerCos: 0.22,  proxR: 6.5, loft: 0.06, dmg: 4, splash: 18, salvo: 1, scale: 1.15, icon: 'agm',  desc: 'Бронебойная ракета по кораблям, ПВО и боссам: 3 урона + осколочный радиус.' },
  { id: 'lagm',   name: 'LAGM',    cat: 'msl',  guided: true,  title: 'ТЯЖЁЛАЯ КРЫЛАТАЯ РАКЕТА',     cd: 6.8, lockTime: 1.15, range: 700, cone: 0.78, maxSpd: 98,  turn: 3.6, burnTime: 4.6, maxLife: 11.2, accel: 48, drag: 0.0012, grav: 6.0, turnBleed: 0.26, seekerCos: 0.25,  proxR: 7.2, loft: 0.18, dmg: 6, splash: 38, salvo: 1, scale: 1.30, icon: 'lagm', desc: 'Дальнобойная крылатая ракета с лофтом, мощной боеголовкой и ударной волной 38 ед.' },
  // Free-fall Bombs (SPACE when selected; CCIP ground impact circle!)
  { id: 'mk82',   name: 'MK-82',   cat: 'bomb', guided: false, title: 'ПАРА ФУГАСНЫХ БОМБ (2x)',     cd: 3.2, radius: 26, dmg: 2, count: 2, cluster: 0, icon: 'bomb',  desc: 'Сброс пары 227-кг авиабомб на [SPACE]. Чёткий круг поражения CCIP на земле.' },
  { id: 'fab500', name: 'FAB-500', cat: 'bomb', guided: false, title: 'ТЯЖЁЛАЯ АВИАБОМБА 500 КГ',    cd: 4.8, radius: 42, dmg: 6, count: 1, cluster: 0, icon: 'fab',   desc: 'Мощная фугасная бомба против эсминцев, баз ПВО и тяжёлых наземных боссов.' },
  { id: 'cbu87',  name: 'CBU-87',  cat: 'bomb', guided: false, title: 'КАССЕТНАЯ БОМБА (6x СУБ.)',   cd: 5.8, radius: 58, dmg: 2, count: 1, cluster: 6, icon: 'cbu',   desc: 'Раскрывается над целью на 6 суббоеприпасов, накрывая обширную площадь (58 ед.).' },
  { id: 'faeb',   name: 'FAEB',    cat: 'bomb', guided: false, title: 'ТЕРМОБАРИЧЕСКАЯ БОМБА',       cd: 8.5, radius: 78, dmg: 9, count: 1, cluster: 0, icon: 'faeb',  desc: 'Объёмно-детонирующий боеприпас: гигантская двойная ударная волна радиусом 78 ед.' },
  // Unguided Barrage & Energy Weapons
  { id: 'rktl',   name: 'RKTL',    cat: 'spec', guided: false, title: 'БЛОК НАР',                    cd: 5.2, radius: 16, dmg: 0.6, count: 8, icon: 'rktl', desc: '' },
  { id: 'tls',    name: 'TLS',     cat: 'spec', guided: false, title: 'ТАКТИЧЕСКИЙ ЛАЗЕР',           cd: 9.0, radius: 0,  dmg: 0.85, dur: 2.1, icon: 'tls',  desc: '' }
];
const WEAPON_BY_ID = {};
for (const w of WEAPONS) {
  WEAPON_BY_ID[w.id] = w;
  if (w.id === 'aim9x')  w.desc = `Быстрый ИК-захват (${w.lockTime} с), резвый разгонный двигатель (${w.burnTime} с) и манёвренность в БВБ.`;
  else if (w.id === 'aim120') w.desc = `Дальний перехват с горкой (лофтом) до ${(w.range / 100).toFixed(1)} км, мощный двигатель ${w.burnTime} с, ${w.dmg} урона.`;
  else if (w.id === 'aam4') {
    w.title = `ЗАЛП ${w.salvo}x ВОЗДУХ-ВОЗДУХ`;
    w.desc  = `После захвата запускает до ${w.salvo} самонаводящихся ракет с лофтом по целям впереди.`;
  } else if (w.id === 'agm65') w.desc = `Бронебойная ракета по кораблям, ПВО и боссам: ${w.dmg} урона + осколочный радиус.`;
  else if (w.id === 'lagm')  w.desc = `Дальнобойная крылатая ракета с лофтом, мощной боеголовкой и ударной волной ${w.splash} ед.`;
  else if (w.id === 'mk82')  w.title = `ПАРА ФУГАСНЫХ БОМБ (${w.count}x)`;
  else if (w.id === 'cbu87') {
    w.title = `КАССЕТНАЯ БОМБА (${w.cluster}x СУБ.)`;
    w.desc  = `Раскрывается над целью на ${w.cluster} суббоеприпасов, накрывая обширную площадь (${w.radius} ед.).`;
  } else if (w.id === 'faeb') w.desc = `Объёмно-детонирующий боеприпас: гигантская двойная ударная волна радиусом ${w.radius} ед.`;
  else if (w.id === 'rktl') {
    w.title = `БЛОК НАР (${w.count}x РАКЕТ)`;
    w.desc  = `Веерный залп из ${w.count} неуправляемых ракет с баллистической дугой — отлично по боссам.`;
  } else if (w.id === 'tls') w.desc = `Непрерывный боевой луч на ${w.dur} с по курсу носа. Режет истребители и броню боссов.`;
}

/* ---- Profile Progression & Tech Unlock Tree (3 Aircraft Branches + 3 Weapon Branches) ---- */
const TECH_TREE = {
  rootAc: { id: 'mirage', cost: 0, req: null },
  acBranches: [
    {
      title: 'ВЕТКА I · ПЕРЕХВАТ И МАНЁВР',
      nodes: [
        { id: 'gripen', cost: 2, req: 'mirage' },
        { id: 'f16',    cost: 4, req: 'gripen' },
        { id: 'mig31',  cost: 6, req: 'f16' },
        { id: 'sr72',   cost: 10, req: 'mig31' }
      ]
    },
    {
      title: 'ВЕТКА II · ГОСПОДСТВО В ВОЗДУХЕ',
      nodes: [
        { id: 'f22',     cost: 4, req: 'mirage' },
        { id: 'su35',    cost: 6, req: 'f22' },
        { id: 'su57',    cost: 8, req: 'su35' },
        { id: 'shinden', cost: 10, req: 'su57' }
      ]
    },
    {
      title: 'ВЕТКА III · УДАРНАЯ И СТЕЛС-АВИАЦИЯ',
      nodes: [
        { id: 'f35',  cost: 4, req: 'mirage' },
        { id: 'a10',  cost: 6, req: 'f35' },
        { id: 'f117', cost: 8, req: 'a10' },
        { id: 'b2',   cost: 10, req: 'f117' }
      ]
    }
  ],
  weapBranches: [
    {
      title: 'РАКЕТЫ «ВОЗДУХ-ВОЗДУХ»',
      nodes: [
        { id: 'aim9x',  cost: 1, req: null },
        { id: 'aim120', cost: 4, req: 'aim9x' },
        { id: 'qaam',   cost: 6, req: 'aim120' },
        { id: 'aam4',   cost: 8, req: 'qaam' }
      ]
    },
    {
      title: 'БОМБОВОЕ ВООРУЖЕНИЕ',
      nodes: [
        { id: 'mk82',   cost: 1, req: null },
        { id: 'fab500', cost: 4, req: 'mk82' },
        { id: 'cbu87',  cost: 6, req: 'fab500' },
        { id: 'faeb',   cost: 8, req: 'cbu87' }
      ]
    },
    {
      title: 'УДАРНЫЕ И СПЕЦСИСТЕМЫ',
      nodes: [
        { id: 'rktl',  cost: 1, req: null },
        { id: 'agm65', cost: 4, req: 'rktl' },
        { id: 'lagm',  cost: 6, req: 'agm65' },
        { id: 'tls',   cost: 8, req: 'lagm' }
      ]
    }
  ]
};
/* ---- Centralized Tuning Bonus Specs (Single source of truth for GAME.getTuningBonuses & UI tags/descriptions!) ---- */
const TUNING_SPECS = {
  armor:        { hpMul: 1.20, armorRes: 0.72 },
  self_seal:    { sysDmgMul: 0.70, repairMul: 1.35 },
  g_suit:       { gTolMul: 1.30 },
  engine:       { thrustMul: 1.20, topSpdMul: 1.16 },
  actuators:    { agiMul: 1.12, rollMul: 1.12, spinMul: 1.15 },
  flares_ext:   { flareMax: 2 },
  seeker:       { lockRateMul: 1.333, lockRangeMul: 1.15 },
  pylon_reload: { weapCdMul: 0.64 },
  gun_cool:     { gunCdMul: 0.84, gunDmgMul: 1.15, gunHeatMul: 0.72, gunCoolMul: 1.35 }
};
const _tPct = v => Math.round(Math.abs(v - 1) * 100);
const _tInv = v => Math.round((1 / v - 1) * 100);
const _tRed = v => Math.round((1 - 1 / v) * 100);
const _TS = TUNING_SPECS;

/* ---- 3 Dedicated Passive Tuning Slots (1-to-1 with Tech Tree branches: 3 mods per slot!) ---- */
const TUNING_SLOTS = [
  { idx: 0, roman: 'I',   cat: 'def', zone: 'ПЛАНЕР',    branch: 'БРОНЯ И ПИЛОТ',      pos: 'ml' },
  { idx: 1, roman: 'II',  cat: 'eng', zone: 'ДВИГАТЕЛЬ', branch: 'ДВИГАТЕЛЬ И МАНЁВР', pos: 'mr' },
  { idx: 2, roman: 'III', cat: 'wpn', zone: 'АВИОНИКА',  branch: 'АВИОНИКА И ОРУЖИЕ',  pos: 'bc' }
];
const TUNING_SLOT_BY_CAT = {};
for (const s of TUNING_SLOTS) TUNING_SLOT_BY_CAT[s.cat] = s;

/* ---- 9 Passive Aircraft Tuning Modifications (3 Dedicated Slots in Hangar × 3 Mods each, sequential unlock) ---- */
const TUNING_MODS = [
  { id: 'armor',        name: 'УСИЛЕННАЯ БРОНЯ',   short: 'БРОНЯ',  tag: `+${_tPct(_TS.armor.hpMul)}% HP`, cat: 'def', icon: 'armor',  cost: 10, req: null,
    desc: `Титановая обшивка планера: увеличивает прочность корпуса (HP) на +${_tPct(_TS.armor.hpMul)}% и снижает риск сбоя узлов.` },
  { id: 'self_seal',    name: 'ДУБЛИР. СИСТЕМ',    short: 'ДУБЛ.',  tag: `−${_tPct(_TS.self_seal.sysDmgMul)}% ШТРАФ / +${_tPct(_TS.self_seal.repairMul)}% РЕМ`, cat: 'def', icon: 'repair', cost: 10, req: 'armor',
    desc: 'Резервные гидролинии и авионика: ослабляет эффекты повреждений узлов и ускоряет стабилизацию в бою.' },
  { id: 'g_suit',       name: 'ППК «ПЕРЕГРУЗКА»',  short: 'ППК',    tag: `+${_tPct(_TS.g_suit.gTolMul)}% СТОЙК. К G`, cat: 'def', icon: 'gsuit',  cost: 10, req: 'self_seal',
    desc: 'Противоперегрузочный костюм нового поколения: дольше держит потерю сознания и быстрее возвращает зрение.' },
  { id: 'engine',       name: 'ФОРСИР. ДВИГАТЕЛЬ', short: 'ДВИГ.',  tag: `+${_tPct(_TS.engine.thrustMul)}% ТЯГА / +${_tPct(_TS.engine.topSpdMul)}% СКР`, cat: 'eng', icon: 'engine', cost: 10, req: null,
    desc: `Доработанная камера форсажа: +${_tPct(_TS.engine.thrustMul)}% к тяге и +${_tPct(_TS.engine.topSpdMul)}% к предельной скорости самолёта.` },
  { id: 'actuators',    name: 'СЕРВОПРИВОДЫ ОВТ',  short: 'ОВТ',    tag: `+${_tPct(_TS.actuators.agiMul)}% МАНЁВР / +${_tPct(_TS.actuators.spinMul)}% ШТ`, cat: 'eng', icon: 'agile',  cost: 10, req: 'engine',
    desc: `Ускоренные приводы рулей: +${_tPct(_TS.actuators.agiMul)}% к манёвренности и крену, +${_tPct(_TS.actuators.spinMul)}% к устойчивости против штопора.` },
  { id: 'flares_ext',   name: 'ДОП. КАССЕТА ЛТЦ',  short: `ЛТЦ×${_TS.flares_ext.flareMax}`, tag: `${_TS.flares_ext.flareMax}x ЗАРЯДА ЛТЦ`, cat: 'eng', icon: 'flares', cost: 10, req: 'actuators',
    desc: 'Дополнительная кассета тепловых ловушек: позволяет применить [X] дважды подряд до перезарядки.' },
  { id: 'seeker',       name: 'БЫСТРАЯ ГСН',       short: 'ГСН',    tag: `−${_tRed(_TS.seeker.lockRateMul)}% ЗАХВАТ / +${_tPct(_TS.seeker.lockRangeMul)}% ДЛ`, cat: 'wpn', icon: 'seeker', cost: 10, req: null,
    desc: `Улучшенная головка самонаведения: −${_tRed(_TS.seeker.lockRateMul)}% времени захвата ракет и +${_tPct(_TS.seeker.lockRangeMul)}% дальности ГСН.` },
  { id: 'pylon_reload', name: 'АВТОМАТ ПОДВЕСОВ',  short: `КД−${_tPct(_TS.pylon_reload.weapCdMul)}%`, tag: `−${_tPct(_TS.pylon_reload.weapCdMul)}% КД ПОДВЕСОВ`, cat: 'wpn', icon: 'reload', cost: 10, req: 'seeker',
    desc: `Ускоренная подготовка пилонов: сокращает перезарядку всех ракет, бомб и спецсистем на ${_tPct(_TS.pylon_reload.weapCdMul)}%.` },
  { id: 'gun_cool',     name: 'ОХЛАЖДЕНИЕ ПУШКИ',  short: 'ПУШКА',  tag: `+${_tInv(_TS.gun_cool.gunCdMul)}% ТЕМП / +${_tPct(_TS.gun_cool.gunDmgMul)}% УРН`, cat: 'wpn', icon: 'guncool', cost: 10, req: 'pylon_reload',
    desc: `Усиленный блок стволов с отводом тепла: +${_tInv(_TS.gun_cool.gunCdMul)}% темп, +${_tPct(_TS.gun_cool.gunDmgMul)}% урон, −${_tPct(_TS.gun_cool.gunHeatMul)}% нагрева и +${_tPct(_TS.gun_cool.gunCoolMul)}% охлаждение пушки.` }
];
const TUNING_BY_ID = {};
for (const m of TUNING_MODS) TUNING_BY_ID[m.id] = m;

TECH_TREE.modBranches = [
  {
    slotIdx: 0, cat: 'def', title: TUNING_SLOTS[0].branch,
    nodes: [
      { id: 'armor',     cost: 10, req: null },
      { id: 'self_seal', cost: 10, req: 'armor' },
      { id: 'g_suit',    cost: 10, req: 'self_seal' }
    ]
  },
  {
    slotIdx: 1, cat: 'eng', title: TUNING_SLOTS[1].branch,
    nodes: [
      { id: 'engine',     cost: 10, req: null },
      { id: 'actuators',  cost: 10, req: 'engine' },
      { id: 'flares_ext', cost: 10, req: 'actuators' }
    ]
  },
  {
    slotIdx: 2, cat: 'wpn', title: TUNING_SLOTS[2].branch,
    nodes: [
      { id: 'seeker',       cost: 10, req: null },
      { id: 'pylon_reload', cost: 10, req: 'seeker' },
      { id: 'gun_cool',     cost: 10, req: 'pylon_reload' }
    ]
  }
];

const AC_NODE = {}, WEAP_NODE = {}, MOD_NODE = {};
if (TECH_TREE.rootAc) AC_NODE[TECH_TREE.rootAc.id] = TECH_TREE.rootAc;
for (const b of TECH_TREE.acBranches)   for (const n of b.nodes) AC_NODE[n.id]   = n;
for (const b of TECH_TREE.weapBranches) for (const n of b.nodes) WEAP_NODE[n.id] = n;
for (const b of TECH_TREE.modBranches)  for (const n of b.nodes) MOD_NODE[n.id]  = n;

const STARTER_AC   = ['mirage'];
const STARTER_WEAP = [];
const START_SP = 1;
const SP_PER_LEVEL = 2;

const PROGRESSION = {
  callsign: '',
  level: 1, xp: 0, sp: START_SP, totalXP: 0,
  unlockedAc: STARTER_AC.slice(),
  unlockedWeap: STARTER_WEAP.slice(),
  unlockedMods: [],
  testMode: false, testBackup: null, tempMode: false,

  sanitizeCallsign(str) {
    return String(str || '')
      .replace(/[^A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі0-9 _\-.]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16);
  },
  get displayName() {
    return this.callsign || 'ПРОФИЛЬ';
  },
  setCallsign(str) {
    this.callsign = this.sanitizeCallsign(str);
    this.save();
    return this.callsign;
  },

  xpForNext(lvl) {
    const l = Math.max(1, lvl || this.level);
    return Math.round(120 + (l - 1) * 75 + Math.pow(l - 1, 1.35) * 20);
  },

  load() {
    try {
      const s = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') || {};
      if (typeof s.callsign === 'string') this.callsign = this.sanitizeCallsign(s.callsign);
      if (typeof s.level === 'number' && s.level >= 1) this.level = Math.floor(s.level);
      if (typeof s.xp === 'number' && s.xp >= 0) this.xp = Math.floor(s.xp);
      if (typeof s.sp === 'number' && s.sp >= 0) this.sp = Math.floor(s.sp);
      if (typeof s.totalXP === 'number' && s.totalXP >= 0) this.totalXP = Math.floor(s.totalXP);
      if (Array.isArray(s.unlockedAc)) {
        const set = new Set(STARTER_AC);
        for (const id of s.unlockedAc) if (AIRCRAFT_BY_ID[id]) set.add(id);
        this.unlockedAc = Array.from(set);
      }
      if (Array.isArray(s.unlockedWeap)) {
        const set = new Set(STARTER_WEAP);
        for (const id of s.unlockedWeap) if (WEAPON_BY_ID[id]) set.add(id);
        // One-time migration from v1 saves: lock old free starter modules unless deeper branch nodes were unlocked
        if ((!s.progVer || s.progVer < 2) && !s.testMode) {
          if (!set.has('aim120')) set.delete('aim9x');
          if (!set.has('fab500')) set.delete('mk82');
          if (!set.has('agm65'))  set.delete('rktl');
        }
        this.unlockedWeap = Array.from(set);
      }
      if (Array.isArray(s.unlockedMods)) {
        const set = new Set();
        for (const id of s.unlockedMods) if (TUNING_BY_ID[id]) set.add(id);
        this.unlockedMods = Array.from(set);
      }
      this.testMode = !!s.testMode;
      this.testBackup = (s.testBackup && typeof s.testBackup === 'object') ? s.testBackup : null;
      if (!s.progVer || s.progVer < 2) this.save();
    } catch (e) {}
  },

  save() {
    if (this.tempMode) return;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        progVer: 2,
        callsign: this.callsign,
        level: this.level, xp: this.xp, sp: this.sp, totalXP: this.totalXP,
        unlockedAc: this.unlockedAc, unlockedWeap: this.unlockedWeap, unlockedMods: this.unlockedMods,
        testMode: this.testMode, testBackup: this.testBackup
      }));
    } catch (e) {}
  },

  isAcUnlocked(id)   { return this.unlockedAc.includes(id); },
  isWeapUnlocked(id) { return this.unlockedWeap.includes(id); },
  isModUnlocked(id)  { return this.unlockedMods.includes(id); },

  // Mystery / fog-of-war visibility: hidden behind '?' until prerequisite neighbor is unlocked
  isAcRevealed(id) {
    if (this.isAcUnlocked(id)) return true;
    const n = AC_NODE[id];
    return !n || !n.req || this.isAcUnlocked(n.req);
  },
  isWeapRevealed(id) {
    if (this.isWeapUnlocked(id)) return true;
    const n = WEAP_NODE[id];
    return !n || !n.req || this.isWeapUnlocked(n.req);
  },
  isModRevealed(id) {
    if (this.isModUnlocked(id)) return true;
    const n = MOD_NODE[id];
    return !n || !n.req || this.isModUnlocked(n.req);
  },

  canUnlockAc(id) {
    const n = AC_NODE[id];
    if (!n || this.isAcUnlocked(id)) return false;
    if (n.req && !this.isAcUnlocked(n.req)) return false;
    return this.sp >= n.cost;
  },

  canUnlockWeap(id) {
    const n = WEAP_NODE[id];
    if (!n || this.isWeapUnlocked(id)) return false;
    if (n.req && !this.isWeapUnlocked(n.req)) return false;
    return this.sp >= n.cost;
  },

  canUnlockMod(id) {
    const n = MOD_NODE[id];
    if (!n || this.isModUnlocked(id)) return false;
    if (n.req && !this.isModUnlocked(n.req)) return false;
    return this.sp >= n.cost;
  },

  unlockAc(id) {
    if (!this.canUnlockAc(id)) return false;
    const n = AC_NODE[id];
    this.sp -= n.cost;
    this.unlockedAc.push(id);
    this.save();
    SFX.unlockNode();
    return true;
  },

  unlockWeap(id) {
    if (!this.canUnlockWeap(id)) return false;
    const n = WEAP_NODE[id];
    this.sp -= n.cost;
    this.unlockedWeap.push(id);
    this.save();
    SFX.unlockNode();
    return true;
  },

  unlockMod(id) {
    if (!this.canUnlockMod(id)) return false;
    const n = MOD_NODE[id];
    this.sp -= n.cost;
    this.unlockedMods.push(id);
    this.save();
    SFX.unlockNode();
    return true;
  },

  respec() {
    // Refund all spent Skill Points while preserving Profile Level & XP!
    const totalEarnedSP = START_SP + (this.level - 1) * SP_PER_LEVEL;
    this.sp = totalEarnedSP;
    this.unlockedAc = STARTER_AC.slice();
    this.unlockedWeap = STARTER_WEAP.slice();
    this.unlockedMods = [];
    this.save();
    SFX.click();
  },

  toggleTestUnlock(curAcId) {
    // F4 toggle: unlocks everything for testing OR restores exact pre-test profile state!
    if (!this.testMode) {
      this.testBackup = {
        level: this.level, xp: this.xp, sp: this.sp, totalXP: this.totalXP,
        unlockedAc: this.unlockedAc.slice(),
        unlockedWeap: this.unlockedWeap.slice(),
        unlockedMods: this.unlockedMods.slice(),
        acId: curAcId || STARTER_AC[0]
      };
      this.testMode = true;
      this.unlockedAc = AIRCRAFT.map(a => a.id);
      this.unlockedWeap = WEAPONS.map(w => w.id);
      this.unlockedMods = TUNING_MODS.map(m => m.id);
      this.level = Math.max(this.level, 25);
      this.sp = Math.max(this.sp, 99);
      this.save();
      SFX.levelUp();
      return { enabled: true, acId: null };
    } else {
      const b = this.testBackup;
      if (b) {
        this.level = Math.max(1, Math.floor(b.level || 1));
        this.xp = Math.max(0, Math.floor(b.xp || 0));
        this.sp = Math.max(0, Math.floor(b.sp != null ? b.sp : START_SP));
        this.totalXP = Math.max(0, Math.floor(b.totalXP || 0));
        this.unlockedAc = Array.isArray(b.unlockedAc) && b.unlockedAc.length ? b.unlockedAc.slice() : STARTER_AC.slice();
        this.unlockedWeap = Array.isArray(b.unlockedWeap) ? b.unlockedWeap.slice() : STARTER_WEAP.slice();
        this.unlockedMods = Array.isArray(b.unlockedMods) ? b.unlockedMods.slice() : [];
      } else {
        this.level = 1; this.xp = 0; this.sp = START_SP; this.totalXP = 0;
        this.unlockedAc = STARTER_AC.slice();
        this.unlockedWeap = STARTER_WEAP.slice();
        this.unlockedMods = [];
      }
      const prevAc = b && b.acId ? b.acId : STARTER_AC[0];
      this.testMode = false;
      this.testBackup = null;
      this.save();
      SFX.click();
      return { enabled: false, acId: prevAc };
    }
  },

  resetAll() {
    this.callsign = this.tempMode ? 'ДЕБАГ (ВРЕМ.)' : '';
    this.level = 1; this.xp = 0; this.sp = START_SP; this.totalXP = 0;
    this.unlockedAc = STARTER_AC.slice();
    this.unlockedWeap = STARTER_WEAP.slice();
    this.unlockedMods = [];
    this.testMode = false;
    this.testBackup = null;
    if (!this.tempMode) {
      try {
        localStorage.removeItem(PROFILE_KEY);
        localStorage.removeItem(HANGAR_KEY);
        localStorage.removeItem(HI_KEY);
      } catch (e) {}
      this.save();
    }
  },

  addXP(amount) {
    if (!amount || amount <= 0) return 0;
    this.xp += amount;
    this.totalXP += amount;
    let gainedLevels = 0;
    while (this.xp >= this.xpForNext(this.level)) {
      this.xp -= this.xpForNext(this.level);
      this.level++;
      this.sp += SP_PER_LEVEL;
      gainedLevels++;
    }
    this.save();
    return gainedLevels;
  }
};

/* ---- Aerodynamic constants & realistic km/h reference calibration ---- */
const AERO_G = 9.8;
const AERO_CRUISE = 32.0;
const AC_REF_MAX = {
  hp:   Math.max(...AIRCRAFT.map(a => a.hp || 100)),
  kmh:  Math.max(...AIRCRAFT.map(a => a.maxKmh || 1650)),
  agi:  Math.max(...AIRCRAFT.map(a => a.agility || 1.0)),
  spin: Math.max(...AIRCRAFT.map(a => a.spinResist || 1.0))
};
for (const a of AIRCRAFT) {
  const baseCd = 8.2 / Math.max(0.75, a.topSpd * a.topSpd * 0.92);
  a.refMaxSpd = Math.min(70.0 * a.topSpd, AERO_CRUISE * Math.sqrt((15.4 + 16.8) * a.thrust / baseCd));
  a.bars = {
    spd: clamp(Math.round(a.maxKmh / AC_REF_MAX.kmh * 100), 8, 100),
    agi: clamp(Math.round(((a.agility - 0.22) / Math.max(0.1, AC_REF_MAX.agi - 0.22)) * 99), 10, 100),
    arm: clamp(Math.round(a.hp / AC_REF_MAX.hp * 100), 10, 100),
    stb: clamp(Math.round((a.spinResist / AC_REF_MAX.spin) * 98), 10, 100)
  };
}

/* ---- Centralized Combat Balance Table (Single source of truth for Game Logic, Encyclopedia & Guide) ---- */
const BALANCE = {
  pts:    { unit: 100, sea: 200, ace: 300, rival: 240, rivalAce: 380, boss: 1500, assist: 50 },
  xp:     { unit: 18,  sea: 32,  ace: 48,  rival: 35,  rivalAce: 58,  boss: 175,  assist: 10 },
  repair: { unit: 3,   boss: 30 },
  bossEveryKills: 16,
  shipHpMul: 2,
  gunArmor: { light: 1.0, heavyTarget: 0.40, heavyGunVsArmor: 0.75 },
  bossHp: {
    superace:   16,
    solg:       20,
    arsenal:    22,
    cruiser:    22,
    stonehenge: 24,
    excalibur:  24,
    landship:   24,
    subcarrier: 24,
    alicorn:    26
  }
};

/* ---- Fleet & Boss Armor Calibration: applies BALANCE.shipHpMul & BALANCE.bossHp to ENEMY_TYPES ---- */
if (typeof ENEMY_TYPES !== 'undefined' && !ENEMY_TYPES._balScaled) {
  Object.defineProperty(ENEMY_TYPES, '_balScaled', { value: true });
  for (const k in ENEMY_TYPES) {
    const ty = ENEMY_TYPES[k];
    if (!ty || typeof ty.hp !== 'number') continue;
    if (ty.boss && BALANCE.bossHp[k] != null) {
      ty.hp = BALANCE.bossHp[k];
    } else if (ty.cls === 'sea' && !ty.boss) {
      ty.hp = Math.round(ty.hp * BALANCE.shipHpMul);
    }
  }
}
