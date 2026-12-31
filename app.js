/* ==========================================================
   책갈피 v2 — 화면 · 라우터 · 이벤트
   ========================================================== */
(function () {
  'use strict';

  const C = window.RC_STORE.CONST;
  C.charCount = window.RC_STORE.charCount; C.normTitle = window.RC_STORE.normTitle; C.normText = window.RC_STORE.normText;
  const CH = window.RC_CHAR;
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtDate(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return ''; return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.'; }
  function fmtDateTime(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return ''; return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function timeAgo(iso) {
    if (!iso) return ''; const t = new Date(iso).getTime(); if (isNaN(t)) return '';
    const diff = Date.now() - t;
    if (diff < 60000) return '방금';
    if (diff < 3600000) return Math.floor(diff / 60000) + '분 전';
    if (diff < 86400000) return Math.floor(diff / 3600000) + '시간 전';
    if (diff < 172800000) return '어제';
    if (diff < 7 * 86400000) return Math.floor(diff / 86400000) + '일 전';
    return fmtDate(iso);
  }
  function coverUrlOk(u) { return typeof u === 'string' && (/^data:image\/(png|jpe?g|webp|gif);/i.test(u) || /^https:\/\//i.test(u)); }
  const COVER_COLORS = ['#F2C6A0', '#BFD9EE', '#CDE6D2', '#F6D7DE', '#DCCFEF', '#F5E3A1', '#F7B9A8', '#A9D6D0'];
  function colorForTitle(t) { let h = 0; for (const ch of String(t || '?')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COVER_COLORS[h % COVER_COLORS.length]; }

  /* ---------------- 상태 ---------------- */
  const S = {
    store: null, mode: 'local', bootNote: '', cloudError: '',
    profile: null, teachers: [],
    feed: null, feedFilter: 'all', myEntries: null, myRewards: null,
    rank: { period: 'all', metric: 'books', rows: null, loadingKey: '' },
    writeTab: 'write',
    wf: null, rec: { coll: 'elem', group: 'all', q: '', expanded: null, limit: 30 },
    shopSlot: 'hat',
    shopPreview: null,
    studio: { mode: '3d', pose: 'stand', ride: '', previewSlot: 'hat', previewEq: {}, yaw: 0.25, pitch: 0.14 },
    studioApi: null,
    modal: null,
    teacher: null,
    ui: { expandedReviews: {}, expandedComments: {}, commentDrafts: {} },
    onb: { mode: 'signup', nickname: '', password: '', password2: '', level: 'elementary', teacherName: '', animal: 'cat', busy: false, err: '' },
    installPrompt: null,
    seen: {},
    busy: false,
    view: 'feed',
  };

  function newWf() {
    return { book: null, manualOpen: false, manual: { title: '', author: '', coverUrl: '', coverColor: '#F2C6A0' }, sentence: '', review: '', searchQ: '', results: null, searching: false, searchErr: '', busy: false };
  }
  S.wf = newWf();

  function seenKey(uid) { return 'rc_seen_v2:' + uid; }
  function loadSeen() { try { const v = JSON.parse(localStorage.getItem(seenKey(S.profile.userId)) || 'null'); return v && v.ts ? v : { ts: 0 }; } catch (e) { return { ts: 0 }; } }
  function saveSeen(ts) { S.seen.ts = ts; try { localStorage.setItem(seenKey(S.profile.userId), JSON.stringify({ ts: ts })); } catch (e) { /* */ } }
  function markSeen() { if (S.profile) saveSeen(Date.now()); }

  function toast(msg, kind) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }
  function friendly(e) {
    const m = String((e && e.message) || e || '');
    if (/Failed to fetch|NetworkError|Load failed|aborted|AbortError/i.test(m)) return '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    return m || '문제가 생겼어요.';
  }

  /* ==========================================================
     상단바 · 하단 탭
     ========================================================== */
  const TABS = [
    { id: 'feed', label: '피드', icon: '<path d="M4 11.2 12 4.5l8 6.7V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1Z"/>' },
    { id: 'write', label: '인증하기', icon: '<path d="M5 19.5 6 15 15.5 5.5a2.1 2.1 0 0 1 3 3L9 18l-4 1.5ZM13.5 7.5l3 3"/>' },
    { id: 'hall', label: '명예의전당', icon: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1.5A2.5 2.5 0 0 0 6.5 10M17 6h3v1.5A2.5 2.5 0 0 1 17.5 10M12 14v3M8.5 20h7M10 17h4v3h-4Z"/>' },
    { id: 'shelf', label: '내 책장', icon: '<path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h4.5v16H6a1.5 1.5 0 0 1-1.5-1.5v-13ZM10.5 4H18a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-7.5M13 8.5h4M13 12h4"/>' },
    { id: 'teacher', label: '선생님', icon: '<path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5ZM7 12.5V17c1.4 1.3 3.1 2 5 2s3.6-.7 5-2v-4.5M21 10v5"/>' },
  ];

  function navFor(route) {
    if (route === 'write' || route === 'recommend') return 'write';
    if (route === 'shop') return 'shelf';
    return route;
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function renderInstallBtn(compact) {
    if (isStandalone()) return '';
    return '<button type="button" class="' + (compact ? 'mode-pill' : 'btn btn-small btn-ghost') + ' install-btn" data-action="install-app">📲 앱 설치</button>';
  }
  function renderTopbar() {
    const el = $('#topbar'); if (!el) return;
    let right = '';
    if (!isStandalone()) right += renderInstallBtn(true);
    if (S.mode === 'local') right += '<button class="mode-pill local" data-action="open-info" type="button">이 기기 저장</button>';
    if (S.profile) {
      const s3d = window.RC_STUDIO3D && window.RC_STUDIO3D.loadSaved(S.profile.userId);
      const topAv = s3d && s3d.dataUrl
        ? '<span class="av av-3d" style="width:30px;height:30px"><img src="' + s3d.dataUrl + '" alt="내 3D 캐릭터"></span>'
        : CH.avatarHtml(S.profile.animal, S.profile.equipped, 30);
      right += '<button class="me-chip" data-action="nav" data-route="shelf" type="button" aria-label="내 책장으로">' +
        topAv + '<span class="me-pts">' + num(S.profile.points) + 'P</span></button>';
    }
    el.innerHTML = '<a class="brand" href="#/feed" aria-label="책갈피 홈">' +
      '<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6.5 4.5h8a1.5 1.5 0 0 1 1.5 1.5v13.5l-5.5-3.6-5.5 3.6V6a1.5 1.5 0 0 1 1.5-1.5Z" fill="#F5B65C"/><path d="M9 8.5h4.5M9 11.5h4.5" stroke="#3E3428" stroke-width="1.5" stroke-linecap="round"/></svg></span>' +
      '<span class="brand-text"><strong>책갈피</strong><small>우리 반 독서 친구들</small></span></a>' +
      '<div class="topbar-actions">' + right + '</div>';
  }

  function teacherSessionOn() { const t = S.teacher; return !!(t && t.name && t.code); }
  function renderNav() {
    const el = $('#nav'); if (!el) return;
    const r = S.view;
    if (!S.profile) {
      // 프로필이 없을 때는 선생님으로 입장한 #/teacher 화면에서만 선생님 탭 하나를 보여요.
      if (!(r === 'teacher' && teacherSessionOn())) { el.innerHTML = ''; el.style.display = 'none'; return; }
      el.style.display = '';
      el.innerHTML = TABS.filter(function (t) { return t.id === 'teacher'; }).map(function (t) { return navBtnHtml(t, 'teacher'); }).join('');
      return;
    }
    el.style.display = '';
    const active = navFor(r);
    // 학생 화면에는 선생님 탭을 숨기고(피드·인증하기·명예의전당·내 책장 4개), 선생님으로 로그인한 상태에서만 보여요.
    const tabs = TABS.filter(function (t) { return t.id !== 'teacher' || teacherSessionOn(); });
    el.innerHTML = tabs.map(function (t) { return navBtnHtml(t, active); }).join('');
  }
  function navBtnHtml(t, active) {
    const on = t.id === active;
    const mid = t.id === 'write';
    return '<button type="button" class="nav-btn' + (on ? ' on' : '') + (mid ? ' mid' : '') + '" data-action="nav" data-route="' + t.id + '"' + (on ? ' aria-current="page"' : '') + '>' +
      '<span class="nav-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + t.icon + '</svg></span>' +
      '<span class="nav-tx">' + t.label + '</span>' + (t.id === 'shelf' && S.newCount > 0 ? '<span class="nav-dot">' + S.newCount + '</span>' : '') + '</button>';
  }

  /* ==========================================================
     공통 조각들
     ========================================================== */
  function avatar(animal, equipped, size) { return CH.avatarHtml(animal || 'cat', equipped || {}, size || 44); }
  function levelChip(level) { const lv = C.LEVELS[level] || C.LEVELS.elementary; return '<span class="chip chip-level lv-' + esc(level) + '">' + lv.label + '</span>'; }
  function teacherChip(name) { return name ? '<span class="chip chip-teacher">' + esc(name) + ' 쌤</span>' : ''; }
  function ptsChip(v) { return '<span class="chip chip-pts">+' + num(v) + 'P</span>'; }
  function chip(text, cls) { return '<span class="chip ' + (cls || '') + '">' + esc(text) + '</span>'; }

  function bookCover(coverUrl, coverColor, title, w, h) {
    const style = 'width:' + w + 'px;height:' + h + 'px;';
    const color = /^#[0-9a-fA-F]{3,8}$/.test(String(coverColor || '')) ? coverColor : colorForTitle(title);
    let inner = '<span class="cf-fallback" style="background:' + color + '"><span class="cf-title">' + esc(title) + '</span></span>';
    if (coverUrlOk(coverUrl)) inner = '<img src="' + esc(coverUrl) + '" alt="" loading="lazy" onerror="this.remove()">' + inner;
    return '<span class="book-cover" style="' + style + '">' + inner + '</span>';
  }

  function reviewBlock(e, lines, ctx) {
    const expanded = !!S.ui.expandedReviews[e.id];
    const long = (e.review || '').length > 140;
    return '<div class="review-block"><div class="quote-label">읽은 후 소감</div>' +
      '<p class="review-text' + (lines && !expanded ? ' clamp' + lines : '') + '">' + esc(e.review).replace(/\n/g, '<br>') + '</p>' +
      (lines && long ? '<button type="button" class="link-btn more-btn" data-action="toggle-review" data-id="' + e.id + '">' + (expanded ? '접기' : '더 보기') + '</button>' : '') + '</div>';
  }
  function sentenceBlock(e) {
    if (!e.sentence) return '';
    return '<div class="sentence-block"><div class="quote-label">기억에 남는 문장</div><p class="sentence-text">“' + esc(e.sentence) + '”</p></div>';
  }
  function teacherCommentBlock(e) {
    if (!e.teacherComment) return '';
    return '<div class="tcomment"><div class="tcomment-head"><span class="tcomment-badge">💛 선생님 코멘트</span><span class="tcomment-by">' + esc(e.teacherCommentBy) + ' 쌤</span><span class="tcm-time">' + timeAgo(e.teacherCommentAt) + '</span></div><p>' + esc(e.teacherComment) + '</p></div>';
  }
  function isNewTs(iso) { return iso && new Date(iso).getTime() > (S.seen.ts || 0); }

  function entryCardHtml(e, opts) {
    opts = opts || {};
    const me = S.profile;
    const mine = e.userId === me.userId;
    const a = e.who || {};
    const commentsOpen = S.ui.expandedComments[e.id] !== undefined ? S.ui.expandedComments[e.id] : (e.comments.length > 0);
    const newCmt = mine && (e.comments.some(function (c) { return c.userId !== me.userId && isNewTs(c.createdAt); }) || isNewTs(e.teacherCommentAt));
    let html = '<article class="entry card' + (mine ? ' mine' : '') + (e.status === 'rejected' ? ' rejected' : '') + '" data-entry="' + e.id + '">';
    html += '<header class="entry-head">' + avatar(a.animal, a.equipped, 44) +
      '<div class="who"><div class="who-line"><strong class="who-name">' + esc(a.nickname) + '</strong>' + levelChip(a.level) + teacherChip(a.teacherName) + '</div>' +
      '<div class="who-time">' + timeAgo(e.createdAt) + (newCmt ? '<span class="new-badge">새 소식</span>' : '') + '</div></div>' +
      (e.status === 'active' ? ptsChip(e.pointsAwarded) : (e.status === 'pending' ? '<span class="chip chip-pending">승인 대기</span>' : '<span class="chip chip-rejected">반려됨</span>')) + '</header>';
    if (e.status === 'pending') {
      html += '<div class="pending-note">⏳ 선생님 확인 중이에요. 승인되면 <strong>+' + num(e.pointsAwarded) + 'P</strong>가 지급돼요!</div>';
    } else if (e.status === 'rejected') {
      html += '<div class="reject-note"><div class="reject-head">⚠️ ' + (e.rejectedBy ? esc(e.rejectedBy) + ' 쌤 확인에서 반려됐어요' : '선생님 확인에서 반려됐어요') + '</div>' +
        (e.rejectReason ? '<p class="reject-reason"><strong>반려 이유:</strong> ' + esc(e.rejectReason) + '</p>' : '') + '</div>';
    }
    html += '<div class="book-row">' + bookCover(e.coverUrl, e.coverColor, e.title, 56, 78) +
      '<div class="book-meta"><div class="book-title">' + esc(e.title) + '</div>' + (e.author ? '<div class="book-author">' + esc(e.author) + '</div>' : '') +
      '<div class="book-date">' + fmtDate(e.createdAt) + ' · ' + e.charCount + '자</div></div></div>';
    html += sentenceBlock(e);
    html += reviewBlock(e, 6, opts.ctx);
    html += teacherCommentBlock(e);
    if (e.status === 'active') {
      html += '<div class="entry-foot"><div class="reacts">' + C.REACTIONS.map(function (em) {
        const cnt = e.reactions.filter(function (r) { return r.emoji === em; }).length;
        const on = e.reactions.some(function (r) { return r.userId === me.userId && r.emoji === em; });
        return '<button type="button" class="react-btn' + (on ? ' on' : '') + '" data-action="react" data-entry="' + e.id + '" data-emoji="' + em + '" aria-pressed="' + (on ? 'true' : 'false') + '"><span class="em">' + em + '</span><span class="rc">' + cnt + '</span></button>';
      }).join('') + '</div>' +
        '<button type="button" class="cmt-toggle' + (commentsOpen ? ' on' : '') + '" data-action="toggle-comments" data-id="' + e.id + '">💬 ' + (e.comments.length ? '댓글 ' + e.comments.length : '댓글 달기') + '</button></div>';
      html += '<div class="comments' + (commentsOpen ? '' : ' hidden') + '">';
      if (e.comments.length) {
        html += '<div class="comment-list">' + e.comments.map(function (c) {
          return '<div class="comment' + (c.userId === me.userId ? ' my-cmt' : '') + '">' + avatar(c.author.animal, c.author.equipped, 28) +
            '<div class="c-body-wrap"><div class="c-meta"><strong>' + esc(c.author.nickname) + '</strong>' + levelChip(c.author.level) + '<span class="c-time">' + timeAgo(c.createdAt) + '</span></div><p class="c-body">' + esc(c.body) + '</p></div></div>';
        }).join('') + '</div>';
      }
      if (mine) {
        html += '<p class="cmt-note">내 인증 글에는 친구들이 댓글을 달아 줘요.</p>';
      } else {
        const draft = S.ui.commentDrafts[e.id] || '';
        html += '<div class="cmt-form"><input type="text" class="cmt-input" data-comment-input="' + e.id + '" maxlength="' + C.COMMENT_MAX + '" placeholder="' + esc(a.nickname) + '에게 응원의 한마디! (+5P)" value="' + esc(draft) + '" enterkeyhint="send" aria-label="댓글 입력"><button type="button" class="btn btn-small btn-primary cmt-send" data-action="send-comment" data-entry="' + e.id + '">등록</button></div>';
      }
      html += '</div>';
    } else if (e.comments.length) {
      html += '<div class="comments"><div class="comment-list">' + e.comments.map(function (c) {
        return '<div class="comment">' + avatar(c.author.animal, c.author.equipped, 28) + '<div class="c-body-wrap"><div class="c-meta"><strong>' + esc(c.author.nickname) + '</strong><span class="c-time">' + timeAgo(c.createdAt) + '</span></div><p class="c-body">' + esc(c.body) + '</p></div></div>';
      }).join('') + '</div></div>';
    }
    html += '</article>';
    return html;
  }

  function emptyState(emoji, title, sub, btnLabel, action, route) {
    return '<div class="empty card"><div class="empty-emoji">' + emoji + '</div><h3>' + esc(title) + '</h3><p>' + esc(sub) + '</p>' +
      (btnLabel ? '<button type="button" class="btn btn-primary" data-action="' + action + '" data-route="' + (route || '') + '">' + esc(btnLabel) + '</button>' : '') + '</div>';
  }

  /* ==========================================================
     온보딩 (프로필 만들기)
     ========================================================== */
  function renderOnboard() {
    const o = S.onb;
    const app = $('#app');
    const localProfiles = (S.mode === 'local' && S.store && S.store.data && Array.isArray(S.store.data.profiles)) ? S.store.data.profiles : [];
    const picker = localProfiles.length ? '<div class="card onb-pick"><div class="onb-pick-title">이 기기에 만든 친구</div><div class="onb-pick-list">' + localProfiles.map(function (p) {
      return '<button type="button" class="onb-pick-btn" data-action="onb-pick" data-id="' + esc(p.userId) + '">' + avatar(p.animal, p.equipped || {}, 34) + '<span>' + esc(p.nickname) + '</span><em>' + num(p.points) + 'P</em></button>';
    }).join('') + '</div><p class="onb-pick-hint">누르면 그 친구로 바로 들어가요.</p></div>' : '';
    app.innerHTML = '<section class="onboard">' +
      '<div class="onb-hero"><div class="onb-av">' + CH.avatarSvg(o.animal, { bg: 'bg_butter' }) + '</div>' +
      '<h1>책갈피</h1><p>읽은 책을 기록하고<br>동물 친구를 꾸며 보세요!</p></div>' +
      picker +
      '<div class="card onb-card">' +
      '<div class="seg seg2 onb-mode" role="tablist">' +
      '<button type="button" class="seg-btn' + (o.mode !== 'login' ? ' on' : '') + '" data-action="onb-mode" data-v="signup">처음이에요</button>' +
      '<button type="button" class="seg-btn' + (o.mode === 'login' ? ' on' : '') + '" data-action="onb-mode" data-v="login">로그인</button>' +
      '</div>' +
      (o.mode === 'login' ? (
        '<label class="f-label" for="onb-nick">내 이름 (별명)</label><input id="onb-nick" class="f-input" maxlength="12" placeholder="가입한 이름 입력" value="' + esc(o.nickname) + '" autocomplete="username">' +
        '<label class="f-label" for="onb-pw">비밀번호</label><input id="onb-pw" class="f-input" type="password" maxlength="12" placeholder="비밀번호 4~12자" value="' + esc(o.password || '') + '" autocomplete="current-password">' +
        (o.err ? '<p class="form-err">' + esc(o.err) + '</p>' : '') +
        '<button type="button" class="btn btn-primary btn-block btn-lg" data-action="onb-submit"' + (o.busy ? ' disabled' : '') + '>' + (o.busy ? '들어가는 중…' : '책갈피 로그인') + '</button>' +
        '<p class="onb-foot">비밀번호를 잊어버렸다면 담당 선생님께 초기화를 부탁해 주세요.</p>'
      ) : (
        '<label class="f-label" for="onb-nick">내 이름 (별명)</label><input id="onb-nick" class="f-input" maxlength="12" placeholder="예: 서우" value="' + esc(o.nickname) + '" autocomplete="username">' +
        '<label class="f-label" for="onb-pw">비밀번호 <span class="opt">(4~12자 · 다른 사람이 내 이름으로 못 들어와요)</span></label><input id="onb-pw" class="f-input" type="password" maxlength="12" placeholder="예: 1234 또는 영문+숫자" value="' + esc(o.password || '') + '" autocomplete="new-password">' +
        '<label class="f-label" for="onb-pw2">비밀번호 확인</label><input id="onb-pw2" class="f-input" type="password" maxlength="12" placeholder="비밀번호를 한 번 더 입력" value="' + esc(o.password2 || '') + '" autocomplete="new-password">' +
        '<label class="f-label">학교</label><div class="seg seg2" role="group"><button type="button" class="seg-btn' + (o.level === 'elementary' ? ' on' : '') + '" data-action="onb-level" data-v="elementary">초등학교</button><button type="button" class="seg-btn' + (o.level === 'middle' ? ' on' : '') + '" data-action="onb-level" data-v="middle">중학교</button></div>' +
        '<label class="f-label" for="onb-teacher">담당 선생님 <span class="opt">(선택)</span></label><select id="onb-teacher" class="f-input f-select">' + teacherOptions(o.teacherName, true) + '</select>' +
        '<label class="f-label">함께할 동물 친구 <span class="opt">(언제든 무료로 바꿀 수 있어요)</span></label>' +
        '<div class="animal-grid onb-animals">' + CH.ANIMALS.map(function (a) {
          const on = o.animal === a.id;
          return '<button type="button" class="animal-btn' + (on ? ' on' : '') + '" data-action="onb-animal" data-id="' + a.id + '" aria-pressed="' + on + '">' + avatar(a.id, {}, 54) + '<span>' + a.name + '</span></button>';
        }).join('') + '</div>' +
        (o.err ? '<p class="form-err">' + esc(o.err) + '</p>' : '') +
        '<button type="button" class="btn btn-primary btn-block btn-lg" data-action="onb-submit"' + (o.busy ? ' disabled' : '') + '>' + (o.busy ? '만드는 중…' : '책갈피 시작하기') + '</button>' +
        '<p class="onb-foot">포인트를 모아 모자 · 안경 · 소품 · 배경으로 꾸밀 수 있어요.</p>'
      )) +
      (!isStandalone() ? '<div style="margin-top:8px;text-align:center;">' + renderInstallBtn(false) + '</div>' : '') +
      '<button type="button" class="onb-teacher-link" data-action="nav" data-route="teacher">선생님으로 들어가기 →</button>' +
      '</div></section>';
    renderTopbar(); renderNav();
  }

  function teacherOptions(selected, allowEmpty) {
    let html = allowEmpty ? '<option value="">선택 안 함</option>' : '';
    html += S.teachers.map(function (t) { return '<option value="' + esc(t.name) + '"' + (t.name === selected ? ' selected' : '') + '>' + esc(t.name) + ' 쌤</option>'; }).join('');
    return html;
  }

  async function submitOnboard() {
    const o = S.onb;
    if (o.busy) return;
    const nick = String(o.nickname || '').trim();
    const pw = String(o.password || '').trim();
    if (nick.length < 1) { o.err = '이름을 써 주세요.'; renderOnboard(); return; }
    if (pw.length < 4 || pw.length > 12) { o.err = '비밀번호는 4~12자로 입력해 주세요.'; renderOnboard(); return; }
    if (o.mode === 'login') {
      o.busy = true; o.err = ''; renderOnboard();
      try {
        const res = await S.store.studentLogin(nick, pw);
        if (!res.ok) { o.err = res.message || '로그인하지 못했어요.'; o.busy = false; renderOnboard(); return; }
        S.profile = res.profile || (await S.store.getMe());
        S.seen = loadSeen();
        toast('다시 만나서 반가워요, ' + S.profile.nickname + '님! 🎉');
        await refreshFeed();
        nav('feed');
      } catch (e) { o.err = friendly(e); o.busy = false; renderOnboard(); }
      return;
    }
    const pw2 = String(o.password2 || '').trim();
    if (pw !== pw2) { o.err = '비밀번호 확인이 서로 달라요.'; renderOnboard(); return; }
    o.busy = true; o.err = '';
    renderOnboard();
    try {
      S.profile = await S.store.createProfile({ nickname: nick, level: o.level, animal: o.animal, teacherName: o.teacherName || '', password: pw });
      S.seen = { ts: 0 };
      toast('환영해요, ' + S.profile.nickname + '님! 🎉');
      await refreshFeed();
      nav('feed');
    } catch (e) {
      o.err = friendly(e); o.busy = false; renderOnboard();
    }
  }

  /* ==========================================================
     피드
     ========================================================== */
  async function refreshFeed() {
    S.feed = await S.store.loadFeed();
    computeNewCount();
  }
  function computeNewCount() {
    const me = S.profile; let n = 0;
    if (!me || !S.feed) { S.newCount = 0; return; }
    S.feed.forEach(function (e) {
      if (e.userId !== me.userId) return;
      e.comments.forEach(function (c) { if (c.userId !== me.userId && isNewTs(c.createdAt)) n++; });
      if (isNewTs(e.teacherCommentAt)) n++;
    });
    S.newCount = n;
  }

  function feedEntries() {
    let list = (S.feed || []).slice();
    if (S.feedFilter === 'class' && S.profile.teacherName) list = list.filter(function (e) { return e.who.teacherName === S.profile.teacherName; });
    return list;
  }

  function feedHtml() {
    const me = S.profile;
    let html = '<section class="view view-feed">';
    html += '<div class="hello"><div class="hello-tx"><p class="hello-hi">안녕, <strong>' + esc(me.nickname) + '</strong>님! 🌿</p><p class="hello-sub">오늘은 어떤 책을 펼쳐 볼까요?</p></div>' +
      '<button type="button" class="hello-av" data-action="nav" data-route="shop" aria-label="꾸미기 상점 가기">' + avatar(me.animal, me.equipped, 60) + '</button></div>';
    if (S.newCount > 0) {
      html += '<button type="button" class="new-banner" data-action="nav" data-route="shelf"><span>💬 새 댓글·선생님 코멘트 <strong>' + S.newCount + '개</strong>가 도착했어요</span><span class="nb-go">보러가기 →</span></button>';
    }
    const rejectedMine = (S.myEntries || []).filter(function (e) { return e.status === 'rejected'; }).length;
    if (rejectedMine > 0) {
      html += '<button type="button" class="new-banner reject-banner" data-action="nav" data-route="shelf"><span>⚠️ 반려된 독서 인증 <strong>' + rejectedMine + '건</strong>이 있어요</span><span class="nb-go">이유·코멘트 보기 →</span></button>';
    }
    html += '<div class="sec-head"><h2 class="sec-title">친구들 책장</h2><div class="chips">' +
      '<button type="button" class="chip-btn' + (S.feedFilter === 'all' ? ' on' : '') + '" data-action="feed-filter" data-v="all">전체</button>' +
      '<button type="button" class="chip-btn' + (S.feedFilter === 'class' ? ' on' : '') + '" data-action="feed-filter" data-v="class"' + (me.teacherName ? '' : ' data-need-teacher="1"') + '>우리 반' + (me.teacherName ? '' : ' 🔒') + '</button></div></div>';
    const list = feedEntries();
    html += '<p class="sec-sub">' + (S.feedFilter === 'class' ? esc(me.teacherName) + ' 쌤 반 ' : '') + '친구들의 최근 인증 ' + list.length + '개</p>';
    if (!S.feed) html += '<div class="loading-card">불러오는 중…</div>';
    else if (!list.length) html += emptyState('📚', '아직 첫 인증이 없어요', '첫 번째 책을 기록해 볼까요?', '첫 책 인증하기', 'nav', 'write');
    else html += '<div class="entries">' + list.map(function (e) { return entryCardHtml(e, { ctx: 'feed' }); }).join('') + '</div>';
    html += '</section>';
    return html;
  }

  /* ==========================================================
     인증하기 (책 검색 · 직접 입력 · 독서 인증)
     ========================================================== */
  function writeSubTabs() {
    return '<div class="seg seg2 write-subtabs"><button type="button" class="seg-btn' + (S.writeTab === 'write' ? ' on' : '') + '" data-action="write-tab" data-v="write">✏️ 독서 인증</button>' +
      '<button type="button" class="seg-btn' + (S.writeTab === 'recommend' ? ' on' : '') + '" data-action="write-tab" data-v="recommend">📚 추천도서</button></div>';
  }

  function writeInner() {
    const wf = S.wf; const me = S.profile; const lv = C.LEVELS[me.level];
    let html = '';
    // ---- 1. 책 고르기
    html += '<div class="card form-card">';
    if (wf.book) {
      html += '<h3 class="step-title"><span class="step-num">1</span> 오늘 읽은 책</h3>' +
        '<div class="selected-book">' + bookCover(wf.book.coverUrl, wf.book.coverColor, wf.book.title, 64, 88) +
        '<div class="sb-info"><div class="sb-title">' + esc(wf.book.title) + '</div>' + (wf.book.author ? '<div class="sb-author">' + esc(wf.book.author) + '</div>' : '') +
        '<button type="button" class="link-btn" data-action="change-book">다른 책으로 바꾸기</button></div></div>';
    } else if (wf.manualOpen) {
      const m = wf.manual;
      html += '<h3 class="step-title"><span class="step-num">1</span> 책 정보 직접 입력</h3>' +
        '<label class="f-label" for="man-title">책 제목 <span class="req">필수</span></label><input id="man-title" class="f-input" maxlength="120" data-input="man-title" placeholder="예: 어린 왕자" value="' + esc(m.title) + '" autocomplete="off">' +
        '<label class="f-label" for="man-author">지은이 <span class="opt">(선택)</span></label><input id="man-author" class="f-input" maxlength="80" data-input="man-author" placeholder="예: 생텍쥐페리" value="' + esc(m.author) + '" autocomplete="off">' +
        '<label class="f-label">표지 사진 <span class="opt">(선택)</span></label>' +
        '<div class="cover-upload"><div class="cover-prev">' + bookCover(m.coverUrl, m.coverColor, m.title || '내 책', 64, 88) + '</div>' +
        '<div class="cover-ctl"><label class="btn btn-small btn-ghost file-btn">📷 사진 올리기<input type="file" accept="image/*" data-change="cover-upload" hidden></label>' +
        (m.coverUrl ? '<button type="button" class="link-btn" data-action="remove-cover">사진 빼기</button>' : '') +
        '<p class="hint">표지가 없어도 괜찮아요. 아래 색으로 예쁜 기본 표지를 만들어 드려요.</p>' +
        '<div class="swatches">' + COVER_COLORS.map(function (c) { return '<button type="button" class="swatch' + (m.coverColor === c ? ' on' : '') + '" style="background:' + c + '" data-action="cover-color" data-color="' + c + '" aria-label="표지 색"></button>'; }).join('') + '</div></div></div>' +
        '<div class="row gap"><button type="button" class="btn btn-ghost" data-action="close-manual">← 검색으로 돌아가기</button><button type="button" class="btn btn-primary" data-action="manual-apply">이 책으로 정하기</button></div>';
    } else {
      html += '<h3 class="step-title"><span class="step-num">1</span> 어떤 책을 읽었나요?</h3>' +
        '<div class="search-row"><input id="book-q" class="f-input" data-input="book-q" placeholder="책 제목이나 지은이를 검색해 보세요" value="' + esc(wf.searchQ) + '" enterkeyhint="search" autocomplete="off">' +
        '<button type="button" class="btn btn-primary" data-action="book-search">검색</button></div>' +
        '<p class="hint">검색 결과에서 책을 누르면 표지 · 제목 · 지은이가 자동으로 들어가요.</p>';
      if (wf.searching) html += '<div class="search-loading"><span class="spinner"></span> 책을 찾고 있어요…</div>';
      if (wf.searchErr) html += '<div class="form-err soft">' + esc(wf.searchErr) + '</div>';
      if (wf.results && wf.results.length) {
        html += '<div class="book-results">' + wf.results.map(function (b, i) {
          return '<button type="button" class="book-result" data-action="pick-book" data-idx="' + i + '">' + bookCover(b.coverUrl, colorForTitle(b.title), b.title, 42, 58) +
            '<span class="br-text"><span class="br-title">' + esc(b.title) + '</span><span class="br-meta">' + esc([b.author, b.publisher, b.year].filter(Boolean).join(' · ')) + '</span></span>' +
            '<span class="br-pick">선택</span></button>';
        }).join('') + '</div>';
      } else if (wf.results && !wf.results.length && !wf.searching) {
        html += '<div class="search-empty">검색 결과가 없어요. 책 제목을 살짝 바꿔 보거나 <strong>직접 입력</strong>으로 기록해 주세요.</div>';
      }
      html += '<div class="manual-link"><button type="button" class="link-btn" data-action="open-manual">찾는 책이 없나요? 직접 입력하기 →</button></div>';
    }
    html += '</div>';

    // ---- 2. 기억에 남는 문장
    html += '<div class="card form-card"><h3 class="step-title"><span class="step-num">2</span> 기억에 남는 문장 <span class="opt">선택</span><span class="plus-chip">+' + C.SENTENCE_BONUS + 'P</span></h3>' +
      '<textarea id="wf-sentence" class="f-textarea" data-input="sentence" maxlength="' + C.SENTENCE_MAX + '" rows="2" placeholder="마음에 남은 문장 한 줄을 적어 보세요">' + esc(wf.sentence) + '</textarea>' +
      '<div class="counter-line"><span class="hint">책에서 마음을 울린 문장이 있다면 그대로 적어 주세요.</span><span class="counter"><span id="cnt-sentence">' + C.charCount(wf.sentence) + '</span>/' + C.SENTENCE_MAX + '</span></div></div>';

    // ---- 3. 소감
    html += '<div class="card form-card"><h3 class="step-title"><span class="step-num">3</span> 읽은 후 소감 <span class="req">필수</span><span class="plus-chip">+' + C.ENTRY_BASE + 'P</span></h3>' +
      '<textarea id="wf-review" class="f-textarea review-input" data-input="review" rows="7" placeholder="' + (me.level === 'elementary' ? '어떤 장면이 기억에 남았나요? 왜 그랬을까요? 내 생각을 적어 보세요.' : '인상 깊은 부분과 그 까닭, 내 생각을 함께 적어 보세요.') + '">' + esc(wf.review) + '</textarea>' +
      '<div class="count-row"><span class="count-big" id="cnt-review">0</span><span class="count-of">/ <span id="cnt-min">' + lv.min + '</span>자 <small>(공백 제외)</small></span><span class="cnt-state" id="cnt-state"></span></div>' +
      '<div class="progress"><div class="progress-fill" id="cnt-bar"></div></div>' +
      '<p class="hint" id="cnt-hint">' + lv.label + ' ' + lv.minText + ' 이상 · ' + lv.bonusText + ' 넘으면 +' + C.LONG_BONUS + 'P 보너스!</p></div>';

    // ---- 제출 바
    html += '<div class="submit-bar"><div class="pts-prev"><span class="pts-total" id="pts-total">+' + C.ENTRY_BASE + 'P</span><span class="pts-break" id="pts-break">기본 ' + C.ENTRY_BASE + 'P</span></div>' +
      '<button type="button" class="btn btn-primary btn-submit" id="btn-submit" data-action="submit-entry" disabled>인증 등록하기</button></div>';
    html += '<p class="write-tip">💡 같은 책은 한 번만 기록할 수 있어요. 포인트는 <strong>인증 +' + C.ENTRY_BASE + 'P</strong> · <strong>문장 +' + C.SENTENCE_BONUS + 'P</strong> · <strong>길게 쓰기 +' + C.LONG_BONUS + 'P</strong>!</p>';
    return html;
  }

  function updateWriteUI() {
    const wf = S.wf; const me = S.profile; const lv = C.LEVELS[me.level];
    if (!me) return;
    const count = C.charCount(wf.review);
    const sentOk = !!wf.sentence.trim();
    const bonus = count >= lv.bonusAt;
    const elCnt = $('#cnt-review'); if (elCnt) elCnt.textContent = String(count);
    const bar = $('#cnt-bar'); if (bar) bar.style.width = Math.min(100, Math.round(count / lv.min * 100)) + '%';
    if (bar) bar.classList.toggle('bonus', bonus);
    const st = $('#cnt-state');
    if (st) {
      if (count >= lv.bonusAt) { st.textContent = '🎉 잘 썼어요! +' + C.LONG_BONUS + 'P 보너스!'; st.className = 'cnt-state bonus'; }
      else if (count >= lv.min) { st.textContent = '✅ ' + lv.min + '자 충족! ' + (lv.bonusAt - count) + '자 더 쓰면 +' + C.LONG_BONUS + 'P'; st.className = 'cnt-state ok'; }
      else { st.textContent = (lv.min - count) + '자 더 써 주세요'; st.className = 'cnt-state need'; }
    }
    const hint = $('#cnt-hint');
    if (hint) hint.textContent = bonus ? '보너스까지 받았어요! 멋진 소감이에요.' : (lv.label + ' ' + lv.minText + ' 이상 · ' + lv.bonusText + ' 넘으면 +' + C.LONG_BONUS + 'P 보너스!');
    const total = C.ENTRY_BASE + (sentOk ? C.SENTENCE_BONUS : 0) + (bonus ? C.LONG_BONUS : 0);
    const tot = $('#pts-total'); if (tot) tot.textContent = '+' + total + 'P';
    const brk = $('#pts-break');
    if (brk) brk.textContent = '기본 ' + C.ENTRY_BASE + 'P' + (sentOk ? ' + 문장 ' + C.SENTENCE_BONUS + 'P' : '') + (bonus ? ' + 길게 ' + C.LONG_BONUS + 'P' : '');
    const btn = $('#btn-submit');
    if (btn) {
      const dis = !wf.book || count < lv.min || wf.busy;
      btn.disabled = dis;
      if (wf.busy) btn.textContent = '등록하는 중…';
      else if (!wf.book) btn.textContent = '1단계: 책을 먼저 골라 주세요';
      else if (count < lv.min) btn.textContent = (lv.min - count) + '자 더 쓰면 등록 가능';
      else btn.textContent = '인증 등록하기';
    }
    const sc = $('#cnt-sentence'); if (sc) sc.textContent = String(C.charCount(wf.sentence));
  }

  /* ---------- 책 검색 (내장 추천도서 689권 우선 → Open Library → Google Books) ---------- */
  async function fetchJson(url, ms) {
    const ctrl = new AbortController();
    const t = setTimeout(function () { ctrl.abort(); }, ms || 8000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(t); }
  }
  function cleanGoogleTitle(t) { return String(t || '').replace(/\s*—\s*/g, ' — ').trim(); }
  async function searchBooks(q) {
    const out = [];
    const seen = {};
    function push(b) {
      const k = C.normTitle(b.title) + '|' + String(b.author || '').slice(0, 6);
      if (!b.title || seen[k]) return; seen[k] = 1; out.push(b);
    }
    // 1) 내장 추천도서 689권에서 즉시 검색 (오프라인 안전 · 알라딘 실물 표지)
    const nq = C.normTitle(q);
    if (nq && window.RC_RECOMMENDED && Array.isArray(window.RC_RECOMMENDED.books)) {
      window.RC_RECOMMENDED.books.forEach(function (b) {
        const hay = C.normTitle((b.t || '') + ' ' + (b.a || '') + ' ' + (b.p || ''));
        if (hay.indexOf(nq) >= 0) {
          push({ title: b.t, subtitle: '', author: b.a || '', publisher: b.p || '', year: b.yr ? String(b.yr) : '', coverUrl: b.cv || '', source: 'recommended' });
        }
      });
    }
    // 2) 결과가 적으면 Open Library 검색 보강
    let extOk = false;
    if (out.length < 6) {
      try {
        const data = await fetchJson('https://openlibrary.org/search.json?limit=12&fields=title,author_name,first_publish_year,publisher,cover_i&q=' + encodeURIComponent(q), 6500);
        (data.docs || []).forEach(function (d) {
          if (!d.title) return;
          push({ title: d.title, subtitle: '', author: (d.author_name || []).slice(0, 2).join(', '), publisher: (d.publisher || [])[0] || '', year: d.first_publish_year ? String(d.first_publish_year) : '', coverUrl: d.cover_i ? ('https://covers.openlibrary.org/b/id/' + d.cover_i + '-M.jpg') : '', source: 'openlibrary' });
        });
        extOk = true;
      } catch (e2) { /* 무시 */ }
    }
    // 3) 여전히 적으면 Google Books 보조 시도 (429 한도 초과 시 조용히 무시)
    if (out.length < 4) {
      try {
        const data = await fetchJson('https://www.googleapis.com/books/v1/volumes?q=' + encodeURIComponent(q) + '&maxResults=12&printType=books', 5500);
        (data.items || []).forEach(function (it) {
          const v = it.volumeInfo || {};
          let cover = (v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail)) || '';
          cover = String(cover).replace(/^http:\/\//, 'https://').replace(/&zoom=\d/, '&zoom=2');
          push({ title: cleanGoogleTitle(v.title), subtitle: v.subtitle || '', author: (v.authors || []).join(', '), publisher: v.publisher || '', year: v.publishedDate ? String(v.publishedDate).slice(0, 4) : '', coverUrl: cover, source: 'google' });
        });
        extOk = true;
      } catch (e) { /* 429 등 외부 한도 초과는 추천도서 결과로 대체 */ }
    }
    if (!extOk && out.length === 0) throw new Error('찾는 책이 추천 목록에 없어요. 아래 “직접 입력”으로 기록해 주세요!');
    return out.slice(0, 14);
  }

  async function doBookSearch() {
    const q = String(S.wf.searchQ || '').trim();
    if (!q) { toast('책 제목이나 지은이를 입력해 주세요.'); return; }
    S.wf.searching = true; S.wf.searchErr = ''; S.wf.results = null;
    if (S.view === 'write') render(true);
    try {
      S.wf.results = await searchBooks(q);
    } catch (e) { S.wf.searchErr = friendly(e); S.wf.results = []; }
    S.wf.searching = false;
    if (S.view === 'write') render(true);
  }

  async function autoFetchCover(prefillTitle) {
    const wf = S.wf;
    try {
      const res = await searchBooks(prefillTitle);
      const norm = C.normTitle(prefillTitle);
      const best = res.find(function (b) { return C.normTitle(b.title).indexOf(norm) >= 0 || norm.indexOf(C.normTitle(b.title)) >= 0; }) || res[0];
      if (best && best.coverUrl && wf.book && wf.book.autoCover && C.normTitle(wf.book.title) === norm) {
        wf.book.coverUrl = best.coverUrl;
        if (!wf.book.author && best.author) wf.book.author = best.author;
        if (S.view === 'write') render(true);
      }
    } catch (e) { /* 표지를 못 찾아도 기본 표지로 기록 가능 */ }
  }

  async function submitEntry() {
    const wf = S.wf; const me = S.profile; const lv = C.LEVELS[me.level];
    if (wf.busy) return;
    if (!wf.book) { toast('먼저 책을 골라 주세요.'); return; }
    const count = C.charCount(wf.review);
    if (count < lv.min) { toast(lv.label + '은 ' + lv.minText + ' 이상 써 주세요. (지금 ' + count + '자)'); return; }
    wf.busy = true; updateWriteUI();
    try {
      const res = await S.store.submitEntry({ title: wf.book.title, author: wf.book.author || '', coverUrl: wf.book.coverUrl || '', coverColor: wf.book.coverColor || colorForTitle(wf.book.title), sentence: wf.sentence.trim(), review: wf.review.trim() });
      S.profile = await S.store.getMe();
      const bookTitle = wf.book.title;
      S.wf = newWf();
      await refreshFeed();
      S.myEntries = null; S.myRewards = null;
      S.modal = { type: 'result', title: bookTitle, res: res };
      render();
    } catch (e) {
      wf.busy = false;
      toast(friendly(e));
      render(true);
    }
  }

  /* ==========================================================
     추천도서
     ========================================================== */
  function recData() { return window.RC_RECOMMENDED || { collections: [], groups: [], books: [] }; }
  function recReadSet() {
    const set = {};
    (S.myEntries || []).forEach(function (e) { if (e.status === 'active') set[C.normTitle(e.title)] = true; });
    return set;
  }
  function recFiltered() {
    const d = recData(); const r = S.rec;
    const groupsById = {}; d.groups.forEach(function (g) { groupsById[g.id] = g; });
    const q = C.normTitle(r.q);
    const list = d.books.filter(function (b) {
      const ls = b.links.filter(function (l) { return l.c === r.coll && (r.group === 'all' || l.g === r.group); });
      if (!ls.length) return false;
      if (q) {
        const hay = C.normTitle(b.t + ' ' + (b.a || '') + ' ' + (b.p || '') + ' ' + (b.d || ''));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    return list;
  }

  function recommendInner() {
    const d = recData(); const r = S.rec; const me = S.profile;
    const coll = d.collections.find(function (c) { return c.id === r.coll; }) || d.collections[0];
    const groups = d.groups.filter(function (g) { return g.c === r.coll; });
    const read = recReadSet();
    const list = recFiltered();
    const readCnt = list.filter(function (b) { return read[C.normTitle(b.t)]; }).length;
    const shown = list.slice(0, r.limit);
    const groupsById = {}; d.groups.forEach(function (g) { groupsById[g.id] = g; });

    let html = '<div class="rec-head card">' +
      '<div class="rec-head-top"><h2 class="sec-title">📚 추천도서</h2><span class="rec-count">' + list.length + '권 · 읽음 ' + readCnt + '</span></div>' +
      (coll.id !== 'goyeose' ? '<p class="rec-src">출처 : 라온북다움</p>' : '') +
      '<div class="seg seg3 rec-coll">' + d.collections.map(function (c) { return '<button type="button" class="seg-btn' + (c.id === r.coll ? ' on' : '') + '" data-action="rec-coll" data-v="' + c.id + '">' + esc(c.name) + '</button>'; }).join('') + '</div>' +
      '<div class="rec-groups">' + ['<button type="button" class="chip-btn' + (r.group === 'all' ? ' on' : '') + '" data-action="rec-group" data-v="all">전체</button>'].concat(groups.map(function (g) {
        return '<button type="button" class="chip-btn' + (r.group === g.id ? ' on' : '') + '" data-action="rec-group" data-v="' + g.id + '">' + esc(g.label) + '</button>';
      })).join('') + '</div>' +
      '<div class="search-row rec-search"><input id="rec-q" class="f-input" data-input="rec-q" placeholder="추천도서 제목·지은이 검색" value="' + esc(r.q) + '" autocomplete="off">' + (r.q ? '<button type="button" class="btn btn-ghost" data-action="rec-clear">지우기</button>' : '') + '</div>' +
      '</div>';

    if (!list.length) html += emptyState('🔎', '찾는 책이 없어요', '다른 검색어로 찾아보거나 “전체”로 돌아가 보세요.', '', '');
    html += '<div class="rec-list">' + shown.map(function (b) {
      const ls = b.links.filter(function (l) { return l.c === r.coll; });
      const isRead = !!read[C.normTitle(b.t)];
      const badges = ls.map(function (l) { const g = groupsById[l.g]; return (g ? g.label : '') + (l.cat && l.cat !== '문학' ? ' · ' + l.cat : (l.c === 'middle' ? '' : (l.cat ? ' · ' + l.cat : ''))); }).filter(Boolean);
      const subNote = ls.map(function (l) { return l.sub || ''; }).filter(Boolean)[0] || '';
      const note = ls.map(function (l) { return l.note || ''; }).filter(Boolean)[0] || '';
      const fw = b.fw || '';
      const expanded = r.expanded === b.id;
      const cover = b.cv || '';
      return '<article class="rec-card card' + (isRead ? ' is-read' : '') + '" data-book="' + b.id + '">' +
        '<div class="rec-top"><div class="rec-tile' + (cover ? ' has-cover' : '') + '" style="background:' + colorForTitle(b.t) + '">' +
        (cover ? '<img class="rec-cover" src="' + esc(cover) + '" alt="' + esc(b.t) + ' 표지" loading="lazy" decoding="async" onerror="this.onerror=null;this.parentNode.classList.remove(\'has-cover\');this.remove();">' : '') +
        '<span>📖</span></div><div class="rec-info">' +
        '<div class="rec-title-row"><h3>' + esc(b.t) + '</h3>' + (isRead ? '<span class="read-badge">✅ 읽었어요</span>' : '') + '</div>' +
        '<div class="rec-meta">' + esc([b.a, b.p].filter(Boolean).join(' · ') + (b.pg ? ((b.a || b.p) ? ' · ' : '') + b.pg + '쪽' : '') + (b.yr ? ' · ' + b.yr : '')) + '</div>' +
        '<div class="rec-badges">' + badges.map(function (x) { return '<span class="chip chip-mini">' + esc(x) + '</span>'; }).join('') + (subNote ? '<span class="chip chip-mini sub">' + esc(subNote) + '</span>' : '') + '</div>' +
        '</div></div>' +
        (b.d ? '<p class="rec-desc' + (expanded ? '' : ' clamp3') + '">' + esc(b.d) + '</p>' + (b.d.length > 70 ? '<button type="button" class="link-btn more-btn" data-action="rec-toggle" data-id="' + b.id + '">' + (expanded ? '접기' : '더 보기') + '</button>' : '') : '') +
        ((fw || note) ? '<p class="rec-fw">' + (fw ? '<span class="fw-label">이런 친구에게</span> ' + esc(fw) : '') + (note ? (fw ? ' · ' : '') + '<span class="fw-label">수업 메모</span> ' + esc(note) : '') + '</p>' : '') +
        '<div class="rec-foot"><button type="button" class="btn btn-small btn-primary" data-action="rec-write" data-id="' + b.id + '">이 책 인증하기 →</button></div>' +
        '</article>';
    }).join('') + '</div>';
    if (list.length > shown.length) html += '<button type="button" class="btn btn-ghost btn-block" data-action="rec-more">더 보기 (' + (list.length - shown.length) + '권 더)</button>';
    return html;
  }

  /* ==========================================================
     명예의 전당
     ========================================================== */
  async function loadBoard() {
    const r = S.rank;
    const teacher = r.period === 'class' ? (S.profile.teacherName || '') : null;
    const key = r.period + '|' + r.metric + '|' + (teacher || '');
    if (r.loadingKey === key && r.rows) return;
    r.rows = await S.store.leaderboard(r.period === 'month' ? 'month' : 'all', r.metric, teacher);
    r.loadingKey = key;
  }

  function hallHtml() {
    const me = S.profile; const r = S.rank; const rows = r.rows || [];
    const metric = r.metric;
    const valOf = function (x) { return metric === 'points' ? num(x.points) + 'P' : x.books + '권'; };
    const subOf = function (x) { return metric === 'points' ? x.books + '권' : num(x.points) + 'P'; };
    let html = '<section class="view view-hall">' +
      '<div class="page-head"><h2>🏆 명예의 전당</h2><p>책을 많이 읽은 친구들이 이곳에 모여요!</p></div>' +
      '<div class="seg seg3 hall-period">' +
      '<button type="button" class="seg-btn' + (r.period === 'all' ? ' on' : '') + '" data-action="hall-period" data-v="all">전체</button>' +
      '<button type="button" class="seg-btn' + (r.period === 'month' ? ' on' : '') + '" data-action="hall-period" data-v="month">이번 달</button>' +
      '<button type="button" class="seg-btn' + (r.period === 'class' ? ' on' : '') + '" data-action="hall-period" data-v="class"' + (me.teacherName ? '' : ' data-need-teacher="1"') + '>우리 반' + (me.teacherName ? '' : ' 🔒') + '</button></div>' +
      '<div class="hall-row"><div class="seg seg2 seg-metric"><button type="button" class="seg-btn' + (metric === 'books' ? ' on' : '') + '" data-action="hall-metric" data-v="books">📚 권수</button><button type="button" class="seg-btn' + (metric === 'points' ? ' on' : '') + '" data-action="hall-metric" data-v="points">⭐ 포인트</button></div>' +
      '<span class="hall-note">' + (r.period === 'month' ? '이번 달' : (r.period === 'class' ? esc(me.teacherName || '') + ' 쌤 반' : '전체 기간')) + ' · ' + (metric === 'points' ? '누적 포인트' : '읽은 책') + ' 기준</span></div>';

    if (!rows.length) {
      html += emptyState('🏆', '아직 명예의 전당이 비어 있어요', '첫 번째 책을 인증하고 1등 주인공이 되어 보세요!', '인증하러 가기', 'nav', 'write');
    } else {
      const top = rows.slice(0, 3);
      const order = [top[1], top[0], top[2]];
      html += '<div class="podium">' + order.map(function (x, i) {
        if (!x) return '<div class="podium-col ghost"></div>';
        const place = i === 1 ? 1 : (i === 0 ? 2 : 3);
        return '<div class="podium-col p' + place + '">' +
          (place === 1 ? '<div class="podium-crown" aria-hidden="true">👑</div>' : '') +
          '<div class="podium-av">' + avatar(x.animal, x.equipped, place === 1 ? 92 : 78) + '</div>' +
          '<div class="podium-name">' + esc(x.nickname) + '</div>' +
          '<div class="podium-val">' + valOf(x) + '</div>' +
          '<div class="podium-sub">' + levelChip(x.level) + ' ' + subOf(x) + '</div>' +
          '<div class="podium-block"><span class="podium-rank">' + x.rank + '</span></div></div>';
      }).join('') + '</div>';

      const rest = rows.slice(3);
      if (rest.length) html += '<div class="rank-list card">' + rest.map(function (x) {
        return '<div class="rank-row' + (x.userId === me.userId ? ' me' : '') + '"><span class="rk">' + x.rank + '</span>' + avatar(x.animal, x.equipped, 40) +
          '<div class="rk-who"><div class="rk-name">' + esc(x.nickname) + (x.userId === me.userId ? ' <span class="me-tag">나</span>' : '') + '</div><div class="rk-meta">' + levelChip(x.level) + (x.teacherName ? ' <span class="rk-teacher">' + esc(x.teacherName) + ' 쌤</span>' : '') + '</div></div>' +
          '<div class="rk-val"><strong>' + valOf(x) + '</strong><span>' + subOf(x) + '</span></div></div>';
      }).join('') + '</div>';

      const mine = rows.find(function (x) { return x.userId === me.userId; });
      if (mine) {
        const inTop = rows.indexOf(mine) < 3;
        html += '<div class="myrank card"><span class="myrank-label">내 순위</span><span class="myrank-num">' + mine.rank + '위</span>' + avatar(mine.animal, mine.equipped, 40) +
          '<span class="myrank-name">' + esc(mine.nickname) + '</span><span class="myrank-val">' + valOf(mine) + ' · ' + subOf(mine) + '</span>' + (inTop ? '<span class="me-tag">포디움</span>' : '') + '</div>';
      } else {
        html += '<div class="myrank card empty-rank"><span>아직 이 순위표에 없어요. 책을 인증하면 올라가요!</span></div>';
      }
    }
    html += '</section>';
    return html;
  }

  /* ==========================================================
     내 책장
     ========================================================== */
  async function refreshShelf() {
    S.myEntries = await S.store.loadMyEntries();
    S.myRewards = await S.store.myRewards().catch(function () { return []; });
    S.profile = (await S.store.getMe()) || S.profile;
  }

  function rewardsHtml() {
    const list = S.myRewards || [];
    if (!S.profile.teacherName || !list.length) return '';
    let html = '<div class="rewards card"><div class="rewards-head"><h3>🎁 ' + esc(S.profile.teacherName) + ' 쌤의 독서 미션</h3><span class="hint">누적 기준</span></div>' + list.map(function (r) {
      const unit = r.goalType === 'books' ? '권' : 'P';
      const pct = Math.min(100, Math.round(r.current / r.goalValue * 100));
      const remain = Math.max(0, r.goalValue - r.current);
      const valText = r.achieved
        ? (r.goalType === 'books' ? ('목표 ' + r.goalValue + '권 달성 ✓') : ('목표 ' + num(r.goalValue) + 'P 달성 ✓'))
        : (r.goalType === 'books' ? (r.current + ' / ' + r.goalValue + '권') : (num(r.current) + ' / ' + num(r.goalValue) + 'P'));
      let state;
      if (r.claimedAt) state = '<span class="reward-state done">✅ 수령 완료</span>';
      else if (r.achieved) state = '<span class="reward-state ready">🎉 달성! 선생님께 확인받기</span>';
      else state = '<span class="reward-state ing">' + (r.goalType === 'books' ? remain + '권 더!' : num(remain) + 'P 더!') + '</span>';
      return '<div class="reward' + (r.achieved ? ' ach' : '') + (r.claimedAt ? ' claimed' : '') + '">' +
        '<div class="reward-top"><strong class="reward-title">' + esc(r.title) + '</strong>' + state + '</div>' +
        (r.memo ? '<p class="reward-memo">' + esc(r.memo) + '</p>' : '') +
        '<div class="reward-progress"><div class="progress"><div class="progress-fill' + (r.achieved ? ' bonus' : '') + '" style="width:' + pct + '%"></div></div><span class="reward-val">' + valText + '</span></div></div>';
    }).join('') + '</div>';
    return html;
  }

  function shelfHtml() {
    const me = S.profile; const list = S.myEntries || [];
    const ok = list.filter(function (e) { return e.status === 'active'; });
    let cmtCount = 0; let tcmtCount = 0;
    list.forEach(function (e) { cmtCount += e.comments.filter(function (c) { return c.userId !== me.userId; }).length; if (e.teacherComment) tcmtCount++; });
    let html = '<section class="view view-shelf">';
    const me3d = window.RC_STUDIO3D && window.RC_STUDIO3D.loadSaved(me.userId);
    const shelfAv = me3d && me3d.dataUrl
      ? '<span class="av av-3d" style="width:96px;height:96px"><img src="' + me3d.dataUrl + '" alt="내 3D 캐릭터"></span>'
      : avatar(me.animal, me.equipped, 96);
    html += '<div class="profile-card card"><div class="pc-av">' + shelfAv + '</div>' +
      '<div class="pc-info"><div class="pc-name">' + esc(me.nickname) + ' ' + levelChip(me.level) + '</div>' +
      '<div class="pc-sub">' + (me.teacherName ? teacherChip(me.teacherName) : '<span class="muted">담당 선생님 없음</span>') + '</div>' +
      '<div class="pc-pts"><strong>' + num(me.points) + 'P</strong> <span class="muted">남은 포인트</span><br><span class="muted">누적 ' + num(me.earnedPoints) + 'P</span></div></div>' +
      '<div class="pc-btns"><button type="button" class="btn btn-small btn-primary" data-action="nav" data-route="shop">꾸미기 상점</button><button type="button" class="btn btn-small btn-soft" data-action="nav" data-route="studio">🧊 3D 꾸미기</button><button type="button" class="btn btn-small btn-ghost" data-action="open-profile-edit">프로필 수정</button><button type="button" class="btn btn-small btn-ghost danger pc-logout" data-action="logout">로그아웃</button><button type="button" class="link-btn danger pc-withdraw" data-action="withdraw-open" aria-label="계정 탈퇴하기">탈퇴하기</button></div></div>';
    html += rewardsHtml();
    html += '<div class="stat-row"><div class="stat"><strong>' + ok.length + '</strong><span>읽은 책</span></div><div class="stat"><strong>' + cmtCount + '</strong><span>받은 댓글</span></div><div class="stat"><strong>' + tcmtCount + '</strong><span>선생님 코멘트</span></div></div>';
    html += '<div class="sec-head"><h2 class="sec-title">내 책장</h2><span class="sec-count">' + list.length + '권</span></div>';
    if (S.myEntries === null) html += '<div class="loading-card">불러오는 중…</div>';
    else if (!list.length) html += emptyState('🌱', '아직 책장이 비어 있어요', '첫 번째 책을 인증하고 포인트를 모아 보세요!', '첫 책 인증하기', 'nav', 'write');
    else html += '<div class="entries">' + list.map(function (e) { return entryCardHtml(e, { ctx: 'shelf' }); }).join('') + '</div>';
    html += '</section>';
    return html;
  }

  /* ==========================================================
     꾸미기 상점
     ========================================================== */
  function shopHtml() {
    const me = S.profile; const slot = S.shopSlot;
    const items = CH.ITEMS.filter(function (it) { return it.slot === slot; });
    const prevEq = Object.assign({}, me.equipped || {}, S.shopPreview || {});
    const isPreviewing = S.shopPreview && Object.keys(S.shopPreview).length > 0;
    const previewNames = isPreviewing ? Object.keys(S.shopPreview).map(function (k) {
      const it = CH.ITEM_MAP[S.shopPreview[k]];
      return it ? it.name : '';
    }).filter(Boolean) : [];
    let html = '<section class="view view-shop">' +
      '<div class="page-head with-back"><button type="button" class="back-btn" data-action="nav" data-route="shelf" aria-label="내 책장으로">←</button><h2>꾸미기 상점</h2><span class="pts-pill">🪙 ' + num(me.points) + 'P</span></div>' +
      '<div class="shop-preview card"><div class="sp-av">' + avatar(me.animal, prevEq, 116) + '</div><div class="sp-info"><div class="sp-name">' + esc(me.nickname) + '</div><div class="sp-sub">' + levelChip(me.level) + (me.teacherName ? ' ' + teacherChip(me.teacherName) : '') + '</div>' +
      (isPreviewing
        ? '<p class="sp-hint"><strong>👀 입어보는 중:</strong> ' + esc(previewNames.join(', ')) + ' <button type="button" class="link-btn" data-action="shop-preview-clear">원래대로</button></p>'
        : '<p class="sp-hint">카드를 누르면 안 산 것도 위에서 <strong>2D 미리보기</strong>할 수 있어요.<br>동물 친구는 언제든 <strong>무료</strong>로 바꿀 수 있어요.</p>') +
      '<button type="button" class="btn btn-small btn-soft" style="margin-top:8px" data-action="nav" data-route="studio">🧊 3D/2D 스튜디오 열기</button></div></div>';
    html += '<div class="card animal-pick"><h3 class="sub-title">동물 친구 고르기 <span class="opt">무료</span></h3><div class="animal-grid">' + CH.ANIMALS.map(function (a) {
      const on = me.animal === a.id;
      return '<button type="button" class="animal-btn' + (on ? ' on' : '') + '" data-action="shop-animal" data-id="' + a.id + '" aria-pressed="' + on + '">' + avatar(a.id, {}, 46) + '<span>' + a.name + '</span></button>';
    }).join('') + '</div></div>';
    html += '<div class="seg seg6 slot-tabs">' + CH.SLOTS.map(function (s) {
      const label = s.id === 'bg' ? '배경' : (s.id === 'hat' ? '모자' : (s.id === 'glasses' ? '안경' : (s.id === 'neck' ? '목도리' : (s.id === 'prop' ? '소품' : '가구'))));
      return '<button type="button" class="seg-btn' + (slot === s.id ? ' on' : '') + '" data-action="shop-slot" data-v="' + s.id + '">' + label + '</button>';
    }).join('') + '</div>';
    html += '<div class="shop-grid">' + items.map(function (it) {
      const owned = me.owned.indexOf(it.id) >= 0;
      const equipped = (me.equipped || {})[it.slot] === it.id;
      const trying = S.shopPreview && S.shopPreview[it.slot] === it.id;
      const prev = Object.assign({}, me.equipped || {}); prev[it.slot] = it.id;
      let bottom;
      if (owned) {
        bottom = equipped ? '<span class="eq-tag">장착 중</span><button type="button" class="btn btn-small btn-soft" data-action="unequip-item" data-slot="' + it.slot + '">해제</button>'
          : '<button type="button" class="btn btn-small btn-primary" data-action="equip-item" data-id="' + it.id + '">장착하기</button>';
      } else if (me.points < it.price) {
        bottom = '<span class="price">🪙 ' + it.price + 'P</span><div class="si-btn-row"><button type="button" class="btn btn-small btn-soft" data-action="shop-preview" data-id="' + it.id + '">' + (trying ? '벗기' : '입어보기') + '</button><button type="button" class="btn btn-small btn-disabled" disabled>' + (it.price - me.points) + 'P 부족</button></div>';
      } else {
        bottom = '<span class="price">🪙 ' + it.price + 'P</span><div class="si-btn-row"><button type="button" class="btn btn-small btn-soft" data-action="shop-preview" data-id="' + it.id + '">' + (trying ? '벗기' : '입어보기') + '</button><button type="button" class="btn btn-small btn-primary" data-action="buy-item" data-id="' + it.id + '">구매</button></div>';
      }
      return '<div class="shop-item card' + (equipped ? ' on' : '') + (owned ? ' owned' : '') + (trying ? ' trying' : '') + '"><div class="si-prev" data-action="shop-preview" data-id="' + it.id + '" style="cursor:pointer" title="눌러서 미리보기">' + avatar(me.animal, prev, 78) + '</div><div class="si-name">' + esc(it.name) + '</div><div class="si-bottom">' + bottom + '</div></div>';
    }).join('') + '</div>';
    html += '<p class="shop-tip">포인트는 독서 인증(+' + C.ENTRY_BASE + 'P) · 기억에 남는 문장(+' + C.SENTENCE_BONUS + 'P) · 길게 쓰기(+' + C.LONG_BONUS + 'P)를 <strong>선생님이 승인하면</strong> 지급돼요. 친구 댓글은 +' + C.COMMENT_POINT + 'P(하루 ' + C.COMMENT_DAILY_MAX + '번).</p>';
    html += '</section>';
    return html;
  }

  /* ==========================================================
     선생님 모드
     ========================================================== */
  function teacherState() {
    if (!S.teacher) S.teacher = { name: '', code: '', isAdmin: false, tab: 'entries', dash: null, filter: 'all', commentDrafts: {}, rejectOpen: null, rejectReason: '', rewardForm: null, adminErr: '', busy: false, msg: '' };
    return S.teacher;
  }

  function teacherLoginHtml() {
    const t = teacherState();
    return '<section class="view view-teacher"><div class="page-head"><h2>🍎 선생님 모드</h2><p>담당 학생의 인증을 살펴보고, 코멘트와 독서 미션을 남겨요.</p></div>' +
      '<div class="card teacher-login"><label class="f-label" for="t-name">선생님 이름</label><select id="t-name" class="f-input f-select">' + (S.teachers.length ? teacherOptions(t.name, true).replace('<option value="">선택 안 함</option>', '') : '<option value="">선생님</option>') + '</select>' +
      '<label class="f-label" for="t-code">선생님 코드 (숫자 6자리)</label><input id="t-code" class="f-input f-code" type="password" inputmode="numeric" maxlength="6" placeholder="••••••" autocomplete="off">' +
      (t.msg ? '<p class="form-err soft">' + esc(t.msg) + '</p>' : '') +
      '<button type="button" class="btn btn-primary btn-block btn-lg" data-action="teacher-login"' + (t.busy ? ' disabled' : '') + '>' + (t.busy ? '확인하는 중…' : '입장하기') + '</button>' +
      '<p class="hint">코드는 관리자 선생님(이지영 쌤)에게 받아요. 코드를 5번 틀리면 10분 동안 잠겨요.<br>학생은 이름·학교·담당 선생님을 고르고, 선생님은 이 코드로만 들어올 수 있어요.</p>' +
      '<div class="teacher-back-row"><button type="button" class="link-btn" data-action="nav" data-route="feed">' + (S.profile ? '← 학생 화면으로 돌아가기' : '← 처음 화면으로') + '</button></div></div></section>';
  }

  function teacherEntryCard(e) {
    const t = teacherState();
    const draft = t.commentDrafts[e.id] !== undefined ? t.commentDrafts[e.id] : (e.teacherComment || '');
    let html = '<article class="t-entry card' + (e.status === 'rejected' ? ' rejected' : '') + '" data-tentry="' + e.id + '">' +
      '<header class="entry-head">' + avatar(e.animal, e.equipped, 40) + '<div class="who"><div class="who-line"><strong class="who-name">' + esc(e.nickname) + '</strong>' + levelChip(e.level) + teacherChip(e.teacherName) + '</div><div class="who-time">' + fmtDateTime(e.createdAt) + ' · ' + e.charCount + '자</div></div>' +
      (e.status === 'active' ? ptsChip(e.pointsAwarded) : (e.status === 'pending' ? '<span class="chip chip-pending">승인 대기 · +' + num(e.pointsAwarded) + 'P 예정</span>' : '<span class="chip chip-rejected">반려됨</span>')) + '</header>' +
      '<div class="book-row">' + bookCover(e.coverUrl, e.coverColor, e.title, 48, 66) + '<div class="book-meta"><div class="book-title">' + esc(e.title) + '</div>' + (e.author ? '<div class="book-author">' + esc(e.author) + '</div>' : '') + '<div class="book-date">댓글 ' + e.commentCount + ' · 공감 ' + e.reactionCount + '</div></div></div>' +
      sentenceBlock(e) + '<div class="review-block"><div class="quote-label">읽은 후 소감</div><p class="review-text">' + esc(e.review).replace(/\n/g, '<br>') + '</p></div>';
    if (e.status === 'rejected') {
      html += '<div class="reject-note">⚠️ ' + esc(e.rejectedBy) + ' 쌤이 반려했어요' + (e.rejectReason ? ' · ' + esc(e.rejectReason) : '') + ' <button type="button" class="link-btn" data-action="teacher-restore" data-entry="' + e.id + '">승인하고 되돌리기</button></div>';
      if (e.teacherComment) html += teacherCommentBlock({ teacherComment: e.teacherComment, teacherCommentBy: e.teacherCommentBy, teacherCommentAt: e.teacherCommentAt });
    } else if (e.status === 'pending') {
      html += '<div class="t-actions"><label class="f-label small">선생님 코멘트 <span class="opt">(선택)</span></label>' +
        '<textarea class="f-textarea t-comment-input" data-tcomment="' + e.id + '" rows="2" maxlength="300" placeholder="따뜻한 한마디를 남겨 주세요">' + esc(draft) + '</textarea>' +
        '<div class="t-action-row"><button type="button" class="btn btn-small btn-primary" data-action="teacher-approve" data-entry="' + e.id + '">✅ 승인 · +' + num(e.pointsAwarded) + 'P 지급</button>' +
        '<button type="button" class="btn btn-small btn-ghost danger" data-action="teacher-reject-open" data-entry="' + e.id + '">반려하기</button></div>';
      if (t.rejectOpen === e.id) {
        html += '<div class="reject-form"><input type="text" class="f-input" data-treject="1" maxlength="200" placeholder="반려 사유 (선택) 예: 성의 있게 다시 써 주세요" value="' + esc(t.rejectReason) + '"><div class="t-action-row"><button type="button" class="btn btn-small btn-danger" data-action="teacher-reject-confirm" data-entry="' + e.id + '">반려 확정 (0P 지급)</button><button type="button" class="link-btn" data-action="teacher-reject-cancel">취소</button></div></div>';
      }
      html += '</div>';
    } else {
      if (e.teacherComment) html += teacherCommentBlock({ teacherComment: e.teacherComment, teacherCommentBy: e.teacherCommentBy, teacherCommentAt: e.teacherCommentAt });
      html += '<div class="t-actions"><label class="f-label small">선생님 코멘트 <span class="opt">(선택)</span></label>' +
        '<textarea class="f-textarea t-comment-input" data-tcomment="' + e.id + '" rows="2" maxlength="300" placeholder="따뜻한 한마디를 남겨 주세요 (비워 두면 코멘트 없음)">' + esc(draft) + '</textarea>' +
        '<div class="t-action-row"><button type="button" class="btn btn-small btn-primary" data-action="teacher-comment-save" data-entry="' + e.id + '">코멘트 저장</button>' +
        '<button type="button" class="btn btn-small btn-ghost danger" data-action="teacher-reject-open" data-entry="' + e.id + '">반려하기</button></div>';
      if (t.rejectOpen === e.id) {
        html += '<div class="reject-form"><input type="text" class="f-input" data-treject="1" maxlength="200" placeholder="반려 사유 (선택) 예: 소감이 너무 짧아요" value="' + esc(t.rejectReason) + '"><div class="t-action-row"><button type="button" class="btn btn-small btn-danger" data-action="teacher-reject-confirm" data-entry="' + e.id + '">반려 확정 · 포인트 회수</button><button type="button" class="link-btn" data-action="teacher-reject-cancel">취소</button></div></div>';
      }
      html += '</div>';
    }
    html += '</article>';
    return html;
  }

  function rewardGoalText(r) { return r.goalType === 'books' ? r.goalValue + '권' : num(r.goalValue) + 'P'; }
  function rewardCurText(r, cur) { return cur >= r.goalValue ? (r.goalType === 'books' ? cur + '권 달성 ✓' : num(cur) + 'P 달성 ✓') : (r.goalType === 'books' ? cur + ' / ' + r.goalValue + '권' : num(cur) + ' / ' + num(r.goalValue) + 'P'); }

  function teacherHtml() {
    const t = teacherState(); const me = S.profile;
    if (!t.name) return teacherLoginHtml();
    if (!t.dash) return '<section class="view view-teacher"><div class="loading-card">선생님 화면을 불러오는 중…</div></section>';
    const d = t.dash;
    let html = '<section class="view view-teacher">';
    html += '<div class="teacher-bar card"><div class="tb-left"><span class="tb-av">🍎</span><div><strong>' + esc(t.name) + ' 선생님</strong>' + (t.isAdmin ? ' <span class="chip chip-admin">관리자</span>' : '') + '<div class="tb-sub">학생 ' + d.students.length + '명 · 인증 ' + d.entries.length + '개 · 미션 ' + d.rewards.length + '개</div></div></div><button type="button" class="btn btn-small btn-ghost" data-action="teacher-logout">로그아웃</button></div>';
    const tabs = [['entries', '인증 살펴보기'], ['students', '학생 관리'], ['rewards', '보상 미션']].concat(t.isAdmin ? [['admin', '선생님 관리']] : []);
    html += '<div class="seg seg' + tabs.length + ' teacher-tabs">' + tabs.map(function (x) { return '<button type="button" class="seg-btn' + (t.tab === x[0] ? ' on' : '') + '" data-action="teacher-tab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';

    if (t.tab === 'entries') {
      const pendingCount = d.entries.filter(function (e) { return e.status === 'pending'; }).length;
      let list = d.entries.slice();
      if (t.filter === 'pending') list = list.filter(function (e) { return e.status === 'pending'; });
      else if (t.filter === 'need') list = list.filter(function (e) { return e.status === 'active' && !e.teacherComment; });
      else if (t.filter === 'rejected') list = list.filter(function (e) { return e.status === 'rejected'; });
      html += '<div class="chips t-filters">' +
        [['pending', '승인 대기' + (pendingCount ? ' (' + pendingCount + ')' : '')], ['all', '전체'], ['need', '코멘트 전'], ['rejected', '반려됨']].map(function (f) { return '<button type="button" class="chip-btn' + (t.filter === f[0] ? ' on' : '') + '" data-action="teacher-filter" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>';
      if (!list.length) html += emptyState('📭', '살펴볼 인증이 없어요', '학생이 책을 인증하면 여기에 모여요.', '', '');
      else html += '<div class="t-entries">' + list.map(teacherEntryCard).join('') + '</div>';
    } else if (t.tab === 'students') {
      html += '<div class="card t-students">' + (d.students.length ? d.students.map(function (s) {
        return '<div class="t-student"><div class="ts-av">' + avatar(s.animal, s.equipped, 44) + '</div><div class="ts-info"><div class="ts-name">' + esc(s.nickname) + ' ' + levelChip(s.level) + '</div><div class="ts-meta">' + (s.teacherName ? esc(s.teacherName) + ' 쌤 반' : '<span class="muted">담당 선생님 없음</span>') + ' · 최근 인증 ' + (s.lastEntryAt ? fmtDate(s.lastEntryAt) : '없음') + '</div></div>' +
          '<div class="ts-right"><div class="ts-nums"><strong>' + s.books + '권</strong><span>' + num(s.earnedPoints) + 'P 누적</span><span>' + num(s.points) + 'P 남음</span></div>' +
          '<button type="button" class="btn btn-small btn-ghost ts-pw" data-action="teacher-student-pw" data-id="' + esc(s.userId) + '" data-name="' + esc(s.nickname) + '">비번 초기화</button>' +
          '<button type="button" class="btn btn-small btn-ghost danger ts-del" data-action="teacher-student-delete-open" data-id="' + esc(s.userId) + '" aria-label="' + esc(s.nickname) + ' 학생 삭제">삭제</button></div></div>';
      }).join('') : '<p class="hint">아직 학생이 없어요.</p>') + '</div>';
    } else if (t.tab === 'rewards') {
      html += '<p class="t-guide">🎁 담당 학생에게만 보이는 독서 보상 미션을 만들어 보세요. 목표를 달성한 학생이 자동으로 목록에 뜨고, <strong>지급 완료</strong>를 체크하면 학생 화면에 <strong>✅ 수령 완료</strong>로 바뀌어요.</p>';
      if (!t.rewardForm) html += '<button type="button" class="btn btn-primary btn-block" data-action="reward-new">＋ 새 보상 미션 만들기</button>';
      else {
        const f = t.rewardForm;
        html += '<div class="card reward-form"><h3 class="sub-title">' + (f.id ? '보상 미션 수정' : '새 보상 미션') + '</h3>' +
          '<label class="f-label">목표 기준</label><div class="seg seg2"><button type="button" class="seg-btn' + (f.goalType === 'books' ? ' on' : '') + '" data-action="reward-form-type" data-v="books">📚 권수</button><button type="button" class="seg-btn' + (f.goalType === 'points' ? ' on' : '') + '" data-action="reward-form-type" data-v="points">⭐ 포인트</button></div>' +
          '<label class="f-label" for="rw-goal">목표 ' + (f.goalType === 'books' ? '권수' : '포인트') + '</label><div class="input-row"><input id="rw-goal" class="f-input" type="number" inputmode="numeric" min="1" data-rform="goalValue" value="' + esc(f.goalValue) + '" placeholder="' + (f.goalType === 'books' ? '예: 10' : '예: 1000') + '"><span class="unit">' + (f.goalType === 'books' ? '권' : 'P') + '</span></div>' +
          '<label class="f-label" for="rw-title">상품 이름</label><input id="rw-title" class="f-input" maxlength="60" data-rform="title" value="' + esc(f.title) + '" placeholder="예: 배스킨라빈스 싱글레귤러 기프티콘">' +
          '<label class="f-label" for="rw-memo">짧은 메모 <span class="opt">(선택)</span></label><input id="rw-memo" class="f-input" maxlength="120" data-rform="memo" value="' + esc(f.memo) + '" placeholder="예: 이번 시즌 누적 기준!">' +
          '<div class="row gap"><button type="button" class="btn btn-ghost" data-action="reward-cancel">취소</button><button type="button" class="btn btn-primary" data-action="reward-save">저장</button></div></div>';
      }
      html += '<div class="reward-admin-list">' + (d.rewards.length ? d.rewards.map(function (r) {
        return '<div class="reward-admin card"><div class="ra-head"><div class="ra-title-wrap"><div class="ra-title"><strong>' + esc(r.title) + '</strong> <span class="goal-badge">' + rewardGoalText(r) + ' 달성</span></div>' + (r.memo ? '<p class="reward-memo">' + esc(r.memo) + '</p>' : '') + '</div>' +
          '<div class="ra-btns"><button type="button" class="link-btn" data-action="reward-edit" data-id="' + r.id + '">수정</button><button type="button" class="link-btn danger" data-action="reward-delete" data-id="' + r.id + '">삭제</button></div></div>' +
          '<div class="ra-students">' + (r.students.length ? r.students.map(function (s) {
            return '<div class="ra-student">' + avatar(s.animal, s.equipped, 32) + '<span class="ras-name">' + esc(s.nickname) + '</span><span class="ras-cur">' + rewardCurText(r, s.current) + '</span>' +
              (s.claimedAt ? '<span class="reward-state done">✅ 지급 완료 ' + fmtDate(s.claimedAt) + '</span><button type="button" class="link-btn" data-action="reward-claim" data-reward="' + r.id + '" data-user="' + s.userId + '" data-claimed="0">취소</button>'
                : '<button type="button" class="btn btn-small btn-primary" data-action="reward-claim" data-reward="' + r.id + '" data-user="' + s.userId + '" data-claimed="1">지급 완료</button>') + '</div>';
          }).join('') : '<p class="hint">아직 목표를 달성한 학생이 없어요.</p>') + '</div></div>';
      }).join('') : '<div class="empty-mini">아직 만든 보상 미션이 없어요.</div>') + '</div>';
    } else if (t.tab === 'admin') {
      html += '<div class="card admin-card"><h3 class="sub-title">선생님 추가 <span class="opt">관리자 전용</span></h3>' +
        '<label class="f-label" for="t-new-name">새 선생님 이름</label><input id="t-new-name" class="f-input" maxlength="20" placeholder="예: 은경쌤" autocomplete="off">' +
        '<label class="f-label" for="t-new-code">코드 (숫자 6자리)</label><input id="t-new-code" class="f-input f-code" type="text" inputmode="numeric" maxlength="6" placeholder="예: 135790" autocomplete="off">' +
        '<button type="button" class="btn btn-primary" data-action="teacher-add">선생님 추가하기</button>' +
        '<p class="hint">등록한 선생님은 학생 프로필의 ‘담당 선생님’ 목록에 바로 나타나요.</p>' +
        '<div class="teacher-list">' + S.teachers.map(function (x) { return '<span class="teacher-tag">' + esc(x.name) + (x.isAdmin ? ' 👑' : '') + '</span>'; }).join('') + '</div></div>' +
        '<div class="card admin-card"><h3 class="sub-title">내 코드 바꾸기</h3>' +
        '<label class="f-label" for="t-change-code">새 코드 (숫자 6자리)</label><input id="t-change-code" class="f-input f-code" type="text" inputmode="numeric" maxlength="6" placeholder="새 6자리 숫자" autocomplete="off">' +
        '<button type="button" class="btn btn-ghost" data-action="teacher-change-code">내 코드 바꾸기</button></div>';
    }
    html += '</section>';
    return html;
  }

  async function ensureTeacherDash() {
    const t = teacherState(); if (!t.name) return;
    t.dash = await S.store.teacherDashboard(t.name, t.code);
    t.isAdmin = !!t.dash.teacher.isAdmin;
    t.commentDrafts = {};
    t.rejectOpen = null; t.rejectReason = '';
  }
  async function refreshTeachersList() { try { S.teachers = await S.store.listTeachers(); } catch (e) { /* */ } }

  /* ==========================================================
     모달
     ========================================================== */
  function modalHtml() {
    const m = S.modal; if (!m) return '';
    let inner = '';
    if (m.type === 'result') {
      const r = m.res;
      const parts = ['기본 ' + C.ENTRY_BASE + 'P'];
      if (r.sentence) parts.push('기억 문장 +' + r.sentence + 'P');
      if (r.bonus) parts.push('길게 쓰기 +' + r.bonus + 'P');
      inner = '<div class="modal-emoji">⏳</div><h3 class="modal-title">제출 완료!</h3><p class="modal-sub">「' + esc(m.title) + '」</p>' +
        '<div class="result-pts">승인 후 +' + num(r.points) + 'P</div><p class="result-break">선생님이 확인·승인하면 지급돼요 · ' + parts.join(' · ') + '</p>' +
        '<div class="modal-btns"><button type="button" class="btn btn-ghost" data-action="modal-close">한 권 더 기록하기</button><button type="button" class="btn btn-primary" data-action="modal-goto-shelf">내 책장 보기</button></div>';
    } else if (m.type === 'buy') {
      const it = CH.ITEM_MAP[m.itemId];
      inner = '<div class="modal-emoji">🛍️</div><h3 class="modal-title">' + esc(it.name) + '을(를) 살까요?</h3>' +
        '<div class="buy-prev">' + avatar(S.profile.animal, Object.assign({}, S.profile.equipped, (function () { const o = {}; o[it.slot] = it.id; return o; })()), 100) + '</div>' +
        '<p class="modal-sub">🪙 ' + it.price + 'P를 쓰면 남은 포인트는 <strong>' + num(S.profile.points - it.price) + 'P</strong>예요.</p>' +
        '<div class="modal-btns"><button type="button" class="btn btn-ghost" data-action="modal-close">취소</button><button type="button" class="btn btn-primary" data-action="buy-confirm" data-id="' + it.id + '">구매하고 장착하기</button></div>';
    } else if (m.type === 'profile') {
      const p = S.profile;
      const isLocal = S.mode === 'local';
      inner = '<h3 class="modal-title">프로필 수정</h3>' +
        '<label class="f-label" for="pe-nick">이름 (별명)</label><input id="pe-nick" class="f-input" maxlength="12" value="' + esc(p.nickname) + '" autocomplete="off">' +
        '<label class="f-label">학교</label><div class="seg seg2"><button type="button" class="seg-btn' + (p.level === 'elementary' ? ' on' : '') + '" data-action="pe-level" data-v="elementary">초등학교</button><button type="button" class="seg-btn' + (p.level === 'middle' ? ' on' : '') + '" data-action="pe-level" data-v="middle">중학교</button></div>' +
        '<label class="f-label" for="pe-teacher">담당 선생님 <span class="opt">(선택)</span></label><select id="pe-teacher" class="f-input f-select">' + teacherOptions(p.teacherName, true) + '</select>' +
        '<label class="f-label">동물 친구 <span class="opt">(무료로 바꿀 수 있어요)</span></label><div class="animal-grid">' + CH.ANIMALS.map(function (a) {
          return '<button type="button" class="animal-btn' + (p.animal === a.id ? ' on' : '') + '" data-action="pe-animal" data-id="' + a.id + '">' + avatar(a.id, {}, 40) + '<span>' + a.name + '</span></button>';
        }).join('') + '</div>' +
        (isLocal ? '<div class="pe-local-switch"><label class="f-label" for="pe-switch">이 기기의 다른 친구로 보기 <span class="opt">(이 기기 저장 모드 체험용)</span></label>' +
          (m.extraProfiles && m.extraProfiles.length > 1 ? '<select id="pe-switch" class="f-input f-select">' + m.extraProfiles.map(function (x) { return '<option value="' + esc(x.userId) + '"' + (x.userId === p.userId ? ' selected' : '') + '>' + esc(x.nickname) + '</option>'; }).join('') + '</select>' : '') +
          '<button type="button" class="btn btn-small btn-ghost" data-action="local-add-friend">＋ 새 친구로 시작</button></div>' : '') +
        '<div class="modal-btns"><button type="button" class="btn btn-ghost" data-action="modal-close">취소</button><button type="button" class="btn btn-primary" data-action="pe-save">저장</button></div>';
    } else if (m.type === 'withdraw') {
      const p = S.profile || {};
      const itemCount = Array.isArray(p.owned) ? p.owned.length : 0;
      inner = '<div class="modal-emoji">🥺</div><h3 class="modal-title">정말 탈퇴할까요?</h3>' +
        '<p class="modal-sub">“<strong>' + esc(p.nickname) + '</strong>” 프로필과 함께 내가 쓴 <strong>독서 인증 · 댓글 · 공감</strong>, 모은 <strong>포인트</strong>와 <strong>꾸미기 아이템(' + itemCount + '개)</strong>, 선생님 미션 수령 기록까지 모두 지워져요.<br>내 인증 글에 친구들이 남긴 댓글·공감도 함께 지워지고, <strong>되돌릴 수 없어요.</strong></p>' +
        (S.mode === 'local'
          ? '<p class="modal-note">이 기기에 만든 다른 친구들은 그대로 남아 있어요.</p>'
          : '<p class="modal-note">탈퇴하면 이 기기에서는 새 친구로 다시 시작해요. 같은 프로필로 되돌릴 수 없어요.</p>') +
        '<div class="modal-btns"><button type="button" class="btn btn-ghost" data-action="modal-close">취소</button><button type="button" class="btn btn-danger" data-action="withdraw-confirm"' + (S.busy ? ' disabled' : '') + '>탈퇴하기</button></div>';
    } else if (m.type === 'student-delete') {
      inner = '<div class="modal-emoji">🗑️</div><h3 class="modal-title">“' + esc(m.nickname) + '” 학생을<br>정말 삭제할까요?</h3>' +
        '<p class="modal-sub">이 학생이 쓴 <strong>독서 인증 ' + m.entries + '개</strong>(반려된 글 포함)와 <strong>댓글 · 공감 · 포인트 · 꾸미기 아이템 · 미션 수령 기록</strong>이 모두 지워져요.<br>이 학생의 인증 글에 친구들이 남긴 댓글·공감도 함께 지워지고, <strong>되돌릴 수 없어요.</strong></p>' +
        '<div class="modal-btns"><button type="button" class="btn btn-ghost" data-action="modal-close">취소</button><button type="button" class="btn btn-danger" data-action="teacher-student-delete-confirm"' + (S.busy ? ' disabled' : '') + '>학생 삭제</button></div>';
    } else if (m.type === 'info') {
      inner = '<h3 class="modal-title">이 기기 저장 모드</h3>' +
        '<p class="modal-sub">지금은 서버에 연결하지 못해서 기록이 <strong>이 기기(브라우저)에만</strong> 저장되고 있어요.<br>다른 친구·선생님과 순위·댓글·미션을 함께 보려면 서버 연결이 필요해요.</p>' +
        (S.cloudError ? '<p class="modal-note">연결 안 된 이유: ' + esc(S.cloudError) + '</p>' : '') +
        '<div class="modal-btns"><button type="button" class="btn btn-ghost" data-action="modal-close">닫기</button><button type="button" class="btn btn-primary" data-action="retry-cloud">서버 연결 다시 시도</button></div>';
    }
    return '<div class="modal-overlay" data-action="modal-overlay"><div class="modal card" role="dialog" aria-modal="true">' + inner + '</div></div>';
  }

  /* ==========================================================
     렌더
     ========================================================== */
  /* ==========================================================
     3D / 2D 캐릭터 스튜디오 (안 산 소품 미리보기 포함)
     ========================================================== */
  function studioEffectiveEq(me, st) {
    return Object.assign({}, me.equipped || {}, st.previewEq || {});
  }
  function studioUnownedPreviewList(me, st) {
    const owned = me.owned || [];
    const eff = studioEffectiveEq(me, st);
    const list = [];
    Object.keys(eff).forEach(function (k) {
      const id = eff[k];
      if (id && owned.indexOf(id) < 0 && CH.ITEM_MAP[id]) list.push(CH.ITEM_MAP[id]);
    });
    if (st.ride && owned.indexOf(st.ride) < 0 && CH.ITEM_MAP[st.ride] && !list.some(function (x) { return x.id === st.ride; })) {
      list.push(CH.ITEM_MAP[st.ride]);
    }
    return list;
  }
  function studioHtml() {
    const me = S.profile;
    const saved = window.RC_STUDIO3D && window.RC_STUDIO3D.loadSaved(me.userId);
    if (!S.studio) S.studio = { mode: '3d', pose: (saved && saved.pose) || 'stand', ride: (saved && saved.ride) || (me.equipped && me.equipped.ride) || '', previewSlot: 'hat', previewEq: {}, yaw: (saved && saved.yaw) || 0.25, pitch: (saved && saved.pitch) || 0.14 };
    const st = S.studio;
    if (!st.mode) st.mode = '3d';
    if (!st.previewSlot) st.previewSlot = 'hat';
    if (!st.previewEq) st.previewEq = {};
    const effEq = studioEffectiveEq(me, st);
    if (st.ride) effEq.ride = st.ride; else delete effEq.ride;
    const unowned = studioUnownedPreviewList(me, st);
    const poses = (window.RC_STUDIO3D && window.RC_STUDIO3D.POSES) || [];
    const slotItems = CH.ITEMS.filter(function (it) { return it.slot === st.previewSlot; });
    const hasOverride = Object.keys(st.previewEq).length > 0 || (st.ride !== ((me.equipped && me.equipped.ride) || ''));
    const curSlotVal = st.previewSlot === 'ride' ? (st.ride || '') : (effEq[st.previewSlot] || '');
    return '<section class="view view-studio">' +
      '<div class="page-head with-back"><button type="button" class="back-btn" data-action="nav" data-route="shelf" aria-label="내 책장으로">←</button><h2>캐릭터 스튜디오</h2><span class="pts-pill">🪙 ' + num(me.points) + 'P</span></div>' +
      '<div class="card studio-card">' +
      '<div class="seg seg2" style="margin-bottom:12px">' +
      '<button type="button" class="seg-btn' + (st.mode === '3d' ? ' on' : '') + '" data-action="studio-mode" data-v="3d">🧊 3D 360°</button>' +
      '<button type="button" class="seg-btn' + (st.mode === '2d' ? ' on' : '') + '" data-action="studio-mode" data-v="2d">🖼️ 2D 보기</button>' +
      '</div>' +
      (st.mode === '3d'
        ? '<div id="studio3d-stage" class="studio3d-stage" aria-label="3D 캐릭터 미리보기"></div>' +
          '<p class="hint studio-hint">👆 손가락(마우스)으로 좌우·위아래 드래그해서 360도로 돌려 보세요!</p>' +
          '<div class="studio-angles">' +
          '<button type="button" class="chip-btn" data-action="studio-angle" data-yaw="0" data-pitch="0.12">앞모습</button>' +
          '<button type="button" class="chip-btn" data-action="studio-angle" data-yaw="1.57" data-pitch="0.12">오른쪽</button>' +
          '<button type="button" class="chip-btn" data-action="studio-angle" data-yaw="-1.57" data-pitch="0.12">왼쪽</button>' +
          '<button type="button" class="chip-btn" data-action="studio-angle" data-yaw="3.14" data-pitch="0.14">뒷모습</button>' +
          '<button type="button" class="chip-btn" data-action="studio-angle" data-yaw="0.4" data-pitch="0.65">위에서</button>' +
          '</div>' +
          '<h3 class="sub-title" style="margin-top:14px">자세 고르기' +
            (function () {
              const rm = ((window.RC_STUDIO3D && window.RC_STUDIO3D.RIDES) || []).find(function (x) { return x.id === (st.ride || ''); });
              if (rm && rm.allowedPoses && rm.allowedPoses.length === 1) {
                const pm = poses.find(function (x) { return x.id === rm.allowedPoses[0]; });
                return ' <span class="opt">(' + esc(rm.name) + '는 ' + (pm ? pm.name : '') + ' 전용)</span>';
              }
              return '';
            })() +
          '</h3>' +
          '<div class="seg seg3">' + poses.map(function (p) {
            const rm = ((window.RC_STUDIO3D && window.RC_STUDIO3D.RIDES) || []).find(function (x) { return x.id === (st.ride || ''); });
            const allowed = !rm || !rm.allowedPoses || rm.allowedPoses.indexOf(p.id) >= 0;
            return '<button type="button" class="seg-btn' + (st.pose === p.id ? ' on' : '') + '" data-action="studio-pose" data-v="' + p.id + '"' + (allowed ? '' : ' disabled') + '>' + p.emoji + ' ' + p.name + '</button>';
          }).join('') + '</div>'
        : '<div class="studio2d-stage">' + avatar(me.animal, effEq, 240) + '</div>' +
          '<p class="hint studio-hint">2D 동화 일러스트로 전체 조합을 한눈에 보고 있어요!</p>'
      ) +
      (unowned.length
        ? '<div class="studio-preview-banner">👀 미리보기 중: <strong>' + esc(unowned.map(function (x) { return x.name; }).join(', ')) + '</strong><br>구매하면 프로필 사진으로 저장할 수 있어요. <button type="button" class="link-btn" data-action="studio-go-shop">상점에서 사기 →</button></div>'
        : '') +
      '<h3 class="sub-title" style="margin-top:14px">소품 미리보기 <span class="opt">(안 산 것도 입어보기)</span>' + (hasOverride ? ' <button type="button" class="link-btn" style="font-size:12px" data-action="studio-preview-reset">원래 착용으로</button>' : '') + '</h3>' +
      '<div class="seg seg6 slot-tabs" style="margin-bottom:8px">' + CH.SLOTS.map(function (s) {
        const label = s.id === 'bg' ? '배경' : (s.id === 'hat' ? '모자' : (s.id === 'glasses' ? '안경' : (s.id === 'neck' ? '목도리' : (s.id === 'prop' ? '소품' : '가구'))));
        return '<button type="button" class="seg-btn' + (st.previewSlot === s.id ? ' on' : '') + '" data-action="studio-slot" data-v="' + s.id + '">' + label + '</button>';
      }).join('') + '</div>' +
      '<div class="studio-rides">' +
      '<button type="button" class="chip-btn' + (!curSlotVal ? ' on' : '') + '" data-action="studio-preview-item" data-slot="' + st.previewSlot + '" data-id="">없음</button>' +
      slotItems.map(function (it) {
        const owned = (me.owned || []).indexOf(it.id) >= 0;
        const on = curSlotVal === it.id;
        return '<button type="button" class="chip-btn' + (on ? ' on' : '') + '" data-action="studio-preview-item" data-slot="' + it.slot + '" data-id="' + it.id + '">' + esc(it.name) + (owned ? ' ✓' : ' · ' + it.price + 'P') + '</button>';
      }).join('') +
      '</div>' +
      '<div class="studio-actions">' +
      (st.mode === '3d'
        ? (unowned.length
          ? '<button type="button" class="btn btn-primary btn-block" data-action="studio-go-shop">🛒 미리본 아이템 사러 상점 가기</button>'
          : '<button type="button" class="btn btn-primary btn-block" data-action="studio-save">📸 이 각도로 프로필 저장</button>')
        : '<button type="button" class="btn btn-primary btn-block" data-action="studio-mode" data-v="3d">🧊 3D 360°로 돌려 보기</button>'
      ) +
      (saved ? '<button type="button" class="btn btn-ghost btn-block" data-action="studio-clear">기본 2D 캐릭터로 되돌리기</button>' : '') +
      '</div>' +
      '<p class="hint" style="text-align:center;margin-top:8px">모든 배경·모자·안경·목도리·손 소품(응가 포함)·가구/탈것이 2D와 3D에 함께 반영돼요.</p>' +
      '</div></section>';
  }

  function mountStudioIfNeeded() {
    if (S.view !== 'studio' || (S.studio && S.studio.mode === '2d')) {
      if (window.RC_STUDIO3D) window.RC_STUDIO3D.dispose();
      S.studioApi = null;
      return;
    }
    const stage = $('#studio3d-stage');
    if (!stage || !window.RC_STUDIO3D || !S.profile) return;
    const saved = window.RC_STUDIO3D.loadSaved(S.profile.userId);
    if (!S.studio) S.studio = { mode: '3d', pose: (saved && saved.pose) || 'stand', ride: (saved && saved.ride) || (S.profile.equipped && S.profile.equipped.ride) || '', previewSlot: 'hat', previewEq: {}, yaw: (saved && saved.yaw) || 0.25, pitch: (saved && saved.pitch) || 0.14 };
    const effEq = studioEffectiveEq(S.profile, S.studio);
    S.studioApi = window.RC_STUDIO3D.mount(stage, {
      animal: S.profile.animal,
      equipped: effEq,
      pose: S.studio.pose,
      ride: S.studio.ride,
      yaw: S.studio.yaw,
      pitch: S.studio.pitch,
    });
  }

  function viewHtml() {
    if (!S.profile && S.view !== 'teacher') return '';
    const v = S.view;
    if (v === 'feed') return feedHtml();
    if (v === 'write' || v === 'recommend') {
      const tab = v === 'recommend' ? 'recommend' : S.writeTab;
      return '<section class="view view-write">' + writeSubTabs() + (tab === 'recommend' ? recommendInner() : writeInner()) + '</section>';
    }
    if (v === 'hall') return hallHtml();
    if (v === 'shelf') return shelfHtml();
    if (v === 'shop') return shopHtml();
    if (v === 'studio') return studioHtml();
    if (v === 'teacher') return teacherHtml();
    return feedHtml();
  }

  function render(keepScroll) {
    if (!S.profile && S.view !== 'teacher') { renderOnboard(); $('#modal-root').innerHTML = modalHtml(); return; }
    const app = $('#app');
    app.innerHTML = viewHtml();
    $('#modal-root').innerHTML = modalHtml();
    renderTopbar(); renderNav();
    if (S.view === 'write' && S.writeTab === 'write') updateWriteUI();
    mountStudioIfNeeded();
    computeNewCount(); renderNav();
    if (!keepScroll) window.scrollTo(0, 0);
  }

  /* ==========================================================
     라우팅
     ========================================================== */
  function currentRoute() {
    const h = location.hash.replace(/^#\/?/, '').split('?')[0];
    return ['feed', 'write', 'recommend', 'hall', 'shelf', 'shop', 'studio', 'teacher'].indexOf(h) >= 0 ? h : 'feed';
  }
  function nav(route) {
    const target = '#/' + route;
    if (location.hash === target) { onRoute(); return; }
    location.hash = target;
  }
  let routeSeq = 0;
  async function onRoute() {
    const seq = ++routeSeq;
    const r = currentRoute();
    S.view = r;
    if (!S.profile && r !== 'teacher') { renderOnboard(); return; }
    try {
      if (r === 'feed') { await refreshFeed(); }
      else if (r === 'write') { if (!S.wf) S.wf = newWf(); }
      else if (r === 'recommend') { S.writeTab = 'recommend'; await refreshFeed(); }
      else if (r === 'hall') { await loadBoard(); }
      else if (r === 'shelf') { await refreshShelf(); markSeen(); }
      else if (r === 'shop') { await refreshShelf(); }
      else if (r === 'teacher') {
        await refreshTeachersList();
        const t = teacherState();
        if (t.name && t.code && !t.dash) await ensureTeacherDash();
      }
    } catch (e) { toast(friendly(e)); }
    if (seq !== routeSeq) return;
    render(r === 'feed' ? true : false);
    if (r !== 'feed') window.scrollTo(0, 0);
  }

  /* ==========================================================
     클릭 이벤트
     ========================================================== */
  async function withBusy(fn) { if (S.busy) return; S.busy = true; try { await fn(); } catch (e) { toast(friendly(e)); } finally { S.busy = false; } }

  const ACTIONS = {
    'nav': function (el) { const r = el.dataset.route; if (r === 'write' && S.writeTab) S.writeTab = 'write'; if (r === 'write') S.wf = newWf(); nav(r); },
    'open-info': function () { S.modal = { type: 'info' }; render(true); },
    'modal-close': function () { S.modal = null; render(true); },
    'modal-overlay': function (el, ev) { if (ev.target === el) { S.modal = null; render(true); } },
    'modal-goto-shelf': function () { S.modal = null; nav('shelf'); },
    'retry-cloud': function () { localStorage.removeItem('rc_force_local'); location.href = location.pathname + '#/feed'; location.reload(); },

    /* 온보딩 */
    'install-app': function () { triggerInstall(); },
    'onb-mode': function (el) { S.onb.mode = el.dataset.v; S.onb.err = ''; renderOnboard(); },
    'onb-pick': function (el) { switchLocalProfile(el.dataset.id); },
    'onb-level': function (el) { S.onb.level = el.dataset.v; renderOnboard(); },
    'onb-animal': function (el) { S.onb.animal = el.dataset.id; renderOnboard(); },
    'onb-submit': function () { submitOnboard(); },

    /* 피드 */
    'feed-filter': function (el) {
      if (el.dataset.needTeacher) { toast('프로필 수정에서 담당 선생님을 고르면 우리 반 순위를 볼 수 있어요.'); return; }
      S.feedFilter = el.dataset.v; render(true);
    },
    'toggle-review': function (el) { const id = el.dataset.id; S.ui.expandedReviews[id] = !S.ui.expandedReviews[id]; render(true); },
    'toggle-comments': function (el) {
      const id = el.dataset.id; const e = findEntry(id); if (!e) return;
      const cur = S.ui.expandedComments[id] !== undefined ? S.ui.expandedComments[id] : (e.comments.length > 0);
      S.ui.expandedComments[id] = !cur; render(true);
    },
    'react': function (el) { toggleReaction(el.dataset.entry, el.dataset.emoji); },
    'send-comment': function (el) { sendComment(el.dataset.entry); },

    /* 인증하기 */
    'write-tab': function (el) {
      const v = el.dataset.v;
      if (v === 'recommend') { S.writeTab = 'recommend'; nav('recommend'); }
      else { S.writeTab = 'write'; nav('write'); }
    },
    'book-search': function () { doBookSearch(); },
    'pick-book': function (el) {
      const b = (S.wf.results || [])[Number(el.dataset.idx)]; if (!b) return;
      S.wf.book = { title: b.title, author: b.author || '', coverUrl: b.coverUrl || '', coverColor: colorForTitle(b.title), autoCover: false };
      S.wf.results = null; S.wf.manualOpen = false;
      render(true);
    },
    'open-manual': function () { S.wf.manualOpen = true; S.wf.manual.title = S.wf.manual.title || S.wf.searchQ || ''; render(true); },
    'close-manual': function () { S.wf.manualOpen = false; render(true); },
    'cover-color': function (el) { S.wf.manual.coverColor = el.dataset.color; render(true); },
    'remove-cover': function () { S.wf.manual.coverUrl = ''; render(true); },
    'manual-apply': function () {
      const m = S.wf.manual; const title = String(m.title || '').trim();
      if (!title) { toast('책 제목을 적어 주세요.'); return; }
      S.wf.book = { title: title, author: String(m.author || '').trim(), coverUrl: m.coverUrl || '', coverColor: m.coverColor || colorForTitle(title), autoCover: false };
      S.wf.manualOpen = false;
      render(true);
    },
    'change-book': function () { S.wf.book = null; S.wf.results = null; S.wf.searchErr = ''; S.wf.searchQ = ''; render(true); },
    'submit-entry': function () { submitEntry(); },
    'rec-coll': function (el) { S.rec.coll = el.dataset.v; S.rec.group = 'all'; S.rec.q = ''; S.rec.limit = 30; S.rec.expanded = null; render(true); },
    'rec-group': function (el) { S.rec.group = el.dataset.v; S.rec.limit = 30; render(true); },
    'rec-toggle': function (el) { S.rec.expanded = S.rec.expanded === el.dataset.id ? null : el.dataset.id; render(true); },
    'rec-clear': function () { S.rec.q = ''; render(true); },
    'rec-more': function () { S.rec.limit += 40; render(true); },
    'rec-write': function (el) {
      const d = recData(); const b = d.books.find(function (x) { return x.id === el.dataset.id; }); if (!b) return;
      S.wf = newWf();
      S.wf.book = { title: b.t, author: b.a || '', coverUrl: b.cv || '', coverColor: colorForTitle(b.t), autoCover: !b.cv };
      S.writeTab = 'write';
      nav('write');
      if (!b.cv) autoFetchCover(b.t);
    },

    /* 명예의 전당 */
    'hall-period': function (el) {
      if (el.dataset.needTeacher) { toast('프로필 수정에서 담당 선생님을 고르면 우리 반 순위를 볼 수 있어요.'); return; }
      S.rank.period = el.dataset.v; S.rank.loadingKey = ''; loadBoard().then(function () { render(true); }).catch(function (e) { toast(friendly(e)); });
    },
    'hall-metric': function (el) { S.rank.metric = el.dataset.v; S.rank.loadingKey = ''; loadBoard().then(function () { render(true); }).catch(function (e) { toast(friendly(e)); }); },

    /* 내 책장 · 프로필 */
    'logout': function () { logoutProfile(); },
    'withdraw-open': function () { S.modal = { type: 'withdraw' }; render(true); },
    'withdraw-confirm': function () { withdrawProfile(); },
    'open-profile-edit': function () {
      S.modal = { type: 'profile', level: S.profile.level, animal: S.profile.animal, extraProfiles: null };
      if (S.mode === 'local') S.store.localListProfiles().then(function (ps) { if (S.modal && S.modal.type === 'profile') { S.modal.extraProfiles = ps; render(true); } });
      render(true);
    },
    'pe-level': function (el) { S.profile.level = el.dataset.v; render(true); },
    'pe-animal': function (el) { S.profile.animal = el.dataset.id; render(true); },
    'pe-save': function () {
      const nick = ($('#pe-nick') || {}).value || ''; const level = S.profile.level; const animal = S.profile.animal;
      const teacherName = ($('#pe-teacher') || {}).value || '';
      withBusy(async function () {
        S.profile = await S.store.updateProfile({ nickname: nick, level: level, animal: animal, teacherName: teacherName });
        S.modal = null; toast('프로필을 저장했어요.');
        S.rank.loadingKey = ''; S.myRewards = null;
        await refreshFeed(); render(true);
      });
    },
    'local-add-friend': function () {
      if (S.mode !== 'local') return;
      S.modal = null; S.profile = null; S.onb = { mode: 'signup', nickname: '', password: '', password2: '', level: 'elementary', teacherName: S.teachers[0] ? S.teachers[0].name : '', animal: CH.ANIMALS[Math.floor(Math.random() * CH.ANIMALS.length)].id, busy: false, err: '' };
      // 현재 친구를 유지한 채 새 프로필을 만든다
      S.store.data.currentUserId = null; S.store._save();
      $('#modal-root').innerHTML = '';
      renderOnboard();
    },

    /* 꾸미기 상점 */
    'shop-slot': function (el) { S.shopSlot = el.dataset.v; render(true); },
    'shop-animal': function (el) { changeAnimal(el.dataset.id); },
    'shop-preview': function (el) {
      const it = CH.ITEM_MAP[el.dataset.id];
      if (!it) return;
      if (!S.shopPreview) S.shopPreview = {};
      if (S.shopPreview[it.slot] === it.id) delete S.shopPreview[it.slot];
      else S.shopPreview[it.slot] = it.id;
      render(true);
    },
    'shop-preview-clear': function () { S.shopPreview = null; render(true); },
    'buy-item': function (el) { S.modal = { type: 'buy', itemId: el.dataset.id }; render(true); },
    'buy-confirm': function (el) { buyConfirm(el.dataset.id); },
    'equip-item': function (el) { equipItem(el.dataset.id); },
    'unequip-item': function (el) { unequipItem(el.dataset.slot); },

    /* 3D / 2D 스튜디오 */
    'studio-mode': function (el) {
      S.studio.mode = el.dataset.v === '2d' ? '2d' : '3d';
      render(true);
    },
    'studio-slot': function (el) {
      S.studio.previewSlot = el.dataset.v;
      render(true);
    },
    'studio-preview-item': function (el) {
      const slot = el.dataset.slot;
      const id = el.dataset.id || '';
      if (!S.studio.previewEq) S.studio.previewEq = {};
      if (slot === 'ride') {
        S.studio.ride = id;
        const meta = (window.RC_STUDIO3D.RIDES || []).find(function (x) { return x.id === id; });
        if (meta && meta.defaultPose) S.studio.pose = meta.defaultPose;
      } else {
        if (!id) S.studio.previewEq[slot] = '';
        else S.studio.previewEq[slot] = id;
      }
      render(true);
    },
    'studio-preview-reset': function () {
      S.studio.previewEq = {};
      S.studio.ride = (S.profile && S.profile.equipped && S.profile.equipped.ride) || '';
      render(true);
    },
    'studio-go-shop': function () {
      const list = studioUnownedPreviewList(S.profile, S.studio);
      if (list.length) S.shopSlot = list[0].slot;
      if (!S.shopPreview) S.shopPreview = {};
      list.forEach(function (it) { S.shopPreview[it.slot] = it.id; });
      nav('shop');
    },
    'studio-angle': function (el) {
      const yaw = Number(el.dataset.yaw || 0);
      const pitch = Number(el.dataset.pitch || 0.14);
      S.studio.yaw = yaw; S.studio.pitch = pitch;
      if (S.studioApi) S.studioApi.setAngle(yaw, pitch);
    },
    'studio-pose': function (el) {
      S.studio.pose = el.dataset.v;
      if (S.studioApi) {
        S.studioApi.setPose(S.studio.pose);
        document.querySelectorAll('[data-action="studio-pose"]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.studio.pose); });
      }
    },
    'studio-ride': function (el) {
      const r = el.dataset.v || '';
      S.studio.ride = r;
      const meta = (window.RC_STUDIO3D.RIDES || []).find(function (x) { return x.id === r; });
      if (meta && meta.defaultPose) S.studio.pose = meta.defaultPose;
      if (S.studioApi) {
        S.studioApi.setRide(r);
        document.querySelectorAll('[data-action="studio-ride"]').forEach(function (b) { b.classList.toggle('on', (b.dataset.v || '') === r); });
        document.querySelectorAll('[data-action="studio-pose"]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.studio.pose); });
      }
    },
    'studio-save': function () {
      if (!S.studioApi || !S.profile) return;
      try {
        const dataUrl = S.studioApi.capture();
        const st = S.studioApi.state;
        const ok = window.RC_STUDIO3D.saveSnapshot(S.profile.userId, {
          dataUrl: dataUrl, pose: st.pose, ride: st.ride, yaw: st.yaw, pitch: st.pitch,
          animal: S.profile.animal, savedAt: new Date().toISOString(),
        });
        if (!ok) { toast('저장 공간이 부족해 프로필 사진을 저장하지 못했어요.'); return; }
        renderTopbar();
        toast('지금 각도·자세로 3D 프로필을 저장했어요! 📸');
        nav('shelf');
      } catch (e) { toast(friendly(e)); }
    },
    'studio-clear': function () {
      if (!S.profile) return;
      window.RC_STUDIO3D.clearSnapshot(S.profile.userId);
      renderTopbar();
      toast('기본 2D 캐릭터로 되돌렸어요.');
      render(true);
    },

    /* 선생님 */
    'teacher-login': function () { teacherLogin(); },
    'teacher-logout': function () {
      S.teacher = { name: '', code: '', isAdmin: false, tab: 'entries', dash: null, filter: 'all', commentDrafts: {}, rejectOpen: null, rejectReason: '', rewardForm: null, adminErr: '', busy: false, msg: '' };
      sessionStorage.removeItem('rc_teacher_v2');
      if (S.profile) nav('feed'); else render();
    },
    'teacher-tab': function (el) { const t = teacherState(); t.tab = el.dataset.v; t.rewardForm = null; render(true); },
    'teacher-student-pw': function (el) {
      const t = teacherState();
      const sid = el.dataset.id; const sname = el.dataset.name || '';
      const newPw = window.prompt('“' + sname + '” 학생의 새 비밀번호(4~12자)를 입력해 주세요.', '1234');
      if (newPw === null) return;
      const clean = String(newPw).trim();
      if (clean.length < 4 || clean.length > 12) { toast('비밀번호는 4~12자로 입력해 주세요.'); return; }
      withBusy(async function () {
        await S.store.teacherResetStudentPw(t.name, t.code, sid, clean);
        toast('“' + sname + '” 학생 비밀번호를 “' + clean + '”으로 바꿨어요.');
      });
    },
    'teacher-student-delete-open': function (el) {
      const t = teacherState(); const d = t.dash; if (!d) return;
      const s = (d.students || []).find(function (x) { return x.userId === el.dataset.id; }); if (!s) return;
      const entryCount = (d.entries || []).filter(function (e) { return e.userId === s.userId; }).length;
      S.modal = { type: 'student-delete', studentId: s.userId, nickname: s.nickname, entries: entryCount };
      render(true);
    },
    'teacher-student-delete-confirm': function () {
      const t = teacherState(); const m = S.modal; if (!m || !m.studentId) return;
      const sid = m.studentId; const name = m.nickname || '';
      withBusy(async function () {
        try {
          await S.store.teacherDeleteStudent(t.name, t.code, sid);
          // 지금 이 기기에 그 학생 프로필로 들어와 있으면 함께 비워요.
          if (S.profile && S.profile.userId === sid) { S.profile = null; S.myEntries = null; S.myRewards = null; S.feed = null; S.seen = {}; }
          toast('“' + name + '” 학생을 삭제했어요.');
        } catch (e) { toast(friendly(e)); }
        S.modal = null;
        try { await ensureTeacherDash(); } catch (e2) { /* */ }
        render(true);
      });
    },
    'teacher-filter': function (el) { const t = teacherState(); t.filter = el.dataset.v; render(true); },
    'teacher-comment-save': function (el) {
      const t = teacherState(); const id = el.dataset.entry;
      const val = t.commentDrafts[id] !== undefined ? t.commentDrafts[id] : '';
      withBusy(async function () {
        await S.store.teacherComment(t.name, t.code, id, val);
        await ensureTeacherDash(); toast(val.trim() ? '선생님 코멘트를 남겼어요 💛' : '코멘트를 지웠어요.'); render(true);
      });
    },
    'teacher-approve': function (el) {
      const t = teacherState(); const id = el.dataset.entry;
      const cmt = String(t.commentDrafts[id] || '').trim();
      withBusy(async function () {
        if (cmt) await S.store.teacherComment(t.name, t.code, id, cmt);
        const res = await S.store.teacherApprove(t.name, t.code, id);
        await ensureTeacherDash();
        try { if (S.profile) { S.myEntries = await S.store.loadMyEntries(); S.feed = await S.store.loadFeed(); } } catch (e2) { /* */ }
        toast('승인 완료! +' + num(res.pointsAwarded || res.points_awarded || 0) + 'P를 지급했어요.');
        render(true);
      });
    },
    'teacher-reject-open': function (el) { const t = teacherState(); t.rejectOpen = el.dataset.entry; t.rejectReason = ''; render(true); },
    'teacher-reject-cancel': function () { const t = teacherState(); t.rejectOpen = null; t.rejectReason = ''; render(true); },
    'teacher-reject-confirm': function (el) {
      const t = teacherState(); const id = el.dataset.entry;
      const cmt = String(t.commentDrafts[id] || '').trim();
      const reason = String(t.rejectReason || '').trim();
      withBusy(async function () {
        if (cmt) await S.store.teacherComment(t.name, t.code, id, cmt);
        const r = await S.store.teacherReject(t.name, t.code, id, reason);
        t.rejectOpen = null; t.rejectReason = '';
        await ensureTeacherDash();
        try { if (S.profile) { S.myEntries = await S.store.loadMyEntries(); S.feed = await S.store.loadFeed(); } } catch (e2) { /* */ }
        toast(r && r.deducted > 0 ? '인증을 반려하고 포인트를 회수했어요.' : '인증을 반려했어요. (지급된 포인트 없음)');
        render(true);
      });
    },
    'teacher-restore': function (el) {
      const t = teacherState();
      withBusy(async function () {
        await S.store.teacherRestore(t.name, t.code, el.dataset.entry);
        await ensureTeacherDash(); toast('반려를 취소했어요. 포인트도 돌려줬어요.'); render(true);
      });
    },
    'teacher-add': function () {
      const t = teacherState();
      const name = ($('#t-new-name') || {}).value || ''; const code = ($('#t-new-code') || {}).value || '';
      withBusy(async function () {
        await S.store.teacherAdd(t.name, t.code, name, code, false);
        await refreshTeachersList(); toast('선생님을 추가했어요: ' + name); render(true);
      });
    },
    'teacher-change-code': function () {
      const t = teacherState(); const nc = ($('#t-change-code') || {}).value || '';
      withBusy(async function () {
        await S.store.teacherChangeCode(t.name, t.code, nc);
        t.code = String(nc).trim(); toast('코드를 바꿨어요. 다음부터 새 코드로 입장하세요.');
        $('#t-change-code').value = '';
      });
    },
    'reward-new': function () { const t = teacherState(); t.rewardForm = { id: null, goalType: 'books', goalValue: '', title: '', memo: '' }; render(true); },
    'reward-edit': function (el) {
      const t = teacherState(); const r = (t.dash.rewards || []).find(function (x) { return x.id === el.dataset.id; }); if (!r) return;
      t.rewardForm = { id: r.id, goalType: r.goalType, goalValue: r.goalValue, title: r.title, memo: r.memo }; render(true); window.scrollTo(0, 0);
    },
    'reward-cancel': function () { const t = teacherState(); t.rewardForm = null; render(true); },
    'reward-form-type': function (el) { const t = teacherState(); t.rewardForm.goalType = el.dataset.v; render(true); },
    'reward-save': function () {
      const t = teacherState(); const f = t.rewardForm; if (!f) return;
      const payload = { id: f.id, goalType: f.goalType, goalValue: Number(f.goalValue), title: f.title, memo: f.memo };
      withBusy(async function () {
        await S.store.teacherRewardSave(t.name, t.code, payload);
        await ensureTeacherDash(); t.rewardForm = null; toast(f.id ? '보상 미션을 수정했어요.' : '보상 미션을 만들었어요 🎁'); render(true);
      });
    },
    'reward-delete': function (el) {
      const t = teacherState(); const r = (t.dash.rewards || []).find(function (x) { return x.id === el.dataset.id; });
      if (!r || !window.confirm('“' + r.title + '” 미션을 삭제할까요? 지급 기록도 함께 사라져요.')) return;
      withBusy(async function () {
        await S.store.teacherRewardDelete(t.name, t.code, el.dataset.id);
        await ensureTeacherDash(); toast('보상 미션을 삭제했어요.'); render(true);
      });
    },
    'reward-claim': function (el) {
      const t = teacherState(); const claimed = el.dataset.claimed === '1';
      withBusy(async function () {
        await S.store.teacherRewardClaim(t.name, t.code, el.dataset.reward, el.dataset.user, claimed);
        await ensureTeacherDash(); toast(claimed ? '지급 완료로 체크했어요 ✅' : '지급 완료를 취소했어요.'); render(true);
      });
    },
  };

  function findEntry(id) {
    let e = (S.feed || []).find(function (x) { return x.id === id; });
    if (!e) e = (S.myEntries || []).find(function (x) { return x.id === id; });
    return e || null;
  }

  async function toggleReaction(entryId, emoji) {
    const e = findEntry(entryId); if (!e) return;
    const temp = { entryId: entryId, userId: S.profile.userId, emoji: emoji };
    const i = e.reactions.findIndex(function (r) { return r.userId === temp.userId && r.emoji === emoji; });
    const wasOn = i >= 0;
    if (wasOn) e.reactions.splice(i, 1); else e.reactions.push(temp);
    render(true);
    try {
      const res = await S.store.toggleReaction(entryId, emoji);
      if (!!res.active === wasOn) { // 서버 상태와 다르면 되돌림
        const j = e.reactions.findIndex(function (r) { return r.userId === temp.userId && r.emoji === emoji; });
        if (res.active && j < 0) e.reactions.push(temp); else if (!res.active && j >= 0) e.reactions.splice(j, 1);
        render(true);
      }
    } catch (err) {
      const j = e.reactions.findIndex(function (r) { return r.userId === temp.userId && r.emoji === emoji; });
      if (wasOn && j < 0) e.reactions.push(temp); else if (!wasOn && j >= 0) e.reactions.splice(j, 1);
      toast(friendly(err)); render(true);
    }
  }

  async function sendComment(entryId) {
    const e = findEntry(entryId); if (!e) return;
    const draft = String(S.ui.commentDrafts[entryId] || '').trim();
    if (!draft) { toast('댓글을 써 주세요.'); return; }
    if (S.busy) return; S.busy = true;
    try {
      const res = await S.store.addComment(entryId, draft);
      const me = S.profile;
      e.comments.push({ id: res.id || ('c' + Date.now()), entryId: entryId, userId: me.userId, body: draft, pointsAwarded: res.pointsAwarded, createdAt: res.createdAt || new Date().toISOString(), author: { userId: me.userId, nickname: me.nickname, level: me.level, teacherName: me.teacherName, animal: me.animal, equipped: me.equipped } });
      S.ui.commentDrafts[entryId] = '';
      S.ui.expandedComments[entryId] = true;
      S.profile = (await S.store.getMe()) || S.profile;
      if (res.points > 0) toast('댓글 등록! +' + res.points + 'P (오늘 ' + res.rewardedToday + '/' + (res.dailyMax || C.COMMENT_DAILY_MAX) + ')');
      else toast('댓글을 남겼어요. 오늘 댓글 포인트는 다 받았어요 (하루 ' + C.COMMENT_DAILY_MAX + '번까지 +' + C.COMMENT_POINT + 'P)');
      render(true);
    } catch (err) { toast(friendly(err)); }
    finally { S.busy = false; }
  }

  async function changeAnimal(id) {
    if (!S.profile || S.profile.animal === id) return;
    try {
      S.profile = await S.store.updateProfile({ nickname: S.profile.nickname, level: S.profile.level, animal: id, teacherName: S.profile.teacherName });
      const a = CH.ANIMALS.find(function (x) { return x.id === id; });
      toast((a ? a.name : '동물') + ' 친구로 바꿨어요! (무료)');
      render(true);
    } catch (e) { toast(friendly(e)); }
  }
  async function buyConfirm(itemId) {
    const it = CH.ITEM_MAP[itemId]; if (!it) return;
    try {
      S.profile = await S.store.buyItem(itemId);
      const eq = await S.store.equip(it.slot, itemId);
      S.profile.equipped = eq || S.profile.equipped;
      S.profile = (await S.store.getMe()) || S.profile;
      S.modal = null;
      toast('구매 완료! 바로 장착했어요 ✨');
      render(true);
    } catch (e) { toast(friendly(e)); S.modal = null; render(true); }
  }
  async function equipItem(itemId) {
    const it = CH.ITEM_MAP[itemId]; if (!it) return;
    try {
      const eq = await S.store.equip(it.slot, itemId);
      S.profile.equipped = eq || {};
      toast(it.name + ' 장착 완료!');
      render(true);
    } catch (e) { toast(friendly(e)); }
  }
  async function unequipItem(slot) {
    try {
      const eq = await S.store.equip(slot, null);
      S.profile.equipped = eq || {};
      toast('장착을 해제했어요.');
      render(true);
    } catch (e) { toast(friendly(e)); }
  }

  async function teacherLogin() {
    const t = teacherState();
    const name = ($('#t-name') || {}).value || ''; const code = String(($('#t-code') || {}).value || '').trim();
    if (!name) { t.msg = '선생님 이름을 골라 주세요.'; render(true); return; }
    if (!/^[0-9]{6}$/.test(code)) { t.msg = '코드는 숫자 6자리예요.'; render(true); return; }
    t.busy = true; t.msg = '';
    render(true);
    try {
      const res = await S.store.teacherLogin(name, code);
      t.busy = false;
      if (!res.ok) { t.msg = res.message || '이름이나 코드가 맞지 않아요.'; render(true); return; }
      t.name = res.name; t.code = code; t.isAdmin = !!res.isAdmin; t.tab = 'entries'; t.filter = 'all'; t.dash = null; t.msg = '';
      try { sessionStorage.setItem('rc_teacher_v2', JSON.stringify({ name: t.name, code: t.code })); } catch (e) { /* */ }
      await ensureTeacherDash();
      toast(t.name + ' 선생님, 환영해요!');
      render();
    } catch (e) { t.busy = false; t.msg = friendly(e); render(true); }
  }

  /* ==========================================================
     입력 이벤트 (위임)
     ========================================================== */
  document.addEventListener('input', function (ev) {
    const el = ev.target;
    if (!el || !el.dataset) return;
    if (el.id === 'onb-nick') { S.onb.nickname = el.value; return; }
    if (el.id === 'onb-pw') { S.onb.password = el.value; return; }
    if (el.id === 'onb-pw2') { S.onb.password2 = el.value; return; }
    if (el.id === 'book-q') { S.wf.searchQ = el.value; return; }
    if (el.id === 'rec-q') { S.rec.q = el.value; clearTimeout(onRoute._recT); return; }
    const di = el.dataset.input;
    if (di === 'sentence') { S.wf.sentence = el.value; updateWriteUI(); }
    else if (di === 'review') { S.wf.review = el.value; updateWriteUI(); }
    else if (di === 'man-title') { S.wf.manual.title = el.value; }
    else if (di === 'man-author') { S.wf.manual.author = el.value; }
    else if (el.dataset.commentInput) { S.ui.commentDrafts[el.dataset.commentInput] = el.value; }
    else if (el.dataset.tcomment) { teacherState().commentDrafts[el.dataset.tcomment] = el.value; }
    else if (el.dataset.treject) { teacherState().rejectReason = el.value; }
    else if (el.dataset.rform) { const t = teacherState(); if (t.rewardForm) t.rewardForm[el.dataset.rform] = el.value; }
  });

  document.addEventListener('change', async function (ev) {
    const el = ev.target; if (!el || !el.dataset) return;
    if (el.id === 'onb-teacher') { S.onb.teacherName = el.value; return; }
    if (el.id === 'pe-teacher') { return; }
    if (el.id === 'pe-switch') { await switchLocalProfile(el.value); return; }
    if (el.dataset.change === 'cover-upload') {
      const file = el.files && el.files[0]; if (!file) return;
      try {
        const url = await compressCover(file);
        S.wf.manual.coverUrl = url;
        render(true);
      } catch (e) { toast(friendly(e)); }
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter') return;
    const el = ev.target;
    if (!el || !el.dataset) return;
    if (el.id === 'book-q') { ev.preventDefault(); doBookSearch(); }
    else if (el.dataset.commentInput) { ev.preventDefault(); sendComment(el.dataset.commentInput); }
    else if (el.id === 'onb-nick' || el.id === 'onb-pw' || el.id === 'onb-pw2') { ev.preventDefault(); submitOnboard(); }
    else if (el.id === 'rec-q') { ev.preventDefault(); render(true); }
  });

  document.addEventListener('click', function (ev) {
    const el = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!el) return;
    const act = el.dataset.action;
    const fn = ACTIONS[act];
    if (!fn) return;
    ev.preventDefault();
    try { const r = fn(el, ev); if (r && r.catch) r.catch(function (e) { toast(friendly(e)); }); } catch (e) { toast(friendly(e)); }
  });

  async function logoutProfile() {
    if (!S.profile) return;
    const msg = S.mode === 'cloud'
      ? '로그아웃하면 이 기기에서 프로필 연결이 끊어져요.\n기록은 서버에 남지만, 같은 프로필로는 이 기기에서 다시 들어올 수 없어요.\n새 친구가 이 기기를 쓸 때만 로그아웃해 주세요.'
      : '로그아웃하면 이 기기에서 프로필 선택 화면으로 돌아가요.\n기록은 사라지지 않아요.';
    if (!window.confirm(msg)) return;
    withBusy(async function () {
      await S.store.logout();
      S.profile = null; S.myEntries = null; S.myRewards = null; S.feed = null;
      S.rank = { period: 'all', metric: 'books', rows: null, loadingKey: '' };
      S.ui = { expandedReviews: {}, expandedComments: {}, commentDrafts: {} };
      S.modal = null; S.wf = newWf();
      S.onb = { mode: 'login', nickname: '', password: '', password2: '', level: 'elementary', teacherName: '', animal: 'cat', busy: false, err: '' };
      toast('로그아웃했어요.');
      if (location.hash === '#/feed') { await onRoute(); } else { location.hash = '#/feed'; }
    });
  }

  /* 학생 본인 탈퇴: 프로필·인증·댓글·공감·포인트·아이템을 지우고 첫 화면으로 */
  async function withdrawProfile() {
    if (!S.profile) return;
    withBusy(async function () {
      await S.store.deleteSelf();
      S.profile = null; S.myEntries = null; S.myRewards = null; S.feed = null;
      S.rank = { period: 'all', metric: 'books', rows: null, loadingKey: '' };
      S.ui = { expandedReviews: {}, expandedComments: {}, commentDrafts: {} };
      S.modal = null; S.wf = newWf(); S.seen = {};
      S.onb = { mode: 'signup', nickname: '', password: '', password2: '', level: 'elementary', teacherName: '', animal: 'cat', busy: false, err: '' };
      const mr = $('#modal-root'); if (mr) mr.innerHTML = '';
      toast('탈퇴했어요. 그동안 책갈피와 함께해 줘서 고마워요 🌱');
      if (location.hash === '#/feed') { await onRoute(); } else { location.hash = '#/feed'; }
    });
  }

  async function switchLocalProfile(userId) {
    if (S.mode !== 'local' || !userId) return;
    try {
      S.profile = await S.store.localSwitchProfile(userId);
      S.myEntries = null; S.myRewards = null; S.feed = null; S.rank = { period: 'all', metric: 'books', rows: null, loadingKey: '' };
      S.seen = loadSeen(); S.modal = null; S.ui = { expandedReviews: {}, expandedComments: {}, commentDrafts: {} };
      await refreshFeed();
      toast(S.profile.nickname + '님으로 바꿨어요. (로컬 체험)');
      nav('feed');
    } catch (e) { toast(friendly(e)); }
  }

  async function compressCover(file) {
    if (!file.type || !file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있어요.');
    const dataUrl = await new Promise(function (resolve, reject) {
      const fr = new FileReader(); fr.onload = function () { resolve(fr.result); }; fr.onerror = function () { reject(new Error('사진을 읽지 못했어요.')); }; fr.readAsDataURL(file);
    });
    const img = await new Promise(function (resolve, reject) {
      const im = new Image(); im.onload = function () { resolve(im); }; im.onerror = function () { reject(new Error('사진을 읽지 못했어요.')); }; im.src = dataUrl;
    });
    const maxSide = 420; const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale)); const h = Math.max(1, Math.round(img.height * scale));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    return cv.toDataURL('image/jpeg', 0.78);
  }

  /* ==========================================================
     부팅
     ========================================================== */
  async function initStore() {
    const params = new URLSearchParams(location.search);
    const forceLocal = params.get('local') === '1' || localStorage.getItem('rc_force_local') === '1';
    if (!forceLocal && RC_STORE.SUPABASE_URL && RC_STORE.SUPABASE_ANON_KEY && window.fetch) {
      try {
        const cs = new RC_STORE.CloudStore();
        await cs.init();
        const p = await cs.getMe(); // 테이블이 없으면 여기서 오류 → 로컬로 전환
        S.store = cs; S.mode = 'cloud'; S.profile = p; S.cloudError = '';
        return;
      } catch (e) {
        S.cloudError = String((e && e.message) || e);
        console.warn('[책갈피] 서버 연결 실패 → 이 기기 저장 모드:', e);
      }
    }
    const ls = new RC_STORE.LocalStore();
    await ls.init();
    S.store = ls; S.mode = 'local';
  }

  async function boot() {
    await initStore();
    await refreshTeachersList();
    S.profile = await S.store.getMe();

    // 미리보기 데모: ?demo=1 (이 기기 저장 모드에서만)
    const params = new URLSearchParams(location.search);
    if (S.mode === 'local' && params.get('demo') === '1' && !S.profile && window.RC_BUILD_DEMO) {
      try { S.store.loadDemo(window.RC_BUILD_DEMO()); S.profile = await S.store.getMe(); } catch (e) { console.warn('demo seed 실패', e); }
    }
    // 선생님 세션 복원
    try { const ts = JSON.parse(sessionStorage.getItem('rc_teacher_v2') || 'null'); if (ts && ts.name && ts.code) { const t = teacherState(); t.name = ts.name; t.code = ts.code; } } catch (e) { /* */ }

    if (S.profile) { S.seen = loadSeen(); }

    window.addEventListener('hashchange', onRoute);
    if (!location.hash) location.replace(location.pathname + location.search + '#/feed');
    if (S.mode === 'local' && S.cloudError) setTimeout(function () { toast('서버에 연결하지 못해 이 기기에 저장 모드로 열었어요. (자세히 보기 → 위쪽 “이 기기 저장”)'); }, 600);
    await onRoute();
  }

  window.RC_APP = { S: S, render: render, onRoute: onRoute, toast: toast, refreshFeed: refreshFeed, reload: async function () { S.profile = await S.store.getMe(); S.myEntries = null; S.rank.loadingKey = ''; await onRoute(); } };

  async function triggerInstall() {
    if (S.installPrompt) {
      try {
        S.installPrompt.prompt();
        const choice = await S.installPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') { toast('홈 화면에 책갈피 앱이 추가됐어요! 🎉'); S.installPrompt = null; renderTopbar(); }
      } catch (e) { toast('브라우저 메뉴에서 “홈 화면에 추가”를 눌러 주세요.'); }
      return;
    }
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) toast('아이폰은 아래 공유(□↑) 버튼 → “홈 화면에 추가”를 눌러 주세요.');
    else toast('브라우저 오른쪽 위 메뉴(⋮) → “앱 설치” 또는 “홈 화면에 추가”를 눌러 주세요!');
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    S.installPrompt = e;
    renderTopbar();
  });
  window.addEventListener('appinstalled', function () {
    S.installPrompt = null;
    toast('책갈피 앱 설치 완료! 홈 화면에서 바로 열어 보세요 🎉');
    renderTopbar();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
