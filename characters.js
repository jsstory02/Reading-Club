/* ==========================================================
   책갈피 — 동물 친구 캐릭터 & 꾸미기 아이템 (플랫 SVG)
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

  /* ---------- 동물 ---------- */
  function eyes(y) {
    return (
      '<circle cx="47" cy="' + y + '" r="4.5" fill="#463730"/><circle cx="73" cy="' + y + '" r="4.5" fill="#463730"/>' +
      '<circle cx="45.6" cy="' + (y - 1.5) + '" r="1.5" fill="#FFFFFF"/><circle cx="71.6" cy="' + (y - 1.5) + '" r="1.5" fill="#FFFFFF"/>'
    );
  }
  function blush(y, color) {
    color = color || '#F6A6A0';
    return (
      '<ellipse cx="36" cy="' + y + '" rx="5.6" ry="3.2" fill="' + color + '" opacity="0.72"/>' +
      '<ellipse cx="84" cy="' + y + '" rx="5.6" ry="3.2" fill="' + color + '" opacity="0.72"/>'
    );
  }
  const MOUTH = '<path d="M60 75 q-3.6 4 -6.4 1 M60 75 q3.6 4 6.4 1" stroke="#6B4B3A" stroke-width="2" fill="none" stroke-linecap="round"/>';

  const ANIMAL_ART = {
    cat: function () {
      return (
        '<path d="M30 47 L27 19 L52 33 Z" fill="#F4BE85"/><path d="M90 47 L93 19 L68 33 Z" fill="#F4BE85"/>' +
        '<path d="M33 42 L32 28 L45 35 Z" fill="#F8C9C2"/><path d="M87 42 L88 28 L75 35 Z" fill="#F8C9C2"/>' +
        '<ellipse cx="60" cy="110" rx="29" ry="17" fill="#F4BE85"/><ellipse cx="60" cy="112" rx="16" ry="11" fill="#FFF4E4"/>' +
        '<ellipse cx="60" cy="62" rx="33" ry="30" fill="#F6C38C"/>' +
        '<path d="M52 39 l4 8 M60 37 v9 M68 39 l-4 8" stroke="#E5A263" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
        '<ellipse cx="60" cy="77" rx="15" ry="10" fill="#FFF4E4"/>' +
        '<path d="M24 66 l10 2 M24 75 l10 -1 M96 66 l-10 2 M96 75 l-10 -1" stroke="#DDA76C" stroke-width="1.6" stroke-linecap="round"/>' +
        blush(72) + eyes(62) +
        '<path d="M57 70 h6 l-3 4 Z" fill="#E2787C"/>' + MOUTH
      );
    },
    dog: function () {
      return (
        '<ellipse cx="26" cy="62" rx="10" ry="20" fill="#C08D62" transform="rotate(8 26 62)"/>' +
        '<ellipse cx="94" cy="62" rx="10" ry="20" fill="#C08D62" transform="rotate(-8 94 62)"/>' +
        '<ellipse cx="60" cy="110" rx="29" ry="17" fill="#EBC9A0"/><ellipse cx="60" cy="112" rx="16" ry="11" fill="#FFF6EA"/>' +
        '<ellipse cx="60" cy="62" rx="32" ry="30" fill="#EBC9A0"/>' +
        '<ellipse cx="60" cy="77" rx="16" ry="11" fill="#FFF6EA"/>' +
        blush(72) + eyes(62) +
        '<ellipse cx="60" cy="70" rx="5" ry="4" fill="#5C4436"/>' + MOUTH
      );
    },
    rabbit: function () {
      return (
        '<ellipse cx="47" cy="22" rx="8.5" ry="21" fill="#FCEFE4"/><ellipse cx="73" cy="22" rx="8.5" ry="21" fill="#FCEFE4"/>' +
        '<ellipse cx="47" cy="24" rx="4.2" ry="14" fill="#F8C6C8"/><ellipse cx="73" cy="24" rx="4.2" ry="14" fill="#F8C6C8"/>' +
        '<ellipse cx="60" cy="110" rx="28" ry="17" fill="#FCEFE4"/><ellipse cx="60" cy="112" rx="15" ry="10" fill="#FFFFFF"/>' +
        '<ellipse cx="60" cy="64" rx="32" ry="29" fill="#FCEFE4"/>' +
        blush(74, '#F7B3B8') + eyes(64) +
        '<path d="M57 71 h6 l-3 4 Z" fill="#EE9AA2"/>' + MOUTH
      );
    },
    bear: function () {
      return (
        '<circle cx="33" cy="37" r="12" fill="#C99A6E"/><circle cx="87" cy="37" r="12" fill="#C99A6E"/>' +
        '<circle cx="33" cy="37" r="6" fill="#E8C6A2"/><circle cx="87" cy="37" r="6" fill="#E8C6A2"/>' +
        '<ellipse cx="60" cy="110" rx="29" ry="17" fill="#C99A6E"/><ellipse cx="60" cy="112" rx="16" ry="11" fill="#F1D9BC"/>' +
        '<ellipse cx="60" cy="63" rx="32" ry="30" fill="#C99A6E"/>' +
        '<ellipse cx="60" cy="77" rx="15" ry="10" fill="#F1D9BC"/>' +
        blush(72) + eyes(62) +
        '<ellipse cx="60" cy="71" rx="5" ry="3.8" fill="#5C4436"/>' + MOUTH
      );
    },
    fox: function () {
      return (
        '<path d="M29 48 L24 17 L51 33 Z" fill="#F29A5B"/><path d="M91 48 L96 17 L69 33 Z" fill="#F29A5B"/>' +
        '<path d="M34 42 L31 27 L45 35 Z" fill="#FFE9D6"/><path d="M86 42 L89 27 L75 35 Z" fill="#FFE9D6"/>' +
        '<ellipse cx="60" cy="110" rx="28" ry="17" fill="#F29A5B"/><ellipse cx="60" cy="112" rx="15" ry="10" fill="#FFF3E6"/>' +
        '<ellipse cx="60" cy="62" rx="32" ry="30" fill="#F49C5D"/>' +
        '<ellipse cx="43" cy="77" rx="17" ry="13" fill="#FFF6EC"/><ellipse cx="77" cy="77" rx="17" ry="13" fill="#FFF6EC"/>' +
        '<ellipse cx="60" cy="80" rx="12" ry="10" fill="#FFF6EC"/>' +
        blush(79, '#F6A6A0') + eyes(62) +
        '<ellipse cx="60" cy="73" rx="4.6" ry="3.6" fill="#4A3A33"/>' + MOUTH
      );
    },
    panda: function () {
      return (
        '<circle cx="31" cy="37" r="12" fill="#3F3B3A"/><circle cx="89" cy="37" r="12" fill="#3F3B3A"/>' +
        '<ellipse cx="60" cy="110" rx="30" ry="17" fill="#3F3B3A"/>' +
        '<ellipse cx="60" cy="62" rx="33" ry="30" fill="#FFFDF9"/>' +
        '<ellipse cx="46" cy="63" rx="9" ry="11" fill="#3F3B3A" transform="rotate(18 46 63)"/>' +
        '<ellipse cx="74" cy="63" rx="9" ry="11" fill="#3F3B3A" transform="rotate(-18 74 63)"/>' +
        '<circle cx="46.5" cy="62" r="3.6" fill="#FFFDF9"/><circle cx="47" cy="62.6" r="2.1" fill="#3F3B3A"/>' +
        '<circle cx="73.5" cy="62" r="3.6" fill="#FFFDF9"/><circle cx="73" cy="62.6" r="2.1" fill="#3F3B3A"/>' +
        blush(76) +
        '<ellipse cx="60" cy="73" rx="4.2" ry="3" fill="#3F3B3A"/>' + MOUTH
      );
    },
    penguin: function () {
      return (
        // 양옆 짧고 둥근 날개 (몸 아래쪽에 붙어 자연스럽게)
        '<ellipse cx="27" cy="95" rx="6.5" ry="12" fill="#48648A" transform="rotate(22 27 95)"/>' +
        '<ellipse cx="93" cy="95" rx="6.5" ry="12" fill="#48648A" transform="rotate(-22 93 95)"/>' +
        // 통통한 아기 펭귄 발
        '<ellipse cx="46" cy="116" rx="9" ry="4.6" fill="#F7A83C"/>' +
        '<ellipse cx="74" cy="116" rx="9" ry="4.6" fill="#F7A83C"/>' +
        // 몸통
        '<ellipse cx="60" cy="103" rx="30" ry="20" fill="#55749B"/>' +
        '<ellipse cx="60" cy="105" rx="19" ry="13" fill="#FFFDF9"/>' +
        // 동그란 머리
        '<ellipse cx="60" cy="62" rx="34" ry="31" fill="#55749B"/>' +
        // 얼굴 · 배 흰색
        '<ellipse cx="60" cy="72" rx="25" ry="27" fill="#FFFDF9"/>' +
        // 머리 위 동그란 털 한 가닥
        '<path d="M56 34 q0 -9 7 -9 q-2.4 4 0.6 9 Z" fill="#55749B"/>' +
        // 볼터치
        '<ellipse cx="39" cy="72" rx="5.4" ry="3.2" fill="#F9B3AC" opacity="0.78"/>' +
        '<ellipse cx="81" cy="72" rx="5.4" ry="3.2" fill="#F9B3AC" opacity="0.78"/>' +
        eyes(61) +
        // 깜찍한 부리
        '<path d="M53.5 68 Q60 64.5 66.5 68 Q63.5 76 60 77 Q56.5 76 53.5 68 Z" fill="#F9AA3F" stroke="#E08B2A" stroke-width="1.4" stroke-linejoin="round"/>'
      );
    },
    chick: function () {
      return (
        '<path d="M60 32 q-6 -9 -10 -4 M60 32 q2 -11 8 -8" stroke="#F3C74E" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="23" cy="86" rx="7" ry="13" fill="#F7CE5B" transform="rotate(20 23 86)"/>' +
        '<ellipse cx="97" cy="86" rx="7" ry="13" fill="#F7CE5B" transform="rotate(-20 97 86)"/>' +
        '<ellipse cx="60" cy="108" rx="30" ry="18" fill="#FFDF7A"/>' +
        '<ellipse cx="60" cy="62" rx="33" ry="30" fill="#FFE27E"/>' +
        blush(74, '#F79C8A') + eyes(62) +
        '<path d="M52 69 L68 69 L60 80 Z" fill="#F5A742" stroke="#E08B2A" stroke-width="1.2" stroke-linejoin="round"/>'
      );
    },
  };

  /* ---------- 꾸미기 아이템 ---------- */
  const ITEM_ART = {
    hat_ribbon:
      '<g transform="translate(84 34) rotate(14)"><path d="M0 0 L-13 -7 L-13 7 Z" fill="#F28A9B"/><path d="M0 0 L13 -7 L13 7 Z" fill="#F28A9B"/><circle r="4" fill="#E26E82"/></g>',
    hat_flower:
      '<g transform="translate(84 38)"><circle cx="0" cy="-6" r="4.2" fill="#FFB3C1"/><circle cx="5.7" cy="-1.9" r="4.2" fill="#FFB3C1"/><circle cx="3.5" cy="4.9" r="4.2" fill="#FFB3C1"/><circle cx="-3.5" cy="4.9" r="4.2" fill="#FFB3C1"/><circle cx="-5.7" cy="-1.9" r="4.2" fill="#FFB3C1"/><circle r="3" fill="#FFE27A"/></g>',
    hat_beret:
      '<g transform="rotate(-8 58 36)"><ellipse cx="58" cy="36" rx="27" ry="11" fill="#D95F5F"/><rect x="52" y="22" width="5" height="7" rx="2.5" fill="#B94A4A"/><path d="M34 41 q24 7 48 0" stroke="#B94A4A" stroke-width="2" fill="none" stroke-linecap="round"/></g>',
    hat_crown:
      '<path d="M38 42 L34 18 L47 29 L60 13 L73 29 L86 18 L82 42 Z" fill="#FFD45E" stroke="#E0A62E" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<rect x="38" y="38" width="44" height="5" rx="2.5" fill="#F2BE45"/>' +
      '<circle cx="60" cy="30" r="3.2" fill="#F07A7A"/><circle cx="46" cy="34" r="2.2" fill="#7BBFDF"/><circle cx="74" cy="34" r="2.2" fill="#7BBFDF"/>',
    hat_grad:
      '<path d="M60 14 L92 26 L60 38 L28 26 Z" fill="#3F3B3A"/><rect x="44" y="34" width="32" height="9" rx="3" fill="#3F3B3A"/>' +
      '<path d="M84 28 q8 6 6 18" stroke="#F4C542" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="90" cy="47" r="3.2" fill="#F4C542"/>',
    hat_baseball:
      '<g>' +
      '<path d="M28 47 Q28 17 60 17 Q92 17 92 47 Z" fill="#3B5686"/>' +
      '<path d="M60 17 V45 M44 22 Q50 30 50 44 M76 22 Q70 30 70 44" stroke="#2C436C" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="60" cy="17" r="3.4" fill="#D9574F"/>' +
      '<path d="M24 48 Q60 38 96 48 Q97 58 60 53 Q23 58 24 48 Z" fill="#D9574F" stroke="#B8433C" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="' + starPath(60, 32, 5, 2.3) + '" fill="#FFF3D2"/>' +
      '</g>',
    gl_round:
      '<g fill="rgba(255,255,255,0.35)" stroke="#4A3B32" stroke-width="2.4"><circle cx="47" cy="62" r="10"/><circle cx="73" cy="62" r="10"/><path d="M57 62 q3 -3 6 0" fill="none"/></g>',
    gl_sun:
      '<path d="M36 57 h21 v7 q0 8 -9 8 h-3 q-9 0 -9 -8 Z" fill="#3F3B3A"/><path d="M63 57 h21 v7 q0 8 -9 8 h-3 q-9 0 -9 -8 Z" fill="#3F3B3A"/>' +
      '<path d="M57 59 h6" stroke="#3F3B3A" stroke-width="2.4"/>' +
      '<path d="M41 61 l6 -2" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.55"/><path d="M68 61 l6 -2" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.55"/>',
    gl_star:
      '<g fill="rgba(255,240,170,0.55)" stroke="#E8A23C" stroke-width="2" stroke-linejoin="round">' +
      '<path d="' + starPath(47, 62, 10, 4.6) + '"/><path d="' + starPath(73, 62, 10, 4.6) + '"/></g>' +
      '<path d="M56 62 q4 -3 8 0" stroke="#E8A23C" stroke-width="2" fill="none"/>',
    neck_scarf:
      '<path d="M28 85 q32 16 64 0 l-2 12 q-30 14 -60 0 Z" fill="#F08C7A"/><path d="M72 95 l10 2 l-4 19 l-10 -2 Z" fill="#E87867"/>' +
      '<path d="M31 89 q29 13 58 0" stroke="#FBE7D8" stroke-width="2.4" fill="none"/>',
    neck_tie:
      '<path d="M52 87 L68 87 L64 96 L56 96 Z" fill="#5A86C4"/><path d="M56 96 L64 96 L68 114 L60 111 L52 114 Z" fill="#4E79B8"/>',
    neck_cape:
      '<path d="M24 91 Q60 103 96 91 L104 119 Q60 112 16 119 Z" fill="#C95B5B"/><circle cx="60" cy="97" r="4" fill="#FFD45E"/>',
    prop_pencil:
      '<g transform="translate(98 94) rotate(32)"><rect x="-4" y="-22" width="8" height="30" rx="1.5" fill="#FFD45E"/><rect x="-4" y="8" width="8" height="6" rx="1.5" fill="#F7B6A0"/><path d="M-4 -22 L0 -32 L4 -22 Z" fill="#E8C29A"/><path d="M-1.4 -27 L0 -32 L1.4 -27 Z" fill="#5C4436"/><rect x="-4" y="-9" width="8" height="3" fill="#F0A93B"/></g>',
    prop_book:
      '<g transform="translate(32 98) rotate(-10)"><rect x="-18" y="-14" width="36" height="26" rx="3" fill="#FFFFFF" stroke="#8A6C52" stroke-width="2"/><path d="M0 -14 V12" stroke="#8A6C52" stroke-width="2"/><path d="M-13 -7 H-4 M-13 -1 H-5 M4 -7 H13 M4 -1 H12" stroke="#C9B39B" stroke-width="2" stroke-linecap="round"/><rect x="-18" y="-18" width="36" height="5" rx="2" fill="#5A86C4"/></g>',
    prop_bouquet:
      '<g transform="translate(30 100)"><path d="M0 0 L-4 -16 M0 0 L2 -18 M0 0 L7 -14" stroke="#7DB89A" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="-5" cy="-17" r="4" fill="#FFB3C1"/><circle cx="-5" cy="-17" r="1.6" fill="#FFE27A"/><circle cx="3" cy="-20" r="4.4" fill="#FFD45E"/><circle cx="3" cy="-20" r="1.7" fill="#F08C7A"/><circle cx="9" cy="-15" r="3.8" fill="#C9B6EE"/><circle cx="9" cy="-15" r="1.5" fill="#FFE27A"/><path d="M-7 -2 L7 -2 L4 8 L-4 8 Z" fill="#F2B6C4"/></g>',
    prop_wand:
      '<g transform="translate(96 96) rotate(24)"><rect x="-2.2" y="-16" width="4.4" height="34" rx="2" fill="#C9A26B"/><path d="' + starPath(0, -23, 10, 4.6) + '" fill="#FFE27A" stroke="#E8A23C" stroke-width="2" stroke-linejoin="round"/></g>',
    prop_bat:
      '<g transform="translate(96 94) rotate(26)">' +
      '<path d="M-2.6 15 L-2.6 -1 Q-6.8 -14 -4.4 -25 Q0 -32 4.4 -25 Q6.8 -14 2.6 -1 L2.6 15 Z" fill="#E8BD82" stroke="#B98549" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M-2.4 -1 L2.4 -1 L2.2 10 L-2.2 10 Z" fill="#8A5A36"/>' +
      '<path d="M-3.2 11 L3.2 11 L3.2 15 Q3.2 18 0 18 Q-3.2 18 -3.2 15 Z" fill="#8A5A36"/>' +
      '<path d="M-2.8 -19 q2.8 -4 5.6 0" stroke="#F4DDB6" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '</g>',
    prop_ball:
      '<g transform="translate(29 100)">' +
      '<circle r="13" fill="#FFFDF8" stroke="#B9A992" stroke-width="1.8"/>' +
      '<path d="M-8.5 -8.5 q5.5 8.5 0 17 M8.5 -8.5 q-5.5 8.5 0 17" stroke="#E0605A" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M-9.6 -3.6 l2.2 1.4 M-9.4 3.4 l2.2 -1.2 M9.6 -3.6 l-2.2 1.4 M9.4 3.4 l-2.2 -1.2" stroke="#E0605A" stroke-width="1.6" stroke-linecap="round"/>' +
      '</g>',
  };

  function avatarSvg(animal, equipped, opts) {
    opts = opts || {};
    const eq = equipped || {};
    const art = ANIMAL_ART[animal] || ANIMAL_ART.cat;
    let layers = bgLayer(eq.bg || 'cream');
    layers += art();
    if (eq.neck && ITEM_ART[eq.neck]) layers += ITEM_ART[eq.neck];
    if (eq.glasses && ITEM_ART[eq.glasses]) layers += ITEM_ART[eq.glasses];
    if (eq.hat && ITEM_ART[eq.hat]) layers += ITEM_ART[eq.hat];
    if (eq.prop && ITEM_ART[eq.prop]) layers += ITEM_ART[eq.prop];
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
