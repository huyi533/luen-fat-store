import shopKeyArtUrl from '../assets/shop_key_art.jpg';
import {
  COZY_REGULARS,
  COZY_STAFF,
  DISH_BY_ID,
  FURNITURE_BY_ID,
  FURNITURE_CATALOG,
  getMemberTier,
  REGULAR_BY_ID,
  TOPPING_BY_ID,
  TOPPINGS,
} from '../data/cozyCatalog';
import type { FloorId, KitchenOrder, ShiftReceipt } from '../data/cozyTypes';
import type { CozyDioramaCanvas } from '../renderer/CozyDioramaCanvas';
import type { ShopAudioEngine } from '../systems/audio';
import { makeDefaultCozySave, persistCozySave, type CozySimulation } from '../systems/cozySim';

export class CozyAppUI {
  private root: HTMLElement;
  private sim: CozySimulation;
  private audio: ShopAudioEngine;
  private diorama!: CozyDioramaCanvas;
  private onRestart: () => void;

  private toastTimer = 0;
  private selectedOrderId: string | null = null;
  private addedToppings = new Set<string>();
  private drinkPacked = false;
  private stirProgress = 0;
  private lastStirAngle: number | null = null;

  constructor(
    root: HTMLElement,
    sim: CozySimulation,
    audio: ShopAudioEngine,
    onRestart: () => void,
  ) {
    this.root = root;
    this.sim = sim;
    this.audio = audio;
    this.onRestart = onRestart;
    this.mount();
    this.wire();
  }

  public bindDiorama(diorama: CozyDioramaCanvas): void {
    this.diorama = diorama;
  }

  private $<T extends HTMLElement>(id: string): T {
    return this.root.querySelector(`#${id}`) as T;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.$<HTMLCanvasElement>('cozy-canvas');
  }

  public showToast(msg: string): void {
    const el = this.$('cozy-toast');
    el.textContent = msg;
    el.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), 2600);
  }

  private mount(): void {
    const hasSave = this.sim.save.day > 1 || this.sim.save.totalGuests > 0;
    this.root.innerHTML = `
      <div id="stage-wrap">
        <canvas id="cozy-canvas"></canvas>
      </div>

      <!-- TOAST -->
      <div class="cb-pill" id="cozy-toast"></div>

      <!-- COZY TITLE OVERLAY -->
      <div id="cozy-title">
        <div class="cozy-title-card">
          <div style="border-radius:18px;overflow:hidden;box-shadow:0 6px 18px rgba(36,24,56,0.2);">
            <img src="${shopKeyArtUrl}" alt="聯發士多夜景" style="width:100%;max-height:200px;object-fit:cover;display:block;" />
          </div>
          <div>
            <div style="font-size:24px;font-weight:900;color:var(--plum-solid);">🌙 聯發士多 · Cozy Byte 版</div>
            <div style="font-size:12.5px;font-weight:700;color:var(--ink-muted);margin-top:4px;line-height:1.5;">
              無壓力、無耐心條嘅治癒系懷舊香港士多！喺櫃檯招呼老街坊入編號座、親手畫圈煮公仔麵同咖喱魚蛋、幫雪櫃街機吹塵、自由佈置兩層樓！
            </div>
          </div>
          <button type="button" class="cb-btn mint" id="btn-cozy-start" style="width:100%;padding:13px;font-size:15px;">
            ✨ ${hasSave ? `繼續第 ${this.sim.save.day} 晚溫馨營業` : '推開玻璃門・溫馨開張！'}
          </button>
          <div style="display:flex;gap:8px;justify-content:center;">
            <button type="button" class="cb-btn lavender" id="btn-title-radio">📻 聯發 FM：深夜 Lo-Fi</button>
            ${hasSave ? '<button type="button" class="cb-btn coral" id="btn-title-reset">🔄 重頭開始</button>' : ''}
          </div>
        </div>
      </div>

      <!-- TOP HUD (Cozy Byte Frosted Plum Pills) -->
      <div id="hud-top" class="hidden">
        <div class="top-group">
          <div class="cb-pill" id="pill-time">🌙 第 1 晚 | 6:00 PM</div>
          <button type="button" class="cb-btn plum" id="btn-radio" style="padding:7px 12px;font-size:12px;">📻 深夜 Lo-Fi</button>
        </div>
        <div class="top-group">
          <div class="cb-pill" style="background:rgba(34,24,52,0.92);">
            <span>🪙</span><span id="pill-coins">520</span>
          </div>
          <button type="button" class="cb-btn cream" id="btn-stamps" style="padding:7px 12px;font-size:12px;">💮 集章</button>
          <button type="button" class="cb-btn cream" id="btn-regulars" style="padding:7px 12px;font-size:12px;">💳 常客</button>
          <button type="button" class="cb-btn lavender icon-circle-btn" id="btn-pause">||</button>
        </div>
      </div>

      <!-- RIGHT FLOOR SWITCHER (2F / 1F) -->
      <div id="floor-switch" class="hidden">
        <button type="button" class="floor-pill" id="btn-floor-2f">2F</button>
        <button type="button" class="floor-pill active" id="btn-floor-1f">1F</button>
      </div>

      <!-- BOTTOM CONTROLS -->
      <div id="hud-bottom" class="hidden">
        <div class="dock-cards">
          <button type="button" class="sq-card-btn" id="btn-open-build">
            <span class="ic">🛋️</span><span class="lb">佈置</span>
          </button>
          <button type="button" class="sq-card-btn" id="btn-open-staff">
            <span class="ic">🧑‍🍳</span><span class="lb">夥計</span>
          </button>
          <button type="button" class="sq-card-btn" id="btn-open-endshift">
            <span class="ic">🧾</span><span class="lb">收舖</span>
          </button>
        </div>

        <div class="cb-pill center-status-pill" id="pill-comfort">
          ✨ 舒適度 55 · 4 個編號座位
        </div>

        <div class="cta-dock">
          <button type="button" class="cb-btn gold cta-big" id="btn-open-kitchen">
            🍜 廚房
            <span class="cb-badge" id="badge-kitchen">0</span>
          </button>
          <button type="button" class="cb-btn mint cta-big" id="btn-open-frontdesk">
            🛎️ 櫃檯
            <span class="cb-badge" id="badge-frontdesk">0</span>
          </button>
        </div>
      </div>

      <!-- FREEFORM BUILD MODE OVERLAY -->
      <div id="build-bar">
        <div class="build-top">
          <div class="cb-pill" id="build-comfort-pill">✨ 舒適度 55 · 佈置期間已暫停</div>
          <div style="display:flex;gap:7px;pointer-events:auto;">
            <button type="button" class="cb-btn cream" id="btn-build-floor">🪵 換地板</button>
            <button type="button" class="cb-btn cream" id="btn-build-wall">🧱 換牆身</button>
            <button type="button" class="cb-btn mint" id="btn-build-done">✓ 完成佈置</button>
          </div>
        </div>
        <div class="build-bottom">
          <div class="build-actions-row" id="build-item-actions" style="display:none;">
            <button type="button" class="build-circle-btn" id="btn-b-color">🎨 換色</button>
            <button type="button" class="build-circle-btn" id="btn-b-sell">💰 出售退款</button>
            <span class="cb-pill" style="font-size:11.5px;padding:6px 12px;">點任何空地移動位置！</span>
          </div>
          <div class="build-catalog-strip" id="build-catalog-strip"></div>
        </div>
      </div>

      <!-- SUB-VIEW 1: FRONT DESK CHECK-IN -->
      <div class="subview-overlay" id="view-frontdesk">
        <div class="subview-head">
          <button type="button" class="cb-btn cream" id="btn-fd-back">← 返回店面</button>
          <div class="cb-pill">🛎️ 聯發士多・櫃檯接待（無壓力派位）</div>
          <button type="button" class="cb-btn gold" id="btn-fd-tokitchen">🍜 去廚房</button>
        </div>
        <div class="frontdesk-stage" id="fd-stage"></div>
      </div>

      <!-- SUB-VIEW 2: OVERHEAD TACTILE KITCHEN ("Stir in circles!") -->
      <div class="subview-overlay" id="view-kitchen">
        <div class="subview-head">
          <button type="button" class="cb-btn cream" id="btn-kit-back">← 返回店面</button>
          <div class="cb-pill">🍜 後廚現煮 · 加配料＋畫圈攪拌！</div>
          <button type="button" class="cb-btn mint" id="btn-kit-tofd">🛎️ 去櫃檯</button>
        </div>
        <div class="kitchen-layout">
          <div class="ticket-col" id="kit-tickets"></div>
          <div class="cook-counter" id="kit-counter"></div>
        </div>
      </div>

      <!-- SUB-VIEW 3: CLOSE-UP MACHINE DUST MAINTENANCE -->
      <div class="subview-overlay" id="view-maint">
        <div class="subview-head">
          <button type="button" class="cb-btn cream" id="btn-maint-back">← 返回店面</button>
          <div class="cb-pill" id="maint-title">🔧 設備吹塵保養</div>
          <div class="cb-pill" id="maint-prog">0 / 6 灰塵</div>
        </div>
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;">
          <div class="cb-pill">💨 用手指喺風扇灰塵上掃過／點擊，用壓縮空氣吹走所有灰塵！</div>
          <div class="pc-case-box" id="maint-case">
            <div class="rgb-fan"></div>
          </div>
        </div>
      </div>

      <!-- GENERAL COZY MODAL (Staff / Regulars / Stamps / 2F Unlock / Dawn Receipt) -->
      <div class="cb-modal-backdrop" id="cozy-modal">
        <div class="cb-modal">
          <div class="cb-modal-head">
            <strong id="cm-title">標題</strong>
            <button type="button" class="cb-btn cream" id="btn-cm-close" style="padding:5px 11px;">✕</button>
          </div>
          <div class="cb-modal-body" id="cm-body"></div>
        </div>
      </div>
    `;
  }

  public updateHud(): void {
    const s = this.sim.save;
    this.$('pill-time').textContent = `🌙 第 ${s.day} 晚 | ${this.sim.formatClock()}`;
    this.$('pill-coins').textContent = s.coins.toLocaleString();
    this.$('btn-pause').textContent = this.sim.paused ? '▶' : '||';
    this.$('pill-comfort').textContent =
      `✨ 舒適度 ${this.sim.getComfortScore()} · ${this.sim.getTotalSeatCount()} 個編號座位`;

    const waitCnt = this.sim.getWaitingQueue().length;
    const fdBadge = this.$('badge-frontdesk');
    fdBadge.textContent = String(waitCnt);
    fdBadge.classList.toggle('show', waitCnt > 0);

    const ordCnt = this.sim.getPendingOrders().length;
    const kitBadge = this.$('badge-kitchen');
    kitBadge.textContent = String(ordCnt);
    kitBadge.classList.toggle('show', ordCnt > 0);

    this.$('btn-floor-1f').classList.toggle('active', this.sim.activeFloor === '1F');
    this.$('btn-floor-2f').classList.toggle('active', this.sim.activeFloor === '2F');
    this.$('btn-floor-2f').textContent = s.unlocked2F ? '2F' : '🔒2F';
  }

  // === FRONT DESK VIEW ===
  public openFrontDesk(): void {
    this.$('view-kitchen').classList.remove('open');
    this.$('view-maint').classList.remove('open');
    this.$('view-frontdesk').classList.add('open');
    this.renderFrontDesk();
  }

  private renderFrontDesk(): void {
    const stage = this.$('fd-stage');
    const queue = this.sim.getWaitingQueue();
    const freeSeats = this.sim.getAvailableSeats();

    if (queue.length === 0) {
      stage.innerHTML = `
        <div class="fd-window-view">
          <div style="font-size:44px;">🌙🏮</div>
          <div class="fd-bubble">暫時未有新街坊排隊，可以返去店面佈置、摸肥貓波仔，或者去後廚煮定宵夜！</div>
          <button type="button" class="cb-btn mint" id="fd-empty-back">返回店面</button>
        </div>
      `;
      stage.querySelector<HTMLButtonElement>('#fd-empty-back')!.onclick = () =>
        this.$('view-frontdesk').classList.remove('open');
      return;
    }

    const g = queue[0];
    const reg = g.regularId ? REGULAR_BY_ID[g.regularId] : undefined;
    const visits = g.regularId ? this.sim.save.regularVisits[g.regularId] ?? 0 : 0;
    const tier = getMemberTier(visits);
    const storyLine = reg
      ? reg.storyLines[Math.min(reg.storyLines.length - 1, Math.floor(visits / 2))]
      : '「晚安店長！幫我安排個舒服嘅編號位好嗎？」';

    stage.innerHTML = `
      <div class="fd-window-view">
        <div class="cb-pill" style="position:absolute;top:12px;right:12px;background:${tier.color};color:#241838;">
          ${tier.label} (到訪 ${visits} 次)
        </div>
        <img class="fd-avatar" src="${g.portraitUrl}" alt="${g.name}" />
        <div style="font-size:16px;font-weight:900;color:#fff8ee;">${g.name} · ${reg?.role ?? '夜遊街坊'}</div>
        <div class="fd-bubble">${storyLine}</div>
      </div>
      <div style="font-size:13px;font-weight:900;color:var(--mint);">
        👇 請點擊為【${g.name}】安排編號座位（剩餘空位：${freeSeats.length}）：
      </div>
      <div class="seat-grid">
        ${
          freeSeats.length === 0
            ? `<div class="cb-pill">目前全部座位都坐滿咗！去「🛋️ 佈置」買多幾張雅座或解鎖 2F 吧！</div>`
            : freeSeats
                .map((seat) => {
                  const def = FURNITURE_BY_ID[seat.itemId];
                  return `
                    <button type="button" class="cb-btn cream" data-seatuid="${seat.uid}" style="border-radius:16px;padding:11px;">
                      ${def?.icon ?? '🪑'} #${String(seat.seatNo).padStart(2, '0')} (${seat.floor}) ${def?.name.slice(0, 4)}
                    </button>
                  `;
                })
                .join('')
        }
      </div>
    `;

    stage.querySelectorAll<HTMLButtonElement>('[data-seatuid]').forEach((btn) => {
      btn.onclick = () => {
        this.sim.checkInGuest(g.id, btn.dataset.seatuid!);
        this.updateHud();
        this.renderFrontDesk();
      };
    });
  }

  // === OVERHEAD TACTILE KITCHEN VIEW ("Stir in circles!") ===
  public openKitchen(): void {
    this.$('view-frontdesk').classList.remove('open');
    this.$('view-maint').classList.remove('open');
    this.$('view-kitchen').classList.add('open');
    const pending = this.sim.getPendingOrders();
    if (!pending.some((o) => o.id === this.selectedOrderId)) {
      this.selectOrder(pending[0]?.id ?? null);
    } else {
      this.renderKitchen();
    }
  }

  private selectOrder(orderId: string | null): void {
    this.selectedOrderId = orderId;
    this.addedToppings.clear();
    this.drinkPacked = false;
    this.stirProgress = 0;
    this.lastStirAngle = null;
    this.renderKitchen();
  }

  private renderKitchen(): void {
    const ticketsEl = this.$('kit-tickets');
    const counterEl = this.$('kit-counter');
    const pending = this.sim.getPendingOrders();

    if (pending.length === 0) {
      ticketsEl.innerHTML = `<div class="cb-pill">目前無待煮訂單</div>`;
      counterEl.innerHTML = `
        <div style="font-size:48px;margin-top:24px;">🍲✨</div>
        <div style="font-size:15px;font-weight:900;">後廚乾乾淨淨！等入咗座嘅街坊點宵夜吧～</div>
        <button type="button" class="cb-btn mint" id="kit-empty-back">返回店面</button>
      `;
      counterEl.querySelector<HTMLButtonElement>('#kit-empty-back')!.onclick = () =>
        this.$('view-kitchen').classList.remove('open');
      return;
    }

    const active: KitchenOrder = pending.find((o) => o.id === this.selectedOrderId) ?? pending[0];
    this.selectedOrderId = active.id;

    ticketsEl.innerHTML = pending
      .map((ord) => {
        const dish = DISH_BY_ID[ord.dishId];
        const drink = ord.drinkId ? DISH_BY_ID[ord.drinkId] : null;
        return `
          <div class="ticket-card ${ord.id === active.id ? 'active' : ''}" data-oid="${ord.id}">
            <div style="display:flex;justify-content:space-between;font-weight:900;font-size:13px;">
              <span>${ord.ticketNo} ${dish?.icon} ${dish?.name}</span>
              <span style="color:var(--gold);">🪙 ${ord.price}</span>
            </div>
            <div style="font-size:11px;color:#d8cbff;">${ord.seatLabel} 座 · ${ord.guestName}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;font-size:11px;">
              ${ord.wantedToppings
                .map((t) => {
                  const td = TOPPING_BY_ID[t];
                  const done = ord.id === active.id && this.addedToppings.has(t);
                  return `<span style="color:${done ? '#6ee7c8' : '#fef08a'};">${done ? '✓' : '○'} ${td?.icon}${td?.name}</span>`;
                })
                .join('')}
              ${drink ? `<span style="color:${ord.id === active.id && this.drinkPacked ? '#6ee7c8' : '#bae6fd'};">${ord.id === active.id && this.drinkPacked ? '✓' : '○'} ${drink.icon}${drink.name}</span>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    ticketsEl.querySelectorAll<HTMLElement>('[data-oid]').forEach((el) => {
      el.onclick = () => this.selectOrder(el.dataset.oid!);
    });

    const dish = DISH_BY_ID[active.dishId];
    const drink = active.drinkId ? DISH_BY_ID[active.drinkId] : null;
    const allToppingsOk = active.wantedToppings.every((t) => this.addedToppings.has(t));
    const drinkOk = !drink || this.drinkPacked;
    const cookDone = this.stirProgress >= 100;

    counterEl.innerHTML = `
      <div style="font-weight:900;font-size:15px;">
        正在料理：${dish.icon} ${dish.name}（送往 ${active.seatLabel} 座 ${active.guestName}）
      </div>

      <div class="toppings-row">
        ${TOPPINGS.map((t) => {
          const picked = this.addedToppings.has(t.id);
          const wanted = active.wantedToppings.includes(t.id);
          return `
            <button type="button" class="cb-btn ${picked ? 'mint' : wanted ? 'gold' : 'cream'}" data-top="${t.id}">
              ${picked ? '✓' : '+'} ${t.icon} ${t.name}
            </button>
          `;
        }).join('')}
        ${
          drink
            ? `<button type="button" class="cb-btn ${this.drinkPacked ? 'mint' : 'lavender'}" id="btn-pack-drink">
                ${this.drinkPacked ? '✓ 已備妥' : '+ 拎凍飲'} ${drink.icon} ${drink.name}
              </button>`
            : ''
        }
      </div>

      <div class="burner-ring" id="stir-pot">
        <div class="burner-pot">
          <span>${dish.icon}</span>
          <span style="font-size:11px;font-weight:900;color:#241838;">${cookDone ? '香噴噴!' : '畫圈攪拌!'}</span>
        </div>
      </div>

      <div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:5px;">
        <div class="stir-bar-wrap"><div class="stir-bar-fill" id="stir-fill" style="width:${Math.min(100, this.stirProgress)}%;"></div></div>
        <div style="font-size:11.5px;font-weight:800;color:var(--ink-muted);">
          ${cookDone ? '✨ 火候剛剛好！撳下方送去座位！' : '👆 喺熱鍋上畫圈攪拌（或連點攪拌）煮至 100%！'}
        </div>
      </div>

      <button type="button" class="cb-btn mint" id="btn-serve-order" style="width:100%;max-width:300px;padding:11px;font-size:14px;" ${cookDone && drinkOk ? '' : 'disabled'}>
        🔔 響鈴送到 ${active.seatLabel} 座！${allToppingsOk ? ' (完美配料 +8 貼士!)' : ''}
      </button>
    `;

    counterEl.querySelectorAll<HTMLButtonElement>('[data-top]').forEach((b) => {
      b.onclick = () => {
        this.addedToppings.add(b.dataset.top!);
        this.audio.playPop();
        this.renderKitchen();
      };
    });

    const drinkBtn = counterEl.querySelector<HTMLButtonElement>('#btn-pack-drink');
    if (drinkBtn) {
      drinkBtn.onclick = () => {
        this.drinkPacked = true;
        this.audio.playBottleClink();
        this.renderKitchen();
      };
    }

    // Tactile Stir-in-Circles + Tap interaction!
    const potEl = counterEl.querySelector<HTMLElement>('#stir-pot')!;
    const fillEl = counterEl.querySelector<HTMLElement>('#stir-fill')!;
    const advanceStir = (amount: number) => {
      if (this.stirProgress >= 100) return;
      this.stirProgress = Math.min(100, this.stirProgress + amount);
      fillEl.style.width = `${this.stirProgress}%`;
      if (this.stirProgress >= 100) {
        this.audio.playSizzle();
        this.renderKitchen();
      }
    };

    potEl.addEventListener('pointerdown', (e) => {
      const r = potEl.getBoundingClientRect();
      this.lastStirAngle = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
      this.audio.playSizzle();
      advanceStir(20);
      try {
        potEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    });
    potEl.addEventListener('pointermove', (e) => {
      if (e.buttons === 0 && e.pointerType === 'mouse') return;
      const r = potEl.getBoundingClientRect();
      const ang = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
      if (this.lastStirAngle !== null) {
        let diff = Math.abs(ang - this.lastStirAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > 0.08 && diff < 1.8) {
          advanceStir(diff * 16);
        }
      }
      this.lastStirAngle = ang;
    });

    counterEl.querySelector<HTMLButtonElement>('#btn-serve-order')!.onclick = () => {
      this.sim.completeKitchenOrder(active.id, allToppingsOk);
      this.updateHud();
      const nextOrd = this.sim.getPendingOrders()[0]?.id ?? null;
      this.selectOrder(nextOrd);
    };
  }

  // === CLOSE-UP DUST-SPRAY MAINTENANCE MINIGAME ===
  public openMaintenance(itemUid: string): void {
    const item = this.sim.save.placedItems.find((i) => i.uid === itemUid);
    if (!item) return;
    const def = FURNITURE_BY_ID[item.itemId];
    this.$('maint-title').textContent = `🔧 ${def?.name ?? '設備'} 散熱吹塵保養`;
    const caseEl = this.$('maint-case');
    caseEl.innerHTML = `<div class="rgb-fan"></div>`;

    let cleaned = 0;
    const total = 6;
    this.$('maint-prog').textContent = `0 / ${total} 灰塵`;

    const coords = [
      [34, 34], [62, 30], [48, 50], [32, 64], [66, 60], [50, 26],
    ];
    coords.forEach(([px, py]) => {
      const puff = document.createElement('div');
      puff.className = 'dust-puff';
      puff.style.left = `calc(${px}% - 23px)`;
      puff.style.top = `calc(${py}% - 23px)`;
      puff.textContent = '💨';
      const blow = () => {
        if (puff.classList.contains('gone')) return;
        puff.classList.add('gone');
        cleaned++;
        this.audio.playSizzle();
        this.$('maint-prog').textContent = `${cleaned} / ${total} 灰塵`;
        if (cleaned >= total) {
          setTimeout(() => {
            this.$('view-maint').classList.remove('open');
            this.sim.completeMaintenance(itemUid);
            this.updateHud();
          }, 260);
        }
      };
      puff.addEventListener('pointerenter', blow);
      puff.addEventListener('pointerdown', blow);
      caseEl.appendChild(puff);
    });

    this.$('view-maint').classList.add('open');
  }

  // === BUILD MODE ===
  public enterBuildMode(): void {
    this.sim.pausedByBuild = true;
    this.diorama.buildMode = true;
    this.diorama.selectedItemUid = null;
    this.diorama.placingItemId = null;
    this.$('hud-top').classList.add('hidden');
    this.$('hud-bottom').classList.add('hidden');
    this.$('build-bar').classList.add('open');
    this.renderBuildBar();
  }

  public exitBuildMode(): void {
    this.sim.pausedByBuild = false;
    this.diorama.buildMode = false;
    this.diorama.selectedItemUid = null;
    this.diorama.placingItemId = null;
    this.$('build-bar').classList.remove('open');
    this.$('hud-top').classList.remove('hidden');
    this.$('hud-bottom').classList.remove('hidden');
    this.sim.renumberSeats();
    persistCozySave(this.sim.save);
    this.updateHud();
  }

  public renderBuildBar(): void {
    this.$('build-comfort-pill').textContent =
      `✨ 舒適度 ${this.sim.getComfortScore()} · 🪙 ${this.sim.save.coins} · 佈置期間已暫停`;
    this.$('build-item-actions').style.display = this.diorama.selectedItemUid ? 'flex' : 'none';

    const strip = this.$('build-catalog-strip');
    strip.innerHTML = FURNITURE_CATALOG.map((f) => {
      const active = this.diorama.placingItemId === f.id;
      return `
        <button type="button" class="build-chip ${active ? 'active' : ''}" data-bitem="${f.id}">
          ${f.icon} ${f.name} (🪙${f.cost})
        </button>
      `;
    }).join('');

    strip.querySelectorAll<HTMLButtonElement>('[data-bitem]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.bitem!;
        this.diorama.placingItemId = this.diorama.placingItemId === id ? null : id;
        this.diorama.selectedItemUid = null;
        this.audio.playPop();
        this.renderBuildBar();
        if (this.diorama.placingItemId) {
          this.showToast(`👆 點擊地面任何空位放置【${FURNITURE_BY_ID[id]?.name}】！`);
        }
      };
    });
  }

  public handleBuildTileTap(gx: number, gy: number): void {
    const floor = this.sim.activeFloor;
    const occupied = this.sim.save.placedItems.some(
      (i) => i.floor === floor && i.gx === gx && i.gy === gy,
    );
    // Keep front counter clear on 1F
    if (floor === '1F' && gx <= 2 && gy <= 1) {
      this.showToast('⚠️ 櫃檯位置唔可以擺傢俬！');
      return;
    }

    if (this.diorama.placingItemId) {
      const def = FURNITURE_BY_ID[this.diorama.placingItemId];
      if (!def) return;
      if (this.sim.save.coins < def.cost) {
        this.audio.playError();
        this.showToast('🪙 金幣唔夠買呢件佈置！');
        return;
      }
      const targetGy = def.category === 'neon' ? 0 : gy;
      if (occupied && def.category !== 'neon') {
        this.showToast('呢格已經擺咗物件，請揀空位！');
        return;
      }
      this.sim.save.coins -= def.cost;
      const newUid = `p_${Date.now()}_${Math.floor(Math.random() * 999)}`;
      this.sim.save.placedItems.push({
        uid: newUid,
        itemId: def.id,
        floor,
        gx,
        gy: targetGy,
        rot: 0,
        colorIdx: 0,
      });
      this.sim.renumberSeats();
      this.diorama.placingItemId = null;
      this.diorama.selectedItemUid = newUid;
      this.audio.playSuccess();
      persistCozySave(this.sim.save);
      this.renderBuildBar();
      return;
    }

    if (this.diorama.selectedItemUid && !occupied) {
      const item = this.sim.save.placedItems.find((i) => i.uid === this.diorama.selectedItemUid);
      if (item) {
        item.gx = gx;
        item.gy = FURNITURE_BY_ID[item.itemId]?.category === 'neon' ? 0 : gy;
        this.sim.renumberSeats();
        this.audio.playPop();
        persistCozySave(this.sim.save);
      }
    }
  }

  // === MODALS: STAFF / REGULARS / STAMPS / 2F UNLOCK / RECEIPT ===
  private openCozyModal(title: string, html: string): void {
    this.$('cm-title').textContent = title;
    this.$('cm-body').innerHTML = html;
    this.$('cozy-modal').classList.add('open');
  }

  public showReceipt(r: ShiftReceipt): void {
    const html = `
      <div class="receipt-paper">
        <div style="text-align:center;font-size:16px;font-weight:900;margin-bottom:4px;">🏮 聯發士多 · 第 ${r.day} 晚收據</div>
        <div class="receipt-row"><span>🛎️ 招呼街坊入座</span><span>${r.guestsCheckedIn} 位</span></div>
        <div class="receipt-row"><span>🍜 親手現煮宵夜</span><span>${r.dishesCooked} 份</span></div>
        <div class="receipt-row"><span>🔧 吹塵保養設備</span><span>${r.machinesFixed} 次</span></div>
        <hr style="border:none;border-top:1.5px dashed #cbd5e1;" />
        <div class="receipt-row"><span>🪑 雅座收入</span><span style="color:#16a34a;">+${r.seatIncome}</span></div>
        <div class="receipt-row"><span>🍢 餐飲收入</span><span style="color:#16a34a;">+${r.foodIncome}</span></div>
        <div class="receipt-row"><span>💛 溫馨小費</span><span style="color:#d97706;">+${r.tipsIncome}</span></div>
        <div class="receipt-row"><span>🧑‍🍳 夥計津貼</span><span style="color:#e11d48;">-${r.staffWages}</span></div>
        <hr style="border:none;border-top:1.5px dashed #cbd5e1;" />
        <div class="receipt-row" style="font-size:16px;"><span>💰 今晚淨收入</span><span>${r.netTotal >= 0 ? '+' : ''}${r.netTotal} 幣</span></div>
        ${r.newMemberUps.length > 0 ? `<div style="margin-top:6px;color:#7c3aed;">${r.newMemberUps.join('<br/>')}</div>` : ''}
      </div>
      <button type="button" class="cb-btn mint" id="btn-next-night" style="width:100%;padding:12px;font-size:14px;">
        🌙 開始第 ${this.sim.save.day} 晚營業！
      </button>
    `;
    this.openCozyModal('🧾 清晨營業收據', html);
    this.$('cm-body').querySelector<HTMLButtonElement>('#btn-next-night')!.onclick = () => {
      this.$('cozy-modal').classList.remove('open');
      this.sim.startShift();
      this.updateHud();
    };
  }

  private openStaffModal(): void {
    const s = this.sim.save;
    const html = `
      <div class="cb-item-grid">
        ${COZY_STAFF.map((st) => {
          const hired = s.hiredStaff.includes(st.id);
          return `
            <div class="cb-card">
              <div style="display:flex;gap:10px;align-items:center;">
                <img src="${st.portraitUrl}" alt="${st.name}" style="width:52px;height:52px;border-radius:14px;object-fit:cover;" />
                <div>
                  <div style="font-weight:900;font-size:13.5px;">${st.name}</div>
                  <div style="font-size:11px;color:var(--ink-muted);font-weight:700;">${st.role}</div>
                </div>
              </div>
              <div style="font-size:11.5px;color:var(--ink-muted);line-height:1.45;">${st.desc}</div>
              <button type="button" class="cb-btn ${hired ? 'cream' : 'mint'}" data-hire="${st.id}" ${hired || s.coins < st.cost ? 'disabled' : ''}>
                ${hired ? '✓ 已加入團隊' : `聘請 (🪙 ${st.cost})`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
    this.openCozyModal('🧑‍🍳 招募溫馨夥計團隊', html);
    this.$('cm-body').querySelectorAll<HTMLButtonElement>('[data-hire]').forEach((b) => {
      b.onclick = () => {
        const st = COZY_STAFF.find((x) => x.id === b.dataset.hire);
        if (!st || s.hiredStaff.includes(st.id) || s.coins < st.cost) return;
        s.coins -= st.cost;
        s.hiredStaff.push(st.id);
        persistCozySave(s);
        this.audio.playSuccess();
        this.updateHud();
        this.openStaffModal();
      };
    });
  }

  private openRegularsModal(): void {
    const s = this.sim.save;
    const html = `
      <div class="cb-item-grid">
        ${COZY_REGULARS.map((reg) => {
          const v = s.regularVisits[reg.id] ?? 0;
          const t = getMemberTier(v);
          const story = reg.storyLines[Math.min(reg.storyLines.length - 1, Math.floor(v / 2))];
          return `
            <div class="cb-card">
              <div style="display:flex;gap:10px;align-items:center;">
                <img src="${reg.portraitUrl}" alt="${reg.name}" style="width:52px;height:52px;border-radius:14px;object-fit:cover;" />
                <div>
                  <div style="font-weight:900;font-size:14px;">${reg.name}</div>
                  <div style="font-size:11px;font-weight:900;padding:2px 8px;border-radius:999px;background:${t.color};display:inline-block;">${t.label} · ${v}次</div>
                </div>
              </div>
              <div style="font-size:11.5px;color:var(--ink-muted);line-height:1.45;">${story}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    this.openCozyModal('💳 有故事嘅香港常客會員卡', html);
  }

  private openStampsModal(): void {
    const html = `
      <div style="font-size:12px;font-weight:700;color:var(--ink-muted);">
        每日三件療癒小事，集章卡永不重置——錯過一日都唔會失去進度！
      </div>
      ${this.sim.save.stamps
        .map(
          (st) => `
          <div class="cb-card" style="flex-direction:row;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-weight:900;font-size:13.5px;">${st.claimed ? '💮' : '⭕'} ${st.label}</div>
              <div style="font-size:11.5px;color:var(--ink-muted);">進度：${st.progress} / ${st.target}</div>
            </div>
            <span class="cb-btn ${st.claimed ? 'mint' : 'gold'}" style="pointer-events:none;padding:5px 11px;">
              ${st.claimed ? '✓ 已領取' : `🪙 +${st.reward}`}
            </span>
          </div>`,
        )
        .join('')}
    `;
    this.openCozyModal('💮 每日集章卡', html);
  }

  private cycleRadio(): void {
    const order = ['lofi_night', 'hk_sunset', 'warm_morning', 'off'] as const;
    const labels: Record<(typeof order)[number], string> = {
      lofi_night: '📻 深夜 Lo-Fi',
      hk_sunset: '📻 夕陽懷舊',
      warm_morning: '📻 溫暖晨光',
      off: '🔇 靜音',
    };
    const idx = order.indexOf(this.sim.save.radio);
    const next = order[(idx + 1) % order.length];
    this.sim.save.radio = next;
    this.audio.unlock();
    this.audio.setEnabled(next !== 'off');
    this.$('btn-radio').textContent = labels[next];
    const tBtn = this.root.querySelector<HTMLButtonElement>('#btn-title-radio');
    if (tBtn) tBtn.textContent = `📻 聯發 FM：${labels[next].replace('📻 ', '')}`;
    persistCozySave(this.sim.save);
  }

  private wire(): void {
    this.$('btn-cozy-start').onclick = () => {
      this.audio.unlock();
      this.$('cozy-title').classList.add('hidden');
      this.$('hud-top').classList.remove('hidden');
      this.$('hud-bottom').classList.remove('hidden');
      this.$('floor-switch').classList.remove('hidden');
      this.sim.startShift();
      this.updateHud();
    };

    this.$('btn-title-radio').onclick = () => this.cycleRadio();
    this.$('btn-radio').onclick = () => this.cycleRadio();

    const resetBtn = this.root.querySelector<HTMLButtonElement>('#btn-title-reset');
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (!window.confirm('確定重置進度由第 1 晚重新開始？')) return;
        persistCozySave(makeDefaultCozySave());
        this.onRestart();
      };
    }

    this.$('btn-pause').onclick = () => {
      this.sim.paused = !this.sim.paused;
      this.audio.playPop();
      this.updateHud();
    };
    this.$('btn-stamps').onclick = () => this.openStampsModal();
    this.$('btn-regulars').onclick = () => this.openRegularsModal();
    this.$('btn-open-staff').onclick = () => this.openStaffModal();
    this.$('btn-open-build').onclick = () => this.enterBuildMode();
    this.$('btn-open-frontdesk').onclick = () => this.openFrontDesk();
    this.$('btn-open-kitchen').onclick = () => this.openKitchen();
    this.$('btn-open-endshift').onclick = () => this.sim.endShift();

    // 1F / 2F switcher
    this.$('btn-floor-1f').onclick = () => {
      this.sim.activeFloor = '1F';
      this.audio.playPop();
      this.updateHud();
    };
    this.$('btn-floor-2f').onclick = () => {
      if (!this.sim.save.unlocked2F) {
        const unlockCost = 420;
        const html = `
          <div style="font-size:13.5px;font-weight:700;line-height:1.6;">
            打通樓上閣樓，開放 <strong>2F 懷舊電玩＆雙人情侶雅座</strong>！內含免費送贈嘅雙人軟綿情侶座、2 部 RGB 懷舊街機、霓虹手掣燈同大螢幕 LIVE 直播區！
          </div>
          <button type="button" class="cb-btn mint" id="btn-unlock-2f" style="width:100%;padding:12px;" ${this.sim.save.coins < unlockCost ? 'disabled' : ''}>
            🏗️ 擴建 2F 閣樓雅座 (🪙 ${unlockCost})
          </button>
        `;
        this.openCozyModal('🏗️ 擴建 2F 懷舊閣樓', html);
        this.$('cm-body').querySelector<HTMLButtonElement>('#btn-unlock-2f')!.onclick = () => {
          if (this.sim.save.coins < unlockCost) return;
          this.sim.save.coins -= unlockCost;
          this.sim.save.unlocked2F = true;
          this.sim.activeFloor = '2F';
          this.sim.renumberSeats();
          persistCozySave(this.sim.save);
          this.audio.playSuccess();
          this.$('cozy-modal').classList.remove('open');
          this.showToast('🎉 成功擴建 2F 懷舊閣樓雅座！');
          this.updateHud();
        };
        return;
      }
      this.sim.activeFloor = '2F';
      this.audio.playPop();
      this.updateHud();
    };

    // Sub-view back/switch buttons
    this.$('btn-fd-back').onclick = () => this.$('view-frontdesk').classList.remove('open');
    this.$('btn-fd-tokitchen').onclick = () => this.openKitchen();
    this.$('btn-kit-back').onclick = () => this.$('view-kitchen').classList.remove('open');
    this.$('btn-kit-tofd').onclick = () => this.openFrontDesk();
    this.$('btn-maint-back').onclick = () => this.$('view-maint').classList.remove('open');
    this.$('btn-cm-close').onclick = () => this.$('cozy-modal').classList.remove('open');

    // Build mode controls
    this.$('btn-build-done').onclick = () => this.exitBuildMode();
    this.$('btn-build-floor').onclick = () => {
      const list = ['honey_wood', 'pastel_cream', 'hk_mosaic'] as const;
      const i = list.indexOf(this.sim.save.floorTheme);
      this.sim.save.floorTheme = list[(i + 1) % list.length];
      this.audio.playPop();
      persistCozySave(this.sim.save);
    };
    this.$('btn-build-wall').onclick = () => {
      const list = ['cocoa_wood', 'lavender_pastel', 'retro_mint'] as const;
      const i = list.indexOf(this.sim.save.wallTheme);
      this.sim.save.wallTheme = list[(i + 1) % list.length];
      this.audio.playPop();
      persistCozySave(this.sim.save);
    };
    this.$('btn-b-color').onclick = () => {
      const item = this.sim.save.placedItems.find((i) => i.uid === this.diorama.selectedItemUid);
      if (!item) return;
      const def = FURNITURE_BY_ID[item.itemId];
      if (!def) return;
      item.colorIdx = (item.colorIdx + 1) % def.colors.length;
      this.audio.playPop();
      persistCozySave(this.sim.save);
    };
    this.$('btn-b-sell').onclick = () => {
      const idx = this.sim.save.placedItems.findIndex((i) => i.uid === this.diorama.selectedItemUid);
      if (idx < 0) return;
      const item = this.sim.save.placedItems[idx];
      const refund = Math.round((FURNITURE_BY_ID[item.itemId]?.cost ?? 80) * 0.7);
      this.sim.save.placedItems.splice(idx, 1);
      this.sim.save.coins += refund;
      this.diorama.selectedItemUid = null;
      this.sim.renumberSeats();
      this.audio.playCoin();
      persistCozySave(this.sim.save);
      this.renderBuildBar();
    };
  }
}
