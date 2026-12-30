/* ==========================================================
   책갈피 — 미리보기용 데모 데이터 (?demo=1 · 이 기기 저장 모드 전용)
   실제 앱 데이터에는 쓰이지 않습니다. 화면 확인·스크린샷용.
   ========================================================== */
(function () {
  'use strict';

  function iso(minsAgo) { return new Date(Date.now() - minsAgo * 60000).toISOString(); }

  window.RC_BUILD_DEMO = function () {
    const C = window.RC_STORE.CONST;
    const CH = window.RC_CHAR;
    const priceOf = function (id) { return CH.ITEM_MAP[id] ? CH.ITEM_MAP[id].price : 0; };

    const state = {
      v: 2, profiles: [], entries: [], comments: [], reactions: [], pointLogs: [],
      teachers: [
        { name: '이지영', codeHash: 'sha256$807eb2c448c3$05b750ea80cc779e0027cf2cb928fdf5f570a7b8bf484b35234f8387a233cee5', isAdmin: true },
        { name: '은경쌤', codeHash: 'sha256$demodemo0001$' + '0'.repeat(64), isAdmin: false },
      ],
      rewards: [], claims: [], attempts: {}, currentUserId: 'u_me', seen: {},
    };

    const P = {};
    function addProfile(id, nickname, level, teacherName, animal, owned, equipped) {
      const p = { userId: id, nickname: nickname, level: level, teacherName: teacherName, animal: animal, points: 0, earnedPoints: 0, owned: [], equipped: equipped || {}, createdAt: iso(60 * 24 * 40), updatedAt: iso(10) };
      state.profiles.push(p); P[id] = p;
      (owned || []).forEach(function (it) { p.owned.push(it); p.points -= priceOf(it); state.pointLogs.push({ id: 'pl_' + id + '_' + it, userId: id, delta: -priceOf(it), reason: 'shop:' + it, createdAt: iso(60 * 24 * 5) }); });
      return p;
    }
    function addEntry(userId, b) {
      const p = P[userId]; const lv = C.LEVELS[p.level];
      const count = window.RC_STORE.charCount(b.review);
      const pts = C.ENTRY_BASE + (b.sentence ? C.SENTENCE_BONUS : 0) + (count >= lv.bonusAt ? C.LONG_BONUS : 0);
      const e = {
        id: 'e_' + userId + '_' + state.entries.length, userId: userId, bookTitle: b.title, bookAuthor: b.author || '', coverUrl: null,
        coverColor: ['#F2C6A0', '#BFD9EE', '#CDE6D2', '#F6D7DE', '#DCCFEF', '#F5E3A1'][state.entries.length % 6],
        sentence: b.sentence || '', review: b.review, charCount: count, pointsAwarded: pts, status: 'active',
        rejectReason: '', rejectedBy: '', rejectedAt: null,
        teacherComment: b.teacherComment || '', teacherCommentBy: b.teacherComment ? '이지영' : '', teacherCommentAt: b.teacherComment ? iso(b.tcMins || b.mins - 30) : null,
        createdAt: iso(b.mins),
      };
      state.entries.push(e);
      p.points += pts; p.earnedPoints += pts;
      state.pointLogs.push({ id: 'pl_e_' + e.id, userId: userId, delta: pts, reason: 'entry', refId: e.id, createdAt: e.createdAt });
      return e;
    }
    function addComment(entryId, userId, body, mins) {
      const e = state.entries.find(function (x) { return x.id === entryId; });
      if (!e || e.userId === userId) return;
      const pts = 5;
      const c = { id: 'c_' + state.comments.length, entryId: entryId, userId: userId, body: body, pointsAwarded: pts, createdAt: iso(mins) };
      state.comments.push(c);
      const p = P[userId]; p.points += pts; p.earnedPoints += pts;
      state.pointLogs.push({ id: 'pl_c_' + c.id, userId: userId, delta: pts, reason: 'comment', refId: c.id, createdAt: c.createdAt });
    }
    function addReaction(entryId, userId, emoji) { state.reactions.push({ entryId: entryId, userId: userId, emoji: emoji }); }

    /* ---- 친구들 ---- */
    addProfile('u_me', '서윤', 'elementary', '이지영', 'penguin',
      ['bg_stadium', 'hat_baseball', 'prop_bat', 'prop_ball', 'neck_scarf', 'gl_round'],
      { bg: 'bg_stadium', hat: 'hat_baseball', neck: 'neck_scarf', prop: 'prop_bat' });
    addProfile('u_minjun', '민준', 'elementary', '이지영', 'fox',
      ['bg_butter', 'hat_crown', 'gl_sun', 'neck_cape', 'prop_book', 'gl_round', 'bg_bookshelf'],
      { bg: 'bg_butter', hat: 'hat_crown', glasses: 'gl_sun', neck: 'neck_cape', prop: 'prop_book' });
    addProfile('u_haeun', '하은', 'middle', '이지영', 'cat',
      ['bg_night', 'hat_grad', 'gl_round', 'prop_wand', 'neck_scarf', 'hat_beret'],
      { bg: 'bg_night', hat: 'hat_grad', glasses: 'gl_round', prop: 'prop_wand' });
    addProfile('u_jiho', '지호', 'elementary', '이지영', 'panda',
      ['bg_bookshelf', 'hat_beret', 'prop_pencil', 'bg_sky'],
      { bg: 'bg_bookshelf', hat: 'hat_beret', prop: 'prop_pencil' });
    addProfile('u_sua', '수아', 'elementary', '이지영', 'chick',
      ['bg_spring', 'hat_flower', 'gl_star', 'prop_bouquet'],
      { bg: 'bg_spring', hat: 'hat_flower', prop: 'prop_bouquet' });
    addProfile('u_doyun', '도윤', 'middle', '이지영', 'rabbit',
      ['bg_cloud', 'neck_scarf', 'gl_sun'],
      { bg: 'bg_cloud', neck: 'neck_scarf' });
    addProfile('u_yuna', '유나', 'elementary', '이지영', 'bear',
      ['bg_peach', 'hat_ribbon'],
      { bg: 'bg_peach' });
    addProfile('u_seojun', '서준', 'elementary', '은경쌤', 'dog',
      ['bg_sky', 'prop_book'],
      { bg: 'bg_sky', prop: 'prop_book' });

    /* ---- 손으로 쓴 최근 인증 (피드에 보임) ---- */
    const e1 = addEntry('u_minjun', {
      title: '해리 포터와 마법사의 돌', author: 'J. K. 롤링', mins: 26,
      sentence: '네가 어떤 사람이 되느냐는 네가 어떤 선택을 하느냐에 달려 있다.',
      review: '해리가 마법학교에 들어가 친구들과 함께 철학의 돌을 지키는 모험이 정말 재미있었다. 겁이 많아 보이는 론이도 위험한 순간에 친구를 위해 용기를 내는 모습이 멋졌다. 덤블도어가 말한 선택에 관한 말이 가장 기억에 남는다. 나도 어떤 선택을 하느냐에 따라 멋진 사람이 되고 싶다.',
      teacherComment: '민준아, 덤블도어의 그 말을 제대로 읽었구나! 너의 선택을 응원할게 💛', tcMins: 12,
    });
    const e2 = addEntry('u_me', {
      title: '어린 왕자', author: '생텍쥐페리', mins: 52,
      sentence: '가장 중요한 것은 눈에 보이지 않아.',
      review: '어린 왕자가 장미를 사랑하면서도 왜 그렇게 외로워했는지 궁금했다. 여우가 길들인다는 말이 처음에는 어려웠는데, 내가 친구와 친해지는 것도 서로를 기다리고 기억해 주는 일이라는 걸 알게 됐다. 어른들은 숫자만 중요하게 생각하지만 어린 왕자는 진짜 소중한 것이 무엇인지 알려 준다. 나도 내 장미를 소중히 돌봐야겠다.',
      teacherComment: '서윤아, 길들인다는 것에 대한 네 생각이 정말 멋졌어! 이번 달 독서왕이야 🌟', tcMins: 20,
    });
    const e3 = addEntry('u_haeun', {
      title: '1984', author: '조지 오웰', mins: 130,
      sentence: '큰 형님이 너를 보고 있다.',
      review: '빅 브러더가 모든 것을 지켜보는 세상에서 윈스턴은 진실을 기록하려고 일기를 쓴다. 처음에는 공포감만 들었는데 점점 생각의 자유가 얼마나 소중한지 깨닫게 되었다. 언어를 줄여 생각까지 줄이려는 뉴스피크가 가장 무서웠다. 우리가 쓰는 말과 생각이 서로 이어져 있다는 점이 인상 깊었다. 스스로 생각하며 살아야겠다는 마음이 들었다. 그래도 희망은 오해받지 않는 곳에서 자란다는 말을 기억하고 싶다.',
      teacherComment: '하은아, 뉴스피크까지 짚어 낸 소감이 놀라워. 깊이 읽었다는 게 느껴져!', tcMins: 90,
    });
    const e4 = addEntry('u_jiho', {
      title: '불편한 편의점', author: '김호연', mins: 320,
      sentence: '우리는 모두 조금씩 불편하지만 괜찮습니다.',
      review: '독고 씨가 하는 말이 느려서 답답할 때도 있었지만 모두를 따뜻하게 대해 주는 모습이 좋았다. 편의점에 오는 손님들마다 사연이 있어서 읽는 내내 마음이 따뜻해졌다. 나도 동네 사람들에게 다정하게 말해야겠다.',
    });
    const e5 = addEntry('u_sua', {
      title: '샬롯의 거미줄', author: 'E. B. 화이트', mins: 60 * 22,
      sentence: '네가 내 친구여서 정말 다행이야, 윌버.',
      review: '윌버를 살리기 위해 샬롯이 지은 거미줄 글씨가 정말 신기했다. 거미를 무서워하던 펀도 샬롯을 소중한 친구로 생각하게 되는 장면이 좋았다. 친구를 위해 기꺼이 도와주는 샬롯이 멋졌다.',
      teacherComment: '수아야, 진짜 친구가 무엇인지 잘 읽었구나. 다음엔 어떤 책을 읽을까?', tcMins: 60 * 20,
    });
    const e6 = addEntry('u_doyun', {
      title: '아몬드', author: '손원평', mins: 60 * 30,
      sentence: '감정을 느끼지 못하는 것이 아니라, 느끼는 방법을 배우지 못한 것이다.',
      review: '감정을 잘 느끼지 못하는 윤재가 고니를 만나면서 조금씩 변하는 모습이 인상 깊었다. 눈물을 흘리지 않아도 마음이 아플 수 있다는 것을 알게 되었다. 사람을 이해한다는 건 그 사람의 감정을 느껴 보는 일이라는 생각이 들었다. 나도 친구의 입장에서 한 번 더 생각해 봐야겠다.',
    });
    const e7 = addEntry('u_yuna', {
      title: '마당을 나온 암탉', author: '황선미', mins: 60 * 34,
      sentence: '나는 한 번도 내 알을 품어 본 적이 없다.',
      review: '잎싹이가 양계장을 벗어나 당당하게 살아가는 이야기가 멋졌다. 초록이를 위해 최선을 다하는 엄마의 마음이 감동적이었다. 나도 내가 하고 싶은 일을 끝까지 해내고 싶다.',
    });
    const e8 = addEntry('u_me', {
      title: '마당을 나온 암탉', author: '황선미', mins: 60 * 24 * 3,
      review: '초록이 엄마가 알을 품지 않고 당당히 세상을 걸어가는 모습이 멋있었다. 나도 나만의 꿈을 찾아 용기 있게 나아가고 싶다. 마지막 장면에서 눈물이 났다.',
    });
    const e9 = addEntry('u_me', {
      title: '구름빵', author: '백희나', mins: 60 * 24 * 5,
      sentence: '오늘은 내가 구름빵을 만들어 볼래!',
      review: '구름빵을 먹으면 하늘을 날 수 있다는 이야기가 너무 재미있었다. 홍비와 홍시가 고양이에게 잡힌 아빠를 구하러 가는 장면이 손에 땀을 쥐게 했다. 구름빵을 먹고 둥둥 떠다니는 장면이 정말 신기했다. 우리 집에서도 구름빵을 만들면 좋겠다.',
    });
    const e10 = addEntry('u_me', {
      title: '플랜더스의 개', author: '위다', mins: 60 * 24 * 9,
      review: '네로와 파트라슈의 우정이 가슴이 뭉클했다. 어려운 상황에서도 서로를 지켜 주는 모습이 감동적이었다. 롤프 아저씨가 밀고한 장면에서는 화가 났다. 나도 파트라슈 같은 친구가 되고 싶다.',
    });

    /* ---- 댓글 · 공감 ---- */
    addComment(e1.id, 'u_me', '민준아 나도 해리 포터 읽고 싶어졌어! 최고야 👍', 18);
    addComment(e1.id, 'u_sua', '론이 용기 내는 장면 나도 좋아해!', 9);
    addReaction(e1.id, 'u_me', '❤️'); addReaction(e1.id, 'u_sua', '❤️'); addReaction(e1.id, 'u_jiho', '👍'); addReaction(e1.id, 'u_haeun', '✨');

    addComment(e2.id, 'u_minjun', '여우가 한 말이 나도 기억에 남아. 멋진 소감!', 40);
    addComment(e2.id, 'u_haeun', '길들인다는 표현을 이렇게 쓴 친구는 처음이야 ✨', 33);
    addComment(e2.id, 'u_jiho', '서윤아 나도 어린 왕자 빌려 읽을래!', 12);
    addReaction(e2.id, 'u_minjun', '❤️'); addReaction(e2.id, 'u_haeun', '❤️'); addReaction(e2.id, 'u_jiho', '❤️'); addReaction(e2.id, 'u_sua', '👍'); addReaction(e2.id, 'u_doyun', '✨');

    addComment(e3.id, 'u_doyun', '뉴스피크 진짜 무서운 이야기지… 잘 읽었다!', 120);
    addComment(e3.id, 'u_me', '와 이 책은 좀 어려워 보이는데 대단해!', 110);
    addComment(e3.id, 'u_minjun', '나도 고등학교 가면 꼭 읽어 볼래', 95);
    addReaction(e3.id, 'u_doyun', '❤️'); addReaction(e3.id, 'u_me', '✨'); addReaction(e3.id, 'u_jiho', '👍');

    addComment(e4.id, 'u_me', '독고 씨 말투가 느려도 마음은 제일 빠르지 😄', 300);
    addComment(e4.id, 'u_haeun', '나도 이 편의점 가 보고 싶어!', 260);
    addReaction(e4.id, 'u_me', '❤️'); addReaction(e4.id, 'u_haeun', '❤️'); addReaction(e4.id, 'u_sua', '✨');

    addComment(e5.id, 'u_yuna', '샬롯 멋있어… 나도 거미 좀 좋아하게 됐어!', 60 * 20);
    addComment(e5.id, 'u_me', '거미줄에 글씨를 쓰다니 신기하다!', 60 * 19);
    addReaction(e5.id, 'u_me', '❤️'); addReaction(e5.id, 'u_yuna', '👍'); addReaction(e5.id, 'u_jiho', '✨');

    addComment(e7.id, 'u_me', '잎싹이 정말 당당해! 나도 감동했어', 60 * 30);
    addReaction(e7.id, 'u_me', '❤️');

    /* ---- 나머지 인증은 문장 템플릿으로 채움 (책 수 맞추기) ---- */
    const FILLER = [
      '이야기가 정말 재미있어서 한 번에 다 읽었다. 주인공이 어려운 일을 겪을 때마다 어떻게 이겨 낼지 궁금했다.',
      '등장인물들의 마음이 잘 느껴져서 나도 함께 슬프고 기뻤다. 작가가 전하고 싶은 이야기가 무엇인지 생각해 보았다.',
      '책을 덮고 나서도 장면들이 계속 생각났다. 나라면 그 순간에 어떻게 했을지 상상해 보는 시간이 좋았다.',
      '생각보다 어렵게 느껴지는 부분도 있었지만 끝까지 읽고 나니 보람이 있었다. 다음에 다시 읽으면 더 많이 이해할 수 있을 것 같다.',
      '내가 몰랐던 것을 많이 알게 되었다. 책에서 본 내용을 가족에게 설명해 주었더니 나도 더 잘 기억하게 되었다.',
      '주인공의 선택이 옳았는지 친구와 이야기를 나눠 보고 싶은 책이었다. 여러 가지 생각이 들어서 오래 기억에 남을 것 같다.',
    ];
    const ELEM_BOOKS = ['틀려도 괜찮아', '아낌없이 주는 나무', '책 먹는 여우', '내 모자야', '개구리와 두꺼비는 친구', '신비한 문방구', '수일이와 수일이', '노잣돈 갚기 프로젝트', '분홍 문의 기적', '소문 바이러스', '피자 선거', '우등생 바이러스', '똥 세프가 돌아왔다!', '이상한 무인 아이스크림 가게', '잘못 뽑은 반장', '마술 딱지', '우리 반 갑질 해결사', '게임 중독자 최일구', '우당탕탕 2학년 3반', '겁보 만보', '변신돼지', '후딜딜 식당', '칭찬 샤워', '내가 없던 어느 밤에', '오백 년째 열다섯', '시간 고양이 1', '내 이름은 삐삐 롱스타킹', '푸른 사자 와니니', '강남 사장님', '복제인간 윤봉구'];
    const MIDDLE_BOOKS = ['기억 전달자', '페인트', '체리새우: 비밀글입니다', '죽이고 싶은 아이', '열다섯에 곰이라니', '클로버', '소녀 저격수', '시간을 파는 상점', '모범생의 생존법', '완득이', '구미호 식당', '지구 끝의 온실', '천 개의 파랑', '우리가 빛의 속도로 갈 수 없다면', '프로젝트 헤일메리', '여름을 한 입 베어 물었더니', '당연하게도 나는 너를', '스티커', '유진과 유진', '알로하, 나의 엄마들'];
    function fillerEntry(userId, bookIdx, mins) {
      const p = P[userId];
      const pool = p.level === 'elementary' ? ELEM_BOOKS : MIDDLE_BOOKS;
      const title = pool[bookIdx % pool.length];
      const extra = (p.level === 'elementary') ? '' : ' 책에서 다룬 사회의 문제를 우리 생활과 연결해서 생각해 보는 것이 새로웠다. 앞으로 비슷한 일을 보면 그냥 지나치지 않아야겠다.';
      const review = FILLER[bookIdx % FILLER.length] + ' ' + FILLER[(bookIdx + 2) % FILLER.length] + extra;
      if (state.entries.some(function (e) { return e.userId === userId && e.bookTitle === title; })) return null;
      return addEntry(userId, { title: title, author: '', mins: mins, review: review });
    }
    // 민준: 9권 (해리 포터 포함) — 8개 더
    [30, 150, 420, 60 * 26, 60 * 40, 60 * 52, 60 * 66, 60 * 80].forEach(function (m, i) { fillerEntry('u_minjun', i + 3, m); });
    // 하은: 7권 (1984 포함) — 6개 더
    [200, 60 * 28, 60 * 44, 60 * 58, 60 * 72, 60 * 90].forEach(function (m, i) { fillerEntry('u_haeun', i + 5, m); });
    // 지호: 6권 (불편한 편의점 포함) — 5개 더
    [60 * 25, 60 * 42, 60 * 56, 60 * 70, 60 * 88].forEach(function (m, i) { fillerEntry('u_jiho', i + 2, m); });
    // 수아: 4권 (샬롯 포함) — 3개 더
    [60 * 27, 60 * 46, 60 * 64].forEach(function (m, i) { fillerEntry('u_sua', i + 1, m); });
    // 도윤: 3권 (아몬드 포함) — 2개 더
    [60 * 48, 60 * 68].forEach(function (m, i) { fillerEntry('u_doyun', i + 1, m); });
    // 유나: 2권 (마당 포함) — 1개 더
    fillerEntry('u_yuna', 2, 60 * 50);
    // 서윤: 오래전 읽은 책 2권 더 (야구템 장만 포인트)
    [60 * 24 * 14, 60 * 24 * 21].forEach(function (m, i) { fillerEntry('u_me', i + 12, m); });
    // 서준(은경쌤 반): 4권
    [60 * 10, 60 * 30, 60 * 55, 60 * 75].forEach(function (m, i) { fillerEntry('u_seojun', i + 8, m); });

    /* ---- 서윤이 남긴 댓글 포인트 (이미 위 addComment 가 반영) ---- */
    /* ---- 보상 미션 ---- */
    const r3 = { id: 'rw_3', teacherName: '이지영', goalType: 'books', goalValue: 3, title: '편의점 3천원 기프티콘', memo: '이번 겨울 방학 3권 인증하면!', createdAt: iso(60 * 48), updatedAt: iso(60 * 48) };
    const r5 = { id: 'rw_5', teacherName: '이지영', goalType: 'books', goalValue: 5, title: '배스킨라빈스 싱글레귤러 기프티콘', memo: '이번 시즌 누적 기준!', createdAt: iso(60 * 47), updatedAt: iso(60 * 47) };
    const r10 = { id: 'rw_10', teacherName: '이지영', goalType: 'books', goalValue: 10, title: '읽고 싶은 책 1권 선물', memo: '10권 달성! 어떤 책을 고를까?', createdAt: iso(60 * 46), updatedAt: iso(60 * 46) };
    const rp = { id: 'rw_p', teacherName: '이지영', goalType: 'points', goalValue: 1500, title: '문화상품권 5천원', memo: '누적 1,500P 모으면!', createdAt: iso(60 * 45), updatedAt: iso(60 * 45) };
    const re = { id: 'rw_e', teacherName: '은경쌤', goalType: 'books', goalValue: 5, title: '마이쮸 기프티콘', memo: '은경쌤 반 전용 미션이에요', createdAt: iso(60 * 44), updatedAt: iso(60 * 44) };
    state.rewards = [r3, r5, r10, rp, re];
    state.claims = [{ rewardId: 'rw_3', userId: 'u_minjun', claimedAt: iso(60 * 20), claimedBy: '이지영' }];

    return state;
  };
})();
