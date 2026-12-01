(function () {
  var ids = ['nhl', 'pwhl', 'minors', 'beer-league', 'more'], cur = 'nhl';
  var $ = function (i) { return document.getElementById(i); };

  // Storage: saves to the Python server, falls back to this browser if the server is unreachable.
  var store = {
    get: async function (k, d) {
      try {
        var r = await fetch('/api/store/' + encodeURIComponent(k));
        if (!r.ok) throw new Error('bad status');
        var j = await r.json();
        return j.value === null ? d : j.value;
      } catch (e) {
        try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e2) { return d; }
      }
    },
    set: async function (k, v) {
      try {
        var r = await fetch('/api/store/' + encodeURIComponent(k), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: v })
        });
        if (!r.ok) throw new Error('bad status');
        return true;
      } catch (e) {
        try { localStorage.setItem(k, v); return true; } catch (e2) { return false; }
      }
    }
  };

  async function show() {
    var h = location.hash.slice(1);
    cur = ids.indexOf(h) > -1 ? h : 'nhl';
    ids.forEach(function (i) { $(i).classList.toggle('on', i === cur); });
    document.querySelectorAll('#nav a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + cur) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('teamsLabel').textContent = $(cur).getAttribute('data-teams');
    var section = cur;
    var teams = await store.get('teams:' + section, '');
    var notes = await store.get('notes:' + section, '');
    if (section !== cur) return; // person switched tabs while loading
    $('teams').value = teams;
    $('notes').value = notes;
  }

  var timer;
  function saveNotes() {
    clearTimeout(timer);
    var section = cur, teams = $('teams').value, notes = $('notes').value;
    timer = setTimeout(async function () {
      var a = await store.set('teams:' + section, teams);
      var b = await store.set('notes:' + section, notes);
      $('saved').textContent = a && b ? 'Saved.' : 'Could not save.';
    }, 400);
  }
  $('teams').addEventListener('input', saveNotes);
  $('notes').addEventListener('input', saveNotes);

  var games = [];
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function render() {
    var w = 0, l = 0, t = 0, g = 0, a = 0;
    games.forEach(function (x) {
      if (x.gf > x.ga) w++; else if (x.gf < x.ga) l++; else t++;
      g += x.mg; a += x.ma;
    });
    $('stats').innerHTML = [['Record', w + '-' + l + '-' + t], ['Games', games.length], ['Goals', g], ['Assists', a], ['Points', g + a]]
      .map(function (s) { return '<div class="stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>'; }).join('');
    $('log').innerHTML = games.length ? games.map(function (x, i) {
      var c = x.gf > x.ga ? 'W' : x.gf < x.ga ? 'L' : 'T';
      return '<div class="game"><div class="res ' + c + '">' + c + ' ' + x.gf + '-' + x.ga + '</div><div style="flex:1"><b>vs ' + esc(x.o || 'Opponent') + '</b>'
        + '<small>' + esc(x.d || 'No date') + ' · ' + x.mg + 'G ' + x.ma + 'A' + (x.n ? ' · ' + esc(x.n) : '') + '</small></div>'
        + '<button class="ghost" data-i="' + i + '" aria-label="Delete game">Delete</button></div>';
    }).join('') : '<div class="empty">No games yet. Fill in the form above and save your first game.</div>';
  }
  function saveGames() { return store.set('games', JSON.stringify(games)); }

  $('add').addEventListener('click', function () {
    var n = function (i) { return Math.max(0, parseInt($(i).value, 10) || 0); };
    games.unshift({ d: $('gd').value, o: $('go').value.trim(), gf: n('gf'), ga: n('ga'), mg: n('mg'), ma: n('ma'), n: $('gn').value.trim() });
    saveGames();
    ['go', 'gn'].forEach(function (i) { $(i).value = ''; });
    ['gf', 'ga', 'mg', 'ma'].forEach(function (i) { $(i).value = 0; });
    render();
  });
  $('log').addEventListener('click', function (e) {
    var i = e.target.getAttribute('data-i');
    if (i === null) return;
    games.splice(+i, 1);
    saveGames();
    render();
  });

  window.addEventListener('hashchange', show);
  (async function init() {
    try { games = JSON.parse(await store.get('games', '[]')) || []; } catch (e) { games = []; }
    render();
    show();
  })();
})();
