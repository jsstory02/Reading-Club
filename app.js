/* ==========================================================
   책갈피 — 우리 모임의 책장
   정적 웹앱 + Supabase(선택) / localStorage·IndexedDB 폴백
   ========================================================== */
'use strict';

/* ---------------- 0. 상수 ---------------- */
const CONFIG_KEY = 'rc_config_v1';
/* 배포용 기본 연결값: 링크만 열어도 바로 '여러 기기에서 함께' 모드로 열립니다.
   anon public key는 공개되어도 되는 키이고, 실제 접근 제어는 Supabase의 RLS 정책이 합니다.
   service_role 키는 절대 여기에 넣지 마세요. */
const DEFAULT_SUPABASE = {
  supabaseUrl: 'https://pchngvhkhegkixvaeggs.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBjaG5ndmhraGVna2l4dmFlZ2dzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDE4NjUsImV4cCI6MjExMTkxNzg2NX0.ErqMTE414HYN36pnVH6I6EDFchBHIH5TLjE5241rMaU',
};
const DB_KEY = 'rc_db_v1';
const MYROOMS_KEY = 'rc_myrooms_v1';
const UID_KEY = 'rc_uid_v1';
const NICK_KEY = 'rc_nick_v1';
const BUCKET = 'reading-club-media';

const REACTIONS = [
  { e: '❤️', label: '좋아요' },
  { e: '👏', label: '박수' },
  { e: '✨', label: '울림' },
];
const COVER_COLORS = ['#22304F', '#2F4A3E', '#6E2E35', '#B4813A', '#4B3556', '#2B5A5E', '#9A4B2E', '#33302C', '#53687F', '#5E6242'];
const EMOJIS = ['📚', '📖', '🕯️', '🌿', '☕', '🪶', '🌙', '✒️', '🧸', '🍂', '🕊️', '🫖'];
const AVATAR_COLORS = ['#324A76', '#3C5B48', '#8C4A3C', '#6B4E7A', '#2B5A5E', '#8A6A2F', '#4A5A7A', '#7A3E52'];

const AUDIO_TYPES = ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];

/* ---------------- 1. 작은 도구들 ---------------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function avatarColor(name) {
  let h = 0;
  for (const ch of String(name || '?')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function initialOf(name) { return String(name || '?').trim().slice(0, 1) || '?'; }
function pad2(n) { return String(n).padStart(2, '0'); }

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseDateOnly(v) {
  if (!v) return null;
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function fmtDate(v) {
  const d = typeof v === 'string' ? parseDateOnly(v) : v;
  if (!d || isNaN(d.getTime())) return '';
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}
function timeAgo(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  const diff = Date.now() - t;
  if (diff < 60 * 1000) return '방금';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}시간 전`;
  if (diff < 48 * 60 * 60 * 1000) return '어제';
  return fmtDate(new Date(t));
}
function fmtDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
}
function debounce(fn, ms) {
  let t;
  return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms); };
}
function fv(form, name) {
  const el = form.elements.namedItem(name);
  return el ? String(el.value == null ? '' : el.value).trim() : '';
}
function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

/* ---------------- 2. IndexedDB (로컬 모드의 사진·녹음 보관) ---------------- */
const IDB = {
  _p: null,
  open() {
    if (this._p) return this._p;
    this._p = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('이 브라우저에서는 사진·녹음 저장소를 쓸 수 없어요.')); return; }
      const req = indexedDB.open('rc_blobs_v1', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('저장소를 열 수 없어요.'));
    });
    return this._p;
  },
  async put(key, blob) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
  async get(key) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readonly');
      const r = tx.objectStore('blobs').get(key);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    });
  },
  async del(key) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
};

/* ---------------- 3. 이미지 줄이기 ---------------- */
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('사진을 읽지 못했어요. 다른 사진으로 시도해 주세요.'));
    img.src = url;
  });
}
async function compressImage(file, maxSide, quality) {
  maxSide = maxSide || 1600;
  quality = quality || 0.86;
  if (!file.type || !file.type.startsWith('image/')) throw new Error('사진 파일이 아니에요.');
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const w0 = img.naturalWidth || img.width;
    const h0 = img.naturalHeight || img.height;
    if (!w0 || !h0) return file;
    const scale = Math.min(1, maxSide / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return blob || file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('사진을 변환하지 못했어요.'));
    fr.readAsDataURL(blob);
  });
}
function dataURLToBlob(dataUrl) {
  const [head, body] = String(dataUrl).split(',');
  const mime = (head.match(/data:([^;]+)/) || [, 'image/jpeg'])[1];
  const bin = atob(body || '');
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

/* ---------------- 4. 로컬 저장소 (기본 모드) ---------------- */
class LocalStore {
  constructor() {
    this.mode = 'local';
    this._db = null;
    this._raw = null;
    this.uid = '';
    this._urls = new Map();
  }
  get userId() { return this.uid; }

  /** 다른 탭이 먼저 저장했으면 그 내용을 다시 읽어 옵니다. */
  _sync() {
    let raw = '';
    try { raw = localStorage.getItem(DB_KEY) || ''; } catch (e) { return; }
    if (raw === this._raw) return;
    this._raw = raw;
    this._db = this._read();
  }
  get db() { this._sync(); return this._db; }
  set db(v) { this._db = v; }

  async init() {
    this.uid = localStorage.getItem(UID_KEY) || '';
    if (!this.uid) { this.uid = 'u_' + uuid(); localStorage.setItem(UID_KEY, this.uid); }
    this._raw = localStorage.getItem(DB_KEY) || '';
    this._db = this._read();
  }
  _read() {
    const empty = { rooms: [], members: [], books: [], entries: [], reactions: [], media: [] };
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) return empty;
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.rooms)) return empty;
      return {
        rooms: d.rooms,
        members: d.members || [],
        books: d.books || [],
        entries: d.entries || [],
        reactions: d.reactions || [],
        media: d.media || [],
      };
    } catch (e) {
      console.warn('[책갈피] 저장 데이터를 읽지 못했습니다', e);
      return empty;
    }
  }
  _save() {
    try {
      const raw = JSON.stringify(this._db);
      localStorage.setItem(DB_KEY, raw);
      this._raw = raw;
    } catch (e) {
      throw new Error('이 기기의 저장 공간이 가득 찼어요. 큰 사진을 지우거나 내보낸 뒤 다시 시도해 주세요.');
    }
  }
  _publicRoom(r) {
    return { id: r.id, name: r.name, description: r.description || '', emoji: r.emoji || '📚', inviteCode: r.inviteCode, leaderName: r.leaderName || '', createdAt: r.createdAt, hasPin: !!r.pin };
  }
  _myList() {
    try { const v = JSON.parse(localStorage.getItem(MYROOMS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  }
  _remember(roomId, nickname) {
    const list = this._myList().filter((x) => x.id !== roomId);
    list.unshift({ id: roomId, nickname, at: Date.now() });
    localStorage.setItem(MYROOMS_KEY, JSON.stringify(list));
  }
  _forget(roomId) {
    localStorage.setItem(MYROOMS_KEY, JSON.stringify(this._myList().filter((x) => x.id !== roomId)));
  }
  _uniqueCode() {
    for (let i = 0; i < 40; i++) {
      const c = makeCode();
      if (!this.db.rooms.some((r) => r.inviteCode === c)) return c;
    }
    return makeCode() + Date.now().toString(36).slice(-2).toUpperCase();
  }
  _member(roomId) {
    return this.db.members.find((m) => m.roomId === roomId && m.userId === this.uid) || null;
  }
  _nicknameFor(roomId) {
    const m = this._member(roomId);
    return m ? m.nickname : '친구';
  }

  async myRooms() {
    const out = [];
    for (const item of this._myList()) {
      const room = this.db.rooms.find((r) => r.id === item.id);
      if (!room) continue;
      const me = this._member(room.id);
      if (!me) continue;
      out.push({
        id: room.id,
        name: room.name,
        emoji: room.emoji || '📚',
        role: me.role,
        nickname: me.nickname,
        memberCount: this.db.members.filter((m) => m.roomId === room.id).length,
        bookCount: this.db.books.filter((b) => b.roomId === room.id).length,
      });
    }
    return out;
  }

  async createRoom({ name, description, emoji, nickname, pin }) {
    const now = new Date().toISOString();
    const room = {
      id: uuid(), name: name.trim(), description: (description || '').trim(),
      emoji: emoji || '📚', inviteCode: this._uniqueCode(), pin: (pin || '').trim(),
      leaderName: nickname, createdAt: now,
    };
    this.db.rooms.push(room);
    this.db.members.push({ id: uuid(), roomId: room.id, userId: this.uid, nickname, role: 'leader', joinedAt: now });
    this._remember(room.id, nickname);
    this._save();
    return this._publicRoom(room);
  }

  async peekRoom(code) {
    const room = this.db.rooms.find((r) => r.inviteCode === String(code || '').trim().toUpperCase());
    if (!room) return null;
    return { id: room.id, name: room.name, emoji: room.emoji || '📚', hasPin: !!room.pin };
  }

  async joinRoom({ code, nickname, pin }) {
    const room = this.db.rooms.find((r) => r.inviteCode === String(code || '').trim().toUpperCase());
    if (!room) throw new Error('초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.');
    if (room.pin && String(pin || '').trim() !== room.pin) throw new Error('PIN이 맞지 않아요. 모임장에게 확인해 주세요.');
    const name = (nickname || '').trim() || '친구';
    const existing = this._member(room.id);
    if (existing) existing.nickname = name;
    else this.db.members.push({ id: uuid(), roomId: room.id, userId: this.uid, nickname: name, role: 'member', joinedAt: new Date().toISOString() });
    this._remember(room.id, name);
    this._save();
    return this._publicRoom(room);
  }

  async getRoom(roomId) {
    const room = this.db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('모임을 찾을 수 없어요. 초대 링크를 다시 확인해 주세요.');
    const me = this._member(roomId);
    if (!me) throw new Error('이 모임에 아직 들어오지 않았어요. 초대 링크로 참여해 주세요.');
    return Object.assign(this._publicRoom(room), { myNickname: me.nickname, myRole: me.role });
  }

  async updateRoom(roomId, patch) {
    const room = this.db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('모임을 찾을 수 없어요.');
    if (patch.name != null) room.name = String(patch.name).trim() || room.name;
    if (patch.emoji != null) room.emoji = patch.emoji;
    if (patch.description != null) room.description = patch.description;
    this._save();
    return this._publicRoom(room);
  }

  async renameMe(roomId, nickname) {
    const me = this._member(roomId);
    if (!me) throw new Error('이 모임의 멤버가 아니에요.');
    me.nickname = String(nickname || '').trim() || me.nickname;
    this._remember(roomId, me.nickname);
    this._save();
    return me.nickname;
  }

  async regenerateCode(roomId) {
    const room = this.db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('모임을 찾을 수 없어요.');
    room.inviteCode = this._uniqueCode();
    this._save();
    return room.inviteCode;
  }

  async leaveRoom(roomId) {
    this.db.members = this.db.members.filter((m) => !(m.roomId === roomId && m.userId === this.uid));
    this._forget(roomId);
    this._save();
  }

  async listMembers(roomId) {
    return this.db.members
      .filter((m) => m.roomId === roomId)
      .sort((a, b) => (a.role === 'leader' ? -1 : 0) - (b.role === 'leader' ? -1 : 0) || String(a.joinedAt).localeCompare(String(b.joinedAt)))
      .map((m) => ({ id: m.id, userId: m.userId, nickname: m.nickname, role: m.role, joinedAt: m.joinedAt, isMe: m.userId === this.uid }));
  }

  async listBooks(roomId) {
    return this.db.books
      .filter((b) => b.roomId === roomId)
      .sort((a, b) => {
        const da = a.meetingDate || String(a.createdAt).slice(0, 10);
        const db = b.meetingDate || String(b.createdAt).slice(0, 10);
        return String(db).localeCompare(String(da));
      })
      .map((b) => Object.assign({}, b));
  }

  async addBook(roomId, data) {
    const book = {
      id: uuid(), roomId,
      title: String(data.title || '').trim(),
      author: String(data.author || '').trim(),
      coverColor: data.coverColor || COVER_COLORS[0],
      coverUrl: data.coverUrl || '',
      sessionNo: data.sessionNo === '' || data.sessionNo == null ? null : Number(data.sessionNo),
      meetingDate: data.meetingDate || '',
      note: data.note || '',
      createdAt: new Date().toISOString(),
      createdBy: this.uid,
    };
    this.db.books.push(book);
    this._save();
    return Object.assign({}, book);
  }

  async updateBook(bookId, data) {
    const book = this.db.books.find((b) => b.id === bookId);
    if (!book) throw new Error('책을 찾을 수 없어요.');
    Object.assign(book, {
      title: data.title != null ? String(data.title).trim() : book.title,
      author: data.author != null ? String(data.author).trim() : book.author,
      coverColor: data.coverColor || book.coverColor,
      coverUrl: data.coverUrl != null ? data.coverUrl : book.coverUrl,
      sessionNo: data.sessionNo === '' || data.sessionNo == null ? book.sessionNo : Number(data.sessionNo),
      meetingDate: data.meetingDate != null ? data.meetingDate : book.meetingDate,
      note: data.note != null ? data.note : book.note,
    });
    this._save();
    return Object.assign({}, book);
  }

  async deleteBook(bookId) {
    const media = this.db.media.filter((m) => m.bookId === bookId);
    for (const m of media) await this._dropBlob(m);
    const entryIds = this.db.entries.filter((e) => e.bookId === bookId).map((e) => e.id);
    this.db.entries = this.db.entries.filter((e) => e.bookId !== bookId);
    this.db.reactions = this.db.reactions.filter((r) => !entryIds.includes(r.entryId));
    this.db.media = this.db.media.filter((m) => m.bookId !== bookId);
    this.db.books = this.db.books.filter((b) => b.id !== bookId);
    this._save();
  }

  async listEntries(roomId) {
    return this.db.entries
      .filter((e) => e.roomId === roomId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((e) => Object.assign({}, e));
  }

  async addEntry({ roomId, bookId, sentence, thought, page }) {
    const entry = {
      id: uuid(), roomId, bookId, userId: this.uid,
      nickname: this._nicknameFor(roomId),
      sentence: String(sentence || '').trim(),
      thought: String(thought || '').trim(),
      page: String(page || '').trim(),
      createdAt: new Date().toISOString(),
    };
    this.db.entries.push(entry);
    this._save();
    return entry;
  }

  async deleteEntry(entryId) {
    this.db.entries = this.db.entries.filter((e) => e.id !== entryId);
    this.db.reactions = this.db.reactions.filter((r) => r.entryId !== entryId);
    this._save();
  }

  async listReactions(roomId) {
    return this.db.reactions.filter((r) => r.roomId === roomId).map((r) => Object.assign({}, r));
  }

  async toggleReaction(entryId, emoji) {
    const entry = this.db.entries.find((e) => e.id === entryId);
    if (!entry) throw new Error('기록을 찾을 수 없어요.');
    const idx = this.db.reactions.findIndex((r) => r.entryId === entryId && r.userId === this.uid && r.emoji === emoji);
    if (idx >= 0) this.db.reactions.splice(idx, 1);
    else this.db.reactions.push({ id: uuid(), roomId: entry.roomId, entryId, userId: this.uid, emoji, nickname: this._nicknameFor(entry.roomId) });
    this._save();
    return idx < 0;
  }

  async listMedia(roomId) {
    const rows = this.db.media.filter((m) => m.roomId === roomId);
    const out = [];
    for (const m of rows) {
      let url = this._urls.get(m.id);
      if (!url) {
        try {
          const blob = await IDB.get(m.path);
          if (!blob) continue;
          url = URL.createObjectURL(blob);
          this._urls.set(m.id, url);
        } catch (e) { continue; }
      }
      out.push(Object.assign({}, m, { url }));
    }
    out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return out;
  }

  async addMedia({ roomId, bookId, kind, blob, caption, durationSec }) {
    const id = uuid();
    await IDB.put(id, blob);
    const rec = {
      id, roomId, bookId, kind,
      path: id,
      url: URL.createObjectURL(blob),
      caption: String(caption || '').trim(),
      durationSec: durationSec || null,
      nickname: this._nicknameFor(roomId),
      userId: this.uid,
      createdAt: new Date().toISOString(),
    };
    this._urls.set(id, rec.url);
    this.db.media.push({ id, roomId, bookId, kind, path: id, caption: rec.caption, durationSec: rec.durationSec, nickname: rec.nickname, userId: rec.userId, createdAt: rec.createdAt });
    try { this._save(); } catch (e) { await IDB.del(id); throw e; }
    return Object.assign({}, rec);
  }

  async _dropBlob(m) {
    try { await IDB.del(m.path); } catch (e) { /* 이미 없으면 넘어감 */ }
    const url = this._urls.get(m.id);
    if (url) { URL.revokeObjectURL(url); this._urls.delete(m.id); }
  }

  async deleteMedia(mediaId) {
    const m = this.db.media.find((x) => x.id === mediaId);
    if (!m) return;
    await this._dropBlob(m);
    this.db.media = this.db.media.filter((x) => x.id !== mediaId);
    this._save();
  }

  async uploadCover(roomId, file) {
    const small = await compressImage(file, 700, 0.8);
    return blobToDataURL(small);
  }

  async exportData() {
    const urls = [];
    for (const m of this.db.media) {
      try {
        const blob = await IDB.get(m.path);
        if (!blob) continue;
        urls.push({ id: m.id, kind: m.kind, type: blob.type, data: await blobToDataURL(blob) });
      } catch (e) { /* 건너뜀 */ }
    }
    return { app: '책갈피', exportedAt: new Date().toISOString(), mode: 'local', data: this.db, files: urls };
  }

  async resetAll() {
    for (const m of this.db.media) await this._dropBlob(m);
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(MYROOMS_KEY);
    this._db = { rooms: [], members: [], books: [], entries: [], reactions: [], media: [] };
    this._raw = '';
  }

  subscribe() { /* 로컬 모드는 storage 이벤트로 처리 */ }
  unsubscribe() {}
}

/* ---------------- 5. Supabase 연결 모드 ---------------- */
function mapRoom(r) {
  return { id: r.id, name: r.name, description: r.description || '', emoji: r.emoji || '📚', inviteCode: r.invite_code, leaderName: r.leader_name || '', createdAt: r.created_at };
}
function mapBook(b) {
  return {
    id: b.id, roomId: b.room_id, title: b.title, author: b.author || '',
    coverColor: b.cover_color || COVER_COLORS[0], coverUrl: b.cover_url || '',
    sessionNo: b.session_no, meetingDate: b.meeting_date || '', note: b.note || '',
    createdAt: b.created_at, createdBy: b.created_by,
  };
}
function mapEntry(e) {
  return {
    id: e.id, roomId: e.room_id, bookId: e.book_id, userId: e.user_id, nickname: e.nickname,
    sentence: e.sentence, thought: e.thought || '', page: e.page || '', createdAt: e.created_at,
  };
}
function mapReaction(r) {
  return { id: r.id, roomId: r.room_id, entryId: r.entry_id, userId: r.user_id, emoji: r.emoji, nickname: r.nickname };
}
function mapMedia(m) {
  return {
    id: m.id, roomId: m.room_id, bookId: m.book_id, kind: m.kind, url: m.url,
    path: m.storage_path, caption: m.caption || '', durationSec: m.duration_sec,
    nickname: m.nickname, userId: m.user_id, createdAt: m.created_at,
  };
}
function extFor(blob) {
  const t = String((blob && blob.type) || '');
  if (t.includes('mp4')) return 'm4a';
  if (t.includes('webm')) return 'webm';
  if (t.includes('ogg')) return 'ogg';
  if (t.includes('png')) return 'png';
  if (t.includes('webp')) return 'webp';
  return 'jpg';
}

class SupabaseStore {
  constructor(client) {
    this.sb = client;
    this.mode = 'cloud';
    this.uid = '';
    this._channel = null;
  }
  get userId() { return this.uid; }

  async init() {
    let session = null;
    const got = await this.sb.auth.getSession();
    session = got && got.data ? got.data.session : null;
    if (!session) {
      const { data, error } = await this.sb.auth.signInAnonymously();
      if (error) throw new Error('Supabase 익명 로그인을 켜 주세요. (Authentication → Sign In / Providers → Anonymous sign-ins)\n' + error.message);
      session = data.session;
    }
    if (!session || !session.user) throw new Error('Supabase 로그인에 실패했어요.');
    this.uid = session.user.id;
  }

  async myRooms() {
    const { data, error } = await this.sb
      .from('members')
      .select('room_id,nickname,role,joined_at,rooms(id,name,emoji,invite_code)')
      .eq('user_id', this.uid)
      .order('joined_at', { ascending: false });
    if (error) throw error;
    return (data || []).filter((m) => m.rooms).map((m) => ({
      id: m.rooms.id, name: m.rooms.name, emoji: m.rooms.emoji || '📚',
      role: m.role, nickname: m.nickname, memberCount: null, bookCount: null,
    }));
  }

  async createRoom({ name, description, emoji, nickname, pin }) {
    const { data, error } = await this.sb.rpc('create_room', {
      p_name: name.trim(), p_description: (description || '').trim(),
      p_emoji: emoji || '📚', p_nickname: nickname, p_pin: (pin || '').trim() || null,
    });
    if (error) throw new Error(friendly(error.message));
    const row = Array.isArray(data) ? data[0] : data;
    return mapRoom(row);
  }

  async peekRoom(code) {
    const { data, error } = await this.sb.rpc('peek_room', { p_code: String(code || '').trim().toUpperCase() });
    if (error) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return { id: row.id, name: row.name, emoji: row.emoji || '📚', hasPin: !!row.has_pin };
  }

  async joinRoom({ code, nickname, pin }) {
    const { data, error } = await this.sb.rpc('join_room', {
      p_code: String(code || '').trim().toUpperCase(), p_nickname: nickname, p_pin: (pin || '').trim() || null,
    });
    if (error) throw new Error(friendly(error.message));
    const row = Array.isArray(data) ? data[0] : data;
    return mapRoom(row);
  }

  async getRoom(roomId) {
    const { data, error } = await this.sb
      .from('rooms')
      .select('id,name,description,emoji,invite_code,leader_name,created_at')
      .eq('id', roomId).maybeSingle();
    if (error) throw new Error(friendly(error.message));
    if (!data) throw new Error('모임을 찾을 수 없어요. 초대 링크를 다시 확인해 주세요.');
    const members = await this.listMembers(roomId);
    const me = members.find((m) => m.isMe);
    if (!me) throw new Error('이 모임에 아직 들어오지 않았어요. 초대 링크로 참여해 주세요.');
    return Object.assign(mapRoom(data), { myNickname: me.nickname, myRole: me.role });
  }

  async updateRoom(roomId, patch) {
    const row = {};
    if (patch.name != null) row.name = String(patch.name).trim();
    if (patch.emoji != null) row.emoji = patch.emoji;
    if (patch.description != null) row.description = patch.description;
    const { data, error } = await this.sb.from('rooms').update(row).eq('id', roomId)
      .select('id,name,description,emoji,invite_code,leader_name,created_at').maybeSingle();
    if (error) throw new Error(friendly(error.message));
    return mapRoom(data);
  }

  async renameMe(roomId, nickname) {
    const { data, error } = await this.sb.from('members').update({ nickname }).eq('room_id', roomId).eq('user_id', this.uid)
      .select('nickname').maybeSingle();
    if (error) throw new Error(friendly(error.message));
    return data ? data.nickname : nickname;
  }

  async regenerateCode(roomId) {
    const { data, error } = await this.sb.rpc('regenerate_code', { p_room: roomId });
    if (error) throw new Error(friendly(error.message));
    return data;
  }

  async leaveRoom(roomId) {
    const { error } = await this.sb.from('members').delete().eq('room_id', roomId).eq('user_id', this.uid);
    if (error) throw new Error(friendly(error.message));
  }

  async listMembers(roomId) {
    const { data, error } = await this.sb.from('members')
      .select('id,user_id,nickname,role,joined_at').eq('room_id', roomId).order('joined_at', { ascending: true });
    if (error) throw new Error(friendly(error.message));
    return (data || []).map((m) => ({
      id: m.id, userId: m.user_id, nickname: m.nickname, role: m.role,
      joinedAt: m.joined_at, isMe: m.user_id === this.uid,
    })).sort((a, b) => (a.role === 'leader' ? -1 : 0) - (b.role === 'leader' ? -1 : 0));
  }

  async listBooks(roomId) {
    const { data, error } = await this.sb.from('books')
      .select('*').eq('room_id', roomId)
      .order('meeting_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
    if (error) throw new Error(friendly(error.message));
    return (data || []).map(mapBook);
  }

  async addBook(roomId, data) {
    const row = {
      room_id: roomId, title: String(data.title || '').trim(), author: String(data.author || '').trim(),
      cover_color: data.coverColor || COVER_COLORS[0], cover_url: data.coverUrl || null,
      session_no: data.sessionNo === '' || data.sessionNo == null ? null : Number(data.sessionNo),
      meeting_date: data.meetingDate || null, note: data.note || '', created_by: this.uid,
    };
    const { data: out, error } = await this.sb.from('books').insert(row).select().single();
    if (error) throw new Error(friendly(error.message));
    return mapBook(out);
  }

  async updateBook(bookId, data) {
    const row = {};
    if (data.title != null) row.title = String(data.title).trim();
    if (data.author != null) row.author = String(data.author).trim();
    if (data.coverColor) row.cover_color = data.coverColor;
    if (data.coverUrl != null) row.cover_url = data.coverUrl || null;
    if (data.sessionNo !== undefined) row.session_no = data.sessionNo === '' || data.sessionNo == null ? null : Number(data.sessionNo);
    if (data.meetingDate != null) row.meeting_date = data.meetingDate || null;
    if (data.note != null) row.note = data.note;
    const { data: out, error } = await this.sb.from('books').update(row).eq('id', bookId).select().single();
    if (error) throw new Error(friendly(error.message));
    return mapBook(out);
  }

  async deleteBook(bookId) {
    const { data: files } = await this.sb.from('media').select('storage_path').eq('book_id', bookId);
    const { error } = await this.sb.from('books').delete().eq('id', bookId);
    if (error) throw new Error(friendly(error.message));
    const paths = (files || []).map((f) => f.storage_path).filter(Boolean);
    if (paths.length) { try { await this.sb.storage.from(BUCKET).remove(paths); } catch (e) { /* 파일은 남아도 무방 */ } }
  }

  async listEntries(roomId) {
    const { data, error } = await this.sb.from('entries')
      .select('*').eq('room_id', roomId).order('created_at', { ascending: false });
    if (error) throw new Error(friendly(error.message));
    return (data || []).map(mapEntry);
  }

  async addEntry({ roomId, bookId, sentence, thought, page }) {
    const nickname = await this._nickname(roomId);
    const { data, error } = await this.sb.from('entries').insert({
      room_id: roomId, book_id: bookId, user_id: this.uid, nickname,
      sentence: String(sentence || '').trim(), thought: String(thought || '').trim(), page: String(page || '').trim() || null,
    }).select().single();
    if (error) throw new Error(friendly(error.message));
    return mapEntry(data);
  }

  async deleteEntry(entryId) {
    const { error } = await this.sb.from('entries').delete().eq('id', entryId);
    if (error) throw new Error(friendly(error.message));
  }

  async listReactions(roomId) {
    const { data, error } = await this.sb.from('reactions').select('*').eq('room_id', roomId);
    if (error) throw new Error(friendly(error.message));
    return (data || []).map(mapReaction);
  }

  async toggleReaction(entryId, emoji) {
    const { data: existing } = await this.sb.from('reactions')
      .select('id').eq('entry_id', entryId).eq('user_id', this.uid).eq('emoji', emoji).maybeSingle();
    if (existing) {
      const { error } = await this.sb.from('reactions').delete().eq('id', existing.id);
      if (error) throw new Error(friendly(error.message));
      return false;
    }
    const { data: entry } = await this.sb.from('entries').select('room_id').eq('id', entryId).maybeSingle();
    if (!entry) throw new Error('기록을 찾을 수 없어요.');
    const { error } = await this.sb.from('reactions').insert({
      entry_id: entryId, room_id: entry.room_id, user_id: this.uid, emoji, nickname: await this._nickname(entry.room_id),
    });
    if (error) throw new Error(friendly(error.message));
    return true;
  }

  async listMedia(roomId) {
    const { data, error } = await this.sb.from('media')
      .select('*').eq('room_id', roomId).order('created_at', { ascending: false });
    if (error) throw new Error(friendly(error.message));
    return (data || []).map(mapMedia);
  }

  async addMedia({ roomId, bookId, kind, blob, caption, durationSec }) {
    const path = `${roomId}/${kind}/${uuid()}.${extFor(blob)}`;
    const up = await this.sb.storage.from(BUCKET).upload(path, blob, {
      contentType: blob.type || 'application/octet-stream', cacheControl: '3600', upsert: false,
    });
    if (up.error) throw new Error(friendly('파일을 올리지 못했어요: ' + up.error.message));
    const pub = this.sb.storage.from(BUCKET).getPublicUrl(path);
    const { data, error } = await this.sb.from('media').insert({
      room_id: roomId, book_id: bookId, kind, storage_path: path, url: pub.data.publicUrl,
      caption: String(caption || '').trim(), duration_sec: durationSec || null,
      nickname: await this._nickname(roomId), user_id: this.uid,
    }).select().single();
    if (error) { try { await this.sb.storage.from(BUCKET).remove([path]); } catch (e) {} throw new Error(friendly(error.message)); }
    return mapMedia(data);
  }

  async deleteMedia(mediaId) {
    const { data } = await this.sb.from('media').select('storage_path').eq('id', mediaId).maybeSingle();
    const { error } = await this.sb.from('media').delete().eq('id', mediaId);
    if (error) throw new Error(friendly(error.message));
    if (data && data.storage_path) { try { await this.sb.storage.from(BUCKET).remove([data.storage_path]); } catch (e) {} }
  }

  async uploadCover(roomId, file) {
    const small = await compressImage(file, 700, 0.82);
    const path = `${roomId}/covers/${uuid()}.jpg`;
    const up = await this.sb.storage.from(BUCKET).upload(path, small, { contentType: small.type || 'image/jpeg', cacheControl: '3600' });
    if (up.error) throw new Error(friendly('표지 사진을 올리지 못했어요: ' + up.error.message));
    return this.sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async _nickname(roomId) {
    const { data } = await this.sb.from('members').select('nickname').eq('room_id', roomId).eq('user_id', this.uid).maybeSingle();
    return data ? data.nickname : '친구';
  }

  async exportData() {
    const rooms = {};
    const [{ data: r }, { data: b }, { data: e }, { data: x }, { data: m }] = await Promise.all([
      this.sb.from('rooms').select('*'),
      this.sb.from('books').select('*'),
      this.sb.from('entries').select('*'),
      this.sb.from('reactions').select('*'),
      this.sb.from('media').select('*'),
    ]);
    rooms.rooms = r || []; rooms.books = b || []; rooms.entries = e || []; rooms.reactions = x || []; rooms.media = m || [];
    return { app: '책갈피', exportedAt: new Date().toISOString(), mode: 'cloud', data: rooms };
  }

  async resetAll() { throw new Error('클라우드 데이터는 Supabase 대시보드에서 지워 주세요.'); }

  subscribe(roomId, onChange) {
    this.unsubscribe();
    try {
      const ch = this.sb.channel('room-' + roomId);
      ['entries', 'reactions', 'media', 'books'].forEach((table) => {
        ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `room_id=eq.${roomId}` }, onChange);
      });
      ch.subscribe();
      this._channel = ch;
    } catch (e) { console.warn('[책갈피] 실시간 연결 실패', e); }
  }
  unsubscribe() {
    if (this._channel) { try { this.sb.removeChannel(this._channel); } catch (e) {} this._channel = null; }
  }
}

function friendly(msg) {
  const m = String(msg || '');
  if (/Bucket not found|bucket.*not found/i.test(m)) return '사진·녹음 저장소(reading-club-media 버킷)가 아직 Supabase에 없어요. 모임장이 Storage 버킷을 만들면 바로 올릴 수 있습니다.';
  if (/duplicate key/i.test(m)) return '이미 있는 값이에요. 다시 시도해 주세요.';
  if (/row-level security|violates row-level/i.test(m)) return '권한이 없어요. 모임 초대 링크로 다시 참여해 주세요.';
  if (/Failed to fetch|NetworkError/i.test(m)) return '인터넷 연결을 확인해 주세요.';
  return m || '알 수 없는 오류가 생겼어요.';
}

/* ---------------- 6. 저장소 선택 ---------------- */
function loadConfig() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') || {}; } catch (e) { saved = {}; }
  // 사용자가 직접 '로컬로 되돌리기'를 누른 경우에만 기기 저장 모드로 엽니다.
  if (saved.localOnly) return { supabaseUrl: '', supabaseAnonKey: '' };
  return {
    supabaseUrl: String(saved.supabaseUrl || '').trim() || DEFAULT_SUPABASE.supabaseUrl,
    supabaseAnonKey: String(saved.supabaseAnonKey || '').trim() || DEFAULT_SUPABASE.supabaseAnonKey,
  };
}
function saveConfig(cfg) {
  const next = {
    supabaseUrl: String(cfg.supabaseUrl || '').trim(),
    supabaseAnonKey: String(cfg.supabaseAnonKey || '').trim(),
  };
  if (cfg.localOnly) next.localOnly = true;
  localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
}

const S = {
  store: null,
  mode: 'local',
  config: loadConfig(),
  view: 'home',
  myRooms: [],
  room: null,
  roomId: '',
  books: [],
  bookId: '',
  entries: [],
  reactions: [],
  media: [],
  members: [],
  joinCode: '',
  joinPreview: null,
  tab: 'shelf',
  pendingInvite: null,
  busy: false,
  cloudWarning: '',
  entryDraft: null,
};

async function initStore() {
  const cfg = S.config;
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      const client = mod.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      });
      const store = new SupabaseStore(client);
      await store.init();
      S.store = store;
      S.mode = 'cloud';
      return;
    } catch (err) {
      console.warn('[책갈피] Supabase 연결 실패, 로컬 모드로 엽니다', err);
      S.cloudWarning = (err && err.message) ? err.message.split('\n')[0] : 'Supabase에 연결하지 못했어요.';
    }
  }
  const local = new LocalStore();
  await local.init();
  S.store = local;
  S.mode = 'local';
}

function updateModeChip() {
  const chip = $('#mode-chip');
  if (!chip) return;
  chip.hidden = false;
  if (S.mode === 'cloud') {
    chip.className = 'mode-chip cloud';
    chip.textContent = '동기화 중';
    chip.title = 'Supabase에 연결되어 여러 기기에서 함께 볼 수 있어요.';
  } else {
    chip.className = 'mode-chip';
    chip.textContent = '이 기기에 저장';
    chip.title = '지금은 이 브라우저에만 기록이 저장됩니다. 설정에서 Supabase를 연결하면 여러 기기에서 함께 볼 수 있어요.';
  }
}

/* ---------------- 7. 화면 틀 ---------------- */
function heroArt() {
  return `<svg viewBox="0 0 240 190" fill="none" aria-hidden="true">
    <ellipse cx="120" cy="172" rx="88" ry="9" fill="#22304F" opacity=".08"/>
    <path d="M120 66c-14-9-34-13-52-13-6 0-9 2-9 7v84c0 4 3 6 9 6 18 0 38 4 52 13" stroke="#22304F" stroke-width="2.4" fill="#FFFDF7" stroke-linejoin="round"/>
    <path d="M120 66c14-9 34-13 52-13 6 0 9 2 9 7v84c0 4-3 6-9 6-18 0-38 4-52 13" stroke="#22304F" stroke-width="2.4" fill="#FFFDF7" stroke-linejoin="round"/>
    <path d="M120 66v97" stroke="#22304F" stroke-width="2.2"/>
    <path d="M78 82c11 0 25 2 34 7M78 98c11 0 25 2 34 7M78 114c11 0 25 2 34 7" stroke="#D9B776" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M162 82c-11 0-25 2-34 7M162 98c-11 0-25 2-34 7M162 114c-11 0-25 2-34 7" stroke="#D9B776" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>
    <path d="M148 20h24v58l-12-10-12 10z" fill="#D9B776" stroke="#B4883C" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M44 66c0-14 8-24 21-27" stroke="#3C5B48" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M53 57c-6-4-9-9-9-16 8 1 13 6 15 12" fill="#3C5B48" opacity=".5"/>
    <path d="M61 45c1-7 5-11 12-13 1 7-3 13-8 15" fill="#3C5B48" opacity=".35"/>
  </svg>`;
}

function render() {
  const app = $('#app');
  if (!app) return;
  captureDrafts();
  if (S.view === 'join') app.innerHTML = viewJoin();
  else if (S.view === 'room') app.innerHTML = viewRoom();
  else if (S.view === 'book') app.innerHTML = viewBook();
  else app.innerHTML = viewLanding();
  restoreDrafts();
  if (S.view === 'room' && S.pendingInvite && S.room && S.pendingInvite.id === S.room.id) {
    const room = S.pendingInvite;
    S.pendingInvite = null;
    setTimeout(() => openInvite(room), 120);
  }
  updateModeChip();
}

function captureDrafts() {
  const form = document.querySelector('form[data-form="entry"]');
  if (form) {
    S.entryDraft = { bookId: S.bookId, sentence: fv(form, 'sentence'), thought: fv(form, 'thought'), page: fv(form, 'page') };
  }
}
function restoreDrafts() {
  const form = document.querySelector('form[data-form="entry"]');
  if (form && S.entryDraft && S.entryDraft.bookId === S.bookId) {
    const set = (name, v) => { const el = form.elements.namedItem(name); if (el && !el.value) el.value = v || ''; };
    set('sentence', S.entryDraft.sentence);
    set('thought', S.entryDraft.thought);
    set('page', S.entryDraft.page);
  }
}

/* ---------------- 8. 홈 ---------------- */
function viewLanding() {
  const rooms = S.myRooms;
  return `
  <section class="hero">
    <div>
      <span class="eyebrow">Reading Club Diary</span>
      <h1>함께 읽은 시간을<br><em>책갈피</em>처럼 남기는 곳</h1>
      <p>모임을 만들고 초대 링크를 보내면, 함께 읽은 책과 기억에 남은 한 문장, 소감, 사진과 목소리가 모임별 책장에 차곡차곡 쌓입니다.</p>
      <div class="hero-actions">
        <button class="btn btn-primary" type="button" data-action="open-create">새 모임 만들기</button>
        <button class="btn btn-ghost" type="button" data-action="open-join">초대 코드로 들어가기</button>
      </div>
    </div>
    <div class="hero-art">${heroArt()}</div>
  </section>

  <div class="section-head">
    <h2 class="h2">내 모임</h2>
    ${rooms.length ? `<span class="small muted">${rooms.length}곳</span>` : ''}
  </div>
  ${rooms.length
    ? `<div class="room-grid">${rooms.map(roomCard).join('')}</div>`
    : `<div class="empty">
         <div class="empty-art">📚</div>
         <h3>아직 모임이 없어요</h3>
         <p>첫 모임을 만들고 초대 링크를 단톡방에 보내 보세요. 친구들은 링크만 누르면 들어옵니다.</p>
         <button class="btn btn-primary" type="button" data-action="open-create">모임 만들기</button>
         ${S.mode === 'local' ? `<button class="btn btn-quiet btn-sm" type="button" data-action="create-sample" style="margin-top:8px">예시 모임으로 둘러보기</button>` : ''}
       </div>`}

  ${localLeftoverNotice()}
  <p class="note">${modeNote()}</p>
  `;
}

/** 클라우드 모드인데 이 기기에 예전(로컬) 모임이 남아 있으면 알려 줍니다. */
function localLeftoverNotice() {
  if (S.mode !== 'cloud') return '';
  let count = 0;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      count = d && Array.isArray(d.rooms) ? d.rooms.length : 0;
    }
  } catch (e) { return ''; }
  if (!count) return '';
  return `<div class="banner" style="margin-top:18px">
    <span>🗂️</span>
    <span>이 기기에만 저장돼 있던 모임이 <b>${count}개</b> 남아 있어요. 지금은 여러 기기에서 함께 쓰는 모드라 여기 보이지 않습니다.
    <button class="btn btn-sm btn-quiet" type="button" data-action="switch-local" style="padding:2px 6px;text-decoration:underline">그 모임들 보기</button></span>
  </div>`;
}

function roomCard(r) {
  const role = r.role === 'leader' ? '<span class="role-chip">모임장</span>' : '<span class="role-chip member">멤버</span>';
  const extra = [r.nickname ? esc(r.nickname) : '', r.bookCount ? `책 ${r.bookCount}권` : '', r.memberCount ? `${r.memberCount}명` : '']
    .filter(Boolean).join(' · ');
  return `<button class="room-card" type="button" data-action="open-room" data-id="${esc(r.id)}">
    <span class="room-emoji">${esc(r.emoji || '📚')}</span>
    <span class="room-body">
      <span class="room-name">${esc(r.name)}</span>
      <span class="room-sub">${role} ${extra}</span>
    </span>
    <span class="room-arrow">›</span>
  </button>`;
}

function modeNote() {
  if (S.mode === 'cloud') {
    return 'Supabase에 연결되어 있어요. 같은 초대 링크로 들어온 사람은 어느 기기에서든 같은 책장을 봅니다.';
  }
  if (S.cloudWarning) {
    return `Supabase 연결에 실패해 <b>이 기기에만 저장</b> 모드로 열었어요. (${esc(S.cloudWarning)}) 설정에서 키를 다시 확인해 주세요.`;
  }
  return '지금은 <b>이 기기에만 저장</b>되는 모드예요. 방 만들기·초대·책·한 문장·사진·녹음을 바로 써 볼 수 있고, 설정에서 Supabase를 연결하면 여러 기기에서 함께 쓰는 모임으로 바뀝니다.';
}

/* ---------------- 9. 초대 페이지 ---------------- */
function viewJoin() {
  const p = S.joinPreview;
  return `
  <section class="card card-pad" style="max-width:540px;margin:20px auto">
    <span class="eyebrow">Invitation</span>
    <h1 class="h2" style="font-size:26px;margin:10px 0 6px">${p ? esc(p.name) + '에 초대되었어요' : '모임에 들어가기'}</h1>
    <p class="muted small" style="margin:0 0 18px">
      ${p ? `${esc(p.emoji || '📚')} 초대 코드 <b>${esc(S.joinCode)}</b>${p.hasPin ? ' · PIN이 필요한 모임이에요' : ''}`
          : `초대 코드 <b>${esc(S.joinCode)}</b> — 이 기기에서는 아직 모임을 찾지 못했어요.<br>코드를 다시 확인하거나, 모임장이 Supabase를 연결하기 전(이 기기에만 저장 모드)이라면 모임을 만든 기기에서만 열립니다.`}
    </p>
    <form data-form="join" data-code="${esc(S.joinCode)}">
      <div class="field">
        <label for="join-nick">모임에서 쓸 이름 <span class="req">*</span></label>
        <input class="input" id="join-nick" name="nickname" maxlength="20" placeholder="예: 지영, 서윤맘" value="${esc(lastNickname())}" required>
      </div>
      <div class="field">
        <label for="join-pin">PIN (모임장이 정한 경우만)</label>
        <input class="input" id="join-pin" name="pin" inputmode="numeric" maxlength="8" placeholder="없으면 비워 두세요">
      </div>
      <button class="btn btn-primary btn-block" type="submit">이 모임 들어가기</button>
      <button class="btn btn-quiet btn-block" type="button" data-action="go-home">처음으로</button>
    </form>
  </section>`;
}

function lastNickname() {
  try { return localStorage.getItem(NICK_KEY) || ''; } catch (e) { return ''; }
}
function rememberNickname(nick) {
  try { if (nick) localStorage.setItem(NICK_KEY, nick); } catch (e) {}
}

/* ---------------- 10. 모임 화면 ---------------- */
function viewRoom() {
  const r = S.room;
  if (!r) return `<div class="loading"><div class="spinner"></div>모임을 불러오는 중</div>`;
  const tabs = [
    { key: 'shelf', label: '책장' },
    { key: 'media', label: '사진·목소리' },
    { key: 'members', label: '멤버' },
  ];
  return `
  <div class="room-head">
    <span class="room-emoji">${esc(r.emoji || '📚')}</span>
    <div class="room-head-main">
      <h1>${esc(r.name)}</h1>
      ${r.description ? `<p class="desc">${esc(r.description)}</p>` : ''}
      <div class="stats">
        <span>멤버 <b>${S.members.length}</b>명</span>
        <span>책 <b>${S.books.length}</b>권</span>
        <span>기록 <b>${S.entries.length}</b>개</span>
        <span>내 이름 <b>${esc(r.myNickname || '')}</b></span>
      </div>
    </div>
    <div class="room-head-actions">
      <button class="btn btn-gold btn-sm" type="button" data-action="open-invite">초대하기</button>
      <button class="icon-btn" type="button" data-action="open-room-menu" aria-label="모임 메뉴">⋯</button>
    </div>
  </div>

  ${S.mode === 'local' ? `<div class="banner"><span>🌿</span><span>지금은 <b>이 기기에만 저장</b>되고 있어요. 친구와 함께 보려면 설정에서 Supabase를 연결하거나, 아래 <b>초대 링크</b>로 같은 기기에서 둘러보세요.</span></div>` : ''}

  <div class="tabs" role="tablist">
    ${tabs.map((t) => `<button class="tab" role="tab" type="button" aria-selected="${S.tab === t.key}" data-action="room-tab" data-tab="${t.key}">${t.label}</button>`).join('')}
  </div>

  ${S.tab === 'shelf' ? panelShelf() : S.tab === 'media' ? panelMedia() : panelMembers()}
  `;
}

function panelShelf() {
  if (!S.books.length) {
    return `<div class="empty">
      <div class="empty-art">📖</div>
      <h3>아직 책장이 비어 있어요</h3>
      <p>함께 읽은 책을 올리면 회차별 기록과 사진·목소리가 이 책에 쌓입니다.</p>
      <button class="btn btn-primary" type="button" data-action="open-add-book">첫 책 올리기</button>
    </div>`;
  }
  return `<div class="shelf-grid">
    ${S.books.map(bookCard).join('')}
    <button class="add-book-card" type="button" data-action="open-add-book" aria-label="책 추가">
      <span class="plus">+</span>
      <span>책 추가하기</span>
    </button>
  </div>`;
}

function bookCard(b) {
  const entryCount = S.entries.filter((e) => e.bookId === b.id).length;
  const mediaCount = S.media.filter((m) => m.bookId === b.id).length;
  const meta = [b.author, b.meetingDate ? fmtDate(b.meetingDate) : ''].filter(Boolean).join(' · ');
  const marks = [];
  if (entryCount) marks.push(`기록 ${entryCount}`);
  if (mediaCount) marks.push(`사진·목소리 ${mediaCount}`);
  return `<button class="book-card" type="button" data-action="open-book" data-id="${esc(b.id)}">
    <span class="book-cover" style="--cover:${esc(b.coverColor)}">
      ${marks.length ? `<span class="cover-count">${esc(marks.join(' · '))}</span>` : ''}
      ${b.coverUrl
        ? `<img src="${esc(b.coverUrl)}" alt="${esc(b.title)} 표지" loading="lazy"><span class="cover-sheen"></span>`
        : `<span class="cover-face">
             <span>
               <span class="cover-title">${esc(b.title)}</span>
               ${b.author ? `<span class="cover-author">${esc(b.author)}</span>` : ''}
               <span class="cover-rule"></span>
             </span>
           </span><span class="cover-sheen"></span>`}
    </span>
    <span class="book-meta">
      <span class="session">${b.sessionNo ? `${b.sessionNo}회차` : '모임 책'}</span>
      <strong>${esc(b.title)}</strong>
      <span class="sub">${esc(meta)}</span>
    </span>
  </button>`;
}

function panelMedia() {
  const rows = S.media;
  if (!rows.length) {
    return `${tools}
      <div class="empty">
        <div class="empty-art">🎙️</div>
        <h3>사진과 목소리가 모이면</h3>
        <p>책을 펼친 사진, 밑줄 그은 페이지, 모임에서 남긴 목소리를 책별로 모아 볼 수 있어요. 먼저 책을 하나 열어 주세요.</p>
        <button class="btn btn-ghost" type="button" data-action="room-tab" data-tab="shelf">책장 보기</button>
      </div>`;
  }
  return `<div class="section-head" style="margin-top:4px">
      <h2 class="h2">모든 사진과 목소리</h2>
      <span class="small muted">${rows.length}개</span>
    </div>
    <p class="hint" style="margin:-6px 0 14px">책을 열어 사진·녹음을 올리면 여기에 함께 모입니다.</p>
    <div class="media-grid">${rows.map((m) => mediaTile(m, true)).join('')}</div>`;
}

function panelMembers() {
  return `
  <div class="card card-pad">
    <div class="section-head" style="margin-top:0">
      <h2 class="h2">함께하는 사람</h2>
      <span class="small muted">${S.members.length}명</span>
    </div>
    <div class="members">
      ${S.members.map((m) => `<div class="member-row">
        <span class="avatar" style="--c:${avatarColor(m.nickname)}">${esc(initialOf(m.nickname))}</span>
        <span class="member-name">${esc(m.nickname)}${m.isMe ? '<span class="member-me">나</span>' : ''}</span>
        <span class="member-meta">${m.role === 'leader' ? '모임장' : '멤버'} · ${fmtDate(m.joinedAt)}부터</span>
      </div>`).join('')}
    </div>
    <div class="btn-row" style="margin-top:16px">
      <button class="btn btn-gold btn-sm" type="button" data-action="open-invite">친구 초대하기</button>
      <button class="btn btn-ghost btn-sm" type="button" data-action="rename-me">내 이름 바꾸기</button>
    </div>
  </div>
  <p class="note">멤버는 각자 닉네임으로 들어옵니다. 모임장은 초대 코드를 새로 만들거나 모임 이름을 바꿀 수 있어요.</p>`;
}

/* ---------------- 11. 책 상세 ---------------- */
function viewBook() {
  const b = S.books.find((x) => x.id === S.bookId);
  if (!b) return `<div class="loading"><div class="spinner"></div>책을 불러오는 중</div>`;
  const entries = S.entries.filter((e) => e.bookId === b.id);
  const media = S.media.filter((m) => m.bookId === b.id);
  const canEdit = b.createdBy === S.store.userId || (S.room && S.room.myRole === 'leader');
  const metaPills = [
    b.sessionNo ? `${b.sessionNo}회차` : '',
    b.meetingDate ? `모임일 ${fmtDate(b.meetingDate)}` : '',
    b.note ? esc(b.note) : '',
  ].filter(Boolean).map((t) => `<span class="meta-pill">${t}</span>`).join('');

  return `
  <div class="crumbs">
    <button type="button" data-action="open-room" data-id="${esc(S.roomId)}">${esc(S.room.emoji)} ${esc(S.room.name)}</button>
    <span>›</span><span>${esc(b.title)}</span>
  </div>

  <div class="book-view">
    <aside class="book-aside">
      <span class="big-cover" style="--cover:${esc(b.coverColor)}">
        ${b.coverUrl
          ? `<img src="${esc(b.coverUrl)}" alt="${esc(b.title)} 표지"><span class="cover-sheen"></span>`
          : `<span class="cover-face"><span><span class="cover-title">${esc(b.title)}</span>${b.author ? `<span class="cover-author">${esc(b.author)}</span>` : ''}<span class="cover-rule"></span></span></span><span class="cover-sheen"></span>`}
      </span>
      <div class="btn-row">
        <button class="btn btn-sm btn-ghost" type="button" data-action="open-add-book" data-id="${esc(b.id)}">책 정보 수정</button>
        ${canEdit ? `<button class="btn btn-sm btn-quiet" type="button" data-action="delete-book" data-id="${esc(b.id)}">이 책 지우기</button>` : ''}
      </div>
    </aside>

    <div>
      <div class="book-info">
        <h1>${esc(b.title)}</h1>
        ${b.author ? `<p class="author">${esc(b.author)}</p>` : ''}
        <div class="meta-list">${metaPills}</div>
      </div>

      <form class="card card-pad entry-form-card" data-form="entry" style="margin-top:18px">
        <h2 class="h3" style="margin-bottom:2px">한 문장 &amp; 소감 남기기</h2>
        <p class="hint" style="margin:0 0 14px">책을 덮으며 가장 오래 남은 문장 하나, 그리고 지금의 마음.</p>
        <div class="field">
          <label for="e-sentence">기억에 남은 한 문장 <span class="req">*</span></label>
          <input class="input" id="e-sentence" name="sentence" maxlength="200" placeholder="“……”" required autocomplete="off">
        </div>
        <div class="field">
          <label for="e-thought">느낀점 / 소감</label>
          <textarea class="textarea" id="e-thought" name="thought" maxlength="2000" placeholder="이 문장이 오늘 나에게 남긴 것..."></textarea>
        </div>
        <div class="row" style="align-items:flex-end">
          <div class="field" style="flex:0 1 120px;margin-bottom:0">
            <label for="e-page">페이지 (선택)</label>
            <input class="input" id="e-page" name="page" maxlength="12" placeholder="p. 112" autocomplete="off">
          </div>
          <button class="btn btn-primary" type="submit" style="flex:1">기록 남기기</button>
        </div>
      </form>

      <div class="section-head">
        <h2 class="h2">한 문장 &amp; 소감</h2>
        <span class="small muted">${entries.length}개</span>
      </div>
      ${entries.length ? `<div class="entry-list">${entries.map(entryCard).join('')}</div>` : `<p class="media-empty">첫 번째 한 문장을 남겨 보세요.</p>`}

      <div class="section-head">
        <h2 class="h2">사진 &amp; 목소리</h2>
        <span class="small muted">${media.length}개</span>
      </div>
      ${mediaTools(b.id)}
      ${media.length ? `<div class="media-grid">${media.map((m) => mediaTile(m, false)).join('')}</div>` : `<p class="media-empty">책 사진, 밑줄 그은 페이지, 모임에서 남긴 목소리를 올려 보세요.</p>`}
    </div>
  </div>`;
}

function mediaTools(bookId) {
  if (!bookId) {
    return `<div class="media-tools">
      <button class="btn btn-ghost btn-sm" type="button" data-action="room-tab" data-tab="shelf">책을 골라 올리기</button>
    </div>`;
  }
  return `<div class="media-tools">
    <button class="btn btn-gold btn-sm" type="button" data-action="photo-camera" data-book="${esc(bookId)}">📷 사진 찍기</button>
    <button class="btn btn-ghost btn-sm" type="button" data-action="photo-album" data-book="${esc(bookId)}">🖼️ 앨범에서</button>
    <button class="btn btn-primary btn-sm" type="button" data-action="open-recorder" data-book="${esc(bookId)}">🎙️ 목소리 녹음</button>
  </div>`;
}

function entryCard(e) {
  const mine = e.userId === S.store.userId;
  const mineReactions = S.reactions.filter((r) => r.entryId === e.id);
  const reactHtml = REACTIONS.map((r) => {
    const list = mineReactions.filter((x) => x.emoji === r.e);
    const on = list.some((x) => x.userId === S.store.userId);
    return `<button class="react-btn" type="button" aria-pressed="${on}" data-action="react" data-entry="${esc(e.id)}" data-emoji="${r.e}" aria-label="${r.label}">
      <span>${r.e}</span>${list.length ? `<span class="n">${list.length}</span>` : ''}
    </button>`;
  }).join('');
  return `<article class="entry">
    <p class="entry-sentence">${esc(e.sentence)}</p>
    ${e.thought ? `<p class="entry-thought">${esc(e.thought)}</p>` : ''}
    <footer class="entry-foot">
      <span class="avatar" style="--c:${avatarColor(e.nickname)}">${esc(initialOf(e.nickname))}</span>
      <span class="who">${esc(e.nickname)}</span>
      <span class="foot-dot">·</span>
      <span class="foot-time">${esc(timeAgo(e.createdAt))}</span>
      ${e.page ? `<span class="page-badge">${esc(e.page)}</span>` : ''}
      <div class="entry-actions">
        <div class="reactions">${reactHtml}</div>
        ${mine || (S.room && S.room.myRole === 'leader') ? `<button class="entry-del" type="button" data-action="delete-entry" data-id="${esc(e.id)}" aria-label="기록 삭제">삭제</button>` : ''}
      </div>
    </footer>
  </article>`;
}

function mediaTile(m, showBook) {
  const book = S.books.find((b) => b.id === m.bookId);
  const label = showBook && book ? `${book.title} · ${m.nickname}` : m.nickname;
  if (m.kind === 'photo') {
    return `<button class="photo-tile" type="button" data-action="open-photo" data-id="${esc(m.id)}">
      <img src="${esc(m.url)}" alt="" loading="lazy">
      ${m.caption ? `<span class="photo-cap">${esc(m.caption)}</span>` : ''}
    </button>`;
  }
  return `<div class="audio-tile">
    <div class="audio-top">
      <span class="mic-badge">🎙️</span>
      <div style="min-width:0;flex:1">
        <div class="audio-title">${esc(m.caption || '목소리 기록')}</div>
        <div class="audio-sub">${esc(label || '')}${m.durationSec ? ` · ${fmtDuration(m.durationSec)}` : ''}</div>
      </div>
      ${(m.userId === S.store.userId || (S.room && S.room.myRole === 'leader')) ? `<button class="entry-del" type="button" data-action="delete-media" data-id="${esc(m.id)}" aria-label="삭제">✕</button>` : ''}
    </div>
    <audio controls preload="metadata" src="${esc(m.url)}"></audio>
  </div>`;
}

/* ---------------- 12. 모달 ---------------- */
function openModal(html, opts) {
  opts = opts || {};
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-close="1">
    <div class="modal" role="dialog" aria-modal="true">${html}</div>
  </div>`;
  document.body.classList.add('no-scroll');
  const backdrop = $('.modal-backdrop', root);
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop && opts.dismissible !== false) closeModal();
  });
  const focusable = $('input:not([type="hidden"]), textarea', $('.modal', root));
  if (focusable) setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 80);
}
function closeModal(clear) {
  const root = $('#modal-root');
  if (!root) return;
  if (clear !== false) root.innerHTML = '';
  document.body.classList.remove('no-scroll');
  if (Rec.open) recCancel(true);
}

function openCreateModal() {
  openModal(`
    <div class="modal-head">
      <div><h2>새 모임 만들기</h2><p>모임 이름과 내 이름만 있으면 바로 시작할 수 있어요.</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <form data-form="create">
      <div class="field">
        <label>모임 아이콘</label>
        <div class="chips-wrap" id="emoji-row" style="display:flex;flex-wrap:wrap;gap:6px">
          ${EMOJIS.map((e, i) => `<button type="button" class="react-btn" data-action="pick-emoji" data-emoji="${e}" aria-pressed="${i === 0}" style="font-size:17px;padding:6px 9px">${e}</button>`).join('')}
        </div>
        <input type="hidden" name="emoji" value="${EMOJIS[0]}">
      </div>
      <div class="field">
        <label for="c-name">모임 이름 <span class="req">*</span></label>
        <input class="input" id="c-name" name="name" maxlength="40" placeholder="예: 대방 인문고전 북클럽" required>
      </div>
      <div class="field">
        <label for="c-desc">한 줄 소개 (선택)</label>
        <input class="input" id="c-desc" name="description" maxlength="80" placeholder="예: 매주 목요일, 고전 한 권">
      </div>
      <div class="row">
        <div class="field">
          <label for="c-nick">내 이름 <span class="req">*</span></label>
          <input class="input" id="c-nick" name="nickname" maxlength="20" placeholder="예: 지영" value="${esc(lastNickname())}" required>
        </div>
        <div class="field">
          <label for="c-pin">입장 PIN (선택)</label>
          <input class="input" id="c-pin" name="pin" inputmode="numeric" maxlength="8" placeholder="비워도 됨">
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" type="submit">모임 만들기</button>
      </div>
      <p class="form-note">PIN을 정하면 초대 코드를 아는 사람도 PIN을 함께 알아야 들어올 수 있어요.</p>
    </form>
  `);
}

function openJoinModal() {
  openModal(`
    <div class="modal-head">
      <div><h2>초대 코드로 들어가기</h2><p>모임장에게 받은 6자리 코드를 입력하세요.</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <form data-form="join">
      <div class="field">
        <label for="j-code">초대 코드 <span class="req">*</span></label>
        <input class="input" id="j-code" name="code" maxlength="12" placeholder="예: K7M2QX" required style="letter-spacing:.18em;text-transform:uppercase;font-size:19px;text-align:center" autocomplete="off">
      </div>
      <div class="field">
        <label for="j-nick">모임에서 쓸 이름 <span class="req">*</span></label>
        <input class="input" id="j-nick" name="nickname" maxlength="20" placeholder="예: 지영" value="${esc(lastNickname())}" required>
      </div>
      <div class="field">
        <label for="j-pin">PIN (있는 모임만)</label>
        <input class="input" id="j-pin" name="pin" inputmode="numeric" maxlength="8" placeholder="없으면 비워 두세요">
      </div>
      <div class="modal-foot"><button class="btn btn-primary" type="submit">들어가기</button></div>
    </form>
  `);
}

function openSettings() {
  const cfg = S.config;
  openModal(`
    <div class="modal-head">
      <div><h2>설정</h2><p>${S.mode === 'cloud' ? 'Supabase에 연결되어 여러 기기에서 함께 보고 있어요.' : '지금은 이 기기에만 저장하고 있어요.'}</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <form data-form="settings">
      <div class="field">
        <label for="s-url">Supabase Project URL</label>
        <input class="input" id="s-url" name="supabaseUrl" placeholder="https://xxxx.supabase.co" value="${esc(cfg.supabaseUrl)}" autocomplete="off" spellcheck="false">
      </div>
      <div class="field">
        <label for="s-key">Supabase anon public key</label>
        <textarea class="textarea" id="s-key" name="supabaseAnonKey" placeholder="eyJhbGciOi..." style="min-height:74px;font-size:12.5px" spellcheck="false">${esc(cfg.supabaseAnonKey)}</textarea>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" type="submit">${cfg.supabaseUrl ? '연결 저장' : '연결하기'}</button>
        <button class="btn btn-ghost" type="button" data-action="use-local">로컬로 되돌리기</button>
      </div>
      <p class="form-note">연결하면 두 사람이 같은 링크로 들어왔을 때 서로의 기록이 실시간으로 보입니다. 키를 넣지 않아도 이 기기에서 모든 기능을 쓸 수 있어요. 준비 방법은 <a href="https://github.com/jsstory02/Reading-Club/blob/main/README.md" target="_blank" rel="noopener">설명서(README)</a>에 있어요.</p>
    </form>

    <hr style="border:none;border-top:1px dashed var(--line);margin:20px 0">

    <h3 class="h3">내 데이터</h3>
    <div class="btn-row">
      <button class="btn btn-ghost btn-sm" type="button" data-action="export-data">기록 내보내기 (JSON)</button>
      <button class="btn btn-sm btn-danger" type="button" data-action="reset-data">이 기기 기록 모두 지우기</button>
    </div>
    <p class="form-note">${S.mode === 'local'
      ? '사진과 녹음은 이 브라우저의 저장소에 보관됩니다. 브라우저 기록을 지우면 함께 사라지니, 남겨야 할 기록은 내보내기로 백업해 두세요.'
      : '클라우드에 저장된 자료는 Supabase 대시보드의 Table Editor에서 직접 관리할 수 있어요.'}</p>
  `);
}

function openInvite(room) {
  const r = room || S.room;
  if (!r) return;
  const link = inviteLink(r);
  openModal(`
    <div class="modal-head">
      <div><h2>친구 초대하기</h2><p>${esc(r.name)}</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <div class="invite-card">
      <div>
        <span class="field-label">초대 코드</span>
        <div class="invite-code">${esc(r.inviteCode)}</div>
      </div>
      <div>
        <span class="field-label">초대 링크</span>
        <div class="link-box">
          <span>${esc(link)}</span>
          <button class="btn btn-sm btn-ghost" type="button" data-action="copy-text" data-text="${esc(link)}">복사</button>
        </div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary btn-sm" type="button" data-action="share-invite" data-link="${esc(link)}" data-name="${esc(r.name)}">링크 보내기</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="copy-text" data-text="${esc(r.inviteCode)}">코드만 복사</button>
      </div>
    </div>
    <p class="form-note">링크를 누르면 바로 이 모임으로 들어옵니다. 상대는 이름만 적으면 참여할 수 있어요.${r.hasPin ? ' PIN이 걸려 있어 모임장에게 PIN도 받아야 합니다.' : ''}</p>
    <p class="form-note" style="margin-top:8px">${S.mode === 'local'
      ? '⚠️ 지금은 이 기기에만 저장되는 모드라, 다른 사람 휴대폰에서 링크를 열면 빈 모임으로 보입니다. 함께 쓰려면 설정에서 Supabase를 연결해 주세요.'
      : ''}</p>
  `);
}

function openRoomMenu() {
  const r = S.room;
  if (!r) return;
  const isLeader = r.myRole === 'leader';
  openModal(`
    <div class="modal-head">
      <div><h2>모임 메뉴</h2><p>${esc(r.name)}</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <div class="btn-row" style="flex-direction:column;align-items:stretch">
      <button class="btn btn-ghost" type="button" data-action="open-invite">초대 링크 · 코드 보기</button>
      <button class="btn btn-ghost" type="button" data-action="rename-me">내 이름 바꾸기</button>
      ${isLeader ? `<button class="btn btn-ghost" type="button" data-action="rename-room">모임 이름 바꾸기</button>
      <button class="btn btn-ghost" type="button" data-action="regenerate-code">초대 코드 새로 만들기</button>` : ''}
      <button class="btn btn-quiet" type="button" data-action="leave-room" style="color:var(--danger)">모임에서 나가기</button>
    </div>
    <p class="form-note">나가면 이 기기의 내 이름으로 남긴 기록은 그대로 남고, 내 목록에서만 사라집니다.</p>
  `);
}

/* ---------------- 13. 책 추가/수정 모달 ---------------- */
function openBookModal(book) {
  const editing = !!book;
  const defaultColor = book ? book.coverColor : COVER_COLORS[(S.books.length + 3) % COVER_COLORS.length];
  const nextSession = S.books.reduce((m, b) => Math.max(m, Number(b.sessionNo) || 0), 0) + 1;
  openModal(`
    <div class="modal-head">
      <div><h2>${editing ? '책 정보 수정' : '책 올리기'}</h2><p>함께 읽은 책을 책장에 꽂아 주세요.</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <form data-form="book" data-id="${editing ? esc(book.id) : ''}">
      <div class="field">
        <label for="b-title">책 제목 <span class="req">*</span></label>
        <input class="input" id="b-title" name="title" maxlength="80" required placeholder="예: 어린 왕자" value="${editing ? esc(book.title) : ''}">
      </div>
      <div class="row">
        <div class="field">
          <label for="b-author">저자</label>
          <input class="input" id="b-author" name="author" maxlength="60" placeholder="예: 생텍쥐페리" value="${editing ? esc(book.author) : ''}">
        </div>
        <div class="field" style="flex:0 1 110px">
          <label for="b-session">회차</label>
          <input class="input" id="b-session" name="sessionNo" inputmode="numeric" maxlength="4" placeholder="${nextSession}" value="${editing && book.sessionNo ? book.sessionNo : ''}">
        </div>
      </div>
      <div class="field">
        <label for="b-date">모임 날짜</label>
        <input class="input" id="b-date" name="meetingDate" type="date" value="${editing ? esc(book.meetingDate || '') : todayISO()}">
      </div>
      <div class="field">
        <label>표지 색</label>
        <div class="swatches" id="swatch-row">
          ${COVER_COLORS.map((c) => `<button class="swatch" type="button" data-action="pick-color" data-color="${c}" aria-pressed="${c === defaultColor}" style="background:${c}" aria-label="표지 색 ${c}"></button>`).join('')}
        </div>
        <input type="hidden" name="coverColor" value="${defaultColor}">
      </div>
      <div class="field">
        <label for="b-cover">표지 사진 (선택)</label>
        <input class="input" id="b-cover" name="cover" type="file" accept="image/*" style="padding:9px">
        <p class="hint">표지 사진을 넣으면 책장이 더 예뻐져요. 없으면 고른 색으로 표지를 만들어요.</p>
        <div id="cover-preview"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" type="submit">${editing ? '저장' : '책장에 꽂기'}</button>
      </div>
    </form>
  `);
}

/* ---------------- 14. 사진 ---------------- */
function pickFile(opts) {
  opts = opts || {};
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = opts.accept || 'image/*';
  if (opts.capture) input.setAttribute('capture', opts.capture);
  input.style.position = 'fixed';
  input.style.left = '-9999px';
  document.body.appendChild(input);
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.remove();
    if (file && opts.onPick) { try { await opts.onPick(file); } catch (e) { toast(e.message || '사진을 불러오지 못했어요.'); } }
  });
  input.click();
}

const Photo = { blob: null, url: '', bookId: '' };

async function openPhotoModal(file, bookId) {
  toast('사진을 준비하는 중...');
  const blob = await compressImage(file, 1600, 0.86);
  if (Photo.url) URL.revokeObjectURL(Photo.url);
  Photo.blob = blob;
  Photo.url = URL.createObjectURL(blob);
  Photo.bookId = bookId;
  openModal(`
    <div class="modal-head">
      <div><h2>사진 올리기</h2><p>${esc((S.books.find((b) => b.id === bookId) || {}).title || '')}</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <form data-form="photo">
      <div class="preview-box"><img src="${Photo.url}" alt="올릴 사진 미리보기"></div>
      <div class="field" style="margin-top:14px">
        <label for="p-cap">사진 설명 (선택)</label>
        <input class="input" id="p-cap" name="caption" maxlength="80" placeholder="예: 3장 밑줄 그은 페이지">
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" type="submit">사진 올리기</button>
        <button class="btn btn-quiet" type="button" data-action="close-modal">취소</button>
      </div>
    </form>
    <p class="form-note">사진은 올리기 전에 폰에서 보기 좋은 크기로 자동으로 줄여요.</p>
  `);
}

function openLightbox(mediaId) {
  const m = S.media.find((x) => x.id === mediaId);
  if (!m || m.kind !== 'photo') return;
  const root = $('#modal-root');
  root.innerHTML = `<div class="lightbox">
    <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    <img src="${esc(m.url)}" alt="${esc(m.caption || '사진')}">
    <p>${esc(m.caption || '')}${m.caption ? ' · ' : ''}${esc(m.nickname)}</p>
  </div>`;
  document.body.classList.add('no-scroll');
}

/* ---------------- 15. 녹음기 ---------------- */
const Rec = {
  open: false, stream: null, mr: null, chunks: [], mime: '', startedAt: 0,
  timer: null, raf: null, ac: null, analyser: null, data: null,
  blob: null, url: '', bookId: '', duration: 0, maxMs: 5 * 60 * 1000,
};

function isAppleDevice() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && !/Chrome|Chromium|Edg|Firefox/i.test(ua);
}
/** 아이폰/사파리는 AAC(mp4), 그 밖(안드로이드·크롬)은 Opus(webm).
 *  아이폰은 MP4 안의 Opus를 재생하지 못하므로 녹음은 기기에 맞는 형식으로 남깁니다. */
function pickMime() {
  if (!window.MediaRecorder) return '';
  const order = isAppleDevice()
    ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
    : ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  try {
    for (const t of order) if (MediaRecorder.isTypeSupported(t)) return t;
    for (const t of AUDIO_TYPES) if (MediaRecorder.isTypeSupported(t)) return t;
  } catch (e) {}
  return '';
}

function openRecorder(bookId) {
  Rec.bookId = bookId;
  Rec.open = true;
  Rec.blob = null;
  if (Rec.url) { URL.revokeObjectURL(Rec.url); Rec.url = ''; }
  const book = S.books.find((b) => b.id === bookId);
  openModal(`
    <div class="modal-head">
      <div><h2>목소리로 남기기</h2><p>${esc(book ? book.title : '')} · 최대 5분</p></div>
      <button class="x-btn" type="button" data-action="close-modal" aria-label="닫기">✕</button>
    </div>
    <div class="rec-stage">
      <canvas class="rec-wave" id="rec-wave"></canvas>
      <div class="rec-time" id="rec-time">00:00</div>
      <div class="rec-state" id="rec-state">마이크 버튼을 눌러 시작하세요</div>
    </div>
    <button class="mic-btn" type="button" id="mic-btn" data-rec="off" data-action="rec-toggle" aria-label="녹음 시작">●</button>

    <div class="rec-preview" id="rec-preview" hidden>
      <audio id="rec-audio" controls src=""></audio>
      <div class="field" style="margin-top:8px">
        <label for="rec-caption">어떤 목소리인가요? (선택)</label>
        <input class="input" id="rec-caption" maxlength="80" placeholder="예: 마지막 장을 덮으며">
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" type="button" data-action="rec-save">저장하기</button>
        <button class="btn btn-quiet" type="button" data-action="rec-retry">다시 녹음</button>
      </div>
    </div>

    <p class="form-note" id="rec-note">녹음은 이 브라우저 안에서만 만들어지고, 저장 버튼을 눌러야 모임에 올라갑니다.</p>
  `);
  const canvas = $('#rec-wave');
  if (canvas) { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; }
  requestAnimationFrame(recDraw);
}

function recDraw() {
  if (!Rec.open) return;
  const canvas = $('#rec-wave');
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 260;
  const h = canvas.clientHeight || 88;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const N = 44;
  const live = Rec.mr && Rec.mr.state === 'recording';
  if (live && Rec.analyser) { try { Rec.analyser.getByteFrequencyData(Rec.data); } catch (e) {} }
  for (let i = 0; i < N; i++) {
    let v = 0.05;
    if (live && Rec.analyser && Rec.data) {
      const idx = Math.floor((i / N) * Rec.data.length);
      v = Math.max(0.04, Rec.data[idx] / 255);
    }
    const bh = Math.max(3, v * h * 0.92);
    const x = (i + 0.5) * (w / N);
    g.fillStyle = live ? '#B4883C' : '#D7C9AE';
    const y = (h - bh) / 2;
    if (g.roundRect) { g.beginPath(); g.roundRect(x - 1.6, y, 3.2, bh, 2); g.fill(); }
    else g.fillRect(x - 1.6, y, 3.2, bh);
  }
  Rec.raf = requestAnimationFrame(recDraw);
}

async function recStart() {
  const btn = $('#mic-btn');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('이 브라우저에서는 녹음을 쓸 수 없어요. 최신 사파리나 크롬으로 열어 주세요.');
    return;
  }
  if (!window.MediaRecorder) {
    toast('이 브라우저는 녹음 기능(MediaRecorder)을 지원하지 않아요. 최신 사파리나 크롬으로 열어 주세요.');
    return;
  }
  try {
    Rec.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (err) {
    const name = (err && err.name) || '';
    if (name === 'NotAllowedError' || name === 'SecurityError') toast('마이크 권한이 막혀 있어요. 주소창 옆 자물쇠(또는 사이트 설정)에서 마이크를 허용해 주세요.');
    else if (name === 'NotFoundError' || name === 'OverconstrainedError') toast('이 기기에서 마이크를 찾지 못했어요.');
    else toast('마이크를 열 수 없어요. (' + name + ')');
    return;
  }

  Rec.mime = pickMime();
  try {
    Rec.mr = Rec.mime ? new MediaRecorder(Rec.stream, { mimeType: Rec.mime }) : new MediaRecorder(Rec.stream);
  } catch (e) {
    try { Rec.mr = new MediaRecorder(Rec.stream); Rec.mime = Rec.mr.mimeType || ''; }
    catch (e2) { toast('녹음을 시작하지 못했어요.'); recCleanup(); return; }
  }

  Rec.chunks = [];
  Rec.mr.ondataavailable = (ev) => { if (ev.data && ev.data.size) Rec.chunks.push(ev.data); };
  Rec.mr.onstop = () => recFinish();
  Rec.mr.onerror = () => { toast('녹음 중 문제가 생겼어요.'); };

  try {
    Rec.ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = Rec.ac.createMediaStreamSource(Rec.stream);
    Rec.analyser = Rec.ac.createAnalyser();
    Rec.analyser.fftSize = 1024;
    Rec.analyser.smoothingTimeConstant = 0.75;
    Rec.data = new Uint8Array(Rec.analyser.frequencyBinCount);
    src.connect(Rec.analyser);
  } catch (e) { Rec.analyser = null; }

  Rec.startedAt = Date.now();
  try { Rec.mr.start(250); } catch (e) { toast('녹음을 시작하지 못했어요.'); recCleanup(); return; }

  if (btn) { btn.dataset.rec = 'on'; btn.textContent = '■'; btn.setAttribute('aria-label', '녹음 중지'); }
  const state = $('#rec-state');
  if (state) state.textContent = '녹음 중... 다시 누르면 멈춰요';
  Rec.timer = setInterval(() => {
    const el = $('#rec-time');
    const sec = (Date.now() - Rec.startedAt) / 1000;
    if (el) el.textContent = fmtDuration(sec);
    if (sec * 1000 >= Rec.maxMs) { toast('5분이 되어 자동으로 멈췄어요.'); recStop(); }
  }, 200);
}

function recStop() {
  if (!Rec.mr) return;
  try { Rec.mr.stop(); } catch (e) {}
}

function recFinish() {
  clearInterval(Rec.timer);
  Rec.timer = null;
  Rec.duration = (Date.now() - Rec.startedAt) / 1000;
  if (Rec.stream) { Rec.stream.getTracks().forEach((t) => t.stop()); Rec.stream = null; }
  if (Rec.ac) { try { Rec.ac.close(); } catch (e) {} Rec.ac = null; }

  const btn = $('#mic-btn');
  if (btn) { btn.dataset.rec = 'off'; btn.textContent = '●'; btn.setAttribute('aria-label', '다시 녹음'); }
  const state = $('#rec-state');
  if (state) state.textContent = '녹음이 끝났어요. 들어 보고 저장하세요.';

  const type = (Rec.mr && Rec.mr.mimeType) || Rec.mime || 'audio/webm';
  const blob = new Blob(Rec.chunks, { type });
  Rec.chunks = [];
  if (!blob.size) { toast('녹음된 소리가 없어요. 마이크를 확인하고 다시 시도해 주세요.'); return; }
  Rec.blob = blob;
  if (Rec.url) URL.revokeObjectURL(Rec.url);
  Rec.url = URL.createObjectURL(blob);

  const preview = $('#rec-preview');
  if (preview) preview.hidden = false;
  const audio = $('#rec-audio');
  if (audio) { audio.src = Rec.url; }
  const time = $('#rec-time');
  if (time) time.textContent = fmtDuration(Rec.duration);
  const note = $('#rec-note');
  if (note) note.textContent = `녹음 길이 ${fmtDuration(Rec.duration)} · 저장하면 모임원 모두 들을 수 있어요.`;
}

function recCleanup() {
  clearInterval(Rec.timer);
  Rec.timer = null;
  if (Rec.raf) { cancelAnimationFrame(Rec.raf); Rec.raf = null; }
  if (Rec.stream) { Rec.stream.getTracks().forEach((t) => t.stop()); Rec.stream = null; }
  if (Rec.ac) { try { Rec.ac.close(); } catch (e) {} Rec.ac = null; }
  Rec.analyser = null;
}

function recCancel(keepModal) {
  try { if (Rec.mr && Rec.mr.state !== 'inactive') Rec.mr.stop(); } catch (e) {}
  recCleanup();
  Rec.mr = null;
  Rec.open = false;
  Rec.chunks = [];
  if (Rec.url) { URL.revokeObjectURL(Rec.url); Rec.url = ''; }
  if (!keepModal) Rec.blob = null;
}

async function recSave() {
  if (!Rec.blob) { toast('먼저 녹음해 주세요.'); return; }
  const captionEl = $('#rec-caption');
  const caption = captionEl ? captionEl.value : '';
  const blob = Rec.blob;
  const duration = Rec.duration;
  const bookId = Rec.bookId;
  const btn = $('[data-action="rec-save"]');
  if (btn) { btn.disabled = true; btn.textContent = '올리는 중...'; }
  try {
    await S.store.addMedia({ roomId: S.roomId, bookId, kind: 'audio', blob, caption, durationSec: duration });
    closeModal();
    Rec.open = false;
    Rec.blob = null;
    toast('목소리를 저장했어요 🎙️');
    await refreshRoom();
  } catch (err) {
    toast(err.message || '저장하지 못했어요.');
    if (btn) { btn.disabled = false; btn.textContent = '저장하기'; }
  }
}

/* ---------------- 16. 데이터 불러오기 ---------------- */
async function loadHome() {
  S.myRooms = await S.store.myRooms();
}

async function loadRoomData(roomId) {
  const room = await S.store.getRoom(roomId);
  const [members, books, entries, reactions, media] = await Promise.all([
    S.store.listMembers(roomId),
    S.store.listBooks(roomId),
    S.store.listEntries(roomId),
    S.store.listReactions(roomId),
    S.store.listMedia(roomId),
  ]);
  S.room = room;
  S.roomId = roomId;
  S.members = members;
  S.books = books;
  S.entries = entries;
  S.reactions = reactions;
  S.media = media;
}

let refreshTimer = null;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { refreshRoom({ quiet: true }).catch(() => {}); }, 400);
}

async function refreshRoom(opts) {
  opts = opts || {};
  if (!S.roomId) return;
  const y = opts.quiet ? window.scrollY : window.scrollY;
  try {
    await loadRoomData(S.roomId);
    render();
    if (opts.quiet) window.scrollTo(0, y);
  } catch (err) {
    if (!opts.quiet) toast(err.message || '모임을 불러오지 못했어요.');
  }
}

/* ---------------- 17. 라우팅 ---------------- */
async function route() {
  const raw = location.hash.replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean).map((p) => decodeURIComponent(p));
  closeModal();
  Rec.open = false;

  try {
    if (parts[0] === 'join' && parts[1]) {
      S.view = 'join';
      S.joinCode = String(parts[1]).toUpperCase();
      S.joinPreview = null;
      try { S.joinPreview = await S.store.peekRoom(S.joinCode); } catch (e) {}
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (parts[0] === 'r' && parts[1]) {
      const roomId = parts[1];
      if (S.store && S.store.unsubscribe) S.store.unsubscribe();
      S.view = 'room';
      S.tab = S.tab || 'shelf';
      await loadRoomData(roomId);
      if (S.store.subscribe) S.store.subscribe(roomId, scheduleRefresh);
      if (parts[2] === 'book' && parts[3]) {
        S.bookId = parts[3];
        S.view = 'book';
      }
      render();
      window.scrollTo(0, 0);
      return;
    }
    S.view = 'home';
    S.room = null;
    S.roomId = '';
    if (S.store && S.store.unsubscribe) S.store.unsubscribe();
    await loadHome();
    render();
    window.scrollTo(0, 0);
  } catch (err) {
    renderFatal(err);
  }
}

function renderFatal(err) {
  const app = $('#app');
  const msg = (err && err.message) || '알 수 없는 문제가 생겼어요.';
  app.innerHTML = `<section class="card card-pad" style="max-width:520px;margin:40px auto;text-align:center">
    <div class="empty-art">🕯️</div>
    <h2 class="h2" style="margin-bottom:8px">모임을 열 수 없어요</h2>
    <p class="muted small" style="margin:0 0 18px">${esc(msg)}</p>
    <button class="btn btn-primary" type="button" data-action="go-home">처음으로 돌아가기</button>
  </section>`;
  updateModeChip();
}

/* ---------------- 18. 동작 처리 ---------------- */
function inviteLink(room) {
  const base = location.origin + location.pathname;
  return `${base}#/join/${room.inviteCode}`;
}

async function copyText(text, okMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
    else {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(okMsg || '복사했어요');
  } catch (e) { toast('복사하지 못했어요. 길게 눌러 직접 복사해 주세요.'); }
}

async function submitCreate(form) {
  const name = fv(form, 'name');
  const nickname = fv(form, 'nickname');
  if (!name) throw new Error('모임 이름을 적어 주세요.');
  if (!nickname) throw new Error('내 이름을 적어 주세요.');
  const emojiEl = form.elements.namedItem('emoji');
  const room = await S.store.createRoom({
    name, description: fv(form, 'description'),
    emoji: emojiEl ? emojiEl.value : '📚',
    nickname, pin: fv(form, 'pin'),
  });
  rememberNickname(nickname);
  closeModal();
  S.pendingInvite = room;
  S.tab = 'shelf';
  location.hash = `#/r/${room.id}`;
  toast('모임이 만들어졌어요. 초대 링크를 보내 보세요!');
}

async function submitJoin(form) {
  const code = fv(form, 'code') || form.dataset.code || S.joinCode;
  const nickname = fv(form, 'nickname');
  if (!code) throw new Error('초대 코드를 입력해 주세요.');
  if (!nickname) throw new Error('모임에서 쓸 이름을 적어 주세요.');
  const room = await S.store.joinRoom({ code, nickname, pin: fv(form, 'pin') });
  rememberNickname(nickname);
  closeModal();
  S.tab = 'shelf';
  toast(`${room.name}에 들어왔어요`);
  location.hash = `#/r/${room.id}`;
}

async function submitBook(form) {
  const title = fv(form, 'title');
  if (!title) throw new Error('책 제목을 적어 주세요.');
  const id = form.dataset.id;
  const colorEl = form.elements.namedItem('coverColor');
  const fileEl = form.elements.namedItem('cover');
  const file = fileEl && fileEl.files ? fileEl.files[0] : null;
  let coverUrl;
  if (file) coverUrl = await S.store.uploadCover(S.roomId, file);
  const payload = {
    title, author: fv(form, 'author'),
    sessionNo: fv(form, 'sessionNo'),
    meetingDate: fv(form, 'meetingDate'),
    coverColor: colorEl ? colorEl.value : COVER_COLORS[0],
  };
  if (coverUrl) payload.coverUrl = coverUrl;
  if (id) {
    await S.store.updateBook(id, payload);
    toast('책 정보를 고쳤어요');
  } else {
    const book = await S.store.addBook(S.roomId, payload);
    toast('책장에 꽂았어요 📚');
    closeModal();
    location.hash = `#/r/${S.roomId}/book/${book.id}`;
    return;
  }
  closeModal();
  await refreshRoom();
}

async function submitEntry(form) {
  const sentence = fv(form, 'sentence');
  if (!sentence) throw new Error('기억에 남은 한 문장을 적어 주세요.');
  const btn = form.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = '남기는 중...'; }
  try {
    await S.store.addEntry({ roomId: S.roomId, bookId: S.bookId, sentence, thought: fv(form, 'thought'), page: fv(form, 'page') });
    S.entryDraft = null;
    try { form.reset(); } catch (e) {}
    toast('한 문장을 남겼어요 ✨');
    await refreshRoom({ quiet: true });
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '기록 남기기'; }
  }
}

async function submitPhoto(form) {
  if (!Photo.blob) throw new Error('사진이 없어요. 다시 골라 주세요.');
  const btn = form.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = '올리는 중...'; }
  try {
    await S.store.addMedia({ roomId: S.roomId, bookId: Photo.bookId, kind: 'photo', blob: Photo.blob, caption: fv(form, 'caption') });
    closeModal();
    Photo.blob = null;
    toast('사진을 올렸어요 📷');
    await refreshRoom();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '사진 올리기'; }
  }
}

async function submitSettings(form) {
  const url = fv(form, 'supabaseUrl');
  const key = fv(form, 'supabaseAnonKey');
  if (!url || !key) throw new Error('URL과 anon key를 모두 넣어 주세요.');
  if (!/^https?:\/\//.test(url)) throw new Error('URL은 https://로 시작해야 해요.');
  saveConfig({ supabaseUrl: url, supabaseAnonKey: key });
  toast('저장했어요. 연결을 확인합니다...');
  setTimeout(() => location.reload(), 700);
}

async function deleteEntry(id) {
  if (!confirm('이 한 문장과 소감을 지울까요? 되돌릴 수 없어요.')) return;
  await S.store.deleteEntry(id);
  toast('기록을 지웠어요');
  await refreshRoom({ quiet: true });
}

async function deleteBook(id) {
  const book = S.books.find((b) => b.id === id);
  if (!book) return;
  if (!confirm(`'${book.title}'과(와) 함께 쌓인 기록·사진·녹음이 모두 지워집니다. 계속할까요?`)) return;
  await S.store.deleteBook(id);
  toast('책을 지웠어요');
  location.hash = `#/r/${S.roomId}`;
}

async function deleteMedia(id) {
  if (!confirm('이 파일을 지울까요?')) return;
  await S.store.deleteMedia(id);
  toast('지웠어요');
  await refreshRoom({ quiet: true });
}

async function leaveRoom() {
  if (!confirm('이 모임에서 나갈까요? 내 목록에서 사라집니다.')) return;
  await S.store.leaveRoom(S.roomId);
  closeModal();
  toast('모임에서 나왔어요');
  location.hash = '#/';
}

async function createSample() {
  const store = S.store;
  if (store.mode !== 'local') return;
  const room = await store.createRoom({
    name: '대방 인문고전 북클럽', description: '매주 목요일, 고전 한 권', emoji: '📖', nickname: '이지쌤', pin: '',
  });
  const b1 = await store.addBook(room.id, {
    title: '탈무드', author: '마빈 토케이어', coverColor: '#22304F', sessionNo: 1,
    meetingDate: '2027-01-07', note: '1월의 책', coverUrl: '',
  });
  const b2 = await store.addBook(room.id, {
    title: '어린 왕자', author: '생텍쥐페리', coverColor: '#B4813A', sessionNo: 2,
    meetingDate: '2027-01-14', note: '', coverUrl: '',
  });
  await store.addEntry({ roomId: room.id, bookId: b1.id, sentence: '질문은 대답보다 오래 남는다.', thought: '아이들이 "왜요?"를 멈추지 않던 순간이 떠올랐다. 다음 시간엔 답을 서두르지 말고 질문을 더 오래 들여다봐야겠다.', page: 'p. 42' });
  await store.addEntry({ roomId: room.id, bookId: b1.id, sentence: '배운 것을 잊지 않는 가장 좋은 방법은 그것을 가르치는 것이다.', thought: '수업 끝에 아이가 친구에게 설명해 주는 모습을 보며, 오늘 수업은 성공했다고 생각했다.', page: '' });
  await store.addEntry({ roomId: room.id, bookId: b2.id, sentence: '가장 중요한 것은 눈에 보이지 않아.', thought: '매일 보는 아이들의 마음도 눈에 보이지 않는 곳에 있다. 조금 더 천천히 들여다보기.', page: 'p. 88' });
  toast('예시 모임을 만들었어요. 자유롭게 고쳐 보세요.');
  S.tab = 'shelf';
  location.hash = `#/r/${room.id}`;
}

/* ---------------- 19. 이벤트 ---------------- */
const clickActions = {
  'go-home': () => { location.hash = '#/'; },
  'open-room': (el) => { location.hash = `#/r/${el.dataset.id || S.roomId}`; },
  'open-book': (el) => { location.hash = `#/r/${S.roomId}/book/${el.dataset.id}`; },
  'open-create': () => openCreateModal(),
  'open-join': () => { openJoinModal(); },
  'open-settings': () => openSettings(),
  'close-modal': () => closeModal(),
  'open-invite': () => openInvite(),
  'open-room-menu': () => openRoomMenu(),
  'open-add-book': (el) => openBookModal(el.dataset.id ? S.books.find((b) => b.id === el.dataset.id) : null),
  'room-tab': (el) => { S.tab = el.dataset.tab || 'shelf'; render(); },
  'pick-emoji': (el) => {
    const form = el.closest('form');
    const hidden = form ? form.elements.namedItem('emoji') : null;
    if (hidden) hidden.value = el.dataset.emoji;
    $$('#emoji-row .react-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
  },
  'pick-color': (el) => {
    const form = el.closest('form');
    const hidden = form ? form.elements.namedItem('coverColor') : null;
    if (hidden) hidden.value = el.dataset.color;
    $$('#swatch-row .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
  },
  'create-sample': () => createSample().catch((e) => toast(e.message)),
  'copy-text': (el) => copyText(el.dataset.text || ''),
  'share-invite': async (el) => {
    const link = el.dataset.link;
    const name = el.dataset.name || '독서모임';
    if (navigator.share) {
      try { await navigator.share({ title: `${name} 초대`, text: `${name}에서 함께 읽어요. 아래 링크로 들어오세요!`, url: link }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    copyText(link, '초대 링크를 복사했어요. 붙여넣기 해 주세요.');
  },
  'switch-local': () => { saveConfig({ supabaseUrl: '', supabaseAnonKey: '', localOnly: true }); location.reload(); },
  'use-local': () => {
    saveConfig({ supabaseUrl: '', supabaseAnonKey: '', localOnly: true });
    toast('로컬 모드로 되돌립니다...');
    setTimeout(() => location.reload(), 500);
  },
  'export-data': async () => {
    try {
      const data = await S.store.exportData();
      download(`책갈피-내보내기-${todayISO()}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      toast('내보냈어요. 다운로드 폴더를 확인해 주세요.');
    } catch (e) { toast(e.message); }
  },
  'reset-data': async () => {
    if (!confirm('이 기기에 저장된 모임·책·기록·사진·녹음을 모두 지울까요? 되돌릴 수 없어요.')) return;
    if (!confirm('정말로 모두 지웁니다. 한 번 더 확인해 주세요.')) return;
    try {
      await S.store.resetAll();
      toast('모두 지웠어요');
      location.hash = '#/';
      location.reload();
    } catch (e) { toast(e.message); }
  },
  'rename-me': async () => {
    const cur = S.room ? S.room.myNickname : lastNickname();
    const next = prompt('모임에서 쓸 이름을 적어 주세요.', cur || '');
    if (next == null) return;
    const name = next.trim();
    if (!name) return;
    await S.store.renameMe(S.roomId, name);
    rememberNickname(name);
    closeModal();
    toast('이름을 바꿨어요');
    await refreshRoom({ quiet: true });
  },
  'rename-room': async () => {
    const next = prompt('모임 이름을 적어 주세요.', S.room ? S.room.name : '');
    if (next == null) return;
    const name = next.trim();
    if (!name) return;
    await S.store.updateRoom(S.roomId, { name });
    closeModal();
    toast('모임 이름을 바꿨어요');
    await refreshRoom({ quiet: true });
  },
  'regenerate-code': async () => {
    if (!confirm('새 초대 코드를 만들까요? 이전 코드로는 들어올 수 없게 됩니다.')) return;
    const code = await S.store.regenerateCode(S.roomId);
    await refreshRoom({ quiet: true });
    toast('새 코드: ' + code);
    openInvite();
  },
  'leave-room': () => leaveRoom().catch((e) => toast(e.message)),
  'react': async (el) => {
    el.disabled = true;
    try {
      await S.store.toggleReaction(el.dataset.entry, el.dataset.emoji);
      await refreshRoom({ quiet: true });
    } catch (e) { toast(e.message); el.disabled = false; }
  },
  'delete-entry': (el) => deleteEntry(el.dataset.id).catch((e) => toast(e.message)),
  'delete-book': (el) => deleteBook(el.dataset.id).catch((e) => toast(e.message)),
  'delete-media': (el) => deleteMedia(el.dataset.id).catch((e) => toast(e.message)),
  'photo-camera': (el) => pickFile({ capture: 'environment', onPick: (f) => openPhotoModal(f, el.dataset.book) }),
  'photo-album': (el) => pickFile({ onPick: (f) => openPhotoModal(f, el.dataset.book) }),
  'open-photo': (el) => openLightbox(el.dataset.id),
  'open-recorder': (el) => openRecorder(el.dataset.book),
  'rec-toggle': () => {
    if (Rec.mr && Rec.mr.state === 'recording') recStop();
    else recStart();
  },
  'rec-retry': () => {
    const preview = $('#rec-preview');
    if (preview) preview.hidden = true;
    const time = $('#rec-time');
    if (time) time.textContent = '00:00';
    const state = $('#rec-state');
    if (state) state.textContent = '마이크 버튼을 눌러 시작하세요';
    Rec.blob = null;
    if (Rec.url) { URL.revokeObjectURL(Rec.url); Rec.url = ''; }
  },
  'rec-save': () => recSave().catch((e) => toast(e.message)),
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const handler = clickActions[action];
  if (!handler) return;
  if (el.tagName === 'A') return; /* 링크는 기본 동작 유지 */
  ev.preventDefault();
  try {
    const out = handler(el);
    if (out && out.catch) out.catch((err) => toast(err.message || '문제가 생겼어요.'));
  } catch (err) {
    toast(err.message || '문제가 생겼어요.');
  }
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target.closest('form[data-form]');
  if (!form) return;
  ev.preventDefault();
  const kind = form.dataset.form;
  try {
    if (kind === 'create') await submitCreate(form);
    else if (kind === 'join') await submitJoin(form);
    else if (kind === 'book') await submitBook(form);
    else if (kind === 'entry') await submitEntry(form);
    else if (kind === 'photo') await submitPhoto(form);
    else if (kind === 'settings') await submitSettings(form);
  } catch (err) {
    toast(err.message || '문제가 생겼어요.');
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el && el.matches('input[data-preview], input[name="cover"]')) {
    const file = el.files && el.files[0];
    const box = $('#cover-preview');
    if (!box) return;
    if (!file) { box.innerHTML = ''; return; }
    const url = URL.createObjectURL(file);
    box.innerHTML = `<div class="preview-box" style="margin-top:10px"><img src="${url}" alt="표지 미리보기"></div>`;
    setTimeout(() => URL.revokeObjectURL(url), 20000);
  }
});

document.addEventListener('error', (ev) => {
  const el = ev.target;
  if (!el || el.tagName !== 'AUDIO' || el.dataset.failed) return;
  el.dataset.failed = '1';
  const box = el.closest('.audio-tile');
  if (!box || box.querySelector('.audio-fallback')) return;
  const src = el.getAttribute('src') || '';
  const p = document.createElement('p');
  p.className = 'audio-fallback';
  p.innerHTML = `이 기기에서 이 녹음을 바로 재생하지 못했어요. <a href="${esc(src)}" target="_blank" rel="noopener" download>파일로 저장해 듣기</a>`;
  box.appendChild(p);
}, true);

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    const root = $('#modal-root');
    if (root && root.innerHTML.trim()) closeModal();
  }
});

/* 다른 탭에서 기록이 바뀌면 새로 고침 (로컬 모드) */
window.addEventListener('storage', (ev) => {
  if (S.mode !== 'local') return;
  if (ev.key === DB_KEY) {
    if (S.view === 'home') loadHome().then(render).catch(() => {});
    else scheduleRefresh();
  }
  if (ev.key === MYROOMS_KEY && S.view === 'home') loadHome().then(render).catch(() => {});
});

window.addEventListener('beforeunload', () => { if (Rec.open) recCancel(true); });

/* ---------------- 20. 시작 ---------------- */
async function boot() {
  try {
    await initStore();
  } catch (err) {
    const app = $('#app');
    app.innerHTML = `<section class="card card-pad" style="margin:40px auto;max-width:520px;text-align:center">
      <div class="empty-art">🕯️</div>
      <h2 class="h2">앱을 열지 못했어요</h2>
      <p class="muted small">${esc(err.message || '')}</p>
      <button class="btn btn-primary" type="button" onclick="location.reload()">다시 열기</button>
    </section>`;
    return;
  }
  updateModeChip();
  window.addEventListener('hashchange', route);
  if (!location.hash) { try { history.replaceState(null, '', '#/'); } catch (e) {} }
  await route();
}

document.addEventListener('DOMContentLoaded', boot);
