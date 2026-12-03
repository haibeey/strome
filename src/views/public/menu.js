  var GLOBE = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.1"><circle cx="8" cy="8" r="6.3"/><ellipse cx="8" cy="8" rx="2.9" ry="6.3"/><path d="M1.7 8h12.6"/></svg>';

  var tabsEl = document.getElementById('tabs');
  var addr = document.getElementById('address');
  var suggestionsEl = document.getElementById('suggestions');
  var backBtn = document.getElementById('back');
  var forwardBtn = document.getElementById('forward');
  var state = { tabs: [], url: '', canBack: false, canForward: false };
  var editing = false;
  var suggestions = [];
  var selectedSuggestion = -1;

  function query(req) {
    if (window.cefQuery) {
      window.cefQuery({ request: req, onSuccess: function () {}, onFailure: function () {} });
    }
  }

  function queryWithResult(req, cb) {
    if (window.cefQuery) {
      window.cefQuery({ request: req, onSuccess: cb, onFailure: function () { cb(''); } });
    } else {
      cb('');
    }
  }

  function hideSuggestions() {
    suggestions = [];
    selectedSuggestion = -1;
    suggestionsEl.textContent = '';
    suggestionsEl.classList.remove('show');
  }

  function renderSuggestions() {
    suggestionsEl.textContent = '';
    if (!suggestions.length) { hideSuggestions(); return; }
    for (var i = 0; i < suggestions.length; i++) {
      (function (idx) {
        var s = suggestions[idx];
        var item = document.createElement('div');
        item.className = 'suggestion' + (idx === selectedSuggestion ? ' selected' : '');
        var t = document.createElement('div');
        t.className = 's-title';
        t.textContent = s.title || s.url || '';
        var u = document.createElement('div');
        u.className = 's-url';
        u.textContent = s.url || '';
        item.appendChild(t);
        item.appendChild(u);
        item.addEventListener('mousedown', function (e) {
          e.preventDefault();
          editing = false;
          hideSuggestions();
          query('navigate|' + s.url);
          addr.blur();
        });
        suggestionsEl.appendChild(item);
      })(i);
    }
    suggestionsEl.classList.add('show');
  }

  function fetchSuggestions(value) {
    queryWithResult('suggest|' + value, function (res) {
      var items = [];
      try { items = JSON.parse(res) || []; } catch (e) { items = []; }
      suggestions = items;
      selectedSuggestion = -1;
      renderSuggestions();
    });
  }

  function startRename(titleEl, t) {
    if (titleEl.dataset.editing) return;
    titleEl.dataset.editing = '1';
    var original = t.title || 'New Tab';
    titleEl.contentEditable = 'true';
    titleEl.focus();
    var range = document.createRange();
    range.selectNodeContents(titleEl);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);

    function finish(commit) {
      if (!titleEl.dataset.editing) return;
      delete titleEl.dataset.editing;
      titleEl.contentEditable = 'false';
      var value = (titleEl.textContent || '').replace(/\s+/g, ' ').trim();
      if (!commit || value === '' || value === original) {
        titleEl.textContent = original;
        if (commit && value === '') { value = ''; }
        if (!commit || value === original) return;
      }
      query('renametab|' + t.id + '|' + value);
    }

    titleEl.addEventListener('blur', function onBlur() {
      titleEl.removeEventListener('blur', onBlur);
      finish(true);
    });
    titleEl.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); titleEl.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); titleEl.textContent = original; finish(false); titleEl.blur(); }
    });
  }

  function makeTab(t) {
    var el = document.createElement('div');
    el.className = 'tab' + (t.active ? ' active' : '');
    var fav = document.createElement('span');
    fav.className = 'favicon';
    fav.innerHTML = GLOBE;
    var title = document.createElement('span');
    title.className = 'title';
    title.textContent = t.title || 'New Tab';
    title.addEventListener('dblclick', function (e) { e.stopPropagation(); startRename(title, t); });
    title.addEventListener('mousedown', function (e) { if (title.dataset.editing) e.stopPropagation(); });
    title.addEventListener('click', function (e) { if (title.dataset.editing) e.stopPropagation(); });
    var close = document.createElement('span');
    close.className = 'close';
    close.textContent = '\u00D7';
    close.addEventListener('click', function (e) { e.stopPropagation(); query('close|' + t.id); });
    el.appendChild(fav);
    el.appendChild(title);
    el.appendChild(close);
    el.addEventListener('click', function () { if (!t.active && !title.dataset.editing) query('activate|' + t.id); });
    return el;
  }

  // A mouse wheel scrolls the tab strip sideways when tabs overflow.
  tabsEl.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      tabsEl.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  function render() {
    if (!tabsEl.querySelector('.title[data-editing]')) {
      tabsEl.textContent = '';
      for (var i = 0; i < state.tabs.length; i++) tabsEl.appendChild(makeTab(state.tabs[i]));
      var plus = document.createElement('div');
      plus.className = 'iconbtn';
      plus.textContent = '+';
      plus.title = 'New tab';
      plus.addEventListener('click', function () { query('newtab'); });
      tabsEl.appendChild(plus);
      var active = tabsEl.querySelector('.tab.active');
      if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    backBtn.classList.toggle('disabled', !state.canBack);
    forwardBtn.classList.toggle('disabled', !state.canForward);
    if (!editing) addr.value = state.url || '';
  }

  window.strome = {
    update: function (s) { state = s || state; render(); },
    focusAddress: function () { editing = true; addr.focus(); addr.select(); fetchSuggestions(addr.value || ''); }
  };

  addr.addEventListener('focus', function () { editing = true; fetchSuggestions(addr.value || ''); });
  addr.addEventListener('blur', function () { editing = false; addr.value = state.url || ''; hideSuggestions(); });
  addr.addEventListener('input', function () { fetchSuggestions(addr.value || ''); });
  addr.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && suggestions.length) {
      e.preventDefault();
      selectedSuggestion = Math.min(selectedSuggestion + 1, suggestions.length - 1);
      renderSuggestions();
    } else if (e.key === 'ArrowUp' && suggestions.length) {
      e.preventDefault();
      selectedSuggestion = Math.max(selectedSuggestion - 1, -1);
      renderSuggestions();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var target = (selectedSuggestion >= 0 && suggestions[selectedSuggestion]) ? suggestions[selectedSuggestion].url : addr.value;
      editing = false;
      hideSuggestions();
      query('navigate|' + target);
      addr.blur();
    } else if (e.key === 'Escape') {
      hideSuggestions();
      addr.blur();
    }
  });
  backBtn.addEventListener('click', function () { query('back'); });
  forwardBtn.addEventListener('click', function () { query('forward'); });
  document.getElementById('reload').addEventListener('click', function () { query('reload'); });

  query('ready');
