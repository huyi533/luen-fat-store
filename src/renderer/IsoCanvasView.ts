import { PRODUCT_BY_ID } from '../data/catalog';
import type { CustomerEntity, DragTargetZone, StaffEntity } from '../data/types';
import { STATIONS, type TycoonSimulation } from '../systems/simulation';
import { isoToScreen, screenToIso, TILE_H, TILE_W, type IsoViewport } from './isoMath';

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

export interface CanvasInteractionCallbacks {
  onTapFishballWarmer: () => void;
  onDragStateChanged: (draggingStaffName: string | null) => void;
}

/**
 * 1990s Hong Kong Isometric Pixel-Art Canvas Renderer & Drag-to-Assign Controller
 * Inspired by 《我的餐廳：夢想開張》 / 《夢幻西餐廳》
 * Zero WebGL — 60 FPS native HTML5 2D Canvas on iPad, iPhone, Safari, Chrome & Antigravity!
 */
export class IsoCanvasView {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sim: TycoonSimulation;
  private cb: CanvasInteractionCallbacks;

  private vp: IsoViewport = { originX: 400, originY: 110, scale: 1 };
  private cssW = 800;
  private cssH = 500;
  private floats: FloatingText[] = [];
  private time = 0;

  // Drag-to-assign staff state (pauses time while dragging!)
  private draggingStaffId: string | null = null;
  private dragScreenX = 0;
  private dragScreenY = 0;
  private hoveredZoneId: string | null = null;
  private activeZones: DragTargetZone[] = [];

  // Rain drops (screen space)
  private raindrops = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    len: 10 + Math.random() * 14,
  }));

  constructor(
    canvas: HTMLCanvasElement,
    sim: TycoonSimulation,
    cb: CanvasInteractionCallbacks,
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sim = sim;
    this.cb = cb;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindPointerEvents();
  }

  public addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floats.push({ x, y, text, color, age: 0 });
    if (this.floats.length > 14) this.floats.shift();
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const w = Math.max(320, parent?.clientWidth || window.innerWidth || 800);
    const h = Math.max(240, parent?.clientHeight || window.innerHeight || 500);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = w;
    this.cssH = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit full isometric corner block (approx 16 tiles across) neatly inside viewport
    const scaleX = w / (14.2 * TILE_W);
    const scaleY = h / (15.5 * TILE_H);
    const scale = Math.max(0.55, Math.min(1.38, Math.min(scaleX, scaleY) * 1.18));
    this.vp = {
      scale,
      originX: w * 0.5,
      originY: h * 0.16,
    };
  }

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private findStaffNear(sx: number, sy: number): StaffEntity | null {
    let best: StaffEntity | null = null;
    let bestDist = 42 * this.vp.scale;
    for (const st of this.sim.staff) {
      const p = isoToScreen(st.x, st.y, this.vp, 18);
      const d = Math.hypot(p.sx - sx, p.sy - sy);
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return best;
  }

  private findZoneNear(sx: number, sy: number): DragTargetZone | null {
    let best: DragTargetZone | null = null;
    let bestDist = 52 * this.vp.scale;
    for (const z of this.activeZones) {
      const p = isoToScreen(z.x, z.y, this.vp, 8);
      const d = Math.hypot(p.sx - sx, p.sy - sy);
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    return best;
  }

  private bindPointerEvents(): void {
    this.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (!this.sim.isOpen) return;
      const pt = this.getCanvasPoint(e);

      // 1. Check if grabbing a staff member to drag-assign!
      const grabbed = this.findStaffNear(pt.x, pt.y);
      if (grabbed) {
        this.draggingStaffId = grabbed.id;
        this.dragScreenX = pt.x;
        this.dragScreenY = pt.y;
        this.sim.pausedByDrag = true;
        this.activeZones = this.sim.getDragTargetZones();
        this.hoveredZoneId = null;
        this.cb.onDragStateChanged(grabbed.def.name);
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }

      // 2. Check direct taps on interactive shop hotspots (Shop Cat 波仔, Bottle Crate, Fishball Warmer!)
      const catPt = isoToScreen(STATIONS.shopCat.x, STATIONS.shopCat.y, this.vp, 10);
      if (Math.hypot(catPt.sx - pt.x, catPt.sy - pt.y) < 34 * this.vp.scale) {
        this.sim.petShopCat();
        return;
      }
      const cratePt = isoToScreen(STATIONS.bottleCrate.x, STATIONS.bottleCrate.y, this.vp, 8);
      if (Math.hypot(cratePt.sx - pt.x, cratePt.sy - pt.y) < 36 * this.vp.scale) {
        if (this.sim.save.bottlesInCrate > 0) {
          this.sim.recycleBottleCrate();
        } else {
          this.addFloatingText(STATIONS.bottleCrate.x, STATIONS.bottleCrate.y, '🍾 暫時未有空樽', '#475569');
        }
        return;
      }
      const warmerPt = isoToScreen(STATIONS.warmerBehind.x, STATIONS.warmerBehind.y + 0.3, this.vp, 16);
      if (Math.hypot(warmerPt.sx - pt.x, warmerPt.sy - pt.y) < 42 * this.vp.scale) {
        this.cb.onTapFishballWarmer();
        return;
      }

      // 3. Tapping a mess or dirty table directly assigns nearest idle staff!
      const iso = screenToIso(pt.x, pt.y, this.vp);
      const zones = this.sim.getDragTargetZones();
      const nearestZone = zones.find((z) => Math.hypot(z.x - iso.gx, z.y - iso.gy) < 1.15);
      if (nearestZone && this.sim.staff.length > 0) {
        const idleStaff = this.sim.staff.find((s) => s.state === 'idle') ?? this.sim.staff[0];
        this.sim.assignStaffToZone(idleStaff.id, nearestZone);
      }
    });

    this.canvas.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.draggingStaffId) return;
      const pt = this.getCanvasPoint(e);
      this.dragScreenX = pt.x;
      this.dragScreenY = pt.y;
      const zone = this.findZoneNear(pt.x, pt.y);
      this.hoveredZoneId = zone ? zone.id : null;
    });

    const endDrag = () => {
      if (!this.draggingStaffId) return;
      const stId = this.draggingStaffId;
      const targetZone = this.activeZones.find((z) => z.id === this.hoveredZoneId) ?? null;
      this.draggingStaffId = null;
      this.hoveredZoneId = null;
      this.sim.pausedByDrag = false;
      this.cb.onDragStateChanged(null);
      if (targetZone) {
        this.sim.assignStaffToZone(stId, targetZone);
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  // === DRAWING PRIMITIVES ===
  private drawIsoDiamond(
    gx: number,
    gy: number,
    wTiles: number,
    hTiles: number,
    fill: string,
    stroke?: string,
    elev = 0,
  ): void {
    const ctx = this.ctx;
    const p0 = isoToScreen(gx, gy, this.vp, elev);
    const p1 = isoToScreen(gx + wTiles, gy, this.vp, elev);
    const p2 = isoToScreen(gx + wTiles, gy + hTiles, this.vp, elev);
    const p3 = isoToScreen(gx, gy + hTiles, this.vp, elev);
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1, this.vp.scale);
      ctx.stroke();
    }
  }

  private drawIsoBox(
    gx: number,
    gy: number,
    w: number,
    d: number,
    hPx: number,
    topCol: string,
    leftCol: string,
    rightCol: string,
    outline = '#23293a',
    baseElev = 0,
  ): void {
    const ctx = this.ctx;
    const b0 = isoToScreen(gx, gy, this.vp, baseElev);
    const b1 = isoToScreen(gx + w, gy, this.vp, baseElev);
    const b2 = isoToScreen(gx + w, gy + d, this.vp, baseElev);
    const b3 = isoToScreen(gx, gy + d, this.vp, baseElev);

    const t0 = isoToScreen(gx, gy, this.vp, baseElev + hPx);
    const t1 = isoToScreen(gx + w, gy, this.vp, baseElev + hPx);
    const t2 = isoToScreen(gx + w, gy + d, this.vp, baseElev + hPx);
    const t3 = isoToScreen(gx, gy + d, this.vp, baseElev + hPx);

    const lw = Math.max(1, 1.15 * this.vp.scale);

    // Left visible face (gy + d edge: b3 -> b2 -> t2 -> t3)
    ctx.beginPath();
    ctx.moveTo(b3.sx, b3.sy);
    ctx.lineTo(b2.sx, b2.sy);
    ctx.lineTo(t2.sx, t2.sy);
    ctx.lineTo(t3.sx, t3.sy);
    ctx.closePath();
    ctx.fillStyle = leftCol;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    // Right visible face (gx + w edge: b1 -> b2 -> t2 -> t1)
    ctx.beginPath();
    ctx.moveTo(b1.sx, b1.sy);
    ctx.lineTo(b2.sx, b2.sy);
    ctx.lineTo(t2.sx, t2.sy);
    ctx.lineTo(t1.sx, t1.sy);
    ctx.closePath();
    ctx.fillStyle = rightCol;
    ctx.fill();
    ctx.stroke();

    // Top face (t0 -> t1 -> t2 -> t3)
    ctx.beginPath();
    ctx.moveTo(t0.sx, t0.sy);
    ctx.lineTo(t1.sx, t1.sy);
    ctx.lineTo(t2.sx, t2.sy);
    ctx.lineTo(t3.sx, t3.sy);
    ctx.closePath();
    ctx.fillStyle = topCol;
    ctx.fill();
    ctx.stroke();
  }

  public render(dt: number): void {
    this.time += dt;
    const ctx = this.ctx;

    // Background sky / urban ground base (cool twilight shift after 18:30!)
    const hour = this.sim.clockMinutes / 60;
    const isEvening = hour >= 18.5;
    const bgCol =
      this.sim.weather === 'typhoon'
        ? '#2a3345'
        : isEvening
          ? '#2c354c'
          : '#8a94a6';
    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    // 1. Exterior Hong Kong Street, Sidewalks, Crosswalks, Trees & Neighboring Tong Lau Roofs
    this.drawHongKongStreetAndRoofs();

    // 2. Tuck Shop Floor (wood / checker / green-white mosaic) & Cutaway Back Walls
    this.drawShopFloorAndWalls();

    // 3. Static Floor Details (Red Welcome Mat, Rain Newspaper Mat, Messes)
    this.drawFloorDetails();

    // 4. Depth-Sorted Interior Furniture, Stations, Staff, Customers, Vehicles & Pedestrians!
    this.drawDepthSortedWorld();

    // 5. Street Signage & Bus Stop foreground overlays
    this.drawStreetSigns();

    // 6. Drag-to-Assign Golden Yellow Target Zones (Exact 《我的餐廳》 style!)
    if (this.draggingStaffId) {
      this.drawDragOverlay();
    }

    // 7. Rain / Typhoon Streaks & Evening Warm Glow Tint
    this.drawWeatherAndLighting(dt, isEvening);

    // 8. Floating Cash / Tip / Action Popups
    this.drawFloatingTexts(dt);
  }

  private drawHongKongStreetAndRoofs(): void {
    const ctx = this.ctx;

    // Main urban grey sidewalk slab surrounding the corner shop
    this.drawIsoDiamond(-3, -3, 18, 17, '#aeb5bf');

    // Front road (y in [10.4 .. 13.6], x in [-4 .. 16]) — 鴻圖道 / 聯發街
    this.drawIsoDiamond(-4, 10.5, 21, 3.2, '#3d4554', '#2b313d');
    // Right cross road (x in [10.8 .. 14.0], y in [-4 .. 14]) — 觀塘道 / 深水埗道
    this.drawIsoDiamond(10.8, -4, 3.3, 18, '#3d4554', '#2b313d');

    // Dashed yellow HK road centerlines
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.5, 2 * this.vp.scale);
    ctx.setLineDash([8 * this.vp.scale, 8 * this.vp.scale]);
    const r0 = isoToScreen(-3, 12.1, this.vp);
    const r1 = isoToScreen(10.6, 12.1, this.vp);
    ctx.beginPath();
    ctx.moveTo(r0.sx, r0.sy);
    ctx.lineTo(r1.sx, r1.sy);
    ctx.stroke();

    const r2 = isoToScreen(12.45, -3, this.vp);
    const r3 = isoToScreen(12.45, 10.3, this.vp);
    ctx.beginPath();
    ctx.moveTo(r2.sx, r2.sy);
    ctx.lineTo(r3.sx, r3.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Iconic Hong Kong White Zebra Crosswalk at the corner!
    for (let i = 0; i < 5; i++) {
      this.drawIsoDiamond(8.8, 10.8 + i * 0.56, 1.35, 0.3, '#f1f5f9');
    }

    // Sidewalk curb tiles around the shopfront (y = 8.8..10.4)
    for (let gx = 0; gx <= 10; gx++) {
      this.drawIsoDiamond(gx, 9.0, 1, 1.4, gx % 2 === 0 ? '#c8cdd6' : '#bec4ce', '#9aa2b0');
    }
    for (let gy = 0; gy <= 9; gy++) {
      this.drawIsoDiamond(9.4, gy, 1.3, 1, gy % 2 === 0 ? '#c8cdd6' : '#bec4ce', '#9aa2b0');
    }

    // Neighboring Hong Kong Tong Lau Roofs (Back-left & Back-right blocks, like 藥房 / 大押 in reference!)
    // Back-left neighboring roof
    this.drawIsoBox(-2.8, 0.6, 3.6, 7.6, 48, '#948678', '#74675c', '#63574d');
    // Rooftop AC units & tile pattern
    this.drawIsoBox(-1.8, 2.2, 0.9, 0.9, 10, '#cbd5e1', '#94a3b8', '#64748b', '#334155', 48);
    this.drawIsoBox(-1.8, 4.6, 0.9, 0.9, 10, '#cbd5e1', '#94a3b8', '#64748b', '#334155', 48);

    // Back-right neighboring rooftop (with iconic 藥房 & 涼茶 signs!)
    this.drawIsoBox(0.8, -2.8, 8.4, 3.5, 52, '#8b7b6e', '#6f6156', '#5e5248');
    // Classic brown tiled rooftop grid accents (just like 《我的餐廳》!)
    for (let rx = 1.4; rx < 8.4; rx += 1.7) {
      this.drawIsoDiamond(rx, -2.3, 1.3, 1.1, '#a39181', '#7d6e61', 52);
      this.drawIsoDiamond(rx, -0.9, 1.3, 1.1, '#a39181', '#7d6e61', 52);
    }

    // Round sage-green Hong Kong street trees on the sidewalk
    const treeSpots = [
      { x: 0.4, y: 9.7 },
      { x: 7.4, y: 9.7 },
      { x: 10.1, y: 1.5 },
      { x: 10.1, y: 6.2 },
    ];
    for (const tr of treeSpots) {
      const p = isoToScreen(tr.x, tr.y, this.vp, 0);
      const s = this.vp.scale;
      // Tree trunk
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(p.sx - 3 * s, p.sy - 14 * s, 6 * s, 14 * s);
      // Leafy canopy
      ctx.beginPath();
      ctx.arc(p.sx, p.sy - 20 * s, 13 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#4d8b55';
      ctx.fill();
      ctx.strokeStyle = '#1f3b24';
      ctx.lineWidth = 1.3 * s;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.sx - 3 * s, p.sy - 23 * s, 6 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#6fb375';
      ctx.fill();
    }
  }

  private drawShopFloorAndWalls(): void {
    const style = this.sim.save.floorStyle;

    // Floor tiles x: 1..9 (8 tiles), y: 1..9 (8 tiles)
    for (let gx = 1; gx < 9; gx++) {
      for (let gy = 1; gy < 9; gy++) {
        let col = '#d8b482';
        let stroke = '#b89262';
        // Hot food cooking corner (x: 4..7, y: 1..3) gets clean white-grey kitchen checkerboard!
        if (gx >= 4 && gx < 7 && gy >= 1 && gy < 3) {
          col = (gx + gy) % 2 === 0 ? '#f1f5f9' : '#cbd5e1';
          stroke = '#94a3b8';
        } else if (style === 'checker') {
          col = (gx + gy) % 2 === 0 ? '#f5efe2' : '#374151';
          stroke = '#6b7280';
        } else if (style === 'mosaic') {
          col = (gx + gy) % 2 === 0 ? '#f5efe2' : '#3c946e';
          stroke = '#266348';
        } else {
          // Warm honey-oak parquet planks (classic 《我的餐廳》 look!)
          col = (gx + gy) % 2 === 0 ? '#deb987' : '#d2aa74';
          stroke = '#b58d58';
        }
        this.drawIsoDiamond(gx, gy, 1, 1, col, stroke);
      }
    }

    // Back-Left Wall (x = 1, y = 1..9) & Back-Right Wall (y = 1, x = 1..9) — Cutaway height 52px
    // Back-Right wall along y = 1
    this.drawIsoBox(1, 0.75, 8.2, 0.25, 52, '#f8f2e4', '#e8dec9', '#d6c8ad');
    // Back-Left wall along x = 1
    this.drawIsoBox(0.75, 1, 0.25, 8.0, 52, '#f8f2e4', '#dfd3bc', '#cbbba0');

    // Classic HK green-mosaic wainscot strip along bottom of back walls
    this.drawIsoBox(1.02, 0.98, 7.9, 0.06, 18, '#2e7d5a', '#2e7d5a', '#256347', '#1c4d37');
    this.drawIsoBox(0.98, 1.02, 0.06, 7.9, 18, '#388e68', '#388e68', '#256347', '#1c4d37');

    // Front cutaway low walls framing the wide shop entrance (y = 8.9)
    this.drawIsoBox(1, 8.85, 2.5, 0.2, 16, '#f8f2e4', '#e2d7c2', '#cbbba0');
    this.drawIsoBox(5.6, 8.85, 3.6, 0.2, 16, '#f8f2e4', '#e2d7c2', '#cbbba0');
    // Right cutaway low wall (x = 9.0)
    this.drawIsoBox(9.0, 1, 0.2, 8.0, 16, '#f8f2e4', '#d6c8ad', '#c0b095');

    // Festive Red & Gold HK Fai Chun (揮春) on back wall
    const ctx = this.ctx;
    const s = this.vp.scale;
    const fc = isoToScreen(3.0, 1.05, this.vp, 34);
    ctx.fillStyle = '#c81e1e';
    ctx.fillRect(fc.sx - 8 * s, fc.sy - 14 * s, 16 * s, 26 * s);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2 * s;
    ctx.strokeRect(fc.sx - 8 * s, fc.sy - 14 * s, 16 * s, 26 * s);
    ctx.fillStyle = '#fef08a';
    ctx.font = `900 ${Math.round(9 * s)}px "PingFang HK", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('聯發', fc.sx, fc.sy + 2 * s);

    // Optional Wall Upgrades!
    if (this.sim.save.ownedDecor.includes('crt_tv')) {
      this.drawIsoBox(1.4, 1.05, 0.9, 0.45, 18, '#475569', '#334155', '#1e293b', '#0f172a', 26);
      const tvp = isoToScreen(1.85, 1.52, this.vp, 35);
      ctx.fillStyle = this.sim.weather === 'typhoon' ? '#1d4ed8' : '#0f766e';
      ctx.fillRect(tvp.sx - 10 * s, tvp.sy - 7 * s, 20 * s, 13 * s);
      if (this.sim.weather === 'typhoon') {
        ctx.fillStyle = '#facc15';
        ctx.font = `900 ${Math.round(8 * s)}px sans-serif`;
        ctx.fillText('T8', tvp.sx, tvp.sy + 3 * s);
      }
    }

    if (this.sim.save.ownedDecor.includes('ac_unit')) {
      this.drawIsoBox(7.2, 1.02, 1.1, 0.42, 13, '#f1f5f9', '#cbd5e1', '#94a3b8', '#334155', 34);
    }

    if (this.sim.save.ownedDecor.includes('milk_tower')) {
      // Classic HK Black & White Evaporated Milk Can Pyramid on back counter shelf!
      const mp = isoToScreen(4.1, 1.15, this.vp, 26);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col <= row; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#fffdf8' : '#dc2626';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1;
          ctx.fillRect(mp.sx + (col - row * 0.5) * 7 * s - 3 * s, mp.sy - (2 - row) * 7 * s, 6 * s, 7 * s);
          ctx.strokeRect(mp.sx + (col - row * 0.5) * 7 * s - 3 * s, mp.sy - (2 - row) * 7 * s, 6 * s, 7 * s);
        }
      }
    }
  }

  private drawFloorDetails(): void {
    // Bright Red Hong Kong Welcome Mat at entrance!
    this.drawIsoDiamond(3.8, 8.2, 1.4, 0.65, '#dc2626', '#7f1d1d');

    // Optional Rain Newspaper Mat
    if (this.sim.newspaperLaid) {
      this.drawIsoDiamond(3.6, 7.3, 1.7, 0.85, '#e7dfd0', '#64748b');
    }

    // Wet puddles / snack wrappers
    for (const m of this.sim.messes) {
      const p = isoToScreen(m.x, m.y, this.vp, 0);
      const s = this.vp.scale;
      this.ctx.beginPath();
      this.ctx.ellipse(p.sx, p.sy, 14 * s, 8 * s, 0, 0, Math.PI * 2);
      this.ctx.fillStyle = m.kind === 'puddle' ? 'rgba(56, 189, 248, 0.65)' : 'rgba(245, 158, 11, 0.7)';
      this.ctx.fill();
      this.ctx.strokeStyle = '#0369a1';
      this.ctx.lineWidth = 1 * s;
      this.ctx.stroke();
    }
  }

  private drawDepthSortedWorld(): void {
    type DrawItem = { depth: number; draw: () => void };
    const list: DrawItem[] = [];

    // 1. Double-door 2°C Beverage Fridge (x: 1.2..2.0, y: 2.3..4.0)
    list.push({
      depth: 2.0 + 3.8,
      draw: () => {
        this.drawIsoBox(1.15, 2.2, 0.8, 1.8, 38, '#e2e8f0', '#93c5fd', '#bae6fd', '#1e3a8a');
        const p = isoToScreen(1.96, 3.1, this.vp, 22);
        const s = this.vp.scale;
        this.ctx.fillStyle = '#0284c7';
        this.ctx.fillRect(p.sx - 12 * s, p.sy - 16 * s, 24 * s, 7 * s);
        this.ctx.fillStyle = '#fff';
        this.ctx.font = `900 ${Math.round(7 * s)}px sans-serif`;
        this.ctx.textAlign = 'center';
        this.ctx.fillText('2°C 凍飲', p.sx, p.sy - 10 * s);
      },
    });

    // 2. Steaming Curry Fishball & Siu Mai Hot Warmer Counter (x: 4.7..6.8, y: 1.2..2.2)
    list.push({
      depth: 6.2 + 2.2,
      draw: () => {
        const isUpgraded = this.sim.save.ownedDecor.includes('turbo_warmer');
        this.drawIsoBox(4.8, 1.25, 2.0, 0.9, 24, isUpgraded ? '#fef08a' : '#e2e8f0', '#b91c1c', '#991b1b', '#23293a');
        // Curry pot & yellow siu mai tray on top
        const p1 = isoToScreen(5.3, 1.7, this.vp, 25);
        const p2 = isoToScreen(6.2, 1.7, this.vp, 25);
        const s = this.vp.scale;
        this.ctx.fillStyle = '#f59e0b';
        this.ctx.beginPath();
        this.ctx.ellipse(p1.sx, p1.sy, 9 * s, 5 * s, 0, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.fillStyle = '#fde047';
        this.ctx.beginPath();
        this.ctx.ellipse(p2.sx, p2.sy, 9 * s, 5 * s, 0, 0, Math.PI * 2);
        this.ctx.fill();
        // Animated rising pixel steam!
        for (let k = 0; k < 3; k++) {
          const ph = (this.time * 0.9 + k * 0.33) % 1;
          this.ctx.fillStyle = `rgba(255,255,255,${(1 - ph) * 0.7})`;
          this.ctx.beginPath();
          this.ctx.arc(p1.sx + Math.sin(this.time * 3 + k) * 3 * s, p1.sy - ph * 18 * s, (2.5 + ph * 3) * s, 0, Math.PI * 2);
          this.ctx.fill();
        }
      },
    });

    // 3. Wooden Cashier Counter & Retro Cash Register (x: 1.5..3.0, y: 5.5..6.8)
    list.push({
      depth: 2.9 + 6.7,
      draw: () => {
        this.drawIsoBox(1.5, 5.5, 1.4, 1.2, 22, '#e6c391', '#9a5b32', '#7c4522', '#23293a');
        // Retro Cash Register
        this.drawIsoBox(2.05, 5.75, 0.55, 0.5, 10, '#475569', '#334155', '#1e293b', '#0f172a', 22);
        // Classic 3 Red-Lid Glass Snack Jars on counter!
        const jarColors = ['#d97706', '#dc2626', '#ec4899'];
        jarColors.forEach((jc, idx) => {
          const jp = isoToScreen(1.75 + idx * 0.28, 6.45, this.vp, 24);
          const s = this.vp.scale;
          this.ctx.fillStyle = jc;
          this.ctx.fillRect(jp.sx - 3.5 * s, jp.sy - 7 * s, 7 * s, 8 * s);
          this.ctx.fillStyle = '#dc2626';
          this.ctx.fillRect(jp.sx - 4 * s, jp.sy - 9 * s, 8 * s, 2.5 * s);
        });
      },
    });

    // 4. Retro Wooden Snack Shelves (Right Wall x: 8.1..8.9, y: 2.1..5.8)
    list.push({
      depth: 8.9 + 5.6,
      draw: () => {
        this.drawIsoBox(8.15, 2.1, 0.75, 3.6, 34, '#c0824a', '#9a5b32', '#7c4522', '#23293a');
        // Colorful retro snack packs visible on shelves
        const cols = ['#2563eb', '#facc15', '#dc2626', '#fffdf8', '#f59e0b'];
        for (let r = 0; r < 5; r++) {
          const sp = isoToScreen(8.12, 2.4 + r * 0.65, this.vp, 18);
          const s = this.vp.scale;
          this.ctx.fillStyle = cols[r % cols.length];
          this.ctx.fillRect(sp.sx - 5 * s, sp.sy - 8 * s, 8 * s, 9 * s);
          this.ctx.strokeStyle = '#1e293b';
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(sp.sx - 5 * s, sp.sy - 8 * s, 8 * s, 9 * s);
        }
      },
    });

    // 5. Independent 牛奶公司 Dairy Farm Ice Cream Chest (x: 7.7..8.8, y: 6.4..7.6)
    list.push({
      depth: 8.8 + 7.6,
      draw: () => {
        this.drawIsoBox(7.8, 6.4, 1.0, 1.15, 19, '#e0f2fe', '#fffdf8', '#1e3a8a', '#1e293b');
        const ip = isoToScreen(8.3, 7.0, this.vp, 22);
        const s = this.vp.scale;
        this.ctx.fillStyle = '#1e3a8a';
        this.ctx.font = `900 ${Math.round(7.5 * s)}px "PingFang HK", sans-serif`;
        this.ctx.textAlign = 'center';
        this.ctx.fillText('牛奶公司', ip.sx, ip.sy);
      },
    });

    // 6. Red Glass Bottle Return Crate (x: 1.4..2.2, y: 7.3..8.1)
    list.push({
      depth: 2.2 + 8.1,
      draw: () => {
        this.drawIsoBox(1.4, 7.3, 0.75, 0.7, 11, '#ef4444', '#dc2626', '#991b1b', '#23293a');
        const cnt = this.sim.save.bottlesInCrate;
        const bp = isoToScreen(1.78, 7.65, this.vp, 12);
        const s = this.vp.scale;
        for (let b = 0; b < Math.min(6, cnt); b++) {
          this.ctx.fillStyle = b % 2 === 0 ? '#34d399' : '#d97706';
          this.ctx.fillRect(bp.sx + ((b % 3) - 1) * 5 * s - 2 * s, bp.sy - 7 * s - Math.floor(b / 3) * 3 * s, 3.5 * s, 7 * s);
        }
        if (cnt > 0) {
          this.drawSmallTag(bp.sx, bp.sy - 16 * s, `🍾×${cnt}`, '#fef08a');
        }
      },
    });

    // 7. Chubby Orange Shop Cat "波仔" on Red Plastic Stool (x: 1.6, y: 4.6)
    list.push({
      depth: 2.0 + 4.9,
      draw: () => {
        const s = this.vp.scale;
        this.drawIsoBox(1.55, 4.55, 0.55, 0.55, 11, '#ef4444', '#dc2626', '#991b1b', '#23293a');
        const cp = isoToScreen(1.82, 4.82, this.vp, 13 + Math.sin(this.time * 3) * 1.2);
        // Orange tabby body + ears
        this.ctx.fillStyle = '#f59e0b';
        this.ctx.strokeStyle = '#23293a';
        this.ctx.lineWidth = 1.2 * s;
        this.ctx.beginPath();
        this.ctx.ellipse(cp.sx, cp.sy - 3 * s, 9 * s, 6 * s, 0, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.arc(cp.sx + 5 * s, cp.sy - 7 * s, 5.5 * s, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
        if (this.sim.clockMinutes < this.sim.save.catBuffUntilMin) {
          this.drawSmallTag(cp.sx, cp.sy - 20 * s, '✨招財中', '#fef08a');
        }
      },
    });

    // 8. Optional Gacha Machine
    if (this.sim.save.ownedDecor.includes('gacha_machine')) {
      list.push({
        depth: 6.8 + 8.0,
        draw: () => {
          this.drawIsoBox(6.1, 7.4, 0.7, 0.65, 18, '#ef4444', '#dc2626', '#991b1b', '#23293a');
          this.drawIsoBox(6.12, 7.42, 0.66, 0.61, 12, '#fef08a', '#bae6fd', '#93c5fd', '#23293a', 18);
        },
      });
    }

    // 9. Wooden Folding Snack Tables & Red Plastic Stools (for sitting & eating fishballs/ice cream!)
    const tables = [
      { x: 4.8, y: 4.3, dirty: this.sim.seats[0]?.dirty || this.sim.seats[1]?.dirty },
      { x: 4.8, y: 5.9, dirty: this.sim.seats[2]?.dirty || this.sim.seats[3]?.dirty },
    ];
    if (this.sim.save.ownedDecor.includes('extra_booth')) {
      tables.push({ x: 3.4, y: 3.9, dirty: this.sim.seats[4]?.dirty || this.sim.seats[5]?.dirty });
    }
    tables.forEach((tb) => {
      list.push({
        depth: tb.x + tb.y + 0.9,
        draw: () => {
          // Two red stools flanking table
          this.drawIsoBox(tb.x - 0.55, tb.y + 0.15, 0.42, 0.42, 9, '#ef4444', '#dc2626', '#991b1b');
          this.drawIsoBox(tb.x + 0.85, tb.y + 0.15, 0.42, 0.42, 9, '#ef4444', '#dc2626', '#991b1b');
          // Wooden square folding table
          this.drawIsoBox(tb.x, tb.y, 0.78, 0.72, 16, '#eab676', '#a86938', '#8a5226');
          if (tb.dirty) {
            const dp = isoToScreen(tb.x + 0.4, tb.y + 0.35, this.vp, 17);
            this.drawSmallTag(dp.sx, dp.sy - 8 * this.vp.scale, '🍽️ 清枱', '#fecdd3');
          }
        },
      });
    });

    // 10. Staff Pixel Sprites!
    for (const st of this.sim.staff) {
      list.push({
        depth: st.x + st.y + 0.2,
        draw: () => this.drawStaffSprite(st),
      });
    }

    // 11. Customer Pixel Sprites!
    for (const c of this.sim.customers) {
      list.push({
        depth: c.x + c.y + 0.2,
        draw: () => this.drawCustomerSprite(c),
      });
    }

    // 12. Animated Street Pedestrians
    for (const ped of this.sim.pedestrians) {
      const gx = Math.min(10.0, ped.pos - 2);
      const gy = 9.75;
      list.push({
        depth: gx + gy,
        draw: () => {
          const p = isoToScreen(gx, gy, this.vp, Math.abs(Math.sin(ped.phase)) * 2.5);
          this.drawPixelPerson(p.sx, p.sy, ped.shirt, '#334155', ped.hair, '#f3cfb3', false);
        },
      });
    }

    // 13. Animated Hong Kong Double-Decker Bus, Minibus, Red Taxi & Cars!
    for (const v of this.sim.vehicles) {
      const gx = v.pos - 3;
      const gy = v.lane === 0 ? 11.2 : 12.6;
      list.push({
        depth: gx + gy + 1.5,
        draw: () => this.drawHKVehicle(v.kind, gx, gy, v.color),
      });
    }

    list.sort((a, b) => a.depth - b.depth);
    for (const item of list) item.draw();
  }

  private drawPixelPerson(
    sx: number,
    sy: number,
    shirt: string,
    pants: string,
    hair: string,
    skin: string,
    isStaff: boolean,
    vest?: string,
  ): void {
    const ctx = this.ctx;
    const s = this.vp.scale;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 9 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.fillStyle = pants;
    ctx.strokeStyle = '#1e2433';
    ctx.lineWidth = 1.2 * s;
    ctx.fillRect(sx - 5 * s, sy - 10 * s, 4 * s, 10 * s);
    ctx.fillRect(sx + 1 * s, sy - 10 * s, 4 * s, 10 * s);

    // Torso / shirt + staff apron/vest
    ctx.fillStyle = shirt;
    ctx.fillRect(sx - 7 * s, sy - 23 * s, 14 * s, 14 * s);
    ctx.strokeRect(sx - 7 * s, sy - 23 * s, 14 * s, 14 * s);
    if (isStaff && vest) {
      ctx.fillStyle = vest;
      ctx.fillRect(sx - 6 * s, sy - 22 * s, 12 * s, 11 * s);
      // White waiter collar
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx - 3 * s, sy - 23 * s, 6 * s, 4 * s);
    }

    // Chibi Head
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(sx, sy - 30 * s, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair cap
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(sx, sy - 32 * s, 8.8 * s, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp pixel eyes
    ctx.fillStyle = '#1e2433';
    ctx.fillRect(sx - 3.5 * s, sy - 30 * s, 2 * s, 2.5 * s);
    ctx.fillRect(sx + 1.5 * s, sy - 30 * s, 2 * s, 2.5 * s);
  }

  private drawStaffSprite(st: StaffEntity): void {
    const bob = st.state === 'walking' ? Math.abs(Math.sin(st.walkPhase)) * 3.5 : 0;
    const isDragged = this.draggingStaffId === st.id;
    const p = isDragged
      ? { sx: this.dragScreenX, sy: this.dragScreenY + 12 }
      : isoToScreen(st.x, st.y, this.vp, bob);
    const s = this.vp.scale;

    // Subtle glowing blue ring under staff so user knows they are draggable!
    if (!isDragged) {
      this.ctx.strokeStyle = 'rgba(29, 58, 109, 0.55)';
      this.ctx.lineWidth = 1.6 * s;
      this.ctx.beginPath();
      this.ctx.ellipse(p.sx, p.sy, 12 * s, 6 * s, 0, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    this.drawPixelPerson(
      p.sx,
      p.sy,
      st.def.shirtColor,
      '#1e293b',
      st.def.hairColor,
      st.def.skinColor,
      true,
      st.def.vestColor,
    );

    // Work progress bar when working!
    if (st.state === 'working') {
      const bw = 26 * s;
      const bh = 5 * s;
      this.ctx.fillStyle = '#1e293b';
      this.ctx.fillRect(p.sx - bw / 2, p.sy - 46 * s, bw, bh);
      this.ctx.fillStyle = '#22c55e';
      this.ctx.fillRect(p.sx - bw / 2 + 1, p.sy - 46 * s + 1, (bw - 2) * Math.min(1, st.workProgress), bh - 2);
    } else {
      this.drawSmallTag(p.sx, p.sy - 44 * s, st.def.name.split('・')[1] ?? st.def.name, '#dbeafe');
    }
  }

  private drawCustomerSprite(c: CustomerEntity): void {
    const bob =
      c.state === 'approaching' || c.state === 'browsing' || c.state === 'leaving'
        ? Math.abs(Math.sin(c.walkPhase)) * 3
        : 0;
    const p = isoToScreen(c.x, c.y, this.vp, bob);
    const s = this.vp.scale;

    this.drawPixelPerson(p.sx, p.sy, c.shirtColor, c.pantsColor, c.hairColor, c.skinColor, false);

    // Status speech bubble above head (with yellow/red patience ring when waiting!)
    if (c.bubbleIcon) {
      const urgent = (c.state === 'paying' || c.state === 'ordering_hot') && c.waitTime > c.maxWait * 0.6;
      const bg = c.isCritic ? '#fef08a' : urgent ? '#fecdd3' : '#fffdf8';
      this.drawSmallTag(p.sx, p.sy - 46 * s, `${c.bubbleIcon} ${c.bubbleText}`, bg);
    }
  }

  private drawHKVehicle(kind: 'bus' | 'minibus' | 'taxi' | 'car', gx: number, gy: number, color: string): void {
    if (kind === 'bus') {
      // Iconic HK Red & Cream Double-Decker Bus!
      this.drawIsoBox(gx, gy, 2.5, 1.05, 22, '#fef3c7', '#dc2626', '#991b1b', '#1e293b', 2);
      this.drawIsoBox(gx + 0.05, gy + 0.03, 2.4, 0.99, 18, '#dc2626', '#fef3c7', '#e5e7eb', '#1e293b', 24);
    } else if (kind === 'minibus') {
      // Iconic HK Green-Roof Cream Minibus (專線小巴)!
      this.drawIsoBox(gx, gy, 1.7, 0.9, 16, '#16a34a', '#fef3c7', '#d9d3c3', '#1e293b', 2);
    } else if (kind === 'taxi') {
      // Iconic HK Red Urban Taxi with Silver Roof!
      this.drawIsoBox(gx, gy, 1.45, 0.85, 10, '#e2e8f0', '#dc2626', '#991b1b', '#1e293b', 2);
      this.drawIsoBox(gx + 0.35, gy + 0.1, 0.72, 0.65, 7, '#f8fafc', '#cbd5e1', '#94a3b8', '#1e293b', 12);
    } else {
      this.drawIsoBox(gx, gy, 1.35, 0.82, 11, '#93c5fd', color, '#1d4ed8', '#1e293b', 2);
    }
  }

  private drawStreetSigns(): void {
    const ctx = this.ctx;
    const s = this.vp.scale;

    // Classic Green-and-White Hong Kong Street Nameplate: 鴻圖道 Hung To Rd / 聯發街
    const sp = isoToScreen(1.4, 10.2, this.vp, 22);
    ctx.fillStyle = '#475569';
    ctx.fillRect(sp.sx - 1.5 * s, sp.sy, 3 * s, 22 * s);
    ctx.fillStyle = '#fffdf8';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4 * s;
    ctx.fillRect(sp.sx - 30 * s, sp.sy - 14 * s, 60 * s, 16 * s);
    ctx.strokeRect(sp.sx - 30 * s, sp.sy - 14 * s, 60 * s, 16 * s);
    ctx.fillStyle = '#1e293b';
    ctx.font = `900 ${Math.round(8 * s)}px "PingFang HK", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('聯發街 Luen Fat', sp.sx, sp.sy - 3 * s);

    // Classic Red-and-White Bus Stop Sign: 巴士 10X
    const bp = isoToScreen(6.5, 10.2, this.vp, 26);
    ctx.fillStyle = '#475569';
    ctx.fillRect(bp.sx - 1.5 * s, bp.sy, 3 * s, 26 * s);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(bp.sx - 16 * s, bp.sy - 14 * s, 32 * s, 14 * s);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2 * s;
    ctx.strokeRect(bp.sx - 16 * s, bp.sy - 14 * s, 32 * s, 14 * s);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(8 * s)}px sans-serif`;
    ctx.fillText('巴士 10X', bp.sx, bp.sy - 4 * s);

    // Neighboring Vertical HK Shop Signs (藥房 & 大押) + Optional 聯發通宵霓虹牌!
    const drawVertSign = (gx: number, gy: number, txt: string, bg: string, fg: string) => {
      const p = isoToScreen(gx, gy, this.vp, 48);
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4 * s;
      ctx.fillRect(p.sx - 10 * s, p.sy - 20 * s, 20 * s, 34 * s);
      ctx.strokeRect(p.sx - 10 * s, p.sy - 20 * s, 20 * s, 34 * s);
      ctx.fillStyle = fg;
      ctx.font = `900 ${Math.round(10 * s)}px "PingFang HK", sans-serif`;
      ctx.textAlign = 'center';
      const chars = Array.from(txt);
      chars.forEach((ch, idx) => ctx.fillText(ch, p.sx, p.sy - 6 * s + idx * 13 * s));
    };
    drawVertSign(9.3, 0.2, '藥房', '#fffdf8', '#dc2626');
    drawVertSign(0.2, 7.6, '大押', '#1e1b4b', '#fde047');

    if (this.sim.save.ownedDecor.includes('neon_sign')) {
      const np = isoToScreen(4.5, 8.9, this.vp, 38);
      ctx.fillStyle = '#1e1033';
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2 * s;
      ctx.fillRect(np.sx - 34 * s, np.sy - 12 * s, 68 * s, 18 * s);
      ctx.strokeRect(np.sx - 34 * s, np.sy - 12 * s, 68 * s, 18 * s);
      ctx.fillStyle = '#ff5c8a';
      ctx.font = `900 ${Math.round(9.5 * s)}px "PingFang HK", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('聯發・通宵營業', np.sx, np.sy + 1 * s);
    }
  }

  private drawDragOverlay(): void {
    const ctx = this.ctx;
    const s = this.vp.scale;

    // Soft dark focus tint while time is paused during drag
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    // Draw bright glowing golden-yellow bracketed boxes for every active job!
    const pulse = 0.85 + Math.sin(this.time * 7) * 0.15;
    for (const z of this.activeZones) {
      const p = isoToScreen(z.x, z.y, this.vp, 12);
      const isHovered = this.hoveredZoneId === z.id;
      const bw = (isHovered ? 64 : 56) * s;
      const bh = (isHovered ? 30 : 26) * s;

      ctx.fillStyle = isHovered ? '#fde047' : `rgba(250, 204, 21, ${0.88 * pulse})`;
      ctx.strokeStyle = '#1e2433';
      ctx.lineWidth = (isHovered ? 2.8 : 2) * s;
      ctx.fillRect(p.sx - bw / 2, p.sy - bh / 2, bw, bh);
      ctx.strokeRect(p.sx - bw / 2, p.sy - bh / 2, bw, bh);

      ctx.fillStyle = '#1e2433';
      ctx.font = `900 ${Math.round(12 * s)}px "PingFang HK", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, p.sx, p.sy + 1);
      ctx.textBaseline = 'alphabetic';
    }

    // Tether line from dragged staff to hovered target
    if (this.hoveredZoneId) {
      const z = this.activeZones.find((x) => x.id === this.hoveredZoneId);
      if (z) {
        const zp = isoToScreen(z.x, z.y, this.vp, 12);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(this.dragScreenX, this.dragScreenY);
        ctx.lineTo(zp.sx, zp.sy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  private drawWeatherAndLighting(dt: number, isEvening: boolean): void {
    const ctx = this.ctx;
    if (isEvening) {
      ctx.fillStyle = 'rgba(20, 28, 60, 0.16)';
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }
    if (this.sim.weather === 'rain' || this.sim.weather === 'typhoon') {
      const wind = this.sim.weather === 'typhoon' ? 0.25 : 0.06;
      const spd = this.sim.weather === 'typhoon' ? 1.55 : 0.95;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const r of this.raindrops) {
        r.y += dt * spd;
        r.x += dt * wind;
        if (r.y > 1) {
          r.y = -0.05;
          r.x = Math.random();
        }
        if (r.x > 1) r.x = 0;
        const px = r.x * this.cssW;
        const py = r.y * this.cssH;
        ctx.moveTo(px, py);
        ctx.lineTo(px + wind * 28, py + r.len);
      }
      ctx.stroke();
    }
  }

  private drawSmallTag(sx: number, sy: number, text: string, bg: string): void {
    const ctx = this.ctx;
    const s = this.vp.scale;
    ctx.font = `900 ${Math.round(9.5 * s)}px "PingFang HK", sans-serif`;
    const tw = ctx.measureText(text).width + 10 * s;
    const th = 16 * s;
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#1e2433';
    ctx.lineWidth = 1.3 * s;
    ctx.fillRect(sx - tw / 2, sy - th / 2, tw, th);
    ctx.strokeRect(sx - tw / 2, sy - th / 2, tw, th);
    ctx.fillStyle = '#1e2433';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, sx, sy + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  private drawFloatingTexts(dt: number): void {
    const ctx = this.ctx;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += dt;
      if (f.age >= 1.4) {
        this.floats.splice(i, 1);
        continue;
      }
      const p = isoToScreen(f.x, f.y, this.vp, 32 + f.age * 34);
      const alpha = 1 - f.age / 1.4;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(13 * this.vp.scale)}px "PingFang HK", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#fffdf8';
      ctx.strokeText(f.text, p.sx, p.sy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p.sx, p.sy);
      ctx.restore();
    }
  }
}
