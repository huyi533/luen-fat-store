import {
  getDailyCommunityTrend,
  makeDefaultInventory,
  SKU_BY_ID,
  STOCK_CATALOG,
} from '../data/catalog';
import { COLLECTIBLE_BY_ID, COLLECTIBLES } from '../data/collectibles';
import type {
  CollectibleDef,
  CreditEntry,
  DayStats,
  InventoryMap,
  ShopSaveData,
  ShopSettings,
  WeatherMode,
} from '../data/types';

export const SAVE_STORAGE_KEY = 'luen_fat_store_save_v6';

export function makeDefaultSettings(): ShopSettings {
  return {
    walkSpeed: 2.35,
    lookSens: 1.0,
    joySize: 140,
    sfxVol: 0.78,
    bgmVol: 0.32,
    voiceVol: 0.75,
    voiceMode: 'tts',
    bloomEnabled: false,
    invertX: false,
    invertY: false,
    showPerf: false,
  };
}

export function makeDefaultSaveData(): ShopSaveData {
  return {
    version: 4,
    cash: 68,
    day: 1,
    month: 6,
    weekday: 0,
    openHour: 9,
    closeHour: 22,
    totalServed: 0,
    inventory: makeDefaultInventory(),
    upgrades: {
      tv: false,
      fridge: false,
      neon: false,
      gacha: false,
      raffle: false,
      warmer: false,
    },
    affinity: {
      chan: 15,
      yan: 15,
      ming: 15,
      fong: 15,
      ho: 15,
      keung: 15,
    },
    promotedIds: [],
    gachaCoins: 0,
    bottlesInCrate: 0,
    wholesaleCredit: 0,
    creditLedger: [],
    unlockedCollectibles: [],
    catLove: 0,
    settings: makeDefaultSettings(),
  };
}

export function makeFreshDayStats(): DayStats {
  return {
    served: 0,
    missed: 0,
    chatRight: 0,
    chatWrong: 0,
    promoted: 0,
    gross: 0,
    wholesaleSpent: 0,
    bottlesReturned: 0,
    creditGiven: 0,
    creditRepaid: 0,
    hotFoodSold: 0,
    maxCombo: 0,
    earlyClosed: false,
  };
}

export function loadShopProgress(): ShopSaveData {
  const def = makeDefaultSaveData();
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<ShopSaveData>;
    const mergedInv: InventoryMap = { ...def.inventory };
    if (parsed.inventory && typeof parsed.inventory === 'object') {
      for (const sku of STOCK_CATALOG) {
        const savedSlot = parsed.inventory[sku.id];
        if (savedSlot) {
          mergedInv[sku.id] = sku.isDrink
            ? {
                cold: Math.max(0, Number(savedSlot.cold ?? 0)),
                room: Math.max(0, Number(savedSlot.room ?? 0)),
              }
            : { qty: Math.max(0, Number(savedSlot.qty ?? 0)) };
        }
      }
    }
    return {
      ...def,
      ...parsed,
      inventory: mergedInv,
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      affinity: { ...def.affinity, ...(parsed.affinity || {}) },
      promotedIds: Array.isArray(parsed.promotedIds) ? parsed.promotedIds : [],
      creditLedger: Array.isArray(parsed.creditLedger) ? parsed.creditLedger : [],
      unlockedCollectibles: Array.isArray(parsed.unlockedCollectibles)
        ? parsed.unlockedCollectibles
        : [],
      settings: { ...def.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return def;
  }
}

export function saveShopProgress(data: ShopSaveData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function getItemStockCount(inv: InventoryMap, id: string, wantCold = false): number {
  const sku = SKU_BY_ID[id];
  const entry = inv[id];
  if (!sku || !entry) return 0;
  if (sku.isDrink) {
    return wantCold ? Math.max(0, entry.cold ?? 0) : Math.max(0, entry.room ?? 0);
  }
  return Math.max(0, entry.qty ?? 0);
}

export function getTotalDrinkStock(inv: InventoryMap, coldOnly: boolean): number {
  let total = 0;
  for (const sku of STOCK_CATALOG) {
    if (!sku.isDrink) continue;
    total += getItemStockCount(inv, sku.id, coldOnly);
  }
  return total;
}

export function getTotalStockCount(inv: InventoryMap): number {
  let total = 0;
  for (const sku of STOCK_CATALOG) {
    if (sku.isDrink) {
      total += getItemStockCount(inv, sku.id, true) + getItemStockCount(inv, sku.id, false);
    } else {
      total += getItemStockCount(inv, sku.id, false);
    }
  }
  return total;
}

export function countSoldOutSkus(inv: InventoryMap): number {
  let out = 0;
  for (const sku of STOCK_CATALOG) {
    if (sku.isDrink) {
      if (getItemStockCount(inv, sku.id, true) === 0 || getItemStockCount(inv, sku.id, false) === 0) {
        out++;
      }
    } else if (getItemStockCount(inv, sku.id, false) === 0) {
      out++;
    }
  }
  return out;
}

export function consumeItemStock(inv: InventoryMap, id: string, wantCold = false): boolean {
  const sku = SKU_BY_ID[id];
  const entry = inv[id];
  if (!sku || !entry) return false;
  if (sku.isDrink) {
    const key = wantCold ? 'cold' : 'room';
    const cur = entry[key] ?? 0;
    if (cur <= 0) return false;
    entry[key] = cur - 1;
    return true;
  }
  const cur = entry.qty ?? 0;
  if (cur <= 0) return false;
  entry.qty = cur - 1;
  return true;
}

export function addItemStock(inv: InventoryMap, id: string, amount: number, isCold = false): void {
  const sku = SKU_BY_ID[id];
  if (!sku || amount <= 0) return;
  if (!inv[id]) {
    inv[id] = sku.isDrink ? { cold: 0, room: 0 } : { qty: 0 };
  }
  if (sku.isDrink) {
    const key = isCold ? 'cold' : 'room';
    inv[id][key] = (inv[id][key] ?? 0) + amount;
  } else {
    inv[id].qty = (inv[id].qty ?? 0) + amount;
  }
}

export function getEffectivePrice(
  skuId: string,
  weather: WeatherMode,
  upgrades: ShopSaveData['upgrades'],
): number {
  const sku = SKU_BY_ID[skuId];
  if (!sku) return 6;
  let price = sku.price;
  // Warmer upgrade boosts hot street food value
  if (sku.isHotFood && upgrades.warmer) {
    price += 4;
  }
  // Typhoon No. 8 surge: instant noodles, hot food & room drinks sell at 1.5x!
  if (
    weather === 'typhoon' &&
    (sku.id === 'doll_noodle' || sku.isHotFood || sku.id === 'vitasoy_glass')
  ) {
    price = Math.round(price * 1.5);
  }
  return price;
}

export interface CollectibleBonuses {
  tipFlat: number;
  patiencePct: number;
  cookWindowBonus: number;
  wholesaleDiscountPct: number;
  gachaBonus: number;
}

export function computeCollectibleBonuses(unlockedIds: string[]): CollectibleBonuses {
  const b: CollectibleBonuses = {
    tipFlat: 0,
    patiencePct: 0,
    cookWindowBonus: 0,
    wholesaleDiscountPct: 0,
    gachaBonus: 0,
  };
  for (const id of unlockedIds) {
    const def = COLLECTIBLE_BY_ID[id];
    if (!def) continue;
    if (def.perkType === 'tip_flat') b.tipFlat += def.perkValue;
    else if (def.perkType === 'patience_pct') b.patiencePct += def.perkValue;
    else if (def.perkType === 'cook_window') b.cookWindowBonus += def.perkValue;
    else if (def.perkType === 'wholesale_disc') b.wholesaleDiscountPct += def.perkValue;
    else if (def.perkType === 'gacha_bonus') b.gachaBonus += def.perkValue;
  }
  return b;
}

export function unlockRandomCollectible(save: ShopSaveData, preferredId?: string): CollectibleDef | null {
  if (preferredId && !save.unlockedCollectibles.includes(preferredId) && COLLECTIBLE_BY_ID[preferredId]) {
    save.unlockedCollectibles.push(preferredId);
    return COLLECTIBLE_BY_ID[preferredId];
  }
  const locked = COLLECTIBLES.filter((c) => !save.unlockedCollectibles.includes(c.id));
  if (locked.length === 0) return null;
  const pick = locked[Math.floor(Math.random() * locked.length)];
  save.unlockedCollectibles.push(pick.id);
  return pick;
}

export function computeWholesaleTotal(
  cart: Record<string, number>,
  discountPct: number,
  wholesaleCredit: number,
): { rawTotal: number; discountAmt: number; creditUsed: number; finalCost: number } {
  let rawTotal = 0;
  for (const [key, qty] of Object.entries(cart)) {
    if (qty <= 0) continue;
    const skuId = key.split(':')[0];
    const sku = SKU_BY_ID[skuId];
    if (!sku) continue;
    rawTotal += sku.cost * qty;
  }
  const discountAmt = Math.floor((rawTotal * Math.min(25, discountPct)) / 100);
  const afterDisc = Math.max(0, rawTotal - discountAmt);
  const creditUsed = Math.min(afterDisc, Math.max(0, wholesaleCredit));
  const finalCost = Math.max(0, afterDisc - creditUsed);
  return { rawTotal, discountAmt, creditUsed, finalCost };
}

export function recycleBottleCrate(save: ShopSaveData): {
  bottles: number;
  cashRebate: number;
  wholesaleCreditGain: number;
} {
  const bottles = save.bottlesInCrate;
  if (bottles <= 0) {
    return { bottles: 0, cashRebate: 0, wholesaleCreditGain: 0 };
  }
  const cashRebate = bottles * 2;
  const wholesaleCreditGain = bottles * 1;
  save.bottlesInCrate = 0;
  save.cash += cashRebate;
  save.wholesaleCredit += wholesaleCreditGain;
  return { bottles, cashRebate, wholesaleCreditGain };
}

export function addCreditLedgerEntry(
  save: ShopSaveData,
  customerId: string,
  customerName: string,
  amount: number,
  note: string,
): CreditEntry {
  const entry: CreditEntry = {
    id: `cred_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    customerId,
    customerName,
    amount,
    dayIssued: save.day,
    dueDay: save.day + 1,
    repaid: false,
    note,
  };
  save.creditLedger.unshift(entry);
  return entry;
}

export function getUnpaidCreditForCustomer(save: ShopSaveData, customerId: string): CreditEntry | undefined {
  return save.creditLedger.find((e) => !e.repaid && e.customerId === customerId && e.dueDay <= save.day);
}

export function repayCreditEntry(save: ShopSaveData, entryId: string): { principal: number; tip: number } {
  const entry = save.creditLedger.find((e) => e.id === entryId && !e.repaid);
  if (!entry) return { principal: 0, tip: 0 };
  entry.repaid = true;
  const tip = Math.max(2, Math.round(entry.amount * 0.25));
  save.cash += entry.amount + tip;
  return { principal: entry.amount, tip };
}

export function getShopPrestigeRank(totalServed: number, collectiblesCount: number): {
  title: string;
  badge: string;
} {
  const score = totalServed + collectiblesCount * 3;
  if (score >= 80) return { title: '老街傳奇士多王', badge: '👑' };
  if (score >= 45) return { title: '全區人情味名店', badge: '🏮' };
  if (score >= 22) return { title: '街坊口碑老字號', badge: '⭐' };
  if (score >= 8) return { title: '熱鬧街角小士多', badge: '🧋' };
  return { title: '新開張懷舊士多', badge: '🌱' };
}

export function assignDailyWeather(day: number): WeatherMode {
  // LOCKED RULE #2: Day 1 is ALWAYS sunny clear weather!
  if (day <= 1) return 'clear';
  const r = Math.random();
  if (day >= 3 && r < 0.16) return 'typhoon';
  if (r < 0.34) return 'storm';
  if (r < 0.56) return 'rain';
  return 'clear';
}

export function computeDailyRent(day: number): number {
  return 18 + Math.min(24, (day - 1) * 2);
}

export function computeDayGrade(stats: DayStats, netProfit: number): string {
  if (stats.served >= 6 && stats.missed === 0 && netProfit >= 40) return 'S';
  if (stats.served >= 4 && stats.missed <= 1 && netProfit >= 15) return 'A';
  if (stats.served >= 2 && netProfit >= 0) return 'B';
  return 'C';
}

export function getNextDayPreview(save: ShopSaveData): {
  nextDay: number;
  nextMonth: number;
  nextWeekday: number;
  trend: ReturnType<typeof getDailyCommunityTrend>;
} {
  const nextDay = save.day + 1;
  const nextMonth = save.day % 3 === 0 ? (save.month % 12) + 1 : save.month;
  const nextWeekday = (save.weekday + 1) % 7;
  return {
    nextDay,
    nextMonth,
    nextWeekday,
    trend: getDailyCommunityTrend(nextDay, nextMonth, nextWeekday),
  };
}
