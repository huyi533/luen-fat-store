import { describe, expect, it } from 'vitest';
import { DECOR_CATALOG, PRODUCTS, STAFF_ROSTER } from '../src/data/catalog';
import { isoToScreen, screenToIso } from '../src/renderer/isoMath';
import { assignDailyWeather, makeDefaultSave, TycoonSimulation } from '../src/systems/simulation';

function makeSim() {
  const logs: string[] = [];
  const sim = new TycoonSimulation(makeDefaultSave(), {
    onFloatText: () => {},
    onLog: (e) => logs.push(e.text),
    onDialogue: () => {},
    onDayEnd: () => {},
    onSound: () => {},
  });
  return { sim, logs };
}

describe('Luen Fat Store v5.0 — Isometric HK Tuck Shop Tycoon', () => {
  it('round-trips isometric screen <-> tile coordinates accurately', () => {
    const vp = { originX: 400, originY: 120, scale: 1.1 };
    const scr = isoToScreen(4.5, 6.2, vp, 0);
    const back = screenToIso(scr.sx, scr.sy, vp);
    expect(back.gx).toBeCloseTo(4.5, 5);
    expect(back.gy).toBeCloseTo(6.2, 5);
  });

  it('keeps Day 1 weather sunny clear', () => {
    for (let i = 0; i < 25; i++) {
      expect(assignDailyWeather(1)).toBe('clear');
    }
  });

  it('applies Typhoon No. 8 1.5x surge pricing and turbo warmer bonus', () => {
    const { sim } = makeSim();
    const baseNoodle = sim.getEffectivePrice('doll_noodle');
    sim.weather = 'typhoon';
    expect(sim.getEffectivePrice('doll_noodle')).toBe(Math.round(baseNoodle * 1.5));

    sim.weather = 'clear';
    const baseFb = sim.getEffectivePrice('curry_fishball');
    sim.save.ownedDecor.push('turbo_warmer');
    expect(sim.getEffectivePrice('curry_fishball')).toBe(baseFb + 4);
  });

  it('recycles glass bottle crate for cash deposit rebate + wholesale credit', () => {
    const { sim } = makeSim();
    const startCash = sim.save.cash;
    sim.save.bottlesInCrate = 4;
    const rebate = sim.recycleBottleCrate();
    expect(rebate).toBe(12);
    expect(sim.save.cash).toBe(startCash + 12);
    expect(sim.save.wholesaleCredit).toBe(8);
    expect(sim.save.bottlesInCrate).toBe(0);
  });

  it('generates drag-to-assign job zones and assigns staff cleanly', () => {
    const { sim } = makeSim();
    sim.startNewDay();
    sim.save.bottlesInCrate = 4;
    const zones = sim.getDragTargetZones();
    const bottleZone = zones.find((z) => z.jobType === 'bottles');
    expect(bottleZone).toBeDefined();

    const ok = sim.assignStaffToZone('boss_ming', bottleZone!);
    expect(ok).toBe(true);
    expect(sim.staff[0].jobType).toBe('bottles');
    expect(sim.staff[0].state).toBe('walking');
  });

  it('contains rich HK products, hireable staff, and decor catalog', () => {
    expect(PRODUCTS.length).toBe(11);
    expect(STAFF_ROSTER.length).toBe(4);
    expect(DECOR_CATALOG.length).toBe(10);
  });
});
