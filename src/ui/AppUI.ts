import {
  DECOR_CATALOG,
  PRODUCT_BY_ID,
  PRODUCTS,
  STAFF_BY_ID,
  STAFF_ROSTER,
  WEEKDAYS_HK,
} from '../data/catalog';
import { COLLECTIBLES } from '../data/collectibles';
import type { DaySummary, SkuCategory } from '../data/types';
import type { ShopAudioEngine } from '../systems/audio';
import { makeDefaultSave, persistSaveData, type TycoonSimulation } from '../systems/simulation';

type MgmtTab = 'menu' | 'staff' | 'decor' | 'ledger' | 'collectibles';
type LiveTab = 'staff' | 'customers' | 'stock' | 'log';

export class AppUI {
  private root: HTMLElement;
  private sim: TycoonSimulation;
  private audio: ShopAudioEngine;
  private onRestart: () => void;

  private activeMgmtTab: MgmtTab = 'menu';
  private activeMenuCat: SkuCategory | 'all' = 'all';
  private activeLiveTab: LiveTab = 'staff';
  private liveOpen = false;
  private cookRafId = 0;

  constructor(
    root: HTMLElement,
    sim: TycoonSimulation,
    audio: ShopAudioEngine,
    onRestart: () => void,
  ) {
    this.root = root;
    this.sim = sim;
    this.audio = audio;
    this.onRestart = onRestart;
    this.mountShell();
    this.wireEvents();
  }

  private $<T extends HTMLElement>(id: string): T {
    return this.root.querySelector(`#${id}`) as T;
  }

  private mountShell(): void {
    const hasSave = this.sim.save.day > 1 || this.sim.save.totalServed > 0;
    this.root.innerHTML = `
      <div id="game-stage">
        <canvas id="iso-canvas"></canvas>
      </div>

      <!-- TITLE OVERLAY OVER LIVE HONG KONG STREET -->
      <div id="title-overlay">
        <div class="title-logo">聯發士多</div>
        <div class="title-sub">
          你就是老闆！入懷舊貨、定價、請夥計、親手煮秘製咖喱魚蛋，由街角小士多做到全港三星名店！
        </div>
        <div class="w95-win title-menu-box">
          <div class="w95-titlebar">
            <span>🏮 主選單 · v5.0 懷舊經營版</span>
            <span>_ □ ×</span>
          </div>
          <div class="title-menu-body">
            <button type="button" class="w95-btn navy" id="btn-title-play">
              ▶ ${hasSave ? `繼續營業（第 ${this.sim.save.day} 日）` : '開新士多・正式開張！'}
            </button>
            <button type="button" class="w95-btn" id="btn-title-help">▶ 玩法與操作說明</button>
            <button type="button" class="w95-btn" id="btn-title-audio">▶ 背景音樂：開啟</button>
            ${hasSave ? '<button type="button" class="w95-btn crimson" id="btn-title-reset">▶ 重置進度由第1日開始</button>' : ''}
          </div>
        </div>
      </div>

      <!-- TOP STATUS HUD -->
      <div id="hud-top" class="hidden">
        <div class="hud-date-box">
          <div style="font-size:22px;">📅</div>
          <div>
            <div class="hud-day-big" id="hud-day-num">第1日</div>
            <div class="hud-day-meta" id="hud-day-meta">星期一 09:00 · ☀️ 營業中</div>
          </div>
        </div>
        <div class="hud-wallet-box">
          <div class="wallet-cash-row">
            <span class="cash-coin-badge">$</span>
            <span id="hud-cash">680</span>
          </div>
          <div class="wallet-sub-row">
            <span id="hud-stars" style="color:#d97706;">☆☆☆</span>
            <span id="hud-sat">😊 88%</span>
          </div>
        </div>
      </div>

      <!-- DRAG-TO-ASSIGN PAUSE BANNER -->
      <div id="drag-banner">⏸️ 時間已暫停 — 把夥計拖到金黃色工作方塊上放手！</div>

      <!-- RIGHT COLLAPSIBLE "◀ 實時" LIVE PANEL -->
      <button type="button" class="w95-btn navy hidden" id="live-tab-btn">◀ 實時</button>
      <div class="w95-win" id="live-panel">
        <div class="w95-titlebar">
          <span>📊 實時店舖監控</span>
          <button type="button" class="w95-close" id="btn-close-live">▶</button>
        </div>
        <div class="live-tabs" id="live-tabs">
          <button type="button" class="live-tab active" data-ltab="staff">🧑‍🍳 夥計</button>
          <button type="button" class="live-tab" data-ltab="customers">👥 街坊</button>
          <button type="button" class="live-tab" data-ltab="stock">📦 庫存</button>
          <button type="button" class="live-tab" data-ltab="log">📋 記錄</button>
        </div>
        <div class="live-body" id="live-body"></div>
      </div>

      <!-- BOTTOM ACTION BAR -->
      <div id="hud-bottom" class="hidden">
        <div class="bottom-left">
          <button type="button" class="w95-btn navy menu-btn-big" id="btn-open-menu">
            📋 選單
            <span class="red-dot-badge" id="menu-alert-dot">0</span>
          </button>
          <button type="button" class="w95-btn gold" id="btn-quick-cook" style="padding:9px 12px;">🍢 研究魚蛋</button>
          <button type="button" class="w95-btn" id="btn-lay-paper" style="display:none;padding:9px 11px;">📰 鋪報紙</button>
        </div>

        <div id="dialogue-strip">
          <img class="dlg-portrait" id="dlg-img" alt="角色頭像" />
          <div style="min-width:0;flex:1;">
            <div class="dlg-speaker" id="dlg-speaker">店長・阿明</div>
            <div class="dlg-text" id="dlg-text"></div>
          </div>
          <button type="button" class="w95-close" id="btn-close-dlg">×</button>
        </div>

        <div class="bottom-right">
          <button type="button" class="w95-btn orange" id="btn-pause" style="padding:9px 13px;">||</button>
          <button type="button" class="w95-btn navy" id="btn-speed" style="padding:9px 12px;">▶ x1</button>
          <button type="button" class="w95-btn crimson" id="btn-close-shop" style="padding:9px 13px;">🔒 落閘</button>
        </div>
      </div>

      <!-- WIN95 MULTI-TAB MANAGEMENT MODAL -->
      <div class="modal-backdrop" id="mgmt-modal">
        <div class="w95-win mgmt-window">
          <div class="w95-titlebar">
            <span>🏮 聯發士多・店舖管理</span>
            <button type="button" class="w95-close" id="btn-close-mgmt">×</button>
          </div>
          <div class="mgmt-tabs" id="mgmt-tabs">
            <button type="button" class="mgmt-tab active" data-mtab="menu">🍜 貨品・定價</button>
            <button type="button" class="mgmt-tab" data-mtab="staff">🧑‍🍳 夥計・招聘</button>
            <button type="button" class="mgmt-tab" data-mtab="decor">🪑 裝修・設備</button>
            <button type="button" class="mgmt-tab" data-mtab="ledger">📒 賒數簿</button>
            <button type="button" class="mgmt-tab" data-mtab="collectibles">🎁 懷舊圖鑑</button>
          </div>
          <div class="mgmt-body" id="mgmt-body"></div>
          <div class="mgmt-footer">
            <span style="font-size:12.5px;font-weight:900;" id="mgmt-footer-cash">現金：$680</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="w95-btn gold" id="btn-restock-all">⚡ 一鍵補齊低庫存</button>
              <button type="button" class="w95-btn navy" id="btn-done-mgmt">確定返回</button>
            </div>
          </div>
        </div>
      </div>

      <!-- HANDS-ON COOKING RESEARCH MODAL (親手研究秘製咖喱魚蛋／燒賣!) -->
      <div class="modal-backdrop" id="cook-modal">
        <div class="w95-win" style="width:min(440px, 94vw);">
          <div class="w95-titlebar">
            <span>🍢 親手研究招牌熱食（提升星級評分！）</span>
            <button type="button" class="w95-close" id="btn-close-cook">×</button>
          </div>
          <div style="padding:14px;display:flex;flex-direction:column;gap:11px;text-align:center;" id="cook-body"></div>
        </div>
      </div>

      <!-- DAY-END SETTLEMENT MODAL -->
      <div class="modal-backdrop" id="day-end-modal">
        <div class="w95-win" style="width:min(480px, 94vw);">
          <div class="w95-titlebar">
            <span id="day-end-head">📊 每日營業結算單</span>
          </div>
          <div style="padding:14px;display:flex;flex-direction:column;gap:10px;">
            <div class="summary-grid" id="day-end-grid"></div>
            <div id="day-end-note" style="font-size:12px;font-weight:800;background:#fef3c7;border:1.5px solid var(--ink);padding:8px;line-height:1.45;"></div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="w95-btn" id="btn-day-mgmt" style="flex:1;">📋 先補貨／裝修</button>
              <button type="button" class="w95-btn emerald" id="btn-day-next" style="flex:1.2;">☀️ 開啟下一日營業！</button>
            </div>
          </div>
        </div>
      </div>

      <!-- HELP MODAL -->
      <div class="modal-backdrop" id="help-modal">
        <div class="w95-win" style="width:min(460px, 94vw);">
          <div class="w95-titlebar">
            <span>📖 聯發士多・玩法說明</span>
            <button type="button" class="w95-close" id="btn-close-help">×</button>
          </div>
          <div style="padding:14px;display:flex;flex-direction:column;gap:8px;font-size:12.5px;line-height:1.55;font-weight:700;">
            <div>👉 <strong>按住夥計拖去黃色方塊</strong>：拖動期間時間自動暫停，放手即優先指派「收銀／煮魚蛋／清枱／清潔／補貨」！</div>
            <div>🍢 <strong>親手研究招牌魚蛋</strong>：點熱食車或底部「研究魚蛋」，睇準綠色黃金火候撈起，升到 5★ 每單額外賺貼士！</div>
            <div>🐱 <strong>店內互動彩蛋</strong>：點紅膠凳上嘅肥橘貓「波仔」拎 2 小時招財 Buff；點紅色空樽箱回收玻璃樽賺按金＋批發回贈！</div>
            <div>⭐ <strong>衝上全港三星士多</strong>：保持高滿意度、裝修添置懷舊擺設、應對八號風球同秘密食評家，解鎖「雞蛋仔」同三星榮譽！</div>
            <button type="button" class="w95-btn navy" id="btn-ok-help" style="margin-top:4px;">明白，即刻開舖！</button>
          </div>
        </div>
      </div>
    `;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.$<HTMLCanvasElement>('iso-canvas');
  }

  public showDialogue(speaker: string, portrait: string, text: string): void {
    this.$<HTMLImageElement>('dlg-img').src = portrait;
    this.$('dlg-speaker').textContent = speaker;
    this.$('dlg-text').textContent = text;
    this.$('dialogue-strip').classList.add('visible');
  }

  public setDragBanner(staffName: string | null): void {
    const el = this.$('drag-banner');
    if (staffName) {
      el.textContent = `⏸️ 時間已暫停 — 把【${staffName}】拖到金黃色工作方塊上放手！`;
      el.classList.add('visible');
    } else {
      el.classList.remove('visible');
    }
  }

  public updateHud(): void {
    const s = this.sim.save;
    const wd = WEEKDAYS_HK[s.weekday % 7];
    const wTag =
      this.sim.weather === 'typhoon'
        ? '🌀 八號風球(1.5x)'
        : this.sim.weather === 'rain'
          ? '🌧️ 落雨'
          : '☀️ 營業中';

    this.$('hud-day-num').textContent = `第${s.day}日`;
    this.$('hud-day-meta').textContent = `${s.month}月 ${wd} ${this.sim.formatClock()} · ${wTag}`;
    this.$('hud-cash').textContent = s.cash.toLocaleString();
    this.$('hud-stars').textContent = '★'.repeat(s.stars) + '☆'.repeat(3 - s.stars);
    const sat = Math.round(s.satisfaction);
    this.$('hud-sat').textContent = `${sat >= 80 ? '😊' : sat >= 60 ? '🙂' : '😟'} ${sat}%`;

    // Low-stock / credit alert dot on Menu button
    const lowCount = PRODUCTS.filter((p) => s.menu[p.id]?.enabled && s.menu[p.id].stock <= 2).length;
    const dueCredits = s.creditLedger.filter((c) => !c.repaid && c.dueDay <= s.day).length;
    const alerts = lowCount + dueCredits;
    const dot = this.$('menu-alert-dot');
    dot.textContent = String(alerts);
    dot.classList.toggle('show', alerts > 0);

    // Rain newspaper mat button
    this.$('btn-lay-paper').style.display =
      this.sim.weather !== 'clear' && !this.sim.newspaperLaid ? 'inline-flex' : 'none';

    // Pause / Speed visual sync
    this.$('btn-pause').textContent = this.sim.speed === 0 ? '▶' : '||';
    this.$('btn-speed').textContent = this.sim.speed === 2 ? '▶▶ x2' : '▶ x1';

    if (this.liveOpen) this.renderLivePanel();
  }

  public showDaySummary(summary: DaySummary): void {
    this.$('day-end-head').textContent = `📊 第 ${summary.day} 日收舖結算單 ${summary.earlyClosed ? '(提前落閘)' : '(準時收舖)'}`;
    this.$('day-end-grid').innerHTML = `
      <div class="summary-cell"><span>👥 招待街坊</span><span>${summary.served} 人</span></div>
      <div class="summary-cell"><span>😅 流失客人</span><span>${summary.missed} 人</span></div>
      <div class="summary-cell"><span>💰 今日營業額</span><span style="color:#16a34a;">+$${summary.revenue}</span></div>
      <div class="summary-cell"><span>🧑‍🍳 夥計日薪</span><span style="color:#c81e1e;">-$${summary.wages}</span></div>
      <div class="summary-cell"><span>🏠 舊區舖租</span><span style="color:#c81e1e;">-$${summary.rent}</span></div>
      <div class="summary-cell"><span>📈 今日淨利潤</span><span>${summary.net >= 0 ? '+' : ''}$${summary.net}</span></div>
      <div class="summary-cell"><span>😊 街坊滿意度</span><span>${summary.satisfaction}%</span></div>
      <div class="summary-cell"><span>⭐ 士多星級</span><span>${'★'.repeat(summary.stars)}${'☆'.repeat(3 - summary.stars)}</span></div>
    `;
    const nextGoal =
      summary.stars === 0
        ? `升 1★ 目標：累積招待 10 位街坊（現 ${this.sim.save.totalServed}/10）並保持滿意度 78% 以上！`
        : summary.stars === 1
          ? `升 2★ 目標：累積招待 28 位街坊＋裝修環境分 45 以上（現 ${this.sim.getAppealScore()}）！`
          : summary.stars === 2
            ? `升 3★ 目標：累積招待 55 位街坊＋裝修環境分 70 以上（現 ${this.sim.getAppealScore()}）！`
            : '👑 恭喜！你已榮登全港三星傳奇士多王！';
    this.$('day-end-note').innerHTML =
      `${summary.criticNote ? `<div>${summary.criticNote}</div>` : ''}<div>🎯 ${nextGoal}</div>`;
    this.$('day-end-modal').classList.add('open');
  }

  public openCookingResearch(): void {
    const modal = this.$('cook-modal');
    const body = this.$('cook-body');
    const targetId = this.sim.save.menu['curry_fishball'].rating <= this.sim.save.menu['fish_siumai'].rating
      ? 'curry_fishball'
      : 'fish_siumai';
    const sku = PRODUCT_BY_ID[targetId];
    const m = this.sim.save.menu[targetId];

    let needle = 12;
    let dir = 1;
    let done = false;
    const sweetStart = 42;
    const sweetEnd = 68;

    body.innerHTML = `
      <div style="font-size:13px;font-weight:900;">正在研究：${sku.icon} ${sku.name}（現評分 ★ ${m.rating.toFixed(1)}）</div>
      <div style="font-size:44px;">${sku.icon}🔥</div>
      <div class="heat-track">
        <div class="heat-zone" style="left:${sweetStart}%;width:${sweetEnd - sweetStart}%;"></div>
        <div class="heat-needle" id="cook-needle" style="left:12%;"></div>
      </div>
      <div style="font-size:11.5px;font-weight:800;color:var(--ink-soft);">
        睇準指針行入中間綠色「彈牙黃金區」即刻撳落去撈起淋秘製醬汁！
      </div>
      <button type="button" class="w95-btn gold" id="btn-cook-hit" style="padding:10px;font-size:14px;">
        ${sku.icon} 撈起淋甜豉油辣油！
      </button>
    `;
    modal.classList.add('open');

    const needleEl = body.querySelector<HTMLElement>('#cook-needle')!;
    let last = performance.now();
    const tick = (now: number) => {
      if (done) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      needle += dir * dt * 92;
      if (needle >= 96) {
        needle = 96;
        dir = -1;
      } else if (needle <= 4) {
        needle = 4;
        dir = 1;
      }
      needleEl.style.left = `${needle.toFixed(1)}%`;
      this.cookRafId = requestAnimationFrame(tick);
    };
    this.cookRafId = requestAnimationFrame(tick);

    body.querySelector<HTMLButtonElement>('#btn-cook-hit')!.onclick = () => {
      done = true;
      cancelAnimationFrame(this.cookRafId);
      const perfect = needle >= sweetStart && needle <= sweetEnd;
      const gain = perfect ? 0.5 : 0.15;
      m.rating = Math.min(5.0, Math.round((m.rating + gain) * 10) / 10);
      m.stock += 2;
      persistSaveData(this.sim.save);
      if (perfect) {
        this.audio.playSuccess();
        this.showDialogue('店長・阿明', STAFF_BY_ID['boss_ming'].portraitUrl, `「神級火候！${sku.name} 評分升到 ★${m.rating.toFixed(1)}，免費加多 2 份熱食庫存！」`);
      } else {
        this.audio.playSizzle();
        this.showDialogue('店長・阿明', STAFF_BY_ID['boss_ming'].portraitUrl, `「唔錯！${sku.name} 評分升到 ★${m.rating.toFixed(1)}，下次對準綠色區加分仲多！」`);
      }
      modal.classList.remove('open');
      this.updateHud();
    };
  }

  private renderLivePanel(): void {
    const body = this.$('live-body');
    const s = this.sim.save;

    if (this.activeLiveTab === 'staff') {
      const counts = {
        pay: this.sim.customers.filter((c) => c.state === 'paying').length,
        hot: this.sim.customers.filter((c) => c.state === 'ordering_hot').length,
        dirty: this.sim.seats.filter((seat) => seat.dirty).length + this.sim.messes.length,
      };
      body.innerHTML = `
        <div class="live-row" style="background:#fef3c7;font-weight:900;">
          <span>💰 待收銀 ${counts.pay}</span>
          <span>🍢 待煮 ${counts.hot}</span>
          <span>🧹 待清 ${counts.dirty}</span>
        </div>
        ${this.sim.staff
          .map(
            (st) => `
          <div class="live-row">
            <img class="live-avatar" src="${st.def.portraitUrl}" alt="${st.def.name}" />
            <div style="flex:1;min-width:0;">
              <div style="font-weight:900;">${st.def.name}</div>
              <div style="color:var(--ink-soft);font-weight:700;">${st.statusLabel}</div>
            </div>
            <span style="font-weight:900;color:${st.state === 'idle' ? '#16a34a' : '#1d3a6d'};">
              ${st.state === 'idle' ? '空閒' : '工作中'}
            </span>
          </div>`,
          )
          .join('')}
        <div style="font-size:11px;color:var(--ink-soft);font-weight:700;padding:2px;">
          💡 提示：直接喺地圖上按住任何夥計拖去黃色工作格，拖動期間時間會暫停！
        </div>
      `;
    } else if (this.activeLiveTab === 'customers') {
      if (this.sim.customers.length === 0) {
        body.innerHTML = `<div class="live-row">暫時未有街坊入店，好快就有客行過嚟！</div>`;
        return;
      }
      body.innerHTML = this.sim.customers
        .map((c) => {
          const sku = PRODUCT_BY_ID[c.wantedSkuId];
          return `
            <div class="live-row">
              <img class="live-avatar" src="${c.portraitUrl}" alt="${c.name}" />
              <div style="flex:1;min-width:0;">
                <div style="font-weight:900;">${c.name}</div>
                <div style="color:var(--ink-soft);font-weight:700;">想買：${sku?.icon} ${sku?.shortName}</div>
              </div>
              <span style="font-weight:900;color:${c.waitTime > 15 ? '#c81e1e' : '#1d3a6d'};">
                ${c.state === 'paying' || c.state === 'ordering_hot' ? `已等 ${Math.round(c.waitTime)}s` : c.bubbleText}
              </span>
            </div>
          `;
        })
        .join('');
    } else if (this.activeLiveTab === 'stock') {
      body.innerHTML = PRODUCTS.filter((p) => s.menu[p.id]?.enabled)
        .map((p) => {
          const m = s.menu[p.id];
          return `
            <div class="live-row">
              <span style="font-weight:900;">${p.icon} ${p.shortName}</span>
              <span style="font-weight:900;color:${m.stock <= 2 ? '#c81e1e' : '#16a34a'};">存 ${m.stock}｜售 ${m.soldToday}</span>
              <button type="button" class="w95-btn gold" data-qrestock="${p.id}" style="padding:3px 7px;font-size:11px;">+5 ($${p.baseCost * 5})</button>
            </div>
          `;
        })
        .join('');
      body.querySelectorAll<HTMLButtonElement>('[data-qrestock]').forEach((b) => {
        b.onclick = () => this.quickRestock(b.dataset.qrestock!, 5);
      });
    } else {
      body.innerHTML =
        this.sim.logs.length === 0
          ? `<div class="live-row">暫未有今日營業記錄。</div>`
          : this.sim.logs
              .map(
                (l) => `
              <div class="live-row" style="align-items:flex-start;">
                <span style="font-weight:900;color:var(--navy);flex-shrink:0;">${l.time}</span>
                <span style="flex:1;font-weight:700;">${l.icon} ${l.text}</span>
              </div>`,
              )
              .join('');
    }
  }

  private quickRestock(skuId: string, qty: number): void {
    const p = PRODUCT_BY_ID[skuId];
    const m = this.sim.save.menu[skuId];
    if (!p || !m) return;
    const raw = p.baseCost * qty;
    const credUsed = Math.min(this.sim.save.wholesaleCredit, raw);
    const cost = raw - credUsed;
    if (this.sim.save.cash < cost) {
      this.audio.playError();
      return;
    }
    this.sim.save.cash -= cost;
    this.sim.save.wholesaleCredit -= credUsed;
    m.stock += qty;
    persistSaveData(this.sim.save);
    this.audio.playPop();
    this.updateHud();
    if (this.$('mgmt-modal').classList.contains('open')) this.renderMgmtBody();
  }

  public openMgmtModal(tab: MgmtTab = 'menu'): void {
    this.activeMgmtTab = tab;
    this.$('mgmt-tabs')
      .querySelectorAll<HTMLButtonElement>('.mgmt-tab')
      .forEach((b) => b.classList.toggle('active', b.dataset.mtab === tab));
    this.renderMgmtBody();
    this.$('mgmt-modal').classList.add('open');
  }

  private renderMgmtBody(): void {
    const body = this.$('mgmt-body');
    const s = this.sim.save;
    this.$('mgmt-footer-cash').textContent =
      `現金：$${s.cash.toLocaleString()}${s.wholesaleCredit > 0 ? `｜🍾 退樽批發回贈：$${s.wholesaleCredit}` : ''}`;
    this.$('btn-restock-all').style.display = this.activeMgmtTab === 'menu' ? 'inline-flex' : 'none';

    if (this.activeMgmtTab === 'menu') {
      const cats: Array<[SkuCategory | 'all', string]> = [
        ['all', '全部貨品'],
        ['drink', '❄️ 凍飲類'],
        ['hotfood', '🍢 熱食小食'],
        ['snack', '🍜 懷舊零食'],
        ['icecream', '🍨 雪糕'],
      ];
      const filtered = PRODUCTS.filter((p) => this.activeMenuCat === 'all' || p.category === this.activeMenuCat);
      body.innerHTML = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${cats
            .map(
              ([cid, label]) =>
                `<button type="button" class="w95-btn ${this.activeMenuCat === cid ? 'navy' : ''}" data-mcat="${cid}">${label}</button>`,
            )
            .join('')}
        </div>
        <div class="sku-grid">
          ${filtered
            .map((p) => {
              const m = s.menu[p.id];
              const locked = s.stars < p.unlockStars;
              return `
                <div class="sku-card ${locked ? 'locked' : ''}">
                  <div class="sku-head">
                    <span class="sku-name">${p.icon} ${p.name}</span>
                    <span style="font-size:11px;font-weight:900;color:#d97706;">★ ${m.rating.toFixed(1)}</span>
                  </div>
                  <div class="sku-tags">
                    ${p.tags.map((t) => `<span class="sku-tag">${t}</span>`).join('')}
                    <span class="sku-tag" style="background:${m.stock <= 2 ? '#fecdd3' : '#dcfce7'};">存貨 ${m.stock}</span>
                  </div>
                  <div style="font-size:11px;font-weight:700;color:var(--ink-soft);">${p.desc}</div>
                  ${
                    locked
                      ? `<div style="font-weight:900;font-size:11.5px;color:#b91c1c;">🔒 需要 ${p.unlockStars}★ 解鎖</div>`
                      : `
                    <div class="sku-controls">
                      <div style="display:flex;align-items:center;gap:4px;font-size:12px;font-weight:900;">
                        <span>售價 $${m.price}</span>
                        <button type="button" class="w95-btn" data-pdec="${p.id}" style="padding:2px 6px;">-</button>
                        <button type="button" class="w95-btn" data-pinc="${p.id}" style="padding:2px 6px;">+</button>
                      </div>
                      <button type="button" class="w95-btn gold" data-buy5="${p.id}" style="padding:3px 8px;font-size:11px;">+5 補貨 ($${p.baseCost * 5})</button>
                    </div>`
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-mcat]').forEach((b) => {
        b.onclick = () => {
          this.activeMenuCat = b.dataset.mcat as SkuCategory | 'all';
          this.renderMgmtBody();
        };
      });
      body.querySelectorAll<HTMLButtonElement>('[data-pdec]').forEach((b) => {
        b.onclick = () => {
          const p = PRODUCT_BY_ID[b.dataset.pdec!];
          const m = s.menu[p.id];
          m.price = Math.max(p.minPrice, m.price - 1);
          persistSaveData(s);
          this.audio.playPop();
          this.renderMgmtBody();
        };
      });
      body.querySelectorAll<HTMLButtonElement>('[data-pinc]').forEach((b) => {
        b.onclick = () => {
          const p = PRODUCT_BY_ID[b.dataset.pinc!];
          const m = s.menu[p.id];
          m.price = Math.min(p.maxPrice, m.price + 1);
          persistSaveData(s);
          this.audio.playPop();
          this.renderMgmtBody();
        };
      });
      body.querySelectorAll<HTMLButtonElement>('[data-buy5]').forEach((b) => {
        b.onclick = () => this.quickRestock(b.dataset.buy5!, 5);
      });
    } else if (this.activeMgmtTab === 'staff') {
      body.innerHTML = `
        <div class="staff-grid">
          ${STAFF_ROSTER.map((st) => {
            const hired = s.hiredStaffIds.includes(st.id);
            return `
              <div class="staff-card">
                <img src="${st.portraitUrl}" alt="${st.name}" />
                <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${st.name}</strong>
                    <span class="sku-tag">${st.role}</span>
                  </div>
                  <div style="font-size:11px;font-weight:800;color:var(--navy);">
                    速度 ${Math.round(st.speed * 25)}｜效率 ${Math.round(st.skill * 70)}｜人緣 ${Math.round(st.charm * 70)}｜日薪 $${st.wage}
                  </div>
                  <div style="font-size:11px;color:var(--ink-soft);font-weight:700;">${st.quote}</div>
                  <button type="button" class="w95-btn ${hired ? '' : 'emerald'}" data-hire="${st.id}" ${hired || s.cash < st.hireCost ? 'disabled' : ''}>
                    ${hired ? '✅ 已聘用（上班中）' : `聘請入隊 ($${st.hireCost})`}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-hire]').forEach((b) => {
        b.onclick = () => {
          const id = b.dataset.hire!;
          const st = STAFF_BY_ID[id];
          if (!st || s.hiredStaffIds.includes(id) || s.cash < st.hireCost) return;
          s.cash -= st.hireCost;
          s.hiredStaffIds.push(id);
          this.sim.syncStaffEntities();
          persistSaveData(s);
          this.audio.playSuccess();
          this.showDialogue(st.name, st.portraitUrl, st.quote);
          this.updateHud();
          this.renderMgmtBody();
        };
      });
    } else if (this.activeMgmtTab === 'decor') {
      body.innerHTML = `
        <div style="font-size:12px;font-weight:900;background:#fef3c7;border:1.5px solid var(--ink);padding:7px 10px;">
          🏠 目前店舖懷舊環境評分：<strong>${this.sim.getAppealScore()} 分</strong>（影響食評家評分同 2★／3★ 升星條件！）
        </div>
        <div class="sku-grid">
          ${DECOR_CATALOG.map((d) => {
            const owned = s.ownedDecor.includes(d.id);
            const activeFloor = d.category === 'floor' && s.floorStyle === d.floorStyle;
            return `
              <div class="sku-card">
                <div class="sku-head">
                  <span class="sku-name">${d.icon} ${d.name}</span>
                  <span class="sku-tag">+${d.appealBonus}環境</span>
                </div>
                <div style="font-size:11px;font-weight:700;color:var(--ink-soft);flex:1;">${d.desc}</div>
                <button type="button" class="w95-btn ${activeFloor ? '' : owned ? 'navy' : 'emerald'}" data-decor="${d.id}" ${activeFloor || (!owned && s.cash < d.cost) ? 'disabled' : ''}>
                  ${activeFloor ? '✅ 使用中' : owned && d.category === 'floor' ? '套用此地板' : owned ? '✅ 已安裝' : `購買安裝 ($${d.cost})`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-decor]').forEach((b) => {
        b.onclick = () => {
          const d = DECOR_CATALOG.find((x) => x.id === b.dataset.decor);
          if (!d) return;
          const owned = s.ownedDecor.includes(d.id);
          if (!owned) {
            if (s.cash < d.cost) return;
            s.cash -= d.cost;
            s.ownedDecor.push(d.id);
          }
          if (d.floorStyle) s.floorStyle = d.floorStyle;
          if (d.id === 'extra_booth') this.sim.initSeats();
          persistSaveData(s);
          this.audio.playSuccess();
          this.updateHud();
          this.renderMgmtBody();
        };
      });
    } else if (this.activeMgmtTab === 'ledger') {
      if (s.creditLedger.length === 0) {
        body.innerHTML = `<div class="live-row">暫未有街坊賒數記錄。老常客幫襯時有機會問你寫數，聽日會連 25% 利是還返俾你！</div>`;
        return;
      }
      body.innerHTML = s.creditLedger
        .slice(0, 16)
        .map((e) => {
          const canCollect = !e.repaid && s.day >= e.dueDay;
          return `
            <div class="live-row">
              <div>
                <strong>${e.customerName} · $${e.amount}</strong>
                <div style="font-size:11px;color:var(--ink-soft);">第${e.dayIssued}日記數：${e.item}</div>
              </div>
              ${
                e.repaid
                  ? `<span class="sku-tag" style="background:#dcfce7;">✅ 已清數</span>`
                  : canCollect
                    ? `<button type="button" class="w95-btn emerald" data-collect="${e.id}">📞 收數 (+$${Math.round(e.amount * 1.25)})</button>`
                    : `<span class="sku-tag">第${e.dueDay}日到期</span>`
              }
            </div>
          `;
        })
        .join('');
      body.querySelectorAll<HTMLButtonElement>('[data-collect]').forEach((b) => {
        b.onclick = () => {
          const entry = s.creditLedger.find((x) => x.id === b.dataset.collect && !x.repaid);
          if (!entry) return;
          entry.repaid = true;
          const total = Math.round(entry.amount * 1.25);
          s.cash += total;
          this.sim.revenueToday += total;
          persistSaveData(s);
          this.audio.playCoin();
          this.updateHud();
          this.renderMgmtBody();
        };
      });
    } else {
      body.innerHTML = `
        <div style="font-size:12px;font-weight:900;background:#fef3c7;border:1.5px solid var(--ink);padding:7px 10px;">
          🎁 已收集懷舊香港珍藏：<strong>${s.unlockedCollectibles.length} / ${COLLECTIBLES.length}</strong>（營業招待街坊、摸肥橘貓「波仔」、打風開舖解鎖！）
        </div>
        <div class="sku-grid">
          ${COLLECTIBLES.map((c) => {
            const owned = s.unlockedCollectibles.includes(c.id);
            return `
              <div class="sku-card ${owned ? '' : 'locked'}" style="text-align:center;">
                <div style="font-size:28px;">${owned ? c.icon : '❓'}</div>
                <div class="sku-name">${owned ? c.name : '未解鎖珍藏'}</div>
                <div class="sku-tag" style="margin:0 auto;">${owned ? c.perkLabel : '繼續營業解鎖'}</div>
                <div style="font-size:11px;color:var(--ink-soft);font-weight:700;">${owned ? c.lore : '???'}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
  }

  private wireEvents(): void {
    const startPlay = () => {
      this.audio.unlock();
      this.$('title-overlay').classList.add('hidden');
      this.$('hud-top').classList.remove('hidden');
      this.$('hud-bottom').classList.remove('hidden');
      this.$('live-tab-btn').classList.remove('hidden');
      this.sim.startNewDay();
      this.updateHud();
    };

    this.$('btn-title-play').onclick = startPlay;
    this.$('btn-title-help').onclick = () => this.$('help-modal').classList.add('open');
    this.$('btn-close-help').onclick = () => this.$('help-modal').classList.remove('open');
    this.$('btn-ok-help').onclick = () => {
      this.$('help-modal').classList.remove('open');
      if (!this.sim.isOpen) startPlay();
    };

    this.$('btn-title-audio').onclick = () => {
      this.audio.unlock();
      this.audio.setEnabled(!this.audio.enabled);
      this.$('btn-title-audio').textContent = `▶ 背景音樂：${this.audio.enabled ? '開啟' : '靜音'}`;
    };

    const resetBtn = this.root.querySelector<HTMLButtonElement>('#btn-title-reset');
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (!window.confirm('確定重置存檔由第 1 日重新開張？')) return;
        const fresh = makeDefaultSave();
        persistSaveData(fresh);
        this.onRestart();
      };
    }

    // Bottom bar controls
    this.$('btn-open-menu').onclick = () => this.openMgmtModal('menu');
    this.$('btn-quick-cook').onclick = () => this.openCookingResearch();
    this.$('btn-lay-paper').onclick = () => {
      this.sim.layNewspaperMat();
      this.updateHud();
    };
    this.$('btn-close-dlg').onclick = () => this.$('dialogue-strip').classList.remove('visible');

    this.$('btn-pause').onclick = () => {
      this.sim.speed = this.sim.speed === 0 ? 1 : 0;
      this.audio.playPop();
      this.updateHud();
    };
    this.$('btn-speed').onclick = () => {
      this.sim.speed = this.sim.speed === 2 ? 1 : 2;
      this.audio.playPop();
      this.updateHud();
    };
    this.$('btn-close-shop').onclick = () => {
      this.sim.closeShop(this.sim.clockMinutes < this.sim.closeMinutes - 10);
      this.updateHud();
    };

    // Live Panel toggle & tabs
    this.$('live-tab-btn').onclick = () => {
      this.liveOpen = true;
      this.$('live-panel').classList.add('open');
      this.$('live-tab-btn').classList.add('hidden');
      this.renderLivePanel();
    };
    this.$('btn-close-live').onclick = () => {
      this.liveOpen = false;
      this.$('live-panel').classList.remove('open');
      this.$('live-tab-btn').classList.remove('hidden');
    };
    this.$('live-tabs')
      .querySelectorAll<HTMLButtonElement>('.live-tab')
      .forEach((b) => {
        b.onclick = () => {
          this.activeLiveTab = b.dataset.ltab as LiveTab;
          this.$('live-tabs')
            .querySelectorAll('.live-tab')
            .forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.renderLivePanel();
        };
      });

    // Mgmt modal tabs & buttons
    this.$('btn-close-mgmt').onclick = () => this.$('mgmt-modal').classList.remove('open');
    this.$('btn-done-mgmt').onclick = () => this.$('mgmt-modal').classList.remove('open');
    this.$('mgmt-tabs')
      .querySelectorAll<HTMLButtonElement>('.mgmt-tab')
      .forEach((b) => {
        b.onclick = () => this.openMgmtModal(b.dataset.mtab as MgmtTab);
      });
    this.$('btn-restock-all').onclick = () => {
      for (const p of PRODUCTS) {
        const m = this.sim.save.menu[p.id];
        if (m && m.enabled && m.stock < 6) {
          this.quickRestock(p.id, 6 - m.stock);
        }
      }
    };

    // Cook modal close
    this.$('btn-close-cook').onclick = () => {
      cancelAnimationFrame(this.cookRafId);
      this.$('cook-modal').classList.remove('open');
    };

    // Day-end modal buttons
    this.$('btn-day-mgmt').onclick = () => this.openMgmtModal('menu');
    this.$('btn-day-next').onclick = () => {
      this.$('day-end-modal').classList.remove('open');
      this.sim.startNewDay();
      this.updateHud();
    };
  }
}
