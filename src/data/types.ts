export type WeatherMode = 'clear' | 'rain' | 'typhoon';
export type GameSpeed = 0 | 1 | 2;
export type SkuCategory = 'drink' | 'snack' | 'hotfood' | 'icecream';
export type FloorStyleId = 'wood' | 'checker' | 'mosaic';

export interface ProductDef {
  id: string;
  name: string;
  shortName: string;
  category: SkuCategory;
  icon: string;
  baseCost: number;
  basePrice: number;
  minPrice: number;
  maxPrice: number;
  prepTime: number; // seconds
  tags: string[];
  color: string;
  accent: string;
  hasBottleDeposit?: boolean;
  unlockStars: number;
  desc: string;
}

export interface ProductMenuState {
  enabled: boolean;
  price: number;
  stock: number;
  soldToday: number;
  rating: number; // 1.0 - 5.0 (boosted by hands-on cooking!)
}

export interface StaffDef {
  id: string;
  name: string;
  role: string;
  wage: number;
  hireCost: number;
  speed: number; // tiles/sec
  skill: number; // work speed multiplier
  charm: number; // satisfaction bonus
  shirtColor: string;
  vestColor: string;
  hairColor: string;
  skinColor: string;
  portraitUrl: string;
  quote: string;
}

export type JobType = 'cashier' | 'cook' | 'restock' | 'clean' | 'serve' | 'bottles';

export interface StaffEntity {
  id: string;
  def: StaffDef;
  x: number; // iso tile coords
  y: number;
  targetX: number;
  targetY: number;
  state: 'idle' | 'walking' | 'working';
  jobType: JobType | null;
  jobTargetId: string | null;
  workProgress: number; // 0..1
  workDuration: number;
  stamina: number; // 0..100
  walkPhase: number;
  facingLeft: boolean;
  statusLabel: string;
}

export type CustomerState =
  | 'approaching'
  | 'queuing'
  | 'browsing'
  | 'ordering_hot'
  | 'paying'
  | 'eating'
  | 'leaving';

export interface CustomerEntity {
  id: string;
  name: string;
  profileId: string;
  portraitUrl: string;
  isRegular: boolean;
  isCritic?: boolean;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  skinColor: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: CustomerState;
  wantedSkuId: string;
  seatIndex: number | null;
  waitTime: number;
  maxWait: number;
  eatTimer: number;
  walkPhase: number;
  bubbleIcon: string;
  bubbleText: string;
  wantsCredit: boolean;
  returningBottle: boolean;
  assignedStaffId: string | null;
  happy: boolean;
}

export interface DecorDef {
  id: string;
  name: string;
  icon: string;
  cost: number;
  category: 'equipment' | 'decor' | 'floor';
  floorStyle?: FloorStyleId;
  appealBonus: number;
  desc: string;
}

export interface CreditRecord {
  id: string;
  customerName: string;
  amount: number;
  dayIssued: number;
  dueDay: number;
  repaid: boolean;
  item: string;
}

export interface DailyLogEntry {
  time: string;
  icon: string;
  text: string;
  tone: 'good' | 'warn' | 'info';
}

export interface StreetVehicle {
  id: string;
  kind: 'bus' | 'minibus' | 'taxi' | 'car';
  lane: 0 | 1; // 0 = going SE along road, 1 = going NW
  pos: number; // -4..26 along road axis
  speed: number;
  color: string;
}

export interface Pedestrian {
  id: string;
  pos: number;
  dir: 1 | -1;
  speed: number;
  shirt: string;
  hair: string;
  phase: number;
}

export interface MessSpot {
  id: string;
  x: number;
  y: number;
  kind: 'puddle' | 'wrapper';
  assignedStaffId: string | null;
}

export interface SeatSpot {
  index: number;
  x: number;
  y: number;
  tableX: number;
  tableY: number;
  occupiedBy: string | null;
  dirty: boolean;
  assignedStaffId: string | null;
}

export interface DragTargetZone {
  id: string;
  jobType: JobType;
  label: string;
  x: number;
  y: number;
  targetEntityId: string;
}

export interface DaySummary {
  day: number;
  served: number;
  missed: number;
  revenue: number;
  wages: number;
  rent: number;
  net: number;
  satisfaction: number;
  stars: number;
  earlyClosed: boolean;
  criticNote?: string;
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

export interface TycoonSaveData {
  version: number;
  shopName: string;
  day: number;
  month: number;
  weekday: number;
  cash: number;
  stars: number; // 0..3
  satisfaction: number; // 0..100
  totalServed: number;
  floorStyle: FloorStyleId;
  ownedDecor: string[];
  hiredStaffIds: string[];
  menu: Record<string, ProductMenuState>;
  bottlesInCrate: number;
  wholesaleCredit: number;
  creditLedger: CreditRecord[];
  unlockedCollectibles: string[];
  catBuffUntilMin: number;
  bgmOn: boolean;
  sfxOn: boolean;
}
