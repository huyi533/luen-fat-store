import { describe, expect, it } from 'vitest';
import { STOCK_CATALOG } from '../src/data/catalog';
import { SPATIAL_LAYOUT } from '../src/scene/ShopScene';
import {
  addCreditLedgerEntry,
  addItemStock,
  assignDailyWeather,
  computeCollectibleBonuses,
  computeWholesaleTotal,
  consumeItemStock,
  getEffectivePrice,
  getItemStockCount,
  makeDefaultSaveData,
  recycleBottleCrate,
  repayCreditEntry,
  unlockRandomCollectible,
} from '../src/systems/economy';

describe('Luen Fat Store — Economy, Gameplay & Locked Constraints', () => {
  it('enforces Locked Constraint #2: Day 1 weather is ALWAYS sunny clear', () => {
    for (let i = 0; i < 30; i++) {
      expect(assignDailyWeather(1)).toBe('clear');
    }
  });

  it('tracks cold vs room drink stock and hot street food stock accurately', () => {
    const save = makeDefaultSaveData();
    const initialCold = getItemStockCount(save.inventory, 'vitasoy_glass', true);
    const initialRoom = getItemStockCount(save.inventory, 'vitasoy_glass', false);
    expect(initialCold).toBeGreaterThan(0);
    expect(initialRoom).toBeGreaterThan(0);

    expect(consumeItemStock(save.inventory, 'vitasoy_glass', true)).toBe(true);
    expect(getItemStockCount(save.inventory, 'vitasoy_glass', true)).toBe(initialCold - 1);
    expect(getItemStockCount(save.inventory, 'vitasoy_glass', false)).toBe(initialRoom);

    const fbStock = getItemStockCount(save.inventory, 'curry_fishball', false);
    expect(fbStock).toBeGreaterThan(0);
    addItemStock(save.inventory, 'curry_fishball', 5, false);
    expect(getItemStockCount(save.inventory, 'curry_fishball', false)).toBe(fbStock + 5);
  });

  it('applies Typhoon No. 8 surge pricing (1.5x) and Fishball Warmer upgrade bonus', () => {
    const save = makeDefaultSaveData();
    const normalNoodle = getEffectivePrice('doll_noodle', 'clear', save.upgrades);
    const typhoonNoodle = getEffectivePrice('doll_noodle', 'typhoon', save.upgrades);
    expect(typhoonNoodle).toBe(Math.round(normalNoodle * 1.5));

    const baseFishball = getEffectivePrice('curry_fishball', 'clear', save.upgrades);
    save.upgrades.warmer = true;
    const upgradedFishball = getEffectivePrice('curry_fishball', 'clear', save.upgrades);
    expect(upgradedFishball).toBe(baseFishball + 4);
  });

  it('processes Glass Bottle Return Crate deposits and applies wholesale credit cleanly', () => {
    const save = makeDefaultSaveData();
    const startCash = save.cash;
    save.bottlesInCrate = 5;

    const res = recycleBottleCrate(save);
    expect(res.bottles).toBe(5);
    expect(res.cashRebate).toBe(10);
    expect(res.wholesaleCreditGain).toBe(5);
    expect(save.cash).toBe(startCash + 10);
    expect(save.wholesaleCredit).toBe(5);
    expect(save.bottlesInCrate).toBe(0);

    const totals = computeWholesaleTotal({ 'vitasoy_glass:cold': 4 }, 0, save.wholesaleCredit);
    expect(totals.rawTotal).toBe(12);
    expect(totals.creditUsed).toBe(5);
    expect(totals.finalCost).toBe(7);
  });

  it('records and repays Neighborhood Credit Ledger (賒數簿) entries with 25% tip', () => {
    const save = makeDefaultSaveData();
    const entry = addCreditLedgerEntry(save, 'chan', '夜更的士陳叔', 20, '玻璃樽維他奶、秘製咖喱魚蛋');
    expect(save.creditLedger.length).toBe(1);
    expect(entry.repaid).toBe(false);

    const cashBefore = save.cash;
    const rep = repayCreditEntry(save, entry.id);
    expect(rep.principal).toBe(20);
    expect(rep.tip).toBe(5);
    expect(save.cash).toBe(cashBefore + 25);
    expect(save.creditLedger[0].repaid).toBe(true);
  });

  it('accumulates passive shop perks from unlocked Retro HK Collectibles', () => {
    const save = makeDefaultSaveData();
    const c1 = unlockRandomCollectible(save, 'neon_mini_sign');
    const c2 = unlockRandomCollectible(save, 'typhoon_badge');
    expect(c1?.id).toBe('neon_mini_sign');
    expect(c2?.id).toBe('typhoon_badge');
    const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);
    expect(bonuses.tipFlat).toBe(3);
    expect(bonuses.wholesaleDiscountPct).toBe(8);
  });

  it('enforces Locked Constraint #4: zero floor bounding-box overlap among major 3D fixtures', () => {
    const fixtures = [
      { name: 'iceCreamFreezer', ...SPATIAL_LAYOUT.iceCreamFreezer },
      { name: 'cardboardBox', ...SPATIAL_LAYOUT.cardboardBox },
      { name: 'snackShelf', ...SPATIAL_LAYOUT.snackShelf },
      { name: 'fridge', ...SPATIAL_LAYOUT.fridge },
      { name: 'gacha', ...SPATIAL_LAYOUT.gacha },
      { name: 'bottleCrate', ...SPATIAL_LAYOUT.bottleCrate },
      { name: 'shopCatStool', ...SPATIAL_LAYOUT.shopCatStool },
      { name: 'counter', ...SPATIAL_LAYOUT.counter },
    ];

    for (let i = 0; i < fixtures.length; i++) {
      for (let j = i + 1; j < fixtures.length; j++) {
        const a = fixtures[i];
        const b = fixtures[j];
        const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 - 0.02;
        const overlapZ = Math.abs(a.z - b.z) < (a.d + b.d) * 0.5 - 0.02;
        expect(
          overlapX && overlapZ,
          `Fixtures ${a.name} and ${b.name} must not overlap`,
        ).toBe(false);
      }
    }

    // Verify catalog contains all 11 SKUs (9 original + 2 hot street food)
    expect(STOCK_CATALOG.length).toBe(11);
  });
});
