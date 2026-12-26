'use strict';

// Screen stack, main shell (tabs, clock, search), TV lifecycle and start-up.
App.screens = (function () {
  var stack = [];
  return {
    get current() { return stack[stack.length - 1]; },
    reset: function (id, layer) { stack = [{ id: id, layer: layer }]; App.ui.show(id); App.nav.replaceBase(layer); },
    open: function (id, layer) { stack.push({ id: id, layer: layer }); App.ui.show(id); App.nav.push(layer); },
    close: function () {
      if (stack.length < 2) return;
      var top = stack.pop();
      App.nav.pop(top.layer);
      var prev = stack[stack.length - 1];
      App.ui.show(prev.id);
      if (prev.layer.onReturn) prev.layer.onReturn();
    },
  };
})();

App.exitApp = function () {
  try { tizen.application.getCurrentApplication().exit(); } catch (e) { window.close(); }
};

App.consumeAutoBoot = (function () {
  var consumed = false;
  return function () {
    // A reload that applied an update while a channel was in full screen reopens it once.
    var afterUpdate = App.kv.get('dtv.reopenLive', false);
    if (afterUpdate) App.kv.set('dtv.reopenLive', false);
    if (consumed || !(App.prefs.settings.autoBoot || afterUpdate)) return false;
    consumed = true;
    return true;
  };
})();

App.mainScreen = (function () {
  var el = App.el, ui = App.ui;
  var root = App.$('#main');
  var tabs = [['live', 'TV ao vivo'], ['movies', 'Filmes'], ['series', 'Séries'], ['24h', '24 horas'], ['favorites', 'Favoritos'], ['settings', 'Ajustes']];
  var views = null, buttons = {}, active = null, layer = null, built = false, backAt = 0, clockTimer = null;

  function build() {
    built = true;
    views = {
      live: App.liveView(false), movies: App.moviesView, series: App.seriesView,
      '24h': App.liveView(true), favorites: App.favoritesView, settings: App.settingsView,
    };
    var bar = App.$('#tabs');
    tabs.forEach(function (t) {
      buttons[t[0]] = ui.button(t[1], function () { switchTab(t[0]); }, 'tab');
      bar.appendChild(buttons[t[0]]);
    });
    var search = App.$('#btn-search');
    search.appendChild(ui.icon('search'));
    search.appendChild(document.createTextNode('Buscar'));
    search.onclick = openSearch;
  }

  function switchTab(tag) {
    if (active === tag) return;
    if (active) {
      views[active].hide();
      App.$('#' + views[active].root.id).classList.remove('active');
    }
    active = tag;
    App.kv.set('dtv.tab', tag);
    Object.keys(buttons).forEach(function (k) { buttons[k].classList.toggle('selected', k === tag); });
    views[tag].root.classList.add('active');
    views[tag].show();
  }

  function onBack() {
    var focused = App.nav.current();
    if (focused && !App.$('#topbar').contains(focused)) { App.nav.focus(buttons[active]); return; }
    if (Date.now() - backAt < 2000) App.exitApp();
    else { backAt = Date.now(); App.toast('Pressione VOLTAR novamente para sair'); }
  }

  // Search ------------------------------------------------------------------------------
  function openSearch() {
    App.catalog.buildFullLists().catch(function () {});
    var input = el('input', { class: 'input focusable', placeholder: 'Digite o nome do canal, filme ou novela…', autocomplete: 'off' });
    var results = el('div', { class: 'search-results scroll' });
    var overlay = el('div', { class: 'modal' }, [el('div', { class: 'search-box' }, [
      el('div', { class: 'search-bar' }, [ui.icon('search'), input]), results,
    ])]);
    var timer = null, query = '';
    var layer2;
    function close() { overlay.remove(); App.nav.pop(layer2); }

    function row(title, kind, items, render) {
      var list = el('div', { class: 'row-list', 'data-group': kind });
      var offset = 0;
      function add(batch) { batch.forEach(function (i) { list.appendChild(render(i)); }); offset += batch.length; }
      add(items);
      list.navKey = function (key, from) {
        if (key === App.keys.RIGHT && from === list.lastChild) {
          var more = App.catalog.search(query, kind, offset);
          var batch = kind === 'CHANNEL' ? more.channels : kind === 'MOVIE' ? more.movies : more.series;
          if (batch.length) { add(batch); return false; }
        }
        return false;
      };
      return [el('h2', { text: title }), list];
    }

    function render() {
      App.clear(results);
      query = input.value.trim();
      if (query.length < 2) { results.appendChild(el('div', { class: 'none', text: 'Digite pelo menos duas letras para pesquisar' })); return; }
      var r = App.catalog.search(query);
      if (r.channels.length) row('CANAIS AO VIVO', 'CHANNEL', r.channels, function (c) {
        return ui.channel(c, function () { close(); App.playerScreen.openLive(c, App.catalog.allPlaybackChannels(), null); });
      }).forEach(function (n) { results.appendChild(n); });
      if (r.movies.length) row('FILMES', 'MOVIE', r.movies, function (m) {
        return ui.card({ title: m.title, poster: m.poster, fav: m.isFavorite, onClick: function () { close(); App.detailsScreen.open({ movie: m }); } });
      }).forEach(function (n) { results.appendChild(n); });
      if (r.series.length) row('SÉRIES & NOVELAS', 'SERIES', r.series, function (s) {
        return ui.card({ title: s.title, poster: s.poster, fav: s.isFavorite, onClick: function () { close(); App.detailsScreen.open({ series: s }); } });
      }).forEach(function (n) { results.appendChild(n); });
      var empty = !r.channels.length && !r.movies.length && !r.series.length;
      var state = App.catalog.searchState;
      if (empty || state === 'error') {
        results.appendChild(el('div', { class: 'none', text: state === 'loading' ? 'Carregando catálogo completo…' : state === 'error'
          ? 'Não foi possível completar o catálogo. Os itens já carregados continuam disponíveis.' : 'Nenhum resultado para "' + query + '"' }));
      }
    }
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, 300); });
    App.catalog.onChange(function () { if (overlay.isConnected) render(); });
    App.$('#stage').appendChild(overlay);
    layer2 = { root: overlay, initial: input, onBack: close };
    App.nav.push(layer2);
    render();
  }

  return {
    open: function () {
      if (!built) build();
      layer = {
        root: root,
        onBack: onBack,
        onReturn: function () {
          var view = views[active];
          if (view.onReturn) view.onReturn();
          if (view.resumeAfterBackground) view.resumeAfterBackground();
        },
      };
      App.screens.reset('main', layer);
      var saved = App.kv.get('dtv.tab', 'live');
      active = null;
      switchTab(views[saved] ? saved : 'live');
      setTimeout(function () {
        var initial = views[active].initialFocus && views[active].initialFocus();
        App.nav.focus(initial || buttons[active]);
      }, 50);
      clearInterval(clockTimer);
      App.$('#clock').textContent = App.clock();
      clockTimer = setInterval(function () { App.$('#clock').textContent = App.clock(); }, 1000);
      App.catalog.buildFullLists().catch(function () {});
      App.releaseNotes.show().then(App.subscription.opened);
    },
    background: function () { if (active && views[active].hide && (active === 'live' || active === '24h')) App.player.stop(); },
    foreground: function () { if (active && views[active].resumeAfterBackground && App.screens.current && App.screens.current.id === 'main') views[active].resumeAfterBackground(); },
  };
})();

/*
 * Online updates while the app stays open for days (the TV screen is only turned off): look for a new
 * version when the app comes back and every 6 hours, and apply a downloaded one by reloading when the
 * app comes back. A channel in full screen is reopened after the reload; a movie or episode in full
 * screen is never interrupted. This lives here, in code that is updated online, because
 * js/atualizacao.js only changes with a new package.
 */
App.autoUpdate = (function () {
  var CHECK_EVERY_MS = 6 * 3600000, lastCheck = Date.now();
  function check() {
    if (!window.DreamerUpdate) return;
    lastCheck = Date.now();
    DreamerUpdate.check();
  }
  setInterval(function () { if (Date.now() - lastCheck >= CHECK_EVERY_MS) check(); }, 15 * 60000);
  return {
    reload: function () { location.reload(); },
    /** Called when the app becomes visible again; true when it is reloading to apply a version. */
    resumed: function () {
      var info = window.DreamerUpdate && DreamerUpdate.info();
      if (info && info.pending) {
        var open = App.playerScreen.isOpen(), playing = App.player.current;
        if (!open || (playing && playing.live)) {
          if (open && App.kv.get('dtv.tab', 'live') !== '24h') { App.kv.set('dtv.tab', 'live'); App.kv.set('dtv.reopenLive', true); }
          App.autoUpdate.reload();
          return true;
        }
      }
      if (Date.now() - lastCheck >= 60000) check();
      return false;
    },
  };
})();

App.releaseNotes = (function () {
  var SOURCE = 'https://raw.githubusercontent.com/DreamerJP/DreamerTV-Atualizacao/main/tizen/versao.json';
  var SEEN_KEY = 'dtv.notesSeen';

  function lines(value) {
    var list = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
    return list.filter(function (line) { return typeof line === 'string' && line.trim(); })
      .slice(0, 3).map(function (line) { return line.trim().slice(0, 120); });
  }

  return {
    show: function () {
      var info = window.DreamerUpdate && DreamerUpdate.info();
      if (!info || !info.online || App.kv.get(SEEN_KEY, 0) === info.running) return Promise.resolve();
      return App.getJson(SOURCE + '?t=' + Date.now(), { timeout: 10000 }).then(function (manifest) {
        App.kv.set(SEEN_KEY, info.running);
        var notes = lines(manifest && manifest.novidades);
        if (Number(manifest && manifest.versao) !== info.running || !notes.length) return;
        return new Promise(function (done) {
          App.dialog.confirm('Novidades desta versão', notes.map(function (line) { return '• ' + line; }).join('\n'),
            [{ label: 'OK', primary: true, action: done }], done);
        });
      }, function () {});
    },
  };
})();

(function boot() {
  function scale() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080) || 1;
    App.stageScale = s;
    App.$('#stage').style.transform = 'scale(' + s + ')';
  }
  scale();
  window.addEventListener('resize', scale);

  try {
    tizen.tvinputdevice.registerKeyBatch(['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'ChannelUp', 'ChannelDown']);
  } catch (e) {}

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (App.playerScreen.isOpen()) App.playerScreen.background();
      else App.mainScreen.background();
    } else {
      if (App.autoUpdate.resumed()) return;
      App.subscription.opened();
      if (App.playerScreen.isOpen()) App.playerScreen.foreground();
      else App.mainScreen.foreground();
    }
  });

  App.catalog.ready.then(function () { App.loginScreen.open(); });
  if (window.DreamerUpdate) DreamerUpdate.bootOk();
})();
