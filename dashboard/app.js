// Token Radar dashboard: reads window.RADAR (written by main.ts as data.js), renders the board,
// the model, the detail view and the live-token view. No fetch, no network, no framework.
//
// The farm plan is generated in the page from the same row figures the program's model uses
// (category, chains, TVL, age), with the same constants, so the plan on screen is the plan in
// board.json. A hash opens a state for screenshots: #detail=<slug>, #scope=watchlist|early|all,
// #cat=<category>.

(function () {
  'use strict';
  var D = window.RADAR;
  var boardEl = document.getElementById('rows');
  var detailEl = document.getElementById('detail');
  if (!D || !D.rows) {
    boardEl.innerHTML = '<tr><td colspan="7">No radar data. Run main.ts first.</td></tr>';
    return;
  }

  // ------------------------------------------------------------ formatting

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtUsd(n) {
    if (n == null) return '—';
    var abs = Math.abs(n);
    if (abs >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) {
    if (n == null) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days == null) return '—';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.round(days / 30) + 'mo';
    return (days / 365).toFixed(1) + 'y';
  }
  function chainShort(chains) {
    var list = chains || [];
    if (list.length === 0) return '—';
    if (list.length <= 4) return list.join(', ');
    return list.slice(0, 4).join(', ') + ' +' + (list.length - 4) + ' more';
  }
  function clsPct(n) { return n == null ? '' : (n >= 0 ? 'up' : 'down'); }

  // ------------------------------------------------------------ farm plan (same model as lib/model.ts)

  function capitalFor(tvl) {
    if (tvl >= 5000000000) return 250;
    if (tvl >= 1000000000) return 150;
    if (tvl >= 100000000) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age == null) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function chainOf(r) { return r.chains && r.chains.length > 0 ? r.chains[0] : 'its main chain'; }
  function actionFor(r, capital, chain) {
    var c = (r.category || '').toLowerCase();
    var name = r.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + '\'s main pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + ' of the chain\'s staking asset through ' + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the protocol\'s yield asset on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('basis') >= 0 || c.indexOf('trading') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and open one small position.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function weeklyFor(r) {
    var c = (r.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'a deposit, a borrow or a repayment';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'a swap or a liquidity change';
    if (c.indexOf('bridge') >= 0) return 'a small bridge in either direction';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'a stake top-up or a reward claim';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'one small trade or a margin change';
    if (c.indexOf('prediction') >= 0) return 'one market position';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'a vault deposit or a withdrawal';
    if (c.indexOf('stable') >= 0) return 'a mint, a redeem or a swap';
    if (c.indexOf('rwa') >= 0) return 'a mint or a transfer of the yield asset';
    if (c.indexOf('insurance') >= 0) return 'a cover check or a policy renewal';
    return 'a deposit, a swap or a vote';
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s += ' Hold the position and check the protocol\'s own page.';
    return s;
  }
  function farmSteps(r) {
    var chain = chainOf(r);
    var capital = capitalFor(r.tvl_usd);
    var hold = holdDaysFor(r.age_days);
    var action = actionFor(r, capital, chain);
    var weekly = weeklyFor(r);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: action, cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as ' + weekly + ', so the wallet stays active.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open the protocol\'s own points or rewards page and claim only from the link it publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' },
    ].map(stepText);
  }

  // ------------------------------------------------------------ state

  var state = { q: '', cat: '', chain: '', scope: 'all', sort: 'implied', selected: null };
  var qEl = document.getElementById('q');
  var catEl = document.getElementById('cat');
  var chainEl = document.getElementById('chain');
  var scopeEl = document.getElementById('scope');
  var sortEl = document.getElementById('sort');

  function uniq(list) {
    var seen = {};
    var out = [];
    list.forEach(function (v) { if (v && !seen[v]) { seen[v] = true; out.push(v); } });
    return out.sort();
  }
  uniq(D.rows.map(function (r) { return r.category; })).forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; catEl.appendChild(o);
  });
  var allChains = [];
  D.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { allChains.push(c); }); });
  uniq(allChains).forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; chainEl.appendChild(o);
  });

  // A hash opens a state for screenshots: #detail=<slug>, #scope=watchlist|early|all, #cat=<category>.
  (function fromHash() {
    var h = window.location.hash.replace(/^#/, '');
    h.split('&').forEach(function (part) {
      var kv = part.split('=');
      if (kv.length !== 2) return;
      var k = decodeURIComponent(kv[0]);
      var v = decodeURIComponent(kv[1]);
      if (k === 'detail') state.selected = v;
      if (k === 'scope' && (v === 'watchlist' || v === 'early' || v === 'all')) state.scope = v;
      if (k === 'cat') state.cat = v;
    });
    scopeEl.value = state.scope;
    if (state.cat) catEl.value = state.cat;
  })();

  // ------------------------------------------------------------ stats and model

  document.getElementById('stats').innerHTML =
    '<div><dt>Watchlist</dt><dd>' + D.watchlist_size + '</dd></div>' +
    '<div><dt>Board rows</dt><dd>' + D.board_size + '</dd></div>' +
    '<div><dt>Early rows</dt><dd>' + D.early_size + '</dd></div>' +
    '<div><dt>Total implied</dt><dd>' + fmtUsd(D.total_implied_value_usd) + '</dd></div>' +
    '<div><dt>Snapshot</dt><dd>' + esc(D.as_of) + '</dd></div>';

  var peerCats = Object.keys(D.peer_multiples).sort();
  var half = Math.ceil(peerCats.length / 2);
  function peerTable(cats) {
    return '<table><thead><tr><th>Category</th><th>Peer multiple</th></tr></thead><tbody>' +
      cats.map(function (c) { return '<tr><td>' + esc(c) + '</td><td>' + D.peer_multiples[c].toFixed(2) + 'x</td></tr>'; }).join('') +
      '</tbody></table>';
  }
  document.getElementById('model').innerHTML =
    '<h2>How the value is worked out — model ' + esc(D.model_version) + '</h2>' +
    '<p>Each protocol is worth what its live peers trade for, per dollar of TVL, adjusted for growth, age and chain span. No name is special-cased.</p>' +
    '<p><code>peer = median mcap / TVL of live tokens in the category (min 3 peers, else the global median ' + D.global_peer_multiple.toFixed(2) + 'x, clamped 0.02–1.50x)</code></p>' +
    '<p><code>implied = TVL x peer x (1 + growth x 0.5) x (0.6 + age / 1095 x 0.4) x (1 + 0.02 per extra chain, max 1.10)</code></p>' +
    '<p>Growth is the 7-day TVL change, clamped to -60%…+120%. Age is days since first tracked, unknown counts as 365. Protocols whose token already trades are kept apart below, at the market\'s own value — never ranked as launches.</p>' +
    '<div class="peers">' + peerTable(peerCats.slice(0, half)) + peerTable(peerCats.slice(half)) + '</div>';

  // ------------------------------------------------------------ board

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && (!r.chains || r.chains.indexOf(state.chain) < 0)) return false;
      if (state.scope === 'watchlist' && !r.watchlist) return false;
      if (state.scope === 'early' && r.watchlist) return false;
      return true;
    });
    var key = state.sort;
    rows.sort(function (a, b) {
      if (key === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (key === 'growth') return (b.change_7d == null ? -1e9 : b.change_7d) - (a.change_7d == null ? -1e9 : a.change_7d);
      if (key === 'age') return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days);
      if (key === 'name') return a.name < b.name ? -1 : 1;
      if (key === 'category') return (a.category || '') < (b.category || '') ? -1 : 1;
      if (key === 'rank') return a.rank - b.rank;
      return b.implied_value_usd - a.implied_value_usd;
    });
    return rows;
  }

  function renderBoard() {
    var rows = filtered();
    boardEl.innerHTML = rows.map(function (r) {
      var badge = r.watchlist ? '<span class="badge">WATCHLIST</span>' : '<span class="badge early">EARLY</span>';
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.selected === r.slug ? ' class="sel"' : '') + '>' +
        '<td>' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + '</span>' + badge + '<br><span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc((r.chains || []).slice(0, 3).join(', ') || '—') + '</td>' +
        '<td>' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="' + clsPct(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td><b>' + fmtUsd(r.implied_value_usd) + '</b></td></tr>';
    }).join('');
    document.getElementById('count').textContent = rows.length + ' of ' + D.board_size + ' rows shown' +
      (state.scope === 'watchlist' ? ' — watchlist only' : state.scope === 'early' ? ' — early rows only' : '') + '.';
    boardEl.querySelectorAll('tr').forEach(function (tr) {
      tr.addEventListener('click', function () {
        state.selected = tr.getAttribute('data-slug');
        renderBoard();
        renderDetail();
        detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // ------------------------------------------------------------ detail

  function renderDetail() {
    if (!state.selected) { detailEl.innerHTML = ''; return; }
    var r = null;
    D.rows.forEach(function (x) { if (x.slug === state.selected) r = x; });
    if (!r) { detailEl.innerHTML = ''; return; }
    var steps = farmSteps(r).map(function (s, i) {
      var m = s.match(/^(.*) Cost: (.*)\. Time: (.*)\.$/);
      var text = m ? m[1] : s;
      var cost = m ? m[2] : '';
      var time = m ? m[3] : '';
      return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(text) +
        (cost ? ' <br><span class="slug">Cost: ' + esc(cost) + ' · Time: ' + esc(time) + '</span>' : '') + '</li>';
    }).join('');
    detailEl.innerHTML =
      '<h2>#' + r.rank + ' — ' + esc(r.name) + '</h2>' +
      '<p class="sub">' + esc(r.slug) + ' · ' + (r.watchlist ? 'Watchlist' : 'Early radar') + ' · Implied launch value <b>' + fmtUsd(r.implied_value_usd) + '</b></p>' +
      '<p class="facts"><span>Category <b>' + esc(r.category || '—') + '</b></span>' +
      '<span>Chains <b>' + esc(chainShort(r.chains)) + '</b></span>' +
      '<span>TVL <b>' + fmtUsd(r.tvl_usd) + '</b></span>' +
      '<span>7d <b class="' + clsPct(r.change_7d) + '">' + fmtPct(r.change_7d) + '</b></span>' +
      '<span>Listed <b>' + esc(r.listed_at || '—') + '</b></span>' +
      '<span>Age <b>' + fmtAge(r.age_days) + '</b></span></p>' +
      '<h3>The value, step by step</h3>' +
      '<table><tbody>' +
      '<tr><th>TVL</th><td>' + fmtUsd(r.tvl_usd) + '</td></tr>' +
      '<tr><th>Peer multiple (' + esc(r.category || 'no category') + ')</th><td>' + r.peer_multiple.toFixed(2) + 'x</td></tr>' +
      '<tr><th>Base value (TVL x peer)</th><td>' + fmtUsd(r.base_value_usd) + '</td></tr>' +
      '<tr><th>Growth multiplier (7d ' + fmtPct(r.change_7d) + ')</th><td>' + r.growth_multiplier.toFixed(2) + 'x</td></tr>' +
      '<tr><th>Maturity multiplier (' + fmtAge(r.age_days) + ' with no token)</th><td>' + r.maturity_multiplier.toFixed(2) + 'x</td></tr>' +
      '<tr><th>Chain multiplier (' + (r.chains || []).length + ' chain' + ((r.chains || []).length === 1 ? '' : 's') + ')</th><td>' + r.chain_multiplier.toFixed(2) + 'x</td></tr>' +
      '<tr><th>Implied launch value</th><td><b>' + fmtUsd(r.implied_value_usd) + '</b></td></tr>' +
      '</tbody></table>' +
      '<h3>How to farm it</h3><ol>' + steps + '</ol>' +
      '<p class="warn">This protocol records no token in the snapshot — that is the snapshot\'s record, not a promise of a launch. Never pay to claim, and never farm with money you cannot afford to lose.</p>';
  }

  // ------------------------------------------------------------ live tokens

  document.getElementById('live').innerHTML =
    '<h2>Already trading — the market\'s own values</h2>' +
    '<p>These protocols already have a token, so they are not ranked as launches. Their market caps are the peers the model is valued against.</p>' +
    '<table><thead><tr><th>Protocol</th><th>Category</th><th>TVL</th><th>Market cap</th><th>7d</th></tr></thead><tbody>' +
    D.live.map(function (p) {
      return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.category || '—') + '</td><td>' +
        fmtUsd(p.tvl_usd) + '</td><td>' + fmtUsd(p.mcap_usd) + '</td><td class="' + clsPct(p.change_7d) + '">' + fmtPct(p.change_7d) + '</td></tr>';
    }).join('') + '</tbody></table>';

  document.getElementById('source').textContent =
    'Snapshot: DefiLlama protocols, fetched ' + D.as_of + '. Watchlist floor ' + fmtUsd(D.floor_usd) + '. Model ' + D.model_version + '.';

  // ------------------------------------------------------------ controls

  qEl.addEventListener('input', function () { state.q = qEl.value; renderBoard(); });
  catEl.addEventListener('change', function () { state.cat = catEl.value; renderBoard(); });
  chainEl.addEventListener('change', function () { state.chain = chainEl.value; renderBoard(); });
  scopeEl.addEventListener('change', function () { state.scope = scopeEl.value; renderBoard(); });
  sortEl.addEventListener('change', function () { state.sort = sortEl.value; renderBoard(); });
  document.querySelectorAll('#board th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = th.getAttribute('data-sort');
      state.sort = k === 'chains' ? 'implied' : k;
      if (sortEl.querySelector('option[value="' + state.sort + '"]')) sortEl.value = state.sort;
      renderBoard();
    });
  });

  renderBoard();
  renderDetail();
})();
