// Sample data and small helpers shared by the three mockups, so they differ only in design.
// Throwaway code: the app itself uses the libraries in docs/TECH_STACK.md.

const TODAY = '2026-12-18';
const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const OPEN = STAGES.slice(0, 4);
const PROB = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };
const FILL = { New: '#06D6A0', Qualified: '#FFC145', Proposal: '#F78C6B', Negotiation: '#118AB2', Won: '#073B4C', Lost: '#CDD8DB' };
const INK = { New: '#073B4C', Qualified: '#073B4C', Proposal: '#073B4C', Negotiation: '#FFFFFF', Won: '#FFFFFF', Lost: '#073B4C' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------- data ----------
const ORGS = [
  ['Harbor & Pine Hotels', 'Dana Whitlock'], ['Bright Fern Grocers', 'Marcus Oyelaran'], ['Redwood County Libraries', 'Ines Carvalho'],
  ['Solace Spa', 'Priya Raman'], ['Copperline Brewing', 'Theo Lindqvist'], ['Greywater Marine', 'Ruth Abara'],
  ['Summit Row Gyms', 'Caleb Ortiz'], ['Quillstone Books', 'Hannah Voss'], ['Juniper Court Homes', 'Samir Haddad'],
  ['Ashgrove Schools', 'Lena Park'], ['Marlowe Freight', 'Owen Tierney'], ['Tidewell Dental', 'Grace Mbeki'],
  ['Kestrel Outdoor', 'Yuki Tanabe'], ['Larkspur Living', 'Paul Deveraux'], ['Oakhurst Medical', 'Amara Singh'],
  ['Halden Architects', 'Nils Brandt'], ['Ironbridge Steel', 'Carla Mendes'], ['Vantry Logistics', 'Joel Friedman'],
  ['Fable & Rye', 'Beatriz Lugo'], ['Canvas Street Gallery', 'Tom Achterberg'], ['Pallet & Post', 'Wren Castellano'],
];
const row = (stage) => ([name, org, value, close, prob]) =>
  ({ name, org: ORGS[org][0], contact: ORGS[org][1], stage, reached: stage, value: value * 1000, close, prob: prob ?? PROB[stage], created: '2026-09-01' });

const open = [
  ...[
    ['Lobby and corridor lighting', 0, 84, '2027-04-16'], ['Boathouse floodlights', 5, 46, '2027-05-21'],
    ['Reading room refit', 2, 31, '2027-03-12'], ['Stairwell lighting', 8, 27, '2027-04-02'],
    ['Parking lot lights', 1, 22.5, '2027-02-26'], ['Studio spotlights', 6, 18.4, '2027-03-26'],
    ['Taproom sign', 4, 14.2, '2027-02-12'], ['Treatment room lighting', 3, 9.8, '2027-06-04'], ['Stockroom sensors', 7, 6.4, '2027-02-05'],
  ].map(row('New')),
  ...[
    ['Classroom LED upgrade', 9, 96, '2027-05-14'], ['Dock door lighting', 10, 38, '2026-12-04'],
    ['Store lighting, 6 sites', 12, 72, '2027-03-19'], ['Workshop high bays', 16, 41, '2027-02-19'],
    ['Exam room panels', 11, 24, '2027-01-29'], ['Showroom track lighting', 15, 19.9, '2027-03-05'],
    ['Garden path lighting', 13, 17.5, '2027-04-09', 40], ['Emergency lighting check', 14, 12, '2027-01-22'],
  ].map(row('Qualified')),
  ...[
    ['Warehouse LED upgrade', 17, 118, '2027-02-26'], ['Dining room redesign', 18, 33.5, '2026-12-11', 35],
    ['Cold store fixtures', 1, 52, '2027-01-28'], ['Gym floor lighting', 6, 44, '2027-01-15'],
    ['Maintenance, 2 years', 13, 36, '2027-03-31'], ['Packing line lighting', 20, 29, '2026-11-27'], ['Gallery wall lighting', 19, 26, '2027-01-20'],
  ].map(row('Proposal')),
  ...[
    ['Surgery wing refit', 14, 142, '2027-03-12', 80], ['Lighting controls', 17, 64, '2027-01-08'],
    ['Exterior lighting', 0, 58, '2026-12-23'], ['Night shift lighting', 10, 47, '2027-02-10'],
    ['Brewhouse fixtures', 4, 23, '2026-12-09'], ['Maintenance, 1 year', 9, 18, '2026-12-30'],
  ].map(row('Negotiation')),
];

const JOBS = ['Office lighting', 'Entrance lighting', 'Maintenance, 1 year', 'Storage area LEDs', 'Meeting room lighting', 'Security lighting', 'Hallway refit', 'Display lighting', 'Loading bay lights'];
const iso = (date) => date.toISOString().slice(0, 10);
const addDays = (day, n) => { const d = new Date(day + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
let n = 0;
const closed = (stage, reached, value, close) => {
  const i = n++; const [org, contact] = ORGS[(i * 8 + 3) % ORGS.length];
  return { name: JOBS[(i * 5) % JOBS.length], org, contact, stage, reached, value: value * 1000, prob: PROB[stage], close, created: addDays(close, -(45 + (i * 17) % 60)) };
};
const won = [
  [24, 18], [31, 9, 18], [27, 24], [12, 33, 29], [38, 31], [22, 41, 14, 19], [36, 27], [19, 36],
  [28, 44, 11, 19], [52, 23, 15, 28], [34, 17, 26, 17], [39, 21, 11],
].flatMap((values, m) => values.map((v, i) => closed('Won', 'Won', v, `2026-${String(m + 1).padStart(2, '0')}-${String(m === 11 ? 3 + i * 6 : 5 + i * 7).padStart(2, '0')}`)));
const lost = [
  ['Qualified', 26, '2026-03-18'], ['New', 14, '2026-03-27'], ['Proposal', 48, '2026-04-22'], ['Qualified', 19, '2026-05-06'], ['New', 21, '2026-05-29'],
  ['Negotiation', 37, '2026-06-17'], ['Qualified', 33, '2026-06-30'], ['New', 12, '2026-07-08'], ['Proposal', 29, '2026-07-24'], ['Qualified', 41, '2026-08-13'],
  ['New', 32, '2026-08-28'], ['Proposal', 55, '2026-09-10'], ['Qualified', 16, '2026-09-29'], ['New', 24, '2026-10-08'], ['Proposal', 18, '2026-10-21'],
  ['Negotiation', 46, '2026-11-05'], ['Qualified', 22, '2026-11-19'], ['New', 9, '2026-12-10'],
].map(([reached, v, close]) => closed('Lost', reached, v, close));
const DEALS = [...open, ...won.reverse(), ...lost.reverse()].map((d, id) => ({ id, ...d }));

const FOLLOWUPS = [
  { text: 'Send the revised quote', who: 'Beatriz Lugo', org: 'Fable & Rye', due: '2026-12-14' },
  { text: 'Ask about the delivery date', who: 'Theo Lindqvist', org: 'Copperline Brewing', due: '2026-12-16' },
  { text: 'Call back about the budget', who: 'Owen Tierney', org: 'Marlowe Freight', due: '2026-12-17' },
  { text: 'Confirm the contract terms', who: 'Dana Whitlock', org: 'Harbor & Pine Hotels', due: '2026-12-18' },
  { text: 'Book the site visit', who: 'Caleb Ortiz', org: 'Summit Row Gyms', due: '2026-12-21' },
  { text: 'Send the controls datasheet', who: 'Joel Friedman', org: 'Vantry Logistics', due: '2026-12-22' },
  { text: 'Share the fire safety report', who: 'Amara Singh', org: 'Oakhurst Medical', due: '2027-01-05' },
];
const ACTIVITY = [
  { type: 'Stage', text: 'Moved from Proposal to Negotiation', to: 'Negotiation', on: 'Surgery wing refit', org: 'Oakhurst Medical', when: '11:20 today' },
  { type: 'Call', quote: true, text: 'The board has approved the budget. They want work to start in April.', on: 'Amara Singh', org: 'Oakhurst Medical', when: '10:45 today' },
  { type: 'Email', text: 'Sent the quote for all six stores.', on: 'Yuki Tanabe', org: 'Kestrel Outdoor', when: '9:10 today' },
  { type: 'Stage', text: 'Moved from Negotiation to Won', to: 'Won', on: won[0].name, org: won[0].org, when: 'Dec 15' },
  { type: 'Note', quote: true, text: 'Prefers warm light in the dining room. Keep the brass fittings.', on: 'Beatriz Lugo', org: 'Fable & Rye', when: 'Dec 14' },
  { type: 'Stage', text: 'Moved from New to Qualified', to: 'Qualified', on: 'Exam room panels', org: 'Tidewell Dental', when: 'Dec 11' },
  { type: 'Call', text: 'Left a message about the overdue decision.', on: 'Wren Castellano', org: 'Pallet & Post', when: 'Dec 10' },
];

// ---------- formatting ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const short = (v) => v >= 999500 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1000) + 'K';
const day = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
const daysTo = (d) => Math.round((new Date(d) - new Date(TODAY)) / 864e5);
const dueLabel = (d) => { const k = daysTo(d); return k < -1 ? `${-k} days late` : k === -1 ? '1 day late' : k === 0 ? 'Today' : day(d); };
const count = (k, one = 'deal') => `${k} ${one}${k === 1 ? '' : 's'}`;

// ---------- figures ----------
const sum = (list, f = (d) => d.value) => list.reduce((t, d) => t + f(d), 0);
const expected = (list) => sum(list, (d) => d.value * d.prob / 100);
const isOpen = (d) => OPEN.includes(d.stage);
const isLate = (d) => isOpen(d) && d.close < TODAY;
const inStage = (s) => DEALS.filter((d) => d.stage === s);
const openDeals = () => DEALS.filter(isOpen);
const wonIn = (m) => DEALS.filter((d) => d.stage === 'Won' && d.close.startsWith(`2026-${String(m + 1).padStart(2, '0')}`));
const recent = addDays(TODAY, -90);
const boardDeals = (s) => inStage(s).filter((d) => isOpen(d) || d.close >= recent);
// Deals created in the last 12 months, counted in every stage up to the furthest they reached.
function funnel() {
  const made = DEALS.filter((d) => d.created > addDays(TODAY, -365));
  return STAGES.slice(0, 5).map((stage, i) => {
    const here = made.filter((d) => STAGES.indexOf(d.reached) >= i);
    return { stage, value: sum(here), deals: here.length, open: sum(made.filter((d) => isOpen(d) && d.stage === stage)), lost: sum(made.filter((d) => d.stage === 'Lost' && d.reached === stage)) };
  });
}

// ---------- drawing ----------
// Draws an SVG at the size of its box, and again when the window changes size.
const charts = [];
function chart(selector, draw) {
  const paint = () => { const el = document.querySelector(selector); if (el.clientWidth) el.innerHTML = draw(el.clientWidth, el.clientHeight); };
  charts.push(paint); paint();
}
// A column with a rounded top and a square base.
const column = (x, y, w, h, r = 4) => { r = Math.min(r, h, w / 2); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
const path = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');

// ---------- page behavior ----------
function start({ drawBoard }) {
  const tip = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'tip', hidden: true }));
  document.addEventListener('mousemove', (e) => {
    const el = e.target.closest?.('[data-tip]');
    tip.hidden = !el; if (!el) return;
    tip.textContent = el.dataset.tip;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8) + 'px';
  });
  const show = () => {
    const page = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
    document.querySelectorAll('[data-page]').forEach((p) => { p.hidden = p.dataset.page !== page; });
    document.querySelectorAll('nav a').forEach((a) => a.getAttribute('href') === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0); charts.forEach((c) => c());
  };
  addEventListener('hashchange', show); addEventListener('resize', () => charts.forEach((c) => c()));
  document.addEventListener('change', (e) => e.target.closest('[data-todo]')?.classList.toggle('done', e.target.checked));

  // Drag a card anywhere on the board. Totals and probability change when it lands.
  const board = document.querySelector('#board'); let dragged = null; let before = null;
  const cards = (col) => [...col.querySelectorAll('[data-id]')].filter((c) => +c.dataset.id !== dragged);
  const clear = () => board.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop'));
  board.addEventListener('dragstart', (e) => { const c = e.target.closest('[data-id]'); dragged = +c.dataset.id; e.dataTransfer.setData('text/plain', dragged); setTimeout(() => c.classList.add('dragging')); });
  board.addEventListener('dragend', () => { clear(); board.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging')); });
  board.addEventListener('dragover', (e) => {
    const col = e.target.closest('[data-col]'); if (!col || dragged === null) return;
    e.preventDefault(); clear();
    before = cards(col).find((c) => { const b = c.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; }) || null;
    (before || col).classList.add('drop');
  });
  board.addEventListener('drop', (e) => {
    const col = e.target.closest('[data-col]'); if (!col || dragged === null) return; e.preventDefault();
    const [deal] = DEALS.splice(DEALS.findIndex((d) => d.id === dragged), 1);
    if (deal.stage !== col.dataset.col) { deal.stage = col.dataset.col; deal.prob = PROB[deal.stage]; if (deal.stage !== 'Lost' && STAGES.indexOf(deal.stage) > STAGES.indexOf(deal.reached)) deal.reached = deal.stage; if (!isOpen(deal)) deal.close = TODAY; else if (deal.close < TODAY) deal.close = TODAY; }
    const at = before ? DEALS.findIndex((d) => d.id === +before.dataset.id) : DEALS.length;
    DEALS.splice(at, 0, deal); dragged = null; drawBoard();
  });
  drawBoard(); show();
}
