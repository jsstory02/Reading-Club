/* ==========================================================
   책갈피 v2 — 데이터 저장소
   · CloudStore : Supabase (Auth 익명 로그인 + PostgREST + RPC)
   · LocalStore : 이 기기에만 저장 (localStorage) — 서버 연결이 안 될 때 자동 사용
   두 저장소는 같은 메서드/같은 모양의 데이터를 돌려줍니다.
   ========================================================== */
(function () {
  'use strict';

  /* 배포용 Supabase 연결값 (anon public key — 공개되어도 되는 키, 접근 제어는 DB RLS/RPC가 함) */
  const SUPABASE_URL = 'https://pchngvhkhegkixvaeggs.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBjaG5ndmhraGVna2l4dmFlZ2dzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDE4NjUsImV4cCI6MjExMTkxNzg2NX0.ErqMTE414HYN36pnVH6I6EDFchBHIH5TLjE5241rMaU';

  const CONST = {
    LEVELS: {
      elementary: { label: '초등', min: 80, bonusAt: 150, minText: '80자', bonusText: '150자' },
      middle: { label: '중등', min: 150, bonusAt: 250, minText: '150자', bonusText: '250자' },
    },
    ENTRY_BASE: 50,
    SENTENCE_BONUS: 10,
    LONG_BONUS: 15,
    COMMENT_POINT: 3,
    COMMENT_DAILY_MAX: 5,
    COMMENT_DAILY_TOTAL: 20,
    REACTIONS: ['❤️', '👍', '✨'],
    NICK_MAX: 12,
    REVIEW_MAX: 1500,
    SENTENCE_MAX: 300,
    COMMENT_MAX: 200,
    TEACHER_CODE_LENGTH: 6,
  };

  /* 로컬 모드 기본 관리자 선생님 (코드 원문이 아닌 sha256 해시) */
  const LOCAL_TEACHER_SEED = [
    { name: '이지영', codeHash: 'sha256$807eb2c448c3$05b750ea80cc779e0027cf2cb928fdf5f570a7b8bf484b35234f8387a233cee5', isAdmin: true },
  ];

  /* ---------------- 작은 도구 ---------------- */
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0; const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
  function nowIso() { return new Date().toISOString(); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function kstDayKey(d) {
    const t = d ? new Date(d) : new Date();
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(t);
    const get = function (k) { return parts.find(function (p) { return p.type === k; }).value; };
    return get('year') + '-' + get('month') + '-' + get('day');
  }
  function charCount(text) { return Array.from(String(text == null ? '' : text).replace(/\s/gu, '')).length; }
  function normText(text) { return String(text == null ? '' : text).replace(/\s+/g, '').toLowerCase(); }
  function normTitle(text) { return String(text == null ? '' : text).replace(/\s+/g, '').replace(/[·.,:;'"“”‘’!?~()\[\]\-]/g, '').toLowerCase(); }

  async function sha256Hex(str) {
    if (!window.crypto || !crypto.subtle) throw new Error('이 브라우저에서는 보안 코드 확인을 할 수 없어요. https 주소로 열어 주세요.');
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  async function verifyTeacherHash(code, hash) {
    const parts = String(hash || '').split('$');
    if (parts.length !== 3) return false;
    return (await sha256Hex(parts[1] + ':' + String(code || '').trim())) === parts[2];
  }
  async function makeTeacherHash(code) {
    const salt = uuid().replace(/-/g, '');
    return 'sha256$' + salt + '$' + (await sha256Hex(salt + ':' + String(code || '').trim()));
  }

  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function roundRank(rows, valueOf) {
    let lastVal = null; let lastRank = 0;
    rows.forEach(function (r, i) {
      const v = valueOf(r);
      if (lastVal !== null && v === lastVal) r.rank = lastRank;
      else { r.rank = i + 1; lastRank = r.rank; lastVal = v; }
    });
    return rows;
  }

  /* ==========================================================
     LocalStore — 이 기기에만 저장
     ========================================================== */
  const LOCAL_KEY = 'rc_local_v2';

  class LocalStore {
    constructor() { this.mode = 'local'; this.data = null; }
    async init() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null'); } catch (e) { d = null; }
      if (!d || d.v !== 2) d = { v: 2, profiles: [], entries: [], comments: [], reactions: [], pointLogs: [], teachers: clone(LOCAL_TEACHER_SEED), rewards: [], claims: [], attempts: {}, currentUserId: null, seen: {} };
      if (!Array.isArray(d.teachers)) d.teachers = clone(LOCAL_TEACHER_SEED);
      if (!d.teachers.some(function (t) { return t.name === '이지영'; })) d.teachers.push(clone(LOCAL_TEACHER_SEED[0]));
      if (!d.attempts) d.attempts = {};
      if (!d.seen) d.seen = {};
      this.data = d;
      this._save();
      return this;
    }
    _save() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.data)); } catch (e) { throw new Error('이 기기 저장 공간이 가득 찼어요.'); } }
    _me() { return this.data.profiles.find(function (p) { return p.userId === this.data.currentUserId; }, this) || null; }
    _profileOf(uid) { return this.data.profiles.find(function (p) { return p.userId === uid; }) || null; }
    _teacher(name) { return this.data.teachers.find(function (t) { return t.name === name; }) || null; }
    _bookCount(uid) { return this.data.entries.filter(function (e) { return e.userId === uid && e.status === 'active'; }).length; }
    _authorOf(uid) {
      const p = this._profileOf(uid);
      if (!p) return { userId: uid, nickname: '(알 수 없음)', level: 'elementary', teacherName: '', animal: 'cat', equipped: {} };
      return { userId: p.userId, nickname: p.nickname, level: p.level, teacherName: p.teacherName, animal: p.animal, equipped: clone(p.equipped) };
    }
    _hydrate(e) {
      return {
        id: e.id, userId: e.userId, title: e.bookTitle, author: e.bookAuthor, coverUrl: e.coverUrl || '', coverColor: e.coverColor,
        sentence: e.sentence, review: e.review, charCount: e.charCount, pointsAwarded: e.pointsAwarded,
        status: e.status, rejectReason: e.rejectReason || '', rejectedBy: e.rejectedBy || '', rejectedAt: e.rejectedAt || null,
        teacherComment: e.teacherComment || '', teacherCommentBy: e.teacherCommentBy || '', teacherCommentAt: e.teacherCommentAt || null,
        createdAt: e.createdAt,
        who: this._authorOf(e.userId),
        comments: this.data.comments.filter(function (c) { return c.entryId === e.id; })
          .sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; })
          .map((c) => ({ id: c.id, entryId: c.entryId, userId: c.userId, body: c.body, pointsAwarded: c.pointsAwarded, createdAt: c.createdAt, author: this._authorOf(c.userId) })),
        reactions: this.data.reactions.filter(function (r) { return r.entryId === e.id; }).map(function (r) { return { entryId: r.entryId, userId: r.userId, emoji: r.emoji }; }),
      };
    }
    _checkProfileFields(f) {
      const nick = String(f.nickname || '').trim();
      if (nick.length < 1 || nick.length > CONST.NICK_MAX) throw new Error('이름은 1~12글자로 써 주세요.');
      if (f.level !== 'elementary' && f.level !== 'middle') throw new Error('초등·중등 중에서 골라 주세요.');
      const animal = f.animal || 'cat';
      if (!window.RC_CHAR.ANIMALS.some(function (a) { return a.id === animal; })) throw new Error('동물 친구를 골라 주세요.');
      const teacher = String(f.teacherName || '').trim();
      if (teacher && !this._teacher(teacher)) throw new Error('등록된 선생님 이름이 아니에요.');
      return { nickname: nick, level: f.level, animal: animal, teacherName: teacher };
    }
    async getMe() { return clone(this._me()); }
    async createProfile(f) {
      const v = this._checkProfileFields(f);
      const pw = String(f.password || '').trim();
      if (pw.length < 4 || pw.length > 12) throw new Error('비밀번호는 4~12자로 정해 주세요.');
      if (this.data.profiles.some(function (p) { return p.nickname.toLowerCase() === v.nickname.toLowerCase(); })) throw new Error('이미 같은 이름을 쓰는 친구가 있어요. 로그인하거나 다른 이름으로 해 주세요.');
      const p = { userId: 'u_' + uuid(), nickname: v.nickname, level: v.level, teacherName: v.teacherName, animal: v.animal, passwordHash: await makeTeacherHash(pw), points: 0, earnedPoints: 0, owned: [], equipped: {}, createdAt: nowIso(), updatedAt: nowIso() };
      this.data.profiles.push(p);
      this.data.currentUserId = p.userId;
      this._save();
      return clone(p);
    }
    async studentLogin(nickname, password) {
      const n = String(nickname || '').trim();
      const pw = String(password || '').trim();
      const p = this.data.profiles.find(function (x) { return x.nickname.toLowerCase() === n.toLowerCase(); });
      if (!p) return { ok: false, message: '등록된 이름이 없어요. 처음이라면 “처음이에요”에서 가입해 주세요.' };
      if (!p.passwordHash) {
        if (pw.length < 4) return { ok: false, needSetup: true, message: '아직 비밀번호가 없어요. 사용할 비밀번호(4~12자)를 입력하고 다시 눌러 주세요.' };
        p.passwordHash = await makeTeacherHash(pw);
        this.data.currentUserId = p.userId; this._save();
        return { ok: true, profile: clone(p) };
      }
      if (!(await verifyTeacherHash(pw, p.passwordHash))) return { ok: false, message: '비밀번호가 맞지 않아요. 잊어버렸다면 선생님께 초기화를 부탁해 주세요.' };
      this.data.currentUserId = p.userId; this._save();
      return { ok: true, profile: clone(p) };
    }
    async setStudentPassword(newPw) {
      const me = this._me(); if (!me) throw new Error('먼저 로그인해 주세요.');
      const pw = String(newPw || '').trim();
      if (pw.length < 4 || pw.length > 12) throw new Error('비밀번호는 4~12자로 정해 주세요.');
      me.passwordHash = await makeTeacherHash(pw); me.updatedAt = nowIso(); this._save();
      return { ok: true };
    }
    async teacherResetStudentPw(name, code, studentId, newPw) {
      const t = await this._requireTeacher(name, code);
      const p = this._profileOf(studentId);
      if (!p) throw new Error('학생을 찾을 수 없어요.');
      if (!this._canManage(t, p)) throw new Error('담당 학생의 비밀번호만 초기화할 수 있어요.');
      const pw = String(newPw || '').trim();
      if (pw.length < 4 || pw.length > 12) throw new Error('새 비밀번호는 4~12자로 정해 주세요.');
      p.passwordHash = await makeTeacherHash(pw); p.updatedAt = nowIso(); this._save();
      return { ok: true, nickname: p.nickname };
    }
    async updateProfile(f) {
      const me = this._me(); if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      const v = this._checkProfileFields(f);
      if (this.data.profiles.some(function (p) { return p.userId !== me.userId && p.nickname.toLowerCase() === v.nickname.toLowerCase(); })) throw new Error('이미 같은 이름을 쓰는 친구가 있어요. 다른 이름으로 해 주세요.');
      Object.assign(me, v, { updatedAt: nowIso() });
      this._save();
      return clone(me);
    }
    async listTeachers() { return this.data.teachers.map(function (t) { return { name: t.name, isAdmin: !!t.isAdmin }; }); }
    async loadFeed() {
      return this.data.entries.filter(function (e) { return e.status === 'active'; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; })
        .map((e) => this._hydrate(e));
    }
    async loadMyEntries() {
      const me = this._me(); if (!me) return [];
      return this.data.entries.filter(function (e) { return e.userId === me.userId; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; })
        .map((e) => this._hydrate(e));
    }
    async submitEntry(f) {
      const me = this._me(); if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      const title = String(f.title || '').trim(); const author = String(f.author || '').trim().slice(0, 80);
      const sentence = String(f.sentence || '').trim(); const review = String(f.review || '').trim();
      if (!title) throw new Error('책 제목을 입력해 주세요.');
      if (sentence.length > CONST.SENTENCE_MAX) throw new Error('기억에 남는 문장은 300자까지 쓸 수 있어요.');
      if (review.length > 3000) throw new Error('소감은 3000자까지 쓸 수 있어요.');
      const lv = CONST.LEVELS[me.level];
      const count = charCount(review);
      if (count < lv.min) throw new Error('소감을 ' + lv.min + '자 이상 써 주세요. (지금 ' + count + '자)');
      if (this.data.entries.some(function (e) { return e.userId === me.userId && (e.status === 'active' || e.status === 'pending') && e.bookTitle.trim().toLowerCase() === title.toLowerCase(); })) throw new Error('이미 내 책장에 있거나 승인 대기 중인 책이에요.');
      const nrm = normText(review);
      if (this.data.entries.some(function (e) { return e.userId === me.userId && normText(e.review) === nrm; })) throw new Error('전에 쓴 소감과 똑같아요. 이번 책에서 느낀 점을 새로 써 주세요.');
      const sentPts = sentence ? CONST.SENTENCE_BONUS : 0;
      const bonus = count >= lv.bonusAt ? CONST.LONG_BONUS : 0;
      const pts = CONST.ENTRY_BASE + sentPts + bonus;
      const entry = { id: uuid(), userId: me.userId, bookTitle: title, bookAuthor: author, coverUrl: f.coverUrl || null, coverColor: f.coverColor || '#F2D3A7', sentence: sentence, review: review, charCount: count, pointsAwarded: pts, status: 'pending', rejectReason: '', rejectedBy: '', rejectedAt: null, teacherComment: '', teacherCommentBy: '', teacherCommentAt: null, createdAt: nowIso() };
      this.data.entries.push(entry);
      this._save();
      return { entryId: entry.id, charCount: count, points: pts, base: CONST.ENTRY_BASE, sentence: sentPts, bonus: bonus, status: 'pending' };
    }
    async addComment(entryId, body) {
      const me = this._me(); if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      const e = this.data.entries.find(function (x) { return x.id === entryId; });
      if (!e || e.status !== 'active') throw new Error('지금은 댓글을 달 수 없는 글이에요.');
      if (e.userId === me.userId) throw new Error('내 인증 글에는 댓글을 달 수 없어요.');
      const b = String(body || '').trim();
      if (!b) throw new Error('댓글을 써 주세요.');
      if (b.length > CONST.COMMENT_MAX) throw new Error('댓글은 200자까지 쓸 수 있어요.');
      if (this.data.comments.some(function (c) { return c.userId === me.userId && c.body.trim().toLowerCase() === b.toLowerCase(); })) throw new Error('같은 댓글은 두 번 달 수 없어요.');
      const today = kstDayKey();
      const mineToday = this.data.comments.filter(function (c) { return c.userId === me.userId && kstDayKey(c.createdAt) === today; });
      if (mineToday.length >= CONST.COMMENT_DAILY_TOTAL) throw new Error('오늘은 댓글을 충분히 달았어요. 내일 또 응원해 주세요.');
      const rewarded = mineToday.filter(function (c) { return c.pointsAwarded > 0; }).length;
      const pts = rewarded < CONST.COMMENT_DAILY_MAX ? CONST.COMMENT_POINT : 0;
      const c = { id: uuid(), entryId: entryId, userId: me.userId, body: b, pointsAwarded: pts, createdAt: nowIso() };
      this.data.comments.push(c);
      if (pts > 0) {
        me.points += pts; me.earnedPoints += pts; me.updatedAt = nowIso();
        this.data.pointLogs.push({ id: uuid(), userId: me.userId, delta: pts, reason: 'comment', refId: c.id, createdAt: nowIso() });
      }
      this._save();
      return { id: c.id, entryId: entryId, userId: me.userId, body: b, pointsAwarded: pts, createdAt: c.createdAt, points: pts, rewardedToday: rewarded + (pts > 0 ? 1 : 0), dailyMax: CONST.COMMENT_DAILY_MAX, author: this._authorOf(me.userId) };
    }
    async toggleReaction(entryId, emoji) {
      const me = this._me(); if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      if (CONST.REACTIONS.indexOf(emoji) === -1) throw new Error('지원하지 않는 공감이에요.');
      const e = this.data.entries.find(function (x) { return x.id === entryId; });
      if (!e || e.status !== 'active') throw new Error('지금은 공감할 수 없는 글이에요.');
      const i = this.data.reactions.findIndex(function (r) { return r.entryId === entryId && r.userId === me.userId && r.emoji === emoji; });
      let active;
      if (i >= 0) { this.data.reactions.splice(i, 1); active = false; } else { this.data.reactions.push({ entryId: entryId, userId: me.userId, emoji: emoji }); active = true; }
      this._save();
      return { entryId: entryId, emoji: emoji, active: active };
    }
    async buyItem(itemId) {
      const me = this._me(); if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      const it = window.RC_CHAR.ITEM_MAP[itemId];
      if (!it) throw new Error('없는 상품이에요.');
      if (me.owned.indexOf(itemId) >= 0) throw new Error('이미 가지고 있는 아이템이에요.');
      if (me.points < it.price) throw new Error('포인트가 ' + (it.price - me.points) + 'P 부족해요.');
      me.points -= it.price; me.owned.push(itemId); me.updatedAt = nowIso();
      this.data.pointLogs.push({ id: uuid(), userId: me.userId, delta: -it.price, reason: 'shop:' + it.id, createdAt: nowIso() });
      this._save();
      return clone(me);
    }
    async equip(slot, itemId) {
      const me = this._me(); if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      if (!window.RC_CHAR.SLOT_MAP[slot]) throw new Error('알 수 없는 슬롯이에요.');
      const eq = Object.assign({}, me.equipped || {});
      if (!itemId) { delete eq[slot]; }
      else {
        const it = window.RC_CHAR.ITEM_MAP[itemId];
        if (!it || it.slot !== slot) throw new Error('이 자리에 맞지 않는 아이템이에요.');
        if (me.owned.indexOf(itemId) < 0) throw new Error('아직 가지고 있지 않은 아이템이에요.');
        eq[slot] = itemId;
      }
      me.equipped = eq; me.updatedAt = nowIso();
      this._save();
      return clone(eq);
    }
    async leaderboard(period, metric, teacherName) {
      const p = period === 'month' ? 'month' : 'all';
      const m = metric === 'points' ? 'points' : 'books';
      const month = kstDayKey().slice(0, 7);
      const rows = this.data.profiles
        .filter(function (pr) { return !teacherName || pr.teacherName === teacherName; })
        .map((pr) => {
          const books = p === 'month'
            ? this.data.entries.filter(function (e) { return e.userId === pr.userId && e.status === 'active' && kstDayKey(e.createdAt).slice(0, 7) === month; }).length
            : this._bookCount(pr.userId);
          const points = p === 'month'
            ? this.data.pointLogs.filter(function (l) { return l.userId === pr.userId && l.delta > 0 && kstDayKey(l.createdAt).slice(0, 7) === month; }).reduce(function (s, l) { return s + l.delta; }, 0)
            : pr.earnedPoints;
          return { userId: pr.userId, nickname: pr.nickname, level: pr.level, teacherName: pr.teacherName, animal: pr.animal, equipped: clone(pr.equipped), books: books, points: points };
        })
        .filter(function (r) { return m === 'points' ? r.points > 0 : r.books > 0; });
      rows.sort(function (a, b) {
        const av = m === 'points' ? a.points : a.books; const bv = m === 'points' ? b.points : b.books;
        if (bv !== av) return bv - av;
        return a.nickname < b.nickname ? -1 : 1;
      });
      roundRank(rows, function (r) { return m === 'points' ? r.points : r.books; });
      return rows;
    }
    async myRewards() {
      const me = this._me(); if (!me || !me.teacherName) return [];
      const books = this._bookCount(me.userId);
      return this.data.rewards.filter(function (r) { return r.teacherName === me.teacherName; })
        .map((r) => {
          const current = r.goalType === 'books' ? books : me.earnedPoints;
          const claim = this.data.claims.find(function (c) { return c.rewardId === r.id && c.userId === me.userId; });
          return { id: r.id, title: r.title, memo: r.memo, goalType: r.goalType, goalValue: r.goalValue, current: current, achieved: current >= r.goalValue, claimedAt: claim ? claim.claimedAt : null, createdAt: r.createdAt };
        })
        .sort(function (a, b) { return a.goalValue - b.goalValue; });
    }
    /* ---- 선생님 ---- */
    async teacherLogin(name, code) {
      const n = String(name || '').trim();
      const att = this.data.attempts[n] || { fails: 0, lockedUntil: null };
      if (att.lockedUntil && new Date(att.lockedUntil).getTime() > Date.now()) return { ok: false, message: '코드를 여러 번 틀렸어요. 잠시 뒤에 다시 시도해 주세요.' };
      const t = this._teacher(n);
      const good = t ? await verifyTeacherHash(code, t.codeHash) : false;
      if (!good) {
        att.fails = (att.fails || 0) + 1;
        if (att.fails >= 5) { att.lockedUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString(); att.fails = 0; }
        this.data.attempts[n] = att; this._save();
        return { ok: false, message: '선생님 이름이나 코드가 맞지 않아요.' };
      }
      delete this.data.attempts[n]; this._save();
      return { ok: true, name: t.name, isAdmin: !!t.isAdmin };
    }
    async _requireTeacher(name, code) {
      const t = this._teacher(String(name || '').trim());
      if (!t || !(await verifyTeacherHash(code, t.codeHash))) throw new Error('선생님 이름이나 코드가 맞지 않아요.');
      return t;
    }
    _canManage(t, author) { return t.isAdmin || (author && author.teacherName === t.name); }
    async teacherDashboard(name, code) {
      const t = await this._requireTeacher(name, code);
      const students = this.data.profiles.filter((p) => t.isAdmin || p.teacherName === t.name).map((p) => {
        const es = this.data.entries.filter(function (e) { return e.userId === p.userId; });
        return { userId: p.userId, nickname: p.nickname, level: p.level, teacherName: p.teacherName, animal: p.animal, equipped: clone(p.equipped), points: p.points, earnedPoints: p.earnedPoints, books: es.filter(function (e) { return e.status === 'active'; }).length, lastEntryAt: es.length ? es.map(function (e) { return e.createdAt; }).sort().slice(-1)[0] : null };
      }).sort(function (a, b) { return b.books - a.books || (a.nickname < b.nickname ? -1 : 1); });
      const entries = this.data.entries
        .filter((e) => { const p = this._profileOf(e.userId); return p && (t.isAdmin || p.teacherName === t.name); })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; })
        .map((e) => {
          const h = this._hydrate(e);
          return { id: e.id, userId: e.userId, title: e.bookTitle, author: e.bookAuthor, coverUrl: e.coverUrl || '', coverColor: e.coverColor, sentence: e.sentence, review: e.review, charCount: e.charCount, pointsAwarded: e.pointsAwarded, status: e.status, rejectReason: e.rejectReason, rejectedBy: e.rejectedBy, rejectedAt: e.rejectedAt, teacherComment: e.teacherComment, teacherCommentBy: e.teacherCommentBy, teacherCommentAt: e.teacherCommentAt, createdAt: e.createdAt, nickname: h.who.nickname, level: h.who.level, animal: h.who.animal, equipped: h.who.equipped, teacherName: h.who.teacherName, commentCount: h.comments.length, reactionCount: h.reactions.length };
        });
      const rewards = this.data.rewards.filter(function (r) { return r.teacherName === t.name; }).map((r) => {
        const studentsAch = this.data.profiles.filter((p) => p.teacherName === r.teacherName).map((p) => {
          const cur = r.goalType === 'books' ? this._bookCount(p.userId) : p.earnedPoints;
          const claim = this.data.claims.find(function (c) { return c.rewardId === r.id && c.userId === p.userId; });
          return { userId: p.userId, nickname: p.nickname, level: p.level, animal: p.animal, equipped: clone(p.equipped), current: cur, claimedAt: claim ? claim.claimedAt : null, claimedBy: claim ? claim.claimedBy : '' };
        }).filter(function (s) { return s.current >= r.goalValue; }).sort(function (a, b) { return a.nickname < b.nickname ? -1 : 1; });
        return { id: r.id, teacherName: r.teacherName, goalType: r.goalType, goalValue: r.goalValue, title: r.title, memo: r.memo, createdAt: r.createdAt, updatedAt: r.updatedAt, students: studentsAch };
      }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
      return { teacher: { name: t.name, isAdmin: !!t.isAdmin }, students: students, entries: entries, rewards: rewards };
    }
    async teacherComment(name, code, entryId, comment) {
      const t = await this._requireTeacher(name, code);
      const e = this.data.entries.find(function (x) { return x.id === entryId; }); if (!e) throw new Error('인증 글을 찾을 수 없어요.');
      const author = this._profileOf(e.userId);
      if (!this._canManage(t, author)) throw new Error('담당 학생의 글에만 코멘트할 수 있어요.');
      const c = String(comment || '').trim();
      if (c.length > 300) throw new Error('코멘트는 300자까지 쓸 수 있어요.');
      e.teacherComment = c; e.teacherCommentBy = c ? t.name : ''; e.teacherCommentAt = c ? nowIso() : null;
      this._save();
      return { id: e.id, teacherComment: e.teacherComment, teacherCommentBy: e.teacherCommentBy, teacherCommentAt: e.teacherCommentAt };
    }
    async teacherApprove(name, code, entryId) {
      const t = await this._requireTeacher(name, code);
      const e = this.data.entries.find(function (x) { return x.id === entryId; }); if (!e) throw new Error('인증 글을 찾을 수 없어요.');
      const author = this._profileOf(e.userId);
      if (!this._canManage(t, author)) throw new Error('담당 학생의 글만 승인할 수 있어요.');
      if (e.status === 'active') throw new Error('이미 승인된 글이에요.');
      const d = e.pointsAwarded;
      e.status = 'active'; e.rejectReason = ''; e.rejectedBy = ''; e.rejectedAt = null;
      author.points += d; author.earnedPoints += d; author.updatedAt = nowIso();
      this.data.pointLogs.push({ id: uuid(), userId: author.userId, delta: d, reason: 'entry_approved', refId: e.id, createdAt: nowIso() });
      this._save();
      return { id: e.id, status: e.status, pointsAwarded: d };
    }
    async teacherReject(name, code, entryId, reason) {
      const t = await this._requireTeacher(name, code);
      const e = this.data.entries.find(function (x) { return x.id === entryId; }); if (!e) throw new Error('인증 글을 찾을 수 없어요.');
      const author = this._profileOf(e.userId);
      if (!this._canManage(t, author)) throw new Error('담당 학생의 글만 반려할 수 있어요.');
      if (e.status === 'rejected') throw new Error('이미 반려된 글이에요.');
      const wasActive = e.status === 'active';
      const d = wasActive ? e.pointsAwarded : 0;
      e.status = 'rejected'; e.rejectReason = String(reason || '').trim().slice(0, 200); e.rejectedBy = t.name; e.rejectedAt = nowIso();
      if (wasActive && d > 0) {
        author.points = Math.max(0, author.points - d); author.earnedPoints = Math.max(0, author.earnedPoints - d); author.updatedAt = nowIso();
        this.data.pointLogs.push({ id: uuid(), userId: author.userId, delta: -d, reason: 'rejected', refId: e.id, createdAt: nowIso() });
      }
      this._save();
      return { id: e.id, status: e.status, rejectReason: e.rejectReason, rejectedBy: e.rejectedBy, rejectedAt: e.rejectedAt, deducted: d };
    }
    async teacherRestore(name, code, entryId) {
      const t = await this._requireTeacher(name, code);
      const e = this.data.entries.find(function (x) { return x.id === entryId; }); if (!e) throw new Error('인증 글을 찾을 수 없어요.');
      const author = this._profileOf(e.userId);
      if (!this._canManage(t, author)) throw new Error('담당 학생의 글만 되돌릴 수 있어요.');
      if (e.status === 'active') throw new Error('이미 다시 살아 있는 글이에요.');
      if (this.data.entries.some(function (x) { return x.id !== e.id && x.userId === e.userId && x.status === 'active' && x.bookTitle.trim().toLowerCase() === e.bookTitle.trim().toLowerCase(); })) throw new Error('같은 책으로 새 인증이 이미 있어서 되돌릴 수 없어요.');
      const d = e.pointsAwarded;
      e.status = 'active'; e.rejectReason = ''; e.rejectedBy = ''; e.rejectedAt = null;
      author.points += d; author.earnedPoints += d; author.updatedAt = nowIso();
      this.data.pointLogs.push({ id: uuid(), userId: author.userId, delta: d, reason: 'restored', refId: e.id, createdAt: nowIso() });
      this._save();
      return { id: e.id, status: e.status };
    }
    async teacherRewardSave(name, code, reward) {
      const t = await this._requireTeacher(name, code);
      const goalType = reward.goalType; const goalValue = Number(reward.goalValue);
      if (goalType !== 'books' && goalType !== 'points') throw new Error('목표 기준은 권수 또는 포인트예요.');
      if (!(goalValue >= 1 && goalValue <= 100000)) throw new Error('목표는 1 이상으로 정해 주세요.');
      const title = String(reward.title || '').trim(); if (!title || title.length > 60) throw new Error('상품 이름을 1~60자로 써 주세요.');
      const memo = String(reward.memo || '').trim().slice(0, 120);
      let r;
      if (!reward.id) { r = { id: uuid(), teacherName: t.name, goalType: goalType, goalValue: goalValue, title: title, memo: memo, createdAt: nowIso(), updatedAt: nowIso() }; this.data.rewards.push(r); }
      else { r = this.data.rewards.find(function (x) { return x.id === reward.id && x.teacherName === t.name; }); if (!r) throw new Error('보상 미션을 찾을 수 없어요.'); Object.assign(r, { goalType: goalType, goalValue: goalValue, title: title, memo: memo, updatedAt: nowIso() }); }
      this._save();
      return clone(r);
    }
    async teacherRewardDelete(name, code, rewardId) {
      const t = await this._requireTeacher(name, code);
      const i = this.data.rewards.findIndex(function (x) { return x.id === rewardId && x.teacherName === t.name; });
      if (i < 0) throw new Error('보상 미션을 찾을 수 없어요.');
      this.data.rewards.splice(i, 1);
      this.data.claims = this.data.claims.filter(function (c) { return c.rewardId !== rewardId; });
      this._save();
      return { deleted: true, id: rewardId };
    }
    async teacherRewardClaim(name, code, rewardId, userId, claimed) {
      const t = await this._requireTeacher(name, code);
      const r = this.data.rewards.find(function (x) { return x.id === rewardId && x.teacherName === t.name; }); if (!r) throw new Error('보상 미션을 찾을 수 없어요.');
      const p = this._profileOf(userId); if (!p || p.teacherName !== r.teacherName) throw new Error('담당 학생이 아니에요.');
      if (claimed) {
        const ex = this.data.claims.find(function (c) { return c.rewardId === rewardId && c.userId === userId; });
        if (ex) { ex.claimedAt = nowIso(); ex.claimedBy = t.name; } else this.data.claims.push({ rewardId: rewardId, userId: userId, claimedAt: nowIso(), claimedBy: t.name });
      } else this.data.claims = this.data.claims.filter(function (c) { return !(c.rewardId === rewardId && c.userId === userId); });
      this._save();
      return { rewardId: rewardId, userId: userId, claimed: !!claimed };
    }
    async teacherAdd(name, code, newName, newCode, isAdmin) {
      const t = await this._requireTeacher(name, code);
      if (!t.isAdmin) throw new Error('관리자 선생님만 할 수 있어요.');
      const n = String(newName || '').trim(); if (n.length < 1 || n.length > 20) throw new Error('선생님 이름은 1~20글자로 써 주세요.');
      if (this._teacher(n)) throw new Error('이미 있는 선생님 이름이에요.');
      if (!/^[0-9]{6}$/.test(String(newCode || '').trim())) throw new Error('코드는 숫자 6자리로 정해 주세요.');
      this.data.teachers.push({ name: n, codeHash: await makeTeacherHash(newCode), isAdmin: !!isAdmin });
      this._save();
      return { name: n, isAdmin: !!isAdmin };
    }
    async teacherChangeCode(name, code, newCode) {
      const t = await this._requireTeacher(name, code);
      if (!/^[0-9]{6}$/.test(String(newCode || '').trim())) throw new Error('코드는 숫자 6자리로 정해 주세요.');
      t.codeHash = await makeTeacherHash(newCode);
      this._save();
      return { ok: true, name: t.name };
    }
    /* ---- 학생 탈퇴 · 선생님 학생 삭제 (하드 삭제: 프로필과 연관 기록을 모두 지워요) ---- */
    _deleteStudentData(id) {
      const p = this._profileOf(id);
      if (!p) return null;
      const entryIds = this.data.entries.filter(function (e) { return e.userId === id; }).map(function (e) { return e.id; });
      const hasEntry = function (entryId) { return entryIds.indexOf(entryId) !== -1; };
      const nEntries = entryIds.length;
      const nComments = this.data.comments.filter(function (c) { return c.userId === id || hasEntry(c.entryId); }).length;
      const nReactions = this.data.reactions.filter(function (r) { return r.userId === id || hasEntry(r.entryId); }).length;
      this.data.profiles = this.data.profiles.filter(function (x) { return x.userId !== id; });
      this.data.entries = this.data.entries.filter(function (e) { return e.userId !== id; });
      // 내가 쓴 댓글·공감 + 내 인증 글에 달린 친구들의 댓글·공감까지 함께
      this.data.comments = this.data.comments.filter(function (c) { return c.userId !== id && !hasEntry(c.entryId); });
      this.data.reactions = this.data.reactions.filter(function (r) { return r.userId !== id && !hasEntry(r.entryId); });
      this.data.pointLogs = this.data.pointLogs.filter(function (l) { return l.userId !== id; });
      this.data.claims = this.data.claims.filter(function (c) { return c.userId !== id; });
      if (this.data.currentUserId === id) this.data.currentUserId = null;
      this._save();
      return { deleted: true, userId: id, nickname: p.nickname, entries: nEntries, comments: nComments, reactions: nReactions };
    }
    async deleteSelf() {
      const me = this._me();
      if (!me) throw new Error('먼저 내 프로필을 만들어 주세요.');
      return this._deleteStudentData(me.userId);
    }
    async deleteStudent(id) {
      const r = this._deleteStudentData(id);
      if (!r) throw new Error('학생을 찾을 수 없어요. 이미 삭제된 학생일 수 있어요.');
      return r;
    }
    async teacherDeleteStudent(name, code, studentId) {
      const t = await this._requireTeacher(name, code);
      const p = this._profileOf(studentId);
      if (!p) throw new Error('학생을 찾을 수 없어요. 이미 삭제된 학생일 수 있어요.');
      if (!this._canManage(t, p)) throw new Error('담당 학생만 삭제할 수 있어요.');
      return this._deleteStudentData(studentId);
    }
    /* ---- 로컬 전용: 여러 친구 체험 ---- */
    loadDemo(state) { this.data = state; this._save(); return this; }
    async localListProfiles() { return this.data.profiles.map(function (p) { return { userId: p.userId, nickname: p.nickname, animal: p.animal }; }); }
    async localSwitchProfile(userId) { if (!this._profileOf(userId)) throw new Error('없는 친구예요.'); this.data.currentUserId = userId; this._save(); return clone(this._me()); }
    async logout() { this.data.currentUserId = null; this._save(); return true; }
    async resetLocal() { localStorage.removeItem(LOCAL_KEY); localStorage.removeItem('rc_seen_v2'); }
  }

  /* ==========================================================
     CloudStore — Supabase
     ========================================================== */
  const SESS_KEY = 'rc_sb_session_v2';

  function mapProfile(r) {
    if (!r) return null;
    return { userId: r.user_id, nickname: r.nickname, level: r.level, teacherName: r.teacher_name || '', animal: r.animal, points: r.points, earnedPoints: r.earned_points, owned: Array.isArray(r.owned) ? r.owned : [], equipped: r.equipped || {}, createdAt: r.created_at, updatedAt: r.updated_at };
  }
  function mapAuthor(p) {
    if (!p) return { userId: '', nickname: '(알 수 없음)', level: 'elementary', teacherName: '', animal: 'cat', equipped: {} };
    return { userId: p.user_id, nickname: p.nickname, level: p.level, teacherName: p.teacher_name || '', animal: p.animal, equipped: p.equipped || {} };
  }
  function mapEntryRow(e) {
    const comments = (e.comments || []).slice().sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; }).map(function (c) {
      return { id: c.id, entryId: c.entry_id, userId: c.user_id, body: c.body, pointsAwarded: c.points_awarded, createdAt: c.created_at, author: mapAuthor(c.author) };
    });
    return {
      id: e.id, userId: e.user_id, title: e.book_title, author: e.book_author || '', coverUrl: e.cover_url || '', coverColor: e.cover_color || '#F2D3A7',
      sentence: e.sentence || '', review: e.review, charCount: e.char_count, pointsAwarded: e.points_awarded,
      status: e.status, rejectReason: e.reject_reason || '', rejectedBy: e.rejected_by || '', rejectedAt: e.rejected_at || null,
      teacherComment: e.teacher_comment || '', teacherCommentBy: e.teacher_comment_by || '', teacherCommentAt: e.teacher_comment_at || null,
      createdAt: e.created_at, who: mapAuthor(e.author), comments: comments,
      reactions: (e.reactions || []).map(function (r) { return { entryId: r.entry_id, userId: r.user_id, emoji: r.emoji }; }),
    };
  }

  class CloudStore {
    constructor() { this.mode = 'cloud'; this.session = null; this.uid = ''; this.cfg = { url: SUPABASE_URL, key: SUPABASE_ANON_KEY }; }

    async _authFetch(path, body, timeoutMs) {
      const ctrl = new AbortController();
      const t = setTimeout(function () { ctrl.abort(); }, timeoutMs || 9000);
      try {
        const res = await fetch(this.cfg.url + path, { method: 'POST', headers: { apikey: this.cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: ctrl.signal });
        const text = await res.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
        if (!res.ok) throw new Error((data && (data.msg || data.error_description || data.message || data.error)) || ('인증 오류 (' + res.status + ')'));
        return data;
      } finally { clearTimeout(t); }
    }
    _setSession(s) {
      if (!s || !s.access_token || !s.user) throw new Error('로그인 응답이 올바르지 않아요.');
      this.session = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || (Math.floor(Date.now() / 1000) + (s.expires_in || 3600)), user: { id: s.user.id } };
      try { localStorage.setItem(SESS_KEY, JSON.stringify(this.session)); } catch (e) { /* 무시 */ }
    }
    async _anon() { const s = await this._authFetch('/auth/v1/signup', { data: {}, gotrue_meta_security: {} }, 6000); this._setSession(s); }
    /* 학생 로그아웃: 이 기기의 익명 세션을 버리고 새 익명 세션을 받아 프로필 연결을 끊어요. (기록은 서버에 그대로 남아요) */
    async logout() {
      this.session = null; this.uid = '';
      try { localStorage.removeItem(SESS_KEY); } catch (e) { /* 무시 */ }
      await this._anon();
      this.uid = this.session.user.id;
      return true;
    }
    /* 학생 본인 탈퇴: 서버에서 내 프로필(인증·댓글·공감·포인트·아이템·미션 수령 기록)을 지우고,
       이 기기의 익명 세션을 폐기한 뒤 새 익명 세션을 받아 프로필 연결을 끊어요. */
    async deleteSelf() {
      const r = await this.rpc('rc_student_delete_self', {});
      await this.logout(); // rc_sb_session_v2 폐기 → 새 익명 세션 발급 → 프로필 해제
      return r || { deleted: true };
    }
    async _refresh() { const s = await this._authFetch('/auth/v1/token?grant_type=refresh_token', { refresh_token: this.session.refresh_token }, 6000); this._setSession(s); }

    async init() {
      let stored = null;
      try { stored = JSON.parse(localStorage.getItem(SESS_KEY) || 'null'); } catch (e) { stored = null; }
      if (stored && stored.access_token && stored.user && stored.expires_at && stored.expires_at * 1000 > Date.now() + 30000) this.session = stored;
      else if (stored && stored.refresh_token) { this.session = stored; try { await this._refresh(); } catch (e) { this.session = null; } }
      if (!this.session) await this._anon();
      this.uid = this.session.user.id;
      return this;
    }
    async _ensure() {
      if (!this.session) throw new Error('로그인이 필요해요.');
      if (this.session.expires_at * 1000 < Date.now() + 30000) {
        try { await this._refresh(); } catch (e) { this.session = null; await this._anon(); }
        this.uid = this.session.user.id;
      }
    }
    async _rest(path, opts) {
      opts = opts || {};
      await this._ensure();
      const ctrl = new AbortController();
      const timer = setTimeout(function () { ctrl.abort(); }, opts.timeoutMs || 15000);
      try {
        const res = await fetch(this.cfg.url + path, {
          method: opts.method || 'GET',
          headers: Object.assign({ apikey: this.cfg.key, Authorization: 'Bearer ' + this.session.access_token, 'Content-Type': 'application/json' }, opts.prefer ? { Prefer: opts.prefer } : {}),
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: ctrl.signal,
        });
        const text = await res.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
        if (!res.ok) {
          const msg = (data && (data.message || data.hint || data.details || data.error_description || data.msg)) || ('요청을 처리하지 못했어요 (' + res.status + ')');
          const err = new Error(msg); err.code = data && data.code; err.status = res.status; throw err;
        }
        return data;
      } finally { clearTimeout(timer); }
    }
    async rpc(name, args) { return this._rest('/rest/v1/rpc/' + name, { method: 'POST', body: args || {} }); }
    async select(qs) { return this._rest('/rest/v1/' + qs, { method: 'GET' }); }

    async getMe() {
      try {
        const r = await this.rpc('rc_me', {});
        if (r && r.user_id) return mapProfile(r);
        if (r === null) return null;
      } catch (e) { /* 아직 SQL 업데이트 전이면 기존 조회로 폴백 */ }
      const rows = await this.select('rc_profiles?user_id=eq.' + this.uid + '&select=*&limit=1');
      return mapProfile(rows && rows[0]);
    }
    async createProfile(f) {
      const r = await this.rpc('rc_create_profile', { p_nickname: f.nickname, p_level: f.level, p_animal: f.animal || 'cat', p_teacher_name: f.teacherName || '', p_password: f.password || '' });
      return mapProfile(r);
    }
    async studentLogin(nickname, password) {
      const r = await this.rpc('rc_student_login', { p_nickname: nickname, p_password: password });
      return { ok: !!r.ok, needSetup: !!r.need_setup, message: r.message || '', profile: r.profile ? mapProfile(r.profile) : null };
    }
    async setStudentPassword(newPw) { return this.rpc('rc_student_set_password', { p_new_password: newPw }); }
    async teacherResetStudentPw(name, code, studentId, newPw) { return this.rpc('rc_teacher_reset_student_pw', { p_name: name, p_code: code, p_student_id: studentId, p_new_pw: newPw }); }
    async updateProfile(f) {
      const r = await this.rpc('rc_update_profile', { p_nickname: f.nickname, p_level: f.level, p_teacher_name: f.teacherName || '', p_animal: f.animal || 'cat' });
      return mapProfile(r);
    }
    async listTeachers() { const rows = await this.rpc('rc_teacher_list', {}); return (rows || []).map(function (r) { return { name: r.name, isAdmin: !!r.is_admin }; }); }

    _entrySelect() {
      return 'id,user_id,book_title,book_author,cover_url,cover_color,sentence,review,char_count,points_awarded,status,reject_reason,rejected_by,rejected_at,teacher_comment,teacher_comment_by,teacher_comment_at,created_at,' +
        'author:rc_profiles!rc_entries_user_id_fkey(user_id,nickname,level,teacher_name,animal,equipped,points,earned_points),' +
        'comments:rc_comments(id,entry_id,user_id,body,points_awarded,created_at,author:rc_profiles!rc_comments_user_id_fkey(user_id,nickname,level,animal,equipped)),' +
        'reactions:rc_reactions(entry_id,user_id,emoji)';
    }
    async loadFeed() {
      const rows = await this.select('rc_entries?select=' + encodeURIComponent(this._entrySelect()) + '&status=eq.active&order=created_at.desc&limit=100');
      return (rows || []).map(mapEntryRow);
    }
    async loadMyEntries() {
      const me = await this.getMe();
      const targetUid = (me && me.userId) || this.uid;
      const rows = await this.select('rc_entries?select=' + encodeURIComponent(this._entrySelect()) + '&user_id=eq.' + targetUid + '&order=created_at.desc&limit=200');
      return (rows || []).map(mapEntryRow);
    }
    async submitEntry(f) {
      return this.rpc('rc_submit_entry', { p_title: f.title, p_author: f.author || '', p_cover_url: f.coverUrl || null, p_cover_color: f.coverColor || '#F2D3A7', p_sentence: f.sentence || '', p_review: f.review || '' });
    }
    async addComment(entryId, body) {
      const r = await this.rpc('rc_add_comment', { p_entry_id: entryId, p_body: body });
      return { id: r.id, entryId: r.entry_id, userId: r.user_id, body: r.body, pointsAwarded: r.points_awarded, createdAt: r.created_at, points: r.points, rewardedToday: r.rewarded_today, dailyMax: r.daily_max };
    }
    async toggleReaction(entryId, emoji) { const r = await this.rpc('rc_toggle_reaction', { p_entry_id: entryId, p_emoji: emoji }); return { entryId: entryId, emoji: emoji, active: !!r.active }; }
    async buyItem(itemId) { return mapProfile(await this.rpc('rc_buy_item', { p_item_id: itemId })); }
    async equip(slot, itemId) { return this.rpc('rc_equip', { p_slot: slot, p_item_id: itemId || null }); }
    async leaderboard(period, metric, teacherName) {
      const rows = await this.rpc('rc_leaderboard', { p_period: period || 'all', p_metric: metric || 'books', p_teacher: teacherName || null });
      return (rows || []).map(function (r) { return { rank: Number(r.rank), userId: r.user_id, nickname: r.nickname, level: r.level, teacherName: r.teacher_name || '', animal: r.animal, equipped: r.equipped || {}, books: Number(r.books), points: Number(r.points) }; });
    }
    async myRewards() {
      const rows = await this.rpc('rc_my_rewards', {});
      return (rows || []).map(function (r) { return { id: r.id, title: r.title, memo: r.memo || '', goalType: r.goal_type, goalValue: r.goal_value, current: r.current, achieved: !!r.achieved, claimedAt: r.claimed_at || null, createdAt: r.created_at }; });
    }
    async teacherLogin(name, code) { const r = await this.rpc('rc_teacher_login', { p_name: name, p_code: code }); return { ok: !!r.ok, name: r.name, isAdmin: !!r.is_admin, message: r.message || '' }; }
    async teacherDashboard(name, code) {
      const d = await this.rpc('rc_teacher_dashboard', { p_name: name, p_code: code });
      return {
        teacher: { name: d.teacher.name, isAdmin: !!d.teacher.is_admin },
        students: (d.students || []).map(function (s) { return { userId: s.user_id, nickname: s.nickname, level: s.level, teacherName: s.teacher_name || '', animal: s.animal, equipped: s.equipped || {}, points: s.points, earnedPoints: s.earned_points, books: Number(s.books), lastEntryAt: s.last_entry_at || null }; }),
        entries: (d.entries || []).map(function (e) { return { id: e.id, userId: e.user_id, title: e.book_title, author: e.book_author || '', coverUrl: e.cover_url || '', coverColor: e.cover_color, sentence: e.sentence || '', review: e.review, charCount: e.char_count, pointsAwarded: e.points_awarded, status: e.status, rejectReason: e.reject_reason || '', rejectedBy: e.rejected_by || '', rejectedAt: e.rejected_at || null, teacherComment: e.teacher_comment || '', teacherCommentBy: e.teacher_comment_by || '', teacherCommentAt: e.teacher_comment_at || null, createdAt: e.created_at, nickname: e.nickname, level: e.level, animal: e.animal, equipped: e.equipped || {}, teacherName: e.teacher_name || '', commentCount: Number(e.comment_count || 0), reactionCount: Number(e.reaction_count || 0) }; }),
        rewards: (d.rewards || []).map(function (r) { return { id: r.id, teacherName: r.teacher_name, goalType: r.goal_type, goalValue: r.goal_value, title: r.title, memo: r.memo || '', createdAt: r.created_at, updatedAt: r.updated_at, students: (r.students || []).map(function (s) { return { userId: s.user_id, nickname: s.nickname, level: s.level, animal: s.animal, equipped: s.equipped || {}, current: Number(s.current), claimedAt: s.claimed_at || null, claimedBy: s.claimed_by || '' }; }) }; }),
      };
    }
    async teacherComment(name, code, entryId, comment) { return this.rpc('rc_teacher_comment', { p_name: name, p_code: code, p_entry_id: entryId, p_comment: comment }); }
    async teacherApprove(name, code, entryId) { return this.rpc('rc_teacher_approve', { p_name: name, p_code: code, p_entry_id: entryId }); }
    async teacherReject(name, code, entryId, reason) { return this.rpc('rc_teacher_reject', { p_name: name, p_code: code, p_entry_id: entryId, p_reason: reason || '' }); }
    async teacherRestore(name, code, entryId) { return this.rpc('rc_teacher_restore', { p_name: name, p_code: code, p_entry_id: entryId }); }
    async teacherRewardSave(name, code, reward) { const r = await this.rpc('rc_teacher_reward_save', { p_name: name, p_code: code, p_reward_id: reward.id || null, p_goal_type: reward.goalType, p_goal_value: Number(reward.goalValue), p_title: reward.title, p_memo: reward.memo || '' }); return { id: r.id, teacherName: r.teacher_name, goalType: r.goal_type, goalValue: r.goal_value, title: r.title, memo: r.memo || '', createdAt: r.created_at, updatedAt: r.updated_at }; }
    async teacherRewardDelete(name, code, rewardId) { return this.rpc('rc_teacher_reward_delete', { p_name: name, p_code: code, p_reward_id: rewardId }); }
    async teacherRewardClaim(name, code, rewardId, userId, claimed) { return this.rpc('rc_teacher_reward_claim', { p_name: name, p_code: code, p_reward_id: rewardId, p_user_id: userId, p_claimed: !!claimed }); }
    async teacherAdd(name, code, newName, newCode, isAdmin) { return this.rpc('rc_teacher_add', { p_name: name, p_code: code, p_new_name: newName, p_new_code: newCode, p_is_admin: !!isAdmin }); }
    async teacherChangeCode(name, code, newCode) { return this.rpc('rc_teacher_change_code', { p_name: name, p_code: code, p_new_code: newCode }); }
    async teacherDeleteStudent(name, code, studentId) { return this.rpc('rc_teacher_delete_student', { p_name: name, p_code: code, p_student_id: studentId }); }
  }

  window.RC_STORE = {
    CONST: CONST,
    LocalStore: LocalStore,
    CloudStore: CloudStore,
    charCount: charCount,
    normText: normText,
    normTitle: normTitle,
    kstDayKey: kstDayKey,
    sha256Hex: sha256Hex,
    SUPABASE_URL: SUPABASE_URL,
    SUPABASE_ANON_KEY: SUPABASE_ANON_KEY,
  };
})();
