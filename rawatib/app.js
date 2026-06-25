/* ============================================================
   Rawatib — App logic (vanilla JS, no build step)
   Sample company: Abu Faisal Group
   ============================================================ */

'use strict';

/* ---------- Sample data ----------
   Exactly ONE employee (Margeline) is paid below permit → a mismatch.
   permit = work-permit salary, paid = actual paid this month, years = tenure. */
var COMPANY = {
  name: 'Abu Faisal Group',
  month: 'June 2026',
};

var EMPLOYEES = [
  { id: 'e1', name: 'Faisal Al-Otaibi',  role: 'Operations Manager', permit: 950.000, paid: 950.000, years: 7.0, bank: 'NBK' },
  { id: 'e2', name: 'Ramesh Kumar',       role: 'Head Barista',       permit: 320.000, paid: 320.000, years: 4.5, bank: 'KFH' },
  { id: 'e3', name: 'Maria Helena Cruz',  role: 'Cashier',            permit: 290.000, paid: 290.000, years: 2.0, bank: 'Gulf Bank' },
  { id: 'e4', name: 'Abdullah Al-Rashidi', role: 'Shift Supervisor',  permit: 480.000, paid: 480.000, years: 5.5, bank: 'Boubyan' },
  { id: 'e5', name: 'Margeline Santos',  role: 'Server',             permit: 260.000, paid: 230.000, years: 1.5, bank: 'Burgan' }, // BELOW permit
  { id: 'e6', name: 'Tariq Mansour',      role: 'Kitchen Lead',       permit: 410.000, paid: 410.000, years: 3.0, bank: 'NBK' },
];

/* ---------- Helpers ---------- */
function kwd(n) {
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}
function initials(name) {
  var p = name.trim().split(/\s+/);
  return ((p[0] ? p[0][0] : '') + (p[1] ? p[1][0] : '')).toUpperCase();
}
function totalNet() {
  return EMPLOYEES.reduce(function (s, e) { return s + e.paid; }, 0);
}
function mismatches() {
  return EMPLOYEES.filter(function (e) { return e.paid < e.permit - 0.0005; });
}

/* ---------- Law 6/2010 indemnity math ----------
   eosDays(years) = min(years<=5 ? 15*years : 75 + 30*(years-5), 18*26)
   liability      = (monthlySalary / 26) * eosDays
   Uses permit salary as the salary of record (the worker is entitled to permit). */
function eosDays(years) {
  var days = years <= 5 ? 15 * years : 75 + 30 * (years - 5);
  return Math.min(days, 18 * 26); // cap 18 months on a 26-day month
}
function liability(monthlySalary, years) {
  return (monthlySalary / 26) * eosDays(years);
}
function totalLiability() {
  return EMPLOYEES.reduce(function (s, e) { return s + liability(e.permit, e.years); }, 0);
}

/* ============================================================
   View routing
   ============================================================ */
var VIEW_TITLES = {
  dashboard: 'Dashboard',
  employees: 'Employees',
  payroll: 'Run payroll',
  ledger: 'Indemnity ledger',
};

function setView(name) {
  document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
  var view = document.getElementById('view-' + name);
  if (view) view.classList.add('active');
  document.querySelectorAll('.side-link').forEach(function (l) {
    l.classList.toggle('active', l.dataset.view === name);
  });
  var t = document.getElementById('viewTitle');
  if (t) t.textContent = VIEW_TITLES[name] || 'Dashboard';
  // close mobile sidebar
  var sb = document.getElementById('sidebar');
  if (sb) sb.classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* ============================================================
   PAM status
   ============================================================ */
function pamSafe() { return mismatches().length === 0; }

function renderPamBadge() {
  var badge = document.getElementById('topPamBadge');
  if (!badge) return;
  if (pamSafe()) {
    badge.className = 'pill pill--ok';
    badge.innerHTML = '<span class="dot dot--ok"></span> PAM file safe';
  } else {
    badge.className = 'pill pill--risk';
    badge.innerHTML = '<span class="dot dot--risk"></span> PAM file at risk';
  }
}

/* ============================================================
   Dashboard
   ============================================================ */
function renderStatusBanner() {
  var el = document.getElementById('statusBanner');
  if (!el) return;
  var ms = mismatches();
  if (ms.length === 0) {
    el.innerHTML =
      '<div class="status-banner ok">' +
        '<span class="ic"><svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '<div><h3>PAM file safe</h3><p>Every salary matches its work-permit. You are ready to file with AS&apos;HAL.</p></div>' +
      '</div>';
  } else {
    var names = ms.map(function (e) { return e.name; }).join(', ');
    el.innerHTML =
      '<div class="status-banner risk">' +
        '<span class="ic"><svg viewBox="0 0 24 24" fill="none"><path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '<div><h3>' + ms.length + ' salary mismatch' + (ms.length > 1 ? 'es' : '') + ' — PAM file at risk</h3>' +
        '<p>' + names + ' paid below permit salary. Run payroll to draft the Arabic justification letter before filing.</p></div>' +
      '</div>';
  }
}

function renderDashStats() {
  var el = document.getElementById('dashStats');
  if (!el) return;
  var ms = mismatches();
  var reserve = totalLiability() / 12; // simple monthly reserve suggestion
  var cards = [
    {
      ic: '<path d="M16 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 20a6 6 0 0 1 12 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      k: 'Employees', v: String(EMPLOYEES.length), sub: 'On payroll this cycle',
    },
    {
      ic: '<rect x="3" y="6" width="18" height="13" rx="2" stroke="currentColor" stroke-width="2"/><path d="M3 10h18" stroke="currentColor" stroke-width="2"/>',
      k: 'Net salaries (June)', v: kwd(totalNet()) + ' KWD', sub: 'Total to transfer',
    },
    {
      ic: '<path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-4z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
      k: 'Mismatches', v: String(ms.length), sub: ms.length ? 'Needs justification' : 'All matched',
    },
    {
      ic: '<path d="M3 3v18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 14l4-4 3 3 5-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      k: 'Indemnity reserve / mo', v: kwd(reserve) + ' KWD', sub: 'Suggested to hold',
    },
  ];
  el.innerHTML = cards.map(function (c) {
    return '<div class="stat">' +
      '<div class="top"><span class="ic"><svg viewBox="0 0 24 24" fill="none">' + c.ic + '</svg></span></div>' +
      '<div class="k">' + c.k + '</div>' +
      '<div class="v">' + c.v + '</div>' +
      '<div class="sub">' + c.sub + '</div>' +
    '</div>';
  }).join('');
}

function renderChecklist() {
  var el = document.getElementById('checklist');
  if (!el) return;
  var ms = mismatches();
  var items = [
    { ok: true,  label: 'Salaries paid through a local bank, marked as salary' },
    { ok: ms.length === 0, label: 'Every salary matched to its work-permit amount', note: ms.length ? (ms.length + ' to justify') : 'All matched' },
    { ok: ms.length === 0, label: 'Arabic justification letter on file for any reduction', note: ms.length ? 'Draft pending' : 'None required' },
    { ok: true,  label: 'Bank file ready to settle before the 5th' },
    { ok: true,  label: 'Reflected in AS\'HAL within 24h of payment' },
  ];
  el.innerHTML = '<div style="display:grid;gap:12px">' + items.map(function (it) {
    var ic = it.ok
      ? '<span class="ic" style="width:26px;height:26px;border-radius:50%;background:var(--success-bg);color:var(--success);display:grid;place-items:center"><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
      : '<span class="ic" style="width:26px;height:26px;border-radius:50%;background:var(--danger-bg);color:var(--danger);display:grid;place-items:center"><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></span>';
    var note = it.note ? '<span class="pill ' + (it.ok ? 'pill--ok' : 'pill--warn') + '" style="margin-left:auto">' + it.note + '</span>' : '';
    return '<div style="display:flex;align-items:center;gap:12px">' + ic +
      '<span style="font-size:.94rem;color:var(--ink-2)">' + it.label + '</span>' + note + '</div>';
  }).join('') + '</div>';
}

/* ============================================================
   Employees
   ============================================================ */
function renderEmployees() {
  var el = document.getElementById('empTable');
  if (!el) return;
  el.innerHTML = EMPLOYEES.map(function (e) {
    var bad = e.paid < e.permit - 0.0005;
    var statusCell = bad
      ? '<span class="cell-tag bad">Below permit</span>'
      : '<span class="cell-tag ok">Matched</span>';
    return '<tr class="' + (bad ? 'row-flag' : '') + '">' +
      '<td><div class="emp-cell"><span class="av">' + initials(e.name) + '</span>' +
        '<div><div class="n">' + e.name + '</div><div class="r">' + e.role + '</div></div></div></td>' +
      '<td class="num">' + kwd(e.permit) + '</td>' +
      '<td class="num ' + (bad ? 'amt-bad' : '') + '">' + kwd(e.paid) + '</td>' +
      '<td class="num">' + e.years.toFixed(1) + '</td>' +
      '<td>' + e.bank + '</td>' +
      '<td>' + statusCell + '</td>' +
    '</tr>';
  }).join('');
  var c = document.getElementById('empCount');
  if (c) c.textContent = EMPLOYEES.length + ' employees';
}

/* ============================================================
   Run payroll
   ============================================================ */
var RUN_STEPS = [
  { id: 's1', h: 'Validate roster', p: 'Bank details and permit salaries on file' },
  { id: 's2', h: 'Reconcile against work-permits', p: 'Compare every paid amount to its permit salary' },
  { id: 's3', h: 'Draft justification letters', p: 'Arabic letter for any salary reduction' },
  { id: 's4', h: 'Generate AS\'HAL bank file', p: 'CSV ready for upload to your bank' },
];

function renderRunSteps(activeCount) {
  var el = document.getElementById('runSteps');
  if (!el) return;
  el.innerHTML = RUN_STEPS.map(function (s, i) {
    var done = i < activeCount;
    var ic = done
      ? '<svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<span style="font-size:.8rem;font-weight:700">' + (i + 1) + '</span>';
    return '<div class="run-step ' + (done ? 'done' : '') + '" id="' + s.id + '">' +
      '<span class="ic">' + ic + '</span>' +
      '<div class="tx"><h4>' + s.h + '</h4><p>' + s.p + '</p></div>' +
    '</div>';
  }).join('');
}

function buildCsv() {
  // AS'HAL-style salary file: marked as salary, per worker, matched to permit
  var rows = [['Employee Name', 'Work Permit Salary (KWD)', 'Net Salary Paid (KWD)', 'Bank', 'Payment Type', 'Salary Month', 'Reconciliation']];
  EMPLOYEES.forEach(function (e) {
    var bad = e.paid < e.permit - 0.0005;
    rows.push([
      e.name,
      kwd(e.permit),
      kwd(e.paid),
      e.bank,
      'SALARY',
      '2026-06',
      bad ? 'REDUCTION-JUSTIFIED' : 'MATCHED',
    ]);
  });
  rows.push([]);
  rows.push(['Company', COMPANY.name]);
  rows.push(['Total Net Salaries (KWD)', kwd(totalNet())]);
  rows.push(['Generated by', 'Rawatib']);
  return rows.map(function (r) {
    return r.map(function (cell) {
      var s = String(cell);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',');
  }).join('\n');
}

function downloadCsv() {
  var csv = buildCsv();
  var url = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'rawatib_ashal_salary_file_2026-06.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  toast('AS\'HAL bank file downloaded');
}

function arabicLetter(emp) {
  var diff = emp.permit - emp.paid;
  var today = '٢٥ يونيو ٢٠٢٦';
  return '' +
    '<div class="head"><div class="org">مجموعة أبو فيصل</div><div>التاريخ: ' + today + '</div></div>' +
    '<p>إلى / الهيئة العامة للقوى العاملة</p>' +
    '<p>الموضوع: خطاب تبرير تخفيض راتب</p>' +
    '<p>تحية طيبة وبعد،</p>' +
    '<p>نفيدكم بأنه تم صرف راتب الموظف/ة <strong>' + emp.name + '</strong> (يعمل بوظيفة ' + emp.role + ') ' +
    'عن شهر يونيو ٢٠٢٦ بمبلغ <strong>' + kwd(emp.paid) + ' دينار كويتي</strong>، ' +
    'بدلاً من الراتب المثبت في إذن العمل والبالغ <strong>' + kwd(emp.permit) + ' دينار كويتي</strong>، ' +
    'وذلك بفارق قدره <strong>' + kwd(diff) + ' دينار كويتي</strong>.</p>' +
    '<p>يعود سبب هذا التخفيض إلى خصم متفق عليه مقابل أيام غياب بدون إذن خلال الشهر، ' +
    'وقد تم إخطار الموظف/ة وموافقته على ذلك.</p>' +
    '<p>نتعهد بأن هذا التخفيض مؤقت ولا يخالف الحد الأدنى المقرر، وأن الراتب سيعود إلى قيمته المثبتة في الشهر التالي.</p>' +
    '<div class="sig"><p>وتفضلوا بقبول فائق الاحترام،</p><p>المخوّل بالتوقيع: ____________________</p><p>التوقيع والختم: ____________________</p></div>';
}

function renderLetter() {
  var ms = mismatches();
  var panel = document.getElementById('letterPanel');
  var body = document.getElementById('letterBody');
  if (!panel || !body) return;
  if (ms.length === 0) { panel.style.display = 'none'; return; }
  body.innerHTML = arabicLetter(ms[0]);
  panel.style.display = '';
}

function renderRecon() {
  var panel = document.getElementById('reconPanel');
  var el = document.getElementById('reconTable');
  if (!panel || !el) return;
  el.innerHTML = EMPLOYEES.map(function (e) {
    var diff = e.paid - e.permit;
    var bad = diff < -0.0005;
    var diffStr = (diff < 0 ? '−' : (diff > 0 ? '+' : '')) + kwd(Math.abs(diff));
    return '<tr class="' + (bad ? 'row-flag' : '') + '">' +
      '<td><div class="emp-cell"><span class="av">' + initials(e.name) + '</span><div><div class="n">' + e.name + '</div><div class="r">' + e.role + '</div></div></div></td>' +
      '<td class="num">' + kwd(e.permit) + '</td>' +
      '<td class="num">' + kwd(e.paid) + '</td>' +
      '<td class="num ' + (bad ? 'amt-bad' : 'amt-ok') + '">' + (diff === 0 ? '0.000' : diffStr) + '</td>' +
      '<td>' + (bad ? '<span class="cell-tag bad">Flagged</span>' : '<span class="cell-tag ok">OK</span>') + '</td>' +
    '</tr>';
  }).join('');
  panel.style.display = '';
}

var runInProgress = false;
function runPayroll() {
  if (runInProgress) return;
  runInProgress = true;
  var btn = document.getElementById('runBtn');
  if (btn) { btn.disabled = true; btn.style.opacity = '.7'; }
  var resultEl = document.getElementById('runResult');
  if (resultEl) resultEl.innerHTML = '';

  var step = 0;
  renderRunSteps(0);

  var timer = setInterval(function () {
    step++;
    renderRunSteps(step);

    if (step === 2) renderRecon();
    if (step === 3) renderLetter();

    if (step >= RUN_STEPS.length) {
      clearInterval(timer);
      finishRun();
    }
  }, 600);
}

function finishRun() {
  runInProgress = false;
  var btn = document.getElementById('runBtn');
  if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none"><path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Re-run'; }

  var ms = mismatches();
  var resultEl = document.getElementById('runResult');
  if (!resultEl) return;
  var statusLine = ms.length
    ? '<div class="status-banner risk" style="margin-top:8px"><span class="ic"><svg viewBox="0 0 24 24" fill="none"><path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><h3>' + ms.length + ' reduction flagged</h3><p>Justification letter drafted below. Sign it, then download the AS&apos;HAL file to settle before the 5th.</p></div></div>'
    : '<div class="status-banner ok" style="margin-top:8px"><span class="ic"><svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><h3>All matched</h3><p>No mismatches. Download the AS&apos;HAL file to settle before the 5th.</p></div></div>';

  resultEl.innerHTML = statusLine +
    '<div style="display:flex;gap:12px;margin-top:16px;flex-wrap:wrap">' +
      '<button class="btn btn--primary" id="dlBtn"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Download AS\'HAL bank file (.csv)</button>' +
      '<button class="btn btn--ghost" data-goto="ledger">View indemnity ledger</button>' +
    '</div>';

  var dl = document.getElementById('dlBtn');
  if (dl) dl.addEventListener('click', downloadCsv);
  toast('Payroll run complete · file ready');
  renderPamBadge();
}

/* ============================================================
   Indemnity ledger
   ============================================================ */
function renderLedger() {
  var sumEl = document.getElementById('ledgerSum');
  var tblEl = document.getElementById('ledgerTable');
  if (!sumEl || !tblEl) return;

  var total = totalLiability();
  var reserve = total / 12;
  var maxLiab = Math.max.apply(null, EMPLOYEES.map(function (e) { return liability(e.permit, e.years); }));

  var cards = [
    { ic: '<path d="M3 3v18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 14l4-4 3 3 5-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      k: 'Total accrued liability', v: kwd(total) + ' KWD', sub: 'If everyone left today' },
    { ic: '<rect x="3" y="6" width="18" height="13" rx="2" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12.5" r="2.5" stroke="currentColor" stroke-width="2"/>',
      k: 'Suggested monthly reserve', v: kwd(reserve) + ' KWD', sub: 'Set aside each month' },
    { ic: '<circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="2"/><path d="M4 20a8 8 0 0 1 16 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      k: 'Employees accruing', v: String(EMPLOYEES.length), sub: 'All under Law 6/2010' },
  ];
  sumEl.innerHTML = cards.map(function (c) {
    return '<div class="stat"><div class="top"><span class="ic"><svg viewBox="0 0 24 24" fill="none">' + c.ic + '</svg></span></div>' +
      '<div class="k">' + c.k + '</div><div class="v">' + c.v + '</div><div class="sub">' + c.sub + '</div></div>';
  }).join('');

  var sorted = EMPLOYEES.slice().sort(function (a, b) {
    return liability(b.permit, b.years) - liability(a.permit, a.years);
  });
  tblEl.innerHTML = sorted.map(function (e) {
    var days = eosDays(e.years);
    var liab = liability(e.permit, e.years);
    var pct = maxLiab ? Math.round((liab / maxLiab) * 100) : 0;
    return '<tr>' +
      '<td><div class="emp-cell"><span class="av">' + initials(e.name) + '</span><div><div class="n">' + e.name + '</div><div class="r">' + e.role + '</div></div></div></td>' +
      '<td class="num">' + kwd(e.permit) + '</td>' +
      '<td class="num">' + e.years.toFixed(1) + '</td>' +
      '<td class="num">' + days.toFixed(1) + '</td>' +
      '<td class="num" style="font-weight:700;color:var(--ink)">' + kwd(liab) + '</td>' +
      '<td><div class="bar"><span style="width:' + pct + '%"></span></div></td>' +
    '</tr>';
  }).join('');
}

/* ============================================================
   Toasts
   ============================================================ */
function toast(msg) {
  var wrap = document.getElementById('toasts');
  if (!wrap) return;
  var t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>' + msg + '</span>';
  wrap.appendChild(t);
  setTimeout(function () {
    t.style.transition = 'opacity .3s, transform .3s';
    t.style.opacity = '0';
    t.style.transform = 'translateY(8px)';
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 320);
  }, 2800);
}

/* ============================================================
   Init / wiring
   ============================================================ */
function init() {
  // Sidebar nav
  document.querySelectorAll('.side-link').forEach(function (l) {
    l.addEventListener('click', function () { setView(l.dataset.view); });
  });
  // goto buttons
  document.body.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-goto]');
    if (btn) setView(btn.dataset.goto);
  });
  // mobile menu
  var menuBtn = document.getElementById('menuBtn');
  if (menuBtn) menuBtn.addEventListener('click', function () {
    document.getElementById('sidebar').classList.toggle('open');
  });
  // run button
  var runBtn = document.getElementById('runBtn');
  if (runBtn) runBtn.addEventListener('click', runPayroll);
  // copy letter
  var copyBtn = document.getElementById('copyLetter');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var el = document.getElementById('letterBody');
    var text = el ? (el.innerText || el.textContent) : '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Letter copied to clipboard'); },
        function () { toast('Letter ready — select and copy'); });
    } else {
      toast('Letter ready — select and copy');
    }
  });

  // payroll subtitle
  var ps = document.getElementById('payrollSub');
  if (ps) ps.textContent = EMPLOYEES.length + ' employees · ' + kwd(totalNet()) + ' KWD total net';

  // Initial render
  renderPamBadge();
  renderStatusBanner();
  renderDashStats();
  renderChecklist();
  renderEmployees();
  renderRunSteps(0);
  renderLedger();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
