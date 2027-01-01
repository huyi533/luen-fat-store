import {
  COZY_DISHES,
  COZY_REGULARS,
  COZY_STAFF,
  DISH_BY_ID,
  FURNITURE_BY_ID,
  getMemberTier,
  makeDefaultPlacedItems,
  makeDefaultStamps,
  REGULAR_BY_ID,
  TOPPING_BY_ID,
} from '../data/cozyCatalog';
import type {
  CozyGuest,
  CozySaveData,
  FloorId,
  KitchenOrder,
  PlacedItem,
  ShiftReceipt,
} from '../data/cozyTypes';

export const COZY_SAVE_KEY = 'luen_fat_store_cozy_v6';

export function makeDefaultCozySave(): CozySaveData {
  return {
    version: 6,
    day: 1,
    coins: 520,
    floorTheme: 'honey_wood',
    wallTheme: 'cocoa_wood',
    unlocked2F: false,
    radio: 'lofi_night',
    placedItems: makeDefaultPlacedItems(),
    hiredStaff: [],
    regularVisits: {},
    stamps: makeDefaultStamps(),
    totalGuests: 0,
    totalDishes: 0,
    catPettedToday: false,
  };
}

export function loadCozySave(): CozySaveData {
  const def = makeDefaultCozySave();
  try {
    const raw = localStorage.getItem(COZY_SAVE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<CozySaveData>;
    return {
      ...def,
      ...p,
      placedItems: Array.isArray(p.placedItems) && p.placedItems.length > 0 ? p.placedItems : def.placedItems,
      hiredStaff: Array.isArray(p.hiredStaff) ? p.hiredStaff : [],
      regularVisits: p.regularVisits && typeof p.regularVisits === 'object' ? p.regularVisits : {},
      stamps: Array.isArray(p.stamps) && p.stamps.length === 3 ? p.stamps : def.stamps,
    };
  } catch {
    return def;
  }
}

export function persistCozySave(save: CozySaveData): void {
  try {
    localStorage.setItem(COZY_SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage limits
  }
}

export interface CozySimCallbacks {
  onToast: (msg: string) => void;
  onFloat: (floor: FloorId, gx: number, gy: number, text: string, color: string) => void;
  onReceipt: (receipt: ShiftReceipt) => void;
  onSound: (s: 'coin' | 'pop' | 'bell' | 'sizzle' | 'cat' | 'success') => void;
}

/**
 * Zero-stress Cozy Byte Café × 聯發士多 Simulation
 * - Evening shift runs calmly from 18:00 (6:00 PM) to 02:00 (2:00 AM Dawn Receipt)
 * - ZERO stressful patience bars — guests wait patiently and happily extend stay!
 */
export class CozySimulation {
  public save: CozySaveData;
  public activeFloor: FloorId = '1F';
  public running = false;
  public paused = false;
  public pausedByBuild = false;

  // Time in minutes since 00:00 (shift starts at 18:00 = 1080, ends at 26:00 = 1560 -> 2:00 AM)
  public clockMin = 18 * 60;
  public readonly endShiftMin = 26 * 60;

  public guests: CozyGuest[] = [];
  public orders: KitchenOrder[] = [];
  public ticketSeq = 1;
  private guestSeq = 1;
  private spawnTimer = 1.4;
  private maintTimer = 14;
  private autoStaffTimer = 0;

  // Shift accounting
  public shiftGuests = 0;
  public shiftDishes = 0;
  public shiftFixed = 0;
  public shiftSeatCoins = 0;
  public shiftFoodCoins = 0;
  public shiftTips = 0;
  public shiftMemberUps: string[] = [];

  private cb: CozySimCallbacks;

  constructor(save: CozySaveData, cb: CozySimCallbacks) {
    this.save = save;
    this.cb = cb;
    this.renumberSeats();
  }

  public formatClock(): string {
    const mins = Math.floor(this.clockMin) % (24 * 60);
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  public getComfortScore(): number {
    let total = 12;
    for (const item of this.save.placedItems) {
      if (item.floor === '2F' && !this.save.unlocked2F) continue;
      total += FURNITURE_BY_ID[item.itemId]?.comfort ?? 0;
    }
    return total;
  }

  public getAvailableSeats(): PlacedItem[] {
    const occupied = new Set(this.guests.map((g) => g.seatUid).filter(Boolean));
    return this.save.placedItems.filter((item) => {
      if (item.floor === '2F' && !this.save.unlocked2F) return false;
      const def = FURNITURE_BY_ID[item.itemId];
      return Boolean(def?.isSeat) && !occupied.has(item.uid);
    });
  }

  public getTotalSeatCount(): number {
    return this.save.placedItems.filter((item) => {
      if (item.floor === '2F' && !this.save.unlocked2F) return false;
      return Boolean(FURNITURE_BY_ID[item.itemId]?.isSeat);
    }).length;
  }

  public renumberSeats(): void {
    let num = 1;
    const sorted = [...this.save.placedItems].sort((a, b) =>
      a.floor !== b.floor ? (a.floor === '1F' ? -1 : 1) : a.gy !== b.gy ? a.gy - b.gy : a.gx - b.gx,
    );
    for (const item of sorted) {
      if (FURNITURE_BY_ID[item.itemId]?.isSeat) {
        item.seatNo = num++;
      } else {
        delete item.seatNo;
      }
    }
  }

  public getWaitingQueue(): CozyGuest[] {
    return this.guests.filter((g) => g.state === 'waiting_checkin');
  }

  public getPendingOrders(): KitchenOrder[] {
    return this.orders.filter((o) => !o.ready);
  }

  public getMaintenanceItems(): PlacedItem[] {
    return this.save.placedItems.filter(
      (i) => i.needsMaint && (i.floor === '1F' || this.save.unlocked2F),
    );
  }

  public advanceStamp(id: string, delta = 1): void {
    const st = this.save.stamps.find((s) => s.id === id);
    if (!st || st.claimed) return;
    st.progress = Math.min(st.target, st.progress + delta);
    if (st.progress >= st.target && !st.claimed) {
      st.claimed = true;
      this.save.coins += st.reward;
      this.cb.onSound('success');
      this.cb.onToast(`💮 完成每日集章「${st.label}」！獎勵 +${st.reward} 幣`);
      persistCozySave(this.save);
    }
  }

  public startShift(): void {
    this.running = true;
    this.paused = false;
    this.pausedByBuild = false;
    this.clockMin = 18 * 60;
    this.guests = [];
    this.orders = [];
    this.shiftGuests = 0;
    this.shiftDishes = 0;
    this.shiftFixed = 0;
    this.shiftSeatCoins = 0;
    this.shiftFoodCoins = 0;
    this.shiftTips = 0;
    this.shiftMemberUps = [];
    this.save.catPettedToday = false;
    this.spawnTimer = 1.0;
    this.maintTimer = 15;
    this.save.placedItems.forEach((p) => {
      p.needsMaint = false;
    });
    this.cb.onSound('bell');
    this.cb.onToast(`🌙 第 ${this.save.day} 晚溫馨開張！按右下角「🛎️ 櫃檯」招呼第一位街坊吧！`);
  }

  public endShift(): void {
    if (!this.running) return;
    this.running = false;
    const wages = this.save.hiredStaff.reduce((sum, id) => {
      const st = COZY_STAFF.find((x) => x.id === id);
      return sum + (st ? st.hourlyWage * 6 : 0);
    }, 0);
    this.save.coins = Math.max(0, this.save.coins - wages);
    const receipt: ShiftReceipt = {
      day: this.save.day,
      guestsCheckedIn: this.shiftGuests,
      dishesCooked: this.shiftDishes,
      machinesFixed: this.shiftFixed,
      seatIncome: this.shiftSeatCoins,
      foodIncome: this.shiftFoodCoins,
      tipsIncome: this.shiftTips,
      staffWages: wages,
      netTotal: this.shiftSeatCoins + this.shiftFoodCoins + this.shiftTips - wages,
      newMemberUps: [...this.shiftMemberUps],
    };
    this.save.day++;
    // Reset only claimed stamps for tomorrow; unfinished stamps NEVER lose progress! (Cozy Byte rule!)
    for (const st of this.save.stamps) {
      if (st.claimed) {
        st.progress = 0;
        st.claimed = false;
      }
    }
    persistCozySave(this.save);
    this.cb.onReceipt(receipt);
  }

  public checkInGuest(guestId: string, seatUid: string): boolean {
    const guest = this.guests.find((g) => g.id === guestId && g.state === 'waiting_checkin');
    const seat = this.save.placedItems.find((i) => i.uid === seatUid);
    if (!guest || !seat) return false;
    if (this.guests.some((g) => g.seatUid === seatUid)) return false;

    const seatDef = FURNITURE_BY_ID[seat.itemId];
    const seatFee = seat.itemId === 'couple_sofa' ? 28 : seat.itemId === 'arcade_rig' ? 24 : 16;
    const comfortTip = Math.floor(this.getComfortScore() / 18);

    guest.floor = seat.floor;
    guest.seatUid = seat.uid;
    guest.seatLabel = `#${String(seat.seatNo ?? 1).padStart(2, '0')}`;
    guest.x = 1.6;
    guest.y = 6.2;
    guest.targetX = seat.gx;
    guest.targetY = seat.gy;
    guest.state = 'walking_to_seat';
    guest.stayTimeLeft = 24 + Math.random() * 14;
    guest.moodBubble = seatDef?.icon ?? '✨';

    this.save.coins += seatFee + comfortTip;
    this.shiftSeatCoins += seatFee;
    this.shiftTips += comfortTip;
    this.shiftGuests++;
    this.save.totalGuests++;

    // Update Regular Member Card visits!
    if (guest.regularId) {
      const prev = this.save.regularVisits[guest.regularId] ?? 0;
      const next = prev + 1;
      this.save.regularVisits[guest.regularId] = next;
      const prevTier = getMemberTier(prev).tier;
      const nextTier = getMemberTier(next);
      if (nextTier.tier !== prevTier) {
        this.shiftMemberUps.push(`${guest.name} 升格為 ${nextTier.label}！`);
        this.cb.onToast(`💳 ${guest.name} 升格為 ${nextTier.label}！`);
      }
    }

    this.advanceStamp('st_checkin', 1);
    this.cb.onSound('coin');
    this.cb.onFloat(seat.floor, seat.gx, seat.gy, `+${seatFee + comfortTip} 幣`, '#6ee7b7');
    persistCozySave(this.save);
    return true;
  }

  public completeKitchenOrder(orderId: string, perfectCook: boolean): void {
    const order = this.orders.find((o) => o.id === orderId && !o.ready);
    if (!order) return;
    order.ready = true;

    const tip = perfectCook ? 8 : 3;
    const total = order.price + tip;
    this.save.coins += total;
    this.shiftFoodCoins += order.price;
    this.shiftTips += tip;
    this.shiftDishes++;
    this.save.totalDishes++;

    const guest = this.guests.find((g) => g.seatLabel === order.seatLabel && g.state === 'chilling');
    if (guest) {
      guest.hasFood = true;
      guest.stayTimeLeft += 12; // Happy guest extends cozy stay!
      guest.moodBubble = '😋';
      this.cb.onFloat(guest.floor, guest.x, guest.y, `😋 +${total} 幣`, '#fde047');
    }

    this.advanceStamp('st_cook', 1);
    this.cb.onSound('coin');
    persistCozySave(this.save);
  }

  public completeMaintenance(itemUid: string): void {
    const item = this.save.placedItems.find((i) => i.uid === itemUid);
    if (!item || !item.needsMaint) return;
    item.needsMaint = false;
    item.maintMsg = undefined;
    const bonus = 18;
    this.save.coins += bonus;
    this.shiftTips += bonus;
    this.shiftFixed++;
    this.advanceStamp('st_maint', 1);
    this.cb.onSound('success');
    this.cb.onFloat(item.floor, item.gx, item.gy, `✨ 順暢如新！+${bonus} 幣`, '#c4b5fd');
    persistCozySave(this.save);
  }

  public petCat(): void {
    this.cb.onSound('cat');
    const bonus = this.save.catPettedToday ? 2 : 12;
    this.save.coins += bonus;
    this.shiftTips += bonus;
    this.save.catPettedToday = true;
    this.advanceStamp('st_maint', 1);
    this.cb.onFloat('1F', 1.2, 4.6, `🐱 波仔呼嚕呼嚕 +${bonus} 幣`, '#fde047');
    persistCozySave(this.save);
  }

  private spawnGuest(): void {
    if (this.getWaitingQueue().length >= 3 || this.guests.length >= this.getTotalSeatCount() + 2) return;
    const reg = COZY_REGULARS[Math.floor(Math.random() * COZY_REGULARS.length)];
    const guest: CozyGuest = {
      id: `g_${this.guestSeq++}`,
      name: reg.name,
      regularId: reg.id,
      portraitUrl: reg.portraitUrl,
      floor: '1F',
      seatUid: null,
      seatLabel: '',
      x: 1.5,
      y: 6.4,
      targetX: 1.5,
      targetY: 6.4,
      state: 'waiting_checkin',
      stayTimeLeft: 30,
      orderedFood: false,
      hasFood: false,
      hairColor: reg.hairColor,
      outfitColor: reg.outfitColor,
      skinColor: reg.skinColor,
      beanieColor: reg.beanieColor,
      moodBubble: '💬',
      walkPhase: 0,
    };
    this.guests.push(guest);
    this.cb.onSound('bell');
  }

  private createOrderForGuest(g: CozyGuest): void {
    const reg = g.regularId ? REGULAR_BY_ID[g.regularId] : undefined;
    const cookDishes = COZY_DISHES.filter((d) => d.needsCook);
    const drinks = COZY_DISHES.filter((d) => d.isDrink);
    const dish =
      (reg && Math.random() < 0.65 ? DISH_BY_ID[reg.favoriteDishId] : null) ??
      cookDishes[Math.floor(Math.random() * cookDishes.length)];
    const wantDrink = Math.random() < 0.72 ? drinks[Math.floor(Math.random() * drinks.length)] : null;
    const toppings = [...dish.defaultToppings];
    const topBonus = toppings.reduce((s, t) => s + (TOPPING_BY_ID[t]?.bonus ?? 0), 0);

    const order: KitchenOrder = {
      id: `ord_${this.ticketSeq}`,
      ticketNo: `#${String(this.ticketSeq++).padStart(3, '0')}`,
      seatLabel: g.seatLabel,
      guestName: g.name,
      dishId: dish.id,
      drinkId: wantDrink ? wantDrink.id : null,
      wantedToppings: toppings,
      price: dish.price + (wantDrink?.price ?? 0) + topBonus,
      ready: false,
    };
    this.orders.push(order);
    g.orderedFood = true;
    g.moodBubble = dish.icon;
  }

  public step(rawDt: number): void {
    if (!this.running || this.paused || this.pausedByBuild) return;
    const dt = Math.min(0.05, rawDt);

    // Calm shift clock: 8 cozy hours (480 min) over ~160s (3 min/sec)
    this.clockMin += dt * 3.0;
    if (this.clockMin >= this.endShiftMin) {
      this.endShift();
      return;
    }

    // Spawn incoming neighborhood guests
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 5.2 + Math.random() * 3.2;
      this.spawnGuest();
    }

    // Trigger occasional cozy machine dusting maintenance
    this.maintTimer -= dt;
    if (this.maintTimer <= 0) {
      this.maintTimer = 22 + Math.random() * 14;
      const machines = this.save.placedItems.filter(
        (p) =>
          FURNITURE_BY_ID[p.itemId]?.isMachine &&
          !p.needsMaint &&
          (p.floor === '1F' || this.save.unlocked2F),
      );
      if (machines.length > 0 && this.getMaintenanceItems().length < 2) {
        const pick = machines[Math.floor(Math.random() * machines.length)];
        pick.needsMaint = true;
        pick.maintMsg =
          pick.itemId === 'soda_fridge' ? '雪櫃風扇積咗少少塵！' : '街機風扇有啲嘈，吹吓塵先！';
        this.cb.onToast(`🔧 ${pick.maintMsg}（點擊該設備幫佢吹塵！）`);
      }
    }

    // Hired Cozy Staff gentle auto-help
    this.autoStaffTimer += dt;
    if (this.autoStaffTimer >= 4.2) {
      this.autoStaffTimer = 0;
      if (this.save.hiredStaff.includes('counter_yan')) {
        const q = this.getWaitingQueue()[0];
        const free = this.getAvailableSeats()[0];
        if (q && free) this.checkInGuest(q.id, free.uid);
      }
      if (this.save.hiredStaff.includes('kitchen_ho')) {
        const ord = this.getPendingOrders()[0];
        if (ord) this.completeKitchenOrder(ord.id, false);
      }
      if (this.save.hiredStaff.includes('tech_ming')) {
        const m = this.getMaintenanceItems()[0];
        if (m) this.completeMaintenance(m.uid);
      }
    }

    // Update seated/walking guests
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const g = this.guests[i];
      if (g.state === 'walking_to_seat' || g.state === 'leaving') {
        const dx = g.targetX - g.x;
        const dy = g.targetY - g.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.1) {
          g.x = g.targetX;
          g.y = g.targetY;
          if (g.state === 'leaving') {
            this.guests.splice(i, 1);
            continue;
          }
          g.state = 'chilling';
          g.moodBubble = '✨';
        } else {
          const step = Math.min(dist, dt * 2.4);
          g.x += (dx / dist) * step;
          g.y += (dy / dist) * step;
          g.walkPhase += dt * 9;
        }
      } else if (g.state === 'chilling') {
        const hasPendingOrder = this.orders.some((o) => !o.ready && o.seatLabel === g.seatLabel);
        if (!hasPendingOrder) {
          g.stayTimeLeft -= dt;
        }
        if (!g.orderedFood && g.stayTimeLeft < 20 && this.getPendingOrders().length < 5 && Math.random() < dt * 0.45) {
          this.createOrderForGuest(g);
        }
        if (!hasPendingOrder && g.stayTimeLeft <= 0) {
          g.seatUid = null;
          g.state = 'leaving';
          g.targetX = 1.5;
          g.targetY = 6.6;
          g.moodBubble = '❤️';
        }
      }
    }
  }
}
