/* ==========================================================
   책갈피 — 3D 360도 캐릭터 스튜디오 (Three.js r149 로컬 번들)
   · 동물 친구 8종 3D 플러시 모델 + 기존 아이템(응가 포함) 3D 장착
   · 자세: 서기(stand) / 앉기(sit) / 눕기(lie)
   · 자세 연동 탈것·가구: 원목 의자 / 포근 소파 / 구름 침대 / 붕붕 자동차
   · 손가락·마우스 360도 회전 + 앞/옆/뒷모습 원탭 각도 + 현재 각도 저장
   ========================================================== */
(function () {
  'use strict';

  const POSES = [
    { id: 'stand', name: '서기', emoji: '🧍' },
    { id: 'sit', name: '앉기', emoji: '🪑' },
    { id: 'lie', name: '눕기', emoji: '🛏️' },
  ];

  const RIDES = [
    { id: '', name: '없음', emoji: '✨', defaultPose: null, allowedPoses: ['stand', 'sit', 'lie'] },
    { id: 'ride_chair', name: '원목 의자', emoji: '🪑', defaultPose: 'sit', allowedPoses: ['sit'] },
    { id: 'ride_sofa', name: '포근 소파', emoji: '🛋️', defaultPose: 'sit', allowedPoses: ['sit'] },
    { id: 'ride_bed', name: '구름 침대', emoji: '🛏️', defaultPose: 'lie', allowedPoses: ['lie'] },
    { id: 'ride_car', name: '붕붕 자동차', emoji: '🚗', defaultPose: 'sit', allowedPoses: ['sit'] },
  ];

  const BG_COLORS = {
    cream: 0xfaf1df,
    bg_mint: 0xd9f0e2,
    bg_butter: 0xffeeb9,
    bg_sky: 0xd7eafb,
    bg_peach: 0xffdfce,
    bg_bookshelf: 0xf3e4c9,
    bg_spring: 0xe2f2d5,
    bg_night: 0x31406b,
    bg_cloud: 0xd7eafb,
    bg_stadium: 0xd8ecf8,
  };

  function keyFor(uid) { return 'rc_3d_avatar_v1:' + (uid || 'guest'); }
  function loadSaved(uid) {
    try { return JSON.parse(localStorage.getItem(keyFor(uid)) || 'null'); } catch (e) { return null; }
  }
  function saveSnapshot(uid, obj) {
    try { localStorage.setItem(keyFor(uid), JSON.stringify(obj)); return true; } catch (e) { return false; }
  }
  function clearSnapshot(uid) {
    try { localStorage.removeItem(keyFor(uid)); } catch (e) { /* */ }
  }

  function mat(color, rough, metal) {
    return new THREE.MeshStandardMaterial({ color: color, roughness: rough == null ? 0.72 : rough, metalness: metal || 0 });
  }
  function addMesh(parent, geo, material, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(m);
    return m;
  }

  const PALETTES = {
    cat:     { body: 0xf7c78f, belly: 0xfff5e6, ear: 0xf9c1bf, nose: 0xeb8288, limb: 0xfce0be, tail: 0xe5a263 },
    dog:     { body: 0xeccaa2, belly: 0xfff7ec, ear: 0xc48e60, nose: 0x4e382c, limb: 0xfff4e4, tail: 0xc48e60 },
    rabbit:  { body: 0xfffbf4, belly: 0xfff0f1, ear: 0xfad0d4, nose: 0xee9aa5, limb: 0xffffff, tail: 0xffffff },
    bear:    { body: 0xce9e71, belly: 0xf3dac0, ear: 0xf2d7b9, nose: 0x4c3529, limb: 0xe4bc93, tail: 0xb8865a },
    fox:     { body: 0xf39b5b, belly: 0xfff8ef, ear: 0xfff1e2, nose: 0x46342b, limb: 0x543d32, tail: 0xf39b5b },
    panda:   { body: 0xfffdf9, belly: 0xfffdf9, ear: 0x3f3937, nose: 0x3f3937, limb: 0x3f3937, tail: 0x3f3937 },
    penguin: { body: 0x5b7da6, belly: 0xfffdf9, ear: 0x5b7da6, nose: 0xf9aa3f, limb: 0x5b7da6, tail: 0x48648a },
    chick:   { body: 0xffe584, belly: 0xfff3bd, ear: 0xdfa834, nose: 0xf8a33a, limb: 0xfad45a, tail: 0xfad45a },
  };

  function buildAnimal(animalId, equipped) {
    const pal = PALETTES[animalId] || PALETTES.cat;
    const eq = equipped || {};
    const root = new THREE.Group();
    const head = new THREE.Group();
    const body = new THREE.Group();
    const legs = new THREE.Group();
    root.add(body);
    root.add(head);
    root.add(legs);

    // ---- 몸통 (머리랑 자연스럽게 이어진 오뚝이형) ----
    const bodyMesh = addMesh(body, new THREE.SphereGeometry(0.66, 28, 22), mat(pal.body), 0, 0.72, 0);
    bodyMesh.scale.set(1.0, 0.96, 0.88);
    if (animalId === 'panda') {
      const vest = addMesh(body, new THREE.SphereGeometry(0.67, 26, 20), mat(0x3f3937), 0, 0.78, -0.02);
      vest.scale.set(1.01, 0.9, 0.86);
    }
    const belly = addMesh(body, new THREE.SphereGeometry(0.46, 22, 18), mat(pal.belly), 0, 0.70, 0.34);
    belly.scale.set(0.95, 0.85, 0.56);

    // ---- 팔 (병아리는 아래쪽 날개로 자연스럽게!) ----
    const isBird = (animalId === 'penguin' || animalId === 'chick');
    if (isBird) {
      addMesh(body, new THREE.SphereGeometry(0.20, 18, 14), mat(pal.limb), -0.62, 0.68, 0.08, 0, 0, 0.45).scale.set(0.58, 1.25, 0.8);
      addMesh(body, new THREE.SphereGeometry(0.20, 18, 14), mat(pal.limb),  0.62, 0.68, 0.08, 0, 0, -0.45).scale.set(0.58, 1.25, 0.8);
    } else {
      addMesh(body, new THREE.SphereGeometry(0.18, 18, 14), mat(pal.limb), -0.50, 0.80, 0.25, 0.3, 0, 0.35).scale.set(0.92, 1.15, 0.9);
      addMesh(body, new THREE.SphereGeometry(0.18, 18, 14), mat(pal.limb),  0.50, 0.80, 0.25, 0.3, 0, -0.35).scale.set(0.92, 1.15, 0.9);
    }

    // ---- 꼬리 (뒷모습이 진짜 귀여워요!) ----
    const tailColor = animalId === 'fox' ? 0xf39b5b : pal.tail;
    if (animalId === 'cat' || animalId === 'fox') {
      const t1 = addMesh(body, new THREE.SphereGeometry(animalId === 'fox' ? 0.26 : 0.14, 18, 14), mat(tailColor), 0, 0.55, -0.62);
      t1.scale.set(0.85, 0.95, animalId === 'fox' ? 1.65 : 1.5);
      if (animalId === 'fox') {
        addMesh(body, new THREE.SphereGeometry(0.16, 16, 12), mat(0xfff8ef), 0, 0.62, -0.96);
      } else {
        addMesh(body, new THREE.CylinderGeometry(0.08, 0.10, 0.55, 14), mat(pal.body), 0, 0.72, -0.72, -0.55, 0, 0);
        addMesh(body, new THREE.SphereGeometry(0.085, 12, 10), mat(0xe5a263), 0, 0.95, -0.88);
      }
    } else if (animalId === 'rabbit' || animalId === 'bear' || animalId === 'panda') {
      addMesh(body, new THREE.SphereGeometry(animalId === 'rabbit' ? 0.20 : 0.15, 16, 14), mat(pal.tail), 0, 0.48, -0.56);
    } else if (animalId === 'dog') {
      addMesh(body, new THREE.CylinderGeometry(0.07, 0.11, 0.36, 12), mat(pal.ear), 0, 0.64, -0.62, -0.75, 0, 0);
      addMesh(body, new THREE.SphereGeometry(0.075, 10, 10), mat(pal.ear), 0, 0.78, -0.75);
    } else if (animalId === 'chick' || animalId === 'penguin') {
      addMesh(body, new THREE.SphereGeometry(0.14, 14, 12), mat(pal.body), 0, 0.48, -0.56).scale.set(1.1, 0.8, 1.3);
    }

    // ---- 다리 / 발 ----
    const footColor = isBird ? 0xf8a33a : pal.limb;
    const fL = addMesh(legs, new THREE.SphereGeometry(0.19, 18, 14), mat(footColor), -0.27, 0.15, 0.12);
    fL.scale.set(0.95, 0.62, 1.25);
    const fR = addMesh(legs, new THREE.SphereGeometry(0.19, 18, 14), mat(footColor),  0.27, 0.15, 0.12);
    fR.scale.set(0.95, 0.62, 1.25);

    // ---- 머리 ----
    head.position.set(0, 1.56, 0);
    const headMesh = addMesh(head, new THREE.SphereGeometry(0.76, 30, 24), mat(pal.body), 0, 0, 0);
    headMesh.scale.set(1.06, 0.94, 0.96);

    // 얼굴 밝은 부분
    if (animalId === 'penguin') {
      const f = addMesh(head, new THREE.SphereGeometry(0.60, 24, 20), mat(0xfffdf9), 0, -0.06, 0.28);
      f.scale.set(0.96, 0.92, 0.62);
    } else if (animalId === 'fox') {
      const f = addMesh(head, new THREE.SphereGeometry(0.58, 22, 18), mat(0xfff8ef), 0, -0.22, 0.30);
      f.scale.set(1.08, 0.62, 0.58);
    } else if (animalId === 'dog' || animalId === 'bear') {
      const m = addMesh(head, new THREE.SphereGeometry(0.30, 20, 16), mat(pal.belly), 0, -0.18, 0.58);
      m.scale.set(1.12, 0.78, 0.65);
    }

    // 귀 / 머리털
    if (animalId === 'cat' || animalId === 'fox') {
      const eh = animalId === 'fox' ? 0.56 : 0.46;
      addMesh(head, new THREE.ConeGeometry(0.24, eh, 16), mat(pal.body), -0.46, 0.66, -0.02, 0, 0, 0.35);
      addMesh(head, new THREE.ConeGeometry(0.24, eh, 16), mat(pal.body),  0.46, 0.66, -0.02, 0, 0, -0.35);
      addMesh(head, new THREE.ConeGeometry(0.13, eh * 0.68, 12), mat(pal.ear), -0.45, 0.64, 0.08, 0.1, 0, 0.35);
      addMesh(head, new THREE.ConeGeometry(0.13, eh * 0.68, 12), mat(pal.ear),  0.45, 0.64, 0.08, 0.1, 0, -0.35);
    } else if (animalId === 'rabbit') {
      addMesh(head, new THREE.SphereGeometry(0.19, 18, 14), mat(pal.body), -0.30, 0.94, -0.04).scale.set(0.75, 2.0, 0.58);
      addMesh(head, new THREE.SphereGeometry(0.19, 18, 14), mat(pal.body),  0.30, 0.94, -0.04).scale.set(0.75, 2.0, 0.58);
      addMesh(head, new THREE.SphereGeometry(0.10, 14, 10), mat(pal.ear), -0.30, 0.94, 0.05).scale.set(0.72, 1.8, 0.3);
      addMesh(head, new THREE.SphereGeometry(0.10, 14, 10), mat(pal.ear),  0.30, 0.94, 0.05).scale.set(0.72, 1.8, 0.3);
    } else if (animalId === 'bear' || animalId === 'panda') {
      addMesh(head, new THREE.SphereGeometry(0.24, 18, 14), mat(animalId === 'panda' ? 0x3f3937 : pal.body), -0.56, 0.54, -0.04).scale.set(1, 1, 0.72);
      addMesh(head, new THREE.SphereGeometry(0.24, 18, 14), mat(animalId === 'panda' ? 0x3f3937 : pal.body),  0.56, 0.54, -0.04).scale.set(1, 1, 0.72);
      if (animalId === 'bear') {
        addMesh(head, new THREE.SphereGeometry(0.12, 14, 10), mat(pal.ear), -0.56, 0.54, 0.07).scale.set(1, 1, 0.5);
        addMesh(head, new THREE.SphereGeometry(0.12, 14, 10), mat(pal.ear),  0.56, 0.54, 0.07).scale.set(1, 1, 0.5);
      }
    } else if (animalId === 'dog') {
      // 머리 반폭(0.806) 바깥으로 또렷하게 늘어지는 강아지 귀 (정면/옆면/뒷면 모두 잘 보이도록)
      addMesh(head, new THREE.SphereGeometry(0.24, 18, 14), mat(pal.ear), -0.68, 0.34, 0.02, 0.0, 0.0, 0.55).scale.set(0.95, 0.72, 0.90);
      addMesh(head, new THREE.SphereGeometry(0.24, 18, 14), mat(pal.ear),  0.68, 0.34, 0.02, 0.0, 0.0, -0.55).scale.set(0.95, 0.72, 0.90);
      addMesh(head, new THREE.SphereGeometry(0.27, 20, 16), mat(pal.ear), -0.82, -0.02, 0.02, 0.06, 0.0, -0.22).scale.set(0.56, 1.65, 0.90);
      addMesh(head, new THREE.SphereGeometry(0.27, 20, 16), mat(pal.ear),  0.82, -0.02, 0.02, 0.06, 0.0,  0.22).scale.set(0.56, 1.65, 0.90);
    } else if (animalId === 'chick') {
      addMesh(head, new THREE.SphereGeometry(0.10, 14, 10), mat(0xf5cb4d), -0.05, 0.76, 0.02, 0, 0, 0.4).scale.set(0.6, 1.4, 0.6);
      addMesh(head, new THREE.SphereGeometry(0.09, 14, 10), mat(0xf5cb4d),  0.07, 0.74, 0.02, 0, 0, -0.5).scale.set(0.6, 1.3, 0.6);
    } else if (animalId === 'penguin') {
      addMesh(head, new THREE.SphereGeometry(0.09, 12, 10), mat(pal.body), 0.02, 0.75, -0.02, 0, 0, -0.35).scale.set(0.7, 1.4, 0.6);
    }

    // 판다 눈 패치
    if (animalId === 'panda') {
      addMesh(head, new THREE.SphereGeometry(0.20, 16, 12), mat(0x3f3937), -0.28, 0.04, 0.60, 0, -0.28, 0.25).scale.set(0.95, 1.05, 0.42);
      addMesh(head, new THREE.SphereGeometry(0.20, 16, 12), mat(0x3f3937),  0.28, 0.04, 0.60, 0,  0.28, -0.25).scale.set(0.95, 1.05, 0.42);
    }

    // 반짝이는 눈 + 볼터치
    const eyeMat = mat(0x2b201b, 0.25, 0.1);
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.27, 0.27].forEach(function (ex) {
      addMesh(head, new THREE.SphereGeometry(0.095, 16, 12), eyeMat, ex, 0.05, 0.68).scale.set(1, 1.12, 0.7);
      addMesh(head, new THREE.SphereGeometry(0.036, 10, 8), whiteMat, ex - 0.028, 0.088, 0.74);
    });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff9ea0, transparent: true, opacity: 0.7 });
    addMesh(head, new THREE.SphereGeometry(0.11, 14, 10), blushMat, -0.49, -0.10, 0.56).scale.set(1.15, 0.62, 0.35);
    addMesh(head, new THREE.SphereGeometry(0.11, 14, 10), blushMat,  0.49, -0.10, 0.56).scale.set(1.15, 0.62, 0.35);

    // 코 / 부리
    if (isBird) {
      const beak = addMesh(head, new THREE.ConeGeometry(0.15, 0.24, 16), mat(0xf9aa3f), 0, -0.11, 0.76, Math.PI / 2, 0, 0);
      beak.scale.set(1.2, 1.0, 0.72);
    } else {
      addMesh(head, new THREE.SphereGeometry(0.085, 14, 10), mat(pal.nose), 0, -0.11, 0.74).scale.set(1.25, 0.85, 0.75);
      if (animalId === 'dog') {
        addMesh(head, new THREE.SphereGeometry(0.055, 12, 10), mat(0xf2949a), 0, -0.25, 0.72).scale.set(1.0, 0.7, 0.5);
      }
    }

    // ---- 꾸미기 아이템 3D 장착 ----
    if (eq.hat === 'hat_crown') {
      const g = new THREE.Group(); g.position.set(0, 0.69, 0.02); head.add(g);
      addMesh(g, new THREE.CylinderGeometry(0.32, 0.28, 0.14, 18), mat(0xffd45e, 0.35, 0.35), 0, 0.05, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addMesh(g, new THREE.ConeGeometry(0.09, 0.22, 8), mat(0xffd45e, 0.35, 0.35), Math.sin(a) * 0.24, 0.18, Math.cos(a) * 0.24);
      }
      addMesh(g, new THREE.SphereGeometry(0.055, 10, 8), mat(0xf07a7a), 0, 0.06, 0.30);
    } else if (eq.hat === 'hat_ribbon') {
      const g = new THREE.Group(); g.position.set(0.42, 0.54, 0.18); g.rotation.z = -0.35; head.add(g);
      addMesh(g, new THREE.ConeGeometry(0.14, 0.26, 12), mat(0xf28a9b), -0.14, 0, 0, 0, 0, -Math.PI / 2);
      addMesh(g, new THREE.ConeGeometry(0.14, 0.26, 12), mat(0xf28a9b),  0.14, 0, 0, 0, 0,  Math.PI / 2);
      addMesh(g, new THREE.SphereGeometry(0.075, 12, 10), mat(0xe26e82), 0, 0, 0.04);
    } else if (eq.hat === 'hat_beret') {
      const b = addMesh(head, new THREE.SphereGeometry(0.54, 22, 16), mat(0xd95f5f), -0.05, 0.68, 0.02, 0, 0, 0.15);
      b.scale.set(1.05, 0.34, 1.0);
      addMesh(head, new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), mat(0xae4141), -0.08, 0.88, 0.02);
    } else if (eq.hat === 'hat_baseball') {
      const g = new THREE.Group(); g.position.set(0, 0.42, 0); head.add(g);
      addMesh(g, new THREE.SphereGeometry(0.60, 22, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3b5686), 0, -0.02, 0);
      addMesh(g, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 22), mat(0xd9574f), 0, 0.02, 0.42).scale.set(1.0, 1.0, 0.62);
      addMesh(g, new THREE.SphereGeometry(0.07, 10, 8), mat(0xd9574f), 0, 0.59, 0);
    } else if (eq.hat === 'hat_grad') {
      const g = new THREE.Group(); g.position.set(0, 0.68, 0); head.add(g);
      addMesh(g, new THREE.CylinderGeometry(0.32, 0.34, 0.18, 18), mat(0x3f3b3a), 0, -0.04, 0);
      addMesh(g, new THREE.BoxGeometry(0.95, 0.05, 0.95), mat(0x3f3b3a), 0, 0.08, 0, 0, Math.PI / 4, 0);
      addMesh(g, new THREE.SphereGeometry(0.06, 10, 8), mat(0xf4c542), 0.42, -0.06, 0.18);
    } else if (eq.hat === 'hat_flower') {
      const g = new THREE.Group(); g.position.set(0.44, 0.50, 0.25); head.add(g);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addMesh(g, new THREE.SphereGeometry(0.085, 10, 8), mat(0xffb3c1), Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0);
      }
      addMesh(g, new THREE.SphereGeometry(0.07, 10, 8), mat(0xffe27a), 0, 0, 0.04);
    }

    if (eq.glasses === 'gl_round' || eq.glasses === 'gl_star') {
      const col = eq.glasses === 'gl_star' ? 0xe8a23c : 0x4a3b32;
      addMesh(head, new THREE.TorusGeometry(0.19, 0.025, 10, 22), mat(col), -0.27, 0.05, 0.72);
      addMesh(head, new THREE.TorusGeometry(0.19, 0.025, 10, 22), mat(col),  0.27, 0.05, 0.72);
      addMesh(head, new THREE.BoxGeometry(0.16, 0.03, 0.03), mat(col), 0, 0.06, 0.73);
    } else if (eq.glasses === 'gl_sun') {
      addMesh(head, new THREE.BoxGeometry(0.36, 0.22, 0.06), mat(0x2d2927, 0.2, 0.3), -0.27, 0.05, 0.73);
      addMesh(head, new THREE.BoxGeometry(0.36, 0.22, 0.06), mat(0x2d2927, 0.2, 0.3),  0.27, 0.05, 0.73);
      addMesh(head, new THREE.BoxGeometry(0.18, 0.04, 0.05), mat(0x2d2927), 0, 0.09, 0.73);
    }

    if (eq.neck === 'neck_scarf') {
      addMesh(body, new THREE.TorusGeometry(0.46, 0.11, 14, 28), mat(0xf08c7a), 0, 1.06, 0, Math.PI / 2, 0, 0);
      addMesh(body, new THREE.BoxGeometry(0.18, 0.44, 0.10), mat(0xe87867), 0.25, 0.84, 0.44, -0.1, 0, -0.12);
    } else if (eq.neck === 'neck_tie') {
      addMesh(body, new THREE.BoxGeometry(0.15, 0.42, 0.06), mat(0x4e79b8), 0, 0.84, 0.56);
      addMesh(body, new THREE.SphereGeometry(0.08, 12, 10), mat(0x5a86c4), 0, 1.04, 0.56);
    } else if (eq.neck === 'neck_cape') {
      const cape = addMesh(body, new THREE.ConeGeometry(0.84, 0.88, 22, 1, true, Math.PI * 0.15, Math.PI * 1.7), mat(0xc95b5b), 0, 0.68, -0.06);
      cape.material.side = THREE.DoubleSide;
      addMesh(body, new THREE.SphereGeometry(0.08, 12, 10), mat(0xffd45e), 0, 1.02, 0.56);
    }

    if (eq.prop === 'prop_poop') {
      const g = new THREE.Group(); g.position.set(0.86, 0.30, 0.32); body.add(g);
      addMesh(g, new THREE.SphereGeometry(0.24, 18, 14), mat(0x9a6b4a), 0, 0.06, 0).scale.set(1.25, 0.55, 1.15);
      addMesh(g, new THREE.SphereGeometry(0.18, 16, 12), mat(0xa67552), 0, 0.20, 0).scale.set(1.15, 0.65, 1.1);
      addMesh(g, new THREE.ConeGeometry(0.12, 0.20, 14), mat(0xb2805b), 0, 0.36, 0);
      addMesh(g, new THREE.SphereGeometry(0.032, 8, 8), mat(0x2d1b10), -0.06, 0.21, 0.19);
      addMesh(g, new THREE.SphereGeometry(0.032, 8, 8), mat(0x2d1b10),  0.06, 0.21, 0.19);
    } else if (eq.prop === 'prop_ball') {
      addMesh(body, new THREE.SphereGeometry(0.20, 18, 14), mat(0xfffdf8), -0.78, 0.68, 0.34);
    } else if (eq.prop === 'prop_bat') {
      addMesh(body, new THREE.CylinderGeometry(0.07, 0.04, 0.92, 14), mat(0xe8bd82), 0.78, 0.88, 0.34, 0, 0, -0.45);
    } else if (eq.prop === 'prop_book') {
      addMesh(body, new THREE.BoxGeometry(0.42, 0.52, 0.10), mat(0x5a86c4), -0.74, 0.72, 0.34, 0, 0.25, 0.15);
    } else if (eq.prop === 'prop_wand') {
      addMesh(body, new THREE.CylinderGeometry(0.03, 0.03, 0.85, 10), mat(0xc9a26b), 0.78, 0.86, 0.30, 0, 0, -0.35);
      addMesh(body, new THREE.OctahedronGeometry(0.14), mat(0xffe27a, 0.3, 0.2), 0.92, 1.24, 0.30);
    } else if (eq.prop === 'prop_pencil') {
      addMesh(body, new THREE.CylinderGeometry(0.055, 0.055, 0.88, 10), mat(0xffd45e), 0.78, 0.86, 0.30, 0, 0, -0.35);
    } else if (eq.prop === 'prop_bouquet') {
      addMesh(body, new THREE.ConeGeometry(0.14, 0.32, 12), mat(0xf2b6c4), -0.78, 0.64, 0.34, Math.PI, 0, 0.18);
      addMesh(body, new THREE.SphereGeometry(0.09, 10, 8), mat(0xffb3c1), -0.84, 0.88, 0.34);
      addMesh(body, new THREE.SphereGeometry(0.09, 10, 8), mat(0xffd45e), -0.72, 0.92, 0.36);
    }

    return { root: root, head: head, body: body, legs: legs };
  }

  function buildRide(rideId) {
    const g = new THREE.Group();
    if (!rideId) return g;
    if (rideId === 'ride_chair') {
      const wood = mat(0xc99663), cush = mat(0xfff0d4);
      addMesh(g, new THREE.BoxGeometry(1.45, 0.14, 1.35), wood, 0, 0.56, 0);
      addMesh(g, new THREE.BoxGeometry(1.28, 0.12, 1.18), cush, 0, 0.66, 0.02);
      addMesh(g, new THREE.BoxGeometry(1.45, 1.30, 0.14), wood, 0, 1.25, -0.60);
      [[-0.58, -0.52], [0.58, -0.52], [-0.58, 0.52], [0.58, 0.52]].forEach(function (p) {
        addMesh(g, new THREE.BoxGeometry(0.14, 0.56, 0.14), wood, p[0], 0.28, p[1]);
      });
    } else if (rideId === 'ride_sofa') {
      const fab = mat(0x9ac5b2), dark = mat(0x7ca895);
      addMesh(g, new THREE.BoxGeometry(2.55, 0.46, 1.45), fab, 0, 0.36, 0);
      addMesh(g, new THREE.BoxGeometry(2.55, 0.98, 0.36), dark, 0, 0.96, -0.58);
      addMesh(g, new THREE.BoxGeometry(0.34, 0.64, 1.45), dark, -1.16, 0.66, 0);
      addMesh(g, new THREE.BoxGeometry(0.34, 0.64, 1.45), dark,  1.16, 0.66, 0);
      [[-1.02, 0.5], [1.02, 0.5], [-1.02, -0.5], [1.02, -0.5]].forEach(function (p) {
        addMesh(g, new THREE.CylinderGeometry(0.08, 0.06, 0.18, 10), mat(0x8a6443), p[0], 0.09, p[1]);
      });
    } else if (rideId === 'ride_bed') {
      const frame = mat(0xd8b68c), mattress = mat(0xfffdf8), blanket = mat(0xffc7a2), pillow = mat(0xddeeff);
      addMesh(g, new THREE.BoxGeometry(2.25, 0.26, 3.05), frame, 0, 0.18, 0);
      addMesh(g, new THREE.BoxGeometry(2.08, 0.34, 2.85), mattress, 0, 0.44, 0);
      addMesh(g, new THREE.BoxGeometry(2.14, 0.22, 1.25), blanket, 0, 0.58, 0.76);
      addMesh(g, new THREE.BoxGeometry(2.25, 1.15, 0.16), frame, 0, 0.76, -1.48);
      addMesh(g, new THREE.BoxGeometry(1.22, 0.22, 0.64), pillow, 0, 0.68, -0.82);
    } else if (rideId === 'ride_car') {
      const red = mat(0xe86b5e, 0.45, 0.15), cream = mat(0xfff6e5), tire = mat(0x3a3533), hub = mat(0xeeeeee), glass = mat(0xb8e0f5, 0.15, 0.2);
      addMesh(g, new THREE.BoxGeometry(1.95, 0.48, 2.95), red, 0, 0.54, 0);
      addMesh(g, new THREE.BoxGeometry(1.78, 0.18, 2.78), cream, 0, 0.78, 0);
      addMesh(g, new THREE.BoxGeometry(1.62, 0.46, 0.10), glass, 0, 1.04, 0.72, -0.22, 0, 0);
      addMesh(g, new THREE.SphereGeometry(0.14, 14, 12), mat(0xffe99a), -0.64, 0.56, 1.48);
      addMesh(g, new THREE.SphereGeometry(0.14, 14, 12), mat(0xffe99a),  0.64, 0.56, 1.48);
      [[-0.98, 0.88], [0.98, 0.88], [-0.98, -0.88], [0.98, -0.88]].forEach(function (w) {
        addMesh(g, new THREE.CylinderGeometry(0.34, 0.34, 0.22, 20), tire, w[0], 0.34, w[1], 0, 0, Math.PI / 2);
        addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), hub, w[0], 0.34, w[1], 0, 0, Math.PI / 2);
      });
    }
    return g;
  }

  function applyPose(char, pose, rideId) {
    char.root.position.set(0, 0, 0);
    char.root.rotation.set(0, 0, 0);
    char.legs.position.set(0, 0, 0);
    char.legs.rotation.set(0, 0, 0);
    char.head.rotation.set(0, 0, 0);

    if (pose === 'sit') {
      // 발이 배 앞으로 쏙 나오도록 양(+)의 X축 회전 + 전방 배치
      char.legs.rotation.x = 1.18;
      char.legs.position.set(0, 0.42, 0.62);
      char.root.position.y = rideId === 'ride_chair' ? 0.50 : (rideId === 'ride_sofa' ? 0.42 : (rideId === 'ride_car' ? 0.46 : (rideId === 'ride_bed' ? 0.44 : -0.10)));
      if (rideId === 'ride_car') char.root.position.z = -0.06;
      if (rideId === 'ride_sofa') char.root.position.z = 0.08;
    } else if (pose === 'lie') {
      char.root.rotation.x = -Math.PI / 2;
      char.root.position.y = rideId === 'ride_bed' ? 1.00 : (rideId === 'ride_sofa' ? 0.96 : 0.50);
      char.root.position.z = rideId === 'ride_bed' ? 0.68 : 0.25;
      char.head.rotation.x = 0.22;
    }
  }

  function buildBgDecor(bgId) {
    const g = new THREE.Group();
    if (bgId === 'bg_cloud' || bgId === 'bg_sky') {
      const cm = mat(0xffffff, 0.9);
      [[-1.8, 2.4, -1.9, 1.0], [1.9, 2.1, -2.1, 0.85], [0.0, 2.8, -2.3, 0.75]].forEach(function (c) {
        const cg = new THREE.Group(); cg.position.set(c[0], c[1], c[2]); cg.scale.setScalar(c[3]);
        addMesh(cg, new THREE.SphereGeometry(0.32, 12, 10), cm, -0.26, 0, 0);
        addMesh(cg, new THREE.SphereGeometry(0.40, 12, 10), cm, 0, 0.10, 0);
        addMesh(cg, new THREE.SphereGeometry(0.30, 12, 10), cm, 0.28, 0, 0);
        g.add(cg);
      });
    } else if (bgId === 'bg_night') {
      addMesh(g, new THREE.SphereGeometry(0.38, 16, 12), mat(0xffe99a, 0.2), -1.65, 2.35, -2.1);
      [[-0.7, 2.6, -2.2], [0.8, 2.5, -2.1], [1.7, 2.0, -2.0], [-1.9, 1.5, -1.8], [0.2, 1.9, -2.3]].forEach(function (s) {
        addMesh(g, new THREE.OctahedronGeometry(0.11), mat(0xfff1a6, 0.2), s[0], s[1], s[2]);
      });
    } else if (bgId === 'bg_spring' || bgId === 'bg_peach' || bgId === 'bg_mint') {
      [[-1.55, -0.95], [1.58, -0.92], [-1.25, -1.45], [1.32, -1.42]].forEach(function (p, i) {
        const fg = new THREE.Group(); fg.position.set(p[0], 0.16, p[1]);
        addMesh(fg, new THREE.CylinderGeometry(0.03, 0.03, 0.32, 8), mat(0x6da671), 0, 0, 0);
        const col = i % 2 === 0 ? 0xffb3c1 : 0xffe27a;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          addMesh(fg, new THREE.SphereGeometry(0.09, 10, 8), mat(col), Math.cos(a) * 0.13, 0.22, Math.sin(a) * 0.13);
        }
        addMesh(fg, new THREE.SphereGeometry(0.08, 10, 8), mat(0xfff7e6), 0, 0.24, 0);
        g.add(fg);
      });
    } else if (bgId === 'bg_bookshelf') {
      const wood = mat(0x9e7147);
      addMesh(g, new THREE.BoxGeometry(3.2, 2.2, 0.28), wood, 0, 1.1, -2.05);
      const bookCols = [0xe87b6f, 0x6ea3d4, 0x8cc290, 0xf2c85b, 0xb595d6];
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 6; i++) {
          addMesh(g, new THREE.BoxGeometry(0.32, 0.56 + (i % 2) * 0.1, 0.22), mat(bookCols[(i + row) % bookCols.length]), -1.1 + i * 0.44, 0.58 + row * 0.92, -1.9);
        }
      }
    } else if (bgId === 'bg_butter') {
      [[-1.6, 2.1, -1.9, 0.14], [1.65, 2.3, -2.0, 0.13], [-1.0, 2.7, -2.2, 0.10], [1.1, 1.4, -1.8, 0.11], [0.0, 2.8, -2.1, 0.09]].forEach(function (s) {
        addMesh(g, new THREE.OctahedronGeometry(s[3]), mat(0xffd45e, 0.25), s[0], s[1], s[2]);
      });
    } else if (bgId === 'bg_stadium') {
      addMesh(g, new THREE.BoxGeometry(4.2, 0.85, 0.16), mat(0x3b7a57), 0, 0.42, -2.15);
      addMesh(g, new THREE.BoxGeometry(4.2, 0.10, 0.18), mat(0xffe27a), 0, 0.88, -2.15);
      addMesh(g, new THREE.BoxGeometry(1.1, 0.56, 0.12), mat(0x2d3a4b), 0, 1.48, -2.15);
      addMesh(g, new THREE.SphereGeometry(0.16, 12, 10), mat(0xffffff), -1.35, 1.85, -1.85);
    }
    return g;
  }

  let active = null;

  function dispose() {
    if (!active) return;
    cancelAnimationFrame(active.raf);
    if (active.renderer) active.renderer.dispose();
    active = null;
  }

  function mount(container, opts) {
    dispose();
    if (!container || !window.THREE) return null;
    const size = Math.min(container.clientWidth || 320, 340);
    const scene = new THREE.Scene();
    const bgHex = BG_COLORS[(opts.equipped && opts.equipped.bg) || 'cream'] || BG_COLORS.cream;
    scene.background = new THREE.Color(bgHex);

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
    camera.position.set(0, 2.2, 6.4);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.borderRadius = '24px';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.margin = '0 auto';

    // 부드러운 동화풍 조명 (색감 또렷하게)
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0xcab08f, 0.72));
    const key = new THREE.DirectionalLight(0xffffff, 0.62);
    key.position.set(3.5, 5.5, 4.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffe0ad, 0.30);
    rim.position.set(-4, 2.5, -3);
    scene.add(rim);

    // 바닥 그림자 원판
    const floorMat = new THREE.MeshBasicMaterial({ color: bgHex === 0x31406b ? 0x1e2845 : 0x000000, transparent: true, opacity: bgHex === 0x31406b ? 0.35 : 0.08 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.85, 36), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
    scene.add(floor);

    const stage = new THREE.Group();
    scene.add(stage);

    const state = {
      animal: opts.animal || 'cat',
      equipped: opts.equipped || {},
      pose: opts.pose || 'stand',
      ride: opts.ride || '',
      yaw: opts.yaw || 0,
      pitch: opts.pitch || 0.14,
      targetYaw: opts.yaw || 0,
      targetPitch: opts.pitch || 0.14,
      char: null,
      rideObj: null,
      dragging: false,
      lastX: 0,
      lastY: 0,
      t: 0,
    };

    function applyBgColor() {
      const hex = BG_COLORS[(state.equipped && state.equipped.bg) || 'cream'] || BG_COLORS.cream;
      scene.background = new THREE.Color(hex);
      floorMat.color.setHex(hex === 0x31406b ? 0x1e2845 : 0x000000);
      floorMat.opacity = hex === 0x31406b ? 0.35 : 0.08;
    }

    function rebuild() {
      while (stage.children.length) stage.remove(stage.children[0]);
      applyBgColor();
      stage.add(buildBgDecor((state.equipped && state.equipped.bg) || 'cream'));
      state.rideObj = buildRide(state.ride);
      stage.add(state.rideObj);
      state.char = buildAnimal(state.animal, state.equipped);
      stage.add(state.char.root);
      applyPose(state.char, state.pose, state.ride);
      floor.scale.setScalar(state.ride ? 1.25 : 0.85);
    }
    rebuild();

    // 드래그로 360도 회전
    const cv = renderer.domElement;
    cv.addEventListener('pointerdown', function (e) {
      state.dragging = true; state.lastX = e.clientX; state.lastY = e.clientY;
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX; state.lastY = e.clientY;
      state.targetYaw += dx * 0.014;
      state.targetPitch = Math.max(-0.35, Math.min(0.85, state.targetPitch + dy * 0.010));
    });
    const endDrag = function () { state.dragging = false; };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);

    function animate() {
      state.raf = requestAnimationFrame(animate);
      state.t += 0.03;
      state.yaw += (state.targetYaw - state.yaw) * 0.16;
      state.pitch += (state.targetPitch - state.pitch) * 0.16;
      stage.rotation.y = state.yaw;
      stage.rotation.x = state.pitch;
      // 가벼운 숨쉬기 모션 (서기/앉기일 때)
      if (state.char && state.pose !== 'lie') {
        state.char.head.position.y = 1.56 + Math.sin(state.t * 1.4) * 0.018;
      }
      renderer.render(scene, camera);
    }
    animate();

    active = {
      renderer: renderer,
      state: state,
      setAnimal: function (a) { state.animal = a; rebuild(); },
      setEquipped: function (eq) { state.equipped = Object.assign({}, eq || {}); rebuild(); },
      setPose: function (p) { state.pose = p; applyPose(state.char, state.pose, state.ride); },
      setRide: function (r) {
        state.ride = r;
        const meta = RIDES.find(function (x) { return x.id === r; });
        if (meta && meta.defaultPose) state.pose = meta.defaultPose;
        rebuild();
      },
      setAngle: function (yaw, pitch) { state.targetYaw = yaw; if (pitch != null) state.targetPitch = pitch; },
      capture: function () {
        renderer.render(scene, camera);
        const out = document.createElement('canvas');
        out.width = 240; out.height = 240;
        const ctx = out.getContext('2d');
        ctx.drawImage(renderer.domElement, 0, 0, 240, 240);
        return out.toDataURL('image/png');
      },
      get raf() { return state.raf; },
    };
    return active;
  }

  window.RC_STUDIO3D = {
    POSES: POSES,
    RIDES: RIDES,
    mount: mount,
    dispose: dispose,
    loadSaved: loadSaved,
    saveSnapshot: saveSnapshot,
    clearSnapshot: clearSnapshot,
  };
})();
