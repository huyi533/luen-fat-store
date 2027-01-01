import { FURNITURE_BY_ID } from '../data/cozyCatalog';
import type { CozyGuest, FloorId, PlacedItem } from '../data/cozyTypes';
import type { CozySimulation } from '../systems/cozySim';

interface FloatPop {
  floor: FloorId;
  gx: number;
  gy: number;
  text: string;
  color: string;
  age: number;
}

export interface DioramaCallbacks {
  onTapCounter: () => void;
  onTapMaintenance: (itemUid: string) => void;
  onSelectBuildItem: (uid: string | null) => void;
  onPlaceOrMoveToTile: (gx: number, gy: number) => void;
}

/**
 * Cozy Byte Café Style — Soft-Shaded 2.5D Three-Quarter Twilight Diorama Renderer
 * Warm honey-oak wood, cocoa paneling, glowing pastel/neon LED halos, round-headed chibi toys,
 * zero harsh outlines, zero WebGL, silky 60 FPS on iPad & mobile!
 */
export class CozyDioramaCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sim: CozySimulation;
  private cb: DioramaCallbacks;

  private w = 900;
  private h = 540;
  private roomX = 120;
  private roomY = 95;
  private tileSize = 68;
  private readonly cols = 8;
  private readonly rows = 6;

  private time = 0;
  private floats: FloatPop[] = [];
  private cars = [
    { x: -0.2, speed: 0.14, color: '#fde047', dir: 1 },
    { x: 1.15, speed: 0.11, color: '#fda4af', dir: -1 },
  ];

  // Build Mode state
  public buildMode = false;
  public selectedItemUid: string | null = null;
  public placingItemId: string | null = null;

  constructor(canvas: HTMLCanvasElement, sim: CozySimulation, cb: DioramaCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sim = sim;
    this.cb = cb;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindPointer();
  }

  public addFloat(floor: FloorId, gx: number, gy: number, text: string, color: string): void {
    this.floats.push({ floor, gx, gy, text, color, age: 0 });
    if (this.floats.length > 14) this.floats.shift();
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const cw = Math.max(320, parent?.clientWidth || window.innerWidth || 900);
    const ch = Math.max(240, parent?.clientHeight || window.innerHeight || 540);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = cw;
    this.h = ch;
    this.canvas.width = Math.round(cw * dpr);
    this.canvas.height = Math.round(ch * dpr);
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Compute clean centered three-quarter top-down room bounds
    const maxTileW = (cw * 0.78) / this.cols;
    const maxTileH = (ch * 0.6) / this.rows;
    this.tileSize = Math.max(36, Math.min(82, Math.min(maxTileW, maxTileH)));
    this.roomX = (cw - this.cols * this.tileSize) * 0.5;
    this.roomY = Math.max(76, (ch - this.rows * this.tileSize) * 0.52);
  }

  private tileToPx(gx: number, gy: number): { px: number; py: number } {
    return {
      px: this.roomX + (gx + 0.5) * this.tileSize,
      py: this.roomY + (gy + 0.5) * this.tileSize,
    };
  }

  private pxToTile(px: number, py: number): { gx: number; gy: number } | null {
    const gx = Math.floor((px - this.roomX) / this.tileSize);
    const gy = Math.floor((py - this.roomY) / this.tileSize);
    if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return null;
    return { gx, gy };
  }

  private bindPointer(): void {
    this.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const tile = this.pxToTile(px, py);
      if (!tile) return;

      const floor = this.sim.activeFloor;
      const hitItem = this.sim.save.placedItems.find(
        (i) => i.floor === floor && i.gx === tile.gx && i.gy === tile.gy,
      );

      if (this.buildMode) {
        if (this.placingItemId) {
          this.cb.onPlaceOrMoveToTile(tile.gx, tile.gy);
          return;
        }
        if (hitItem) {
          this.selectedItemUid = hitItem.uid;
          this.cb.onSelectBuildItem(hitItem.uid);
        } else if (this.selectedItemUid) {
          this.cb.onPlaceOrMoveToTile(tile.gx, tile.gy);
        } else {
          this.cb.onSelectBuildItem(null);
        }
        return;
      }

      if (!this.sim.running) return;

      // 1. Tap dusty machine needing maintenance -> open close-up air-duster minigame!
      if (hitItem && hitItem.needsMaint) {
        this.cb.onTapMaintenance(hitItem.uid);
        return;
      }

      // 2. Tap Orange Shop Cat "波仔" near counter on 1F!
      if (floor === '1F' && tile.gx <= 1 && tile.gy >= 4) {
        this.sim.petCat();
        return;
      }

      // 3. Tap front reception counter area on 1F (gx: 0..2, gy: 0..1) -> open Front Desk view!
      if (floor === '1F' && tile.gx <= 2 && tile.gy <= 1) {
        this.cb.onTapCounter();
      }
    });
  }

  private drawRoundRect(x: number, y: number, w: number, h: number, r: number): void {
    const ctx = this.ctx;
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

  public render(dt: number): void {
    this.time += dt;
    const ctx = this.ctx;

    // 1. Cozy Purple-Indigo Evening Twilight Exterior (Signature Cozy Byte Café ambiance!)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.h);
    bgGrad.addColorStop(0, '#1e1936');
    bgGrad.addColorStop(0.55, '#2b234a');
    bgGrad.addColorStop(1, '#201c34');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.w, this.h);

    this.drawTwilightExterior(dt);
    this.drawRoomShell();
    this.drawReceptionAndCat();
    this.drawPlacedFurniture();
    this.drawChibiGuests();
    this.drawWarmLightingOverlay();

    if (this.buildMode) {
      this.drawBuildGridOverlay();
    }

    this.drawFloatingPops(dt);
  }

  private drawTwilightExterior(dt: number): void {
    const ctx = this.ctx;
    const rw = this.cols * this.tileSize;
    const rh = this.rows * this.tileSize;

    // Soft muted sage grass borders & slate sidewalk framing the cutaway café
    ctx.fillStyle = '#334247';
    this.drawRoundRect(this.roomX - 46, this.roomY - 46, rw + 92, rh + 104, 28);
    ctx.fill();

    // Soft slate sidewalk apron in front
    ctx.fillStyle = '#3c3954';
    ctx.fillRect(0, this.roomY + rh + 24, this.w, 42);

    // Night street below sidewalk with passing pastel-lit cars!
    const roadY = this.roomY + rh + 66;
    if (roadY < this.h) {
      ctx.fillStyle = '#1b182c';
      ctx.fillRect(0, roadY, this.w, this.h - roadY);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.setLineDash([18, 16]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, roadY + 28);
      ctx.lineTo(this.w, roadY + 28);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const car of this.cars) {
        car.x += car.dir * car.speed * dt;
        if (car.x > 1.2) car.x = -0.2;
        if (car.x < -0.25) car.x = 1.2;
        const cx = car.x * this.w;
        const cy = roadY + (car.dir > 0 ? 12 : 34);
        // Soft headlight glow cone
        const hlX = car.dir > 0 ? cx + 44 : cx - 8;
        const glow = ctx.createRadialGradient(hlX, cy + 7, 2, hlX, cy + 7, 36);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
        glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(hlX, cy + 7, 36, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = car.color;
        this.drawRoundRect(cx, cy, 42, 16, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        this.drawRoundRect(cx + 9, cy + 2, 22, 12, 4);
        ctx.fill();
      }
    }

    // Two cozy glowing streetlamps + twilight shrubbery framing the café
    [this.roomX - 28, this.roomX + rw + 28].forEach((lx, idx) => {
      const sideSign = idx === 0 ? -1 : 1;
      // Soft twilight bushes on left & right lawns
      ctx.fillStyle = '#25353c';
      ctx.beginPath();
      ctx.arc(lx + sideSign * 6, this.roomY + rh * 0.25, 20, 0, Math.PI * 2);
      ctx.arc(lx + sideSign * 14, this.roomY + rh * 0.36, 15, 0, Math.PI * 2);
      ctx.arc(lx + sideSign * 4, this.roomY + rh * 0.72, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#314b4f';
      ctx.beginPath();
      ctx.arc(lx + sideSign * 4, this.roomY + rh * 0.23, 13, 0, Math.PI * 2);
      ctx.arc(lx + sideSign * 2, this.roomY + rh * 0.7, 12, 0, Math.PI * 2);
      ctx.fill();

      const ly = this.roomY + rh + 14;
      const g = ctx.createRadialGradient(lx, ly, 3, lx, ly, 62);
      g.addColorStop(0, 'rgba(254, 215, 130, 0.48)');
      g.addColorStop(1, 'rgba(254, 215, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawRoomShell(): void {
    const ctx = this.ctx;
    const rw = this.cols * this.tileSize;
    const rh = this.rows * this.tileSize;
    const wallH = Math.round(this.tileSize * 0.68);

    // Outer cutaway shell drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(10, 8, 22, 0.58)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#4a3529';
    this.drawRoundRect(this.roomX - 10, this.roomY - wallH - 10, rw + 20, rh + wallH + 20, 18);
    ctx.fill();
    ctx.restore();

    // Back wall (Espresso Cocoa Wood / Lavender Pastel / Retro Mint)
    const wallTheme = this.sim.save.wallTheme;
    const wallCol =
      wallTheme === 'lavender_pastel'
        ? '#5b4b7a'
        : wallTheme === 'retro_mint'
          ? '#3b665c'
          : '#5c4033';
    const wallStripe =
      wallTheme === 'lavender_pastel'
        ? '#6c5a8f'
        : wallTheme === 'retro_mint'
          ? '#497a6e'
          : '#6d4c3d';

    ctx.fillStyle = wallCol;
    this.drawRoundRect(this.roomX, this.roomY - wallH, rw, wallH + 8, 12);
    ctx.fill();
    // Vertical cozy wood slat paneling
    ctx.fillStyle = wallStripe;
    for (let x = this.roomX + 8; x < this.roomX + rw - 6; x += 16) {
      ctx.fillRect(x, this.roomY - wallH + 4, 6, wallH - 6);
    }

    // Warm string fairy lights draped across top of back wall
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(this.roomX + 8, this.roomY - wallH + 8);
    for (let i = 1; i <= 8; i++) {
      const lx = this.roomX + (rw * i) / 8;
      const midX = lx - rw / 16;
      ctx.quadraticCurveTo(midX, this.roomY - wallH + 16, lx - 4, this.roomY - wallH + 8);
    }
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const bx = this.roomX + (rw * (i + 0.5)) / 8;
      const by = this.roomY - wallH + 12;
      const pulse = 0.65 + Math.sin(this.time * 2.4 + i * 0.9) * 0.25;
      ctx.fillStyle = `rgba(254, 240, 138, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Built-in HK Retro Neon Wall Plaque (left) + Floor Signboard Pill (right, never overlaps seats!)
    if (this.sim.activeFloor === '1F') {
      const signX = this.roomX + 14;
      const signY = this.roomY - wallH + 14;
      ctx.fillStyle = 'rgba(34, 24, 52, 0.72)';
      this.drawRoundRect(signX, signY, 92, 24, 10);
      ctx.fill();
      ctx.strokeStyle = '#6ee7c8';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#6ee7c8';
      ctx.font = '900 11px "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏮 聯發士多 24H', signX + 46, signY + 12.5);
      ctx.textBaseline = 'alphabetic';
    }

    // Floor label pill cleanly mounted on right back wall (zero overlap with #04 seat!)
    const badgeW = this.sim.activeFloor === '1F' ? 108 : 126;
    const badgeX = this.roomX + rw - badgeW - 12;
    const badgeY = this.roomY - wallH + 14;
    ctx.fillStyle = 'rgba(34, 24, 52, 0.74)';
    this.drawRoundRect(badgeX, badgeY, badgeW, 24, 10);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '900 10.5px "PingFang HK", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      this.sim.activeFloor === '1F' ? '1F · 聯發士多主廳' : '2F · 懷舊閣樓雅座',
      badgeX + badgeW / 2,
      badgeY + 12.5,
    );
    ctx.textBaseline = 'alphabetic';

    // Floor Base (Honey-Oak Wood Planks / Pastel Cream / HK Retro Mosaic)
    const floorTheme = this.sim.save.floorTheme;
    const floorBase =
      floorTheme === 'pastel_cream'
        ? '#f5eadc'
        : floorTheme === 'hk_mosaic'
          ? '#e8e2d2'
          : '#d7a872';
    ctx.fillStyle = floorBase;
    this.drawRoundRect(this.roomX, this.roomY, rw, rh, 10);
    ctx.fill();

    // Tile / Plank texture detail
    for (let gy = 0; gy < this.rows; gy++) {
      for (let gx = 0; gx < this.cols; gx++) {
        const tx = this.roomX + gx * this.tileSize;
        const ty = this.roomY + gy * this.tileSize;
        if (floorTheme === 'honey_wood') {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(155, 98, 46, 0.08)' : 'rgba(255, 240, 210, 0.08)';
          ctx.fillRect(tx + 1, ty + 1, this.tileSize - 2, this.tileSize - 2);
          ctx.strokeStyle = 'rgba(120, 72, 32, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx, ty + this.tileSize * 0.5);
          ctx.lineTo(tx + this.tileSize, ty + this.tileSize * 0.5);
          ctx.stroke();
        } else if (floorTheme === 'hk_mosaic') {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(58, 128, 102, 0.24)' : 'rgba(255, 250, 240, 0.35)';
          ctx.fillRect(tx + 2, ty + 2, this.tileSize - 4, this.tileSize - 4);
        } else {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(249, 168, 212, 0.12)' : 'rgba(255, 255, 255, 0.22)';
          ctx.fillRect(tx + 2, ty + 2, this.tileSize - 4, this.tileSize - 4);
        }
      }
    }

    // Soft Cozy Woven Area Rug under seating lounge
    const rugX = this.roomX + this.tileSize * 2.15;
    const rugY = this.roomY + this.tileSize * 2.15;
    const rugW = this.tileSize * 4.7;
    const rugH = this.tileSize * 3.1;
    ctx.fillStyle =
      floorTheme === 'pastel_cream' ? 'rgba(196, 181, 253, 0.24)' : 'rgba(255, 245, 232, 0.28)';
    this.drawRoundRect(rugX, rugY, rugW, rugH, 18);
    ctx.fill();
    ctx.strokeStyle =
      floorTheme === 'pastel_cream' ? 'rgba(167, 139, 250, 0.38)' : 'rgba(245, 198, 140, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    this.drawRoundRect(rugX + 6, rugY + 6, rugW - 12, rugH - 12, 13);
    ctx.stroke();
    ctx.setLineDash([]);

    // Front glass storefront entrance on 1F
    if (this.sim.activeFloor === '1F') {
      const doorX = this.roomX + this.tileSize * 0.8;
      const doorY = this.roomY + rh - 4;
      ctx.fillStyle = '#f87171';
      this.drawRoundRect(doorX, doorY - 12, this.tileSize * 1.4, 14, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 248, 238, 0.8)';
      ctx.font = '900 8px "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WELCOME', doorX + this.tileSize * 0.7, doorY - 3);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.fillRect(doorX - 8, doorY + 2, this.tileSize * 1.6, 5);
    }

    // Wall LED Neon signs placed along gy === 0
    const wallNeons = this.sim.save.placedItems.filter(
      (i) => i.floor === this.sim.activeFloor && FURNITURE_BY_ID[i.itemId]?.category === 'neon',
    );
    for (const n of wallNeons) {
      const def = FURNITURE_BY_ID[n.itemId];
      const col = def.colors[n.colorIdx % def.colors.length];
      const nx = this.roomX + (n.gx + 0.5) * this.tileSize;
      const ny = this.roomY - wallH * 0.46;
      const halo = ctx.createRadialGradient(nx, ny, 4, nx, ny, this.tileSize * 0.82);
      halo.addColorStop(0, `${col}99`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(nx, ny, this.tileSize * 0.82, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(26, 18, 42, 0.65)';
      this.drawRoundRect(nx - 24, ny - 14, 48, 28, 10);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.font = `${Math.round(this.tileSize * 0.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, nx, ny + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  private drawReceptionAndCat(): void {
    const ctx = this.ctx;
    const ts = this.tileSize;

    if (this.sim.activeFloor === '1F') {
      // Cozy Front-Left Reception Counter (Warm Cream Top + Espresso Wood Body + Dual Monitor + Snack Jars!)
      const cx = this.roomX + ts * 0.12;
      const cy = this.roomY + ts * 0.12;
      const cw = ts * 2.55;
      const ch = ts * 0.96;

      ctx.fillStyle = 'rgba(30, 18, 42, 0.24)';
      this.drawRoundRect(cx + 3, cy + 8, cw, ch, 13);
      ctx.fill();

      ctx.fillStyle = '#6f4b38';
      this.drawRoundRect(cx, cy + 5, cw, ch, 13);
      ctx.fill();
      ctx.fillStyle = '#fff5e4';
      this.drawRoundRect(cx + 2, cy, cw - 4, ch * 0.72, 11);
      ctx.fill();

      // Reception Monitor & Keyboard
      ctx.fillStyle = '#2d254d';
      this.drawRoundRect(cx + cw * 0.12, cy + 7, 32, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(cx + cw * 0.12 + 4, cy + 11, 24, 11);
      ctx.fillStyle = '#c4b5fd';
      this.drawRoundRect(cx + cw * 0.15, cy + 30, 22, 5, 2);
      ctx.fill();

      // Retro Snack Glass Jars in middle of counter
      ['#fda4af', '#fde047', '#93c5fd'].forEach((jc, idx) => {
        ctx.fillStyle = jc;
        ctx.beginPath();
        ctx.arc(cx + cw * 0.48 + idx * 11, cy + ch * 0.34, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Warm Fishball Simmer Pot on counter right
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(cx + cw * 0.8, cy + ch * 0.38, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx + cw * 0.8, cy + ch * 0.38, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + cw * 0.8 - 3, cy + ch * 0.38 - 2, 2.8, 0, Math.PI * 2);
      ctx.arc(cx + cw * 0.8 + 3, cy + ch * 0.38 + 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      const stY = cy + ch * 0.38 - 11 - ((this.time * 12) % 10);
      ctx.beginPath();
      ctx.arc(cx + cw * 0.8, stY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Waiting guest badge neatly at front edge of counter (never covers back-wall neon sign!)
      const qCount = this.sim.getWaitingQueue().length;
      if (qCount > 0) {
        const bx = cx + cw * 0.5;
        const by = cy + ch + 1 + Math.sin(this.time * 4) * 2.5;
        ctx.fillStyle = '#6ee7c8';
        this.drawRoundRect(bx - 38, by - 11, 76, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#1f1635';
        ctx.font = '900 11px "PingFang HK", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`! 招呼 (${qCount})`, bx, by + 0.5);
        ctx.textBaseline = 'alphabetic';
      }

      // Chubby Orange Shop Cat "波仔" curled on a pastel cushion at bottom-left (gx: 0.6, gy: 4.7)
      const cat = this.tileToPx(0.6, 4.7);
      const breath = Math.sin(this.time * 2.5) * 1.4;
      ctx.fillStyle = 'rgba(30, 18, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cat.px, cat.py + 9, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cushion
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.ellipse(cat.px, cat.py + 5, 23, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      // Orange tabby body
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(cat.px - 1, cat.py + 1, 16 + breath * 0.4, 11 + breath * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cute round head + pointy cat ears
      ctx.beginPath();
      ctx.arc(cat.px + 10, cat.py - 5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cat.px + 4, cat.py - 11);
      ctx.lineTo(cat.px + 7, cat.py - 18);
      ctx.lineTo(cat.px + 11, cat.py - 12);
      ctx.moveTo(cat.px + 12, cat.py - 12);
      ctx.lineTo(cat.px + 16, cat.py - 18);
      ctx.lineTo(cat.px + 18, cat.py - 10);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cat.px - 5, cat.py - 6, 3, 5);
      ctx.fillRect(cat.px, cat.py - 7, 3, 5);
      ctx.fillStyle = '#241a36';
      ctx.beginPath();
      ctx.arc(cat.px + 8, cat.py - 5, 1.5, 0, Math.PI * 2);
      ctx.arc(cat.px + 13, cat.py - 5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 2F Big Screen HK Tournament / Retro Movie TV Wall!
      const sx = this.roomX + ts * 2.2;
      const sy = this.roomY - ts * 0.54;
      ctx.fillStyle = '#231b3a';
      this.drawRoundRect(sx, sy, ts * 3.4, ts * 0.46, 9);
      ctx.fill();
      const screenGlow = ctx.createLinearGradient(sx, sy, sx + ts * 3.4, sy);
      screenGlow.addColorStop(0, '#c084fc');
      screenGlow.addColorStop(0.5, '#38bdf8');
      screenGlow.addColorStop(1, '#f472b6');
      ctx.fillStyle = screenGlow;
      this.drawRoundRect(sx + 5, sy + 4, ts * 3.4 - 10, ts * 0.46 - 8, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 10.5px "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏆 聯發盃・懷舊街機大螢幕 LIVE', sx + ts * 1.7, sy + ts * 0.28);
    }
  }

  private drawPlacedFurniture(): void {
    const ctx = this.ctx;
    const ts = this.tileSize;
    const items = this.sim.save.placedItems
      .filter((i) => i.floor === this.sim.activeFloor && FURNITURE_BY_ID[i.itemId]?.category !== 'neon')
      .sort((a, b) => a.gy - b.gy);

    for (const item of items) {
      const def = FURNITURE_BY_ID[item.itemId];
      if (!def) continue;
      const { px, py } = this.tileToPx(item.gx, item.gy);
      const accent = def.colors[item.colorIdx % def.colors.length];
      const selected = this.buildMode && this.selectedItemUid === item.uid;

      if (selected) {
        ctx.strokeStyle = '#6ee7c8';
        ctx.lineWidth = 3;
        this.drawRoundRect(px - ts * 0.48, py - ts * 0.48, ts * 0.96, ts * 0.96, 14);
        ctx.stroke();
      }

      // Soft ambient contact shadow
      ctx.fillStyle = 'rgba(30, 18, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(px, py + ts * 0.34, ts * 0.42, ts * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();

      if (item.itemId === 'snack_booth' || item.itemId === 'couple_sofa') {
        const isSofa = item.itemId === 'couple_sofa';
        // Chunky warm wooden booth table
        ctx.fillStyle = '#7c4e30';
        this.drawRoundRect(px - ts * 0.42, py - ts * 0.28, ts * 0.84, ts * 0.42, 11);
        ctx.fill();
        ctx.fillStyle = '#faebd7';
        this.drawRoundRect(px - ts * 0.39, py - ts * 0.31, ts * 0.78, ts * 0.32, 9);
        ctx.fill();
        // Cute tabletop bowl & chilled Vitasoy cup
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(px - ts * 0.14, py - ts * 0.15, ts * 0.085, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6ee7b7';
        this.drawRoundRect(px + ts * 0.1, py - ts * 0.22, ts * 0.11, ts * 0.14, 3);
        ctx.fill();
        // Plush pastel toy chair/sofa cushion
        ctx.fillStyle = accent;
        this.drawRoundRect(
          px - ts * (isSofa ? 0.42 : 0.28),
          py + ts * 0.09,
          ts * (isSofa ? 0.84 : 0.56),
          ts * 0.31,
          12,
        );
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        this.drawRoundRect(
          px - ts * (isSofa ? 0.34 : 0.21),
          py + ts * 0.13,
          ts * (isSofa ? 0.68 : 0.42),
          ts * 0.09,
          5,
        );
        ctx.fill();
      } else if (item.itemId === 'arcade_rig') {
        // Chunky Cozy RGB Arcade / Retro PC Desk!
        ctx.fillStyle = '#34264f';
        this.drawRoundRect(px - ts * 0.43, py - ts * 0.36, ts * 0.86, ts * 0.48, 11);
        ctx.fill();
        // Ambient RGB screen glow
        const glow = ctx.createRadialGradient(px, py - ts * 0.16, 4, px, py - ts * 0.16, ts * 0.52);
        glow.addColorStop(0, `${accent}bb`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - ts * 0.16, ts * 0.52, 0, Math.PI * 2);
        ctx.fill();
        // Dual glowing pastel monitors
        ctx.fillStyle = accent;
        this.drawRoundRect(px - ts * 0.35, py - ts * 0.3, ts * 0.33, ts * 0.22, 6);
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        this.drawRoundRect(px + ts * 0.02, py - ts * 0.3, ts * 0.33, ts * 0.22, 6);
        ctx.fill();
        // Mini glowing keyboard
        ctx.fillStyle = 'rgba(255, 248, 238, 0.88)';
        this.drawRoundRect(px - ts * 0.18, py - ts * 0.03, ts * 0.36, ts * 0.08, 3);
        ctx.fill();
        // Pastel gaming chair
        ctx.fillStyle = accent;
        this.drawRoundRect(px - ts * 0.26, py + ts * 0.11, ts * 0.52, ts * 0.28, 11);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        this.drawRoundRect(px - ts * 0.18, py + ts * 0.15, ts * 0.36, ts * 0.08, 4);
        ctx.fill();
      } else if (item.itemId === 'potted_plant') {
        // Lush terracotta pot + layered tropical foliage
        ctx.fillStyle = '#d99b6e';
        this.drawRoundRect(px - 15, py + 4, 30, 20, 7);
        ctx.fill();
        ctx.fillStyle = '#b47449';
        this.drawRoundRect(px - 17, py + 1, 34, 7, 4);
        ctx.fill();
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(px - 10, py - 4, 13, 0, Math.PI * 2);
        ctx.arc(px + 10, py - 5, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(px - 6, py - 10, 12, 0, Math.PI * 2);
        ctx.arc(px + 7, py - 11, 11, 0, Math.PI * 2);
        ctx.arc(px, py - 17, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.itemId === 'soda_fridge') {
        // Retro Glass-Door HK Beverage Fridge with high-contrast 2°C LED display!
        ctx.fillStyle = '#475569';
        this.drawRoundRect(px - ts * 0.39, py - ts * 0.42, ts * 0.78, ts * 0.82, 12);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        this.drawRoundRect(px - ts * 0.36, py - ts * 0.39, ts * 0.72, ts * 0.76, 10);
        ctx.fill();
        // Dark cold glass interior
        ctx.fillStyle = '#1e293b';
        this.drawRoundRect(px - ts * 0.29, py - ts * 0.16, ts * 0.58, ts * 0.46, 7);
        ctx.fill();
        // Colorful HK drinks lined inside fridge (Vitasoy, Coke, Lemon Tea, Cream Soda)
        const drinkRows = [
          ['#4ade80', '#f87171', '#fbbf24', '#38bdf8'],
          ['#a78bfa', '#6ee7b7', '#fb7185', '#fde047'],
        ];
        drinkRows.forEach((row, rIdx) => {
          row.forEach((col, cIdx) => {
            ctx.fillStyle = col;
            this.drawRoundRect(
              px - ts * 0.24 + cIdx * ts * 0.125,
              py - ts * 0.11 + rIdx * ts * 0.2,
              ts * 0.095,
              ts * 0.14,
              2.5,
            );
            ctx.fill();
          });
        });
        // High-contrast dark navy LED temperature header (`2°C` crystal clear on ALL floor themes!)
        ctx.fillStyle = '#1e1b4b';
        this.drawRoundRect(px - ts * 0.27, py - ts * 0.34, ts * 0.54, ts * 0.15, 5);
        ctx.fill();
        ctx.fillStyle = '#6ee7c8';
        ctx.font = '900 10px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❄️ 2°C', px, py - ts * 0.265);
        ctx.textBaseline = 'alphabetic';
      } else {
        // Cozy HK Comic Bookshelf
        ctx.fillStyle = '#6f4329';
        this.drawRoundRect(px - ts * 0.39, py - ts * 0.38, ts * 0.78, ts * 0.7, 11);
        ctx.fill();
        ctx.fillStyle = '#4a2c1a';
        this.drawRoundRect(px - ts * 0.32, py - ts * 0.28, ts * 0.64, ts * 0.23, 4);
        ctx.fill();
        this.drawRoundRect(px - ts * 0.32, py + ts * 0.02, ts * 0.64, ts * 0.23, 4);
        ctx.fill();
        const bookCols = ['#fda4af', '#fde047', '#6ee7b7', '#c4b5fd', '#7dd3fc'];
        bookCols.forEach((bc, idx) => {
          ctx.fillStyle = bc;
          ctx.fillRect(px - ts * 0.28 + idx * ts * 0.115, py - ts * 0.26, ts * 0.09, ts * 0.19);
          ctx.fillStyle = bookCols[(idx + 2) % bookCols.length];
          ctx.fillRect(px - ts * 0.28 + idx * ts * 0.115, py + ts * 0.04, ts * 0.09, ts * 0.19);
        });
      }

      // Seat number badge (#01, #02...)
      if (item.seatNo) {
        ctx.fillStyle = 'rgba(36, 26, 54, 0.9)';
        this.drawRoundRect(px - 15, py - ts * 0.48, 30, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff8ee';
        ctx.font = '800 9.5px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${String(item.seatNo).padStart(2, '0')}`, px, py - ts * 0.48 + 8.5);
        ctx.textBaseline = 'alphabetic';
      }

      // Maintenance alert bubble ("🔧 吹塵!") — below top-row machines so wall neon signs stay clear
      if (item.needsMaint) {
        const baseY = item.gy === 0 ? py + ts * 0.42 : py - ts * 0.58;
        const my = baseY + Math.sin(this.time * 5) * 2.5;
        ctx.fillStyle = '#fda4af';
        this.drawRoundRect(px - 28, my - 10, 56, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#241a36';
        ctx.font = '900 10px "PingFang HK", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔧 吹塵!', px, my + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
    }
  }

  private drawChibiGuests(): void {
    // Draw waiting guests lined up cheerfully in front of 1F counter so shop feels alive!
    if (this.sim.activeFloor === '1F') {
      const waiting = this.sim.getWaitingQueue();
      waiting.slice(0, 3).forEach((wg, idx) => {
        const { px, py } = this.tileToPx(0.65 + idx * 0.65, 1.38);
        const bob = Math.sin(this.time * 3 + idx * 1.4) * 1.4;
        this.drawToyChibi(px, py - bob, wg);
      });
    }

    const guests = this.sim.guests
      .filter((g) => g.floor === this.sim.activeFloor && g.state !== 'waiting_checkin')
      .sort((a, b) => a.y - b.y);

    for (const g of guests) {
      const { px, py } = this.tileToPx(g.x, g.y);
      const bob = g.state === 'chilling' ? Math.sin(this.time * 2.5) * 1.2 : Math.abs(Math.sin(g.walkPhase)) * 3;
      this.drawToyChibi(px, py - bob, g);
    }
  }

  private drawToyChibi(sx: number, sy: number, g: CozyGuest): void {
    const ctx = this.ctx;
    const sc = this.tileSize / 66;

    // Soft toy shadow
    ctx.fillStyle = 'rgba(28, 18, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 14 * sc, 13 * sc, 6 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cozy rounded sweater torso
    ctx.fillStyle = g.outfitColor;
    this.drawRoundRect(sx - 10 * sc, sy - 4 * sc, 20 * sc, 18 * sc, 9 * sc);
    ctx.fill();

    // Oversized soft chibi head
    ctx.fillStyle = g.skinColor;
    ctx.beginPath();
    ctx.arc(sx, sy - 14 * sc, 13 * sc, 0, Math.PI * 2);
    ctx.fill();

    // Hair or cozy knit beanie
    ctx.fillStyle = g.beanieColor ?? g.hairColor;
    ctx.beginPath();
    ctx.arc(sx, sy - 17 * sc, 13.5 * sc, Math.PI, Math.PI * 2);
    ctx.fill();

    // Rosy blushed cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx - 6.5 * sc, sy - 11.5 * sc, 3 * sc, 1.8 * sc, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + 6.5 * sc, sy - 11.5 * sc, 3 * sc, 1.8 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy dark eyes with sparkle dot
    ctx.fillStyle = '#241a36';
    ctx.beginPath();
    ctx.arc(sx - 4.5 * sc, sy - 14 * sc, 2.2 * sc, 0, Math.PI * 2);
    ctx.arc(sx + 4.5 * sc, sy - 14 * sc, 2.2 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(sx - 5.2 * sc, sy - 14.8 * sc, 0.8 * sc, 0, Math.PI * 2);
    ctx.arc(sx + 3.8 * sc, sy - 14.8 * sc, 0.8 * sc, 0, Math.PI * 2);
    ctx.fill();

    // Cozy mood bubble
    if (g.moodBubble) {
      ctx.fillStyle = 'rgba(255, 248, 238, 0.94)';
      ctx.beginPath();
      ctx.arc(sx + 14 * sc, sy - 28 * sc, 10 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.round(11 * sc)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.moodBubble, sx + 14 * sc, sy - 27.5 * sc);
      ctx.textBaseline = 'alphabetic';
    }
  }

  private drawWarmLightingOverlay(): void {
    const ctx = this.ctx;
    const rw = this.cols * this.tileSize;
    const rh = this.rows * this.tileSize;

    // Warm golden pendant lamp light pools (soft ambient warmth!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lamps = [
      { x: this.roomX + rw * 0.25, y: this.roomY + rh * 0.28, r: this.tileSize * 2.4 },
      { x: this.roomX + rw * 0.72, y: this.roomY + rh * 0.56, r: this.tileSize * 2.6 },
    ];
    for (const l of lamps) {
      const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(255, 210, 130, 0.13)');
      g.addColorStop(1, 'rgba(255, 210, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBuildGridOverlay(): void {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255, 248, 238, 0.45)';
    ctx.lineWidth = 1.4;
    for (let gy = 0; gy < this.rows; gy++) {
      for (let gx = 0; gx < this.cols; gx++) {
        ctx.strokeRect(
          this.roomX + gx * this.tileSize + 2,
          this.roomY + gy * this.tileSize + 2,
          this.tileSize - 4,
          this.tileSize - 4,
        );
      }
    }
  }

  private drawFloatingPops(dt: number): void {
    const ctx = this.ctx;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += dt;
      if (f.age >= 1.4) {
        this.floats.splice(i, 1);
        continue;
      }
      if (f.floor !== this.sim.activeFloor) continue;
      const { px, py } = this.tileToPx(f.gx, f.gy);
      ctx.save();
      ctx.globalAlpha = 1 - f.age / 1.4;
      ctx.font = '900 13px "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(36, 26, 54, 0.85)';
      this.drawRoundRect(px - 44, py - 34 - f.age * 30, 88, 22, 11);
      ctx.fill();
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, px, py - 19 - f.age * 30);
      ctx.restore();
    }
  }
}
