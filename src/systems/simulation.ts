import {
  DECOR_BY_ID,
  makeDefaultMenu,
  NEIGHBOR_CAST,
  PRODUCT_BY_ID,
  PRODUCTS,
  STAFF_BY_ID,
} from '../data/catalog';
import { COLLECTIBLE_BY_ID, COLLECTIBLES } from '../data/collectibles';
import type {
  CustomerEntity,
  DailyLogEntry,
  DaySummary,
  DragTargetZone,
  JobType,
  MessSpot,
  Pedestrian,
  SeatSpot,
  StaffEntity,
  StreetVehicle,
  TycoonSaveData,
  WeatherMode,
} from '../data/types';

export const SAVE_KEY = 'luen_fat_store_iso_v5';

// Isometric shop interior grid: x in [1..9], y in [1..8]
// Street wraps along x > 10 (right/bottom-right road) & y > 9 (front sidewalk & road)
export const STATIONS = {
  entrance: { x: 4.5, y: 8.6 },
  queueStart: { x: 3.2, y: 9.4 },
  cashierFront: { x: 3.2, y: 6.4 },
  cashierBehind: { x: 2.3, y: 6.0 },
  warmerFront: { x: 5.8, y: 2.8 },
  warmerBehind: { x: 5.8, y: 1.8 },
  fridge: { x: 2.2, y: 3.2 },
  shelfA: { x: 7.8, y: 3.2 },
  shelfB: { x: 7.8, y: 5.2 },
  iceCream: { x: 7.6, y: 6.9 },
  bottleCrate: { x: 1.8, y: 7.5 },
  shopCat: { x: 1.8, y: 4.8 },
  gacha: { x: 6.4, y: 7.6 },
  staffRest: { x: 4.5, y: 4.6 },
} as const;

export function makeDefaultSave(): TycoonSaveData {
  return {
    version: 5,
    shopName: '聯發士多',
    day: 1,
    month: 6,
    weekday: 0,
    cash: 680,
    stars: 0,
    satisfaction: 88,
    totalServed: 0,
    floorStyle: 'wood',
    ownedDecor: ['floor_wood'],
    hiredStaffIds: ['boss_ming'],
    menu: makeDefaultMenu(),
    bottlesInCrate: 2,
    wholesaleCredit: 0,
    creditLedger: [],
    unlockedCollectibles: [],
    catBuffUntilMin: 0,
    bgmOn: true,
    sfxOn: true,
  };
}

export function loadSaveData(): TycoonSaveData {
  const def = makeDefaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<TycoonSaveData>;
    const mergedMenu = { ...def.menu };
    if (parsed.menu) {
      for (const p of PRODUCTS) {
        if (parsed.menu[p.id]) {
          mergedMenu[p.id] = { ...mergedMenu[p.id], ...parsed.menu[p.id] };
        }
      }
    }
    return {
      ...def,
      ...parsed,
      menu: mergedMenu,
      ownedDecor: Array.isArray(parsed.ownedDecor) ? parsed.ownedDecor : def.ownedDecor,
      hiredStaffIds:
        Array.isArray(parsed.hiredStaffIds) && parsed.hiredStaffIds.length > 0
          ? parsed.hiredStaffIds
          : def.hiredStaffIds,
      creditLedger: Array.isArray(parsed.creditLedger) ? parsed.creditLedger : [],
      unlockedCollectibles: Array.isArray(parsed.unlockedCollectibles)
        ? parsed.unlockedCollectibles
        : [],
    };
  } catch {
    return def;
  }
}

export function persistSaveData(save: TycoonSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore in restricted iframes
  }
}

export function assignDailyWeather(day: number): WeatherMode {
  if (day <= 1) return 'clear';
  const r = Math.random();
  if (day >= 3 && r < 0.2) return 'typhoon';
  if (r < 0.45) return 'rain';
  return 'clear';
}

export interface SimulationCallbacks {
  onFloatText: (x: number, y: number, text: string, color: string) => void;
  onLog: (entry: DailyLogEntry) => void;
  onDialogue: (speaker: string, portrait: string, text: string) => void;
  onDayEnd: (summary: DaySummary) => void;
  onSound: (sfx: 'coin' | 'pop' | 'sizzle' | 'bell' | 'cat' | 'error' | 'success') => void;
}

export class TycoonSimulation {
  public save: TycoonSaveData;
  public isOpen = false;
  public speed: 0 | 1 | 2 = 1;
  public pausedByDrag = false;
  public clockMinutes = 9 * 60; // 09:00 -> 22:00 (1320)
  public readonly closeMinutes = 22 * 60;
  public weather: WeatherMode = 'clear';
  public newspaperLaid = false;

  public staff: StaffEntity[] = [];
  public customers: CustomerEntity[] = [];
  public seats: SeatSpot[] = [];
  public messes: MessSpot[] = [];
  public vehicles: StreetVehicle[] = [];
  public pedestrians: Pedestrian[] = [];
  public logs: DailyLogEntry[] = [];

  // Daily counters
  public servedToday = 0;
  public missedToday = 0;
  public revenueToday = 0;
  public criticVisitedToday = false;
  public criticScoreNote = '';

  private spawnTimer = 1.6;
  private entitySeq = 1;
  private cb: SimulationCallbacks;

  constructor(save: TycoonSaveData, cb: SimulationCallbacks) {
    this.save = save;
    this.cb = cb;
    this.weather = assignDailyWeather(save.day);
    this.initSeats();
    this.syncStaffEntities();
    this.initStreetTraffic();
  }

  public getAppealScore(): number {
    let score = 20;
    for (const id of this.save.ownedDecor) {
      score += DECOR_BY_ID[id]?.appealBonus ?? 0;
    }
    return score;
  }

  public getEffectivePrice(skuId: string): number {
    const m = this.save.menu[skuId];
    const p = PRODUCT_BY_ID[skuId];
    if (!m || !p) return 10;
    let price = m.price;
    if (p.category === 'hotfood' && this.save.ownedDecor.includes('turbo_warmer')) {
      price += 4;
    }
    if (this.weather === 'typhoon' && (p.id === 'doll_noodle' || p.category === 'hotfood' || p.id === 'vitasoy')) {
      price = Math.round(price * 1.5);
    }
    return price;
  }

  public initSeats(): void {
    const baseSeats: SeatSpot[] = [
      { index: 0, x: 4.5, y: 4.6, tableX: 5.1, tableY: 4.6, occupiedBy: null, dirty: false, assignedStaffId: null },
      { index: 1, x: 5.7, y: 4.6, tableX: 5.1, tableY: 4.6, occupiedBy: null, dirty: false, assignedStaffId: null },
      { index: 2, x: 4.5, y: 6.2, tableX: 5.1, tableY: 6.2, occupiedBy: null, dirty: false, assignedStaffId: null },
      { index: 3, x: 5.7, y: 6.2, tableX: 5.1, tableY: 6.2, occupiedBy: null, dirty: false, assignedStaffId: null },
    ];
    if (this.save.ownedDecor.includes('extra_booth')) {
      baseSeats.push(
        { index: 4, x: 3.1, y: 4.2, tableX: 3.7, tableY: 4.2, occupiedBy: null, dirty: false, assignedStaffId: null },
        { index: 5, x: 4.3, y: 4.2, tableX: 3.7, tableY: 4.2, occupiedBy: null, dirty: false, assignedStaffId: null },
      );
    }
    this.seats = baseSeats;
  }

  public syncStaffEntities(): void {
    const existing = new Map(this.staff.map((s) => [s.id, s]));
    this.staff = this.save.hiredStaffIds
      .map((id, idx) => {
        const cur = existing.get(id);
        if (cur) return cur;
        const def = STAFF_BY_ID[id];
        if (!def) return null;
        return {
          id,
          def,
          x: 3.5 + idx * 1.1,
          y: 5.2,
          targetX: 3.5 + idx * 1.1,
          targetY: 5.2,
          state: 'idle' as const,
          jobType: null,
          jobTargetId: null,
          workProgress: 0,
          workDuration: 1.5,
          stamina: 100,
          walkPhase: 0,
          facingLeft: false,
          statusLabel: '待命中',
        };
      })
      .filter((s): s is StaffEntity => s !== null);
  }

  private initStreetTraffic(): void {
    this.vehicles = [
      { id: 'v1', kind: 'bus', lane: 0, pos: 2, speed: 2.0, color: '#dc2626' },
      { id: 'v2', kind: 'minibus', lane: 1, pos: 14, speed: 2.7, color: '#16a34a' },
      { id: 'v3', kind: 'taxi', lane: 0, pos: 13, speed: 3.1, color: '#ef4444' },
      { id: 'v4', kind: 'car', lane: 1, pos: 5, speed: 2.4, color: '#3b82f6' },
    ];
    const shirts = ['#f97316', '#8b5cf6', '#0ea5e9', '#ec4899', '#10b981', '#eab308'];
    const hairs = ['#1e293b', '#451a03', '#3f3f46', '#78350f'];
    this.pedestrians = Array.from({ length: 7 }, (_, i) => ({
      id: `ped_${i}`,
      pos: i * 3.1,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 0.75 + (i % 3) * 0.22,
      shirt: shirts[i % shirts.length],
      hair: hairs[i % hairs.length],
      phase: i * 1.3,
    }));
  }

  public formatClock(): string {
    const h = Math.floor(this.clockMinutes / 60) % 24;
    const m = Math.floor(this.clockMinutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  private addLog(icon: string, text: string, tone: DailyLogEntry['tone'] = 'info'): void {
    const entry: DailyLogEntry = { time: this.formatClock(), icon, text, tone };
    this.logs.unshift(entry);
    if (this.logs.length > 36) this.logs.pop();
    this.cb.onLog(entry);
  }

  public startNewDay(): void {
    this.isOpen = true;
    this.clockMinutes = 9 * 60;
    this.weather = assignDailyWeather(this.save.day);
    this.newspaperLaid = false;
    this.customers = [];
    this.messes = [];
    this.servedToday = 0;
    this.missedToday = 0;
    this.revenueToday = 0;
    this.criticVisitedToday = false;
    this.criticScoreNote = '';
    this.spawnTimer = 1.2;

    for (const p of PRODUCTS) {
      if (this.save.menu[p.id]) this.save.menu[p.id].soldToday = 0;
    }
    this.initSeats();
    this.syncStaffEntities();
    this.staff.forEach((s) => {
      s.state = 'idle';
      s.jobType = null;
      s.jobTargetId = null;
      s.statusLabel = '準備開舖';
    });

    this.addLog('🔓', `第 ${this.save.day} 日正式開市！（${this.weather === 'typhoon' ? '🌀 八號風球 1.5x 熱賣！' : this.weather === 'rain' ? '🌧️ 細雨綿綿' : '☀️ 晴朗好天'}）`, 'good');
    const boss = STAFF_BY_ID['boss_ming'];
    this.cb.onDialogue(
      boss.name,
      boss.portraitUrl,
      this.weather === 'typhoon'
        ? '「八號風球掛起喇！公仔麵同熱辣魚蛋 1.5 倍價錢搶住買，快啲拖我哋去開工！」'
        : '「午市同放學就嚟爆場！按住我哋拖去黃色工作格（收銀／煮魚蛋／清枱），拖動期間時間會自動暫停！」',
    );
    this.cb.onSound('bell');
  }

  public closeShop(earlyClosed: boolean): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.pausedByDrag = false;

    const wages = this.staff.reduce((sum, s) => sum + s.def.wage, 0);
    const rent = 45 + Math.min(80, (this.save.day - 1) * 8);
    const net = this.revenueToday - wages - rent;
    this.save.cash = Math.max(0, this.save.cash - wages - rent);

    // Anti-bankruptcy neighborhood support
    if (this.save.cash < 50) {
      this.save.cash += 120;
      this.addLog('🤝', '老街坊籌旗撐場週轉金 +$120！', 'good');
    }

    // Star promotion checks (0★ -> 1★ -> 2★ -> 3★)
    const appeal = this.getAppealScore();
    if (this.save.stars < 1 && this.save.totalServed >= 10 && this.save.satisfaction >= 78) {
      this.save.stars = 1;
      this.save.menu['eggette'].enabled = true;
      this.save.menu['eggette'].stock = Math.max(6, this.save.menu['eggette'].stock);
      this.addLog('⭐', '恭喜升上 1★ 街坊人氣士多！解鎖【即烘炭燒雞蛋仔】！', 'good');
    } else if (this.save.stars < 2 && this.save.totalServed >= 28 && appeal >= 45 && this.save.satisfaction >= 82) {
      this.save.stars = 2;
      this.addLog('⭐⭐', '恭喜升上 2★ 全區名牌士多！人流同口碑大躍升！', 'good');
    } else if (this.save.stars < 3 && this.save.totalServed >= 55 && appeal >= 70 && this.save.satisfaction >= 86) {
      this.save.stars = 3;
      this.addLog('⭐⭐⭐', '榮登 3★ 全港傳奇三星士多王！！', 'good');
    }

    if (this.weather === 'typhoon' && this.servedToday >= 3) {
      this.tryUnlockCollectible('typhoon_badge');
    }

    const summary: DaySummary = {
      day: this.save.day,
      served: this.servedToday,
      missed: this.missedToday,
      revenue: this.revenueToday,
      wages,
      rent,
      net,
      satisfaction: Math.round(this.save.satisfaction),
      stars: this.save.stars,
      earlyClosed,
      criticNote: this.criticScoreNote || undefined,
    };

    // Advance calendar for tomorrow
    this.save.day++;
    this.save.weekday = (this.save.weekday + 1) % 7;
    if ((this.save.day - 1) % 3 === 0) {
      this.save.month = (this.save.month % 12) + 1;
    }
    persistSaveData(this.save);
    this.cb.onDayEnd(summary);
  }

  public tryUnlockCollectible(preferredId?: string): string | null {
    if (preferredId && !this.save.unlockedCollectibles.includes(preferredId) && COLLECTIBLE_BY_ID[preferredId]) {
      this.save.unlockedCollectibles.push(preferredId);
      const c = COLLECTIBLE_BY_ID[preferredId];
      this.addLog('🎁', `解鎖懷舊珍藏：${c.icon} ${c.name}！`, 'good');
      return `${c.icon} ${c.name}`;
    }
    const locked = COLLECTIBLES.filter((c) => !this.save.unlockedCollectibles.includes(c.id));
    if (locked.length === 0) return null;
    const pick = locked[Math.floor(Math.random() * locked.length)];
    this.save.unlockedCollectibles.push(pick.id);
    this.addLog('🎁', `解鎖懷舊珍藏：${pick.icon} ${pick.name}！`, 'good');
    return `${pick.icon} ${pick.name}`;
  }

  public petShopCat(): void {
    this.save.catBuffUntilMin = this.clockMinutes + 120;
    this.cb.onSound('cat');
    this.cb.onFloatText(STATIONS.shopCat.x, STATIONS.shopCat.y, '🐱 波仔招財！貼士 +$4', '#f59e0b');
    this.addLog('🐱', '摸摸肥橘貓「波仔」，獲得 2 小時招財好運（每單貼士 +$4）！', 'good');
    if (Math.random() < 0.35) this.tryUnlockCollectible('cat_bell');
    persistSaveData(this.save);
  }

  public recycleBottleCrate(): number {
    const count = this.save.bottlesInCrate;
    if (count <= 0) return 0;
    const rebate = count * 3;
    const credit = count * 2;
    this.save.bottlesInCrate = 0;
    this.save.cash += rebate;
    this.save.wholesaleCredit += credit;
    this.revenueToday += rebate;
    this.cb.onSound('coin');
    this.cb.onFloatText(STATIONS.bottleCrate.x, STATIONS.bottleCrate.y, `🍾 退 ${count} 樽 +$${rebate}`, '#10b981');
    this.addLog('🍾', `回收 ${count} 個空玻璃樽：退按金 +$${rebate}，批發回贈 +$${credit}！`, 'good');
    persistSaveData(this.save);
    return rebate;
  }

  public layNewspaperMat(): void {
    if (this.newspaperLaid) return;
    this.newspaperLaid = true;
    this.messes = this.messes.filter((m) => m.kind !== 'puddle');
    this.cb.onSound('pop');
    this.cb.onFloatText(STATIONS.entrance.x, STATIONS.entrance.y - 0.5, '📰 門口鋪好舊報紙防滑！', '#0284c7');
    this.addLog('📰', '已喺門口鋪上《老街日報》防滑吸雨水！', 'info');
  }

  /** Computes all active yellow drag-target job zones on the isometric floor! */
  public getDragTargetZones(): DragTargetZone[] {
    const zones: DragTargetZone[] = [];

    // 1. Customers waiting to pay at cashier
    const payingCust = this.customers.find((c) => c.state === 'paying');
    if (payingCust) {
      zones.push({
        id: `cashier_${payingCust.id}`,
        jobType: 'cashier',
        label: '收銀',
        x: STATIONS.cashierFront.x,
        y: STATIONS.cashierFront.y,
        targetEntityId: payingCust.id,
      });
    }

    // 2. Customers waiting for hot street food at warmer
    const hotCust = this.customers.find((c) => c.state === 'ordering_hot');
    if (hotCust) {
      zones.push({
        id: `cook_${hotCust.id}`,
        jobType: 'cook',
        label: '煮魚蛋',
        x: STATIONS.warmerFront.x,
        y: STATIONS.warmerFront.y,
        targetEntityId: hotCust.id,
      });
    }

    // 3. Dirty tables needing clearing (清枱)
    const dirtySeat = this.seats.find((s) => s.dirty);
    if (dirtySeat) {
      zones.push({
        id: `clear_${dirtySeat.index}`,
        jobType: 'clean',
        label: '清枱',
        x: dirtySeat.tableX,
        y: dirtySeat.tableY,
        targetEntityId: `seat_${dirtySeat.index}`,
      });
    }

    // 4. Floor puddles / wrappers needing cleaning (清潔)
    const mess = this.messes[0];
    if (mess) {
      zones.push({
        id: `mess_${mess.id}`,
        jobType: 'clean',
        label: '清潔',
        x: mess.x,
        y: mess.y,
        targetEntityId: mess.id,
      });
    }

    // 5. Returned bottles piling up (收空樽)
    if (this.save.bottlesInCrate >= 3) {
      zones.push({
        id: 'bottles_crate',
        jobType: 'bottles',
        label: '收空樽',
        x: STATIONS.bottleCrate.x,
        y: STATIONS.bottleCrate.y,
        targetEntityId: 'crate',
      });
    }

    // 6. Low stock shelf restock (補貨)
    const lowSku = PRODUCTS.find((p) => this.save.menu[p.id]?.enabled && this.save.menu[p.id].stock <= 2);
    if (lowSku) {
      zones.push({
        id: `restock_${lowSku.id}`,
        jobType: 'restock',
        label: '補貨',
        x: lowSku.category === 'drink' ? STATIONS.fridge.x : STATIONS.shelfA.x,
        y: lowSku.category === 'drink' ? STATIONS.fridge.y : STATIONS.shelfA.y,
        targetEntityId: lowSku.id,
      });
    }

    return zones;
  }

  /** Player drags a staff sprite onto a yellow target box — immediately assigns priority! */
  public assignStaffToZone(staffId: string, zone: DragTargetZone): boolean {
    const st = this.staff.find((s) => s.id === staffId);
    if (!st) return false;
    this.releaseStaffAssignment(st);

    st.state = 'walking';
    st.jobType = zone.jobType;
    st.jobTargetId = zone.targetEntityId;
    st.targetX = zone.x;
    st.targetY = zone.y;
    st.workProgress = 0;

    if (zone.jobType === 'cashier') {
      st.targetX = STATIONS.cashierBehind.x;
      st.targetY = STATIONS.cashierBehind.y;
      st.statusLabel = '趕去收銀';
      const c = this.customers.find((x) => x.id === zone.targetEntityId);
      if (c) c.assignedStaffId = st.id;
    } else if (zone.jobType === 'cook') {
      st.targetX = STATIONS.warmerBehind.x;
      st.targetY = STATIONS.warmerBehind.y;
      st.statusLabel = '煮熱食小食';
      const c = this.customers.find((x) => x.id === zone.targetEntityId);
      if (c) c.assignedStaffId = st.id;
    } else if (zone.jobType === 'clean') {
      st.statusLabel = zone.label === '清枱' ? '執枱清潔' : '拖地清潔';
    } else if (zone.jobType === 'bottles') {
      st.statusLabel = '回收玻璃樽';
    } else if (zone.jobType === 'restock') {
      st.statusLabel = '緊急補貨';
    }

    this.cb.onSound('pop');
    this.cb.onFloatText(st.x, st.y, `👍 ${st.def.name} → ${zone.label}！`, '#1d3a6d');
    return true;
  }

  private releaseStaffAssignment(st: StaffEntity): void {
    for (const c of this.customers) {
      if (c.assignedStaffId === st.id) c.assignedStaffId = null;
    }
    for (const m of this.messes) {
      if (m.assignedStaffId === st.id) m.assignedStaffId = null;
    }
    for (const seat of this.seats) {
      if (seat.assignedStaffId === st.id) seat.assignedStaffId = null;
    }
  }

  private spawnCustomer(): void {
    if (this.customers.length >= 9) return;
    const enabledSkus = PRODUCTS.filter((p) => this.save.menu[p.id]?.enabled);
    if (enabledSkus.length === 0) return;

    const hour = this.clockMinutes / 60;
    const isSchoolRush = hour >= 15 && hour <= 18;
    const template = NEIGHBOR_CAST[Math.floor(Math.random() * NEIGHBOR_CAST.length)];

    // Pick weighted SKU
    const pool: string[] = [];
    for (const p of enabledSkus) {
      let w = 2;
      if (template.fav.includes(p.id)) w += 3;
      if (isSchoolRush && p.category === 'hotfood') w += 4;
      if (this.weather === 'typhoon' && (p.id === 'doll_noodle' || p.category === 'hotfood')) w += 5;
      for (let i = 0; i < w; i++) pool.push(p.id);
    }
    const skuId = pool[Math.floor(Math.random() * pool.length)];
    const sku = PRODUCT_BY_ID[skuId];

    // Special Mystery Food Critic around 14:00-17:00 on Day 2+!
    const spawnCritic = !this.criticVisitedToday && this.save.day >= 2 && hour >= 13.5 && Math.random() < 0.16;
    if (spawnCritic) this.criticVisitedToday = true;

    const tvBonus = this.save.ownedDecor.includes('crt_tv') ? 1.25 : 1.0;
    const basePatience = (spawnCritic ? 38 : 34) * tvBonus;

    // Pick target station inside shop
    const browseTarget =
      sku.category === 'hotfood'
        ? STATIONS.warmerFront
        : sku.category === 'drink'
          ? STATIONS.fridge
          : sku.category === 'icecream'
            ? STATIONS.iceCream
            : Math.random() < 0.5
              ? STATIONS.shelfA
              : STATIONS.shelfB;

    const cust: CustomerEntity = {
      id: `c_${this.entitySeq++}`,
      name: spawnCritic ? '🕵️ 雜誌秘密食評家' : template.name,
      profileId: template.id,
      portraitUrl: template.portraitUrl,
      isRegular: template.isRegular,
      isCritic: spawnCritic,
      shirtColor: spawnCritic ? '#1e293b' : template.shirt,
      pantsColor: template.pants,
      hairColor: template.hair,
      skinColor: template.skin,
      x: STATIONS.queueStart.x + (Math.random() - 0.5) * 1.4,
      y: STATIONS.queueStart.y + 0.8,
      targetX: browseTarget.x + (Math.random() - 0.5) * 0.4,
      targetY: browseTarget.y + (Math.random() - 0.5) * 0.3,
      state: 'approaching',
      wantedSkuId: skuId,
      seatIndex: null,
      waitTime: 0,
      maxWait: basePatience,
      eatTimer: 0,
      walkPhase: 0,
      bubbleIcon: sku.icon,
      bubbleText: sku.shortName,
      wantsCredit: template.isRegular && !spawnCritic && Math.random() < 0.14,
      returningBottle: Boolean(sku.hasBottleDeposit) || Math.random() < 0.25,
      assignedStaffId: null,
      happy: true,
    };

    this.customers.push(cust);

    // Rainy day chance of wet footprint near entrance if newspaper not laid
    if (this.weather !== 'clear' && !this.newspaperLaid && this.messes.length < 3 && Math.random() < 0.35) {
      this.messes.push({
        id: `mess_${this.entitySeq++}`,
        x: STATIONS.entrance.x + (Math.random() - 0.5) * 1.2,
        y: STATIONS.entrance.y - 0.9 - Math.random() * 0.8,
        kind: 'puddle',
        assignedStaffId: null,
      });
    }
  }

  public step(rawDt: number): void {
    // Always animate street vehicles & pedestrians softly even on title screen!
    const streetDt = Math.min(0.05, rawDt);
    for (const v of this.vehicles) {
      const dir = v.lane === 0 ? 1 : -1;
      v.pos += dir * v.speed * streetDt * (this.pausedByDrag ? 0.15 : 1);
      if (v.pos > 23) v.pos = -4;
      if (v.pos < -4) v.pos = 23;
    }
    for (const ped of this.pedestrians) {
      ped.pos += ped.dir * ped.speed * streetDt * (this.pausedByDrag ? 0.1 : 1);
      ped.phase += streetDt * 7;
      if (ped.pos > 20) {
        ped.pos = 20;
        ped.dir = -1;
      } else if (ped.pos < -2) {
        ped.pos = -2;
        ped.dir = 1;
      }
    }

    if (!this.isOpen || this.speed === 0 || this.pausedByDrag) return;

    const dt = Math.min(0.05, rawDt) * this.speed;
    // Clock: 13 in-game hours (780 min) in ~155s at 1x speed (~5.0 min/sec)
    this.clockMinutes += dt * 5.0;
    if (this.clockMinutes >= this.closeMinutes) {
      this.closeShop(false);
      return;
    }

    // Spawn customers based on appeal, neon sign, rush hour, and star level
    const hour = this.clockMinutes / 60;
    const isRush = (hour >= 12 && hour <= 14) || (hour >= 15.5 && hour <= 18.5);
    const rateMult =
      (isRush ? 1.55 : 1.0) *
      (this.save.ownedDecor.includes('neon_sign') ? 1.25 : 1.0) *
      (1 + this.save.stars * 0.18);
    this.spawnTimer -= dt * rateMult;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 3.8 + Math.random() * 2.4;
      this.spawnCustomer();
    }

    this.stepCustomers(dt);
    this.stepStaff(dt);
  }

  private stepCustomers(dt: number): void {
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const sku = PRODUCT_BY_ID[c.wantedSkuId];
      const mState = this.save.menu[c.wantedSkuId];

      if (c.state === 'approaching' || c.state === 'leaving') {
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.12) {
          c.x = c.targetX;
          c.y = c.targetY;
          if (c.state === 'leaving') {
            this.customers.splice(i, 1);
            continue;
          }
          // Arrived at shelf/fridge/warmer!
          if (!mState || mState.stock <= 0) {
            // Sold out!
            c.happy = false;
            c.bubbleIcon = '❌';
            c.bubbleText = '賣晒喇';
            this.missedToday++;
            this.save.satisfaction = Math.max(20, this.save.satisfaction - 2.5);
            this.addLog('❌', `${c.name} 想買【${sku.shortName}】但賣晒走咗！記得入貨！`, 'warn');
            this.cb.onFloatText(c.x, c.y, `${sku.shortName} 賣晒！`, '#ef4444');
            c.state = 'leaving';
            c.targetX = STATIONS.queueStart.x - 1;
            c.targetY = STATIONS.queueStart.y + 1.5;
            continue;
          }

          if (sku.category === 'hotfood') {
            c.state = 'ordering_hot';
            c.waitTime = 0;
            c.bubbleIcon = '🍢';
            c.bubbleText = '等煮熱食';
          } else {
            // Picked up from fridge/shelf -> walk to cashier!
            mState.stock = Math.max(0, mState.stock - 1);
            c.state = 'browsing';
            c.targetX = STATIONS.cashierFront.x + (Math.random() - 0.5) * 0.5;
            c.targetY = STATIONS.cashierFront.y + (Math.random() - 0.5) * 0.4;
          }
        } else {
          const step = Math.min(dist, dt * 2.1);
          c.x += (dx / dist) * step;
          c.y += (dy / dist) * step;
          c.walkPhase += dt * 9;
        }
      } else if (c.state === 'browsing') {
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.14) {
          c.x = c.targetX;
          c.y = c.targetY;
          c.state = 'paying';
          c.waitTime = 0;
          c.bubbleIcon = '💰';
          c.bubbleText = '等收銀';
        } else {
          const step = Math.min(dist, dt * 2.0);
          c.x += (dx / dist) * step;
          c.y += (dy / dist) * step;
          c.walkPhase += dt * 9;
        }
      } else if (c.state === 'ordering_hot' || c.state === 'paying') {
        c.waitTime += dt;
        if (c.waitTime >= c.maxWait) {
          c.happy = false;
          c.bubbleIcon = '😤';
          c.bubbleText = '等太耐';
          this.missedToday++;
          this.save.satisfaction = Math.max(20, this.save.satisfaction - 3.5);
          this.addLog('😤', `${c.name} 等得太耐走咗！提示：可以拖夥計去加速！`, 'warn');
          c.state = 'leaving';
          c.targetX = STATIONS.queueStart.x - 1;
          c.targetY = STATIONS.queueStart.y + 1.5;
        }
      } else if (c.state === 'eating') {
        const acMult = this.save.ownedDecor.includes('ac_unit') ? 1.25 : 1.0;
        c.eatTimer -= dt * acMult;
        if (c.eatTimer <= 0) {
          if (c.seatIndex !== null && this.seats[c.seatIndex]) {
            this.seats[c.seatIndex].occupiedBy = null;
            this.seats[c.seatIndex].dirty = true;
          }
          c.state = 'leaving';
          c.bubbleIcon = '😊';
          c.bubbleText = '好味!';
          c.targetX = STATIONS.queueStart.x - 1;
          c.targetY = STATIONS.queueStart.y + 1.5;
        }
      }
    }
  }

  private stepStaff(dt: number): void {
    for (const st of this.staff) {
      if (st.state === 'idle') {
        // Auto-pick most urgent unassigned job!
        this.autoAssignStaff(st);
      } else if (st.state === 'walking') {
        const dx = st.targetX - st.x;
        const dy = st.targetY - st.y;
        const dist = Math.hypot(dx, dy);
        if (dx < -0.05) st.facingLeft = true;
        else if (dx > 0.05) st.facingLeft = false;

        if (dist < 0.16) {
          st.x = st.targetX;
          st.y = st.targetY;
          st.state = 'working';
          st.workProgress = 0;
          const warmerBoost =
            st.jobType === 'cook' && this.save.ownedDecor.includes('turbo_warmer') ? 0.65 : 1.0;
          st.workDuration = Math.max(0.7, (1.65 / st.def.skill) * warmerBoost);
        } else {
          const step = Math.min(dist, dt * st.def.speed);
          st.x += (dx / dist) * step;
          st.y += (dy / dist) * step;
          st.walkPhase += dt * 11;
        }
      } else if (st.state === 'working') {
        st.workProgress += dt / st.workDuration;
        if (st.workProgress >= 1) {
          this.completeStaffJob(st);
        }
      }
    }
  }

  private autoAssignStaff(st: StaffEntity): void {
    // Priority 1: Paying customers at cashier
    const payCust = this.customers.find((c) => c.state === 'paying' && !c.assignedStaffId);
    if (payCust) {
      payCust.assignedStaffId = st.id;
      st.state = 'walking';
      st.jobType = 'cashier';
      st.jobTargetId = payCust.id;
      st.targetX = STATIONS.cashierBehind.x;
      st.targetY = STATIONS.cashierBehind.y;
      st.statusLabel = '收銀結帳';
      return;
    }

    // Priority 2: Hot food cooking at fishball warmer
    const hotCust = this.customers.find((c) => c.state === 'ordering_hot' && !c.assignedStaffId);
    if (hotCust) {
      hotCust.assignedStaffId = st.id;
      st.state = 'walking';
      st.jobType = 'cook';
      st.jobTargetId = hotCust.id;
      st.targetX = STATIONS.warmerBehind.x;
      st.targetY = STATIONS.warmerBehind.y;
      st.statusLabel = '煮咖喱魚蛋／燒賣';
      return;
    }

    // Priority 3: Clear dirty seats
    const dirtySeat = this.seats.find((s) => s.dirty && !s.assignedStaffId);
    if (dirtySeat) {
      dirtySeat.assignedStaffId = st.id;
      st.state = 'walking';
      st.jobType = 'clean';
      st.jobTargetId = `seat_${dirtySeat.index}`;
      st.targetX = dirtySeat.tableX;
      st.targetY = dirtySeat.tableY;
      st.statusLabel = '執枱清潔';
      return;
    }

    // Priority 4: Clean puddles/messes
    const mess = this.messes.find((m) => !m.assignedStaffId);
    if (mess) {
      mess.assignedStaffId = st.id;
      st.state = 'walking';
      st.jobType = 'clean';
      st.jobTargetId = mess.id;
      st.targetX = mess.x;
      st.targetY = mess.y;
      st.statusLabel = '拖乾水漬';
      return;
    }

    st.statusLabel = '巡視店面';
  }

  private completeStaffJob(st: StaffEntity): void {
    const job = st.jobType;
    const targetId = st.jobTargetId;
    st.state = 'idle';
    st.jobType = null;
    st.jobTargetId = null;
    st.workProgress = 0;

    if (job === 'cook' && targetId) {
      const c = this.customers.find((x) => x.id === targetId && x.state === 'ordering_hot');
      if (c) {
        c.assignedStaffId = null;
        const m = this.save.menu[c.wantedSkuId];
        if (m && m.stock > 0) {
          m.stock--;
          this.cb.onSound('sizzle');
          this.cb.onFloatText(STATIONS.warmerFront.x, STATIONS.warmerFront.y, `🍢 出餐！`, '#f59e0b');
          c.state = 'browsing';
          c.targetX = STATIONS.cashierFront.x;
          c.targetY = STATIONS.cashierFront.y;
          c.bubbleIcon = '💰';
          c.bubbleText = '去俾錢';
        }
      }
      return;
    }

    if (job === 'cashier' && targetId) {
      const c = this.customers.find((x) => x.id === targetId && x.state === 'paying');
      if (c) {
        c.assignedStaffId = null;
        this.finishCheckout(c, st);
      }
      return;
    }

    if (job === 'clean' && targetId) {
      if (targetId.startsWith('seat_')) {
        const idx = Number(targetId.replace('seat_', ''));
        const seat = this.seats[idx];
        if (seat) {
          seat.dirty = false;
          seat.assignedStaffId = null;
          this.cb.onSound('pop');
          this.cb.onFloatText(seat.tableX, seat.tableY, '✨ 執好枱！', '#10b981');
        }
      } else {
        const idx = this.messes.findIndex((m) => m.id === targetId);
        if (idx >= 0) {
          const m = this.messes[idx];
          this.messes.splice(idx, 1);
          this.cb.onSound('pop');
          this.cb.onFloatText(m.x, m.y, '🧹 拖乾淨！', '#0284c7');
        }
      }
      return;
    }

    if (job === 'bottles') {
      this.recycleBottleCrate();
      return;
    }

    if (job === 'restock' && targetId) {
      const p = PRODUCT_BY_ID[targetId];
      const m = this.save.menu[targetId];
      if (p && m) {
        const qty = 5;
        const cost = Math.max(0, p.baseCost * qty - Math.min(this.save.wholesaleCredit, p.baseCost * qty));
        if (this.save.cash >= cost) {
          this.save.cash -= cost;
          this.save.wholesaleCredit = Math.max(0, this.save.wholesaleCredit - (p.baseCost * qty - cost));
          m.stock += qty;
          this.cb.onSound('pop');
          this.cb.onFloatText(st.x, st.y, `📦 補咗 ${p.shortName} ×${qty}`, '#1d3a6d');
          this.addLog('📦', `${st.def.name} 快速補貨【${p.shortName}】×${qty}（-$${cost}）`, 'info');
        }
      }
    }
  }

  private finishCheckout(c: CustomerEntity, st: StaffEntity): void {
    const sku = PRODUCT_BY_ID[c.wantedSkuId];
    const m = this.save.menu[c.wantedSkuId];
    const basePrice = this.getEffectivePrice(c.wantedSkuId);
    const ratingTip = m && m.rating >= 4.2 ? 3 : 0;
    const catTip = this.clockMinutes < this.save.catBuffUntilMin ? 4 : 0;
    const charmTip = st.def.charm >= 1.3 ? 2 : 0;
    const gachaBonus = this.save.ownedDecor.includes('gacha_machine') && Math.random() < 0.55 ? 6 : 0;
    const total = basePrice + ratingTip + catTip + charmTip + gachaBonus;

    // Auto-repay due credit entry if same regular returns!
    const dueCredit = this.save.creditLedger.find(
      (e) => !e.repaid && e.customerName === c.name && e.dueDay <= this.save.day,
    );
    if (dueCredit) {
      dueCredit.repaid = true;
      const repayAmt = Math.round(dueCredit.amount * 1.25);
      this.save.cash += repayAmt;
      this.revenueToday += repayAmt;
      this.addLog('📒', `${c.name} 準時連人情利是還清賒數 +$${repayAmt}！`, 'good');
    }

    if (c.wantsCredit) {
      this.save.creditLedger.unshift({
        id: `cr_${Date.now()}_${this.entitySeq++}`,
        customerName: c.name,
        amount: basePrice,
        dayIssued: this.save.day,
        dueDay: this.save.day + 1,
        repaid: false,
        item: sku.shortName,
      });
      this.save.satisfaction = Math.min(100, this.save.satisfaction + 2.5);
      this.cb.onFloatText(c.x, c.y, `📒 寫數 $${basePrice} (好感↑)`, '#d97706');
      this.addLog('📒', `老街坊 ${c.name} 記數買【${sku.shortName}】$${basePrice}（聽日連 25% 利是還！）`, 'info');
    } else {
      this.save.cash += total;
      this.revenueToday += total;
      this.cb.onFloatText(c.x, c.y, `+$${total}${gachaBonus ? ' 🪙' : ''}`, '#16a34a');
    }

    if (m) m.soldToday++;
    this.servedToday++;
    this.save.totalServed++;

    // Glass bottle deposit return!
    if (c.returningBottle) {
      this.save.bottlesInCrate = Math.min(12, this.save.bottlesInCrate + 1);
    }

    // Satisfaction adjustment based on price fairness & wait time
    const priceFair = m ? m.price <= sku.basePrice + 3 : true;
    const waitFast = c.waitTime < c.maxWait * 0.55;
    const deltaSat = (priceFair ? 0.9 : -1.5) + (waitFast ? 0.8 : -0.6);
    this.save.satisfaction = Math.max(25, Math.min(100, this.save.satisfaction + deltaSat));

    // Critic evaluation!
    if (c.isCritic) {
      const score = Math.min(100, Math.round(this.save.satisfaction * 0.65 + this.getAppealScore() * 0.5));
      this.criticScoreNote = `🕵️ 雜誌食評家評分：${score}/100（${score >= 82 ? '「極具九十年代香港人情味，力薦！」' : '「小食唔錯，再添置懷舊裝修就更完美！」'}）`;
      this.addLog('🕵️', this.criticScoreNote, 'good');
      this.cb.onDialogue('雜誌秘密食評家', c.portraitUrl, this.criticScoreNote);
    }

    // Unlock collectible every 8 customers!
    if (this.save.totalServed % 8 === 0) {
      this.tryUnlockCollectible();
    }

    this.cb.onSound('coin');

    // Sit down to eat hotfood/icecream if a clean seat is free!
    const freeSeat =
      (sku.category === 'hotfood' || sku.category === 'icecream')
        ? this.seats.find((s) => !s.occupiedBy && !s.dirty)
        : undefined;

    if (freeSeat) {
      freeSeat.occupiedBy = c.id;
      c.seatIndex = freeSeat.index;
      c.x = freeSeat.x;
      c.y = freeSeat.y;
      c.state = 'eating';
      c.eatTimer = 4.5;
      c.bubbleIcon = sku.icon;
      c.bubbleText = '食緊!';
    } else {
      c.state = 'leaving';
      c.bubbleIcon = '❤️';
      c.bubbleText = '多謝!';
      c.targetX = STATIONS.queueStart.x - 1;
      c.targetY = STATIONS.queueStart.y + 1.5;
    }
  }
}
