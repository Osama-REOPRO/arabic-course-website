import './styles.css';
import 'katex/dist/katex.min.css';
import { categories, pages } from 'virtual:content';

// Nav order, left to right. The first entry is also the landing page.
const CATEGORIES = ['explanations', 'vocabulary', 'exercises', 'grammar', 'other'];
const HOME_CATEGORY = 'explanations';

const CATEGORY_LABELS = {
  explanations: 'Erklärungen',
  vocabulary: 'Vokabeln',
  exercises: 'Übungen',
  grammar: 'Grammatik-Referenz',
  other: 'Sonstiges',
};

// Optional intro text shown under a category's list title.
// `linkText` inside `text` becomes a link to `linkHash`.
const CATEGORY_INTROS = {
  grammar: {
    text: 'Das sind kompakte Referenzblätter zum schnellen Nachschlagen – nur die Regeln, ohne lange Erklärungen. Die vollständigen Erklärungen findest du unter Erklärungen.',
    linkText: 'Erklärungen',
    linkHash: '#/explanations',
  },
};

const UI = {
  brand: 'Arabisch-Kurs',
  download: 'Als PDF',
  downloadTitle: 'Diese Seite als PDF speichern',
  font: 'Schriftart',
  fontSans: 'Serifenlos',
  fontSerif: 'Serif',
  fontArabic: 'Arabisch optimiert',
  size: 'Textgröße',
  spacing: 'Zeilenabstand',
  width: 'Seitenbreite',
  theme: 'Design',
  light: 'Hell',
  dark: 'Dunkel',
  reset: 'Zurücksetzen',
  solutions: 'Lösungen',
  solutionsShow: 'Lösungen anzeigen',
  solutionsHide: 'Lösungen ausblenden',
  solutionsCollapse: 'Zur Seite schieben',
  emptyCategory: 'Hier sind noch keine Seiten.',
  script: 'Schrift',
  scriptBoth: 'Beides',
  scriptLatin: 'Lateinisch',
  scriptArabic: 'Arabisch',
};

// --- persisted settings ------------------------------------------------------
const DEFAULT_SETTINGS = { font: 'sans', size: 18, spacing: 1.65, width: 760, theme: 'light', solutions: false };
const FONT_STACKS = {
  sans: "system-ui, 'Segoe UI', Roboto, Helvetica, Arial, 'Noto Sans Arabic', 'Segoe UI Arabic', sans-serif",
  serif: "Georgia, Cambria, 'Times New Roman', 'Noto Naskh Arabic', 'Amiri', serif",
  arabic: "'Noto Naskh Arabic', 'Amiri', 'Geeza Pro', 'Al Bayan', 'Segoe UI Arabic', 'Times New Roman', serif",
};

let settings = { ...DEFAULT_SETTINGS, ...load('settings', {}) };
let solutionsCollapsed = true; // solutions panel starts pushed to the side; opening it lasts for this visit only
let solutionsCleanup = null;

// --- elements ----------------------------------------------------------------
const el = {
  brand: document.getElementById('brand'),
  categories: document.getElementById('categories'),
  downloadBtn: document.getElementById('downloadBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  menuBtn: document.getElementById('menuBtn'),
  menuLabel: document.getElementById('menuLabel'),
  settingsPanel: document.getElementById('settingsPanel'),
  app: document.getElementById('app'),
};

// --- init ----------------------------------------------------------------------
applySettings();
el.brand.textContent = UI.brand;
el.downloadBtn.textContent = UI.download;
el.downloadBtn.title = UI.downloadTitle;
el.settingsBtn.addEventListener('click', toggleSettings);
el.downloadBtn.addEventListener('click', () => window.print());
el.menuBtn.addEventListener('click', () => setMenuOpen(!document.documentElement.classList.contains('nav-open')));
window.addEventListener('hashchange', render);
document.addEventListener('click', (e) => {
  // phone menu: close when tapping outside of it
  if (!el.categories.contains(e.target) && !el.menuBtn.contains(e.target)) setMenuOpen(false);
  if (!el.settingsPanel.hidden && !el.settingsPanel.contains(e.target) && e.target !== el.settingsBtn) {
    el.settingsPanel.hidden = true;
  }
});
render();

// --- rendering -----------------------------------------------------------------
function render() {
  const route = parseHash();
  renderCategories(route);

  if (route.view === 'note') {
    renderNote(route);
    el.downloadBtn.hidden = false;
  } else {
    renderList(route.category);
    el.downloadBtn.hidden = true;
  }
  scrollToTarget(route);
}

// A link to a heading (#/category/note/heading) scrolls to that heading,
// every other link starts at the top of the page.
function scrollToTarget(route) {
  const target = route.view === 'note' && route.heading ? document.getElementById(route.heading) : null;
  if (!target) {
    window.scrollTo(0, 0);
    return;
  }
  // wait one frame, so the new page is laid out before we measure it
  requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
}

// Phone menu (only visible on narrow screens, see .menu-btn in styles.css).
function setMenuOpen(open) {
  document.documentElement.classList.toggle('nav-open', open);
  el.menuBtn.setAttribute('aria-expanded', String(open));
}

function renderCategories(route) {
  setMenuOpen(false);
  el.menuLabel.textContent = CATEGORY_LABELS[route.category] || UI.brand;
  el.categories.innerHTML = '';
  for (const cat of CATEGORIES) {
    const a = document.createElement('a');
    a.href = `#/${cat}`;
    a.textContent = CATEGORY_LABELS[cat];
    a.className = 'category-link';
    if (route.category === cat) a.classList.add('active');
    a.addEventListener('click', () => setMenuOpen(false));
    el.categories.appendChild(a);
  }
}

function renderList(category) {
  if (solutionsCleanup) { solutionsCleanup(); solutionsCleanup = null; }
  const items = categories[category] || [];
  const wrap = document.createElement('div');
  wrap.className = 'list-view';

  const h = document.createElement('h1');
  h.className = 'list-title';
  h.textContent = CATEGORY_LABELS[category];
  wrap.appendChild(h);

  const intro = CATEGORY_INTROS[category];
  if (intro) {
    const p = document.createElement('p');
    p.className = 'list-intro';
    // link the LAST occurrence of linkText (earlier ones are part of the prose)
    const i = intro.linkText ? intro.text.lastIndexOf(intro.linkText) : -1;
    if (i === -1) {
      p.textContent = intro.text;
    } else {
      p.append(intro.text.slice(0, i));
      const a = document.createElement('a');
      a.href = intro.linkHash;
      a.textContent = intro.linkText;
      p.appendChild(a);
      p.append(intro.text.slice(i + intro.linkText.length));
    }
    wrap.appendChild(p);
  }

  if (!items.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = UI.emptyCategory;
    wrap.appendChild(p);
  } else {
    const ul = document.createElement('ul');
    ul.className = 'page-list';
    for (const item of items) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `#/${category}/${item.slug}`;
      a.className = 'page-link';
      const title = document.createElement('span');
      title.className = 'page-link-title';
      title.textContent = item.title;
      a.appendChild(title);
      if (item.lesson) {
        const meta = document.createElement('span');
        meta.className = 'page-link-lesson';
        meta.textContent = item.lesson;
        a.appendChild(meta);
      }
      li.appendChild(a);
      ul.appendChild(li);
    }
    wrap.appendChild(ul);
  }
  swap(wrap);
}

function renderNote(route) {
  const page = pages[route.slug];
  if (!page) {
    renderList(HOME_CATEGORY);
    return;
  }
  const article = document.createElement('article');
  article.className = 'note';

  const meta = document.createElement('div');
  meta.className = 'note-meta';
  meta.textContent = [CATEGORY_LABELS[page.category], page.lesson].filter(Boolean).join(' · ');
  article.appendChild(meta);

  const body = document.createElement('div');
  body.className = 'note-body';
  body.innerHTML = page.html;
  buildSolutionsPanel(article, body);
  // Pages that mark transliteration (.lat) and Arabic script (.ar) get a
  // script switch: both / Latin only / Arabic only (remembered per viewer).
  if (body.querySelector('.lat, .ar')) article.appendChild(makeScriptToggle(article));
  article.appendChild(body);
  markArabicLines(article);
  swap(article);
}

function makeScriptToggle(article) {
  const modes = [['both', UI.scriptBoth], ['lat', UI.scriptLatin], ['ar', UI.scriptArabic]];
  let current = load('script', 'both');
  if (!modes.some(([m]) => m === current)) current = 'both';
  const wrap = document.createElement('div');
  wrap.className = 'script-toggle';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', UI.script);
  const buttons = [];
  const apply = (mode) => {
    article.dataset.script = mode;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  };
  for (const [mode, label] of modes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = mode;
    b.textContent = label;
    b.addEventListener('click', () => { save('script', mode); apply(mode); });
    buttons.push(b);
    wrap.appendChild(b);
  }
  apply(current);
  return wrap;
}

// Solutions panel ----------------------------------------------------------
// Every "Lösung" heading and what follows it (up to the next heading of the
// same or a higher level) is taken out of the page and put into a side panel,
// under the title of its exercise. The panel only exists while solutions are
// turned on in the settings panel; it can be collapsed to the side, and it
// follows the exercise you are looking at, so the page itself never moves.

function buildSolutionsPanel(article, body) {
  if (solutionsCleanup) { solutionsCleanup(); solutionsCleanup = null; }
  const all = [...body.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  const solHeads = all.filter((h) => /^\s*Lösung\b/.test(h.textContent));
  if (!solHeads.length) return;
  const topLevel = Math.min(...all.filter((h) => !solHeads.includes(h)).map((h) => Number(h.tagName[1])), 6);

  const panel = document.createElement('aside');
  panel.className = 'solutions-panel';
  panel.setAttribute('aria-label', UI.solutions);
  const head = document.createElement('div');
  head.className = 'sol-head';
  const title = document.createElement('span');
  title.textContent = UI.solutions;
  const collapse = document.createElement('button');
  collapse.type = 'button';
  collapse.className = 'sol-collapse';
  collapse.title = UI.solutionsCollapse;
  collapse.textContent = '»';
  head.append(title, collapse);
  const list = document.createElement('div');
  list.className = 'sol-list';
  panel.append(head, list);

  const tab = document.createElement('button');
  tab.type = 'button';
  tab.className = 'sol-tab';
  tab.textContent = '« ' + UI.solutions;

  const entries = [];
  for (const h of solHeads) {
    const level = Number(h.tagName[1]);
    // the exercise this solution belongs to: the closest heading above it at the page's top level
    const idx = all.indexOf(h);
    let anchor = null;
    for (let i = idx - 1; i >= 0; i--) {
      const lv = Number(all[i].tagName[1]);
      if (!solHeads.includes(all[i]) && lv <= Math.max(topLevel, 1) + 0 && lv < level) { anchor = all[i]; break; }
    }
    if (!anchor) for (let i = idx - 1; i >= 0; i--) if (Number(all[i].tagName[1]) < level) { anchor = all[i]; break; }
    const entry = document.createElement('section');
    entry.className = 'sol-entry';
    const et = document.createElement('div');
    et.className = 'sol-entry-title';
    et.textContent = anchor ? anchor.textContent.trim() : UI.solutions;
    entry.appendChild(et);
    // move the heading's following nodes (not the heading itself) into the entry
    let node = h.nextSibling;
    while (node) {
      if (/^H[1-6]$/.test(node.nodeName) && Number(node.nodeName[1]) <= level) break;
      const next = node.nextSibling;
      entry.appendChild(node);
      node = next;
    }
    h.remove();
    list.appendChild(entry);
    entries.push({ entry, anchor });
  }
  article.append(panel, tab);

  const setCollapsed = (v) => {
    solutionsCollapsed = v;
    document.documentElement.classList.toggle('sol-collapsed', v);
  };
  collapse.addEventListener('click', () => setCollapsed(true));
  tab.addEventListener('click', () => setCollapsed(false));
  setCollapsed(solutionsCollapsed);
  document.documentElement.classList.add('has-solutions');

  // follow the exercise in view
  let active = null;
  let ticking = false;
  const sync = () => {
    ticking = false;
    const line = window.innerHeight * 0.35;
    let current = entries[0];
    for (const e of entries) {
      if (e.anchor && e.anchor.getBoundingClientRect().top <= line) current = e;
    }
    if (current === active) return;
    if (active) active.entry.classList.remove('active');
    active = current;
    active.entry.classList.add('active');
    list.scrollTo({ top: active.entry.offsetTop - list.offsetTop, behavior: 'smooth' });
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  requestAnimationFrame(sync);
  solutionsCleanup = () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    document.documentElement.classList.remove('has-solutions');
  };
}

// List items that are only Arabic script (the Arabic line under each Latin
// line) get no bullet: Safari draws their markers far off to the side.
function markArabicLines(body) {
  for (const li of body.querySelectorAll('li')) {
    const own = [...li.childNodes].filter((n) => n.nodeType === 3 || !/^(UL|OL)$/.test(n.nodeName))
      .map((n) => n.textContent).join('');
    if (/[\u0600-\u06FF]/.test(own) && !/[A-Za-z]/.test(own)) li.classList.add('ar-line');
  }
}

function swap(node) {
  el.app.replaceChildren(node);
}

// --- settings --------------------------------------------------------------
function applySettings() {
  const root = document.documentElement;
  root.style.setProperty('--reading-font', FONT_STACKS[settings.font] || FONT_STACKS.sans);
  root.style.setProperty('--reading-size', settings.size + 'px');
  root.style.setProperty('--reading-lh', settings.spacing);
  root.style.setProperty('--reading-width', settings.width + 'px');
  root.dataset.theme = settings.theme;
  root.dataset.solutions = settings.solutions ? 'shown' : 'hidden';
}

function toggleSettings() {
  if (el.settingsPanel.hidden) {
    buildSettingsPanel();
    el.settingsPanel.hidden = false;
  } else {
    el.settingsPanel.hidden = true;
  }
}

function buildSettingsPanel() {
  el.settingsPanel.innerHTML = '';
  const panel = el.settingsPanel;

  panel.appendChild(makeSelect(UI.font, settings.font, [
    ['sans', UI.fontSans], ['serif', UI.fontSerif], ['arabic', UI.fontArabic],
  ], (v) => { settings.font = v; commit(); }));

  panel.appendChild(makeRange(UI.size, settings.size, 14, 26, 1, (v) => { settings.size = v; commit(); }, (v) => v + 'px'));
  panel.appendChild(makeRange(UI.spacing, settings.spacing, 1.2, 2.2, 0.05, (v) => { settings.spacing = v; commit(); }, (v) => v.toFixed(2)));
  panel.appendChild(makeRange(UI.width, settings.width, 560, 1000, 20, (v) => { settings.width = v; commit(); }, (v) => v + 'px'));

  panel.appendChild(makeSelect(UI.theme, settings.theme, [
    ['light', UI.light], ['dark', UI.dark],
  ], (v) => { settings.theme = v; commit(); }));

  const sol = document.createElement('button');
  sol.type = 'button';
  sol.className = 'reset-btn solutions-btn';
  sol.setAttribute('aria-pressed', String(settings.solutions));
  sol.textContent = settings.solutions ? UI.solutionsHide : UI.solutionsShow;
  sol.addEventListener('click', () => {
    settings.solutions = !settings.solutions;
    sol.setAttribute('aria-pressed', String(settings.solutions));
    sol.textContent = settings.solutions ? UI.solutionsHide : UI.solutionsShow;
    commit();
  });
  panel.appendChild(makeField(UI.solutions, sol));

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'reset-btn';
  reset.textContent = UI.reset;
  reset.addEventListener('click', () => {
    settings = { ...DEFAULT_SETTINGS };
    commit();
    buildSettingsPanel();
  });
  panel.appendChild(reset);

  function commit() {
    applySettings();
    save('settings', settings);
  }
}

function makeField(label, control) {
  const row = document.createElement('label');
  row.className = 'field';
  const span = document.createElement('span');
  span.className = 'field-label';
  span.textContent = label;
  row.appendChild(span);
  row.appendChild(control);
  return row;
}

function makeSelect(label, value, options, onChange) {
  const select = document.createElement('select');
  for (const [val, text] of options) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = text;
    if (val === value) opt.selected = true;
    select.appendChild(opt);
  }
  select.addEventListener('change', () => onChange(select.value));
  return makeField(label, select);
}

function makeRange(label, value, min, max, step, onChange, fmt) {
  const container = document.createElement('div');
  container.className = 'range-wrap';
  const input = document.createElement('input');
  input.type = 'range';
  input.min = min; input.max = max; input.step = step; input.value = value;
  const out = document.createElement('span');
  out.className = 'range-value';
  out.textContent = fmt(value);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    out.textContent = fmt(v);
    onChange(v);
  });
  container.appendChild(input);
  container.appendChild(out);
  return makeField(label, container);
}

// --- routing & storage -----------------------------------------------------
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean).map(decodeURIComponent);
  const category = CATEGORIES.includes(parts[0]) ? parts[0] : null;
  if (!category) return { view: 'list', category: HOME_CATEGORY };
  if (parts.length === 1) return { view: 'list', category };
  return { view: 'note', category, slug: parts[1], heading: parts[2] || null };
}

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage errors (private mode etc.) */
  }
}
