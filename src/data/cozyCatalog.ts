import portraitChan from '../assets/portrait_chan.jpg';
import portraitFong from '../assets/portrait_fong.jpg';
import portraitHo from '../assets/portrait_ho.jpg';
import portraitKeung from '../assets/portrait_keung.jpg';
import portraitMing from '../assets/portrait_ming.jpg';
import portraitYan from '../assets/portrait_yan.jpg';
import type {
  CozyDishDef,
  CozyStaffDef,
  DailyStamp,
  FurnitureDef,
  MemberTier,
  PlacedItem,
  RegularDef,
  ToppingDef,
} from './cozyTypes';

export const TOPPINGS: ToppingDef[] = [
  { id: 'spicy', name: '秘製辣油', icon: '🌶️', bonus: 4 },
  { id: 'egg', name: '溏心太陽蛋', icon: '🍳', bonus: 6 },
  { id: 'cheese', name: '半溶芝士', icon: '🧀', bonus: 6 },
  { id: 'soy', name: '甜豉油皇', icon: '🥣', bonus: 3 },
];

export const TOPPING_BY_ID: Record<string, ToppingDef> = Object.fromEntries(
  TOPPINGS.map((t) => [t.id, t]),
);

export const COZY_DISHES: CozyDishDef[] = [
  {
    id: 'noodle',
    name: '麻油公仔麵',
    icon: '🍜',
    price: 24,
    needsCook: true,
    defaultToppings: ['egg', 'spicy'],
    color: '#fb923c',
  },
  {
    id: 'fishball',
    name: '秘製咖喱魚蛋',
    icon: '🍢',
    price: 20,
    needsCook: true,
    defaultToppings: ['spicy', 'soy'],
    color: '#f59e0b',
  },
  {
    id: 'siumai',
    name: '豉油皇魚肉燒賣',
    icon: '🥟',
    price: 20,
    needsCook: true,
    defaultToppings: ['soy', 'spicy'],
    color: '#facc15',
  },
  {
    id: 'cheese_noodle',
    name: '芝士撈公仔麵',
    icon: '🧀',
    price: 28,
    needsCook: true,
    defaultToppings: ['cheese', 'egg'],
    color: '#fde047',
  },
  {
    id: 'vitasoy',
    name: '冰凍維他奶',
    icon: '🥛',
    price: 12,
    isDrink: true,
    defaultToppings: [],
    color: '#f5d0a9',
  },
  {
    id: 'lemontea',
    name: '凍維他檸檬茶',
    icon: '🧃',
    price: 12,
    isDrink: true,
    defaultToppings: [],
    color: '#facc15',
  },
  {
    id: 'creamsoda',
    name: '冰凍忌廉汽水',
    icon: '🥤',
    price: 14,
    isDrink: true,
    defaultToppings: [],
    color: '#6ee7b7',
  },
];

export const DISH_BY_ID: Record<string, CozyDishDef> = Object.fromEntries(
  COZY_DISHES.map((d) => [d.id, d]),
);

export const COZY_REGULARS: RegularDef[] = [
  {
    id: 'yan',
    name: '阿欣',
    role: '放學愛睇漫畫嘅中學生',
    portraitUrl: portraitYan,
    favoriteDishId: 'fishball',
    hairColor: '#3b2420',
    outfitColor: '#93c5fd',
    skinColor: '#fce0cc',
    storyLines: [
      '「補完習嚟聯發坐陣，食串熱辣咖喱魚蛋即刻充電！」',
      '「今日考完試喇！我已經儲夠分升級會員卡，以後晚晚嚟煲漫畫！」',
      '「聯發士多係成條街最溫馨嘅秘密基地，多謝店長！」',
    ],
  },
  {
    id: 'ming',
    name: '阿明',
    role: '中環 OT 收工嘅 IT 仔',
    portraitUrl: portraitMing,
    favoriteDishId: 'noodle',
    hairColor: '#1f2335',
    outfitColor: '#e2e8f0',
    skinColor: '#f6d5b8',
    storyLines: [
      '「夜晚九點收工，最治癒就係喺呢度聽住 Lo-Fi 食碗加蛋公仔麵。」',
      '「你呢度部懷舊街機打得好順喎，幫我留個卡位啦！」',
      '「升咗金卡會員！今晚全場宵夜我請自己加多塊芝士！」',
    ],
  },
  {
    id: 'chan',
    name: '陳叔',
    role: '夜更紅的老司機',
    portraitUrl: portraitChan,
    favoriteDishId: 'siumai',
    hairColor: '#52525b',
    outfitColor: '#7dd3fc',
    beanieColor: '#f97316',
    skinColor: '#f0c5a0',
    storyLines: [
      '「跑完半晚車嚟歇吓腳，支凍維他奶同燒賣最暖心！」',
      '「成條街啲霓虹燈越夜越靚，入到嚟仲有冷氣同肥貓陪。」',
      '「老街坊捧場捧到底，聯發金卡我擺喺車頭當護身符呀！」',
    ],
  },
  {
    id: 'ho',
    name: '阿豪',
    role: '球場打完波嘅熱血青年',
    portraitUrl: portraitHo,
    favoriteDishId: 'cheese_noodle',
    hairColor: '#27201e',
    outfitColor: '#f87171',
    skinColor: '#e8b994',
    storyLines: [
      '「打完三場波肚餓到喊！快啲整碗芝士撈麵加支凍檸茶！」',
      '「聽講 2 樓遲啲有懷舊電玩賽區？我即刻組隊報名！」',
      '「全區最 chill 嘅士多就係聯發，一百分滿分！」',
    ],
  },
  {
    id: 'fong',
    name: '芳姨',
    role: '熱心街市好鄰居',
    portraitUrl: portraitFong,
    favoriteDishId: 'siumai',
    hairColor: '#4a3a35',
    outfitColor: '#fda4af',
    skinColor: '#f3cfb3',
    storyLines: [
      '「買完餸過嚟坐陣嘆杯凍飲，見到肥橘貓波仔就開心晒！」',
      '「你啲佈置越嚟越靚喎，好似精品小店咁舒服！」',
      '「我介紹咗隔離棟樓幾個老友記一齊嚟幫襯你呀！」',
    ],
  },
  {
    id: 'keung',
    name: '強哥',
    role: '大廈夜更守護神',
    portraitUrl: portraitKeung,
    favoriteDishId: 'noodle',
    hairColor: '#4b5563',
    outfitColor: '#bae6fd',
    skinColor: '#ebbf9a',
    storyLines: [
      '「巡完樓過嚟食個熱宵夜，多謝店長開到咁夜照亮成條街！」',
      '「今晚風涼水冷，聽住呢首輕音樂特別寫意。」',
      '「全區最有人情味嘅燈火，就係聯發士多！」',
    ],
  },
];

export const REGULAR_BY_ID: Record<string, RegularDef> = Object.fromEntries(
  COZY_REGULARS.map((r) => [r.id, r]),
);

export function getMemberTier(visits: number): { tier: MemberTier; label: string; color: string } {
  if (visits >= 6) return { tier: 'gold', label: '👑 金卡老友', color: '#fde047' };
  if (visits >= 3) return { tier: 'silver', label: '🥈 銀卡常客', color: '#e2e8f0' };
  if (visits >= 1) return { tier: 'bronze', label: '🥉 銅卡會員', color: '#fdba74' };
  return { tier: 'none', label: '✨ 新街坊', color: '#c4b5fd' };
}

export const FURNITURE_CATALOG: FurnitureDef[] = [
  {
    id: 'snack_booth',
    name: '懷舊雅座枱凳',
    icon: '🪑',
    cost: 120,
    comfort: 6,
    category: 'seat',
    isSeat: true,
    colors: ['#f9a8d4', '#6ee7b7', '#fde68a', '#c4b5fd'],
    desc: '溫馨編號雅座！可自由換馬卡龍粉／薄荷綠／奶油黃座墊。',
  },
  {
    id: 'arcade_rig',
    name: '懷舊街機電玩座',
    icon: '🕹️',
    cost: 190,
    comfort: 10,
    category: 'arcade',
    isSeat: true,
    isMachine: true,
    colors: ['#c4b5fd', '#6ee7b7', '#fda4af', '#93c5fd'],
    desc: '會發柔和 RGB 光嘅懷舊街機座！客人玩得越耐租金越高。',
  },
  {
    id: 'couple_sofa',
    name: '雙人軟綿情侶座',
    icon: '🛋️',
    cost: 260,
    comfort: 14,
    category: 'seat',
    isSeat: true,
    colors: ['#fda4af', '#fde68a', '#a7f3d0', '#ddd6fe'],
    desc: '超治癒軟綿雙人卡位，大幅提升全店舒適度同小費！',
  },
  {
    id: 'potted_plant',
    name: '龜背竹盆栽',
    icon: '🪴',
    cost: 65,
    comfort: 5,
    category: 'decor',
    colors: ['#34d399', '#86efac', '#f59e0b'],
    desc: '為暖木士多添上清新綠意，令每張雅座都更放鬆。',
  },
  {
    id: 'neon_cat',
    name: '發光霓虹肥貓燈',
    icon: '🐱',
    cost: 140,
    comfort: 9,
    category: 'neon',
    colors: ['#fde047', '#f472b6', '#67e8f9'],
    desc: 'Cozy Byte 招牌暖黃／粉紅 LED 霓虹貓咪掛牆燈！',
  },
  {
    id: 'neon_pad',
    name: '霓虹手掣＋彩虹雲燈',
    icon: '🎮',
    cost: 165,
    comfort: 11,
    category: 'neon',
    colors: ['#c084fc', '#38bdf8', '#fb7185'],
    desc: '紫藍夢幻 LED 手掣燈飾，夜晚全店氣氛滿分！',
  },
  {
    id: 'soda_fridge',
    name: '2°C 冰凍維他雪櫃',
    icon: '🧊',
    cost: 180,
    comfort: 8,
    category: 'decor',
    isMachine: true,
    colors: ['#bae6fd', '#a7f3d0', '#fbcfe8'],
    desc: '閃亮亮雙門凍飲雪櫃，間唔中要幫風扇吹走灰塵保持冰凍！',
  },
  {
    id: 'comic_shelf',
    name: '老香港懷舊漫畫架',
    icon: '📚',
    cost: 130,
    comfort: 9,
    category: 'decor',
    colors: ['#d97706', '#f472b6', '#6ee7b7'],
    desc: '擺滿經典漫畫書同零食，客人睇得開心自動加時！',
  },
];

export const FURNITURE_BY_ID: Record<string, FurnitureDef> = Object.fromEntries(
  FURNITURE_CATALOG.map((f) => [f.id, f]),
);

export const COZY_STAFF: CozyStaffDef[] = [
  {
    id: 'counter_yan',
    name: '櫃檯工讀生・阿欣',
    role: '自動幫街坊 Check-in 派位',
    cost: 220,
    hourlyWage: 8,
    portraitUrl: portraitYan,
    desc: '你喺廚房煮緊麵或者佈置緊嗰陣，阿欣會幫手微笑接待客人入座！',
  },
  {
    id: 'kitchen_ho',
    name: '廚房幫手・阿豪',
    role: '自動協助出餐熱食',
    cost: 280,
    hourlyWage: 10,
    portraitUrl: portraitHo,
    desc: '如果訂單太多，阿豪會自動幫手出餐，令你可以更輕鬆嘆 Lo-Fi！',
  },
  {
    id: 'tech_ming',
    name: '設備技師・阿明',
    role: '自動吹塵保養街機與雪櫃',
    cost: 320,
    hourlyWage: 11,
    portraitUrl: portraitMing,
    desc: '自動幫有塵嘅街機同雪櫃散熱保養，保持全店 100% 順暢！',
  },
];

export function makeDefaultPlacedItems(): PlacedItem[] {
  return [
    { uid: 'seat_1', itemId: 'snack_booth', floor: '1F', gx: 2, gy: 3, rot: 0, colorIdx: 0, seatNo: 1 },
    { uid: 'seat_2', itemId: 'snack_booth', floor: '1F', gx: 4, gy: 3, rot: 0, colorIdx: 1, seatNo: 2 },
    { uid: 'seat_3', itemId: 'arcade_rig', floor: '1F', gx: 6, gy: 3, rot: 0, colorIdx: 0, seatNo: 3 },
    { uid: 'seat_4', itemId: 'arcade_rig', floor: '1F', gx: 6, gy: 5, rot: 0, colorIdx: 1, seatNo: 4 },
    { uid: 'dec_1', itemId: 'soda_fridge', floor: '1F', gx: 3, gy: 0, rot: 0, colorIdx: 0 },
    { uid: 'dec_2', itemId: 'potted_plant', floor: '1F', gx: 7, gy: 0, rot: 0, colorIdx: 0 },
    { uid: 'dec_3', itemId: 'neon_cat', floor: '1F', gx: 3, gy: 0, rot: 0, colorIdx: 0 },
    { uid: 'dec_5', itemId: 'neon_pad', floor: '1F', gx: 5, gy: 0, rot: 0, colorIdx: 0 },
    { uid: 'dec_4', itemId: 'comic_shelf', floor: '1F', gx: 2, gy: 5, rot: 0, colorIdx: 0 },
    // Starter 2F lounge items (visible once 2F is unlocked!)
    { uid: 'f2_seat_1', itemId: 'couple_sofa', floor: '2F', gx: 2, gy: 3, rot: 0, colorIdx: 0, seatNo: 5 },
    { uid: 'f2_seat_2', itemId: 'arcade_rig', floor: '2F', gx: 5, gy: 3, rot: 0, colorIdx: 2, seatNo: 6 },
    { uid: 'f2_seat_3', itemId: 'arcade_rig', floor: '2F', gx: 6, gy: 3, rot: 0, colorIdx: 3, seatNo: 7 },
    { uid: 'f2_dec_1', itemId: 'neon_pad', floor: '2F', gx: 4, gy: 0, rot: 0, colorIdx: 0 },
    { uid: 'f2_dec_2', itemId: 'potted_plant', floor: '2F', gx: 1, gy: 5, rot: 0, colorIdx: 0 },
  ];
}

export function makeDefaultStamps(): DailyStamp[] {
  return [
    { id: 'st_checkin', label: '招呼 4 位街坊入座', target: 4, progress: 0, reward: 60, claimed: false },
    { id: 'st_cook', label: '親手煮 3 份熱辣小食', target: 3, progress: 0, reward: 80, claimed: false },
    { id: 'st_maint', label: '保養 1 次雪櫃／街機或摸波仔', target: 1, progress: 0, reward: 50, claimed: false },
  ];
}
