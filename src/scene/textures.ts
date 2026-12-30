import * as THREE from 'three';
import type { CustomerOutfit, ProductSKU, WeatherMode } from '../data/types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Classic Hong Kong green-and-cream paper-stone mosaic wall tiles with matching bump map */
export function makeHKMosaicTileTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#d6cfc2';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 256);

  const cell = 32;
  const greens = ['#2f7d5b', '#388e68', '#26684c', '#3c9670'];
  const creams = ['#f5efe2', '#efe7d6', '#f7f2e8', '#e9dfc9'];

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const isGreen = (x + y) % 2 === 0;
      const palette = isGreen ? greens : creams;
      ctx.fillStyle = palette[(x * 7 + y * 13) % palette.length];
      ctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);

      // Subtle glossy highlight on top-left corner of each mosaic tile
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x * cell + 3, y * cell + 3, cell - 10, 4);

      bctx.fillStyle = '#ececec';
      bctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
    }
  }

  return {
    map: toTexture(c, 5, 3, true),
    bumpMap: toTexture(bc, 5, 3, false),
  };
}

/** Iconic retro HK checkered black-and-warm-cream terrazzo floor tiles */
export function makeCheckeredFloorTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [rc, rctx] = makeCanvas(256, 256);

  const size = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const dark = (x + y) % 2 === 0;
      ctx.fillStyle = dark ? '#2a3038' : '#efe7d4';
      ctx.fillRect(x * size, y * size, size, size);

      // Subtle terrazzo speckles
      for (let i = 0; i < 14; i++) {
        const sx = x * size + ((i * 19 + x * 7) % (size - 4)) + 2;
        const sy = y * size + ((i * 29 + y * 11) % (size - 4)) + 2;
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(43,31,58,0.08)';
        ctx.fillRect(sx, sy, 2, 2);
      }

      // Grout border
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2);

      // Glossy tiles, rougher grout
      rctx.fillStyle = dark ? '#555555' : '#686868';
      rctx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);
      rctx.strokeStyle = '#dddddd';
      rctx.lineWidth = 3;
      rctx.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2);
    }
  }

  return {
    map: toTexture(c, 5.5, 5.5, true),
    roughnessMap: toTexture(rc, 5.5, 5.5, false),
  };
}

/** Warm lacquered retro wood texture */
export function makeWoodTexture(baseHex = '#8b4e2b', grainHex = '#62331a'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 42; i++) {
    ctx.globalAlpha = 0.22 + (i % 5) * 0.06;
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.beginPath();
    const y = i * 6.5;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 5, 170, y - Math.cos(i) * 5, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(c, 1, 1, true);
}

/** Upper vintage plaster wall with warm patina */
export function makePlasterWallTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#f3e5c8');
  g.addColorStop(1, '#e6d3ad');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 98, 56, 0.045)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect((i * 73) % 256, (i * 131) % 256, 4, 4);
  }
  return toTexture(c, 2, 1, true);
}

/** Iconic Hong Kong horizontal neon signboard */
export function makeNeonSignTexture(
  mainText: string,
  subText: string,
  borderColor: string,
  textColor: string,
  bgHex = '#140c1c',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Outer glowing neon tube frame
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 484, 132);

  ctx.shadowBlur = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 484, 132);

  // Main Chinese calligraphy text
  ctx.shadowColor = textColor;
  ctx.shadowBlur = 20;
  ctx.fillStyle = textColor;
  ctx.font = '900 66px "PingFang HK", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, 256, 68);

  // Crisp bright neon tube core
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff9f0';
  ctx.fillText(mainText, 256, 68);

  // Subtitle
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 10;
  ctx.fillStyle = borderColor;
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.fillText(subText, 256, 122);

  return toTexture(c, 1, 1, true);
}

/** Vertical overhanging HK street neon sign */
export function makeVerticalNeonTexture(chars: string, borderCol: string, textCol: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(140, 420);
  ctx.fillStyle = '#120b1a';
  ctx.fillRect(0, 0, 140, 420);

  ctx.shadowColor = borderCol;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, 116, 396);

  ctx.shadowColor = textCol;
  ctx.shadowBlur = 18;
  ctx.fillStyle = textCol;
  ctx.font = '900 62px "PingFang HK", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arr = Array.from(chars);
  const step = 340 / Math.max(1, arr.length);
  arr.forEach((ch, idx) => {
    const y = 40 + step * (idx + 0.5);
    ctx.fillStyle = textCol;
    ctx.fillText(ch, 70, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fffaf0';
    ctx.fillText(ch, 70, y);
    ctx.shadowBlur = 18;
  });

  return toTexture(c, 1, 1, true);
}

/** Vintage HK tuck shop menu / price board */
export function makePriceBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(384, 512);
  ctx.fillStyle = '#fff6df';
  ctx.fillRect(0, 0, 384, 512);

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 364, 492);
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 340, 468);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(28, 28, 328, 66);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 34px "PingFang HK", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('聯發士多・價目表', 192, 72);

  const rows = [
    ['玻璃樽維他奶 (可退樽)', '$8'],
    ['紙包維他檸檬茶', '$7'],
    ['玻璃樽忌廉汽水', '$8'],
    ['牛奶公司雪糕杯', '$10'],
    ['秘製咖喱魚蛋', '$14'],
    ['豉油皇魚肉燒賣', '$14'],
    ['懷舊藍袋媽咪麵', '$6'],
    ['眼鏡朱古力 / 大白兔', '$6-7'],
    ['麻油公仔即食麵', '$10'],
  ];

  ctx.textAlign = 'left';
  ctx.font = '800 22px "PingFang HK", "Noto Sans TC", sans-serif';
  rows.forEach(([label, price], idx) => {
    const y = 136 + idx * 38;
    ctx.fillStyle = '#2b1f3a';
    ctx.fillText(label, 42, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b91c1c';
    ctx.fillText(price, 342, y);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(43,31,58,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, y + 11);
    ctx.lineTo(344, y + 11);
    ctx.stroke();
  });

  ctx.fillStyle = '#15803d';
  ctx.font = '800 18px "PingFang HK", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ 玻璃樽退還即回按金 $2 ★', 192, 476);

  return toTexture(c, 1, 1, true);
}

/** Tear-off Hong Kong Tung Shing Calendar (dynamic day & month) */
export function makeCalendarTexture(month: number, day: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(220, 300);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 220, 74);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 26px "PingFang HK", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`聯發・${month}月`, 110, 48);

  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 74, 220, 226);
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 214, 294);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 112px "Inter", sans-serif';
  ctx.fillText(String(day), 110, 206);

  ctx.fillStyle = '#15803d';
  ctx.font = '800 22px "PingFang HK", sans-serif';
  ctx.fillText('宜：開市・飲凍飲', 110, 266);

  return toTexture(c, 1, 1, true);
}

/** Classic red diamond Fai Chun (揮春) */
export function makeFaiChunTexture(chars: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 384);
  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 368);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 66px "PingFang HK", "Noto Sans TC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arr = Array.from(chars);
  arr.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 58 + idx * 88);
  });
  return toTexture(c, 1, 1, true);
}

/** Classic HK metal roller shutter */
export function makeShutterTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#334e49';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#263c38';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = '#476963';
    ctx.fillRect(0, y + 4, 256, 3);
  }
  // Vintage hand-painted phone number / shop stamp
  ctx.fillStyle = 'rgba(255, 247, 234, 0.35)';
  ctx.font = '900 28px "PingFang HK", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('聯發士多', 128, 130);
  return toTexture(c, 2, 2, true);
}

/** Dairy Farm (牛奶公司) Ice Cream Freezer brand decal */
export function makeDairyFarmTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(384, 160);
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, 384, 160);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 384, 44);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 126, 384, 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px "PingFang HK", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DAIRY FARM · 冰凍雪糕', 192, 30);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 44px "PingFang HK", sans-serif';
  ctx.fillText('牛奶公司 雪糕', 192, 100);

  ctx.fillStyle = '#fef08a';
  ctx.font = '800 18px "PingFang HK", sans-serif';
  ctx.fillText('香滑雲呢拿・朱古力雪糕杯', 192, 149);
  return toTexture(c, 1, 1, true);
}

/** Double-door beverage fridge top lightbox banner */
export function makeFridgeHeaderTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#0284c7');
  g.addColorStop(0.5, '#0369a1');
  g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 500, 84);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px "PingFang HK", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('❄ 2°C 冰凍汽水・維他飲品 ❄', 256, 61);
  return toTexture(c, 1, 1, true);
}

/** Retro HK snack packaging canvas texture */
export function makeRetroHKSnackTexture(sku: ProductSKU): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(160, 200);
  ctx.fillStyle = sku.bg;
  ctx.fillRect(0, 0, 160, 200);

  // Diagonal vintage stripe band
  ctx.fillStyle = sku.acc;
  ctx.fillRect(0, 26, 160, 44);
  ctx.fillRect(0, 152, 160, 22);

  // Crisp ink border
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 152, 192);

  // Emblem circle
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.arc(80, 108, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#2b1f3a';
  ctx.font = '900 22px "PingFang HK", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sku.shortName.slice(0, 4), 80, 108);

  ctx.fillStyle = '#fffdf8';
  ctx.font = '900 18px "PingFang HK", sans-serif';
  ctx.fillText('聯發精選', 80, 48);

  return toTexture(c, 1, 1, true);
}

/** Wet Hong Kong street asphalt with painted yellow kerb & subtle puddle reflections */
export function makeWetRoadTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#202632';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 3, 2);
  }
  // Double yellow HK no-stopping lines
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 18, 256, 7);
  ctx.fillRect(0, 30, 256, 7);
  // Dashed white lane divider
  ctx.fillStyle = 'rgba(241,245,249,0.72)';
  ctx.fillRect(20, 146, 86, 9);
  ctx.fillRect(148, 146, 86, 9);
  return toTexture(c, 4, 1, true);
}

/** Newspaper mat laid on doorway floor when raining */
export function makeNewspaperTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#e7dfd0';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 176);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 26px "PingFang HK", serif';
  ctx.textAlign = 'center';
  ctx.fillText('老街日報 · 落雨防滑', 128, 42);

  ctx.fillStyle = '#334155';
  for (let r = 0; r < 6; r++) {
    ctx.fillRect(22, 62 + r * 18, 96, 8);
    ctx.fillRect(136, 62 + r * 18, 96, 8);
  }
  return toTexture(c, 1, 1, true);
}

/** CRT TV screen canvas (updates live for weather / Typhoon Signal No. 8!) */
export function createRetroTvScreenCanvas(): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  redraw: (weather: WeatherMode, elapsed: number) => void;
} {
  const [canvas, ctx] = makeCanvas(256, 192);
  const texture = toTexture(canvas, 1, 1, true);

  const redraw = (weather: WeatherMode, elapsed: number) => {
    if (weather === 'typhoon') {
      // Iconic HK Observatory T8 broadcast!
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, 256, 192);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 256, 36);
      ctx.fillStyle = '#1e1b4b';
      ctx.font = '900 20px "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('天文台特別報告', 128, 25);

      // T8 upward/northeast triangle symbol
      ctx.fillStyle = Math.floor(elapsed * 2) % 2 === 0 ? '#ef4444' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(128, 52);
      ctx.lineTo(164, 108);
      ctx.lineTo(92, 108);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px "PingFang HK", sans-serif';
      ctx.fillText('八號風球生效', 128, 146);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 15px "PingFang HK", sans-serif';
      ctx.fillText('公仔麵・熱食魚蛋 1.5x 熱賣!', 128, 174);
    } else {
      // Cozy retro HK TV variety / drama glow
      const g = ctx.createLinearGradient(0, 0, 256, 192);
      g.addColorStop(0, '#0f766e');
      g.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 192);

      // Animated studio spotlight bars
      ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
      const offset = (elapsed * 32) % 256;
      ctx.fillRect(offset - 40, 0, 32, 192);

      ctx.fillStyle = '#fde047';
      ctx.font = '900 26px "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('歡樂今宵・懷舊台', 128, 86);

      ctx.fillStyle = '#fff7ea';
      ctx.font = '700 16px "PingFang HK", sans-serif';
      ctx.fillText(weather === 'clear' ? '今晚天色良好 ☀' : '出面落緊雨 記得帶遮 🌧', 128, 126);
    }

    // Subtle CRT scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < 192; y += 4) {
      ctx.fillRect(0, y, 256, 1);
    }
    texture.needsUpdate = true;
  };

  redraw('clear', 0);
  return { canvas, texture, redraw };
}

/** 3D Customer QQ Chibi Face texture with dynamic mood expression */
export function makeCustomerFaceTexture(
  outfit: CustomerOutfit,
  mood: 'normal' | 'happy' | 'impatient' = 'normal',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = outfit.skin;
  ctx.fillRect(0, 0, 256, 256);

  // Rosy cheeks
  ctx.fillStyle = mood === 'happy' ? 'rgba(251, 113, 133, 0.55)' : 'rgba(251, 113, 133, 0.34)';
  ctx.beginPath();
  ctx.ellipse(76, 152, 19, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(180, 152, 19, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.strokeStyle = '#2b1f3a';
  ctx.fillStyle = '#2b1f3a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  if (mood === 'happy') {
    // Cheerful curved smiling eyes ^ ^
    ctx.beginPath();
    ctx.arc(92, 128, 14, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(164, 128, 14, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(92, 126, 13, 0, Math.PI * 2);
    ctx.arc(164, 126, 13, 0, Math.PI * 2);
    ctx.fill();
    // Eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(87, 121, 4.5, 0, Math.PI * 2);
    ctx.arc(159, 121, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 6;
  if (mood === 'impatient') {
    ctx.beginPath();
    ctx.moveTo(74, 98);
    ctx.lineTo(106, 108);
    ctx.moveTo(182, 98);
    ctx.lineTo(150, 108);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(76, 102);
    ctx.lineTo(106, 100);
    ctx.moveTo(150, 100);
    ctx.lineTo(180, 102);
    ctx.stroke();
  }

  // Optional glasses
  if (outfit.hasGlasses) {
    ctx.strokeStyle = '#2b1f3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(92, 126, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(164, 126, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(115, 126);
    ctx.lineTo(141, 126);
    ctx.stroke();
  }

  // Optional mustache
  if (outfit.hasMustache) {
    ctx.fillStyle = outfit.hair;
    ctx.beginPath();
    ctx.ellipse(128, 158, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (mood === 'happy') {
    ctx.arc(128, 166, 20, 0.1 * Math.PI, 0.9 * Math.PI);
  } else if (mood === 'impatient') {
    ctx.arc(128, 186, 14, 1.15 * Math.PI, 1.85 * Math.PI);
  } else {
    ctx.arc(128, 164, 15, 0.15 * Math.PI, 0.85 * Math.PI);
  }
  ctx.stroke();

  return toTexture(c, 1, 1, true);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Cached 3D Stock Quantity Sprite Badge (zero leak cache!) */
const qtyBadgeCache = new Map<string, THREE.CanvasTexture>();

export function getQtyBadgeTexture(qty: number): THREE.CanvasTexture {
  const key = qty <= 0 ? 'OUT' : String(Math.min(99, qty));
  const cached = qtyBadgeCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(128, 64);
  const bg = qty <= 0 ? '#fda4af' : qty <= 1 ? '#ffd15c' : '#fff7ea';
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, 6, 6, 116, 52, 24);
  ctx.fill();
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = qty <= 0 ? '#9f1239' : '#2b1f3a';
  ctx.font = '900 30px "PingFang HK", "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(qty <= 0 ? '賣晒' : `×${qty}`, 64, 33);

  const tex = toTexture(c, 1, 1, true);
  qtyBadgeCache.set(key, tex);
  return tex;
}

/** Floating 3D emote / order badge above customer */
export function makeFloatingBadgeTexture(emoji: string, label: string, bg = '#fff7ea'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(340, 96);
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, 8, 8, 324, 80, 36);
  ctx.fill();
  ctx.strokeStyle = '#2b1f3a';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#2b1f3a';
  ctx.font = '900 32px "PingFang HK", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${emoji} ${label}`, 170, 49);
  return toTexture(c, 1, 1, true);
}

/** Working analog wall clock canvas */
export function createWallClockCanvas(): {
  texture: THREE.CanvasTexture;
  redraw: (hourFloat: number) => void;
} {
  const [c, ctx] = makeCanvas(192, 192);
  const texture = toTexture(c, 1, 1, true);

  const redraw = (hourFloat: number) => {
    ctx.clearRect(0, 0, 192, 192);
    ctx.fillStyle = '#fff7ea';
    ctx.beginPath();
    ctx.arc(96, 96, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1f3a';
    ctx.lineWidth = 10;
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = i % 3 === 0 ? '#b91c1c' : '#2b1f3a';
      ctx.lineWidth = i % 3 === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(96 + Math.cos(a) * 66, 96 + Math.sin(a) * 66);
      ctx.lineTo(96 + Math.cos(a) * 78, 96 + Math.sin(a) * 78);
      ctx.stroke();
    }

    const h = hourFloat % 12;
    const m = (hourFloat % 1) * 60;
    const hAngle = ((h + m / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    const mAngle = (m / 60) * Math.PI * 2 - Math.PI / 2;

    ctx.strokeStyle = '#2b1f3a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(96, 96);
    ctx.lineTo(96 + Math.cos(hAngle) * 42, 96 + Math.sin(hAngle) * 42);
    ctx.stroke();

    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(96, 96);
    ctx.lineTo(96 + Math.cos(mAngle) * 60, 96 + Math.sin(mAngle) * 60);
    ctx.stroke();

    ctx.fillStyle = '#2b1f3a';
    ctx.beginPath();
    ctx.arc(96, 96, 6, 0, Math.PI * 2);
    ctx.fill();
    texture.needsUpdate = true;
  };

  redraw(9);
  return { texture, redraw };
}
