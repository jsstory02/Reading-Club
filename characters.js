/* ==========================================================
   책갈피 — 동물 친구 캐릭터 & 꾸미기 아이템 (플랫 SVG · 연결형 동화 일러스트)
   8종 동물 + 모자/안경/목도리·옷/소품/배경
   ========================================================== */
(function () {
  'use strict';

  const ANIMALS = [
    { id: 'cat', name: '고양이' },
    { id: 'dog', name: '강아지' },
    { id: 'rabbit', name: '토끼' },
    { id: 'bear', name: '곰돌이' },
    { id: 'fox', name: '여우' },
    { id: 'panda', name: '판다' },
    { id: 'penguin', name: '펭귄' },
    { id: 'chick', name: '병아리' },
  ];

  const SLOTS = [
    { id: 'bg', name: '배경' },
    { id: 'hat', name: '모자' },
    { id: 'glasses', name: '안경' },
    { id: 'neck', name: '목도리·옷' },
    { id: 'prop', name: '손 소품' },
    { id: 'ride', name: '가구·탈것' },
  ];

  // 서버(SQL rc_items)와 같은 id · 이름 · 가격을 유지해야 합니다.
  const ITEMS = [
    { id: 'bg_mint', slot: 'bg', name: '민트', price: 60 },
    { id: 'bg_butter', slot: 'bg', name: '버터', price: 60 },
    { id: 'bg_sky', slot: 'bg', name: '하늘', price: 60 },
    { id: 'bg_peach', slot: 'bg', name: '피치', price: 60 },
    { id: 'bg_bookshelf', slot: 'bg', name: '책장', price: 120 },
    { id: 'bg_spring', slot: 'bg', name: '봄꽃', price: 120 },
    { id: 'bg_night', slot: 'bg', name: '별밤', price: 120 },
    { id: 'bg_cloud', slot: 'bg', name: '구름하늘', price: 120 },
    { id: 'bg_stadium', slot: 'bg', name: '야구장', price: 130 },
    { id: 'hat_ribbon', slot: 'hat', name: '리본', price: 80 },
    { id: 'hat_flower', slot: 'hat', name: '꽃핀', price: 80 },
    { id: 'hat_beret', slot: 'hat', name: '베레모', price: 100 },
    { id: 'hat_crown', slot: 'hat', name: '왕관', price: 150 },
    { id: 'hat_grad', slot: 'hat', name: '학사모', price: 180 },
    { id: 'hat_baseball', slot: 'hat', name: '야구 모자', price: 90 },
    { id: 'gl_round', slot: 'glasses', name: '동글안경', price: 80 },
    { id: 'gl_sun', slot: 'glasses', name: '선글라스', price: 100 },
    { id: 'gl_star', slot: 'glasses', name: '별안경', price: 120 },
    { id: 'neck_scarf', slot: 'neck', name: '스카프', price: 90 },
    { id: 'neck_tie', slot: 'neck', name: '넥타이', price: 90 },
    { id: 'neck_cape', slot: 'neck', name: '망토', price: 130 },
    { id: 'prop_pencil', slot: 'prop', name: '연필', price: 60 },
    { id: 'prop_book', slot: 'prop', name: '책', price: 70 },
    { id: 'prop_bouquet', slot: 'prop', name: '꽃다발', price: 130 },
    { id: 'prop_wand', slot: 'prop', name: '별지팡이', price: 150 },
    { id: 'prop_bat', slot: 'prop', name: '야구 배트', price: 100 },
    { id: 'prop_ball', slot: 'prop', name: '야구공', price: 80 },
    { id: 'prop_poop', slot: 'prop', name: '응가', price: 100 },
    { id: 'ride_chair', slot: 'ride', name: '원목 의자', price: 120 },
    { id: 'ride_sofa', slot: 'ride', name: '포근 소파', price: 180 },
    { id: 'ride_bed', slot: 'ride', name: '구름 침대', price: 220 },
    { id: 'ride_car', slot: 'ride', name: '붕붕 자동차', price: 280 },
  ];

  function starPath(cx, cy, R, r, n) {
    n = n || 5;
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const rad = (Math.PI / n) * i - Math.PI / 2;
      const rr = i % 2 ? r : R;
      d += (i ? 'L' : 'M') + (cx + Math.cos(rad) * rr).toFixed(1) + ' ' + (cy + Math.sin(rad) * rr).toFixed(1);
    }
    return d + 'Z';
  }

  /* ---------- 배경 ---------- */
  const BGS = {
    cream: '#FAF1DF',
    bg_mint: '#D9F0E2',
    bg_butter: '#FFEEB9',
    bg_sky: '#D7EAFB',
    bg_peach: '#FFDFCE',
    bg_stadium: '#D8ECF8',
  };
  function bgLayer(id) {
    const fill = BGS[id] || BGS.cream;
    let deco = '';
    if (id === 'bg_bookshelf') {
      deco =
        '<rect x="0" y="93" width="120" height="5" fill="#D9B98C"/>' +
        '<rect x="7" y="70" width="9" height="23" rx="1.5" fill="#F29C8B"/>' +
        '<rect x="17" y="63" width="8" height="30" rx="1.5" fill="#8FBFD8"/>' +
        '<rect x="26" y="72" width="10" height="21" rx="1.5" fill="#F4C95D"/>' +
        '<rect x="84" y="66" width="9" height="27" rx="1.5" fill="#B8A3D9"/>' +
        '<rect x="94" y="72" width="9" height="21" rx="1.5" fill="#9AD0A8"/>' +
        '<rect x="104" y="60" width="9" height="33" rx="1.5" fill="#F2A48F"/>' +
        '<rect x="0" y="114" width="120" height="4" fill="#E8CDA4"/>';
    } else if (id === 'bg_spring') {
      deco =
        '<rect x="0" y="106" width="120" height="14" fill="#BFE0A8"/>' +
        '<path d="M15 100 v10 M105 102 v8" stroke="#7DB89A" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="15" cy="97" r="4.6" fill="#F7A8B8"/><circle cx="15" cy="97" r="1.8" fill="#FFE27A"/>' +
        '<circle cx="105" cy="99" r="4.2" fill="#FFFDF8"/><circle cx="105" cy="99" r="1.7" fill="#FFD45E"/>' +
        '<circle cx="24" cy="111" r="2.4" fill="#F7A8B8"/><circle cx="92" cy="112" r="2.4" fill="#FFE27A"/>' +
        '<circle cx="8" cy="112" r="2" fill="#FFFDF8"/>';
    } else if (id === 'bg_night') {
      deco =
        '<path d="M0 104 Q30 92 60 100 T120 94 V120 H0 Z" fill="#3C4E80"/>' +
        '<circle cx="99" cy="24" r="11" fill="#FFE9A8"/><circle cx="94" cy="20" r="10" fill="#31406B"/>' +
        '<g fill="#FFE9A8">' +
        '<circle cx="16" cy="20" r="1.8"/><circle cx="36" cy="13" r="1.4"/><circle cx="24" cy="42" r="1.2"/>' +
        '<circle cx="104" cy="50" r="1.6"/><circle cx="12" cy="72" r="1.3"/><circle cx="108" cy="72" r="1.4"/>' +
        '<circle cx="46" cy="22" r="1"/><circle cx="78" cy="46" r="1.1"/></g>';
    } else if (id === 'bg_stadium') {
      const dots = ['#F28A9B', '#FFE27A', '#FFFFFF', '#7FB5E0', '#F5A65C'];
      let crowd = '';
      for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) crowd += '<circle cx="' + (6 + i * 9.6 + (r ? 4 : 0)).toFixed(1) + '" cy="' + (38 + r * 10) + '" r="2.6" fill="' + dots[(i + r * 2) % dots.length] + '"/>';
      deco =
        '<rect x="0" y="28" width="120" height="32" fill="#BFD5E8"/>' +
        '<rect x="0" y="28" width="120" height="4" fill="#9DBAD4"/>' +
        crowd +
        '<rect x="0" y="58" width="120" height="6" fill="#8FA9C4"/>' +
        '<rect x="0" y="64" width="120" height="56" fill="#8FD082"/>' +
        '<rect x="0" y="78" width="120" height="9" fill="#82C676"/>' +
        '<rect x="0" y="96" width="120" height="9" fill="#82C676"/>' +
        '<path d="M60 118 L8 68 M60 118 L112 68" stroke="#FFFFFF" stroke-width="2.2" opacity="0.9" stroke-linecap="round"/>' +
        '<rect x="14" y="86" width="8" height="8" fill="#FFFDF8" transform="rotate(45 18 90)"/>' +
        '<rect x="52" y="84" width="9" height="9" fill="#FFFDF8" transform="rotate(45 56.5 88.5)"/>' +
        '<rect x="94" y="86" width="8" height="8" fill="#FFFDF8" transform="rotate(45 98 90)"/>' +
        '<path d="M102 18 v17" stroke="#8A6C52" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M102 18 l12 4 l-12 4 Z" fill="#F2A24A"/>';
    } else if (id === 'bg_cloud') {
      deco =
        '<g fill="#FFFFFF" opacity="0.92">' +
        '<ellipse cx="26" cy="27" rx="18" ry="9"/><ellipse cx="40" cy="21" rx="12" ry="8"/>' +
        '<ellipse cx="94" cy="36" rx="18" ry="8"/><ellipse cx="80" cy="31" rx="11" ry="7"/>' +
        '<ellipse cx="22" cy="105" rx="16" ry="7"/><ellipse cx="100" cy="100" rx="15" ry="7"/></g>';
    }
    return '<rect width="120" height="120" fill="' + fill + '"/>' + deco;
  }

  /* ---------- 공통 표정 & 포동포동 연결형 실루엣 ---------- */
  // 머리와 몸통이 끊기지 않고 한 덩어리로 매끄럽게 이어지는 동글동글 오뚝이형(chibi plush)
  function plushBodyPath() {
    return 'M60 32 C82 32 95 45 95 62 C95 72 90 79 84 83 C91 90 95 100 94 114 C94 118 89 120 82 120 L38 120 C31 120 26 118 26 114 C25 100 29 90 36 83 C30 79 25 72 25 62 C25 45 38 32 60 32 Z';
  }
  function eyes(y) {
    return (
      '<ellipse cx="46.5" cy="' + y + '" rx="4.6" ry="5.1" fill="#3E3028"/>' +
      '<ellipse cx="73.5" cy="' + y + '" rx="4.6" ry="5.1" fill="#3E3028"/>' +
      '<circle cx="44.9" cy="' + (y - 1.9) + '" r="1.9" fill="#FFFFFF"/>' +
      '<circle cx="71.9" cy="' + (y - 1.9) + '" r="1.9" fill="#FFFFFF"/>' +
      '<circle cx="48.1" cy="' + (y + 1.8) + '" r="0.95" fill="#FFFFFF" opacity="0.8"/>' +
      '<circle cx="75.1" cy="' + (y + 1.8) + '" r="0.95" fill="#FFFFFF" opacity="0.8"/>'
    );
  }
  function blush(y, color) {
    color = color || '#FF9EA0';
    return (
      '<ellipse cx="36" cy="' + y + '" rx="5.8" ry="3.4" fill="' + color + '" opacity="0.65"/>' +
      '<ellipse cx="84" cy="' + y + '" rx="5.8" ry="3.4" fill="' + color + '" opacity="0.65"/>'
    );
  }
  function smile(y, stroke) {
    stroke = stroke || '#5B4033';
    return '<path d="M60 ' + y + ' q-3.8 4.2 -6.8 1.2 M60 ' + y + ' q3.8 4.2 6.8 1.2" stroke="' + stroke + '" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function paws(color, stroke) {
    return (
      '<ellipse cx="42" cy="100" rx="6.6" ry="4.6" fill="' + color + '" stroke="' + stroke + '" stroke-width="1.6" transform="rotate(14 42 100)"/>' +
      '<ellipse cx="78" cy="100" rx="6.6" ry="4.6" fill="' + color + '" stroke="' + stroke + '" stroke-width="1.6" transform="rotate(-14 78 100)"/>'
    );
  }
  function feet(color, stroke) {
    return (
      '<ellipse cx="46" cy="117" rx="8.2" ry="4.2" fill="' + color + '" stroke="' + stroke + '" stroke-width="1.5"/>' +
      '<ellipse cx="74" cy="117" rx="8.2" ry="4.2" fill="' + color + '" stroke="' + stroke + '" stroke-width="1.5"/>'
    );
  }

  const ANIMAL_ART = {
    cat: function () {
      const f = '#F7C78F', st = '#D89A5B';
      return (
        // 귀
        '<path d="M31 46 L27 20 L51 34 Z" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M89 46 L93 20 L69 34 Z" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M34 42 L32 28 L46 35 Z" fill="#F9C1BF"/>' +
        '<path d="M86 42 L88 28 L74 35 Z" fill="#F9C1BF"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 배
        '<ellipse cx="60" cy="105" rx="18" ry="13" fill="#FFF5E6"/>' +
        // 이마 줄무늬
        '<path d="M53 38 l2.5 6.5 M60 36 v8 M67 38 l-2.5 6.5" stroke="#DF9F5E" stroke-width="2.4" stroke-linecap="round"/>' +
        // 수염
        '<path d="M23 64 l10 2 M22 72 l11 -0.5 M97 64 l-10 2 M98 72 l-11 -0.5" stroke="#C98D52" stroke-width="1.6" stroke-linecap="round"/>' +
        blush(70) + eyes(61) +
        '<path d="M56.5 68.5 h7 l-3.5 4 Z" fill="#EB8288"/>' +
        smile(72.5) +
        paws('#FCE0BE', st) + feet('#FCE0BE', st)
      );
    },
    dog: function () {
      const f = '#ECCAA2', ear = '#C48E60', st = '#A97449';
      return (
        // 늘어진 둥근 강아지 귀
        '<ellipse cx="26" cy="59" rx="10" ry="19" fill="' + ear + '" stroke="' + st + '" stroke-width="2" transform="rotate(14 26 59)"/>' +
        '<ellipse cx="94" cy="59" rx="10" ry="19" fill="' + ear + '" stroke="' + st + '" stroke-width="2" transform="rotate(-14 94 59)"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 배 & 주둥이 크림톤
        '<ellipse cx="60" cy="105" rx="18" ry="13" fill="#FFF7EC"/>' +
        '<ellipse cx="60" cy="73" rx="15" ry="10" fill="#FFF7EC"/>' +
        // 혀 빼꼼 살짝
        '<path d="M57 76.5 q3 5.5 6 0" fill="#F2949A"/>' +
        blush(70) + eyes(60) +
        '<ellipse cx="60" cy="68.5" rx="5.2" ry="4" fill="#4E382C"/>' +
        '<ellipse cx="58.4" cy="67.2" rx="1.6" ry="1" fill="#FFFFFF" opacity="0.5"/>' +
        smile(72.5) +
        paws('#FFF4E4', st) + feet('#C48E60', st)
      );
    },
    rabbit: function () {
      // 흰 토끼가 크림 배경에서도 또렷하도록 따뜻한 살구빛 테두리 적용
      const f = '#FFFDF9', st = '#DFB6B0';
      return (
        // 긴 귀
        '<ellipse cx="46" cy="24" rx="8.6" ry="20" fill="' + f + '" stroke="' + st + '" stroke-width="2"/>' +
        '<ellipse cx="74" cy="24" rx="8.6" ry="20" fill="' + f + '" stroke="' + st + '" stroke-width="2"/>' +
        '<ellipse cx="46" cy="25" rx="4.3" ry="13" fill="#FAD0D4"/>' +
        '<ellipse cx="74" cy="25" rx="4.3" ry="13" fill="#FAD0D4"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 배
        '<ellipse cx="60" cy="105" rx="17" ry="12" fill="#FFF0F1"/>' +
        blush(71, '#F8B4BD') + eyes(61) +
        '<path d="M56.5 68.5 h7 l-3.5 3.8 Z" fill="#EE9AA5"/>' +
        smile(72.3, '#805A5A') +
        paws('#FFFFFF', st) + feet('#FAD0D4', st)
      );
    },
    bear: function () {
      const f = '#CE9E71', st = '#9B6D46';
      return (
        // 동글 곰돌이 귀
        '<circle cx="34" cy="36" r="11.5" fill="' + f + '" stroke="' + st + '" stroke-width="2"/>' +
        '<circle cx="86" cy="36" r="11.5" fill="' + f + '" stroke="' + st + '" stroke-width="2"/>' +
        '<circle cx="34" cy="36" r="5.6" fill="#F2D7B9"/>' +
        '<circle cx="86" cy="36" r="5.6" fill="#F2D7B9"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 배 & 주둥이
        '<ellipse cx="60" cy="105" rx="18" ry="13" fill="#F3DAC0"/>' +
        '<ellipse cx="60" cy="73" rx="14.5" ry="9.8" fill="#F6E3CE"/>' +
        blush(70, '#F4A29A') + eyes(60) +
        '<ellipse cx="60" cy="68.5" rx="5" ry="3.8" fill="#4C3529"/>' +
        '<ellipse cx="58.4" cy="67.2" rx="1.5" ry="0.9" fill="#FFFFFF" opacity="0.5"/>' +
        smile(72.3) +
        paws('#E4BC93', st) + feet('#B8865A', st)
      );
    },
    fox: function () {
      const f = '#F39B5B', st = '#C46F34';
      return (
        // 여우 귀
        '<path d="M30 46 L23 18 L51 34 Z" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M90 46 L97 18 L69 34 Z" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M34 42 L30 27 L45 35 Z" fill="#FFF1E2"/>' +
        '<path d="M86 42 L90 27 L75 35 Z" fill="#FFF1E2"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 흰 볼 & 배 (부드럽게 연결)
        '<path d="M27 65 Q42 63 60 72 Q78 63 93 65 C93 74 88 80 82 83 C88 89 92 99 91 114 C91 117 85 119 78 119 L42 119 C35 119 29 117 29 114 C28 99 32 89 38 83 C32 80 27 74 27 65 Z" fill="#FFF8EF"/>' +
        blush(74, '#F8AA9E') + eyes(60) +
        '<ellipse cx="60" cy="69" rx="4.7" ry="3.6" fill="#46342B"/>' +
        '<ellipse cx="58.6" cy="67.8" rx="1.4" ry="0.9" fill="#FFFFFF" opacity="0.5"/>' +
        smile(72.6) +
        paws('#543D32', '#3F2D24') + feet('#543D32', '#3F2D24')
      );
    },
    panda: function () {
      const st = '#4A4340';
      return (
        // 귀
        '<circle cx="33" cy="36" r="11.5" fill="#3F3937"/>' +
        '<circle cx="87" cy="36" r="11.5" fill="#3F3937"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="#FFFDF9" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 검정 배/어깨 패치 (귀엽게 이어진 조끼처럼!)
        '<path d="M35 83 Q60 91 85 83 C91 90 94 100 93 114 C93 117 88 119 82 119 L38 119 C32 119 27 117 27 114 C26 100 29 90 35 83 Z" fill="#3F3937"/>' +
        '<ellipse cx="60" cy="107" rx="16" ry="11.5" fill="#FFFDF9"/>' +
        // 눈 패치
        '<ellipse cx="46" cy="61" rx="9" ry="10.2" fill="#3F3937" transform="rotate(16 46 61)"/>' +
        '<ellipse cx="74" cy="61" rx="9" ry="10.2" fill="#3F3937" transform="rotate(-16 74 61)"/>' +
        '<circle cx="46.5" cy="60.5" r="3.9" fill="#FFFDF9"/><circle cx="47.2" cy="61.2" r="2.3" fill="#2A2422"/>' +
        '<circle cx="45.6" cy="59.4" r="1.2" fill="#FFFFFF"/>' +
        '<circle cx="73.5" cy="60.5" r="3.9" fill="#FFFDF9"/><circle cx="72.8" cy="61.2" r="2.3" fill="#2A2422"/>' +
        '<circle cx="72.4" cy="59.4" r="1.2" fill="#FFFFFF"/>' +
        blush(73, '#F9B0B4') +
        '<ellipse cx="60" cy="70.5" rx="4.4" ry="3.2" fill="#3F3937"/>' +
        smile(73.5, '#3F3937') +
        paws('#3F3937', '#2D2826') + feet('#3F3937', '#2D2826')
      );
    },
    penguin: function () {
      const f = '#5B7DA6', st = '#3F5D82';
      return (
        // 머리 위 동글 털
        '<path d="M56 35 q0 -9 7.5 -9 q-2.6 4.2 0.8 9 Z" fill="' + f + '" stroke="' + st + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        // 연결된 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 얼굴 & 배 흰색 (하트 라인 느낌!)
        '<path d="M35 61 C35 48 49 43 60 51 C71 43 85 48 85 61 C85 73 79 79 75 82 C83 89 86 101 84 114 C84 117 74 119 60 119 C46 119 36 117 36 114 C34 101 37 89 45 82 C41 79 35 73 35 61 Z" fill="#FFFDF9"/>' +
        // 짧은 날개 (몸통 아래쪽에 찰싹!)
        '<ellipse cx="30" cy="99" rx="6.2" ry="11.5" fill="' + f + '" stroke="' + st + '" stroke-width="1.8" transform="rotate(20 30 99)"/>' +
        '<ellipse cx="90" cy="99" rx="6.2" ry="11.5" fill="' + f + '" stroke="' + st + '" stroke-width="1.8" transform="rotate(-20 90 99)"/>' +
        blush(71, '#F9B3AC') + eyes(60) +
        // 통통한 부리
        '<path d="M53.5 67.5 Q60 64 66.5 67.5 Q63.5 75.5 60 76.5 Q56.5 75.5 53.5 67.5 Z" fill="#F9AA3F" stroke="#D98223" stroke-width="1.5" stroke-linejoin="round"/>' +
        feet('#F9AA3F', '#D98223')
      );
    },
    chick: function () {
      // 병아리: 머리에 날개가 붙어 보이지 않도록 아래쪽 몸통 옆(y=101)에 귀엽게 찰싹!
      const f = '#FFE584', st = '#DFA834';
      return (
        // 앙증맞은 머리털
        '<path d="M60 33 q-5 -9 -9 -4 M60 33 q3 -10 8.5 -7" stroke="' + st + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        // 연결된 오뚝이 몸 + 머리
        '<path d="' + plushBodyPath() + '" fill="' + f + '" stroke="' + st + '" stroke-width="2" stroke-linejoin="round"/>' +
        // 배 하이라이트
        '<ellipse cx="60" cy="105" rx="18" ry="12.5" fill="#FFF3BD"/>' +
        // 몸통 아래쪽에 딱 붙은 짧은 아기 날개 (y=101!)
        '<ellipse cx="32" cy="101" rx="7" ry="10.5" fill="#FAD45A" stroke="' + st + '" stroke-width="1.8" transform="rotate(24 32 101)"/>' +
        '<ellipse cx="88" cy="101" rx="7" ry="10.5" fill="#FAD45A" stroke="' + st + '" stroke-width="1.8" transform="rotate(-24 88 101)"/>' +
        blush(72, '#FF9E94') + eyes(61) +
        // 귀엽고 둥근 부리
        '<path d="M53.5 68 Q60 65 66.5 68 Q63 76 60 77 Q57 76 53.5 68 Z" fill="#F8A33A" stroke="#D97C1F" stroke-width="1.4" stroke-linejoin="round"/>' +
        // 조그만 주황 발
        feet('#F8A33A', '#D97C1F')
      );
    },
  };

  /* ---------- 꾸미기 아이템 ---------- */
  const ITEM_ART = {
    hat_ribbon:
      '<g transform="translate(83 36) rotate(16)"><path d="M0 0 L-12 -6.5 L-12 6.5 Z" fill="#F28A9B" stroke="#C95F72" stroke-width="1.4" stroke-linejoin="round"/><path d="M0 0 L12 -6.5 L12 6.5 Z" fill="#F28A9B" stroke="#C95F72" stroke-width="1.4" stroke-linejoin="round"/><circle r="3.8" fill="#E26E82"/></g>',
    hat_flower:
      '<g transform="translate(84 40)"><circle cx="0" cy="-5.8" r="4.1" fill="#FFB3C1"/><circle cx="5.5" cy="-1.8" r="4.1" fill="#FFB3C1"/><circle cx="3.4" cy="4.7" r="4.1" fill="#FFB3C1"/><circle cx="-3.4" cy="4.7" r="4.1" fill="#FFB3C1"/><circle cx="-5.5" cy="-1.8" r="4.1" fill="#FFB3C1"/><circle r="3" fill="#FFE27A"/></g>',
    hat_beret:
      '<g transform="rotate(-8 58 35)"><ellipse cx="58" cy="35" rx="26" ry="10.5" fill="#D95F5F" stroke="#AE4141" stroke-width="1.6"/><rect x="53" y="21" width="5" height="7" rx="2.5" fill="#AE4141"/><path d="M35 40 q23 6.5 46 0" stroke="#AE4141" stroke-width="2" fill="none" stroke-linecap="round"/></g>',
    hat_crown:
      '<path d="M39 40 L35 17 L48 28 L60 12 L72 28 L85 17 L81 40 Z" fill="#FFD45E" stroke="#D69B24" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<rect x="39" y="36" width="42" height="5" rx="2.5" fill="#F2BE45"/>' +
      '<circle cx="60" cy="29" r="3.1" fill="#F07A7A"/><circle cx="46" cy="33" r="2.1" fill="#7BBFDF"/><circle cx="74" cy="33" r="2.1" fill="#7BBFDF"/>',
    hat_grad:
      '<path d="M60 13 L92 25 L60 37 L28 25 Z" fill="#3F3B3A"/><rect x="44" y="33" width="32" height="8.5" rx="3" fill="#3F3B3A"/>' +
      '<path d="M84 27 q8 6 6 18" stroke="#F4C542" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="90" cy="46" r="3.2" fill="#F4C542"/>',
    hat_baseball:
      '<g>' +
      '<path d="M29 46 Q29 17 60 17 Q91 17 91 46 Z" fill="#3B5686"/>' +
      '<path d="M60 17 V44 M44 22 Q50 30 50 43 M76 22 Q70 30 70 43" stroke="#2C436C" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="60" cy="17" r="3.4" fill="#D9574F"/>' +
      '<path d="M25 47 Q60 37 95 47 Q96 57 60 52 Q24 57 25 47 Z" fill="#D9574F" stroke="#B8433C" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="' + starPath(60, 32, 5, 2.3) + '" fill="#FFF3D2"/>' +
      '</g>',
    gl_round:
      '<g fill="rgba(255,255,255,0.35)" stroke="#4A3B32" stroke-width="2.4"><circle cx="46.5" cy="61" r="10"/><circle cx="73.5" cy="61" r="10"/><path d="M56.5 61 q3.5 -3 7 0" fill="none"/></g>',
    gl_sun:
      '<path d="M35.5 56 h21 v7 q0 8 -9 8 h-3 q-9 0 -9 -8 Z" fill="#3F3B3A"/><path d="M63.5 56 h21 v7 q0 8 -9 8 h-3 q-9 0 -9 -8 Z" fill="#3F3B3A"/>' +
      '<path d="M56.5 58 h7" stroke="#3F3B3A" stroke-width="2.4"/>' +
      '<path d="M40.5 60 l6 -2" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.55"/><path d="M68.5 60 l6 -2" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.55"/>',
    gl_star:
      '<g fill="rgba(255,240,170,0.55)" stroke="#E8A23C" stroke-width="2" stroke-linejoin="round">' +
      '<path d="' + starPath(46.5, 61, 10, 4.6) + '"/><path d="' + starPath(73.5, 61, 10, 4.6) + '"/></g>' +
      '<path d="M56 61 q4 -3 8 0" stroke="#E8A23C" stroke-width="2" fill="none"/>',
    neck_scarf:
      '<path d="M32 82 q28 13 56 0 l-1 11 q-27 12 -54 0 Z" fill="#F08C7A" stroke="#C95E4B" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M70 91 l9 2 l-3.5 18 l-9 -2 Z" fill="#E87867" stroke="#C95E4B" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M35 86 q25 10.5 50 0" stroke="#FBE7D8" stroke-width="2.2" fill="none"/>',
    neck_tie:
      '<path d="M52 84 L68 84 L64 93 L56 93 Z" fill="#5A86C4"/><path d="M56 93 L64 93 L67.5 111 L60 108 L52.5 111 Z" fill="#4E79B8"/>',
    neck_cape:
      '<path d="M27 87 Q60 99 93 87 L101 117 Q60 110 19 117 Z" fill="#C95B5B"/><circle cx="60" cy="93" r="4" fill="#FFD45E"/>',
    prop_pencil:
      '<g transform="translate(99 93) rotate(30)"><rect x="-4" y="-22" width="8" height="30" rx="1.5" fill="#FFD45E"/><rect x="-4" y="8" width="8" height="6" rx="1.5" fill="#F7B6A0"/><path d="M-4 -22 L0 -32 L4 -22 Z" fill="#E8C29A"/><path d="M-1.4 -27 L0 -32 L1.4 -27 Z" fill="#5C4436"/><rect x="-4" y="-9" width="8" height="3" fill="#F0A93B"/></g>',
    prop_book:
      '<g transform="translate(27 99) rotate(-10)"><rect x="-16" y="-12" width="32" height="23" rx="3" fill="#FFFFFF" stroke="#8A6C52" stroke-width="2"/><path d="M0 -12 V11" stroke="#8A6C52" stroke-width="2"/><path d="M-11 -6 H-3.5 M-11 -0.5 H-4.5 M3.5 -6 H11 M3.5 -0.5 H10" stroke="#C9B39B" stroke-width="2" stroke-linecap="round"/><rect x="-16" y="-16" width="32" height="4.8" rx="2" fill="#5A86C4"/></g>',
    prop_bouquet:
      '<g transform="translate(27 100)"><path d="M0 0 L-4 -15 M0 0 L2 -17 M0 0 L7 -13" stroke="#7DB89A" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="-5" cy="-16" r="4" fill="#FFB3C1"/><circle cx="-5" cy="-16" r="1.6" fill="#FFE27A"/><circle cx="3" cy="-19" r="4.4" fill="#FFD45E"/><circle cx="3" cy="-19" r="1.7" fill="#F08C7A"/><circle cx="9" cy="-14" r="3.8" fill="#C9B6EE"/><circle cx="9" cy="-14" r="1.5" fill="#FFE27A"/><path d="M-7 -2 L7 -2 L4 8 L-4 8 Z" fill="#F2B6C4"/></g>',
    prop_wand:
      '<g transform="translate(97 95) rotate(24)"><rect x="-2.2" y="-16" width="4.4" height="34" rx="2" fill="#C9A26B"/><path d="' + starPath(0, -23, 10, 4.6) + '" fill="#FFE27A" stroke="#E8A23C" stroke-width="2" stroke-linejoin="round"/></g>',
    prop_bat:
      '<g transform="translate(97 94) rotate(26)">' +
      '<path d="M-2.6 15 L-2.6 -1 Q-6.8 -14 -4.4 -25 Q0 -32 4.4 -25 Q6.8 -14 2.6 -1 L2.6 15 Z" fill="#E8BD82" stroke="#B98549" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M-2.4 -1 L2.4 -1 L2.2 10 L-2.2 10 Z" fill="#8A5A36"/>' +
      '<path d="M-3.2 11 L3.2 11 L3.2 15 Q3.2 18 0 18 Q-3.2 18 -3.2 15 Z" fill="#8A5A36"/>' +
      '<path d="M-2.8 -19 q2.8 -4 5.6 0" stroke="#F4DDB6" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '</g>',
    prop_ball:
      '<g transform="translate(26 100)">' +
      '<circle r="12" fill="#FFFDF8" stroke="#B9A992" stroke-width="1.8"/>' +
      '<path d="M-7.8 -7.8 q5 7.8 0 15.6 M7.8 -7.8 q-5 7.8 0 15.6" stroke="#E0605A" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M-8.8 -3.2 l2 1.3 M-8.6 3.1 l2 -1.1 M8.8 -3.2 l-2 1.3 M8.6 3.1 l-2 -1.1" stroke="#E0605A" stroke-width="1.6" stroke-linecap="round"/>' +
      '</g>',
    prop_poop:
      '<g transform="translate(97 99)">' +
      // 반짝이 장식
      '<path d="' + starPath(10, -17, 3.6, 1.5, 4) + '" fill="#FFD45E"/>' +
      // 귀엽게 3단 또아리를 튼 웃는 응가 캐릭터!
      '<ellipse cx="0" cy="8.5" rx="13.5" ry="6.2" fill="#9A6B4A" stroke="#6E472D" stroke-width="1.6"/>' +
      '<ellipse cx="0" cy="2" rx="10.2" ry="5.6" fill="#A67552" stroke="#6E472D" stroke-width="1.6"/>' +
      '<path d="M-6 -1 Q-5.5 -8.5 1.5 -10 Q0 -6.5 2 -5 Q7 -3.5 6.5 -1 Z" fill="#B2805B" stroke="#6E472D" stroke-width="1.6" stroke-linejoin="round"/>' +
      // 반짝 눈 + 볼터치 + 활짝 웃음
      '<circle cx="-4" cy="2.2" r="1.9" fill="#3B2518"/><circle cx="-4.5" cy="1.6" r="0.7" fill="#FFFFFF"/>' +
      '<circle cx="4" cy="2.2" r="1.9" fill="#3B2518"/><circle cx="3.5" cy="1.6" r="0.7" fill="#FFFFFF"/>' +
      '<ellipse cx="-7.2" cy="5.2" rx="1.9" ry="1.1" fill="#F6A2A0" opacity="0.8"/>' +
      '<ellipse cx="7.2" cy="5.2" rx="1.9" ry="1.1" fill="#F6A2A0" opacity="0.8"/>' +
      '<path d="M-2.2 5.4 Q0 7.6 2.2 5.4" stroke="#3B2518" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
      '</g>',
  };

  // 2D 가구·탈것 레이어 (캐릭터 뒤/아래에 깔아 배를 가로지르지 않게 자연스럽게 배치)
  const RIDE_ART_BACK = {
    ride_chair:
      '<rect x="26" y="48" width="68" height="44" rx="7" fill="#C99663" stroke="#9B6D46" stroke-width="2"/>' +
      '<rect x="33" y="55" width="54" height="28" rx="4" fill="#D7A774"/>' +
      '<rect x="24" y="90" width="72" height="11" rx="4" fill="#B5804F" stroke="#8C5E36" stroke-width="1.8"/>' +
      '<rect x="29" y="101" width="9" height="17" rx="2" fill="#9B6D46"/><rect x="82" y="101" width="9" height="17" rx="2" fill="#9B6D46"/>',
    ride_sofa:
      '<rect x="10" y="58" width="100" height="36" rx="14" fill="#7CA895" stroke="#5A8371" stroke-width="2"/>' +
      '<rect x="8" y="80" width="104" height="24" rx="10" fill="#9AC5B2" stroke="#5A8371" stroke-width="2"/>' +
      '<rect x="8" y="72" width="17" height="32" rx="7" fill="#7CA895" stroke="#5A8371" stroke-width="1.8"/>' +
      '<rect x="95" y="72" width="17" height="32" rx="7" fill="#7CA895" stroke="#5A8371" stroke-width="1.8"/>' +
      '<rect x="18" y="104" width="10" height="12" rx="3" fill="#8A6443"/><rect x="92" y="104" width="10" height="12" rx="3" fill="#8A6443"/>',
    ride_bed:
      '<rect x="12" y="50" width="96" height="58" rx="10" fill="#D8B68C" stroke="#A68258" stroke-width="2"/>' +
      '<rect x="18" y="64" width="84" height="38" rx="8" fill="#FFFDF8" stroke="#D8C8B4" stroke-width="1.6"/>' +
      '<rect x="26" y="56" width="68" height="18" rx="8" fill="#DDEEFF" stroke="#AAC4DE" stroke-width="1.5"/>',
    ride_car:
      '<rect x="14" y="76" width="92" height="30" rx="10" fill="#D6584C" stroke="#A83E34" stroke-width="2"/>' +
      '<rect x="20" y="70" width="80" height="12" rx="5" fill="#FFF6E5" stroke="#D8C8B4" stroke-width="1.4"/>' +
      '<circle cx="28" cy="109" r="9" fill="#3A3533"/><circle cx="28" cy="109" r="4" fill="#EEEEEE"/>' +
      '<circle cx="92" cy="109" r="9" fill="#3A3533"/><circle cx="92" cy="109" r="4" fill="#EEEEEE"/>',
  };
  const RIDE_ART_FRONT = {
    ride_bed:
      '<rect x="14" y="103" width="92" height="16" rx="8" fill="#FFC7A2" stroke="#D99870" stroke-width="1.6"/>' +
      '<path d="M18 108 Q60 113 102 108" stroke="#FFE3CE" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
    ride_car:
      '<rect x="12" y="102" width="96" height="14" rx="7" fill="#E86B5E" stroke="#B6493E" stroke-width="1.6"/>' +
      '<circle cx="23" cy="109" r="4.2" fill="#FFE99A"/><circle cx="97" cy="109" r="4.2" fill="#FFE99A"/>' +
      '<circle cx="60" cy="105" r="5" fill="#4A4440"/><circle cx="60" cy="105" r="2.2" fill="#8C847E"/>',
  };

  function avatarSvg(animal, equipped, opts) {
    opts = opts || {};
    const eq = equipped || {};
    const art = ANIMAL_ART[animal] || ANIMAL_ART.cat;
    let layers = bgLayer(eq.bg || 'cream');
    if (eq.ride && RIDE_ART_BACK[eq.ride]) layers += RIDE_ART_BACK[eq.ride];
    layers += art();
    if (eq.neck && ITEM_ART[eq.neck]) layers += ITEM_ART[eq.neck];
    if (eq.glasses && ITEM_ART[eq.glasses]) layers += ITEM_ART[eq.glasses];
    if (eq.hat && ITEM_ART[eq.hat]) layers += ITEM_ART[eq.hat];
    if (eq.prop && ITEM_ART[eq.prop]) layers += ITEM_ART[eq.prop];
    if (eq.ride && RIDE_ART_FRONT[eq.ride]) layers += RIDE_ART_FRONT[eq.ride];
    const a = ANIMALS.find(function (x) { return x.id === animal; });
    const label = (a ? a.name : '동물') + ' 친구';
    return '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + label + '"' + (opts.focusable === false ? ' aria-hidden="true"' : '') + '>' + layers + '</svg>';
  }

  function avatarHtml(animal, equipped, size) {
    size = size || 44;
    return '<span class="av" style="width:' + size + 'px;height:' + size + 'px">' + avatarSvg(animal, equipped) + '</span>';
  }

  window.RC_CHAR = {
    ANIMALS: ANIMALS,
    SLOTS: SLOTS,
    ITEMS: ITEMS,
    ITEM_MAP: ITEMS.reduce(function (m, it) { m[it.id] = it; return m; }, {}),
    SLOT_MAP: SLOTS.reduce(function (m, s) { m[s.id] = s; return m; }, {}),
    avatarSvg: avatarSvg,
    avatarHtml: avatarHtml,
    starPath: starPath,
  };
})();
