/* ==========================================================================
   Musical Lyrics & Translation Library — Main Portal Engine
   Handles: Global 262-song full-text search, Category filtering & sorting,
            Recently viewed & Bookmarks shelf, Random Spotlight, Theme toggle
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    theme: 'ml_theme',
    bookmarks: 'ml_bookmarks',
    recent: 'ml_recent',
  };

  let activeCategory = 'all';
  let activeSort = 'featured';
  let activeShelfTab = 'recent';
  let searchLimit = 18;
  let lastSearchResults = [];
  let lastSearchQuery = '';

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightText(str, query) {
    if (str == null) return '';
    const text = String(str);
    if (!query) return escapeHtml(text);
    try {
      const re = new RegExp(escapeRegex(query), 'gi');
      let out = '';
      let last = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) break;
        out += escapeHtml(text.slice(last, m.index));
        out += '<mark class="hl">' + escapeHtml(m[0]) + '</mark>';
        last = m.index + m[0].length;
      }
      out += escapeHtml(text.slice(last));
      return out;
    } catch (_) {
      return escapeHtml(text);
    }
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  /* ---------- Theme ---------- */
  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(STORAGE_KEYS.theme, t); } catch (_) {}
    const btn = document.getElementById('portalThemeBtn');
    if (btn) {
      btn.innerHTML = t === 'light' ? '🌙 <span>다크</span>' : '☀️ <span>라이트</span>';
    }
  }

  /* ---------- Personal Shelf (Recent / Bookmarks) ---------- */
  function renderPersonalShelf() {
    const shelf = document.getElementById('personalShelf');
    const itemsEl = document.getElementById('shelfItems');
    const recent = readJson(STORAGE_KEYS.recent, []);
    const bookmarks = readJson(STORAGE_KEYS.bookmarks, []);

    const tabRecent = document.getElementById('shelfTabRecent');
    const tabBm = document.getElementById('shelfTabBookmarks');
    if (tabRecent) tabRecent.textContent = `🕒 최근 감상 (${recent.length})`;
    if (tabBm) tabBm.textContent = `★ 즐겨찾기 (${bookmarks.length})`;

    if (recent.length === 0 && bookmarks.length === 0) {
      shelf.classList.remove('visible');
      return;
    }
    shelf.classList.add('visible');

    if (activeShelfTab === 'recent' && recent.length === 0 && bookmarks.length > 0) {
      activeShelfTab = 'bookmarks';
    } else if (activeShelfTab === 'bookmarks' && bookmarks.length === 0 && recent.length > 0) {
      activeShelfTab = 'recent';
    }

    tabRecent.classList.toggle('active', activeShelfTab === 'recent');
    tabBm.classList.toggle('active', activeShelfTab === 'bookmarks');

    const list = activeShelfTab === 'bookmarks' ? bookmarks : recent;
    const clearBtn = document.getElementById('shelfClearBtn');
    if (clearBtn) {
      clearBtn.style.display = activeShelfTab === 'recent' && recent.length > 0 ? 'inline-block' : 'none';
    }

    if (list.length === 0) {
      itemsEl.innerHTML = '<div style="font-size:0.82rem;color:var(--text-muted);padding:8px 4px;">저장된 넘버가 없습니다.</div>';
      return;
    }

    itemsEl.innerHTML = list.map(item => `
      <a class="shelf-card" href="./${encodeURIComponent(item.musical)}/index.html#song=${item.id}">
        <div class="shelf-card-top">${escapeHtml(item.musicalName || item.musical)} · #${String(item.id).padStart(2, '0')}</div>
        <div class="shelf-card-title">${escapeHtml(item.title)}</div>
        <div class="shelf-card-sub">${escapeHtml(item.title_kr)}</div>
      </a>
    `).join('');
  }

  /* ---------- Global 262-Song Full-Text Search ---------- */
  function performGlobalSearch(rawQuery) {
    const query = rawQuery.trim();
    const panel = document.getElementById('searchResultsPanel');
    const clearBtn = document.getElementById('globalSearchClear');
    const kbdHint = document.getElementById('globalSearchKbd');

    clearBtn.classList.toggle('visible', query.length > 0);
    if (kbdHint) kbdHint.style.display = query.length > 0 ? 'none' : '';

    if (!query) {
      panel.classList.remove('visible');
      lastSearchResults = [];
      lastSearchQuery = '';
      return;
    }

    const index = window.GLOBAL_SEARCH_INDEX || [];
    const q = query.toLowerCase();
    const matches = [];

    for (let i = 0; i < index.length; i++) {
      const entry = index[i];
      let score = 0;
      let snippetEn = '';
      let snippetKr = '';

      if (entry.t.toLowerCase().includes(q) || entry.tk.toLowerCase().includes(q)) {
        score += 100;
      }
      if (entry.mn.toLowerCase().includes(q) || entry.mk.toLowerCase().includes(q)) {
        score += 40;
      }
      if (entry.ch && entry.ch.toLowerCase().includes(q)) {
        score += 30;
      }

      const enArr = entry.en || [];
      const krArr = entry.kr || [];
      for (let j = 0; j < enArr.length; j++) {
        const eLine = enArr[j] || '';
        const kLine = krArr[j] || '';
        if (eLine.toLowerCase().includes(q) || kLine.toLowerCase().includes(q)) {
          score += 15;
          if (!snippetEn) {
            snippetEn = eLine;
            snippetKr = kLine;
          }
          break;
        }
      }

      if (score > 0) {
        matches.push({ entry, score, snippetEn, snippetKr });
      }
    }

    matches.sort((a, b) => b.score - a.score || a.entry.id - b.entry.id);
    lastSearchResults = matches;
    lastSearchQuery = query;
    searchLimit = 18;
    renderSearchResults();
  }

  function renderSearchResults() {
    const panel = document.getElementById('searchResultsPanel');
    const header = document.getElementById('searchResultsHeader');
    const grid = document.getElementById('searchResultsGrid');
    const moreWrap = document.getElementById('searchMoreWrap');

    panel.classList.add('visible');

    if (lastSearchResults.length === 0) {
      header.innerHTML = `<span>🔍 <strong>"${escapeHtml(lastSearchQuery)}"</strong> 검색 결과 없음</span>`;
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--text-muted);font-size:0.88rem;">일치하는 곡 제목, 캐릭터 또는 가사를 찾지 못했습니다. 다른 키워드로 검색해 보세요.</div>`;
      moreWrap.innerHTML = '';
      return;
    }

    header.innerHTML = `
      <span>🔍 <strong>"${escapeHtml(lastSearchQuery)}"</strong> 통합 검색 결과 — 총 <strong>${lastSearchResults.length}곡</strong> 일치</span>
      <span style="font-size:0.78rem;color:var(--text-muted);">클릭 시 해당 넘버의 일치 가사로 바로 이동합니다</span>
    `;

    const slice = lastSearchResults.slice(0, searchLimit);
    grid.innerHTML = slice.map(({ entry, snippetEn, snippetKr }) => {
      const href = `./${encodeURIComponent(entry.m)}/index.html#song=${entry.id}&q=${encodeURIComponent(lastSearchQuery)}`;
      const snippetHtml = snippetEn || snippetKr
        ? `<div class="sr-snippet">
             ${snippetEn ? `<span class="en-snip">${highlightText(snippetEn, lastSearchQuery)}</span>` : ''}
             ${snippetKr ? `<span>${highlightText(snippetKr, lastSearchQuery)}</span>` : ''}
           </div>`
        : '';
      return `
        <a class="search-result-item" href="${href}">
          <div class="sr-meta">
            <span class="sr-musical-pill">
              <span class="sr-dot" style="background:${escapeHtml(entry.c)}"></span>
              ${escapeHtml(entry.mk)}
            </span>
            <span class="sr-track">${entry.g ? escapeHtml(entry.g) + ' · ' : ''}Track ${String(entry.id).padStart(2, '0')}</span>
          </div>
          <div class="sr-title">${highlightText(entry.t, lastSearchQuery)}</div>
          <div class="sr-title-kr">${highlightText(entry.tk, lastSearchQuery)}</div>
          ${snippetHtml}
        </a>
      `;
    }).join('');

    if (lastSearchResults.length > searchLimit) {
      const rem = lastSearchResults.length - searchLimit;
      moreWrap.innerHTML = `<button type="button" class="nav-pill-btn" id="btnShowMoreResults">검색 결과 더 보기 (+${rem}곡)</button>`;
      document.getElementById('btnShowMoreResults').addEventListener('click', () => {
        searchLimit += 24;
        renderSearchResults();
      });
    } else {
      moreWrap.innerHTML = '';
    }
  }

  /* ---------- Random Song Spotlight ---------- */
  function rollRandomSpotlight() {
    const index = window.GLOBAL_SEARCH_INDEX || [];
    if (!index.length) return;
    const pick = index[Math.floor(Math.random() * index.length)];
    const enLines = pick.en || [];
    const krLines = pick.kr || [];
    let quoteIdx = 0;
    for (let i = 0; i < enLines.length; i++) {
      if (enLines[i].length >= 18 && !/^\(/.test(enLines[i])) {
        quoteIdx = i;
        break;
      }
    }
    const bar = document.getElementById('spotlightBar');
    document.getElementById('spotlightLabel').textContent = `🎲 오늘의 추천 넘버 · ${pick.mk} (${pick.mn}) #${String(pick.id).padStart(2, '0')}`;
    document.getElementById('spotlightTitle').textContent = `${pick.t} — ${pick.tk}`;
    document.getElementById('spotlightQuote').textContent = enLines[quoteIdx]
      ? `"${enLines[quoteIdx]}" — ${krLines[quoteIdx] || ''}`
      : '';
    document.getElementById('spotlightGoBtn').href = `./${encodeURIComponent(pick.m)}/index.html#song=${pick.id}`;
    bar.classList.add('visible');
    bar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------- Musical Cards Filter & Sort ---------- */
  function updateCatalog() {
    const container = document.getElementById('cardsContainer');
    const cards = Array.from(container.querySelectorAll('.card'));

    cards.forEach(card => {
      const cats = (card.dataset.categories || '').split(',');
      const visible = activeCategory === 'all' || cats.includes(activeCategory);
      card.style.display = visible ? '' : 'none';
    });

    cards.sort((a, b) => {
      if (activeSort === 'songs') {
        return Number(b.dataset.songs) - Number(a.dataset.songs);
      }
      if (activeSort === 'lines') {
        return Number(b.dataset.lines) - Number(a.dataset.lines);
      }
      if (activeSort === 'title') {
        return (a.dataset.title || '').localeCompare(b.dataset.title || '', 'ko');
      }
      return Number(a.dataset.order) - Number(b.dataset.order);
    });

    cards.forEach(card => container.appendChild(card));
  }

  /* ---------- Init ---------- */
  function initPortal() {
    const savedTheme = (() => { try { return localStorage.getItem(STORAGE_KEYS.theme); } catch (_) { return null; } })();
    applyTheme(savedTheme || 'dark');

    document.getElementById('portalThemeBtn').addEventListener('click', () => {
      const curr = document.documentElement.getAttribute('data-theme');
      applyTheme(curr === 'light' ? 'dark' : 'light');
    });

    document.getElementById('btnRandomSong').addEventListener('click', rollRandomSpotlight);
    document.getElementById('spotlightRerollBtn').addEventListener('click', rollRandomSpotlight);

    // Search events
    const searchInput = document.getElementById('globalSearchInput');
    searchInput.addEventListener('input', () => performGlobalSearch(searchInput.value));
    document.getElementById('globalSearchClear').addEventListener('click', () => {
      searchInput.value = '';
      performGlobalSearch('');
      searchInput.focus();
    });

    document.querySelectorAll('.suggestion-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        searchInput.value = chip.dataset.q;
        performGlobalSearch(chip.dataset.q);
        searchInput.focus();
      });
    });

    // Shelf tabs
    document.getElementById('shelfTabRecent').addEventListener('click', () => {
      activeShelfTab = 'recent';
      renderPersonalShelf();
    });
    document.getElementById('shelfTabBookmarks').addEventListener('click', () => {
      activeShelfTab = 'bookmarks';
      renderPersonalShelf();
    });
    document.getElementById('shelfClearBtn').addEventListener('click', () => {
      try { localStorage.removeItem(STORAGE_KEYS.recent); } catch (_) {}
      renderPersonalShelf();
    });
    renderPersonalShelf();

    // Filter pills & Sort
    document.querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.category;
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b === btn));
        updateCatalog();
      });
    });

    document.getElementById('sortSelect').addEventListener('change', e => {
      activeSort = e.target.value;
      updateCatalog();
    });

    // Global keyboard shortcut: / or Cmd+K / Ctrl+K
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
        return;
      }
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape' && isInput) {
        if (searchInput.value) {
          searchInput.value = '';
          performGlobalSearch('');
        }
        searchInput.blur();
        return;
      }
      if (!isInput && e.key === '/') {
        e.preventDefault();
        searchInput.focus();
      }
    });

    // Refresh shelf if returning via back-forward cache
    window.addEventListener('pageshow', renderPersonalShelf);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPortal);
  } else {
    initPortal();
  }
})();
