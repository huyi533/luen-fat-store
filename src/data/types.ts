export type WeatherMode = 'clear' | 'rain' | 'storm' | 'typhoon';
export type ShopPhase = 'prep' | 'open' | 'closed';
export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

export type ProductKind =
  | 'glass_vitasoy'
  | 'carton_straw'
  | 'glass_soda'
  | 'ice_cream'
  | 'snack_bag'
  | 'flat_pack'
  | 'candy_roll'
  | 'noodle_pack'
  | 'fishball_skewer'
  | 'siumai_skewer';

export interface ProductSKU {
  id: string;
  name: string;
  shortName: string;
  kind: ProductKind;
  bg: string;
  acc: string;
  price: number;
  cost: number;
  isDrink: boolean;
  isIceCream?: boolean;
  isHotFood?: boolean;
  hasBottleDeposit?: boolean;
  shelfBadgeColor?: string;
  description: string;
}

export interface InventoryItemState {
  cold?: number;
  room?: number;
  qty?: number;
}

export type InventoryMap = Record<string, InventoryItemState>;

export interface OrderItem {
  id: string;
  name: string;
  wantCold: boolean;
  isIceCream: boolean;
  isHotFood: boolean;
  price: number;
  picked: boolean;
}

export interface SeasonInfo {
  key: SeasonKey;
  label: string;
  icon: string;
  summary: string;
}

export interface CommunityTrend {
  id: string;
  title: string;
  hint: string;
  hotIds: string[];
  season: SeasonInfo;
  weekdayLabel: string;
  isWeekend: boolean;
}

export interface BusinessHoursOption {
  id: string;
  label: string;
  open: number;
  close: number;
  tag: string;
}

export interface UpgradeDef {
  id: 'tv' | 'fridge' | 'neon' | 'gacha' | 'raffle' | 'warmer';
  name: string;
  icon: string;
  price: number;
  desc: string;
}

export interface ChatChoice {
  text: string;
  reply: string;
  tone: 'good' | 'bad';
  affinityDelta: number;
  tipBonus: number;
}

export interface CustomerScenario {
  quote: string;
  choices: ChatChoice[];
}

export interface CustomerOutfit {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'bob' | 'spiky' | 'curly' | 'bun' | 'cap';
  shirt: string;
  accent: string;
  pants: string;
  isSkirt?: boolean;
  isShortSleeve?: boolean;
  hasGlasses?: boolean;
  hasMustache?: boolean;
}

export interface CustomerProfile {
  id: string;
  name: string;
  role: string;
  isWalkIn: boolean;
  portraitUrl?: string;
  voicePitch: number;
  voiceRate: number;
  favIds: string[];
  outfit: CustomerOutfit;
  scenarios: CustomerScenario[];
}

export interface CreditEntry {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  dayIssued: number;
  dueDay: number;
  repaid: boolean;
  note: string;
}

export interface CollectibleDef {
  id: string;
  name: string;
  icon: string;
  rarity: 'classic' | 'rare' | 'legend';
  lore: string;
  perkLabel: string;
  perkType: 'tip_flat' | 'patience_pct' | 'cook_window' | 'wholesale_disc' | 'gacha_bonus';
  perkValue: number;
}

export interface ShopUpgrades {
  tv: boolean;
  fridge: boolean;
  neon: boolean;
  gacha: boolean;
  raffle: boolean;
  warmer: boolean;
}

export interface ShopSettings {
  walkSpeed: number;
  lookSens: number;
  joySize: number;
  sfxVol: number;
  bgmVol: number;
  voiceVol: number;
  voiceMode: 'tts' | 'blip' | 'off';
  bloomEnabled: boolean;
  invertX: boolean;
  invertY: boolean;
  showPerf: boolean;
}

export interface DayStats {
  served: number;
  missed: number;
  chatRight: number;
  chatWrong: number;
  promoted: number;
  gross: number;
  wholesaleSpent: number;
  bottlesReturned: number;
  creditGiven: number;
  creditRepaid: number;
  hotFoodSold: number;
  maxCombo: number;
  earlyClosed: boolean;
}

export interface ShopSaveData {
  version: number;
  cash: number;
  day: number;
  month: number;
  weekday: number; // 0=Mon .. 6=Sun
  openHour: number;
  closeHour: number;
  totalServed: number;
  inventory: InventoryMap;
  upgrades: ShopUpgrades;
  affinity: Record<string, number>;
  promotedIds: string[];
  gachaCoins: number;
  bottlesInCrate: number;
  wholesaleCredit: number;
  creditLedger: CreditEntry[];
  unlockedCollectibles: string[];
  catLove: number;
  settings: ShopSettings;
}

export interface PrepTask {
  kind: 'jar' | 'bottle' | 'bag' | 'hotfood';
  title: string;
  itemName: string;
  jarId?: string;
  pieceBg?: string;
  hotFoodId?: 'curry_fishball' | 'fish_siumai';
  lore: string;
}
