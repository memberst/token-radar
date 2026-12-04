'use strict';
/* Token Radar dashboard. Static page: window.RADAR comes from data.js.
   Farm plans below are a plain-JS port of lib/model.ts farmSteps —
   same six steps, same capital tiers, same hold days, same category
   actions, same cost/time strings — so the page's plan matches the
   board's plan word for word. */
var D = window.RADAR;

var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
var nfInt = new Intl.NumberFormat('en-US');
function fmtFull(n) { return '$' + nfInt.format(Math.round(n)); }
function fmtCompact(n) {
  var a = Math.abs(n);
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return fmtFull(n);
}
function fmtPct(v) {
  if (v == null || !isFinite(v)) return '—';
  var s = (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  return s;
}
function pctClass(v) { return v == null ? '' : (v > 0 ? 'pos' : (v < 0 ? 'neg' : '')); }
function fmtAge(days) { return days == null ? 'unknown' : nfInt.format(days) + 'd'; }
function fmtMult(n) { return n.toFixed(4); }
function chainsShort(chains) {
  if (!chains || !chains.length) return '';
  var shown = chains.slice(0, 3).join(', ');
  return chains.length > 3 ? shown + ' +' + (chains.length - 3) : shown;
}

/* ---------------- farm plan: exact port of lib/model.ts ---------------- */
function chainOf(p) { return p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
function capitalFor(p) {
  if (p.tvl_usd >= 5000000000) return 250;
  if (p.tvl_usd >= 1000000000) return 150;
  if (p.tvl_usd >= 100000000) return 100;
  return 50;
}
function holdDaysFor(age) {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}
function actionFor(p, capital, chain) {
  var c = (p.category || '').toLowerCase();
  var name = p.name;
  if (c.indexOf('lend') !== -1 || c.indexOf('cdp') !== -1 || c.indexOf('collateral') !== -1)
    return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
  if (c.indexOf('dex') !== -1 || c.indexOf('yield') !== -1 || c.indexOf('leveraged farm') !== -1)
    return 'Provide $' + capital + ' of liquidity to ' + name + '\'s main pool on ' + chain + ' and keep the position open.';
  if (c.indexOf('bridge') !== -1)
    return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
  if (c.indexOf('staking') !== -1 || c.indexOf('restak') !== -1)
    return 'Stake $' + capital + ' of the chain\'s staking asset through ' + name + ' and keep the receipt.';
  if (c.indexOf('perpetual') !== -1 || c.indexOf('derivative') !== -1)
    return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
  if (c.indexOf('prediction') !== -1)
    return 'Fund $' + capital + ' and place one market position on ' + name + '.';
  if (c.indexOf('curator') !== -1 || c.indexOf('allocator') !== -1)
    return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
  if (c.indexOf('stable') !== -1)
    return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
  if (c.indexOf('rwa') !== -1)
    return 'Mint $' + capital + ' of the protocol\'s yield asset on ' + chain + ' and hold it.';
  if (c.indexOf('insurance') !== -1)
    return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
  return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
}
function farmSteps(p, age) {
  var chain = chainOf(p);
  var capital = capitalFor(p);
  var hold = holdDaysFor(age);
  var action = actionFor(p, capital, chain);
  return [
    { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.',
      cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
    { text: action,
      cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas',
      time: '15 minutes to set up' },
    { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.',
      cost: 'about $2 of gas a week', time: '10 minutes a week' },
    { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.',
      cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
    { text: 'Before you withdraw, open the protocol\'s own points or rewards page and claim only from the link it publishes.',
      cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
    { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.',
      cost: 'nothing but the log', time: '5 minutes' }
  ];
}
function stepText(step) {
  var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
  if (s.length > 600) s = s.slice(0, 596) + '...';
  if (s.length < 20) s = s + ' Hold the position and check the protocol\'s own page.';
  return s;
}
window.RADAR_FARM = farmSteps;
window.RADAR_STEP_TEXT = stepText;

/* ---------------- state ---------------- */
var state = { tab: 'pre', q: '', category: '', sortKey: 'implied_value_usd', sortDir: -1 };
var SORTABLE = {
  rank: { label: 'Rank', key: 'rank' },
  name: { label: 'Protocol', key: 'name' },
  tvl: { label: 'TVL', key: 'tvl_usd' },
  change: { label: '7d', key: 'change_7d' },
  age: { label: 'Age', key: 'age_days' },
  implied: { label: 'Implied value', key: 'implied_value_usd' }
};

function readHash() {
  var h = window.location.hash.replace(/^#/, '');
  var params = new URLSearchParams(h);
  state.q = params.get('q') || '';
  state.category = params.get('category') || '';
  state.tab = params.get('tab') === 'live' ? 'live' : 'pre';
  return params.get('p') || null;
}
function writeHash(slug) {
  var params = new URLSearchParams();
  if (slug) params.set('p', slug);
  if (state.q) params.set('q', state.q);
  if (state.category) params.set('category', state.category);
  if (state.tab === 'live') params.set('tab', 'live');
  var h = params.toString();
  history.replaceState(null, '', h ? '#' + h : window.location.pathname + window.location.search);
}

/* ---------------- header / facts / model table ---------------- */
function renderStatic() {
  $('#meta-asof').textContent = D.as_of;
  $('#meta-model').textContent = D.model_version;
  $('#fact-watchlist').textContent = D.watchlist_size + '/' + D.watchlist_size;
  $('#fact-board').textContent = nfInt.format(D.board_size);
  $('#fact-early').textContent = nfInt.format(D.early_size);
  $('#fact-live').textContent = nfInt.format(D.live_size);
  $('#global-mult').textContent = fmtMult(D.global_multiple);

  var cats = {};
  D.rows.concat(D.live).forEach(function (r) { if (r.category) cats[r.category] = 1; });
  var sel = $('#category');
  sel.innerHTML = '<option value="">All categories</option>' +
    Object.keys(cats).sort().map(function (c) {
      return '<option value="' + esc(c) + '"' + (c === state.category ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');

  $('#multiples-body').innerHTML = D.category_multiples.map(function (m) {
    return '<tr><td>' + esc(m.category) + '</td><td class="num">' + fmtMult(m.multiple) +
      '</td><td class="num">' + m.live_count + '</td><td class="' +
      (m.source === 'category' ? 'src-cat' : 'src-global') + '">' +
      (m.source === 'category' ? 'category' : 'global fallback') + '</td></tr>';
  }).join('');
}

/* ---------------- filtering / sorting ---------------- */
function matchesQuery(r, q) {
  if (!q) return true;
  var hay = [r.name, r.slug, r.category || '', (r.chains || []).join(' ')].join(' ').toLowerCase();
  return hay.indexOf(q) > -1;
}
function filteredRows() {
  var q = state.q.trim().toLowerCase();
  var list = (state.tab === 'live' ? D.live : D.rows).filter(function (r) {
    return (!state.category || r.category === state.category) && matchesQuery(r, q);
  });
  var key = state.sortKey, dir = state.sortDir;
  list.sort(function (a, b) {
    var av = a[key], bv = b[key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'string') return av.localeCompare(bv) * dir;
    return (av - bv) * dir;
  });
  return list;
}

/* ---------------- board ---------------- */
function headCell(id, label, sortable) {
  var sorted = state.sortKey === SORTABLE[id].key;
  var arrow = sorted ? (state.sortDir === 1 ? ' ↑' : ' ↓') : '';
  var cls = (id === 'tvl' || id === 'change' || id === 'age' || id === 'implied' || id === 'rank') ? 'num' : '';
  if (sortable) cls += ' sortable' + (sorted ? ' sorted' : '');
  return '<th class="' + cls.trim() + '"' + (sortable ? ' data-sort="' + id + '"' : '') + '>' + label + arrow + '</th>';
}
function renderBoard() {
  var head = $('#board-head'), body = $('#board-body');
  var list = filteredRows();
  var maxImplied = D.rows.length ? D.rows[0].implied_value_usd : 1;

  if (state.tab === 'live') {
    head.innerHTML = '<tr>' + headCell('rank', 'Rank') + headCell('name', 'Protocol', true) +
      headCell('tvl', 'TVL', true) + headCell('change', '7d', true) +
      '<th class="num">Market cap</th><th>Status</th></tr>';
    body.innerHTML = list.map(function (r, i) {
      return '<tr data-slug="' + esc(r.slug) + '" tabindex="0">' +
        '<td class="rank">' + (i + 1) + '</td>' +
        '<td><span class="pname">' + esc(r.name) + '</span><span class="psub">' + esc(r.category || '—') +
        ' <span class="chain">· ' + esc(chainsShort(r.chains)) + '</span></span></td>' +
        '<td class="num">' + fmtCompact(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num">' + (r.mcap_usd == null ? '—' : fmtCompact(r.mcap_usd)) + '</td>' +
        '<td><span class="status live">already trades</span></td></tr>';
    }).join('') || '<tr><td colspan="6" class="empty">No live-token protocols match.</td></tr>';
    $('#count').innerHTML = 'Showing <strong>' + list.length + '</strong> of ' + D.live.length + ' live-token protocols';
  } else {
    head.innerHTML = '<tr>' + headCell('rank', 'Rank', true) + headCell('name', 'Protocol', true) +
      headCell('tvl', 'TVL', true) + headCell('change', '7d', true) + headCell('age', 'Age', true) +
      headCell('implied', 'Implied value', true) + '<th>Token status</th></tr>';
    body.innerHTML = list.map(function (r) {
      var w = Math.max(1, Math.round(r.implied_value_usd / maxImplied * 100));
      return '<tr data-slug="' + esc(r.slug) + '" tabindex="0">' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td><span class="pname">' + esc(r.name) + '</span><span class="psub">' + esc(r.category || '—') +
        ' <span class="chain">· ' + esc(chainsShort(r.chains)) + '</span></span></td>' +
        '<td class="num">' + fmtCompact(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num">' + fmtAge(r.age_days) + '</td>' +
        '<td class="num"><span class="implied">' + fmtCompact(r.implied_value_usd) + '</span>' +
        '<span class="bar"><i style="width:' + w + '%"></i></span></td>' +
        '<td><span class="status">no token</span></td></tr>';
    }).join('') || '<tr><td colspan="7" class="empty">No pre-token protocols match.</td></tr>';
    $('#count').innerHTML = 'Showing <strong>' + list.length + '</strong> of ' + D.rows.length + ' pre-token protocols';
  }

  $$('#board-head th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      var id = th.getAttribute('data-sort');
      var key = SORTABLE[id].key;
      if (state.sortKey === key) state.sortDir = -state.sortDir;
      else { state.sortKey = key; state.sortDir = (key === 'name') ? 1 : -1; }
      renderBoard();
    });
  });
  $$('#board-body tr[data-slug]').forEach(function (tr) {
    tr.addEventListener('click', function () { openDetail(tr.getAttribute('data-slug')); });
    tr.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(tr.getAttribute('data-slug')); }
    });
  });
}

/* ---------------- detail dialog ---------------- */
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function openDetail(slug) {
  var row = null, isLive = false;
  for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) { row = D.rows[i]; break; }
  if (!row) {
    for (var j = 0; j < D.live.length; j++) if (D.live[j].slug === slug) { row = D.live[j]; isLive = true; break; }
  }
  if (!row) return;
  var age = isLive ? null : row.age_days;
  var steps = farmSteps(row, age).map(stepText);

  var html = '<p class="d-kicker">' + (isLive ? 'Live token · already trades' : 'Pre-token · Rank #' + row.rank) + '</p>' +
    '<h2>' + esc(row.name) + '</h2>' +
    '<p class="d-sub">' + esc(row.category || 'Uncategorized') + ' · ' + esc((row.chains || []).join(', ') || '—') + '</p>';

  if (isLive) {
    html += '<div class="d-grid">' +
      cell('TVL', fmtFull(row.tvl_usd)) +
      cell('Market cap', row.mcap_usd == null ? '—' : fmtFull(row.mcap_usd)) +
      cell('7d TVL change', fmtPct(row.change_7d)) +
      cell('Market multiple', row.tvl_usd > 0 && row.mcap_usd != null ? (row.mcap_usd / row.tvl_usd).toFixed(4) + ' ×' : '—') +
      '</div>' +
      '<p class="d-recompute">This protocol already trades, so the market&rsquo;s own market cap is shown — no implied value is modelled for it.</p>';
  } else {
    var rawGrowth = (row.change_7d == null ? 0 : row.change_7d);
    var clamped = clamp(rawGrowth, D.model.growth_floor, D.model.growth_cap);
    var growthMult = 1 + (clamped / 100) * D.model.growth_weight;
    var ageForModel = age == null ? D.model.unknown_age_days : age;
    var matMult = D.model.maturity_floor +
      (Math.min(Math.max(ageForModel, 0), D.model.maturity_days) / D.model.maturity_days) * D.model.maturity_range;
    var recomputed = Math.max(1, Math.round(row.tvl_usd * row.category_multiple * growthMult * matMult));
    var diff = Math.abs(recomputed - row.implied_value_usd);
    var multNote = row.multiple_source === 'category'
      ? 'from its own category (live-token median)'
      : 'global fallback — fewer than 3 live-token protocols in this category, so the global median ' + fmtMult(D.global_multiple) + ' is used';
    html += '<div class="d-grid">' +
      cell('TVL', fmtFull(row.tvl_usd)) +
      cell('7d TVL change', fmtPct(row.change_7d),
        row.change_7d == null ? 'no change recorded; treated as 0%' : 'clamped to ' + fmtPct(clamped) + ' for the model') +
      cell('Age with no token', fmtAge(age),
        age == null ? 'listing date unknown; model uses 365 days' : 'listed ' + (row.listed_at || '')) +
      cell('Category multiple', fmtMult(row.category_multiple) + ' ×', multNote) +
      cell('Growth multiplier', growthMult.toFixed(4) + ' ×', '1 + ' + fmtPct(clamped) + ' × 0.5') +
      cell('Maturity multiplier', matMult.toFixed(4) + ' ×', '0.6 + min(' + ageForModel + ', 1095) / 1095 × 0.4') +
      '<div class="d-cell full"><dt>Implied value</dt><dd class="big">' + fmtFull(row.implied_value_usd) + '</dd></div>' +
      '</div>' +
      '<p class="d-recompute">Recomputed from the figures above: ' + fmtFull(row.tvl_usd) + ' × ' +
      fmtMult(row.category_multiple) + ' × ' + growthMult.toFixed(4) + ' × ' + matMult.toFixed(4) +
      ' = <strong>' + fmtFull(recomputed) + '</strong>. Board value: <strong>' + fmtFull(row.implied_value_usd) +
      '</strong>' + (diff === 0 ? ' — an exact match.' :
        ' — matches to within ' + fmtFull(diff) + ', the rounding of the 4-decimal multiple shown.') + '</p>';
  }

  html += '<h3>Farm plan — 6 steps</h3><ol class="farm">' + steps.map(function (s) {
    var cut = s.indexOf(' Cost: ');
    var action = cut > -1 ? s.slice(0, cut) : s;
    var rest = cut > -1 ? s.slice(cut + 1) : '';
    return '<li>' + esc(action) + (rest ? '<span class="cost">' + esc(rest) + '</span>' : '') + '</li>';
  }).join('') + '</ol>';

  $('#detail-body').innerHTML = html;
  var dlg = $('#detail');
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0; /* showModal focuses the Close button and would scroll the dialog down */
  writeHash(slug);
  function cell(label, value, note) {
    return '<div class="d-cell"><dt>' + label + '</dt><dd>' + value +
      (note ? '<span class="note">' + esc(note) + '</span>' : '') + '</dd></div>';
  }
}

function closeDetailCleanup() { writeHash(null); }

/* ---------------- wiring ---------------- */
function setTab(tab, skipHash) {
  state.tab = tab;
  $('#tab-pre').classList.toggle('active', tab === 'pre');
  $('#tab-live').classList.toggle('active', tab === 'live');
  $('#tab-pre').setAttribute('aria-selected', tab === 'pre' ? 'true' : 'false');
  $('#tab-live').setAttribute('aria-selected', tab === 'live' ? 'true' : 'false');
  renderBoard();
  if (!skipHash) writeHash(null);
}

document.addEventListener('DOMContentLoaded', function () {
  var slug = readHash();
  renderStatic();
  $('#search').value = state.q;
  $('#category').value = state.category;
  setTab(state.tab, true);
  renderBoard();

  $('#search').addEventListener('input', function () {
    state.q = this.value;
    renderBoard();
    writeHash(null);
  });
  $('#category').addEventListener('change', function () {
    state.category = this.value;
    renderBoard();
    writeHash(null);
  });
  $('#tab-pre').addEventListener('click', function () { setTab('pre'); });
  $('#tab-live').addEventListener('click', function () { setTab('live'); });
  $('#detail').addEventListener('close', closeDetailCleanup);

  if (slug) openDetail(slug);
});
