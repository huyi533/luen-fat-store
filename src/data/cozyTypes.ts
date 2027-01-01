export type FloorId = '1F' | '2F';
export type ViewMode = 'floor' | 'frontdesk' | 'kitchen' | 'maintenance' | 'build';
export type RadioStation = 'lofi_night' | 'hk_sunset' | 'warm_morning' | 'off';
export type MemberTier = 'none' | 'bronze' | 'silver' | 'gold';

export interface CozyDishDef {
  id: string;
  name: string;
  icon: string;
  price: number;
  isDrink?: boolean;
  needsCook?: boolean;
  defaultToppings: string[];
  color: string;
}

export interface ToppingDef {
  id: string;
  name: string;
  icon: string;
  bonus: number;
}

export interface KitchenOrder {
  id: string;
  ticketNo: string;
  seatLabel: string;
  guestName: string;
  dishId: string;
  drinkId: string | null;
  wantedToppings: string[];
  price: number;
  ready: boolean;
}

export interface RegularDef {
  id: string;
  name: string;
  role: string;
  portraitUrl: string;
  favoriteDishId: string;
  hairColor: string;
  outfitColor: string;
  beanieColor?: string;
  skinColor: string;
  storyLines: string[];
}

export interface PlacedItem {
  uid: string;
  itemId: string;
  floor: FloorId;
  gx: number;
  gy: number;
  rot: 0 | 1 | 2 | 3;
  colorIdx: number;
  needsMaint?: boolean;
  maintMsg?: string;
  seatNo?: number;
}

export interface FurnitureDef {
  id: string;
  name: string;
  icon: string;
  cost: number;
  comfort: number;
  category: 'seat' | 'arcade' | 'decor' | 'neon';
  colors: string[];
  isSeat?: boolean;
  isMachine?: boolean;
  desc: string;
}

export interface CozyGuest {
  id: string;
  name: string;
  regularId?: string;
  portraitUrl: string;
  floor: FloorId;
  seatUid: string | null;
  seatLabel: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: 'waiting_checkin' | 'walking_to_seat' | 'chilling' | 'leaving';
  stayTimeLeft: number; // Relaxed cozy stay — NO angry patience bar!
  orderedFood: boolean;
  hasFood: boolean;
  hairColor: string;
  outfitColor: string;
  skinColor: string;
  beanieColor?: string;
  moodBubble: string;
  walkPhase: number;
}

export interface CozyStaffDef {
  id: string;
  name: string;
  role: string;
  cost: number;
  hourlyWage: number;
  portraitUrl: string;
  desc: string;
}

export interface DailyStamp {
  id: string;
  label: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface ShiftReceipt {
  day: number;
  guestsCheckedIn: number;
  dishesCooked: number;
  machinesFixed: number;
  seatIncome: number;
  foodIncome: number;
  tipsIncome: number;
  staffWages: number;
  netTotal: number;
  newMemberUps: string[];
}

export interface CozySaveData {
  version: number;
  day: number;
  coins: number;
  floorTheme: 'honey_wood' | 'pastel_cream' | 'hk_mosaic';
  wallTheme: 'cocoa_wood' | 'lavender_pastel' | 'retro_mint';
  unlocked2F: boolean;
  radio: RadioStation;
  placedItems: PlacedItem[];
  hiredStaff: string[];
  regularVisits: Record<string, number>;
  stamps: DailyStamp[];
  totalGuests: number;
  totalDishes: number;
  catPettedToday: boolean;
}
