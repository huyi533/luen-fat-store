import { describe, expect, it } from 'vitest';
import { COZY_DISHES, COZY_REGULARS, FURNITURE_CATALOG, getMemberTier } from '../src/data/cozyCatalog';
import { CozySimulation, makeDefaultCozySave } from '../src/systems/cozySim';

function makeSim() {
  const toasts: string[] = [];
  const sim = new CozySimulation(makeDefaultCozySave(), {
    onToast: (m) => toasts.push(m),
    onFloat: () => {},
    onReceipt: () => {},
    onSound: () => {},
  });
  return { sim, toasts };
}

describe('Luen Fat Store v6.0 — Cozy Byte Café Style', () => {
  it('initializes 1F numbered seats and comfort score cleanly', () => {
    const { sim } = makeSim();
    expect(sim.getTotalSeatCount()).toBe(4);
    expect(sim.getComfortScore()).toBeGreaterThan(40);
    expect(COZY_DISHES.length).toBeGreaterThanOrEqual(7);
    expect(COZY_REGULARS.length).toBe(6);
    expect(FURNITURE_CATALOG.length).toBe(8);
  });

  it('checks in a waiting guest, awards seat coins, and progresses Member Card & Daily Stamp', () => {
    const { sim } = makeSim();
    sim.startShift();
    // Simulate 1.25s of frame steps so first guest arrives at counter
    for (let i = 0; i < 25; i++) sim.step(0.05);
    const q = sim.getWaitingQueue();
    expect(q.length).toBeGreaterThan(0);

    const free = sim.getAvailableSeats()[0];
    const startCoins = sim.save.coins;
    const ok = sim.checkInGuest(q[0].id, free.uid);
    expect(ok).toBe(true);
    expect(sim.save.coins).toBeGreaterThan(startCoins);
    expect(sim.save.stamps[0].progress).toBe(1);
  });

  it('completes overhead kitchen order and dust maintenance cleanly', () => {
    const { sim } = makeSim();
    sim.startShift();
    sim.orders.push({
      id: 'ord_1',
      ticketNo: '#001',
      seatLabel: '#01',
      guestName: '阿欣',
      dishId: 'fishball',
      drinkId: 'vitasoy',
      wantedToppings: ['spicy', 'soy'],
      price: 39,
      ready: false,
    });
    const before = sim.save.coins;
    sim.completeKitchenOrder('ord_1', true);
    expect(sim.save.coins).toBe(before + 39 + 8);
    expect(sim.getPendingOrders().length).toBe(0);

    const machine = sim.save.placedItems.find((i) => i.itemId === 'arcade_rig')!;
    machine.needsMaint = true;
    sim.completeMaintenance(machine.uid);
    expect(machine.needsMaint).toBe(false);
  });

  it('levels up Member Card tiers (Bronze -> Silver -> Gold)', () => {
    expect(getMemberTier(0).tier).toBe('none');
    expect(getMemberTier(1).tier).toBe('bronze');
    expect(getMemberTier(3).tier).toBe('silver');
    expect(getMemberTier(6).tier).toBe('gold');
  });
});
