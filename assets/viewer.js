/* ==========================================================================
   Musical Lyrics & Translation Library — Shared Interactive Viewer Engine
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    theme: 'ml_theme',
    viewMode: 'ml_view_mode',
    fontStep: 'ml_font_step',
    bookmarks: 'ml_bookmarks',
    recent: 'ml_recent',
  };

  const FONT_SCALES = [0.9, 1, 1.12, 1.26];

  const ALL_MUSICALS = [
    { slug: 'hamilton', label: '★ Hamilton (해밀턴)' },
    { slug: 'six', label: '👑 SIX (식스)' },
    { slug: 'back_to_the_future', label: '⚡ Back to the Future' },
    { slug: 'wicked', label: '🧙‍♀️ Wicked (위키드)' },
    { slug: 'dear_evan_hansen', label: '👕 Dear Evan Hansen' },
    { slug: 'heathers', label: '💄 Heathers (헤더스)' },
    { slug: 'in_the_heights', label: '☕ In the Heights' },
    { slug: 'hadestown', label: '🎺 Hadestown (하데스타운)' },
    { slug: 'rent', label: '🎸 RENT (렌트)' },
    { slug: 'les_miserables', label: '🇫🇷 Les Misérables' },
  ];

  let config = null;
  let songs = [];
  let currentSongId = 1;
  let currentFilter = 'all'; // 'all' | 1 | 2 | 'bookmarks'
  let currentMode = 'bilingual'; // 'bilingual' | 'split' | 'kr' | 'en'
  let currentFontStep = 1;
  let activeSpeaker = null;
  let currentMatchIdx = 0;
  let toastTimer = null;

  /* ---------- Utilities ---------- */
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

  function isNoiseLine(en, kr) {
    const e = (en || '').trim();
    const k = (kr || '').trim();
    if (/^Last Update:/i.test(e)) return true;
    if (/^\(?최종 업데이트:/i.test(k) && !e) return true;
    return false;
  }

  function getCleanPairs(stanza) {
    const enArr = stanza.lines_en || [];
    const krArr = stanza.lines_kr || [];
    const len = Math.max(enArr.length, krArr.length);
    const out = [];
    for (let i = 0; i < len; i++) {
      const en = enArr[i] || '';
      const kr = krArr[i] || '';
      if (isNoiseLine(en, kr)) continue;
      out.push({ en, kr });
    }
    return out;
  }

  function getGroupValue(song) {
    if (!config.groupField) return null;
    return song[config.groupField];
  }

  function isDualAccent(song) {
    if (!config.dualAccentPart) return false;
    return getGroupValue(song) === config.dualAccentPart;
  }

  function getQueenClass(speakerEn, speakerKr) {
    if (!config.queenColors) return '';
    const s = `${speakerEn || ''} ${speakerKr || ''}`.toLowerCase();
    if (s.includes('all') || s.includes('전원') || s.includes('앙상블') || s.includes('ensemble')) return '';
    if (s.includes('aragon') || s.includes('아라곤')) return 'queen-aragon';
    if (s.includes('boleyn') || s.includes('불린')) return 'queen-boleyn';
    if (s.includes('seymour') || s.includes('시모어')) return 'queen-seymour';
    if (s.includes('cleves') || s.includes('클레페')) return 'queen-cleves';
    if (s.includes('howard') || s.includes('하워드')) return 'queen-howard';
    if (s.includes('parr') || s.includes('파')) return 'queen-parr';
    return '';
  }

  function getSongCharacters(song) {
    const kr = song.characters_kr || [];
    const en = song.characters_en || [];
    if (kr.length > 0) {
      if (kr.length === en.length) {
        return kr.map((k, i) => `${k} (${en[i]})`);
      }
      return kr;
    }
    // Derive from stanzas for musicals like SIX & BTTF
    const seen = new Set();
    const list = [];
    (song.stanzas || []).forEach(st => {
      const key = `${st.speaker_kr || ''}|${st.speaker_en || ''}`;
      if (!seen.has(key) && (st.speaker_kr || st.speaker_en)) {
        seen.add(key);
        list.push(st.speaker_en ? `${st.speaker_kr} (${st.speaker_en})` : st.speaker_kr);
      }
    });
    return list;
  }

  function getUniqueStanzaSpeakers(song) {
    const seen = new Set();
    const speakers = [];
    (song.stanzas || []).forEach(st => {
      if (getCleanPairs(st).length === 0) return;
      const label = st.speaker_kr || st.speaker_en || '';
      if (label && !seen.has(label)) {
        seen.add(label);
        speakers.push({ kr: st.speaker_kr || label, en: st.speaker_en || '' });
      }
    });
    return speakers;
  }

  /* ---------- Storage Helpers ---------- */
  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function getBookmarks() {
    return readJsonStorage(STORAGE_KEYS.bookmarks, []);
  }

  function isBookmarked(songId) {
    return getBookmarks().some(b => b.musical === config.slug && b.id === songId);
  }

  function toggleBookmark(songId) {
    const song = songs.find(s => s.id === songId);
    if (!song) return;
    let list = getBookmarks();
    const exists = list.some(b => b.musical === config.slug && b.id === songId);
    if (exists) {
      list = list.filter(b => !(b.musical === config.slug && b.id === songId));
      showToast('즐겨찾기에서 제거했습니다');
    } else {
      list.unshift({
        musical: config.slug,
        musicalName: config.nameKr,
        id: song.id,
        title: song.title,
        title_kr: song.title_kr,
        savedAt: Date.now(),
      });
      showToast(`★ "${song.title}" 즐겨찾기에 저장했습니다`);
    }
    writeJsonStorage(STORAGE_KEYS.bookmarks, list);
    updateBookmarkTabCount();
    renderSongList();
    updateBookmarkButton();
  }

  function recordRecent(song) {
    let recent = readJsonStorage(STORAGE_KEYS.recent, []);
    recent = recent.filter(r => !(r.musical === config.slug && r.id === song.id));
    recent.unshift({
      musical: config.slug,
      musicalName: config.nameKr,
      id: song.id,
      title: song.title,
      title_kr: song.title_kr,
      visitedAt: Date.now(),
    });
    writeJsonStorage(STORAGE_KEYS.recent, recent.slice(0, 8));
  }

  /* ---------- Theme & Preferences ---------- */
  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(STORAGE_KEYS.theme, t); } catch (_) {}
    const btn = document.getElementById('btnTheme');
    if (btn) {
      btn.textContent = t === 'light' ? '🌙' : '☀️';
      btn.title = t === 'light' ? '다크 모드로 전환 (T)' : '라이트 모드로 전환 (T)';
      btn.setAttribute('aria-label', btn.title);
    }
  }

  function toggleTheme() {
    const curr = document.documentElement.getAttribute('data-theme');
    applyTheme(curr === 'light' ? 'dark' : 'light');
  }

  function applyFontStep(step) {
    currentFontStep = Math.max(0, Math.min(FONT_SCALES.length - 1, step));
    document.documentElement.style.setProperty('--font-scale', String(FONT_SCALES[currentFontStep]));
    try { localStorage.setItem(STORAGE_KEYS.fontStep, String(currentFontStep)); } catch (_) {}
    const btnDec = document.getElementById('btnFontDec');
    const btnInc = document.getElementById('btnFontInc');
    if (btnDec) btnDec.disabled = currentFontStep === 0;
    if (btnInc) btnInc.disabled = currentFontStep === FONT_SCALES.length - 1;
  }

  function setViewMode(mode, save = true) {
    if (!['bilingual', 'split', 'kr', 'en'].includes(mode)) mode = 'bilingual';
    currentMode = mode;
    if (save) {
      try { localStorage.setItem(STORAGE_KEYS.viewMode, mode); } catch (_) {}
    }
    const map = {
      bilingual: 'btnBilingual',
      split: 'btnSplit',
      kr: 'btnKr',
      en: 'btnEn',
    };
    Object.entries(map).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.toggle('active', k === mode);
        el.setAttribute('aria-pressed', k === mode ? 'true' : 'false');
      }
    });
    const content = document.getElementById('songContent');
    if (content) {
      content.classList.remove('mode-kr-only', 'mode-en-only', 'mode-split');
      if (mode === 'kr') content.classList.add('mode-kr-only');
      if (mode === 'en') content.classList.add('mode-en-only');
      if (mode === 'split') content.classList.add('mode-split');
    }
  }

  /* ---------- Toast & Drawer ---------- */
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('drawerOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('drawerOverlay').classList.remove('open');
    document.body.style.overflow = '';
  }

  function toggleHelpModal(forceState) {
    const modal = document.getElementById('helpModal');
    if (!modal) return;
    const willOpen = typeof forceState === 'boolean' ? forceState : !modal.classList.contains('open');
    modal.classList.toggle('open', willOpen);
  }

  /* ---------- Search & Filtering ---------- */
  function countMatchesInSong(song, query) {
    if (!query) return 0;
    const q = query.toLowerCase();
    let count = 0;
    const check = text => {
      if (!text) return;
      const lower = text.toLowerCase();
      let idx = 0;
      while ((idx = lower.indexOf(q, idx)) !== -1) {
        count++;
        idx += q.length;
      }
    };
    check(song.title);
    check(song.title_kr);
    check(song.synopsis);
    (song.notes || []).forEach(check);
    (song.characters_kr || []).forEach(check);
    (song.characters_en || []).forEach(check);
    (song.stanzas || []).forEach(st => {
      check(st.speaker_kr);
      check(st.speaker_en);
      getCleanPairs(st).forEach(p => {
        check(p.en);
        check(p.kr);
      });
    });
    return count;
  }

  function setActFilter(filter) {
    currentFilter = filter;
    document.querySelectorAll('.act-tab').forEach(tab => {
      const val = tab.dataset.filter;
      const isActive = String(filter) === val;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    renderSongList();
  }

  function updateBookmarkTabCount() {
    const tab = document.querySelector('.act-tab[data-filter="bookmarks"]');
    if (!tab) return;
    const count = getBookmarks().filter(b => b.musical === config.slug).length;
    tab.textContent = `★ (${count})`;
  }

  function getQuery() {
    const inp = document.getElementById('searchInput');
    return inp ? inp.value.trim() : '';
  }

  function renderSongList() {
    const query = getQuery();
    const clearBtn = document.getElementById('searchClearBtn');
    const statusEl = document.getElementById('searchStatus');
    if (clearBtn) clearBtn.classList.toggle('visible', query.length > 0);

    const container = document.getElementById('songListContainer');
    container.innerHTML = '';

    const bmIds = new Set(getBookmarks().filter(b => b.musical === config.slug).map(b => b.id));
    let matchedCount = 0;

    songs.forEach(s => {
      if (currentFilter === 'bookmarks') {
        if (!bmIds.has(s.id)) return;
      } else if (currentFilter !== 'all' && config.groupField) {
        if (getGroupValue(s) !== currentFilter) return;
      }

      let matchCount = 0;
      if (query) {
        matchCount = countMatchesInSong(s, query);
        if (matchCount === 0) return;
      }

      matchedCount++;
      const item = document.createElement('button');
      item.type = 'button';
      const dual = isDualAccent(s);
      item.className = 'song-item' + (dual ? ' dual-accent' : '') + (s.id === currentSongId ? ' active' : '');
      item.dataset.songId = String(s.id);
      item.addEventListener('click', () => {
        loadSong(s.id, { updateHash: true, scrollToMatch: Boolean(query) });
        closeSidebar();
      });

      const grp = getGroupValue(s);
      const grpLabel = grp && config.groupLabels ? config.groupLabels[grp] : '';
      const grpTag = grpLabel ? `<span class="song-act-tag${dual ? ' p2' : ''}">${escapeHtml(grpLabel)}</span>` : '';
      const starDot = bmIds.has(s.id) ? '<span class="song-star-dot" title="즐겨찾기">★</span>' : '';
      const matchBadge = matchCount > 0 ? `<span class="song-match-pill">${matchCount}건</span>` : '';

      item.innerHTML = `
        <div class="song-badge-row">
          <span class="song-num">Track ${String(s.id).padStart(2, '0')} ${starDot}</span>
          <span class="song-tags-right">${matchBadge}${grpTag}</span>
        </div>
        <div class="song-title">${highlightText(s.title, query)}</div>
        <div class="song-title-kr">${highlightText(s.title_kr, query)}</div>
      `;
      container.appendChild(item);
    });

    if (statusEl) {
      if (query) {
        statusEl.classList.add('visible');
        statusEl.innerHTML = `<span>검색 결과: <strong>${matchedCount}</strong> / ${songs.length}곡</span>`;
      } else {
        statusEl.classList.remove('visible');
      }
    }

    if (matchedCount === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-list-state';
      const msg = currentFilter === 'bookmarks' && !query
        ? '아직 즐겨찾기한 넘버가 없습니다.<br>곡 상단의 ☆ 버튼을 눌러 저장해 보세요.'
        : '일치하는 넘버나 가사를 찾지 못했습니다.';
      empty.innerHTML = `
        <div class="empty-icon">${currentFilter === 'bookmarks' ? '☆' : '🔍'}</div>
        <div>${msg}</div>
        <button type="button" class="empty-reset-btn" id="emptyResetBtn">전체 목록 보기</button>
      `;
      container.appendChild(empty);
      document.getElementById('emptyResetBtn').addEventListener('click', () => {
        document.getElementById('searchInput').value = '';
        setActFilter('all');
        loadSong(currentSongId, { updateHash: false });
      });
    }
  }

  /* ---------- Render Active Song ---------- */
  function updateBookmarkButton() {
    const btn = document.getElementById('btnBookmark');
    if (!btn) return;
    const saved = isBookmarked(currentSongId);
    btn.classList.toggle('bookmarked', saved);
    btn.innerHTML = saved ? '★ 즐겨찾기됨' : '☆ 즐겨찾기';
  }

  function applySpeakerFilter(speakerKr) {
    activeSpeaker = activeSpeaker === speakerKr ? null : speakerKr;
    document.querySelectorAll('.speaker-chip').forEach(chip => {
      const target = chip.dataset.speaker;
      const isAll = target === '__ALL__';
      chip.classList.toggle('active', isAll ? !activeSpeaker : target === activeSpeaker);
    });
    document.querySelectorAll('.stanza-block').forEach(block => {
      if (!activeSpeaker) {
        block.classList.remove('dimmed', 'highlighted-speaker');
      } else {
        const isMatch = block.dataset.speaker === activeSpeaker;
        block.classList.toggle('dimmed', !isMatch);
        block.classList.toggle('highlighted-speaker', isMatch);
      }
    });
  }

  function jumpToNextMatch() {
    const marks = document.querySelectorAll('#songContent mark.hl');
    if (!marks.length) return;
    const target = marks[currentMatchIdx % marks.length];
    currentMatchIdx = (currentMatchIdx + 1) % marks.length;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function copyCurrentLyrics() {
    const song = songs.find(s => s.id === currentSongId);
    if (!song) return;
    const lines = [`${String(song.id).padStart(2, '0')}. ${song.title} (${song.title_kr}) — ${config.name}`, ''];
    (song.stanzas || []).forEach(st => {
      const pairs = getCleanPairs(st);
      if (!pairs.length) return;
      lines.push(`[${st.speaker_kr}${st.speaker_en ? ' / ' + st.speaker_en : ''}]`);
      pairs.forEach(p => {
        if (currentMode === 'kr') {
          lines.push(p.kr);
        } else if (currentMode === 'en') {
          lines.push(p.en);
        } else {
          lines.push(p.en);
          lines.push(p.kr);
        }
      });
      lines.push('');
    });
    const text = lines.join('\n').trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('📋 현재 보기 모드로 가사를 복사했습니다'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('📋 현재 보기 모드로 가사를 복사했습니다');
    }
  }

  function copyShareLink() {
    const url = `${location.origin}${location.pathname}#song=${currentSongId}`;
    const fallbackUrl = location.href;
    const target = location.protocol === 'file:' ? fallbackUrl : url;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(target).then(() => showToast('🔗 이 넘버의 바로가기 링크를 복사했습니다'));
    } else {
      showToast('🔗 주소창 URL을 복사해 공유하세요');
    }
  }

  function loadSong(id, opts = {}) {
    const { updateHash = true, scrollToMatch = false, preserveScroll = false } = opts;
    const idx = songs.findIndex(s => s.id === id);
    if (idx === -1) return;

    const contentEl = document.getElementById('songContent');
    const prevScrollTop = preserveScroll && contentEl ? contentEl.scrollTop : 0;

    const song = songs[idx];
    currentSongId = song.id;
    activeSpeaker = null;
    currentMatchIdx = 0;

    if (updateHash) {
      const q = getQuery();
      const newHash = q ? `#song=${song.id}&q=${encodeURIComponent(q)}` : `#song=${song.id}`;
      if (location.hash !== newHash) {
        history.replaceState(null, '', newHash);
      }
    }

    recordRecent(song);
    renderSongList();

    // Scroll active item smoothly inside sidebar if needed
    const activeItem = document.querySelector(`.song-item[data-song-id="${song.id}"]`);
    if (activeItem) {
      activeItem.scrollIntoView({ block: 'nearest' });
    }

    const query = getQuery();
    const dual = isDualAccent(song);
    const grp = getGroupValue(song);
    const grpFull = grp && config.groupFullLabels ? config.groupFullLabels[grp] : '';
    const grpShort = grp && config.groupLabels ? config.groupLabels[grp] : '';

    // Update top bar & document title
    const trackInfo = document.getElementById('topBarTrackInfo');
    if (trackInfo) {
      trackInfo.textContent = grpShort
        ? `${grpShort} · Track ${String(song.id).padStart(2, '0')} / ${songs.length}`
        : `Track ${String(song.id).padStart(2, '0')} / ${songs.length}`;
    }
    document.title = `${String(song.id).padStart(2, '0')}. ${song.title} (${song.title_kr}) — ${config.name}`;

    const prevSong = idx > 0 ? songs[idx - 1] : null;
    const nextSong = idx < songs.length - 1 ? songs[idx + 1] : null;
    const btnPrevTop = document.getElementById('btnPrevTop');
    const btnNextTop = document.getElementById('btnNextTop');
    if (btnPrevTop) btnPrevTop.disabled = !prevSong;
    if (btnNextTop) btnNextTop.disabled = !nextSong;

    // Build character metadata & interactive speaker chips
    const charsList = getSongCharacters(song);
    const speakers = getUniqueStanzaSpeakers(song);
    let speakerChipsHtml = '';
    if (speakers.length >= 2) {
      speakerChipsHtml = `
        <div class="speaker-filter-bar" aria-label="화자별 가사 강조">
          <span class="speaker-filter-label">🎤 파트 강조:</span>
          <button type="button" class="speaker-chip active" data-speaker="__ALL__">전체</button>
          ${speakers.map(sp => `<button type="button" class="speaker-chip" data-speaker="${escapeHtml(sp.kr)}">${escapeHtml(sp.kr)}</button>`).join('')}
        </div>
      `;
    }

    // Build notes
    let notesHtml = '';
    if (song.notes && song.notes.length > 0) {
      notesHtml = `
        <details class="info-card" open>
          <summary>💡 ${escapeHtml(config.notesTitle || '감상 포인트 및 주석')} (${song.notes.length})</summary>
          <div class="info-card-body">
            <ul class="notes-list">
              ${song.notes.map(n => `<li>${highlightText(n, query)}</li>`).join('')}
            </ul>
          </div>
        </details>
      `;
    }

    // Build stanzas
    let totalCleanLines = 0;
    let stanzasHtml = '';
    (song.stanzas || []).forEach(st => {
      const pairs = getCleanPairs(st);
      if (!pairs.length) return;
      totalCleanLines += pairs.length;
      const queenCls = getQueenClass(st.speaker_en, st.speaker_kr);
      const spkKr = st.speaker_kr || '등장인물';
      const spkEn = st.speaker_en || '';
      const spkDisplay = spkEn && spkEn.toLowerCase() !== spkKr.toLowerCase()
        ? `${highlightText(spkKr, query)} (${highlightText(spkEn, query)})`
        : highlightText(spkKr, query);

      const linesHtml = pairs.map(p => `
        <div class="lyric-pair">
          <div class="lyric-en">${highlightText(p.en, query)}</div>
          <div class="lyric-kr">${highlightText(p.kr, query)}</div>
        </div>
      `).join('');

      stanzasHtml += `
        <section class="stanza-block${dual ? ' dual-accent' : ''}" data-speaker="${escapeHtml(spkKr)}">
          <button type="button" class="speaker-tag ${queenCls}" data-speaker="${escapeHtml(spkKr)}" title="클릭하여 이 화자의 파트만 강조">${spkDisplay}</button>
          ${linesHtml}
        </section>
      `;
    });

    const matchCount = query ? countMatchesInSong(song, query) : 0;
    const matchBannerHtml = query && matchCount > 0 ? `
      <div class="search-match-banner">
        <span>🔍 검색어 <strong>"${escapeHtml(query)}"</strong> — 이 넘버에서 <strong>${matchCount}곳</strong> 일치</span>
        <button type="button" class="search-jump-btn" id="btnJumpMatch">일치 위치로 이동 ↓</button>
      </div>
    ` : '';

    const prevCardHtml = prevSong
      ? `<button type="button" class="footer-nav-card prev" id="btnPrevBottom">
           <span class="footer-nav-dir">◀ 이전 넘버</span>
           <span class="footer-nav-title">${String(prevSong.id).padStart(2, '0')}. ${escapeHtml(prevSong.title)}</span>
           <span class="footer-nav-sub">${escapeHtml(prevSong.title_kr)}</span>
         </button>`
      : `<button type="button" class="footer-nav-card prev" disabled>
           <span class="footer-nav-dir">◀ 이전 넘버</span>
           <span class="footer-nav-title">첫 번째 넘버입니다</span>
         </button>`;

    const nextCardHtml = nextSong
      ? `<button type="button" class="footer-nav-card next" id="btnNextBottom">
           <span class="footer-nav-dir">다음 넘버 ▶</span>
           <span class="footer-nav-title">${String(nextSong.id).padStart(2, '0')}. ${escapeHtml(nextSong.title)}</span>
           <span class="footer-nav-sub">${escapeHtml(nextSong.title_kr)}</span>
         </button>`
      : `<button type="button" class="footer-nav-card next" disabled>
           <span class="footer-nav-dir">다음 넘버 ▶</span>
           <span class="footer-nav-title">마지막 넘버입니다</span>
         </button>`;

    const content = document.getElementById('songContent');
    content.innerHTML = `
      <div class="song-inner">
        <header class="song-header${dual ? ' dual-accent' : ''}">
          <div class="song-header-top">
            <h2>
              <span class="track-prefix">${String(song.id).padStart(2, '0')}.</span>
              ${highlightText(song.title, query)}
              <span class="kr-title">${highlightText(song.title_kr, query)}</span>
            </h2>
            <div class="song-actions">
              <button type="button" class="action-btn" id="btnBookmark" title="즐겨찾기 (B)">☆ 즐겨찾기</button>
              <button type="button" class="action-btn" id="btnCopyLyrics" title="현재 보기 모드로 가사 복사">📋 가사 복사</button>
              <button type="button" class="action-btn" id="btnShareLink" title="이 넘버 링크 복사">🔗 링크</button>
            </div>
          </div>
          <div class="song-meta-row">
            ${grpFull ? `<span class="meta-pill">🎭 <strong>${escapeHtml(grpFull)}</strong></span>` : ''}
            <span class="meta-pill">🎵 <strong>${totalCleanLines}행</strong> 1:1 대역</span>
            ${charsList.length ? `<span class="meta-pill">👥 ${escapeHtml(charsList.slice(0, 6).join(', '))}${charsList.length > 6 ? ` 외 ${charsList.length - 6}명` : ''}</span>` : ''}
          </div>
          ${speakerChipsHtml}
        </header>

        ${matchBannerHtml}

        <details class="info-card synopsis-card${dual ? ' dual-accent' : ''}" open>
          <summary>📖 ${escapeHtml(config.synopsisLabel || '장면 및 드라마적 배경')}</summary>
          <div class="info-card-body">${highlightText(song.synopsis, query)}</div>
        </details>

        ${notesHtml}

        <div class="lyrics-section">
          ${stanzasHtml}
        </div>

        <nav class="song-footer-nav" aria-label="이전 및 다음 넘버 이동">
          ${prevCardHtml}
          ${nextCardHtml}
        </nav>
      </div>
    `;

    // Bind dynamic events
    updateBookmarkButton();
    document.getElementById('btnBookmark').addEventListener('click', () => toggleBookmark(song.id));
    document.getElementById('btnCopyLyrics').addEventListener('click', copyCurrentLyrics);
    document.getElementById('btnShareLink').addEventListener('click', copyShareLink);

    const btnJump = document.getElementById('btnJumpMatch');
    if (btnJump) btnJump.addEventListener('click', jumpToNextMatch);

    const btnPrevBottom = document.getElementById('btnPrevBottom');
    if (btnPrevBottom && prevSong) btnPrevBottom.addEventListener('click', () => loadSong(prevSong.id));
    const btnNextBottom = document.getElementById('btnNextBottom');
    if (btnNextBottom && nextSong) btnNextBottom.addEventListener('click', () => loadSong(nextSong.id));

    document.querySelectorAll('.speaker-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const sp = chip.dataset.speaker;
        if (sp === '__ALL__') {
          activeSpeaker = null;
          applySpeakerFilter(null);
        } else {
          applySpeakerFilter(sp);
        }
      });
    });

    document.querySelectorAll('.speaker-tag').forEach(tag => {
      tag.addEventListener('click', () => applySpeakerFilter(tag.dataset.speaker));
    });

    content.scrollTop = preserveScroll ? prevScrollTop : 0;
    updateScrollProgress();

    if (scrollToMatch && query) {
      setTimeout(() => jumpToNextMatch(), 60);
    }
  }

  /* ---------- Scroll Progress & Back-to-Top ---------- */
  function updateScrollProgress() {
    const content = document.getElementById('songContent');
    const bar = document.getElementById('readingProgressBar');
    const topBtn = document.getElementById('scrollTopBtn');
    if (!content) return;
    const maxScroll = content.scrollHeight - content.clientHeight;
    const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (content.scrollTop / maxScroll) * 100)) : 0;
    if (bar) bar.style.width = `${pct}%`;
    if (topBtn) topBtn.classList.toggle('visible', content.scrollTop > 320);
  }

  /* ---------- URL Hash Parsing ---------- */
  function parseHash() {
    const hash = location.hash.replace(/^#/, '');
    if (!hash) return { songId: null, query: null };
    if (/^\d+$/.test(hash)) {
      return { songId: parseInt(hash, 10), query: null };
    }
    const params = new URLSearchParams(hash);
    const s = params.get('song');
    const q = params.get('q');
    return {
      songId: s && /^\d+$/.test(s) ? parseInt(s, 10) : null,
      query: q || null,
    };
  }

  /* ---------- Build Static App Shell ---------- */
  function renderShell() {
    const groupTabsHtml = config.groupField && config.groupLabels
      ? Object.entries(config.groupLabels).map(([val, label]) => {
          const cnt = songs.filter(s => String(getGroupValue(s)) === String(val)).length;
          const isDual = config.dualAccentPart && String(val) === String(config.dualAccentPart);
          return `<button type="button" class="act-tab${isDual ? ' accent-2' : ''}" data-filter="${val}" role="tab" aria-selected="false">${escapeHtml(label)} (${cnt})</button>`;
        }).join('')
      : '';

    const switcherOptions = ALL_MUSICALS.map(m =>
      `<option value="${m.slug}"${m.slug === config.slug ? ' selected' : ''}>${escapeHtml(m.label)}</option>`
    ).join('');

    document.body.innerHTML = `
      <div class="drawer-overlay" id="drawerOverlay"></div>

      <aside id="sidebar" aria-label="넘버 목록 사이드바">
        <div class="sidebar-header">
          <div class="sidebar-nav-row">
            <a href="../index.html" class="home-link">◀ 홈</a>
            <select id="musicalSwitcher" class="musical-switcher" aria-label="다른 뮤지컬로 이동">
              ${switcherOptions}
            </select>
            <button type="button" class="close-drawer-btn" id="btnCloseDrawer" aria-label="목록 닫기">✕</button>
          </div>
          <div class="sidebar-brand">
            <h1>${escapeHtml(config.heading || config.name)}</h1>
            <p>${escapeHtml(config.subtitle)}</p>
          </div>
        </div>

        <div class="search-box">
          <div class="search-input-wrap">
            <span class="search-icon" aria-hidden="true">🔍</span>
            <input type="text" id="searchInput" placeholder="곡 제목, 캐릭터, 가사 검색... (/)" autocomplete="off" aria-label="곡 제목, 캐릭터, 가사 검색">
            <button type="button" class="search-clear-btn" id="searchClearBtn" aria-label="검색어 지우기">✕</button>
          </div>
          <div class="search-status" id="searchStatus"></div>
        </div>

        <div class="act-tabs" role="tablist" aria-label="넘버 필터">
          <button type="button" class="act-tab active" data-filter="all" role="tab" aria-selected="true">전체 (${songs.length})</button>
          ${groupTabsHtml}
          <button type="button" class="act-tab" data-filter="bookmarks" role="tab" aria-selected="false">★ (0)</button>
        </div>

        <nav class="song-list" id="songListContainer" aria-label="수록 넘버 목록"></nav>
      </aside>

      <div id="main">
        <div class="top-bar">
          <div class="top-bar-left">
            <button type="button" class="mobile-menu-btn" id="btnOpenDrawer" aria-label="넘버 목록 열기">☰ 목록</button>
            <div class="quick-nav-group">
              <button type="button" class="icon-btn" id="btnPrevTop" title="이전 넘버 (←)" aria-label="이전 넘버">◀</button>
              <button type="button" class="icon-btn" id="btnNextTop" title="다음 넘버 (→)" aria-label="다음 넘버">▶</button>
            </div>
            <div class="track-info" id="topBarTrackInfo">Track 01 / ${songs.length}</div>
            <a href="../index.html" class="mobile-home-btn" aria-label="라이브러리 홈">🏠</a>
          </div>

          <div class="top-bar-right">
            <div class="view-toggles" role="group" aria-label="가사 보기 모드">
              <button type="button" class="view-btn active" id="btnBilingual" title="줄별 영한 대역 (1)">영한 대역</button>
              <button type="button" class="view-btn" id="btnSplit" title="좌우 나란히 보기 (2)">좌우 병렬</button>
              <button type="button" class="view-btn" id="btnKr" title="한국어만 보기 (3)">한국어만</button>
              <button type="button" class="view-btn" id="btnEn" title="영어 원문만 보기 (4)">English</button>
            </div>
            <div class="utility-controls">
              <button type="button" class="icon-btn" id="btnFontDec" title="글자 작게" aria-label="글자 작게">A-</button>
              <button type="button" class="icon-btn" id="btnFontInc" title="글자 크게" aria-label="글자 크게">A+</button>
              <button type="button" class="icon-btn" id="btnTheme" title="테마 전환 (T)" aria-label="테마 전환">☀️</button>
              <button type="button" class="icon-btn" id="btnHelp" title="단축키 안내 (?)" aria-label="단축키 안내">?</button>
            </div>
          </div>
        </div>

        <div class="reading-progress-track" aria-hidden="true">
          <div class="reading-progress-bar" id="readingProgressBar"></div>
        </div>

        <main class="song-content" id="songContent" tabindex="-1"></main>

        <button type="button" class="scroll-top-btn" id="scrollTopBtn" aria-label="맨 위로 스크롤" title="맨 위로">↑</button>
      </div>

      <div class="toast" id="toast" role="status" aria-live="polite"></div>

      <div class="modal-backdrop" id="helpModal" role="dialog" aria-modal="true" aria-labelledby="helpModalTitle">
        <div class="modal-card">
          <div class="modal-header">
            <h3 id="helpModalTitle">⌨️ 키보드 단축키</h3>
            <button type="button" class="icon-btn" id="btnCloseHelp" aria-label="닫기">✕</button>
          </div>
          <ul class="shortcut-list">
            <li><span>사이드바 검색 포커스</span><span><kbd>/</kbd></span></li>
            <li><span>이전 / 다음 넘버 이동</span><span><kbd>←</kbd> <kbd>→</kbd> 또는 <kbd>[</kbd> <kbd>]</kbd></span></li>
            <li><span>보기 모드 전환 (영한 / 좌우 / 한글 / EN)</span><span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd></span></li>
            <li><span>현재 넘버 즐겨찾기 토글</span><span><kbd>B</kbd></span></li>
            <li><span>라이트 / 다크 모드 전환</span><span><kbd>T</kbd></span></li>
            <li><span>단축키 창 열기 / 닫기</span><span><kbd>?</kbd> / <kbd>Esc</kbd></span></li>
          </ul>
        </div>
      </div>
    `;
  }

  /* ---------- Event Binding ---------- */
  function bindEvents() {
    document.getElementById('drawerOverlay').addEventListener('click', closeSidebar);
    document.getElementById('btnOpenDrawer').addEventListener('click', openSidebar);
    document.getElementById('btnCloseDrawer').addEventListener('click', closeSidebar);

    document.getElementById('musicalSwitcher').addEventListener('change', e => {
      const targetSlug = e.target.value;
      if (targetSlug && targetSlug !== config.slug) {
        location.href = `../${targetSlug}/index.html`;
      }
    });

    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', () => {
      renderSongList();
      loadSong(currentSongId, { updateHash: false, preserveScroll: true });
    });

    document.getElementById('searchClearBtn').addEventListener('click', () => {
      searchInput.value = '';
      renderSongList();
      loadSong(currentSongId, { updateHash: true, preserveScroll: true });
      searchInput.focus();
    });

    document.querySelectorAll('.act-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const raw = tab.dataset.filter;
        const val = /^\d+$/.test(raw) ? parseInt(raw, 10) : raw;
        setActFilter(val);
      });
    });

    document.getElementById('btnPrevTop').addEventListener('click', () => navigateStep(-1));
    document.getElementById('btnNextTop').addEventListener('click', () => navigateStep(1));

    document.getElementById('btnBilingual').addEventListener('click', () => setViewMode('bilingual'));
    document.getElementById('btnSplit').addEventListener('click', () => setViewMode('split'));
    document.getElementById('btnKr').addEventListener('click', () => setViewMode('kr'));
    document.getElementById('btnEn').addEventListener('click', () => setViewMode('en'));

    document.getElementById('btnFontDec').addEventListener('click', () => applyFontStep(currentFontStep - 1));
    document.getElementById('btnFontInc').addEventListener('click', () => applyFontStep(currentFontStep + 1));
    document.getElementById('btnTheme').addEventListener('click', toggleTheme);
    document.getElementById('btnHelp').addEventListener('click', () => toggleHelpModal(true));
    document.getElementById('btnCloseHelp').addEventListener('click', () => toggleHelpModal(false));
    document.getElementById('helpModal').addEventListener('click', e => {
      if (e.target.id === 'helpModal') toggleHelpModal(false);
    });

    const content = document.getElementById('songContent');
    content.addEventListener('scroll', updateScrollProgress, { passive: true });
    document.getElementById('scrollTopBtn').addEventListener('click', () => {
      content.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('hashchange', () => {
      const { songId, query } = parseHash();
      if (query !== null) {
        document.getElementById('searchInput').value = query;
      }
      if (songId && songId !== currentSongId) {
        loadSong(songId, { updateHash: false, scrollToMatch: Boolean(query) });
      }
    });

    document.addEventListener('keydown', e => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        toggleHelpModal(false);
        closeSidebar();
        if (isInput) document.activeElement.blur();
        return;
      }

      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        openSidebar();
        document.getElementById('searchInput').focus();
      } else if (e.key === 'ArrowLeft' || e.key === '[') {
        e.preventDefault();
        navigateStep(-1);
      } else if (e.key === 'ArrowRight' || e.key === ']') {
        e.preventDefault();
        navigateStep(1);
      } else if (e.key === '1') {
        setViewMode('bilingual');
      } else if (e.key === '2') {
        setViewMode('split');
      } else if (e.key === '3') {
        setViewMode('kr');
      } else if (e.key === '4') {
        setViewMode('en');
      } else if (e.key === 'b' || e.key === 'B') {
        toggleBookmark(currentSongId);
      } else if (e.key === 't' || e.key === 'T') {
        toggleTheme();
      } else if (e.key === '?') {
        toggleHelpModal();
      }
    });
  }

  function navigateStep(delta) {
    const idx = songs.findIndex(s => s.id === currentSongId);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < songs.length) {
      loadSong(songs[nextIdx].id);
    }
  }

  /* ---------- Bootstrap ---------- */
  function initViewer() {
    config = window.VIEWER_CONFIG || {};
    songs = window.songsData || [];
    if (!songs.length) return;

    renderShell();
    bindEvents();

    // Restore persisted settings
    const savedTheme = (() => { try { return localStorage.getItem(STORAGE_KEYS.theme); } catch (_) { return null; } })();
    applyTheme(savedTheme || 'dark');

    const savedMode = (() => { try { return localStorage.getItem(STORAGE_KEYS.viewMode); } catch (_) { return null; } })();
    setViewMode(savedMode || 'bilingual', false);

    const savedFont = (() => { try { return localStorage.getItem(STORAGE_KEYS.fontStep); } catch (_) { return null; } })();
    applyFontStep(savedFont !== null ? parseInt(savedFont, 10) : 1);

    updateBookmarkTabCount();

    // Parse initial hash (supports #song=11&q=gravity)
    const { songId, query } = parseHash();
    if (query) {
      document.getElementById('searchInput').value = query;
    }
    const startId = songId && songs.some(s => s.id === songId) ? songId : songs[0].id;
    loadSong(startId, { updateHash: Boolean(songId), scrollToMatch: Boolean(query) });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initViewer);
  } else {
    initViewer();
  }
})();
