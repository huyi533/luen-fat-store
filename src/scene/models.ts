import * as THREE from 'three';
import type { CustomerProfile, ProductSKU } from '../data/types';
import {
  makeCustomerFaceTexture,
  makeFloatingBadgeTexture,
  makeRetroHKSnackTexture,
} from './textures';

/**
 * Detailed multi-part 3D Hong Kong nostalgic product meshes
 */
export function createHKProductMesh(sku: ProductSKU): THREE.Group {
  const g = new THREE.Group();
  const labelTex = makeRetroHKSnackTexture(sku);

  if (sku.kind === 'glass_vitasoy' || sku.kind === 'glass_soda') {
    const isSoda = sku.kind === 'glass_soda';
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: isSoda ? 0x34d399 : 0xd6b078,
      roughness: 0.12,
      metalness: 0.1,
      transparent: isSoda,
      opacity: isSoda ? 0.86 : 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.14, 16), glassMat);
    body.position.y = 0.07;
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.036, 0.045, 16), glassMat);
    shoulder.position.y = 0.162;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.042, 14), glassMat);
    neck.position.y = 0.204;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.014, 14),
      new THREE.MeshStandardMaterial({ color: isSoda ? 0xfacc15 : 0xdc2626, roughness: 0.25, metalness: 0.7 }),
    );
    cap.position.y = 0.23;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0385, 0.0385, 0.078, 16, 1, true),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.4 }),
    );
    label.position.y = 0.075;
    g.add(body, shoulder, neck, cap, label);
  } else if (sku.kind === 'carton_straw') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.13, 0.046),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.35 }),
    );
    box.position.y = 0.065;
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.11, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 }),
    );
    straw.position.set(0.038, 0.07, 0);
    straw.rotation.z = 0.1;
    g.add(box, straw);
  } else if (sku.kind === 'ice_cream') {
    // 4-part Dairy Farm Ice Cream Cup + tiny wooden spoon
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.038, 0.075, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 }),
    );
    cup.position.y = 0.038;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.051, 0.044, 0.028, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 }),
    );
    band.position.y = 0.045;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.014, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }),
    );
    lid.position.y = 0.08;
    const spoon = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.004, 0.065),
      new THREE.MeshStandardMaterial({ color: 0xd6b078, roughness: 0.8 }),
    );
    spoon.position.set(0, 0.09, 0);
    spoon.rotation.y = 0.4;
    g.add(cup, band, lid, spoon);
  } else if (sku.kind === 'fishball_skewer' || sku.kind === 'siumai_skewer') {
    // Steaming Hong Kong street food skewer!
    const isCurry = sku.kind === 'fishball_skewer';
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xd6b078, roughness: 0.75 }),
    );
    stick.position.y = 0.11;
    g.add(stick);

    const ballMat = new THREE.MeshStandardMaterial({
      color: isCurry ? 0xd97706 : 0xfde047,
      roughness: 0.32,
      emissive: isCurry ? 0x7c2d12 : 0x713f12,
      emissiveIntensity: 0.18,
    });
    for (let i = 0; i < 4; i++) {
      const piece = isCurry
        ? new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), ballMat)
        : new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.028, 12), ballMat);
      piece.position.y = 0.075 + i * 0.036;
      g.add(piece);
    }
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.032, 0.065, 14),
      new THREE.MeshStandardMaterial({ color: 0xfff7ea, roughness: 0.6 }),
    );
    cup.position.y = 0.032;
    g.add(cup);
  } else if (sku.kind === 'candy_roll') {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.14, 14),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.3 }),
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 0.036;
    const earL = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.035, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }),
    );
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.082, 0.036, 0);
    const earR = earL.clone();
    earR.rotation.z = -Math.PI / 2;
    earR.position.set(0.082, 0.036, 0);
    g.add(roll, earL, earR);
  } else if (sku.kind === 'flat_pack') {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.15, 0.018),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.32 }),
    );
    card.position.y = 0.075;
    // Colorful spectacle candy dots
    const dotCols = [0xef4444, 0xfacc15, 0x3b82f6, 0x22c55e];
    dotCols.forEach((col, i) => {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.011, 10, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.2 }),
      );
      dot.position.set(i % 2 === 0 ? -0.022 : 0.022, 0.05 + Math.floor(i / 2) * 0.045, 0.011);
      g.add(dot);
    });
    g.add(card);
  } else {
    // Puffed foil snack bag / noodle pack
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.155, 0.052),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.28, metalness: 0.18 }),
    );
    bag.position.y = 0.08;
    const crimpTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.014, 0.01),
      new THREE.MeshStandardMaterial({ color: sku.acc, roughness: 0.35 }),
    );
    crimpTop.position.y = 0.16;
    g.add(bag, crimpTop);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/**
 * 1:2 QQ Chibi 3D Customer Rig with expressive faces, hairstyles, walking animation & floating emote badge
 */
export interface CustomerRigHandle {
  group: THREE.Group;
  applyProfile: (profile: CustomerProfile, mood?: 'normal' | 'happy' | 'impatient') => void;
  setMood: (mood: 'normal' | 'happy' | 'impatient') => void;
  setOrderBadge: (emoji: string, label: string, bg?: string) => void;
  hideOrderBadge: () => void;
  animate: (elapsed: number, walking: boolean, talking: boolean) => void;
}

export function createCustomerRig(): CustomerRigHandle {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Cute 1:2 Chibi proportions (total height ~1.48m)
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.55 });
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x271c19, roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.5 });

  // Head (hair positioned cleanly on crown & back so cute chibi face is 100% unobstructed!)
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.12;
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 18), headMat);
  headSphere.castShadow = true;

  // Front expressive face disc sitting cleanly just in front of the face surface
  const facePlane = new THREE.Mesh(new THREE.CircleGeometry(0.185, 24), faceMat);
  facePlane.position.set(0, -0.015, 0.256);

  // Stylized crown hair cap tilted backward so bangs frame forehead without covering face
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.268, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat,
  );
  hairCap.position.set(0, 0.032, -0.025);
  hairCap.rotation.x = -0.22;

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 14), hairMat);
  hairBack.position.set(0, 0.0, -0.085);

  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), hairMat);
  hairBun.position.set(0, 0.28, -0.1);
  hairBun.visible = false;

  const capBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.28, 0.035, 16, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }),
  );
  capBrim.position.set(0, 0.16, 0.12);
  capBrim.visible = false;

  headGroup.add(headSphere, facePlane, hairCap, hairBack, hairBun, capBrim);

  // Torso (rounded pill/cone)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.48, 18), shirtMat);
  torso.position.y = 0.66;
  torso.castShadow = true;

  // Collar / scarf accent
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.03, 10, 18), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.88;

  // Arms
  const armL = new THREE.Group();
  armL.position.set(-0.24, 0.82, 0);
  const armLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 12), shirtMat);
  armLMesh.position.y = -0.14;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), headMat);
  handL.position.y = -0.3;
  armL.add(armLMesh, handL);

  const armR = new THREE.Group();
  armR.position.set(0.24, 0.82, 0);
  const armRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 12), shirtMat);
  armRMesh.position.y = -0.14;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), headMat);
  handR.position.y = -0.3;
  armR.add(armRMesh, handR);

  // Legs
  const legL = new THREE.Group();
  legL.position.set(-0.1, 0.42, 0);
  const legLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 12), pantsMat);
  legLMesh.position.y = -0.16;
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), shoeMat);
  shoeL.position.set(0, -0.36, 0.03);
  legL.add(legLMesh, shoeL);

  const legR = new THREE.Group();
  legR.position.set(0.1, 0.42, 0);
  const legRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 12), pantsMat);
  legRMesh.position.y = -0.16;
  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), shoeMat);
  shoeR.position.set(0, -0.36, 0.03);
  legR.add(legRMesh, shoeR);

  bodyRoot.add(headGroup, torso, collar, armL, armR, legL, legR);

  // Floating 3D order/emote sprite
  const badgeMat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
  const badgeSprite = new THREE.Sprite(badgeMat);
  badgeSprite.scale.set(1.02, 0.29, 1);
  badgeSprite.position.set(0, 1.72, 0);
  badgeSprite.visible = false;
  group.add(badgeSprite);

  let currentProfile: CustomerProfile | null = null;

  const setMood = (mood: 'normal' | 'happy' | 'impatient') => {
    if (!currentProfile) return;
    if (faceMat.map) faceMat.map.dispose();
    faceMat.map = makeCustomerFaceTexture(currentProfile.outfit, mood);
    faceMat.needsUpdate = true;
  };

  const applyProfile = (profile: CustomerProfile, mood: 'normal' | 'happy' | 'impatient' = 'normal') => {
    currentProfile = profile;
    const o = profile.outfit;
    headMat.color.set(o.skin);
    hairMat.color.set(o.hair);
    shirtMat.color.set(o.shirt);
    collarMat.color.set(o.accent);
    pantsMat.color.set(o.pants);
    hairBun.visible = o.hairStyle === 'bun' || o.hairStyle === 'curly';
    capBrim.visible = o.hairStyle === 'cap';
    setMood(mood);
  };

  const setOrderBadge = (emoji: string, label: string, bg = '#fff7ea') => {
    if (badgeMat.map) badgeMat.map.dispose();
    badgeMat.map = makeFloatingBadgeTexture(emoji, label, bg);
    badgeMat.needsUpdate = true;
    badgeSprite.visible = true;
  };

  const hideOrderBadge = () => {
    badgeSprite.visible = false;
  };

  const animate = (elapsed: number, walking: boolean, talking: boolean) => {
    if (walking) {
      const s = Math.sin(elapsed * 9.5);
      legL.rotation.x = s * 0.55;
      legR.rotation.x = -s * 0.55;
      armL.rotation.x = -s * 0.48;
      armR.rotation.x = s * 0.48;
      bodyRoot.position.y = Math.abs(s) * 0.055;
      headGroup.rotation.z = s * 0.04;
    } else {
      legL.rotation.x *= 0.85;
      legR.rotation.x *= 0.85;
      armL.rotation.x = Math.sin(elapsed * 2.2) * 0.06;
      armR.rotation.x = talking ? -0.55 + Math.sin(elapsed * 7) * 0.16 : -Math.sin(elapsed * 2.2) * 0.06;
      bodyRoot.position.y = Math.sin(elapsed * 2.4) * 0.015;
      headGroup.rotation.z = Math.sin(elapsed * 1.7) * 0.035;
    }
    if (badgeSprite.visible) {
      badgeSprite.position.y = 1.72 + Math.sin(elapsed * 3.8) * 0.05;
    }
  };

  return { group, applyProfile, setMood, setOrderBadge, hideOrderBadge, animate };
}

/**
 * NEW: Chubby Orange Shop Cat "波仔" curled on a classic HK Red Plastic Stool!
 */
export interface ShopCatHandle {
  group: THREE.Group;
  animate: (elapsed: number) => void;
  triggerPurrBounce: () => void;
}

export function createShopCatOnStool(): ShopCatHandle {
  const group = new THREE.Group();

  // Iconic Hong Kong Red Plastic Stool (紅色膠凳)
  const stoolRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.08 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.36), stoolRed);
  seat.position.y = 0.44;
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);

  const legOffsets = [
    [-0.14, -0.14],
    [0.14, -0.14],
    [-0.14, 0.14],
    [0.14, 0.14],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.44, 0.042), stoolRed);
    leg.position.set(lx, 0.22, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  // Orange Tabby Cat "波仔"
  const catRoot = new THREE.Group();
  catRoot.position.y = 0.465;
  const furOrange = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 });
  const furCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.85 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), furOrange);
  body.scale.set(1.18, 0.78, 0.96);
  body.position.set(0, 0.1, 0);
  body.castShadow = true;

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), furCream);
  belly.position.set(0.04, 0.075, 0.06);

  // Tabby stripes
  for (let i = -1; i <= 1; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.17), stripeMat);
    st.position.set(i * 0.055, 0.2, 0);
    catRoot.add(st);
  }

  const head = new THREE.Group();
  head.position.set(0.11, 0.18, 0.08);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), furOrange);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.065, 6), furOrange);
  earL.position.set(-0.048, 0.085, 0);
  earL.rotation.z = 0.25;
  const earR = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.065, 6), furOrange);
  earR.position.set(0.048, 0.085, 0);
  earR.rotation.z = -0.25;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2b1f3a });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.01), eyeMat);
  eyeL.position.set(-0.032, 0.015, 0.088);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.032;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfb7185 }));
  nose.position.set(0, -0.005, 0.092);

  // Red collar + golden lucky bell
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.012, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, -0.058, 0.01);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), bellMat);
  bell.position.set(0, -0.075, 0.082);

  head.add(headMesh, earL, earR, eyeL, eyeR, nose, collar, bell);

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 6, 10), furOrange);
  tail.position.set(-0.15, 0.09, 0.06);
  tail.rotation.z = 1.1;

  catRoot.add(body, belly, head, tail);
  group.add(catRoot);

  // Invisible generous hit collider
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.84, 0.54),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.position.y = 0.42;
  hit.userData = { interactive: true, type: 'shop_cat', label: '摸摸肥橘貓「波仔」拎招財好運！' };
  group.add(hit);

  let purrTimer = 0;

  return {
    group,
    triggerPurrBounce: () => {
      purrTimer = 1.0;
    },
    animate: (elapsed: number) => {
      const breath = 1 + Math.sin(elapsed * 2.6) * 0.04;
      body.scale.set(1.18, 0.78 * breath, 0.96 * breath);
      tail.rotation.y = Math.sin(elapsed * 2.1) * 0.28;
      if (purrTimer > 0) {
        purrTimer = Math.max(0, purrTimer - 0.025);
        catRoot.position.y = 0.465 + Math.sin(purrTimer * Math.PI * 3) * 0.045;
        head.rotation.z = Math.sin(purrTimer * Math.PI * 4) * 0.18;
      } else {
        catRoot.position.y = 0.465;
        head.rotation.z = Math.sin(elapsed * 1.1) * 0.05;
      }
    },
  };
}

/**
 * NEW: 3D Hong Kong Street-Food Curry Fishball & Siu Mai Warmer with glowing amber heat lamp & rising steam!
 */
export interface FishballWarmerHandle {
  group: THREE.Group;
  beacon: THREE.Group;
  setUpgraded: (upgraded: boolean) => void;
  animate: (elapsed: number) => void;
}

export function createFishballWarmer(): FishballWarmerHandle {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.22, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0.26,
    roughness: 0.06,
    clearcoat: 1,
    depthWrite: false,
  });

  // Base stainless warmer body
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.36), steelMat);
  base.position.y = 0.09;
  base.castShadow = true;
  group.add(base);

  // Left pot: bubbling golden curry fishballs
  const currySoup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.088, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0xb45309, emissive: 0x7c2d12, emissiveIntensity: 0.35, roughness: 0.25 }),
  );
  currySoup.position.set(-0.11, 0.185, 0);
  group.add(currySoup);

  const fbMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), fbMat);
    fb.position.set(-0.11 + Math.cos(a) * 0.042, 0.2, Math.sin(a) * 0.042);
    group.add(fb);
  }

  // Right steamer tray: bright yellow fish siu mai
  const tray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.088, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.75 }),
  );
  tray.position.set(0.11, 0.19, 0);
  group.add(tray);

  const smMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.42 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.028, 10), smMat);
    sm.position.set(0.11 + Math.cos(a) * 0.044, 0.215, Math.sin(a) * 0.044);
    group.add(sm);
  }

  // Glass sneeze-guard cabinet + amber warming top bar
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.35), glassMat);
  glassFront.position.y = 0.32;
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.38), steelMat);
  topCap.position.y = 0.47;

  const heatBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.02, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffb85c, emissive: 0xff922b, emissiveIntensity: 1.8 }),
  );
  heatBulb.position.y = 0.44;
  group.add(glassFront, topCap, heatBulb);

  // Red & gold HK street food decal banner
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 64;
  const sctx = signCanvas.getContext('2d')!;
  sctx.fillStyle = '#b91c1c';
  sctx.fillRect(0, 0, 256, 64);
  sctx.strokeStyle = '#fde047';
  sctx.lineWidth = 4;
  sctx.strokeRect(4, 4, 248, 56);
  sctx.fillStyle = '#fef08a';
  sctx.font = '900 28px "PingFang HK", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('🍢 咖喱魚蛋・燒賣', 128, 33);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.11),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signFront.position.set(0, 0.09, 0.184);
  const signBack = signFront.clone();
  signBack.rotation.y = Math.PI;
  signBack.position.z = -0.184;
  group.add(signFront, signBack);

  // Upgraded gold trim ring (shown when warmer upgrade purchased)
  const goldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.025, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
  );
  goldTrim.position.y = 0.505;
  goldTrim.visible = false;
  group.add(goldTrim);

  // Rising animated steam wisps
  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfffdf8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), steamMat.clone());
    puff.position.set(i % 2 === 0 ? -0.11 : 0.11, 0.24 + (i * 0.045), (Math.random() - 0.5) * 0.05);
    group.add(puff);
    steamPuffs.push(puff);
  }

  // Yellow objective beacon
  const beacon = createYellowBeacon();
  beacon.position.set(0, 0.58, 0);
  beacon.visible = false;
  group.add(beacon);

  // Hit collider
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.62, 0.48),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.position.y = 0.28;
  hit.userData = { interactive: true, type: 'fishball_warmer', label: '點擊操作【魚蛋燒賣熱食爐】' };
  group.add(hit);

  return {
    group,
    beacon,
    setUpgraded: (upgraded: boolean) => {
      goldTrim.visible = upgraded;
    },
    animate: (elapsed: number) => {
      steamPuffs.forEach((p, idx) => {
        const phase = (elapsed * 0.55 + idx * 0.21) % 1;
        p.position.y = 0.22 + phase * 0.24;
        p.scale.setScalar(0.6 + phase * 1.15);
        (p.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.32;
      });
      if (beacon.visible) {
        beacon.position.y = 0.58 + Math.sin(elapsed * 5.5) * 0.05;
        beacon.rotation.y = elapsed * 2.2;
      }
    },
  };
}

/**
 * NEW: 3D Red Hong Kong Glass Bottle Return Crate (汽水樽回收膠箱)
 */
export interface BottleCrateHandle {
  group: THREE.Group;
  setCount: (count: number) => void;
}

export function createBottleReturnCrate(): BottleCrateHandle {
  const group = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.36), crateMat);
  floor.position.y = 0.015;
  const wallF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.03), crateMat);
  wallF.position.set(0, 0.12, 0.165);
  const wallB = wallF.clone();
  wallB.position.z = -0.165;
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.34), crateMat);
  wallL.position.set(-0.215, 0.12, 0);
  const wallR = wallL.clone();
  wallR.position.x = 0.215;
  group.add(floor, wallF, wallB, wallL, wallR);

  // Up to 12 returned glass bottles visible inside
  const bottles: THREE.Mesh[] = [];
  const bottleMatGreen = new THREE.MeshPhysicalMaterial({ color: 0x34d399, roughness: 0.14, clearcoat: 1 });
  const bottleMatBrown = new THREE.MeshPhysicalMaterial({ color: 0xb45309, roughness: 0.14, clearcoat: 1 });
  for (let i = 0; i < 12; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.22, 10),
      i % 2 === 0 ? bottleMatGreen : bottleMatBrown,
    );
    b.position.set(-0.14 + col * 0.092, 0.14, -0.09 + row * 0.09);
    b.visible = false;
    group.add(b);
    bottles.push(b);
  }

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.42, 0.46),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.position.y = 0.2;
  hit.userData = { interactive: true, type: 'bottle_crate', label: '點擊回收空玻璃樽（退按金 + 批發回贈）' };
  group.add(hit);

  return {
    group,
    setCount: (count: number) => {
      bottles.forEach((b, idx) => {
        b.visible = idx < count;
      });
    },
  };
}

/** Shared golden 3D pulsing objective beacon */
export function createYellowBeacon(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.21, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
  );
  ring.rotation.x = -Math.PI / 2;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  cone.rotation.x = Math.PI;
  cone.position.y = 0.24;
  g.add(ring, cone);
  return g;
}

/** Passing HK Red Minibus (紅Van) or Red Taxi (紅的) outside on the street */
export function createHKStreetVehicle(type: 'minibus' | 'taxi'): THREE.Group {
  const g = new THREE.Group();
  if (type === 'minibus') {
    // Classic Hong Kong Cream & Red Roof Public Light Bus
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.35, 1.75),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 }),
    );
    body.position.y = 1.05;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.15, 0.38, 1.72),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 }),
    );
    roof.position.y = 1.9;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(4.24, 0.2, 1.78),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 }),
    );
    stripe.position.y = 0.9;
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(3.7, 0.56, 1.78),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xffd15c, emissiveIntensity: 0.75 }),
    );
    win.position.y = 1.44;
    g.add(body, roof, stripe, win);
  } else {
    // Iconic Hong Kong Urban Red Taxi with Silver Roof
    const lower = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.72, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.25 }),
    );
    lower.position.y = 0.68;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.62, 1.48),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.45 }),
    );
    cabin.position.set(-0.1, 1.32, 0);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.16, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    sign.position.set(-0.1, 1.7, 0);
    g.add(lower, cabin, sign);
  }

  // Glowing Headlights & Taillights
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2e5b });
  const halfLen = type === 'minibus' ? 2.12 : 1.82;
  [-0.56, 0.56].forEach((z) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.26), hlMat);
    hl.position.set(halfLen, 0.75, z);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.24), tlMat);
    tl.position.set(-halfLen, 0.75, z);
    g.add(hl, tl);
  });

  // Wheels
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  [
    [-1.2, 0.85],
    [1.2, 0.85],
    [-1.2, -0.85],
    [1.2, -0.85],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    g.add(w);
  });

  return g;
}
