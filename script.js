'use strict';
/* Type Playground. © 2027 Anna Rieder, Lukas Hecht. Workshop Digitale Räume, HGK Basel FHNW. */
/* Koordinaten: Zeichen liegen auf einem Zellraster. x nach rechts, y nach unten,
   y = 0 ist die Oberkante der Versalhöhe. Darüber TOP Reihen (Umlaute), darunter BOTTOM (Komma, Q). */
const $ = id => document.getElementById(id);
const TOP = 2, BOTTOM = 1, CAP = 700, K = 0.5523;
const CHARS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789.,:;!?-+/&()\'"@#'];
const UMLAUT = { Ä: 'A', Ö: 'O', Ü: 'U' };
const STORE = 'type-playground';
/* Fussnote auf dem Ausdruck, Zeile für Zeile. \u00a0 hält Namen zusammen. */
const IMPRINT = ['Type Playground. Workshop Digitale Räume. Open House HGK Basel FHNW', '© 2027 Anna\u00a0Rieder, Lukas\u00a0Hecht'];

/* ---------- Systeme ---------- */
const P = (label, min, max, step, value, unit = '') => ({ label, min, max, step, value, unit });
const grid = () => ({ cols: P('Spalten', 1, 24, 1, 5), rows: P('Reihen', 2, 24, 1, 7), ratio: P('Zellbreite', 10, 500, 5, 100, '%'), slant: P('Neigung', -60, 60, 1, 0, '°') });
const spacing = () => ({ tracking: P('Laufweite', -5, 20, 0.25, 1), mono: { label: 'Mono', value: false } });
const SYSTEMS = {
  module: { name: 'Module', hint: 'Modul wählen und setzen. Nochmals klicken dreht es, nach einer ganzen Runde ist die Zelle leer.',
    params: { ...grid(), gap: P('Abstand', -100, 95, 5, 0, '%'), ...spacing() } },
  line: { name: 'Linien', hint: 'Von Punkt zu Punkt ziehen. Dieselbe Linie nochmals ziehen oder anklicken löscht sie.',
    params: { ...grid(), weight: P('Strichstärke', 5, 300, 5, 50, '%'), caps: { label: 'Runde Enden', value: true }, ...spacing() } },
};
/* Grösse gilt pro Zeichen, Zeilenabstand und Ausrichtung pro Absatz. */
const FORMAT = { size: P('Grösse', 2, 1000, 0.1, 14, 'pt'), leading: P('Zeilenabstand', 0, 1000, 5, 120, '%') };
const ALIGN = ['left', 'center', 'right'];
const LAYOUT_PARAMS = {
  left: P('Rand links', 0, 52, 1, 4, 'mm'), right: P('Rand rechts', 0, 52, 1, 4, 'mm'),
  tab: P('Tabulator', 1, 72, 1, 20, 'mm'), gap: P('Fussabstand', 0, Infinity, 1, 10, 'mm'),
  fixed: { label: 'Feste Länge', value: false }, length: P('Länge', 30, Infinity, 5, 100, 'mm'),
};

/* Druckereinstellung: gehört zum Computer, nicht zum Entwurf */
const printer = { via: 'dialog', narrow: false, cut: true };
try {
  const saved = JSON.parse(localStorage.getItem(STORE + '-printer')) ?? {};
  if (['dialog', 'usb', 'serial'].includes(saved.via)) printer.via = saved.via;
  for (const key of ['narrow', 'cut']) if (typeof saved[key] === 'boolean') printer[key] = saved[key];
} catch { /* Vorgabe behalten */ }

/* Module in einer Einheitszelle, alle gleich gerichtet, damit sich Flächen addieren. */
const k = K / 2;
const SHAPES = [
  { name: 'Quadrat', turns: 1, d: [['M',0,0],['L',1,0],['L',1,1],['L',0,1]] },
  { name: 'Viertelkreis', turns: 4, d: [['M',0,0],['C',K,0,1,1-K,1,1],['L',0,1]] },
  { name: 'Hohlkehle', turns: 4, d: [['M',0,0],['C',0,K,1-K,1,1,1],['L',0,1]] },
  { name: 'Dreieck', turns: 4, d: [['M',0,0],['L',1,1],['L',0,1]] },
  { name: 'Balken', turns: 4, d: [['M',0,.5],['L',1,.5],['L',1,1],['L',0,1]] },
  { name: 'Bogen', turns: 4, d: [['M',0,1],['C',0,1-K*1.2,.5-k,0,.5,0],['C',.5+k,0,1,1-K*1.2,1,1]] },
  { name: 'Kreis', turns: 1, d: [['M',.5,0],['C',.5+k,0,1,.5-k,1,.5],['C',1,.5+k,.5+k,1,.5,1],['C',.5-k,1,0,.5+k,0,.5],['C',0,.5-k,.5-k,0,.5,0]] },
];

/* ---------- Zustand ---------- */
const defaults = params => Object.fromEntries(Object.entries(params).map(([key, p]) => [key, p.value]));
const PLAIN = { size: FORMAT.size.value, leading: FORMAT.leading.value, align: 'left' };
function fresh() {
  const s = { version: 2, name: '', system: 'module', params: {}, glyphs: {}, layout: { text: '', runs: pack([PLAIN]), ...defaults(LAYOUT_PARAMS) } };
  // Relative Masse: xs Spalten, ys Reihen der Versalhöhe, ye die zwei Reihen darüber und die eine darunter
  for (const id in SYSTEMS) { s.params[id] = { ...defaults(SYSTEMS[id].params), xs: [], ys: [], ye: [] }; s.glyphs[id] = {}; }
  return s;
}
/* Formate: im Speicher eines pro Zeichen plus eines fürs Textende, gesichert als Läufe [Anzahl, Grösse, Zeilenabstand, Ausrichtung] */
function pack(list) {
  const runs = [];
  for (const f of list) {
    const r = runs.at(-1);
    if (r && r[1] === f.size && r[2] === f.leading && r[3] === f.align) r[0]++;
    else runs.push([1, f.size, f.leading, f.align]);
  }
  return runs;
}
const unpack = runs => runs.flatMap(([n, size, leading, align]) => Array(n).fill({ size, leading, align }));
let state, format = [], current = 'A', brush = 0, brushTurn = 0, history = [], future = [];

/* Fremde oder alte Dateien auf gültige Werte begrenzen. */
function restore(raw) {
  if (!raw || typeof raw !== 'object' || !raw.glyphs || !raw.params) throw new Error('Keine Projektdatei');
  const s = fresh();
  // Bis Version 1 gab es das System «Pixel»: seine Zellen sind dieselben wie das Modul Quadrat.
  if (raw.glyphs.pixel && (raw.system === 'pixel' || !raw.glyphs.module))
    raw = { ...raw, system: 'module', glyphs: { ...raw.glyphs, module: raw.glyphs.pixel }, params: { ...raw.params, module: raw.params.pixel } };
  const take = (target, source, params) => {
    for (const key in params) {
      const p = params[key], v = source?.[key];
      if (typeof v !== typeof p.value) continue;
      target[key] = typeof v === 'number' ? Math.min(p.max, Math.max(p.min, v)) : v;
    }
  };
  if (typeof raw.name === 'string') s.name = raw.name.slice(0, 30);
  if (Object.hasOwn(SYSTEMS, raw.system)) s.system = raw.system;
  for (const id in SYSTEMS) {
    take(s.params[id], raw.params[id], SYSTEMS[id].params);
    for (const key of ['xs', 'ys', 'ye']) {
      const v = raw.params[id]?.[key];
      if (Array.isArray(v) && v.length <= 24 && v.every(n => n > 0.05 && n < 30)) s.params[id][key] = v;
    }
    const n = id === 'line' ? 4 : 2, max = id === 'module' ? SHAPES.length * 4 : 1;
    for (const ch of CHARS) {
      const cells = Object.entries(raw.glyphs[id]?.[ch] ?? {}).filter(([key, v]) =>
        new RegExp(`^-?\\d{1,2}(,-?\\d{1,2}){${n - 1}}$`).test(key) && Number.isInteger(v) && v >= 1 && v <= max);
      if (cells.length) s.glyphs[id][ch] = Object.fromEntries(cells);
    }
  }
  const l = raw.layout;
  take(s.layout, l, LAYOUT_PARAMS);
  const text = l && !l.runs ? [l.title, l.text, l.foot].filter(v => typeof v === 'string' && v).join('\n') : l?.text;
  if (typeof text === 'string') s.layout.text = text.replace(/\r\n?/g, '\n');
  const n = s.layout.text.length + 1, ok = (v, p) => typeof v === 'number' && v >= p.min && v <= p.max;
  const valid = Array.isArray(l?.runs) && l.runs.every(r => Array.isArray(r) && Number.isInteger(r[0]) && r[0] > 0 && r[0] <= n
    && ok(r[1], FORMAT.size) && ok(r[2], FORMAT.leading) && ALIGN.includes(r[3])) && l.runs.reduce((sum, r) => sum + r[0], 0) === n;
  s.layout.runs = valid ? l.runs : pack(Array(n).fill(PLAIN));
  return s;
}
const params = () => state.params[state.system];
const glyphs = () => state.glyphs[state.system];
let typing = 0;
function remember() { typing = 0; history.push(JSON.stringify(state)); if (history.length > 80) history.shift(); future = []; showHistory(); }
function showHistory() { $('undo').disabled = !history.length; $('redo').disabled = !future.length; }
function persist() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* privater Modus */ } }

/* ---------- Beispielalphabet, 5 × 7, je Spalte ein Byte ---------- */
const BITMAP = {
  A:'7E1111117E',B:'7F49494936',C:'3E41414122',D:'7F4141221C',E:'7F49494941',F:'7F09090901',G:'3E4149497A',H:'7F0808087F',I:'00417F4100',
  J:'2040413F01',K:'7F08142241',L:'7F40404040',M:'7F020C027F',N:'7F0408107F',O:'3E4141413E',P:'7F09090906',Q:'3E4151215E',R:'7F09192946',
  S:'4649494931',T:'01017F0101',U:'3F4040403F',V:'1F2040201F',W:'3F4038403F',X:'6314081463',Y:'0708700807',Z:'6151494543',
  0:'3E5149453E',1:'00427F4000',2:'4261514946',3:'2141454B31',4:'1814127F10',5:'2745454539',6:'3C4A494930',7:'0171090503',8:'3649494936',9:'064949291E',
  '.':'0060600000',',':'0050300000',':':'0036360000',';':'0056360000','!':'00005F0000','?':'0201510906','-':'0808080808','+':'08083E0808',
  '/':'2010080402','&':'3649552250','(':'001C224100',')':'0041221C00',"'":'0005030000','"':'0007000700','@':'324979413E','#':'147F147F14',
};
function example(system) {
  const out = {};
  for (const ch in BITMAP) {
    const on = (x, y) => x >= 0 && x < 5 && y >= 0 && y < 7 && (parseInt(BITMAP[ch].substr(x * 2, 2), 16) >> y) & 1;
    const g = out[ch] = {};
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
      if (system === 'line') {
        if (!on(x, y)) continue;
        let linked = false;
        for (const [dx, dy] of [[1,0],[0,1],[1,1],[-1,1],[-1,0],[0,-1],[-1,-1],[1,-1]]) {
          if (!on(x + dx, y + dy) || (dx && dy && (on(x + dx, y) || on(x, y + dy)))) continue;
          linked = true;
          g[lineKey([x, y], [x + dx, y + dy])] = 1;
        }
        if (!linked) g[lineKey([x, y], [x, y])] = 1;
      } else if (on(x, y)) g[`${x},${y}`] = 1;
      else {
        // Leere Aussenecken zwischen zwei Nachbarn mit einem Viertelkreis schliessen.
        const turn = [[-1, 1], [-1, -1], [1, -1], [1, 1]].findIndex(([dx, dy]) =>
          on(x + dx, y) && on(x, y + dy) && !on(x - dx, y) && !on(x, y - dy) && !on(x + dx, y + dy) && Math.abs(x - 2) > Math.abs(x + dx - 2));
        if (turn >= 0) g[`${x},${y}`] = 5 + turn;
      }
    }
  }
  return out;
}

/* ---------- Geometrie ---------- */
function lineKey(a, b) { return (a[1] < b[1] || (a[1] === b[1] && a[0] <= b[0]) ? [...a, ...b] : [...b, ...a]).join(); }
const inside = (x, y) => x >= 0 && x < params().cols && y >= -TOP && y < params().rows + BOTTOM;

/* Verformtes Raster: Spalten und Reihen dürfen verschieden breit sein, die Summe bleibt gleich.
   Dazu Zellbreite und Neigung. Alles Gezeichnete läuft durch warp(). */
function edges(n, weights) {
  const list = Array.from({ length: n }, (_, i) => weights[i] ?? 1), f = n / list.reduce((a, b) => a + b, 0);
  let at = 0;
  return [0, ...list.map(v => at += v * f)];
}
const bend = (e, v) => { const i = Math.floor(v); return i < 0 || i >= e.length - 1 ? v : e[i] + (e[i + 1] - e[i]) * (v - i); };
function unbend(e, v) {
  if (v < 0 || v >= e.at(-1)) return v;
  const i = e.findLastIndex(x => x <= v);
  return i + (v - e[i]) / (e[i + 1] - e[i]);
}
function warp() {
  const p = params(), ex = edges(p.cols, p.xs), ratio = p.ratio / 100, lean = Math.tan(p.slant * Math.PI / 180);
  // ey beginnt bei 0 = oberste Reihe, die Versalhöhe also bei TOP
  const ey = edges(TOP + p.rows + BOTTOM, [p.ye[0], p.ye[1], ...Array.from({ length: p.rows }, (_, i) => p.ys[i]), p.ye[2]]);
  const x = v => bend(ex, v) * ratio, y = v => bend(ey, v + TOP) - TOP, base = y(p.rows);
  return { ex, ey, x, y, base, lean, at: (u, v) => { const h = y(v); return [x(u) + (base - h) * lean, h]; },
    flat: (px, py) => [(px - (base - py) * lean) / ratio, py],
    back(px, py) { const [u, v] = this.flat(px, py); return [unbend(ex, u), unbend(ey, v + TOP) - TOP]; } };
}
/* Sichtbarer Ausschnitt des ganzen Rasters */
function frame(pad = 0) {
  const p = params(), w = warp(), xs = [0, p.cols].flatMap(x => [-TOP, p.rows + BOTTOM].map(y => w.at(x, y)[0]));
  const left = Math.min(...xs) - pad;
  return `${left} ${-TOP - pad} ${Math.max(...xs) + pad - left} ${p.rows + TOP + BOTTOM + pad * 2}`;
}

/* Sichtbare Teile eines Zeichens. Umlaute entstehen aus dem Grundbuchstaben, bis man sie selbst zeichnet. */
function cells(ch) {
  let g = glyphs()[ch];
  if (!g && UMLAUT[ch] && glyphs()[UMLAUT[ch]]) {
    g = { ...glyphs()[UMLAUT[ch]] };
    const b = extent(cells(UMLAUT[ch]));
    if (b) for (const x of new Set([b[0] + (b[1] - b[0] > 3 ? 1 : 0), b[1] - 1 - (b[1] - b[0] > 3 ? 1 : 0)]))
      g[state.system === 'line' ? lineKey([x, -2], [x, -2]) : `${x},-2`] = 1;
  }
  return Object.entries(g ?? {}).map(([key, v]) => [...key.split(',').map(Number), v])
    .filter(c => inside(c[0], c[1]) && (state.system !== 'line' || inside(c[2], c[3])));
}
function extent(list) {
  if (!list.length) return null;
  const xs = list.flatMap(c => state.system === 'line' ? [c[0], c[2]] : [c[0]]);
  return [Math.min(...xs), Math.max(...xs) + 1];
}
/* Breite in Zellen und Verschiebung nach links. Laufweite ist der Raum zwischen den sichtbaren Kanten. */
function metrics(ch) {
  const p = params(), { x } = warp(), ratio = p.ratio / 100, track = p.tracking * ratio;
  // Bei stark negativer Laufweite liegen Zeichen übereinander, laufen aber nie rückwärts.
  const sized = (shift, width) => { const t = Math.max(track, -width); return { shift, advance: width + t, track: t }; };
  if (ch === ' ') return sized(0, (p.mono ? p.cols : Math.max(1, Math.round(p.cols * 0.4))) * ratio);
  const b = extent(cells(ch));
  if (p.mono || !b) return sized(0, p.cols * ratio);
  const half = p.weight / 200, [from, to] = state.system === 'line' ? [x(b[0] + .5) - half, x(b[1] - .5) + half] : [x(b[0]), x(b[1])];
  return sized(from, to - from);
}
const mapPath = (path, fn) => path.map(([c, ...n]) => { const o = [c]; for (let i = 0; i < n.length; i += 2) o.push(...fn(n[i], n[i + 1])); return o; });

function shapePath(value) {
  let d = SHAPES[(value - 1) >> 2].d;
  for (let i = (value - 1) & 3; i > 0; i--) d = mapPath(d, (x, y) => [1 - y, x]);
  return d;
}
/* Angrenzende Quadrate zu einem sauberen Umriss verschmelzen */
function trace(list) {
  const on = new Set(list.map(c => `${c[0]},${c[1]}`)), from = new Map(), out = [];
  const edge = (x, y, dx, dy) => { const key = `${x},${y}`; from.set(key, [...(from.get(key) ?? []), { x, y, dx, dy }]); };
  for (const [x, y] of list) {
    if (!on.has(`${x},${y - 1}`)) edge(x, y, 1, 0);
    if (!on.has(`${x + 1},${y}`)) edge(x + 1, y, 0, 1);
    if (!on.has(`${x},${y + 1}`)) edge(x + 1, y + 1, -1, 0);
    if (!on.has(`${x - 1},${y}`)) edge(x, y + 1, 0, -1);
  }
  for (const edges of from.values()) while (edges.length) {
    let e = edges.pop(); const start = e, points = [];
    for (;;) {
      const next = from.get(`${e.x + e.dx},${e.y + e.dy}`);
      if (!next.length) { if (start.dx !== e.dx || start.dy !== e.dy) points.unshift([start.x, start.y]); break; }
      const turn = next.findIndex(n => n.dx === -e.dy && n.dy === e.dx);
      const n = next.splice(Math.max(turn, 0), 1)[0];
      if (n.dx !== e.dx || n.dy !== e.dy) points.push([n.x, n.y]);
      e = n;
    }
    out.push(points.map(([x, y], i) => [i ? 'L' : 'M', x, y]));
  }
  return out;
}
function stroke([x1, y1, x2, y2], width, round) {
  const len = Math.hypot(x2 - x1, y2 - y1), r = width / 2;
  const ux = len ? (x2 - x1) / len : 1, uy = len ? (y2 - y1) / len : 0;
  const at = (x, y, u, n) => [x + (ux * u + uy * n) * r, y + (uy * u - ux * n) * r];
  const q = (u, n) => at(x2, y2, u, n), p = (u, n) => at(x1, y1, u, n);
  if (!round) return [['M', ...p(-1, 1)], ['L', ...q(1, 1)], ['L', ...q(1, -1)], ['L', ...p(-1, -1)]];
  return [['M', ...p(0, 1)], ['L', ...q(0, 1)],
    ['C', ...q(K, 1), ...q(1, K), ...q(1, 0)], ['C', ...q(1, -K), ...q(K, -1), ...q(0, -1)], ['L', ...p(0, -1)],
    ['C', ...p(-K, -1), ...p(-1, -K), ...p(-1, 0)], ['C', ...p(-1, K), ...p(-K, 1), ...p(0, 1)]];
}
/* Zeichen → Liste geschlossener Konturen in Zellkoordinaten */
function contours(ch) {
  const list = cells(ch), p = params(), { at } = warp();
  // Linien verformen nur ihre Punkte, der Strich bleibt gleich stark.
  if (state.system === 'line') return list.map(([x1, y1, x2, y2]) => stroke([...at(x1 + .5, y1 + .5), ...at(x2 + .5, y2 + .5)], p.weight / 100, p.caps));
  const s = 1 - p.gap / 100, solid = p.gap ? [] : list.filter(c => c[2] === 1);
  return [...trace(solid), ...list.filter(c => !solid.includes(c)).map(([x, y, v]) =>
    mapPath(shapePath(v), (a, b) => [x + .5 + (a - .5) * s, y + .5 + (b - .5) * s]))].map(path => mapPath(path, at));
}

/* ---------- Kerning ---------- */
/* Weissraum links und rechts eines Zeichens, in Bändern von einer Viertelzelle */
function profile(ch) {
  const w = warp(), m = metrics(ch), right = m.shift + m.advance - m.track, n = (TOP + params().rows + BOTTOM) * 4;
  const out = { left: Array(n).fill(Infinity), right: Array(n).fill(Infinity) };
  const side = ([x1, y1], [x2, y2]) => {
    if (Math.abs(y2 - y1) < 1e-6) return;
    const steps = Math.ceil(Math.abs(y2 - y1) * 8);
    for (let i = 0; i < steps; i++) {
      const t = (i + .5) / steps, y = y1 + (y2 - y1) * t, x = x1 + (x2 - x1) * t - (w.base - y) * w.lean;
      const band = Math.min(n - 1, Math.max(0, Math.floor((y + TOP) * 4)));
      out.left[band] = Math.min(out.left[band], x - m.shift); out.right[band] = Math.min(out.right[band], right - x);
    }
  };
  for (const path of contours(ch)) {
    let at = path[0].slice(1); const first = at;
    for (const [op, ...v] of path.slice(1)) {
      if (op === 'L') { side(at, v); at = v; continue; }
      const from = at;
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, u = 1 - t, q = [0, 1].map(k => u * u * u * from[k] + 3 * u * u * t * v[k] + 3 * u * t * t * v[k + 2] + t * t * t * v[k + 4]);
        side(at, q); at = q;
      }
    }
    side(at, first);
  }
  return out;
}
/* Optischer Ausgleich eines Paars in Zellen: je mehr Weiss zwischen den Formen, desto enger. Ziffern bleiben in Tabellen gleich. */
function kernPair(a, b) {
  const p = params(), w = warp(), unit = p.rows / 7, most = 2 * unit, reach = Math.round(3 * unit);
  const from = Math.floor((w.y(0) + TOP) * 4), to = Math.ceil((w.base + TOP) * 4);
  let white = 0, near = Infinity;
  for (let i = from; i < to; i++) white += Math.min(most, a.right[i] + b.left[i]) / (to - from);
  if (white < .25 * unit) return 0;
  a.right.forEach((v, i) => { for (let j = Math.max(0, i - reach); j <= Math.min(a.right.length - 1, i + reach); j++) near = Math.min(near, v + b.left[j]); });
  return -Math.floor(Math.max(0, Math.min(.6 * white, near + Math.max(0, p.tracking) * .25)) * 4) / 4;
}
/* Merkt sich Profile und Paare, solange sich die Schrift nicht ändert */
function kerning() {
  const shapes = {}, pairs = {}, on = !params().mono, shape = ch => shapes[ch] ??= profile(ch);
  return (a, b) => !on || /[\d\s]/.test(a + b) ? 0 : pairs[a + b] ??= kernPair(shape(a), shape(b));
}
const svgPath = list => list.map(c => c.map(([op, ...n]) => op + n.map(v => +v.toFixed(4)).join(' ')).join('') + 'Z').join('');

/* ---------- Font ---------- */
function buildFont() {
  const p = params(), unit = CAP / p.rows, { base } = warp();
  const toPath = (ch, shift) => {
    const path = new opentype.Path();
    for (const contour of contours(ch)) {
      for (const [op, ...n] of mapPath(contour, (x, y) => [Math.round((x - shift) * unit), Math.round((base - y) * unit)]))
        op === 'M' ? path.moveTo(...n) : op === 'L' ? path.lineTo(...n) : path.curveTo(...n);
      path.close();
    }
    return path;
  };
  const make = (name, code, ch) => {
    const m = metrics(ch);
    return new opentype.Glyph({ name, unicode: code, advanceWidth: Math.round(m.advance * unit), path: toPath(ch, m.shift - m.track / 2) });
  };
  const list = [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: Math.round(p.cols * p.ratio / 100 * unit), path: new opentype.Path() }), make('space', 32, ' ')];
  for (const ch of CHARS) {
    if (!cells(ch).length) continue;
    const code = ch.codePointAt(0), glyph = make('uni' + code.toString(16).toUpperCase().padStart(4, '0'), code, ch);
    if (ch.toLowerCase() !== ch) glyph.addUnicode(ch.toLowerCase().codePointAt(0));
    list.push(glyph);
  }
  const familyName = state.name.trim() || 'Meine Schrift';
  // Der interne PostScript-Name darf nur ASCII enthalten, sonst ist die Datei ungültig.
  const ascii = familyName.replace(/[äöüÄÖÜ]/g, c => c + 'e').normalize('NFD').replace(/[^A-Za-z0-9]/g, '');
  const font = new opentype.Font({ familyName, styleName: 'Regular', postScriptName: `${ascii || 'TypePlayground'}-Regular`, unitsPerEm: 1000,
    ascender: Math.round((base + TOP) * unit), descender: -Math.round((p.rows + BOTTOM - base) * unit), glyphs: list });
  // Der Bauplan reist in der Schrift mit (Tabelle «meta»), so lässt sie sich hier wieder öffnen. Der Text vom Blatt bleibt draussen.
  const { version, name, system, params: all, glyphs: drawn } = state;
  font.metas = { TYPG: JSON.stringify({ version, name, system, params: all, glyphs: drawn }).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) };
  return font;
}
/* Fertige Datei. opentype.js schreibt kein Kerning, darum kommt die Tabelle GPOS hier dazu. */
function fontFile() {
  const drawn = CHARS.filter(ch => cells(ch).length), kern = kerning(), unit = CAP / params().rows, sets = [];
  drawn.forEach((a, i) => {
    // Glyphe 0 ist .notdef, 1 der Wortabstand
    const list = drawn.map((b, n) => [n + 2, Math.round(kern(a, b) * unit)]).filter(v => v[1]);
    if (list.length) sets.push({ glyph: i + 2, list });
  });
  const buffer = buildFont().toArrayBuffer();
  return sets.length ? addTable(buffer, 'GPOS', kernTable(sets)) : buffer;
}
const tagWords = tag => [tag.charCodeAt(0) << 8 | tag.charCodeAt(1), tag.charCodeAt(2) << 8 | tag.charCodeAt(3)];
function kernTable(sets) {
  const n = sets.length, offsets = [], body = [];
  let at = 10 + 2 * n + 4 + 2 * n;
  for (const { list } of sets) { offsets.push(at); body.push(list.length, ...list.flat()); at += 2 + 4 * list.length; }
  const words = [1, 0, 10, 36, 50, // Version, dann Orte von Schriftsystemen, Funktionen, Regeln
    2, ...tagWords('DFLT'), 14, ...tagWords('latn'), 14, 4, 0, 0, 0xffff, 1, 0,
    1, ...tagWords('kern'), 8, 0, 1, 0,
    1, 4, 2, 0, 1, 8,
    1, 10 + 2 * n, 4, 0, n, ...offsets, 1, n, ...sets.map(v => v.glyph), ...body];
  const view = new DataView(new ArrayBuffer(words.length * 2));
  words.forEach((v, i) => view.setUint16(i * 2, v & 0xffff));
  return new Uint8Array(view.buffer);
}
function addTable(buffer, tag, data) {
  const old = new DataView(buffer), tables = [{ tag, data }];
  for (let i = 0; i < old.getUint16(4); i++) {
    const at = 12 + i * 16;
    tables.push({ tag: String.fromCharCode(...new Uint8Array(buffer, at, 4)), data: new Uint8Array(buffer.slice(old.getUint32(at + 8), old.getUint32(at + 8) + old.getUint32(at + 12))) });
  }
  tables.sort((a, b) => a.tag < b.tag ? -1 : 1);
  const n = tables.length, power = Math.floor(Math.log2(n)), pad = v => Math.ceil(v / 4) * 4;
  const out = new Uint8Array(12 + n * 16 + tables.reduce((sum, t) => sum + pad(t.data.length), 0)), view = new DataView(out.buffer);
  const checksum = (from, to) => { let sum = 0; for (let i = from; i < to; i += 4) sum = (sum + view.getUint32(i)) >>> 0; return sum; };
  view.setUint32(0, old.getUint32(0));
  [n, 16 << power, power, n * 16 - (16 << power)].forEach((v, i) => view.setUint16(4 + i * 2, v));
  let at = 12 + n * 16, head = 0;
  tables.forEach((t, i) => {
    out.set(t.data, at);
    if (t.tag === 'head') { head = at; view.setUint32(at + 8, 0); }
    out.set([...t.tag].map(c => c.charCodeAt(0)), 12 + i * 16);
    [checksum(at, at + pad(t.data.length)), at, t.data.length].forEach((v, k) => view.setUint32(16 + i * 16 + k * 4, v));
    at += pad(t.data.length);
  });
  view.setUint32(head + 8, (0xb1b0afba - checksum(0, out.length)) >>> 0);
  return out.buffer;
}
const fileName = () => state.name.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Meine-Schrift';
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- Papier ---------- */
/* Grössen in pt, gedruckt in ganzen Punkten pro Zelle: so bleiben alle Kanten sauber. 8 Punkte = 1 mm. */
const cellPt = () => params().rows / 0.7 * 72 / 203.2;
const toDots = pt => Math.max(1, Math.round(pt / cellPt()));
const toPt = dots => Math.round(dots * cellPt() * 10) / 10;
const helvetica = size => `500 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
const FOOT_SIZE = 12, FOOT_LINE = 14;
/* Noch nicht gezeichnete Zeichen laufen mit den echten Breiten der Helvetica, in Zellen gemessen. */
const ruler = document.createElement('canvas').getContext('2d');
const draftSize = () => params().rows / 0.716;
function draftWidth(text) { ruler.font = helvetica(100); return ruler.measureText(text).width / 100 * draftSize(); }
let view = { lines: [], W: 576, H: 0 };

/* Text in Zeilen setzen. x[i] ist die Position vor dem i-ten Zeichen der Zeile. */
function setText() {
  const l = state.layout, p = params(), text = l.text, W = printer.narrow ? 384 : 576, known = {};
  const right = Math.min(l.right * 8, W - 160), left = Math.min(l.left * 8, W - 160 - right), room = W - left - right, { base } = warp(), kern = kerning();
  const glyph = ch => known[ch] ??= ch === ' ' || (CHARS.includes(ch) && cells(ch).length) ? metrics(ch) : p.mono ? { ...metrics(ch), empty: true, inset: (p.cols * p.ratio / 100 - draftWidth(ch)) / 2 } : { shift: 0, advance: draftWidth(ch), track: 0, empty: true };
  const draft = i => i >= 0 && i < text.length && /\S/.test(text[i]) && parts(text[i]).at(-1).empty;
  const parts = ch => [...ch.toUpperCase()].map(glyph);
  const stopWidth = Math.min(l.tab * 8, room);
  const advance = (i, x) => {
    if (text[i] === '\t') return (Math.floor(x / stopWidth) + 1) * stopWidth - x;
    const d = toDots(format[i].size);
    if (text[i] === ' ' && !p.mono && (draft(i - 1) || draft(i + 1))) return Math.round(draftWidth(' ') * d);
    return parts(text[i]).reduce((w, m) => w + Math.round(m.advance * d), 0);
  };
  const track = i => text[i] === '\t' ? 0 : Math.round(parts(text[i]).at(-1).track * toDots(format[i].size));
  /* Ausgleich vor dem Zeichen i */
  const tighten = i => {
    const a = text[i - 1].toUpperCase().at(-1), b = text[i].toUpperCase()[0];
    if (p.mono || /\s/.test(a + b) || format[i].size !== format[i - 1].size) return 0;
    const drafts = !!glyph(a).empty + !!glyph(b).empty;
    return Math.round((drafts === 2 ? draftWidth(a + b) - draftWidth(a) - draftWidth(b) : drafts ? 0 : kern(a, b)) * toDots(format[i].size));
  };
  const lines = [];
  let y = 24;
  for (let start = 0; start <= text.length;) {
    const stop = text.indexOf('\n', start) < 0 ? text.length : text.indexOf('\n', start);
    let from = start;
    do {
      const x = [0];
      let i = from, chance = 0, cutBlank = false;
      for (; i < stop; i++) {
        const k = i > from ? tighten(i) : 0, w = advance(i, x.at(-1)), blank = text[i] === ' ' || text[i] === '\t';
        if (i > from && x.at(-1) + k + w - track(i) > room) {
          if (!blank) break;
          // Ein Leerzeichen darf über den Rand hängen, jedes weitere und jeder Tab beginnt eine neue Zeile, damit man ihn sieht.
          if (text[i] === '\t' || /[ \t]/.test(text[i - 1])) { cutBlank = true; break; }
        }
        x[x.length - 1] += k;
        x.push(x.at(-1) + w);
        if (blank || text[i] === '-') chance = i + 1;
      }
      const end = i < stop && chance > from && !cutBlank ? chance : i;
      // Leerzeichen am Ende einer umbrochenen Zeile zählen nicht für die Ausrichtung, am Absatzende schon.
      let last = end; while (end < stop && last > from && /[ \t]/.test(text[last - 1])) last--;
      const width = last > from ? x[last - from] - track(last - 1) : 0;
      const f = format[from], shift = left + (f.align === 'left' ? 0 : Math.max(0, Math.round((room - width) / (f.align === 'center' ? 2 : 1))));
      const d = Math.max(...format.slice(from, Math.max(end, from + 1)).map(v => toDots(v.size)));
      const h = Math.max(1, Math.round(p.rows / 0.7 * d * f.leading / 100)), body = (TOP + p.rows + BOTTOM) * d;
      if (!lines.length) y += Math.max(0, Math.round((body - h) / 2)); // Umlaute der ersten Zeile nicht abschneiden
      lines.push({ from, end, x: x.slice(0, end - from + 1).map(v => v + shift), y, h, d, base: y + Math.round((h - body) / 2) + (TOP + base) * d });
      y += h; from = end;
    } while (from < stop);
    start = stop + 1;
  }
  const last = lines.at(-1);
  return { lines, W, left, glyph, end: Math.round(last.base), bottom: Math.ceil(last.base + (p.rows + BOTTOM - base) * last.d) };
}
/* Blatt zusammenstellen. Gezeichnet wird es danach in jeder nötigen Auflösung aus denselben Vektoren. */
function renderPaper() {
  const l = state.layout, text = l.text, { base } = warp(), missing = new Set(), waiting = [], marks = [], paths = {};
  view = setText();
  const { W, left, glyph } = view, foot = [];
  ruler.font = helvetica(FOOT_SIZE);
  for (const line of IMPRINT) {
    foot.push('');
    for (const word of line.split(' ')) {
      const next = foot.at(-1) ? foot.at(-1) + ' ' + word : word;
      if (ruler.measureText(next).width <= W - left - 8) foot[foot.length - 1] = next; else foot.push(word);
    }
  }
  const footHeight = foot.length * FOOT_LINE + 28, needed = Math.max(view.bottom, view.end + l.gap * 8 - 3) + footHeight;
  // Das Papier folgt dem Text. Mit fester Länge bleibt es, wie es ist, und Zeilen, die nicht mehr ganz passen, stehen darunter.
  const H = l.fixed ? l.length * 8 : needed, size = `${W / 8} × ${Math.round(H / 8)} mm`;
  const below = line => line.base + (params().rows + BOTTOM - base) * line.d, first = l.fixed ? view.lines.findIndex(line => below(line) > H - footHeight) : -1, over = first >= 0;
  if (over) {
    const shift = H + 16 - view.lines[first].y;
    for (const line of view.lines.slice(first)) { line.y += shift; line.base += shift; line.out = true; }
  }
  for (const line of view.lines) for (let i = line.from; i < line.end; i++) {
    if (/\s/.test(text[i])) continue;
    const d = toDots(format[i].size);
    let x = line.x[i - line.from];
    for (const ch of text[i].toUpperCase()) {
      const m = glyph(ch);
      if (m.empty) { missing.add(ch); waiting.push({ ch, d, x: x + (m.inset ?? 0) * d, y: line.base }); }
      else marks.push({ ch, d, out: !!line.out, x: Math.round(x - m.shift * d), y: Math.round(line.base - base * d) });
      x += Math.round(m.advance * d);
    }
  }
  for (const { ch } of marks) if (!paths[ch]) { const d = svgPath(contours(ch)); paths[ch] = { d, shape: new Path2D(d) }; }
  Object.assign(view, { H, full: Math.max(H, over ? Math.ceil(below(view.lines.at(-1))) + 24 : 0), over, foot, top: H - footHeight, waiting, marks, paths });
  renderScreen();
  status([size, over && 'Grauer Text liegt ausserhalb und wird nicht gedruckt.', missing.size && `Noch nicht gezeichnet, wird nicht gedruckt: ${[...missing].join(' ')}`].filter(Boolean).join('. ').replace('.. ', '. '));
}
/* s = Bildpunkte pro Druckpunkt. Gezeichnet wird nur der Ausschnitt ab from, damit das Papier beliebig lang sein darf. */
function drawMarks(ctx, s, from, to, outside = false) {
  const { marks, paths } = view, rows = TOP + params().rows + BOTTOM;
  for (const { ch, d, x, y } of marks.filter(m => m.out === outside)) if (y + rows * d >= from && y - TOP * d <= to) {
    ctx.setTransform(s * d, 0, 0, s * d, s * x, s * (y - from)); ctx.fill(paths[ch].shape);
  }
}
function drawSheet(ctx, s, from, to) {
  const { W, H, left, top, foot } = view;
  ctx.setTransform(s, 0, 0, s, 0, -s * from);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W + 1, H); ctx.fillStyle = '#000';
  ctx.font = helvetica(FOOT_SIZE);
  foot.forEach((line, i) => ctx.fillText(line, left, top + 12 + i * FOOT_LINE));
  drawMarks(ctx, s, from, to);
}
function sheetCanvas(s, from = 0, to = view.H) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(view.W * s); canvas.height = Math.max(1, Math.round((to - from) * s));
  drawSheet(canvas.getContext('2d', { willReadFrequently: s === 1 }), s, from, to);
  return canvas;
}
/* Vorschau in der vollen Auflösung des Bildschirms, nur der sichtbare Teil mit etwas Vorrat */
function visibleRows(extra) {
  const box = $('sheet').getBoundingClientRect(), f = view.W / (box.width || view.W);
  const from = Math.min(view.full, Math.max(0, (-box.top - extra) * f)), to = Math.max(from, Math.min(view.full, (innerHeight - box.top + extra) * f));
  return [Math.floor(from), Math.ceil(to)];
}
function renderScreen() {
  $('sheet').style.aspectRatio = `${view.W} / ${view.full}`;
  const s = view.scale = ($('sheet').clientWidth || view.W) * devicePixelRatio / view.W, [from, to] = view.shown = visibleRows(500);
  for (const id of ['paper', 'overlay', 'invert']) {
    const c = $(id);
    c.width = Math.round(view.W * s); c.height = Math.max(1, Math.round((to - from) * s));
    c.style.top = from / view.full * 100 + '%'; c.style.height = (to - from) / view.full * 100 + '%';
  }
  drawSheet($('paper').getContext('2d'), s, from, to);
  renderOverlay();
}
function scrolled() {
  if (!view.shown) return;
  const [from, to] = visibleRows(0);
  if (from < to && (from < view.shown[0] || to > view.shown[1])) renderScreen();
}
/* Für den Bondrucker: nur Schwarz und Weiss, genau ein Bildpunkt pro Druckpunkt */
function bitmap(from, to) {
  const c = sheetCanvas(1, from, to), img = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) img.data[i] = img.data[i] < 128 ? 0 : 255;
  return img.data;
}
/* Für Druckdialog und PDF: Vektoren, scharf in jeder Auflösung */
function sheetSVG() {
  const { W, H, left, top, foot, marks, paths } = view;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:${W / 8}mm;height:${H / 8}mm">`
    + marks.filter(m => !m.out).map(({ ch, d, x, y }) => `<path transform="translate(${x} ${y}) scale(${d})" d="${paths[ch].d}"/>`).join('')
    + foot.map((line, i) => `<text x="${left}" y="${top + 12 + i * FOOT_LINE}">${line}</text>`).join('') + '</svg>';
}
/* Nur am Bildschirm: Platzhalter für fehlende Zeichen, Auswahl, Schreibmarke */
function renderOverlay() {
  const ctx = $('overlay').getContext('2d'), { W, full, scale, shown } = view, { base, lean, y: rowY } = warp(), cap = base - rowY(0), field = $('text');
  const [a, b] = [field.selectionStart, field.selectionEnd];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (view.over) { ctx.fillStyle = '#8c8c8c'; drawMarks(ctx, scale, ...shown, true); } // Text unterhalb des Papiers
  ctx.setTransform(scale, 0, 0, scale, 0, -scale * shown[0]);
  ctx.fillStyle = '#bbb';
  for (const w of view.waiting) { // geneigt wie die eigene Schrift
    ctx.save(); ctx.translate(w.x, w.y); ctx.transform(1, 0, -lean, 1, 0, 0); ctx.font = helvetica(w.d * draftSize()); ctx.fillText(w.ch, 0, 0); ctx.restore();
  }
  if (!state.layout.text && document.activeElement !== field) {
    ctx.font = helvetica(24);
    ctx.fillText('Hier schreiben', view.left, view.lines[0].base);
  }
  // Auswahl kehrt die Farben um: weisse Fläche, die per CSS als Differenz über dem Blatt liegt
  const marker = $('invert').getContext('2d');
  marker.setTransform(1, 0, 0, 1, 0, 0); marker.clearRect(0, 0, marker.canvas.width, marker.canvas.height);
  marker.fillStyle = '#fff';
  const px = v => Math.round(v * scale), row = y => px(y - shown[0]); // ganze Bildpunkte, damit die Zeilen nahtlos anschliessen
  if (a !== b) for (const line of view.lines) {
    if (b <= line.from && line.from !== a || a > line.end || b < line.from) continue;
    const x1 = line.x[Math.max(a, line.from) - line.from], x2 = line.x[Math.min(b, line.end) - line.from];
    const x3 = x2 + (b > line.end && state.layout.text[line.end] === '\n' ? 10 : 0);
    marker.fillRect(px(x1), row(line.y), px(x3) - px(x1), row(line.y + line.h) - row(line.y));
  }
  const at = field.selectionDirection === 'backward' ? a : b, line = lineAt(at), caret = $('caret');
  const d = toDots(format[at > line.from ? at - 1 : at].size), css = { left: line.x[at - line.from] / W * 100 + '%', top: (line.base - (cap + .5) * d) / full * 100 + '%' };
  Object.assign(caret.style, css, { height: (cap + 1) * d / full * 100 + '%' }); Object.assign(field.style, css);
  caret.classList.toggle('on', a === b);
  caret.getAnimations().forEach(v => { v.currentTime = 0; });
}

/* ---------- Auf dem Blatt schreiben ---------- */
const lineAt = i => view.lines.findLast(line => line.from <= i);
function hit(line, x) {
  let best = 0;
  // Am Ende einer umbrochenen Zeile gehört die Position schon zur nächsten.
  const n = line.x.length - (view.lines[view.lines.indexOf(line) + 1]?.from === line.end && line.end > line.from ? 1 : 0);
  for (let i = 0; i < n; i++) if (Math.abs(line.x[i] - x) < Math.abs(line.x[best] - x)) best = i;
  return line.from + best;
}
function mouseIndex(e) {
  const box = $('sheet').getBoundingClientRect(), f = view.W / box.width, y = (e.clientY - box.top) * f;
  return hit(view.lines.find(line => y < line.y + line.h) ?? view.lines.at(-1), (e.clientX - box.left) * f);
}
const mark = (anchor, to) => $('text').setSelectionRange(Math.min(anchor, to), Math.max(anchor, to), to < anchor ? 'backward' : 'forward');
const paragraph = (a, b) => {
  const text = state.layout.text, end = text.indexOf('\n', b);
  return [a ? text.lastIndexOf('\n', a - 1) + 1 : 0, end < 0 ? text.length : end];
};
/* Zeilenabstand und Ausrichtung gelten für ganze Absätze, massgebend ist das erste Zeichen. */
function settle() {
  const text = state.layout.text;
  for (let i = 1; i < format.length; i++) if (text[i - 1] !== '\n') {
    const { leading, align } = format[i - 1];
    if (format[i].leading !== leading || format[i].align !== align) format[i] = { ...format[i], leading, align };
  }
  state.layout.runs = pack(format);
}
function edited() {
  const old = state.layout.text, now = $('text').value;
  if (old === now) return;
  if (Date.now() - typing > 900) remember();
  let head = 0, tail = 0;
  const limit = Math.min($('text').selectionStart, old.length, now.length);
  while (head < limit && old[head] === now[head]) head++;
  while (tail < Math.min(old.length, now.length) - head && old.at(-1 - tail) === now.at(-1 - tail)) tail++;
  const source = head && old[head - 1] !== '\n' ? format[head - 1] : format[head];
  format.splice(head, old.length - tail - head, ...Array(now.length - tail - head).fill(source));
  state.layout.text = now; typing = Date.now();
  settle(); relayout(); follow();
}
/* Das Blatt scrollt mit der Schreibmarke mit */
function follow() { renderOverlay(); $('caret').scrollIntoView({ block: 'nearest' }); }
/* Ohne Auswahl gilt eine Änderung für den Absatz, in dem die Schreibmarke steht. */
function applyFormat(change, whole = false) {
  let a = $('text').selectionStart, b = $('text').selectionEnd;
  if (whole || a === b) [a, b] = paragraph(a, b);
  if (a === b || b === state.layout.text.length || whole) b++;
  for (let i = a; i < b; i++) format[i] = { ...format[i], ...change };
  settle(); relayout();
}
function relayout() { persist(); renderPaper(); showFormat(); }
/* Bei einer blossen Schreibmarke zählt das Zeichen davor, wie beim Tippen. */
function selectedFormats() {
  const { selectionStart: a, selectionEnd: b } = $('text');
  if (a !== b) return format.slice(a, b);
  return [format[a && state.layout.text[a - 1] !== '\n' ? a - 1 : a]];
}
const formatValue = (key, f) => key === 'size' ? toPt(toDots(f.size)) : f[key];
function showFormat() {
  const list = selectedFormats();
  for (const input of $('format').querySelectorAll('input')) {
    if (input === document.activeElement) continue;
    const values = new Set(list.map(f => formatValue(input.name, f)));
    input.value = values.size === 1 ? [...values][0] : ''; input.placeholder = '–';
  }
  for (const btn of document.querySelectorAll('[data-align]')) btn.setAttribute('aria-pressed', list.every(f => f.align === btn.dataset.align));
}
function insert(text) { $('text').setRangeText(text, $('text').selectionStart, $('text').selectionEnd, 'end'); edited(); }

$('tab').onclick = () => { $('text').focus(); insert('\t'); }; // Handytastaturen haben keine Tabtaste
let wishX = null;
$('text').oninput = edited;
$('text').onfocus = $('text').onblur = () => renderOverlay();
document.addEventListener('selectionchange', () => { if (document.activeElement === $('text')) { renderOverlay(); showFormat(); } });
$('text').onkeydown = e => {
  if (e.key === 'Escape') return $('text').blur();
  // Selbst einsetzen, sonst macht macOS aus zwei Leerzeichen einen Punkt
  if (e.key === ' ' && !e.isComposing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); return insert(' '); }
  if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); return insert('\t'); }
  const f = $('text'), back = f.selectionDirection === 'backward';
  const to = back ? f.selectionStart : f.selectionEnd, anchor = e.shiftKey ? (back ? f.selectionEnd : f.selectionStart) : null;
  const line = lineAt(to), n = view.lines.indexOf(line), all = state.layout.text.length;
  let next = null;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const down = e.key === 'ArrowDown', target = view.lines[n + (down ? 1 : -1)];
    const x = wishX ??= line.x[to - line.from];
    next = e.metaKey || !target ? (down ? all : 0) : hit(target, x);
  } else {
    wishX = null;
    if (e.key === 'Home' || (e.metaKey && e.key === 'ArrowLeft')) next = e.ctrlKey ? 0 : line.from;
    if (e.key === 'End' || (e.metaKey && e.key === 'ArrowRight')) next = e.ctrlKey ? all : hit(line, 1e6);
  }
  if (next === null) return;
  e.preventDefault(); mark(anchor ?? next, next); follow();
};
$('sheet').onmousedown = e => {
  if (e.button) return;
  e.preventDefault(); wishX = null;
  const field = $('text'), i = mouseIndex(e), text = state.layout.text;
  const anchor = e.shiftKey ? (field.selectionDirection === 'backward' ? field.selectionEnd : field.selectionStart) : i;
  field.focus({ preventScroll: true });
  if (e.detail === 2) {
    let a = i, b = i;
    while (a && /\S/.test(text[a - 1])) a--;
    while (b < text.length && /\S/.test(text[b])) b++;
    return mark(a, b);
  }
  if (e.detail > 2) return mark(...paragraph(i, i));
  mark(anchor, i);
  const move = ev => mark(anchor, mouseIndex(ev));
  addEventListener('mousemove', move);
  addEventListener('mouseup', () => removeEventListener('mousemove', move), { once: true });
};
for (const btn of document.querySelectorAll('[data-align]')) btn.onclick = () => { remember(); applyFormat({ align: btn.dataset.align }, true); $('text').focus(); };

/* ---------- Drucken ---------- */
/* ESC/POS: Bild in Streifen als Raster (GS v 0) */
function escpos() {
  const { W, H } = view, row = W / 8, out = [0x1b, 0x40];
  for (let top = 0; top < H; top += 128) {
    const h = Math.min(128, H - top), data = bitmap(top, top + h);
    out.push(0x1d, 0x76, 0x30, 0, row & 255, row >> 8, h & 255, h >> 8);
    for (let y = 0; y < h; y++) for (let bx = 0; bx < row; bx++) {
      let byte = 0;
      for (let b = 0; b < 8; b++) if (data[(y * W + bx * 8 + b) * 4] === 0) byte |= 128 >> b;
      out.push(byte);
    }
  }
  out.push(0x1b, 0x64, 4);
  if (printer.cut) out.push(0x1d, 0x56, 0x42, 0);
  return new Uint8Array(out);
}
async function printUSB() {
  const known = (await navigator.usb.getDevices())[0];
  const device = known ?? await navigator.usb.requestDevice({ filters: [{ classCode: 7 }] });
  await device.open();
  try {
    if (!device.configuration) await device.selectConfiguration(1);
    for (const face of device.configuration.interfaces) for (const alt of face.alternates) {
      const end = alt.endpoints.find(e => e.direction === 'out' && e.type === 'bulk');
      if (alt.interfaceClass !== 7 || !end) continue;
      await device.claimInterface(face.interfaceNumber);
      if (alt.alternateSetting) await device.selectAlternateInterface(face.interfaceNumber, alt.alternateSetting);
      const bytes = escpos();
      for (let i = 0; i < bytes.length; i += 4096) await device.transferOut(end.endpointNumber, bytes.slice(i, i + 4096));
      return;
    }
    throw new Error('kein Druckeranschluss am Gerät gefunden');
  } finally { await device.close(); }
}
async function printSerial() {
  const port = (await navigator.serial.getPorts())[0] ?? await navigator.serial.requestPort();
  await port.open({ baudRate: 9600 });
  try { const w = port.writable.getWriter(); await w.write(escpos()); await w.close(); } finally { await port.close(); }
}
async function direct(api, run) {
  if (!navigator[api]) return status('Direktdruck braucht Chrome oder Edge. Wähle unter «Drucker einrichten» den Druckdialog.');
  status('Sende an Drucker …');
  try { await run(); status('An den Drucker gesendet.'); }
  catch (e) { status(e.name === 'NotFoundError' ? 'Kein Drucker ausgewählt.' : `Druck nicht möglich: ${e.message}. Wähle unter «Drucker einrichten» den Druckdialog.`); }
}
function printDialog() {
  $('print-image').innerHTML = sheetSVG();
  let page = $('page-size');
  if (!page) { page = document.createElement('style'); page.id = 'page-size'; document.head.append(page); }
  page.textContent = `@page { size:${printer.narrow ? 58 : 80}mm ${Math.ceil(view.H / 8) + 6}mm; margin:0 }`;
  window.print();
}

/* ---------- Oberfläche ---------- */
function status(text) { $('status').textContent = text; }
function indexList(box, items, active, pick) {
  box.replaceChildren(...Object.entries(items).map(([id, name]) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.setAttribute('aria-pressed', id === active); b.onclick = () => pick(id);
    return b;
  }));
}
/* Beschriftetes Feld. Zahlen gelten schon beim Tippen, beim Verlassen werden sie auf den erlaubten Bereich gesetzt. */
function field(key, p, get, set) {
  const label = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input');
  label.className = 'param'; name.textContent = p.label; input.name = key; label.append(name, input);
  if (typeof p.value === 'boolean') {
    input.type = 'checkbox'; input.checked = get();
    input.onchange = () => { remember(); set(input.checked); };
    return label;
  }
  const unit = document.createElement('span'), value = document.createElement('span'); unit.textContent = p.unit;
  value.className = 'value'; value.append(input, unit); label.append(value);
  Object.assign(input, { type: 'number', min: p.min, max: p.max, step: p.step, value: get(), title: p.max < Infinity ? `${p.min} bis ${p.max} ${p.unit}` : `ab ${p.min} ${p.unit}` });
  if (p.max === Infinity) input.removeAttribute('max');
  const round = v => +(Math.round(v / p.step) * p.step).toFixed(2);
  let started = false;
  const use = v => { if (!started) { remember(); started = true; } set(v); };
  input.oninput = () => { const v = input.valueAsNumber; if (v >= p.min && v <= p.max) use(round(v)); };
  input.onchange = () => {
    const v = input.valueAsNumber;
    if (v < p.min || v > p.max) use(Math.min(p.max, Math.max(p.min, v)));
    started = false; input.value = get();
  };
  // Halten und nach links oder rechts ziehen ändert den Wert, ein einfacher Klick öffnet das Feld zum Tippen.
  label.classList.add('scrub');
  const pixels = key === 'size' ? 6 : Math.min(12, Math.max(2, 240 / ((p.max - p.min) / p.step)));
  let pull = null, pulled = false;
  label.onmousedown = e => { if (document.activeElement !== input) e.preventDefault(); };
  label.onpointerdown = e => {
    pulled = false;
    if (e.button || document.activeElement === input) return;
    if (document.activeElement.matches('input')) document.activeElement.blur();
    pull = { x: e.clientX, from: get(), steps: 0 }; label.setPointerCapture(e.pointerId);
  };
  label.onpointermove = e => {
    if (!pull) return;
    const steps = Math.trunc((e.clientX - pull.x) / pixels);
    if (steps === pull.steps) return;
    pull.steps = steps; pulled = true;
    const v = key === 'size' ? toPt(Math.max(1, toDots(pull.from) + steps)) : round(pull.from + steps * p.step);
    use(Math.min(p.max, Math.max(p.min, v))); input.value = get();
  };
  label.onpointerup = label.onpointercancel = () => { if (pull) { pull = null; started = false; } };
  label.onclick = e => { if (pulled) e.preventDefault(); else input.focus(); };
  input.onfocus = () => input.select();
  input.onkeydown = e => {
    if (e.key === 'Enter' && input.closest('.output')) { e.preventDefault(); input.blur(); $('text').focus(); }
    // Grösse springt mit den Pfeiltasten zur nächsten druckbaren Stufe
    if (key === 'size' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const v = toPt(Math.max(1, toDots(input.valueAsNumber || p.value) + (e.key === 'ArrowUp' ? 1 : -1)));
      if (v >= p.min && v <= p.max) { remember(); set(v); input.value = v; }
    }
  };
  return label;
}
function paramList(box, defs, values, change) {
  box.replaceChildren(...Object.entries(defs).map(([key, p]) => field(key, p, () => values[key], v => { values[key] = v; change(); })));
}
function showLength() { document.querySelector('[name=length]').closest('label').hidden = !state.layout.fixed; }
function formatList() {
  $('format').replaceChildren(...Object.entries(FORMAT).map(([key, p]) => {
    return field(key, p, () => formatValue(key, selectedFormats()[0]), v => applyFormat({ [key]: v }, key === 'leading'));
  }));
}
function drawModules() {
  $('modules-box').hidden = state.system !== 'module';
  $('modules').replaceChildren(...[...SHAPES.map((s, i) => i), -1].map(i => {
    const b = document.createElement('button');
    b.title = i < 0 ? 'Radierer' : SHAPES[i].name; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', brush === i);
    b.innerHTML = `<svg viewBox="-.5 -.5 2 2"><path d="${i < 0 ? 'M0 0L1 1M1 0L0 1' : svgPath([shapePath(i * 4 + 1 + (SHAPES[i].turns > 1 ? brushTurn : 0))])}"${i < 0 ? ' stroke="currentColor" stroke-width=".06"' : ''}/></svg>`;
    b.onclick = () => { if (brush === i) brushTurn = (brushTurn + 1) % 4; else brush = i; drawModules(); };
    return b;
  }));
}
function drawEditor() {
  const p = params(), w = warp(), svg = $('editor'), bending = $('bend').checked;
  const box = frame(.05).split(' ');
  svg.setAttribute('viewBox', box.join(' ')); svg.style.setProperty('--ratio', box[2] / box[3]);
  const path = (...points) => 'M' + points.map(q => w.at(...q).map(v => +v.toFixed(4)).join(' ')).join('L');
  let d = '', dots = '';
  for (let x = 0; x <= p.cols; x++) d += path([x, -TOP], [x, p.rows + BOTTOM]);
  for (let y = -TOP; y <= p.rows + BOTTOM; y++) d += path([0, y], [p.cols, y]);
  if (state.system === 'line') {
    for (let y = -TOP; y < p.rows + BOTTOM; y++) for (let x = 0; x < p.cols; x++) { const [cx, cy] = w.at(x + .5, y + .5); dots += `<circle cx="${cx}" cy="${cy}" r=".05" fill="#8c8c8c"/>`; }
    if (!bending) d = '';
  }
  const ghost = $('ghost').checked ? `<text x="${w.x(p.cols) / 2}" y="${w.base}" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial" font-weight="500" font-size="${(w.base - w.y(0)) / .716}" fill="#333"></text>` : '';
  svg.innerHTML = `${ghost}<path d="${d}" stroke="#333" vector-effect="non-scaling-stroke" fill="none"/>
    <path d="${path([0, 0], [p.cols, 0]) + path([0, p.rows], [p.cols, p.rows])}" stroke="#8c8c8c" vector-effect="non-scaling-stroke"/>
    <path d="${svgPath(contours(current))}" fill="${bending ? '#777' : '#fff'}"/>${dots}${bending ? `<path d="${d}" stroke="#aaa" vector-effect="non-scaling-stroke" fill="none"/><path id="hot" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/>` : ''}`;
  if (ghost) svg.querySelector('text').textContent = current;
  $('current').textContent = current;
  $('clear').disabled = !glyphs()[current];
  $('even').hidden = !p.xs.length && !p.ys.length && !p.ye.length;
  if (!bending) svg.style.cursor = '';
}
function thumb(b) {
  b.querySelector('svg').setAttribute('viewBox', frame());
  b.querySelector('path').setAttribute('d', svgPath(contours(b.dataset.ch)));
  b.setAttribute('aria-pressed', b.dataset.ch === current);
}
let paperFrame = 0;
function changed(all = true) {
  drawEditor();
  for (const b of $('glyphs').children) if (all || b.dataset.ch === current || UMLAUT[b.dataset.ch] === current) thumb(b);
  cancelAnimationFrame(paperFrame); paperFrame = requestAnimationFrame(() => { renderPaper(); showFormat(); });
  persist();
}
function select(ch) { current = ch; for (const b of $('glyphs').children) b.setAttribute('aria-pressed', b.dataset.ch === ch); drawEditor(); }
function drawAll() {
  $('name').value = state.name;
  format = unpack(state.layout.runs);
  if ($('text').value !== state.layout.text) $('text').value = state.layout.text;
  const pickSystem = id => { state.system = id; drawAll(); };
  indexList($('systems'), Object.fromEntries(Object.entries(SYSTEMS).map(([id, s]) => [id, s.name])), state.system, pickSystem);
  $('hint').textContent = SYSTEMS[state.system].hint + (matchMedia('(pointer:coarse)').matches ? ' Mit zwei Fingern scrollen.' : '');
  paramList($('params'), SYSTEMS[state.system].params, params(), changed);
  formatList();
  paramList($('layout-params'), LAYOUT_PARAMS, state.layout, () => { showLength(); relayout(); });
  showLength();
  drawModules();
  changed();
}

/* ---------- Zeichnen ---------- */
function own() { return glyphs()[current] ??= Object.fromEntries(cells(current).map(c => [c.slice(0, -1).join(), c.at(-1)])); }
function put(key, value) {
  const g = own();
  if (value) g[key] = value; else delete g[key];
  if (!Object.keys(g).length) delete glyphs()[current];
  changed(false);
}
let drag = null;
function locate(e, bent = false) {
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform($('editor').getScreenCTM().inverse());
  return bent ? warp().flat(pt.x, pt.y) : warp().back(pt.x, pt.y);
}
/* Rasterlinie unter dem Zeiger: jede ausser dem äusseren Rahmen lässt sich verschieben, auch Versalhöhe und Grundlinie. */
function gridLine(e) {
  const w = warp(), [x, y] = locate(e, true), rows = w.ey.length - 1;
  if (x < 0 || x > params().cols || y < -TOP || y > rows - TOP) return null;
  const list = [['xs', w.ex, x], ['ys', w.ey, y + TOP]].flatMap(([key, line, v]) => line.slice(1, -1).map((at, i) => ({ key, i: i + 1, far: Math.abs(at - v) })));
  const best = list.sort((a, b) => a.far - b.far)[0];
  return best && best.far < .35 ? best : null;
}
function showLine(line) {
  const p = params(), w = warp(), ends = !line ? [] : line.key === 'xs' ? [[line.i, -TOP], [line.i, p.rows + BOTTOM]] : [[0, line.i - TOP], [p.cols, line.i - TOP]];
  $('hot')?.setAttribute('d', ends.map((q, i) => (i ? 'L' : 'M') + w.at(...q).join(' ')).join(''));
  $('editor').style.cursor = { xs: 'col-resize', ys: 'row-resize' }[line?.key] ?? 'default';
}
function moveLine(line, e) {
  const p = params(), { key, i } = line, list = warp()[key === 'xs' ? 'ex' : 'ey'], v = key === 'xs' ? locate(e, true)[0] : locate(e, true)[1] + TOP;
  list[i] = Math.min(list[i + 1] - .2, Math.max(list[i - 1] + .2, Math.round(v * 20) / 20));
  const sizes = list.slice(1).map((at, n) => +(at - list[n]).toFixed(4));
  if (key === 'xs') p.xs = [...sizes, ...p.xs.slice(p.cols)];
  else { p.ys = [...sizes.slice(TOP, TOP + p.rows), ...p.ys.slice(p.rows)]; p.ye = [sizes[0], sizes[1], sizes.at(-1)]; }
  changed(); showLine(line);
}
const near = ([x, y]) => { const c = [Math.floor(x), Math.floor(y)]; return inside(...c) && Math.hypot(x - c[0] - .5, y - c[1] - .5) < .36 ? c : null; };
$('editor').onpointerdown = e => {
  if (e.button) return;
  if ($('bend').checked) {
    const line = gridLine(e);
    if (line) { remember(); drag = { line }; e.currentTarget.setPointerCapture(e.pointerId); }
    return;
  }
  const pos = locate(e), cell = pos.map(Math.floor), key = cell.join();
  if (state.system === 'line') {
    const point = near(pos);
    if (point) { drag = { last: point, moved: false }; }
    else {
      const hit = cells(current).find(([x1, y1, x2, y2]) => {
        const dx = x2 - x1, dy = y2 - y1, px = pos[0] - .5 - x1, py = pos[1] - .5 - y1;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(px - t * dx, py - t * dy) < Math.max(.15, params().weight / 200);
      });
      if (hit) { remember(); put(hit.slice(0, 4).join(), 0); }
      return;
    }
  } else {
    if (!inside(...cell)) return;
    remember();
    const old = cells(current).find(c => c[0] === cell[0] && c[1] === cell[1])?.[2];
    let value = 0;
    if (brush >= 0) {
      const turns = SHAPES[brush].turns, start = turns > 1 ? brushTurn : 0;
      value = brush * 4 + 1 + start;
      if (old && (old - 1) >> 2 === brush) {
        const next = (((old - 1) & 3) + 1) % 4;
        value = turns === 1 || next === start ? 0 : brush * 4 + 1 + next;
      }
    }
    drag = { value, last: key, pos };
    put(key, value);
  }
  e.currentTarget.setPointerCapture(e.pointerId);
};
$('editor').onpointermove = e => {
  if ($('bend').checked) {
    if (drag?.line) return moveLine(drag.line, e);
    showLine(gridLine(e));
    return;
  }
  if (!drag) return;
  const pos = locate(e);
  if (state.system === 'line') {
    const point = near(pos);
    if (!point || point.join() === drag.last.join()) return;
    if (!drag.moved) remember();
    const key = lineKey(drag.last, point);
    put(key, cells(current).some(c => c.slice(0, 4).join() === key) ? 0 : 1);
    drag = { last: point, moved: true };
  } else {
    // Zwischenschritte, damit schnelles Ziehen keine Zellen überspringt
    const steps = Math.max(1, Math.ceil(Math.hypot(pos[0] - drag.pos[0], pos[1] - drag.pos[1]) * 4));
    for (let i = 1; i <= steps; i++) {
      const cell = pos.map((v, n) => Math.floor(drag.pos[n] + (v - drag.pos[n]) * i / steps)), key = cell.join();
      if (key === drag.last || !inside(...cell)) continue;
      drag.last = key; put(key, drag.value);
    }
    drag.pos = pos;
  }
};
$('editor').onpointerup = () => {
  if (drag?.last && state.system === 'line' && !drag.moved) {
    const key = lineKey(drag.last, drag.last);
    remember(); put(key, cells(current).some(c => c.slice(0, 4).join() === key) ? 0 : 1);
  }
  drag = null;
};
$('editor').onpointercancel = () => { drag = null; };

/* Handy: ein Finger zeichnet, zwei Finger scrollen. Was der erste Finger schon gesetzt hat, wird zurückgenommen. */
const fingers = new Map();
let panning = false, before = null;
$('editor').addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  if (!fingers.size) before = history.at(-1);
  fingers.set(e.pointerId, e.clientY);
  if (fingers.size < 2) return;
  e.stopImmediatePropagation(); e.currentTarget.setPointerCapture(e.pointerId);
  if (!panning && history.at(-1) !== before) { state = JSON.parse(history.pop()); showHistory(); drawAll(); }
  panning = true; drag = null;
}, true);
$('editor').addEventListener('pointermove', e => {
  if (!panning || !fingers.has(e.pointerId)) return;
  e.stopImmediatePropagation();
  scrollBy(0, (fingers.get(e.pointerId) - e.clientY) / fingers.size); fingers.set(e.pointerId, e.clientY);
}, true);
for (const type of ['pointerup', 'pointercancel']) $('editor').addEventListener(type, e => {
  fingers.delete(e.pointerId);
  if (panning) e.stopImmediatePropagation();
  if (!fingers.size) panning = false;
}, true);
/* Auf schmalen Geräten stehen die Module direkt über der Zeichenfläche */
const narrow = matchMedia('(max-width:720px)'), home = $('modules-box').nextElementSibling;
function placeModules() { narrow.matches ? $('editor').before($('modules-box')) : home.before($('modules-box')); }
narrow.addEventListener('change', placeModules); placeModules();

/* ---------- Aktionen ---------- */
function travel(from, to) {
  if (!from.length) return;
  const old = state.layout.text;
  to.push(JSON.stringify(state)); state = JSON.parse(from.pop()); typing = 0;
  showHistory(); drawAll();
  // Schreibmarke dorthin, wo sich der Text geändert hat
  const now = state.layout.text;
  let tail = 0;
  while (tail < Math.min(old.length, now.length) && old.at(-1 - tail) === now.at(-1 - tail)) tail++;
  if (old !== now) mark(now.length - tail, now.length - tail);
}
const undo = () => travel(history, future), redo = () => travel(future, history);
$('undo').onclick = undo;
$('redo').onclick = redo;
/* Zeichen kopieren und einfügen */
let clip = null;
function copyGlyph() {
  const list = cells(current);
  if (!list.length) return status(`${current} ist noch leer.`);
  clip = { ch: current, system: state.system, list }; $('paste').disabled = false; status(`${current} kopiert.`);
}
function pasteGlyph() {
  if (!clip) return status('Noch kein Zeichen kopiert.');
  if (clip.system !== state.system) return status('Zeichen lassen sich nur im selben System einfügen.');
  // Beim Einfügen in Ä, Ö, Ü bleiben die Punkte stehen, ausser das kopierte Zeichen bringt eigene mit.
  const above = c => c[1] < 0, dots = UMLAUT[current] && !clip.list.some(above) ? cells(current).filter(above) : [];
  remember();
  glyphs()[current] = Object.fromEntries([...clip.list, ...dots].map(c => [c.slice(0, -1).join(), c.at(-1)]));
  changed(false);
}
$('copy').onclick = copyGlyph;
$('paste').onclick = pasteGlyph;
const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Strg+';
for (const [id, letter] of [['copy', 'C'], ['paste', 'V'], ['undo', 'Z']]) $(id).title = modifier + letter;
$('redo').title = modifier === '⌘' ? '⇧⌘Z' : 'Strg+Y';
$('clear').onclick = () => { remember(); delete glyphs()[current]; changed(false); };
$('clear-all').onclick = () => { remember(); state.glyphs[state.system] = {}; changed(); };
$('example').onclick = () => { remember(); state.glyphs[state.system] = example(state.system); Object.assign(params(), { cols: 5, rows: 7 }); drawAll(); };
addEventListener('scroll', scrolled, true);
new ResizeObserver(() => { if (view.marks) renderScreen(); }).observe($('sheet'));
$('ghost').onchange = $('bend').onchange = drawEditor;
$('even').onclick = () => { remember(); Object.assign(params(), { xs: [], ys: [], ye: [] }); changed(); };
$('new').onclick = () => { $('confirm').returnValue = ''; $('confirm').showModal(); };
$('confirm').onclose = () => { if ($('confirm').returnValue === 'yes') { remember(); state = fresh(); current = 'A'; drawAll(); } };
$('confirm-save').onclick = () => $('save').click();
$('about').onclick = () => $('imprint').showModal();
for (const box of document.querySelectorAll('dialog')) box.addEventListener('click', e => {
  const r = box.getBoundingClientRect();
  if (e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) box.close('');
});
$('name').oninput = e => { state.name = e.target.value; persist(); };
$('font').onclick = () => {
  if (!CHARS.some(ch => cells(ch).length)) return status('Zeichne zuerst mindestens ein Zeichen.');
  download(new Blob([fontFile()], { type: 'font/otf' }), fileName() + '.otf');
};
$('save').onclick = () => download(new Blob([JSON.stringify(state)], { type: 'application/json' }), fileName() + '.json');
$('open').onclick = () => $('file').click();
/* Gesicherter Entwurf (.json) oder hier exportierte Schrift (.otf). Mit einer Schrift bleibt das Blatt, wie es ist. */
async function openFile(file) {
  if (!file) return;
  let next;
  try {
    if (/\.(otf|ttf)$/i.test(file.name)) {
      const plan = opentype.parse(await file.arrayBuffer()).metas?.TYPG;
      if (!plan) return status('Diese Schrift enthält keinen Bauplan. Nur Schriften aus dem Type Playground lassen sich öffnen.');
      next = restore({ ...JSON.parse(plan), layout: state.layout });
    } else next = restore(JSON.parse(await file.text()));
  } catch { return status('Diese Datei lässt sich nicht öffnen.'); }
  remember(); state = next; drawAll();
}
$('file').onchange = e => { const file = e.target.files[0]; e.target.value = ''; openFile(file); };
addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { if (e.dataTransfer.files.length) { e.preventDefault(); openFile(e.dataTransfer.files[0]); } });
$('print').onclick = () => printer.via === 'usb' ? direct('usb', printUSB) : printer.via === 'serial' ? direct('serial', printSerial) : printDialog();
function showPrinter() {
  for (const b of $('printer').querySelectorAll('[data-set]')) b.setAttribute('aria-pressed', String(printer[b.dataset.set]) === b.dataset.value);
  $('cut-line').hidden = printer.via === 'dialog'; // beim Druckdialog entscheidet der Druckertreiber
}
$('setup').onclick = () => { showPrinter(); $('printer').showModal(); };
for (const b of $('printer').querySelectorAll('[data-set]')) b.onclick = () => {
  const { set, value } = b.dataset;
  printer[set] = set === 'via' ? value : value === 'true';
  try { localStorage.setItem(STORE + '-printer', JSON.stringify(printer)); } catch { /* privater Modus */ }
  showPrinter(); renderPaper();
};
$('png').onclick = () => sheetCanvas(Math.min(4, 65000 / view.H, Math.sqrt(2.6e8 / view.W / view.H))).toBlob(b => download(b, fileName() + '.png'));
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  // Mac mit Cmd, Windows mit Ctrl. AltGr meldet sich als Ctrl+Alt und gehört zu Zeichen wie @ und #.
  const command = (e.metaKey || e.ctrlKey) && !e.altKey, letter = e.key.toLowerCase();
  if (command && e.target !== $('name') && (letter === 'z' || (letter === 'y' && e.ctrlKey))) { e.preventDefault(); return e.shiftKey || letter === 'y' ? redo() : undo(); }
  if (e.target.matches('input:not([type=checkbox]), textarea')) return;
  if (command && !e.shiftKey && letter === 'c') { e.preventDefault(); return copyGlyph(); }
  if (command && !e.shiftKey && letter === 'v') { e.preventDefault(); return pasteGlyph(); }
  if (command) return;
  const ch = e.key.toUpperCase();
  if (CHARS.includes(ch)) { e.preventDefault(); select(ch); }
});

/* ---------- Start ---------- */
$('glyphs').replaceChildren(...CHARS.map(ch => {
  const b = document.createElement('button');
  b.dataset.ch = ch; b.innerHTML = '<span></span><svg><path/></svg>'; b.firstChild.textContent = ch; b.onclick = () => select(ch);
  return b;
}));
try { state = restore(JSON.parse(localStorage.getItem(STORE))); } catch { state = fresh(); }
showHistory();
drawAll();
