import * as THREE from 'three';
import {
  BUSINESS_HOURS_OPTIONS,
  getDailyCommunityTrend,
  SKU_BY_ID,
  STOCK_CATALOG,
  UPGRADE_DEFS,
  WEEKDAY_NAMES,
} from './data/catalog';
import { COLLECTIBLES } from './data/collectibles';
import { CUSTOMER_BY_ID, CUSTOMER_PROFILES } from './data/customers';
import type {
  CustomerProfile,
  CustomerScenario,
  DayStats,
  OrderItem,
  PrepTask,
  ProductSKU,
  ShopPhase,
  ShopSaveData,
  WeatherMode,
} from './data/types';
import { ShopScene, SPATIAL_LAYOUT, type PuddleItem, type ShelfSlot, type StainItem } from './scene/ShopScene';
import { ShopAudioEngine } from './systems/audio';
import { MobileFirstControls } from './systems/controls';
import {
  addCreditLedgerEntry,
  addItemStock,
  assignDailyWeather,
  computeCollectibleBonuses,
  computeDailyRent,
  computeDayGrade,
  computeWholesaleTotal,
  consumeItemStock,
  countSoldOutSkus,
  getEffectivePrice,
  getItemStockCount,
  getNextDayPreview,
  getShopPrestigeRank,
  getTotalDrinkStock,
  getTotalStockCount,
  getUnpaidCreditForCustomer,
  loadShopProgress,
  makeDefaultSaveData,
  makeFreshDayStats,
  recycleBottleCrate,
  repayCreditEntry,
  saveShopProgress,
  unlockRandomCollectible,
} from './systems/economy';
import './ui/styles.css';
import { buildAppShellHtml } from './ui/templates';
import { runTactileWorkbench } from './ui/workbenches';

// Mount UI shell immediately
const appRoot = document.getElementById('app')!;
appRoot.innerHTML = buildAppShellHtml();

let gameStarted = false;
const showBootError = (msg: string) => {
  const btn = document.getElementById('start-btn');
  if (btn) {
    btn.textContent = '⚠️ 瀏覽器未支援 3D WebGL（請用 Safari / Chrome 開啟）';
    btn.setAttribute('style', 'width:100%;padding:12px;font-size:13px;background:#FDA4AF;');
  }
  const card = document.querySelector('.intro-card');
  if (card && !document.getElementById('boot-err-box')) {
    const box = document.createElement('div');
    box.id = 'boot-err-box';
    box.className = 'info-banner';
    box.style.background = '#FFE4E6';
    box.textContent = `載入錯誤：${msg}`;
    card.appendChild(box);
  }
};
window.addEventListener('error', (ev) => {
  if (!gameStarted && ev.message) showBootError(ev.message);
});

const canvasContainer = document.getElementById('canvas-container')!;
const joyZone = document.getElementById('joystick-zone')!;
const joyKnob = document.getElementById('joystick-knob')!;

// Core singletons
let save: ShopSaveData = loadShopProgress();
const audio = new ShopAudioEngine();
audio.applySettings(save.settings);

let shopScene!: ShopScene;
try {
  shopScene = new ShopScene(canvasContainer);
  shopScene.bloomEnabled = save.settings.bloomEnabled;
  shopScene.syncUpgrades(save.upgrades);
  shopScene.bottleCrate.setCount(save.bottlesInCrate);
  shopScene.updateCalendar(save.month, save.day);
} catch (err) {
  showBootError(err instanceof Error ? err.message : String(err));
  throw err;
}

// Runtime State
let introOpen = true;
let shopPhase: ShopPhase = 'prep';
let weatherMode: WeatherMode = assignDailyWeather(save.day);
let currentHour = save.openHour;
let dayStats: DayStats = makeFreshDayStats();
let comboCount = 0;
let catBuffTimer = 0; // seconds of Shop Cat "波仔" Lucky Buff

// Prep State
const shelfBoxCatalog = STOCK_CATALOG.filter((s) => !s.isIceCream && !s.isHotFood);
let boxQueue: ProductSKU[] = shelfBoxCatalog.slice();
let heldSku: ProductSKU | null = null;
let prepMopped = 0;
let prepCatPetted = false;
let prepBonusAwarded = false;

// Active Customer State
interface ActiveCustomer {
  phase: 'idle' | 'entering' | 'waiting' | 'leaving';
  profile: CustomerProfile | null;
  scenario: CustomerScenario | null;
  items: OrderItem[];
  subStep: 'pick' | 'chat' | 'prep' | 'credit_or_change' | 'change';
  prepTask: PrepTask | null;
  paidAmount: number;
  changeGiven: number;
  billTotal: number;
  extraTip: number;
  patience: number;
  maxPatience: number;
  wantsCredit: boolean;
  returningBottle: boolean;
  registerOpened: boolean;
  drawerOpen: boolean;
  leaveReason: 'served' | 'soldout' | 'impatient' | 'closed';
  spawnCooldown: number;
}

const cust: ActiveCustomer = {
  phase: 'idle',
  profile: null,
  scenario: null,
  items: [],
  subStep: 'pick',
  prepTask: null,
  paidAmount: 0,
  changeGiven: 0,
  billTotal: 0,
  extraTip: 0,
  patience: 100,
  maxPatience: 100,
  wantsCredit: false,
  returningBottle: false,
  registerOpened: false,
  drawerOpen: false,
  leaveReason: 'served',
  spawnCooldown: 1.5,
};

interface QueuedCustomer {
  phase: 'idle' | 'entering' | 'queued' | 'leaving';
  profile: CustomerProfile | null;
}
const queueCust: QueuedCustomer = { phase: 'idle', profile: null };

let selectedNextHours = { open: save.openHour, close: save.closeHour };
let wholesaleCart: Record<string, number> = {};
let wholesaleForTomorrow = false;

// DOM Refs
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const hudDayBadge = $('hud-day-badge');
const hudRankBadge = $('hud-rank-badge');
const hudClock = $('hud-clock');
const hudWeather = $('hud-weather');
const hudCash = $('hud-cash');
const hudCombo = $('hud-combo');
const hudCatBuff = $('hud-cat-buff');

const prepCard = $('prep-card');
const btnPrepToggle = $<HTMLButtonElement>('btn-prep-toggle');
const btnPrepOpen = $<HTMLButtonElement>('btn-prep-open');
const orderListHud = $('order-list-hud');
const olCustName = $('ol-cust-name');
const olStepBadge = $('ol-step-badge');
const olItems = $('ol-items');

const customerPill = $<HTMLButtonElement>('customer-pill');
const custPillImg = $<HTMLImageElement>('cust-pill-img');
const custPillText = $('cust-pill-text');
const holdingBanner = $('holding-banner');
const holdingText = $('holding-text');
const toastEl = $('toast');
const wayfinderEl = $('target-wayfinder');
const perfPill = $('perf-pill');

const customerDrawer = $('customer-drawer');
const custPortraitImg = $<HTMLImageElement>('cust-portrait-img');
const custNameEl = $('cust-name');
const custTierEl = $('cust-tier');
const custAffinityEl = $('cust-affinity');
const custTotalPill = $('cust-total-pill');
const custPatienceFill = $('cust-patience-fill');
const custQuoteEl = $('cust-quote');

const custPickSection = $('cust-pick-section');
const custPickProgress = $('cust-pick-progress');
const custPickHint = $('cust-pick-hint');
const btnSoldoutApology = $<HTMLButtonElement>('btn-soldout-apology');

const custChatSection = $('cust-chat-section');
const custChatChoices = $('cust-chat-choices');

const custPrepSection = $('cust-prep-section');
const custPrepLabel = $('cust-prep-label');
const btnOpenWorkbench = $<HTMLButtonElement>('btn-open-workbench');

const custCreditSection = $('cust-credit-section');
const btnAllowCredit = $<HTMLButtonElement>('btn-allow-credit');
const btnCashOnly = $<HTMLButtonElement>('btn-cash-only');

const custChangeSection = $('cust-change-section');
const changePaidBadge = $('change-paid-badge');
const regLockBanner = $('reg-lock-banner');
const changeSummaryEl = $('change-summary');
const changeDueTxt = $('change-due-txt');
const changeGivenTxt = $('change-given-txt');
const btnChangeClear = $<HTMLButtonElement>('btn-change-clear');
const btnServeCust = $<HTMLButtonElement>('btn-serve-cust');

const btnShutterDoor = $<HTMLButtonElement>('btn-shutter-door');
const btnWholesale = $<HTMLButtonElement>('btn-wholesale');
const wsOutBadge = $('ws-out-badge');
const btnUpgrade = $<HTMLButtonElement>('btn-upgrade');
const btnLedger = $<HTMLButtonElement>('btn-ledger');
const ledgerBadge = $('ledger-badge');
const btnCollectibles = $<HTMLButtonElement>('btn-collectibles');
const collCountBadge = $('coll-count-badge');
const btnLayNewspaper = $<HTMLButtonElement>('btn-lay-newspaper');
const btnSettings = $<HTMLButtonElement>('btn-settings');
const btnAudio = $<HTMLButtonElement>('btn-audio');

const workbenchModal = $('workbench-modal');
const wholesaleModal = $('wholesale-modal');
const upgradeModal = $('upgrade-modal');
const ledgerModal = $('ledger-modal');
const collectiblesModal = $('collectibles-modal');
const dayEndModal = $('day-end-modal');
const settingsModal = $('settings-modal');
const introOverlay = $('intro-overlay');

// Helpers: Toast, Floating Popups (max 4), Haptics
let toastTimer: number | null = null;
function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function triggerHaptic(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}

function spawnFloatPopup(text: string, tone: 'gold' | 'mint' | 'coral' | 'sky' = 'gold'): void {
  const existing = document.querySelectorAll('.v21-float-pop');
  if (existing.length >= 4) existing[0].remove();
  const el = document.createElement('div');
  el.className = `v21-float-pop ${tone}`;
  el.textContent = text;
  el.style.top = `${40 + Math.floor(Math.random() * 12)}%`;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1200);
}

function pulseCashHud(): void {
  hudCash.classList.remove('cash-pop');
  void hudCash.offsetWidth;
  hudCash.classList.add('cash-pop');
}

function isAnyModalOpen(): boolean {
  return (
    introOpen ||
    workbenchModal.classList.contains('open') ||
    wholesaleModal.classList.contains('open') ||
    upgradeModal.classList.contains('open') ||
    ledgerModal.classList.contains('open') ||
    collectiblesModal.classList.contains('open') ||
    dayEndModal.classList.contains('open') ||
    settingsModal.classList.contains('open')
  );
}

function formatClock(hourFloat: number): string {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function weatherLabel(w: WeatherMode): string {
  if (w === 'typhoon') return '🌀 八號風球 (1.5x熱賣!)';
  if (w === 'storm') return '⛈️ 狂風雷暴';
  if (w === 'rain') return '🌧️ 細雨綿綿';
  return '☀️ 晴朗好天';
}

function isRegularCustomer(p: CustomerProfile): boolean {
  if (!p.isWalkIn) return true;
  return save.promotedIds.includes(p.id) || (save.affinity[p.id] ?? 0) >= 30;
}

function updateTopHud(): void {
  const wd = WEEKDAY_NAMES[save.weekday % 7];
  hudDayBadge.textContent = `${save.month}月 第${save.day}日 · ${wd}`;
  const rank = getShopPrestigeRank(save.totalServed, save.unlockedCollectibles.length);
  hudRankBadge.textContent = `${rank.badge} ${rank.title}`;
  hudClock.textContent = `🕒 ${formatClock(currentHour)}`;
  hudWeather.textContent = weatherLabel(weatherMode);
  hudCash.textContent = `💰 HK$${save.cash}`;

  if (comboCount >= 2) {
    hudCombo.textContent = `🔥 x${comboCount} 連擊`;
    hudCombo.classList.add('visible');
  } else {
    hudCombo.classList.remove('visible');
  }

  hudCatBuff.classList.toggle('visible', catBuffTimer > 0);

  // Badges on bottom bar
  const outCount = countSoldOutSkus(save.inventory);
  wsOutBadge.textContent = String(outCount);
  wsOutBadge.style.display = outCount > 0 ? 'inline-flex' : 'none';

  const unpaidCredits = save.creditLedger.filter((c) => !c.repaid).length;
  ledgerBadge.textContent = String(unpaidCredits);
  ledgerBadge.style.display = unpaidCredits > 0 ? 'inline-flex' : 'none';

  collCountBadge.textContent = `${save.unlockedCollectibles.length}/${COLLECTIBLES.length}`;

  btnLayNewspaper.style.display =
    weatherMode !== 'clear' && !shopScene.newspaperMatLaid ? 'inline-flex' : 'none';
}

function syncShutterButtons(): void {
  const txt = shopPhase === 'open' ? '🔒 落閘收舖結算' : '🔓 拉起鐵閘開舖';
  btnShutterDoor.textContent = txt;
  btnPrepOpen.textContent = txt;
  btnShutterDoor.className = shopPhase === 'open' ? 'sb-btn coral' : 'sb-btn mint';
  btnPrepOpen.className = shopPhase === 'open' ? 'sb-btn coral' : 'sb-btn mint';
}

function updatePrepChecklist(): void {
  const stockedCount = shopScene.shelfSlots.filter((s) => s.skuId !== null).length;
  const cleanedCount = shopScene.counterStains.filter((s) => !s.active).length;

  const setRow = (rowId: string, valId: string, done: boolean, txt: string) => {
    $(rowId).classList.toggle('done', done);
    $(valId).textContent = txt;
  };

  setRow('prep-row-stock', 'prep-val-stock', stockedCount >= 8, `${Math.min(8, stockedCount)}/8`);
  setRow('prep-row-clean', 'prep-val-clean', cleanedCount >= 2, `${cleanedCount}/2`);
  setRow('prep-row-mop', 'prep-val-mop', prepMopped >= 1, `${Math.min(1, prepMopped)}/1`);
  setRow('prep-row-power', 'prep-val-power', shopScene.powerOn, shopScene.powerOn ? '已開' : '未開');
  setRow('prep-row-fridge', 'prep-val-fridge', shopScene.fridgeColdOn, shopScene.fridgeColdOn ? '2°C' : '未開');
  setRow('prep-row-cat', 'prep-val-cat', prepCatPetted, prepCatPetted ? '大吉' : '未摸');

  const allDone =
    stockedCount >= 8 &&
    cleanedCount >= 2 &&
    prepMopped >= 1 &&
    shopScene.powerOn &&
    shopScene.fridgeColdOn &&
    prepCatPetted;

  if (allDone && !prepBonusAwarded) {
    prepBonusAwarded = true;
    save.cash += 15;
    saveShopProgress(save);
    audio.playSuccess();
    pulseCashHud();
    spawnFloatPopup('🎉 完美開舖準備獎金 +HK$15！', 'gold');
    showToast('開舖 6 項功夫全部完成！點擊「拉起鐵閘開舖」開始營業！');
    prepCard.classList.add('collapsed');
    btnPrepToggle.textContent = '展開';
    updateTopHud();
  }
}

function updateHoldingBanner(): void {
  if (!heldSku) {
    holdingBanner.classList.remove('visible');
    shopScene.setHeldMesh(null);
    shopScene.updateSlotHighlights(false);
    return;
  }
  holdingText.textContent = `📦 拎住【${heldSku.name}】`;
  holdingBanner.classList.add('visible');
  shopScene.setHeldMesh(heldSku);
  shopScene.updateSlotHighlights(true);
}

// === PREP PHASE INITIALIZATION ===
function beginDayPrepPhase(): void {
  shopPhase = 'prep';
  shopScene.shutterClosed = true;
  shopScene.setNewspaperMat(false);
  weatherMode = assignDailyWeather(save.day);
  currentHour = save.openHour;
  dayStats = makeFreshDayStats();
  comboCount = 0;

  audio.setWeatherAmbience(weatherMode);
  shopScene.updateCalendar(save.month, save.day);
  shopScene.updateTimeAndWeatherVisuals(currentHour, weatherMode);

  // Reset prep stains & 1 puddle for daily prep
  shopScene.counterStains.forEach((s) => {
    s.active = true;
    s.mesh.visible = true;
  });
  shopScene.floorPuddles.forEach((p, idx) => {
    p.active = idx === 0;
    p.mesh.visible = idx === 0;
  });
  prepMopped = 0;
  prepCatPetted = false;
  prepBonusAwarded = false;

  // On Day 2+, pre-stock shelves so player doesn't have to tediously re-place every item daily
  if (save.day > 1) {
    const existing = shopScene.shelfSlots.filter((s) => s.skuId !== null).length;
    if (existing < 8) {
      shelfBoxCatalog.forEach((sku, idx) => {
        const slot = shopScene.shelfSlots[idx];
        if (slot && !slot.skuId) {
          shopScene.placeSkuOnSlot(slot, sku);
        }
      });
    }
    boxQueue = [];
    shopScene.boxBeacon.visible = false;
  } else {
    boxQueue = shelfBoxCatalog.slice();
    shopScene.boxBeacon.visible = true;
  }

  shopScene.updateShelfStockBadges(save.inventory);
  prepCard.style.display = 'block';
  prepCard.classList.remove('collapsed');
  btnPrepToggle.textContent = '收起';
  orderListHud.classList.remove('visible');
  customerDrawer.classList.remove('visible');
  customerPill.classList.remove('visible');

  // Clear customers
  cust.phase = 'idle';
  cust.profile = null;
  shopScene.primaryCustomer.group.visible = false;
  queueCust.phase = 'idle';
  queueCust.profile = null;
  shopScene.queueCustomer.group.visible = false;

  syncShutterButtons();
  updatePrepChecklist();
  updateTopHud();

  if (weatherMode === 'typhoon') {
    showToast('🌀 天文台懸掛八號風球！麻油公仔麵同熱食魚蛋今日 1.5x 搶手！');
  } else if (weatherMode !== 'clear') {
    showToast('🌧️ 今日有雨，記得撳「門口鋪報紙」防滑！');
  }
}

function openShopForBusiness(): void {
  if (shopPhase === 'open') return;
  // Auto-populate any unplaced shelf items so customers can always buy stocked SKUs
  shelfBoxCatalog.forEach((sku, idx) => {
    const slot = shopScene.shelfSlots[idx];
    if (slot && !slot.skuId) {
      shopScene.placeSkuOnSlot(slot, sku);
    }
  });
  boxQueue = [];
  heldSku = null;
  updateHoldingBanner();
  shopScene.boxBeacon.visible = false;
  shopScene.updateShelfStockBadges(save.inventory);

  shopPhase = 'open';
  shopScene.shutterClosed = false;
  shopScene.powerOn = true;
  shopScene.fridgeColdOn = true;
  shopScene.updateTimeAndWeatherVisuals(currentHour, weatherMode);

  prepCard.style.display = 'none';
  cust.phase = 'idle';
  cust.spawnCooldown = 1.6;
  audio.playShutter();
  triggerHaptic([35, 30, 45]);
  syncShutterButtons();
  updateTopHud();
  showToast('🔓 鐵閘拉起！聯發士多正式開市營業！');
}

function settleCurrentDay(earlyClosed: boolean): void {
  if (shopPhase !== 'open') return;
  shopPhase = 'closed';
  shopScene.shutterClosed = true;
  shopScene.registerDrawerOpen = false;
  dayStats.earlyClosed = earlyClosed;
  audio.playShutter();

  // Hide active customers & beacons
  cust.phase = 'idle';
  cust.drawerOpen = false;
  shopScene.primaryCustomer.group.visible = false;
  shopScene.queueCustomer.group.visible = false;
  clearAllBeacons();
  customerDrawer.classList.remove('visible');
  customerPill.classList.remove('visible');
  orderListHud.classList.remove('visible');

  // Typhoon achievement collectible unlock!
  if (weatherMode === 'typhoon' && dayStats.served >= 2) {
    const unlocked = unlockRandomCollectible(save, 'typhoon_badge');
    if (unlocked) {
      spawnFloatPopup(`🎁 解鎖珍藏：${unlocked.icon} ${unlocked.name}！`, 'gold');
    }
  }

  const rent = computeDailyRent(save.day);
  save.cash = Math.max(0, save.cash - rent);
  const netProfit = dayStats.gross - rent - dayStats.wholesaleSpent;
  const grade = computeDayGrade(dayStats, netProfit);

  // Anti-bankruptcy emergency HK$20 grant if cash < 10 and stock == 0
  let rescueNote = '';
  if (save.cash < 10 && getTotalStockCount(save.inventory) === 0) {
    save.cash += 20;
    rescueNote = ' 🤝 街坊籌旗緊急週轉金 +HK$20！';
  }
  saveShopProgress(save);
  syncShutterButtons();
  updateTopHud();

  // Populate Day-End Settlement Modal
  const closeTag = earlyClosed ? '(提前落閘)' : '(準時收舖)';
  $('day-end-title').textContent = `📊 第 ${save.day} 日帳目結算單 ${closeTag}`;
  $('day-end-grade').textContent = grade;
  $('day-end-sub').textContent =
    `今日營業時段 ${String(save.openHour).padStart(2, '0')}:00–${String(save.closeHour).padStart(2, '0')}:00｜` +
    `天氣：${weatherLabel(weatherMode)}｜缺貨 SKU：${countSoldOutSkus(save.inventory)} 款。${rescueNote}`;

  $('day-end-grid').innerHTML = `
    <div class="ledger-cell"><span>👥 招待 / 流失</span><span>${dayStats.served} / ${dayStats.missed}</span></div>
    <div class="ledger-cell"><span>💬 傾計對 / 錯</span><span>${dayStats.chatRight} / ${dayStats.chatWrong}</span></div>
    <div class="ledger-cell"><span>🍢 熱食賣出</span><span>${dayStats.hotFoodSold} 串</span></div>
    <div class="ledger-cell"><span>🍾 退樽 / 賒數還款</span><span>${dayStats.bottlesReturned} 樽 / HK$${dayStats.creditRepaid}</span></div>
    <div class="ledger-cell"><span>💰 今日營業毛利</span><span style="color:#047857;">+HK$${dayStats.gross}</span></div>
    <div class="ledger-cell"><span>🏠 舊區舖租</span><span style="color:#BE123C;">-HK$${rent}</span></div>
    <div class="ledger-cell"><span>📈 今日淨盈虧</span><span>${netProfit >= 0 ? '+' : ''}HK$${netProfit}</span></div>
    <div class="ledger-cell"><span>🌟 晉升常客 / 連擊</span><span>${dayStats.promoted} 人 / x${dayStats.maxCombo}</span></div>
  `;

  const preview = getNextDayPreview(save);
  $('next-day-preview-title').textContent =
    `📅 聽日預告：${preview.nextMonth}月 第${preview.nextDay}日 (${preview.trend.weekdayLabel}) · ${preview.trend.season.icon} ${preview.trend.season.label}`;
  $('next-day-trend-text').textContent = `${preview.trend.title} — ${preview.trend.hint}`;

  // Render 4 business hours choices
  const hoursGrid = $('hours-grid');
  hoursGrid.innerHTML = '';
  selectedNextHours = { open: save.openHour, close: save.closeHour };
  BUSINESS_HOURS_OPTIONS.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hour-opt-btn ${opt.open === selectedNextHours.open ? 'selected' : ''}`;
    btn.innerHTML = `<strong>${opt.label}</strong><br/><span>${opt.tag}</span>`;
    btn.onclick = () => {
      selectedNextHours = { open: opt.open, close: opt.close };
      hoursGrid.querySelectorAll('.hour-opt-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      audio.playPop();
    };
    hoursGrid.appendChild(btn);
  });

  controls.releaseAll();
  dayEndModal.classList.add('open');
}

function advanceToNextDay(): void {
  const preview = getNextDayPreview(save);
  save.day = preview.nextDay;
  save.month = preview.nextMonth;
  save.weekday = preview.nextWeekday;
  save.openHour = selectedNextHours.open;
  save.closeHour = selectedNextHours.close;
  saveShopProgress(save);
  dayEndModal.classList.remove('open');
  beginDayPrepPhase();
  showToast(`☀️ 歡迎來到 ${save.month}月 第${save.day}日！`);
}

// === CUSTOMER GENERATION & ORDER LOOP ===
function clearAllBeacons(): void {
  shopScene.fridgeBeacon.visible = false;
  shopScene.iceCreamBeacon.visible = false;
  shopScene.registerBeacon.visible = false;
  shopScene.fishballWarmer.beacon.visible = false;
  shopScene.shelfSlots.forEach((s) => {
    s.beacon.visible = false;
  });
}

function buildOrderForCustomer(prof: CustomerProfile): OrderItem[] {
  const trend = getDailyCommunityTrend(save.day, save.month, save.weekday);
  const season = trend.season.key;
  const coldProb = season === 'summer' ? 0.85 : season === 'winter' ? 0.25 : 0.58;

  // Build weighted candidate pool
  const pool: ProductSKU[] = [];
  for (const sku of STOCK_CATALOG) {
    let w = 2;
    if (prof.favIds.includes(sku.id)) w += 3;
    if (trend.hotIds.includes(sku.id)) w += 3;
    if (weatherMode === 'typhoon' && (sku.id === 'doll_noodle' || sku.isHotFood)) w += 5;
    if (season === 'summer' && (sku.isIceCream || sku.isDrink)) w += 3;
    if (currentHour >= 15 && currentHour <= 18 && sku.isHotFood) w += 4; // After-school street food rush!
    for (let i = 0; i < w; i++) pool.push(sku);
  }

  const desiredCount = Math.random() < 0.45 ? 2 : 1;
  const pickedIds = new Set<string>();
  const items: OrderItem[] = [];

  for (let attempt = 0; attempt < 20 && items.length < desiredCount; attempt++) {
    const sku = pool[Math.floor(Math.random() * pool.length)];
    if (pickedIds.has(sku.id)) continue;
    pickedIds.add(sku.id);
    const wantCold = sku.isDrink ? Math.random() < coldProb : false;
    items.push({
      id: sku.id,
      name: sku.isDrink ? `${wantCold ? '❄️凍' : '🌡️室溫'}${sku.name}` : sku.name,
      wantCold,
      isIceCream: Boolean(sku.isIceCream),
      isHotFood: Boolean(sku.isHotFood),
      price: getEffectivePrice(sku.id, weatherMode, save.upgrades),
      picked: false,
    });
  }
  return items;
}

function choosePrepTask(items: OrderItem[]): PrepTask {
  const hot = items.find((i) => i.isHotFood);
  if (hot) {
    return {
      kind: 'hotfood',
      title: `🍢 魚蛋燒賣熱食爐 — ${hot.name}`,
      itemName: hot.name,
      hotFoodId: hot.id as 'curry_fishball' | 'fish_siumai',
      lore: '香港放學黃金記憶：咖喱魚蛋要彈牙入味，燒賣一定要淋夠甜豉油同辣椒油！',
    };
  }
  const glass = items.find((i) => i.id === 'vitasoy_glass' || i.id === 'creamsoda_glass');
  if (glass) {
    return {
      kind: 'bottle',
      title: `🍾 掛牆開瓶器 — ${glass.name}`,
      itemName: glass.name,
      lore: '士多牆邊必備生鏽鐵開瓶器，「啪」一聲撬開樽蓋插支飲管最正！',
    };
  }
  if (Math.random() < 0.45) {
    return {
      kind: 'jar',
      title: '🫙 懷舊大玻璃樽夾零食',
      itemName: '甘草檸檬王／山楂餅',
      jarId: 'lemon_king',
      lore: '以前士多櫃檯一字排開紅色蓋玻璃樽，五毫子可以夾一大袋！',
    };
  }
  return {
    kind: 'bag',
    title: '🛍️ 懷舊士多膠袋打包',
    itemName: items[0]?.name ?? '零食',
    lore: '細心幫街坊入好膠袋打個靚結，人情味滿分！',
  };
}

function pickNextProfile(excludeId?: string): CustomerProfile {
  const isSchoolRush = currentHour >= 15 && currentHour <= 17.5;
  const candidates = CUSTOMER_PROFILES.filter((p) => p.id !== excludeId);
  const weighted: CustomerProfile[] = [];
  for (const p of candidates) {
    let w = p.isWalkIn ? 2 : 3;
    if (isSchoolRush && (p.id === 'yan' || p.id === 'wk_skate' || p.id === 'ho')) w += 4;
    if (currentHour >= 20 && (p.id === 'chan' || p.id === 'ming' || p.id === 'keung')) w += 4;
    for (let i = 0; i < w; i++) weighted.push(p);
  }
  return weighted[Math.floor(Math.random() * weighted.length)];
}

function spawnPrimaryCustomer(forcedProfile?: CustomerProfile): void {
  const prof = forcedProfile ?? pickNextProfile(queueCust.profile?.id);
  const scen = prof.scenarios[Math.floor(Math.random() * prof.scenarios.length)];
  const items = buildOrderForCustomer(prof);
  const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);
  const basePatience = (save.upgrades.tv ? 128 : 100) * (1 + bonuses.patiencePct / 100);

  cust.phase = 'entering';
  cust.profile = prof;
  cust.scenario = scen;
  cust.items = items;
  cust.subStep = 'pick';
  cust.prepTask = choosePrepTask(items);
  cust.billTotal = items.reduce((acc, it) => acc + it.price, 0);
  cust.extraTip = 0;
  cust.changeGiven = 0;
  cust.registerOpened = false;
  cust.drawerOpen = false;
  cust.patience = basePatience;
  cust.maxPatience = basePatience;
  cust.leaveReason = 'served';

  // Pick realistic HK banknote/coin payment >= billTotal
  const denominations = [10, 20, 50, 100];
  cust.paidAmount = denominations.find((d) => d >= cust.billTotal) ?? Math.ceil(cust.billTotal / 10) * 10;

  // Regulars may occasionally ask to put it on the Credit Ledger (賒數簿)!
  cust.wantsCredit = isRegularCustomer(prof) && Math.random() < 0.24 && save.day >= 1;
  // Customers may return an empty glass bottle (汽水樽按金回收)!
  cust.returningBottle = Math.random() < 0.36;

  shopScene.primaryCustomer.applyProfile(prof, 'normal');
  shopScene.primaryCustomer.group.position.set(0.05, 0, -4.4);
  shopScene.primaryCustomer.group.rotation.y = 0;
  shopScene.primaryCustomer.group.visible = true;
  shopScene.primaryCustomer.setOrderBadge(
    items[0]?.isHotFood ? '🍢' : items[0]?.isIceCream ? '🍦' : items[0]?.wantCold ? '❄️' : '🛍️',
    items[0]?.name.slice(0, 6) ?? '落單',
  );

  // Rainy days may spawn a doorway floor puddle if no newspaper mat is laid!
  if (weatherMode !== 'clear' && !shopScene.newspaperMatLaid && Math.random() < 0.55) {
    const inactive = shopScene.floorPuddles.find((p) => !p.active);
    if (inactive) {
      inactive.active = true;
      inactive.mesh.visible = true;
      showToast(`🌧️ 街坊帶咗雨水入嚟！記得拖地或撳「門口鋪報紙」！`);
    }
  }

  audio.playDoorChime();
}

function updateActiveBeaconsAndOrderHud(): void {
  clearAllBeacons();
  if (cust.phase !== 'waiting' || !cust.profile) {
    orderListHud.classList.remove('visible');
    return;
  }

  // Show compact top-right order card ONLY when the full right-edge drawer is collapsed (zero overlap!)
  orderListHud.classList.toggle('visible', !cust.drawerOpen);
  olCustName.textContent = `${cust.profile.name}`;
  const stepMap: Record<ActiveCustomer['subStep'], string> = {
    pick: '1. 拎貨',
    chat: '2. 傾計',
    prep: '2. 準備',
    credit_or_change: '3. 賒數/收錢',
    change: '3. 收銀找續',
  };
  olStepBadge.textContent = stepMap[cust.subStep];

  const anySoldOut = cust.items.some(
    (it) => !it.picked && getItemStockCount(save.inventory, it.id, it.wantCold) <= 0,
  );

  const itemsHtml = cust.items
    .map((it) => {
      const stock = getItemStockCount(save.inventory, it.id, it.wantCold);
      const cls = it.picked ? 'picked' : stock <= 0 ? 'soldout' : '';
      const loc = it.isHotFood
        ? '🍢熱食爐'
        : it.isIceCream
          ? '🍦雪糕櫃'
          : it.wantCold
            ? '❄️雪櫃'
            : '🛍️貨架';
      return `<div class="ol-item-row ${cls}">
        <span>${it.picked ? '✅' : stock <= 0 ? '❌' : '👉'} ${it.name}</span>
        <span>${stock <= 0 && !it.picked ? '賣晒' : loc}</span>
      </div>`;
    })
    .join('');

  olItems.innerHTML = itemsHtml;
  if (cust.subStep === 'pick') {
    custPickHint.innerHTML = `<div class="ol-items" style="margin-top:0;">${itemsHtml}</div>`;
  }

  // Activate exact 3D golden beacon(s) for next objective!
  if (cust.subStep === 'pick') {
    const missing = cust.items.find((i) => !i.picked);
    if (missing) {
      if (missing.isHotFood) {
        shopScene.fishballWarmer.beacon.visible = true;
      } else if (missing.isIceCream) {
        shopScene.iceCreamBeacon.visible = true;
      } else if (missing.wantCold) {
        shopScene.fridgeBeacon.visible = true;
      } else {
        const slot = shopScene.shelfSlots.find((s) => s.skuId === missing.id);
        if (slot) slot.beacon.visible = true;
      }
    }
  } else if (cust.subStep === 'change' && !cust.registerOpened) {
    shopScene.registerBeacon.visible = true;
  }

  btnSoldoutApology.style.display = cust.subStep === 'pick' && anySoldOut ? 'inline-flex' : 'none';
}

function refreshCustomerDrawer(): void {
  if (cust.phase !== 'waiting' || !cust.profile || !cust.scenario) {
    customerDrawer.classList.remove('visible');
    customerPill.classList.remove('visible');
    return;
  }

  const prof = cust.profile;
  custPortraitImg.src = prof.portraitUrl ?? '';
  custPillImg.src = prof.portraitUrl ?? '';
  custNameEl.textContent = prof.name;
  custTierEl.textContent = isRegularCustomer(prof) ? '⭐ 老常客' : '👋 街坊客';
  custAffinityEl.textContent = `❤️ 好感 ${save.affinity[prof.id] ?? 0}`;
  custTotalPill.textContent = `HK$${cust.billTotal}`;

  custPillText.textContent = `${prof.name} 等緊你！`;
  customerPill.classList.toggle('visible', !cust.drawerOpen);
  customerDrawer.classList.toggle('visible', cust.drawerOpen);

  // Toggle step sections
  const pickedCnt = cust.items.filter((i) => i.picked).length;
  custPickSection.style.display = cust.subStep === 'pick' ? 'flex' : 'none';
  custPickProgress.textContent = `${pickedCnt}/${cust.items.length}`;
  custPickHint.textContent =
    cust.items.find((i) => !i.picked)?.isHotFood
      ? '去櫃檯右邊點擊【🍢 魚蛋燒賣熱食爐】拎熱食！'
      : '跟住 3D 金黃色光標去雪櫃、貨架或牛奶公司雪糕櫃拎貨！';

  custChatSection.style.display = cust.subStep === 'chat' ? 'flex' : 'none';
  custPrepSection.style.display = cust.subStep === 'prep' ? 'flex' : 'none';
  custCreditSection.style.display = cust.subStep === 'credit_or_change' ? 'flex' : 'none';
  custChangeSection.style.display = cust.subStep === 'change' ? 'flex' : 'none';

  if (cust.subStep === 'prep' && cust.prepTask) {
    custPrepLabel.textContent = cust.prepTask.title;
  }

  if (cust.subStep === 'change') {
    const due = Math.max(0, cust.paidAmount - cust.billTotal);
    changePaidBadge.textContent = `街坊俾 HK$${cust.paidAmount}`;
    changeDueTxt.textContent = `應找：HK$${due}`;
    changeGivenTxt.textContent = `已找：HK$${cust.changeGiven}`;
    regLockBanner.style.display = cust.registerOpened ? 'none' : 'block';
    const over = cust.changeGiven > due;
    changeSummaryEl.classList.toggle('over', over);
    btnServeCust.disabled = !cust.registerOpened || cust.changeGiven !== due;
    btnServeCust.textContent = over
      ? '⚠️ 找多咗錢！撳清零'
      : cust.changeGiven === due && cust.registerOpened
        ? '✅ 找啱數交貨收錢！'
        : '✅ 找啱數交貨';
  }

  updateActiveBeaconsAndOrderHud();
}

function advanceAfterPick(): void {
  if (!cust.profile || !cust.scenario) return;
  cust.subStep = 'chat';
  cust.drawerOpen = true;
  custQuoteEl.textContent = `「${cust.scenario.quote}」`;
  audio.speakCantonese(cust.scenario.quote, cust.profile.voicePitch, cust.profile.voiceRate);

  custChatChoices.innerHTML = '';
  cust.scenario.choices.forEach((choice) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-btn chat-choice-btn';
    btn.textContent = choice.text;
    btn.onclick = () => {
      if (!cust.profile) return;
      const bonusAff = save.upgrades.raffle && choice.tone === 'good' ? 6 : 0;
      const delta = choice.affinityDelta + bonusAff;
      const prevAff = save.affinity[cust.profile.id] ?? 0;
      const nextAff = Math.max(0, prevAff + delta);
      save.affinity[cust.profile.id] = nextAff;

      if (choice.tone === 'good') {
        dayStats.chatRight++;
        cust.extraTip += choice.tipBonus;
        shopScene.primaryCustomer.setMood('happy');
        audio.playSuccess();
        spawnFloatPopup(`❤️ 好感 +${delta}｜貼士 +HK$${choice.tipBonus}`, 'mint');

        // Promote walk-in to Regular at >= 30 affinity!
        if (cust.profile.isWalkIn && !save.promotedIds.includes(cust.profile.id) && nextAff >= 30) {
          save.promotedIds.push(cust.profile.id);
          dayStats.promoted++;
          spawnFloatPopup(`🌟 ${cust.profile.name} 晉升成為常客！`, 'gold');
          const unlocked = unlockRandomCollectible(save);
          if (unlocked) {
            showToast(`🎁 晉升常客送珍藏：${unlocked.icon} ${unlocked.name}！`);
          }
        }
      } else {
        dayStats.chatWrong++;
        shopScene.primaryCustomer.setMood('impatient');
        audio.playError();
        spawnFloatPopup(`😅 好感 ${delta}`, 'coral');
      }

      custQuoteEl.textContent = `「${choice.reply}」`;
      audio.speakCantonese(choice.reply, cust.profile.voicePitch, cust.profile.voiceRate);
      cust.subStep = 'prep';
      refreshCustomerDrawer();
    };
    custChatChoices.appendChild(btn);
  });

  refreshCustomerDrawer();
}

function finalizeCustomerTransaction(viaCredit: boolean): void {
  if (!cust.profile) return;
  const prof = cust.profile;
  const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);

  // Combo & Upgrades bonuses
  comboCount++;
  dayStats.maxCombo = Math.max(dayStats.maxCombo, comboCount);
  const comboBonus = comboCount >= 5 ? 6 : comboCount >= 3 ? 3 : 0;
  const upgBonus =
    (save.upgrades.tv ? 2 : 0) +
    (save.upgrades.fridge ? 3 : 0) +
    (save.upgrades.neon && currentHour >= 19 ? 3 : 0) +
    (save.upgrades.raffle ? 4 : 0);
  const catTip = catBuffTimer > 0 ? 3 : 0;
  const totalTips = cust.extraTip + comboBonus + upgBonus + bonuses.tipFlat + catTip;

  if (viaCredit) {
    // Neighborhood Credit Ledger (賒數簿)!
    addCreditLedgerEntry(save, prof.id, prof.name, cust.billTotal, cust.items.map((i) => i.name).join('、'));
    dayStats.creditGiven += cust.billTotal;
    save.affinity[prof.id] = (save.affinity[prof.id] ?? 0) + 12;
    save.cash += totalTips; // Still get small tip/combo perks
    dayStats.gross += totalTips;
    spawnFloatPopup(`📒 已記數 HK$${cust.billTotal}（好感 +12！）`, 'gold');
    showToast(`${prof.name} 感激寫數！過一兩日會連 25% 人情利是還返俾你！`);
  } else {
    const earned = cust.billTotal + totalTips;
    save.cash += earned;
    dayStats.gross += earned;
    spawnFloatPopup(`💰 +HK$${earned}${totalTips > 0 ? ` (含貼士 $${totalTips})` : ''}`, 'mint');
  }

  // Track hot street food sold
  dayStats.hotFoodSold += cust.items.filter((i) => i.isHotFood).length;
  dayStats.served++;
  save.totalServed++;

  // Passive Gacha Machine income!
  if (save.upgrades.gacha && Math.random() < 0.68) {
    const gCoin = 4 + Math.floor(Math.random() * 5) + bonuses.gachaBonus;
    save.gachaCoins += gCoin;
    showToast(`🪙 扭蛋機「叮」一聲入咗 HK$${gCoin}！記得行去清錢箱！`);
  }

  // Check for collectible milestone unlock (every 6 serves!)
  if (save.totalServed % 6 === 0) {
    const coll = unlockRandomCollectible(save);
    if (coll) {
      spawnFloatPopup(`🎁 解鎖懷舊珍藏：${coll.icon} ${coll.name}！`, 'gold');
    }
  }

  shopScene.primaryCustomer.setMood('happy');
  shopScene.primaryCustomer.setOrderBadge('❤️', '多謝老闆!', '#7DE5C3');
  shopScene.registerDrawerOpen = false;
  cust.drawerOpen = false;
  cust.phase = 'leaving';
  cust.leaveReason = 'served';
  audio.playCashRegister();
  triggerHaptic([20, 25, 35]);
  pulseCashHud();
  saveShopProgress(save);
  updateTopHud();
  refreshCustomerDrawer();
}

// === 3D TAP RAYCAST INTERACTION ===
function handleWorldTap(clientX: number, clientY: number): void {
  const rect = canvasContainer.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  shopScene.raycaster.setFromCamera(ndc, shopScene.camera);
  const hits = shopScene.raycaster.intersectObjects(shopScene.interactiveMeshes, false);
  if (hits.length === 0) return;

  const target = hits[0].object;
  const ud = target.userData as Record<string, unknown>;
  const type = String(ud.type ?? '');

  if (type === 'shop_cat') {
    // NEW: Petting Orange Shop Cat "波仔"!
    shopScene.shopCat.triggerPurrBounce();
    audio.playCatPurr();
    catBuffTimer = 60;
    save.catLove++;
    spawnFloatPopup('🐱 波仔呼嚕呼嚕！招財好運 60 秒 (+HK$3 貼士)', 'gold');
    if (save.catLove === 3) {
      const unlocked = unlockRandomCollectible(save, 'cat_bell');
      if (unlocked) showToast(`🎁 波仔送你珍藏：${unlocked.icon} ${unlocked.name}！`);
    }
    saveShopProgress(save);
    updateTopHud();
    return;
  }

  if (type === 'bottle_crate') {
    // NEW: Recycle returned glass bottles for deposit rebate + wholesale credit!
    if (save.bottlesInCrate <= 0) {
      showToast('🍾 空樽回收箱暫時係空嘅，街坊退玻璃樽會自動放喺度！');
      return;
    }
    const res = recycleBottleCrate(save);
    shopScene.bottleCrate.setCount(0);
    audio.playBottleClink();
    audio.playCoin();
    pulseCashHud();
    spawnFloatPopup(`🍾 回收 ${res.bottles} 樽：按金 +HK$${res.cashRebate}｜批發回贈 +$${res.wholesaleCreditGain}`, 'mint');
    saveShopProgress(save);
    updateTopHud();
    return;
  }

  if (type === 'maneki_cat') {
    prepCatPetted = true;
    audio.playCoin();
    spawnFloatPopup('🐱 摸招財貓・開市大吉！', 'gold');
    updatePrepChecklist();
    return;
  }

  if (type === 'power_switch') {
    shopScene.powerOn = !shopScene.powerOn;
    shopScene.updateTimeAndWeatherVisuals(currentHour, weatherMode);
    audio.playPop();
    spawnFloatPopup(shopScene.powerOn ? '💡 總電掣開啟・霓虹燈亮起！' : '💡 總電掣關閉', 'gold');
    updatePrepChecklist();
    return;
  }

  if (type === 'stain') {
    const st = ud.stain as StainItem;
    if (st && st.active) {
      st.active = false;
      st.mesh.visible = false;
      audio.playPop();
      spawnFloatPopup('🧽 抹淨櫃檯污漬！', 'mint');
      updatePrepChecklist();
    }
    return;
  }

  if (type === 'puddle') {
    const pud = ud.puddle as PuddleItem;
    if (pud && pud.active) {
      pud.active = false;
      pud.mesh.visible = false;
      prepMopped++;
      audio.playPop();
      spawnFloatPopup(`🧹 拖乾【${pud.name}】！`, 'sky');
      updatePrepChecklist();
    }
    return;
  }

  if (type === 'gacha') {
    if (!save.upgrades.gacha) return;
    if (save.gachaCoins <= 0) {
      showToast('🪙 扭蛋機錢箱仲未有銀仔，街坊幫襯完就會入銀仔！');
      return;
    }
    const amt = save.gachaCoins;
    save.gachaCoins = 0;
    save.cash += amt;
    dayStats.gross += amt;
    audio.playCoin();
    pulseCashHud();
    spawnFloatPopup(`🪙 清扭蛋機錢箱 +HK$${amt}！`, 'gold');
    if (Math.random() < 0.45) {
      const unlocked = unlockRandomCollectible(save);
      if (unlocked) {
        showToast(`🎁 扭蛋機驚喜掉落：${unlocked.icon} ${unlocked.name}！`);
      }
    }
    saveShopProgress(save);
    updateTopHud();
    return;
  }

  if (type === 'box') {
    if (heldSku) {
      showToast(`你已經拎住【${heldSku.name}】，請先擺上右邊貨架！`);
      return;
    }
    if (boxQueue.length === 0) {
      showToast('📦 批發紙皮箱已清晒！想補新貨請撳底部「📦 批發」');
      return;
    }
    heldSku = boxQueue.shift() ?? null;
    if (boxQueue.length === 0) shopScene.boxBeacon.visible = false;
    audio.playPop();
    updateHoldingBanner();
    showToast(`📦 拎起【${heldSku?.name}】，點擊右邊綠色貨架格上架！`);
    return;
  }

  if (type === 'slot') {
    const slot = ud.slot as ShelfSlot;
    // Placing held item onto empty slot during prep
    if (heldSku) {
      if (slot.skuId) {
        showToast('呢格已經有貨，請揀隔離空白貨架格！');
        return;
      }
      shopScene.placeSkuOnSlot(slot, heldSku);
      audio.playPop();
      spawnFloatPopup(`📦 【${heldSku.shortName}】上架完成！`, 'mint');
      heldSku = null;
      updateHoldingBanner();
      shopScene.updateShelfStockBadges(save.inventory);
      updatePrepChecklist();
      return;
    }

    // Picking item for waiting customer during open business
    if (shopPhase === 'open' && cust.phase === 'waiting' && cust.subStep === 'pick' && slot.skuId) {
      const wanted = cust.items.find((i) => !i.picked && !i.wantCold && !i.isIceCream && !i.isHotFood && i.id === slot.skuId);
      if (!wanted) {
        showToast('呢格貨唔係街坊而家要買嘅，跟住金黃色光標拎啦！');
        return;
      }
      if (!consumeItemStock(save.inventory, wanted.id, false)) {
        audio.playError();
        showToast(`❌ ${wanted.name} 賣晒喇！可撳「賣晒唔好意思」或落閘入貨！`);
        refreshCustomerDrawer();
        return;
      }
      wanted.picked = true;
      audio.playPop();
      spawnFloatPopup(`✅ 拎到 ${wanted.name}！`, 'mint');
      shopScene.updateShelfStockBadges(save.inventory);
      checkAllPicked();
      return;
    }

    if (slot.skuId) {
      const sku = SKU_BY_ID[slot.skuId];
      const qty = getItemStockCount(save.inventory, slot.skuId, false);
      showToast(`🛍️ ${sku?.name}（室溫庫存：${qty}）`);
    }
    return;
  }

  if (type === 'fridge') {
    if (!shopScene.fridgeColdOn) {
      shopScene.fridgeColdOn = true;
      shopScene.updateTimeAndWeatherVisuals(currentHour, weatherMode);
      audio.playPop();
      spawnFloatPopup('❄️ 雪櫃 2°C 極速製冷開啟！', 'sky');
      updatePrepChecklist();
      return;
    }
    if (shopPhase === 'open' && cust.phase === 'waiting' && cust.subStep === 'pick') {
      const wantedCold = cust.items.find((i) => !i.picked && i.wantCold);
      if (wantedCold) {
        if (!consumeItemStock(save.inventory, wantedCold.id, true)) {
          audio.playError();
          showToast(`❌ ${wantedCold.name} 雪櫃賣晒喇！`);
          refreshCustomerDrawer();
          return;
        }
        wantedCold.picked = true;
        audio.playBottleClink();
        spawnFloatPopup(`❄️ 拎到冰凍 ${wantedCold.name}！`, 'sky');
        checkAllPicked();
        return;
      }
    }
    showToast(`❄️ 雙門 2°C 雪櫃現存凍飲共 ${getTotalDrinkStock(save.inventory, true)} 支`);
    return;
  }

  if (type === 'icecream_freezer') {
    if (shopPhase === 'open' && cust.phase === 'waiting' && cust.subStep === 'pick') {
      const wantedIce = cust.items.find((i) => !i.picked && i.isIceCream);
      if (wantedIce) {
        if (!consumeItemStock(save.inventory, wantedIce.id, false)) {
          audio.playError();
          showToast('❌ 牛奶公司雪糕杯賣晒喇！');
          refreshCustomerDrawer();
          return;
        }
        wantedIce.picked = true;
        audio.playPop();
        spawnFloatPopup('🍦 拎到牛奶公司雪糕杯！', 'sky');
        checkAllPicked();
        return;
      }
    }
    showToast(`🍦 牛奶公司雪糕櫃現存 ${getItemStockCount(save.inventory, 'ice_cream', false)} 杯`);
    return;
  }

  if (type === 'fishball_warmer') {
    if (shopPhase === 'open' && cust.phase === 'waiting' && cust.subStep === 'pick') {
      const wantedHot = cust.items.find((i) => !i.picked && i.isHotFood);
      if (wantedHot) {
        if (!consumeItemStock(save.inventory, wantedHot.id, false)) {
          audio.playError();
          showToast(`❌ ${wantedHot.name} 材料賣晒喇！請批發補貨！`);
          refreshCustomerDrawer();
          return;
        }
        wantedHot.picked = true;
        audio.playSizzle();
        spawnFloatPopup(`🍢 預備好 ${wantedHot.name} 材料！`, 'gold');
        checkAllPicked();
        return;
      }
    }
    const fb = getItemStockCount(save.inventory, 'curry_fishball', false);
    const sm = getItemStockCount(save.inventory, 'fish_siumai', false);
    showToast(`🍢 魚蛋燒賣保溫爐：咖喱魚蛋 ×${fb}｜魚肉燒賣 ×${sm}`);
    return;
  }

  if (type === 'cash_register') {
    if (cust.phase === 'waiting' && cust.subStep === 'change') {
      cust.registerOpened = true;
      cust.drawerOpen = true;
      shopScene.registerDrawerOpen = true;
      audio.playCashRegister();
      spawnFloatPopup('🧾 收銀機錢箱彈開！請找續', 'gold');
      refreshCustomerDrawer();
      return;
    }
    audio.playPop();
    showToast('🧾 懷舊收銀機：等街坊落完單準備找續時再點擊彈箱！');
    return;
  }

  if (type === 'customer') {
    if (cust.phase === 'waiting') {
      cust.drawerOpen = true;
      refreshCustomerDrawer();
    }
  }
}

function checkAllPicked(): void {
  const allDone = cust.items.every((i) => i.picked);
  if (allDone) {
    advanceAfterPick();
  } else {
    refreshCustomerDrawer();
  }
}

// === CONTROLS (Mobile-First Floating Left-Half Joystick + Right-Drag Look) ===
const controls = new MobileFirstControls(canvasContainer, joyZone, joyKnob, {
  onTapInteract: handleWorldTap,
  onUnlockAudio: () => audio.unlock(),
  isUiBlocking: isAnyModalOpen,
});
controls.applySettings(
  save.settings.joySize,
  save.settings.lookSens,
  save.settings.invertX,
  save.settings.invertY,
);

// === WHOLESALE MODAL LOGIC ===
function openWholesaleModal(forTomorrow: boolean): void {
  wholesaleForTomorrow = forTomorrow;
  wholesaleCart = {};
  controls.releaseAll();
  renderWholesaleModal();
  wholesaleModal.classList.add('open');
}

function renderWholesaleModal(): void {
  const preview = wholesaleForTomorrow
    ? getNextDayPreview(save)
    : {
        nextDay: save.day,
        nextMonth: save.month,
        nextWeekday: save.weekday,
        trend: getDailyCommunityTrend(save.day, save.month, save.weekday),
      };
  const trend = preview.trend;
  const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);

  $('ws-trend-banner').innerHTML =
    `<strong>${trend.season.icon} ${trend.season.label} · ${trend.weekdayLabel}｜${trend.title}</strong><br/>` +
    `${trend.hint}<br/>` +
    `<span style="color:#047857;font-weight:900;">` +
    `${bonuses.wholesaleDiscountPct > 0 ? `🎁 圖鑑折扣 -${bonuses.wholesaleDiscountPct}%　` : ''}` +
    `${save.wholesaleCredit > 0 ? `🍾 退樽批發回贈可用：HK$${save.wholesaleCredit}` : ''}` +
    `</span>`;

  const listEl = $('ws-item-list');
  listEl.innerHTML = '';

  STOCK_CATALOG.forEach((sku) => {
    const isHot =
      trend.hotIds.includes(sku.id) || (sku.isIceCream && trend.season.key === 'summer');
    const row = document.createElement('div');
    row.className = 'item-card';

    if (sku.isDrink) {
      const coldStock = getItemStockCount(save.inventory, sku.id, true);
      const roomStock = getItemStockCount(save.inventory, sku.id, false);
      const coldQty = wholesaleCart[`${sku.id}:cold`] ?? 0;
      const roomQty = wholesaleCart[`${sku.id}:room`] ?? 0;
      row.innerHTML = `
        <div class="item-card-row">
          <div><strong>${sku.name}</strong> ${isHot ? '<span class="hot-tag">🔥 熱賣</span>' : ''}</div>
          <span style="font-size:11px;font-weight:800;color:var(--ink-soft);">入貨 $${sku.cost} → 售 $${sku.price}</span>
        </div>
        <div class="item-card-row" style="font-size:11.5px;font-weight:800;">
          <span>❄️凍飲存貨：${coldStock}｜🌡️室溫存貨：${roomStock}</span>
        </div>
        <div class="item-card-row">
          <div class="stepper">
            <span>❄️凍</span>
            <button type="button" class="step-btn" data-k="${sku.id}:cold" data-d="-1">−</button>
            <span>${coldQty}</span>
            <button type="button" class="step-btn" data-k="${sku.id}:cold" data-d="1">+</button>
          </div>
          <div class="stepper">
            <span>🌡️室溫</span>
            <button type="button" class="step-btn" data-k="${sku.id}:room" data-d="-1">−</button>
            <span>${roomQty}</span>
            <button type="button" class="step-btn" data-k="${sku.id}:room" data-d="1">+</button>
          </div>
        </div>
      `;
    } else {
      const stock = getItemStockCount(save.inventory, sku.id, false);
      const qty = wholesaleCart[`${sku.id}:qty`] ?? 0;
      row.innerHTML = `
        <div class="item-card-row">
          <div><strong>${sku.isHotFood ? '🍢 ' : sku.isIceCream ? '🍦 ' : ''}${sku.name}</strong> ${isHot ? '<span class="hot-tag">🔥 熱賣</span>' : ''}</div>
          <span style="font-size:11px;font-weight:800;color:var(--ink-soft);">入貨 $${sku.cost} → 售 $${sku.price}</span>
        </div>
        <div class="item-card-row">
          <span style="font-size:11.5px;font-weight:800;${stock === 0 ? 'color:#BE123C;' : ''}">現有庫存：${stock === 0 ? '賣晒！' : stock}</span>
          <div class="stepper">
            <button type="button" class="step-btn" data-k="${sku.id}:qty" data-d="-1">−</button>
            <span>${qty}</span>
            <button type="button" class="step-btn" data-k="${sku.id}:qty" data-d="1">+</button>
          </div>
        </div>
      `;
    }
    listEl.appendChild(row);
  });

  listEl.querySelectorAll<HTMLButtonElement>('.step-btn').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.k!;
      const d = Number(btn.dataset.d);
      wholesaleCart[k] = Math.max(0, (wholesaleCart[k] ?? 0) + d);
      audio.playPop();
      renderWholesaleModal();
    };
  });

  const totals = computeWholesaleTotal(wholesaleCart, bonuses.wholesaleDiscountPct, save.wholesaleCredit);
  $('ws-cash-summary').textContent =
    `現金 HK$${save.cash}｜實付 HK$${totals.finalCost}` +
    (totals.creditUsed > 0 ? ` (已扣回贈 $${totals.creditUsed})` : '');
  const confirmBtn = $<HTMLButtonElement>('btn-ws-confirm');
  confirmBtn.disabled = totals.rawTotal <= 0 || totals.finalCost > save.cash;
}

// === UPGRADES MODAL ===
function renderUpgradesModal(): void {
  const list = $('upgrade-list');
  list.innerHTML = '';
  UPGRADE_DEFS.forEach((upg) => {
    const owned = save.upgrades[upg.id];
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="item-card-row">
        <strong>${upg.icon} ${upg.name}</strong>
        <button type="button" class="sb-btn ${owned ? '' : 'mint'}" ${owned || save.cash < upg.price ? 'disabled' : ''}>
          ${owned ? '✅ 已安裝' : `購買 HK$${upg.price}`}
        </button>
      </div>
      <div style="font-size:11.5px;font-weight:700;color:var(--ink-soft);">${upg.desc}</div>
    `;
    const btn = card.querySelector('button')!;
    btn.onclick = () => {
      if (save.upgrades[upg.id] || save.cash < upg.price) return;
      save.cash -= upg.price;
      save.upgrades[upg.id] = true;
      shopScene.syncUpgrades(save.upgrades);
      saveShopProgress(save);
      audio.playSuccess();
      pulseCashHud();
      spawnFloatPopup(`🛠️ 已安裝【${upg.name}】！`, 'gold');
      updateTopHud();
      renderUpgradesModal();
    };
    list.appendChild(card);
  });
}

// === CREDIT LEDGER MODAL (街坊賒數簿) ===
function renderLedgerModal(): void {
  const list = $('ledger-list');
  list.innerHTML = '';
  if (save.creditLedger.length === 0) {
    list.innerHTML = `<div class="item-card" style="text-align:center;font-weight:800;">暫時未有街坊賒數紀錄！熟客好感夠高就有機會問你寫數。</div>`;
    return;
  }
  save.creditLedger.slice(0, 14).forEach((entry) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    const overdue = !entry.repaid && save.day >= entry.dueDay;
    card.innerHTML = `
      <div class="item-card-row">
        <strong>${entry.customerName} · HK$${entry.amount}</strong>
        <span class="hot-tag" style="background:${entry.repaid ? '#7DE5C3' : overdue ? '#FDA4AF' : '#FFD15C'};">
          ${entry.repaid ? '✅ 已連利是清數' : overdue ? '🔔 到期可收數' : `第${entry.dueDay}日還款`}
        </span>
      </div>
      <div style="font-size:11.5px;font-weight:700;color:var(--ink-soft);">
        第${entry.dayIssued}日記數：${entry.note}
      </div>
    `;
    if (overdue) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sb-btn mint';
      btn.textContent = '📞 親切提街坊還數（收回本金 + 25% 人情利是！）';
      btn.onclick = () => {
        const res = repayCreditEntry(save, entry.id);
        dayStats.creditRepaid += res.principal + res.tip;
        dayStats.gross += res.principal + res.tip;
        audio.playCoin();
        pulseCashHud();
        spawnFloatPopup(`💵 ${entry.customerName} 還數 +HK$${res.principal + res.tip}！`, 'mint');
        saveShopProgress(save);
        updateTopHud();
        renderLedgerModal();
      };
      card.appendChild(btn);
    }
    list.appendChild(card);
  });
}

// === COLLECTIBLES ALBUM MODAL (懷舊珍藏冊) ===
function renderCollectiblesModal(): void {
  const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);
  $('coll-modal-count').textContent = `${save.unlockedCollectibles.length}/${COLLECTIBLES.length}`;
  $('coll-perk-summary').textContent =
    `目前永久加成：貼士 +HK$${bonuses.tipFlat}｜耐性 +${bonuses.patiencePct}%｜煮食黃金區 +${bonuses.cookWindowBonus}%｜批發折扣 -${bonuses.wholesaleDiscountPct}%｜扭蛋 +$${bonuses.gachaBonus}`;

  const grid = $('collectibles-grid');
  grid.innerHTML = '';
  COLLECTIBLES.forEach((c) => {
    const owned = save.unlockedCollectibles.includes(c.id);
    const tile = document.createElement('div');
    tile.className = `coll-tile ${owned ? '' : 'locked'}`;
    tile.innerHTML = `
      <div class="coll-icon">${owned ? c.icon : '❓'}</div>
      <div class="coll-name">${owned ? c.name : '未解鎖懷舊珍藏'}</div>
      <div class="coll-perk">${owned ? c.perkLabel : '繼續營業／扭蛋解鎖'}</div>
      <div style="font-size:10.5px;font-weight:700;color:var(--ink-soft);">${owned ? c.lore : '???'}</div>
    `;
    grid.appendChild(tile);
  });
}

// === SETTINGS MODAL ===
function syncSettingsUI(): void {
  const s = save.settings;
  ($('slider-walk-speed') as HTMLInputElement).value = String(s.walkSpeed);
  $('val-walk-speed').textContent = s.walkSpeed.toFixed(2);
  ($('slider-look-sens') as HTMLInputElement).value = String(s.lookSens);
  $('val-look-sens').textContent = s.lookSens.toFixed(2);
  ($('slider-joy-size') as HTMLInputElement).value = String(s.joySize);
  $('val-joy-size').textContent = `${s.joySize}px`;
  ($('slider-sfx-vol') as HTMLInputElement).value = String(s.sfxVol);
  $('val-sfx-vol').textContent = `${Math.round(s.sfxVol * 100)}%`;
  ($('slider-bgm-vol') as HTMLInputElement).value = String(s.bgmVol);
  $('val-bgm-vol').textContent = `${Math.round(s.bgmVol * 100)}%`;

  $('btn-toggle-bloom').textContent = s.bloomEnabled ? '開啟' : '關閉';
  $('btn-toggle-bloom').className = s.bloomEnabled ? 'sb-btn mint' : 'sb-btn';

  $('btn-voice-mode').textContent =
    s.voiceMode === 'tts' ? '廣東話 TTS' : s.voiceMode === 'blip' ? '可愛音效' : '關閉語音';

  $('btn-perf-toggle').textContent = s.showPerf ? '開啟' : '關閉';
  perfPill.classList.toggle('visible', s.showPerf);
}

// === EVENT WIRING ===
const startGameHandler = (e?: Event) => {
  if (e) e.preventDefault();
  if (gameStarted) return;
  gameStarted = true;
  introOpen = false;
  introOverlay.classList.add('hidden');
  introOverlay.style.display = 'none';
  try {
    audio.unlock();
    audio.playDoorChime();
  } catch {
    // Audio optional
  }
  beginDayPrepPhase();
};
const startBtnEl = $('start-btn');
startBtnEl.addEventListener('click', startGameHandler);
startBtnEl.addEventListener('touchend', startGameHandler, { passive: false });

btnPrepToggle.onclick = () => {
  const col = prepCard.classList.toggle('collapsed');
  btnPrepToggle.textContent = col ? '展開' : '收起';
};

const handleShutterToggle = () => {
  audio.unlock();
  if (shopPhase === 'prep') {
    openShopForBusiness();
  } else if (shopPhase === 'open') {
    settleCurrentDay(currentHour < save.closeHour - 0.15);
  }
};
btnShutterDoor.onclick = handleShutterToggle;
btnPrepOpen.onclick = handleShutterToggle;

$('btn-quick-place').onclick = () => {
  if (!heldSku) return;
  const empty = shopScene.shelfSlots.find((s) => !s.skuId);
  if (!empty) {
    showToast('貨架已滿！');
    return;
  }
  shopScene.placeSkuOnSlot(empty, heldSku);
  audio.playPop();
  spawnFloatPopup(`📦 【${heldSku.shortName}】快速上架！`, 'mint');
  heldSku = null;
  updateHoldingBanner();
  shopScene.updateShelfStockBadges(save.inventory);
  updatePrepChecklist();
};

$('btn-drop-cancel').onclick = () => {
  if (!heldSku) return;
  boxQueue.unshift(heldSku);
  heldSku = null;
  shopScene.boxBeacon.visible = true;
  updateHoldingBanner();
  audio.playPop();
};

customerPill.onclick = () => {
  cust.drawerOpen = true;
  refreshCustomerDrawer();
};
$('btn-cust-collapse').onclick = () => {
  cust.drawerOpen = false;
  refreshCustomerDrawer();
};

btnSoldoutApology.onclick = () => {
  if (cust.phase !== 'waiting') return;
  comboCount = 0;
  dayStats.missed++;
  cust.drawerOpen = false;
  cust.phase = 'leaving';
  cust.leaveReason = 'soldout';
  shopScene.primaryCustomer.setMood('impatient');
  shopScene.primaryCustomer.setOrderBadge('😅', '下次再買', '#FDA4AF');
  audio.playError();
  showToast('🙇 已禮貌向街坊致歉，記得批發補貨呀！');
  updateTopHud();
  refreshCustomerDrawer();
};

btnOpenWorkbench.onclick = () => {
  if (!cust.prepTask) return;
  controls.releaseAll();
  const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);
  const warmerBonus = save.upgrades.warmer ? 10 : 0;
  runTactileWorkbench(
    workbenchModal,
    cust.prepTask,
    audio,
    bonuses.cookWindowBonus + warmerBonus,
    (res) => {
      cust.extraTip += res.bonusTip;
      spawnFloatPopup(res.summary, res.perfect ? 'gold' : 'mint');
      cust.subStep = cust.wantsCredit ? 'credit_or_change' : 'change';
      refreshCustomerDrawer();
    },
  );
};

btnAllowCredit.onclick = () => finalizeCustomerTransaction(true);
btnCashOnly.onclick = () => {
  cust.subStep = 'change';
  refreshCustomerDrawer();
};

$('coin-buttons')
  .querySelectorAll<HTMLButtonElement>('button[data-coin]')
  .forEach((btn) => {
    btn.onclick = () => {
      if (!cust.registerOpened) {
        audio.playError();
        triggerHaptic(30);
        showToast('🔒 請先點擊櫃檯左邊【3D 收銀機】彈開錢箱！');
        return;
      }
      const val = Number(btn.dataset.coin);
      cust.changeGiven += val;
      const due = Math.max(0, cust.paidAmount - cust.billTotal);
      if (cust.changeGiven > due) {
        audio.playError();
        triggerHaptic([40, 30, 40]);
      } else {
        audio.playCoin();
      }
      refreshCustomerDrawer();
    };
  });

btnChangeClear.onclick = () => {
  cust.changeGiven = 0;
  audio.playPop();
  refreshCustomerDrawer();
};

btnServeCust.onclick = () => finalizeCustomerTransaction(false);

// Bottom Bar Modals
btnWholesale.onclick = () => openWholesaleModal(false);
$('btn-close-wholesale').onclick = () => wholesaleModal.classList.remove('open');
$('btn-ws-clear').onclick = () => {
  wholesaleCart = {};
  renderWholesaleModal();
};
$('btn-ws-fill-out').onclick = () => {
  STOCK_CATALOG.forEach((sku) => {
    if (sku.isDrink) {
      if (getItemStockCount(save.inventory, sku.id, true) === 0) wholesaleCart[`${sku.id}:cold`] = 3;
      if (getItemStockCount(save.inventory, sku.id, false) === 0) wholesaleCart[`${sku.id}:room`] = 2;
    } else if (getItemStockCount(save.inventory, sku.id, false) === 0) {
      wholesaleCart[`${sku.id}:qty`] = 3;
    }
  });
  audio.playPop();
  renderWholesaleModal();
};
$('btn-ws-fill-hot').onclick = () => {
  const preview = wholesaleForTomorrow
    ? getNextDayPreview(save).trend
    : getDailyCommunityTrend(save.day, save.month, save.weekday);
  STOCK_CATALOG.forEach((sku) => {
    if (preview.hotIds.includes(sku.id) || (sku.isIceCream && preview.season.key === 'summer')) {
      if (sku.isDrink) {
        const k = preview.season.key === 'winter' ? `${sku.id}:room` : `${sku.id}:cold`;
        wholesaleCart[k] = (wholesaleCart[k] ?? 0) + 3;
      } else {
        wholesaleCart[`${sku.id}:qty`] = (wholesaleCart[`${sku.id}:qty`] ?? 0) + 3;
      }
    }
  });
  audio.playPop();
  renderWholesaleModal();
};
$('btn-ws-confirm').onclick = () => {
  const bonuses = computeCollectibleBonuses(save.unlockedCollectibles);
  const totals = computeWholesaleTotal(wholesaleCart, bonuses.wholesaleDiscountPct, save.wholesaleCredit);
  if (totals.rawTotal <= 0 || totals.finalCost > save.cash) return;

  save.cash -= totals.finalCost;
  save.wholesaleCredit = Math.max(0, save.wholesaleCredit - totals.creditUsed);
  dayStats.wholesaleSpent += totals.finalCost;

  for (const [k, qty] of Object.entries(wholesaleCart)) {
    if (qty <= 0) continue;
    const [skuId, kind] = k.split(':');
    addItemStock(save.inventory, skuId, qty, kind === 'cold');
  }
  shopScene.updateShelfStockBadges(save.inventory);
  saveShopProgress(save);
  wholesaleModal.classList.remove('open');
  audio.playSuccess();
  pulseCashHud();
  spawnFloatPopup(`📦 批發入貨成功！(-HK$${totals.finalCost})`, 'gold');
  updateTopHud();
};

btnUpgrade.onclick = () => {
  controls.releaseAll();
  renderUpgradesModal();
  upgradeModal.classList.add('open');
};
$('btn-close-upgrade').onclick = () => upgradeModal.classList.remove('open');

btnLedger.onclick = () => {
  controls.releaseAll();
  renderLedgerModal();
  ledgerModal.classList.add('open');
};
$('btn-close-ledger').onclick = () => ledgerModal.classList.remove('open');

btnCollectibles.onclick = () => {
  controls.releaseAll();
  renderCollectiblesModal();
  collectiblesModal.classList.add('open');
};
$('btn-close-collectibles').onclick = () => collectiblesModal.classList.remove('open');

btnLayNewspaper.onclick = () => {
  shopScene.setNewspaperMat(true);
  audio.playPop();
  spawnFloatPopup('📰 已喺門口鋪好舊報紙防滑！', 'sky');
  updateTopHud();
};

$('btn-settle-wholesale').onclick = () => openWholesaleModal(true);
$('btn-next-day').onclick = advanceToNextDay;

btnSettings.onclick = () => {
  controls.releaseAll();
  syncSettingsUI();
  settingsModal.classList.add('open');
};
$('btn-close-settings').onclick = () => settingsModal.classList.remove('open');
$('btn-done-settings').onclick = () => {
  saveShopProgress(save);
  settingsModal.classList.remove('open');
  showToast('✅ 設定已儲存！');
};

const bindSlider = (id: string, cb: (v: number) => void) => {
  const el = $(id) as HTMLInputElement;
  el.oninput = () => {
    cb(parseFloat(el.value));
    syncSettingsUI();
  };
};
bindSlider('slider-walk-speed', (v) => (save.settings.walkSpeed = v));
bindSlider('slider-look-sens', (v) => {
  save.settings.lookSens = v;
  controls.applySettings(save.settings.joySize, v, save.settings.invertX, save.settings.invertY);
});
bindSlider('slider-joy-size', (v) => {
  save.settings.joySize = Math.round(v);
  controls.applySettings(save.settings.joySize, save.settings.lookSens, save.settings.invertX, save.settings.invertY);
});
bindSlider('slider-sfx-vol', (v) => {
  save.settings.sfxVol = v;
  audio.applySettings(save.settings);
});
bindSlider('slider-bgm-vol', (v) => {
  save.settings.bgmVol = v;
  audio.applySettings(save.settings);
});

$('btn-toggle-bloom').onclick = () => {
  save.settings.bloomEnabled = !save.settings.bloomEnabled;
  shopScene.bloomEnabled = save.settings.bloomEnabled;
  syncSettingsUI();
};
$('btn-voice-mode').onclick = () => {
  const next = save.settings.voiceMode === 'tts' ? 'blip' : save.settings.voiceMode === 'blip' ? 'off' : 'tts';
  save.settings.voiceMode = next;
  audio.applySettings(save.settings);
  syncSettingsUI();
};
$('btn-perf-toggle').onclick = () => {
  save.settings.showPerf = !save.settings.showPerf;
  syncSettingsUI();
};
$('btn-reset-save').onclick = () => {
  if (!window.confirm('確定要重置《聯發士多》所有存檔從第 1 日重新開始？')) return;
  save = makeDefaultSaveData();
  saveShopProgress(save);
  shopScene.syncUpgrades(save.upgrades);
  shopScene.bottleCrate.setCount(0);
  settingsModal.classList.remove('open');
  beginDayPrepPhase();
  showToast('🔄 存檔已重置，歡迎重新開張！');
};

btnAudio.onclick = () => {
  audio.unlock();
  audio.setEnabled(!audio.enabled);
  btnAudio.textContent = audio.enabled ? '🔊' : '🔇';
};

// Escape closes open modal
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    [wholesaleModal, upgradeModal, ledgerModal, collectiblesModal, settingsModal].forEach((m) =>
      m.classList.remove('open'),
    );
  }
});

window.addEventListener('resize', () => {
  shopScene.resize(window.innerWidth, window.innerHeight);
});

// === WAYFINDER PROJECTION ===
const wayfinderVec = new THREE.Vector3();
function updateOffscreenWayfinder(): void {
  if (shopPhase !== 'open' || cust.phase !== 'waiting') {
    wayfinderEl.style.display = 'none';
    return;
  }
  let targetPos: THREE.Vector3 | null = null;
  let label = '';

  if (cust.subStep === 'pick') {
    const missing = cust.items.find((i) => !i.picked);
    if (missing) {
      if (missing.isHotFood) {
        targetPos = new THREE.Vector3(SPATIAL_LAYOUT.fishballWarmer.x, 1.3, SPATIAL_LAYOUT.fishballWarmer.z);
        label = '🍢 魚蛋燒賣爐';
      } else if (missing.isIceCream) {
        targetPos = new THREE.Vector3(SPATIAL_LAYOUT.iceCreamBeacon.x, 1.1, SPATIAL_LAYOUT.iceCreamBeacon.z);
        label = '🍦 牛奶公司雪糕櫃';
      } else if (missing.wantCold) {
        targetPos = new THREE.Vector3(SPATIAL_LAYOUT.fridge.x + 0.5, 1.2, SPATIAL_LAYOUT.fridge.z);
        label = '❄️ 2°C 汽水雪櫃';
      } else {
        const slot = shopScene.shelfSlots.find((s) => s.skuId === missing.id);
        if (slot) {
          targetPos = slot.pos.clone();
          label = `🛍️ ${missing.name}`;
        }
      }
    }
  } else if (cust.subStep === 'change' && !cust.registerOpened) {
    targetPos = new THREE.Vector3(SPATIAL_LAYOUT.cashRegister.x, 1.3, SPATIAL_LAYOUT.cashRegister.z);
    label = '🧾 3D 收銀機';
  }

  if (!targetPos) {
    wayfinderEl.style.display = 'none';
    return;
  }

  wayfinderVec.copy(targetPos).project(shopScene.camera);
  const behind = wayfinderVec.z > 1;
  const offLeft = wayfinderVec.x < -0.92;
  const offRight = wayfinderVec.x > 0.92;

  if (!behind && !offLeft && !offRight && Math.abs(wayfinderVec.y) < 0.92) {
    wayfinderEl.style.display = 'none';
    return;
  }

  wayfinderEl.style.display = 'flex';
  if (behind || offLeft) {
    wayfinderEl.className = 'left';
    wayfinderEl.textContent = `⬅️ ${label}`;
  } else if (offRight) {
    wayfinderEl.className = 'right';
    wayfinderEl.textContent = `${label} ➡️`;
  } else {
    wayfinderEl.className = 'center';
    wayfinderEl.textContent = `⬆️ ${label}`;
  }
}

// === MAIN ANIMATION LOOP ===
let lastFrameTime = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;
let visualRefreshTimer = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  const elapsed = now / 1000;

  // FPS display
  fpsAcc += dt;
  fpsFrames++;
  if (fpsAcc >= 0.6) {
    if (save.settings.showPerf) {
      perfPill.textContent = `${Math.round(fpsFrames / fpsAcc)} FPS`;
    }
    fpsAcc = 0;
    fpsFrames = 0;
  }

  // Gentle scenic camera drift while title overlay is open
  if (introOpen) {
    shopScene.camera.position.set(Math.sin(elapsed * 0.35) * 0.45, 1.58, 2.35);
    shopScene.camera.rotation.order = 'YXZ';
    shopScene.camera.rotation.y = Math.sin(elapsed * 0.25) * 0.22;
    shopScene.camera.rotation.x = -0.06;
  } else {
    // Player movement from floating left-half joystick
    shopScene.camera.rotation.order = 'YXZ';
    shopScene.camera.rotation.y = controls.yaw;
    shopScene.camera.rotation.x = controls.pitch;

    if (!isAnyModalOpen() && (Math.abs(controls.moveX) > 0.02 || Math.abs(controls.moveY) > 0.02)) {
      const forwardX = -Math.sin(controls.yaw);
      const forwardZ = -Math.cos(controls.yaw);
      const rightX = Math.cos(controls.yaw);
      const rightZ = -Math.sin(controls.yaw);

      const speed = save.settings.walkSpeed;
      const vx = (forwardX * controls.moveY + rightX * controls.moveX) * speed * dt;
      const vz = (forwardZ * controls.moveY + rightZ * controls.moveX) * speed * dt;

      if (shopScene.isWalkable(shopScene.camera.position.x + vx, shopScene.camera.position.z)) {
        shopScene.camera.position.x += vx;
      }
      if (shopScene.isWalkable(shopScene.camera.position.x, shopScene.camera.position.z + vz)) {
        shopScene.camera.position.z += vz;
      }
    }
  }

  // Shop Cat Lucky Buff countdown
  if (catBuffTimer > 0) {
    catBuffTimer = Math.max(0, catBuffTimer - dt);
    if (catBuffTimer === 0) updateTopHud();
  }

  // Open Business Clock & Customer State Machine
  if (shopPhase === 'open') {
    const timeScale = 0.075; // ~160s for a 12-hour full day
    currentHour += dt * timeScale;
    visualRefreshTimer += dt;
    if (visualRefreshTimer >= 0.45) {
      visualRefreshTimer = 0;
      shopScene.updateTimeAndWeatherVisuals(currentHour, weatherMode);
      updateTopHud();
    }

    if (currentHour >= save.closeHour) {
      settleCurrentDay(false);
    }

    // Queue Customer AI
    if (queueCust.phase === 'idle' && cust.phase === 'waiting' && Math.random() < dt * 0.14) {
      const qp = pickNextProfile(cust.profile?.id);
      queueCust.profile = qp;
      queueCust.phase = 'entering';
      shopScene.queueCustomer.applyProfile(qp, 'normal');
      shopScene.queueCustomer.group.position.set(0.98, 0, -4.6);
      shopScene.queueCustomer.group.visible = true;
    } else if (queueCust.phase === 'entering') {
      const pos = shopScene.queueCustomer.group.position;
      pos.z += dt * 1.45;
      shopScene.queueCustomer.animate(elapsed, true, false);
      if (pos.z >= SPATIAL_LAYOUT.customerQueueSpot.z) {
        pos.z = SPATIAL_LAYOUT.customerQueueSpot.z;
        queueCust.phase = 'queued';
      }
    } else if (queueCust.phase === 'queued') {
      shopScene.queueCustomer.animate(elapsed, false, false);
    }

    // Primary Customer AI
    if (cust.phase === 'idle') {
      cust.spawnCooldown -= dt * (save.upgrades.neon ? 1.3 : 1.0) * (catBuffTimer > 0 ? 1.25 : 1.0);
      if (cust.spawnCooldown <= 0 && shopScene.shutterMesh.position.y > 2.6) {
        if (queueCust.phase === 'queued' && queueCust.profile) {
          const qp = queueCust.profile;
          queueCust.phase = 'idle';
          queueCust.profile = null;
          shopScene.queueCustomer.group.visible = false;
          spawnPrimaryCustomer(qp);
          shopScene.primaryCustomer.group.position.set(0.98, 0, SPATIAL_LAYOUT.customerQueueSpot.z);
        } else {
          spawnPrimaryCustomer();
        }
      }
    } else if (cust.phase === 'entering') {
      const pos = shopScene.primaryCustomer.group.position;
      const target = SPATIAL_LAYOUT.customerWaitSpot;
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        pos.set(target.x, 0, target.z);
        shopScene.primaryCustomer.group.rotation.y = 0;
        cust.phase = 'waiting';
        cust.drawerOpen = true;

        // Auto-repay overdue credit ledger if this customer owes us money!
        if (cust.profile) {
          const dueEntry = getUnpaidCreditForCustomer(save, cust.profile.id);
          if (dueEntry) {
            const rep = repayCreditEntry(save, dueEntry.id);
            dayStats.creditRepaid += rep.principal + rep.tip;
            dayStats.gross += rep.principal + rep.tip;
            audio.playCoin();
            pulseCashHud();
            spawnFloatPopup(`📒 ${cust.profile.name} 主動還數 +HK$${rep.principal + rep.tip}！`, 'gold');
          }
          // Glass bottle deposit return!
          if (cust.returningBottle) {
            save.bottlesInCrate = Math.min(12, save.bottlesInCrate + 1);
            dayStats.bottlesReturned++;
            shopScene.bottleCrate.setCount(save.bottlesInCrate);
            audio.playBottleClink();
            spawnFloatPopup('🍾 街坊退還空玻璃樽（點擊紅膠箱回按金）', 'sky');
          }
          saveShopProgress(save);
          updateTopHud();
        }

        refreshCustomerDrawer();
      } else {
        const step = Math.min(dist, dt * 1.75);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        shopScene.primaryCustomer.group.rotation.y = Math.atan2(dx, dz);
        shopScene.primaryCustomer.animate(elapsed, true, false);
      }
    } else if (cust.phase === 'waiting') {
      shopScene.primaryCustomer.animate(elapsed, false, cust.subStep === 'chat');
      // Slower patience drain during chat/workbench (35%) per GDD!
      const drainMult =
        cust.subStep === 'chat' || workbenchModal.classList.contains('open') ? 0.35 : 1.0;
      cust.patience = Math.max(0, cust.patience - dt * 1.45 * drainMult);
      const pct = (cust.patience / cust.maxPatience) * 100;
      custPatienceFill.style.width = `${pct.toFixed(1)}%`;
      custPatienceFill.classList.toggle('low', pct < 30);
      orderListHud.classList.toggle('urgent', pct < 30);

      if (pct < 30) {
        shopScene.primaryCustomer.setMood('impatient');
      }
      if (cust.patience <= 0) {
        comboCount = 0;
        dayStats.missed++;
        cust.drawerOpen = false;
        cust.phase = 'leaving';
        cust.leaveReason = 'impatient';
        shopScene.primaryCustomer.setOrderBadge('😤', '等太耐喇', '#FDA4AF');
        audio.playError();
        showToast(`😅 ${cust.profile?.name} 等得太耐走咗！`);
        updateTopHud();
        refreshCustomerDrawer();
      }
    } else if (cust.phase === 'leaving') {
      const pos = shopScene.primaryCustomer.group.position;
      pos.z -= dt * 1.85;
      shopScene.primaryCustomer.group.rotation.y = Math.PI;
      shopScene.primaryCustomer.animate(elapsed, true, false);
      if (pos.z <= -4.7) {
        shopScene.primaryCustomer.group.visible = false;
        shopScene.primaryCustomer.hideOrderBadge();
        cust.phase = 'idle';
        cust.profile = null;
        cust.spawnCooldown = 2.2;
      }
    }
  }

  updateOffscreenWayfinder();
  shopScene.stepAnimations(dt, elapsed, () => audio.playThunder());
  shopScene.render();
}

// Kick off animation loop & initial HUD state
syncShutterButtons();
updateTopHud();
requestAnimationFrame(animate);
