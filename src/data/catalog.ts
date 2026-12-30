import type {
  BusinessHoursOption,
  CommunityTrend,
  InventoryMap,
  ProductSKU,
  SeasonInfo,
  UpgradeDef,
} from './types';

export const STOCK_CATALOG: ProductSKU[] = [
  {
    id: 'vitasoy_glass',
    name: '玻璃樽維他奶',
    shortName: '維他奶',
    kind: 'glass_vitasoy',
    bg: '#78350f',
    acc: '#dc2626',
    price: 8,
    cost: 3,
    isDrink: true,
    hasBottleDeposit: true,
    description: '經典玻璃樽豆奶，飲完可退樽拎按金！分凍飲同室溫。',
  },
  {
    id: 'lemontea_pak',
    name: '紙包維他檸檬茶',
    shortName: '檸檬茶',
    kind: 'carton_straw',
    bg: '#facc15',
    acc: '#dc2626',
    price: 7,
    cost: 3,
    isDrink: true,
    description: '「要嚟就嚟！」放學同夏日最受歡迎嘅澀味凍檸茶。',
  },
  {
    id: 'creamsoda_glass',
    name: '玻璃樽忌廉汽水',
    shortName: '忌廉汽水',
    kind: 'glass_soda',
    bg: '#22c55e',
    acc: '#facc15',
    price: 8,
    cost: 3,
    isDrink: true,
    hasBottleDeposit: true,
    description: '開蓋「嘶」一聲最過癮！玻璃樽可回收按金。',
  },
  {
    id: 'ice_cream',
    name: '牛奶公司雪糕杯',
    shortName: '雪糕杯',
    kind: 'ice_cream',
    bg: '#fef9c3',
    acc: '#1e3a8a',
    price: 10,
    cost: 4,
    isDrink: false,
    isIceCream: true,
    description: '附小木匙！放喺獨立牛奶公司雪糕櫃，夏天搶手貨。',
  },
  {
    id: 'mamee_noodle',
    name: '懷舊藍袋媽咪麵',
    shortName: '媽咪麵',
    kind: 'snack_bag',
    bg: '#2563eb',
    acc: '#facc15',
    price: 6,
    cost: 2,
    isDrink: false,
    description: '揑碎倒味粉搖勻食！一代香港人放學必買零食。',
  },
  {
    id: 'spectacle_choc',
    name: '眼鏡朱古力排',
    shortName: '眼鏡朱古力',
    kind: 'flat_pack',
    bg: '#fef3c7',
    acc: '#dc2626',
    price: 6,
    cost: 2,
    isDrink: false,
    description: '8 字彩色朱古力豆，食完仲可以扮戴眼鏡！',
  },
  {
    id: 'white_rabbit',
    name: '大白兔奶糖',
    shortName: '大白兔糖',
    kind: 'candy_roll',
    bg: '#ffffff',
    acc: '#1d4ed8',
    price: 7,
    cost: 3,
    isDrink: false,
    description: '連埋透明糯米紙一齊食，奶香味十足！',
  },
  {
    id: 'squid_shred',
    name: '懷舊香辣魷魚絲',
    shortName: '魷魚絲',
    kind: 'snack_bag',
    bg: '#b91c1c',
    acc: '#fde047',
    price: 9,
    cost: 4,
    isDrink: false,
    description: '睇電視、OT 夜更送汽水一流嘅惹味零食。',
  },
  {
    id: 'doll_noodle',
    name: '麻油公仔即食麵',
    shortName: '公仔麵',
    kind: 'noodle_pack',
    bg: '#dc2626',
    acc: '#111827',
    price: 10,
    cost: 4,
    isDrink: false,
    description: '打風落雨、宵夜必備！八號風球期間銷量同價錢急升！',
  },
  {
    id: 'curry_fishball',
    name: '秘製咖喱魚蛋',
    shortName: '咖喱魚蛋',
    kind: 'fishball_skewer',
    bg: '#f59e0b',
    acc: '#b91c1c',
    price: 14,
    cost: 5,
    isDrink: false,
    isHotFood: true,
    description: '熱辣辣彈牙陳皮咖喱魚蛋，即場用熱食爐煮起加辣油！',
  },
  {
    id: 'fish_siumai',
    name: '豉油皇魚肉燒賣',
    shortName: '魚肉燒賣',
    kind: 'siumai_skewer',
    bg: '#fde047',
    acc: '#92400e',
    price: 14,
    cost: 5,
    isDrink: false,
    isHotFood: true,
    description: '放學必掃！淋上秘製甜豉油同菜脯辣椒油，香氣飄出街！',
  },
];

export const SKU_BY_ID: Record<string, ProductSKU> = Object.fromEntries(
  STOCK_CATALOG.map((item) => [item.id, item]),
);

export const WEEKDAY_NAMES = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

export const BUSINESS_HOURS_OPTIONS: BusinessHoursOption[] = [
  { id: 'morning', label: '早市晨運檔', open: 8, close: 14, tag: '08:00–14:00 · 買餸街坊多' },
  { id: 'school', label: '放學黃金檔', open: 14, close: 20, tag: '14:00–20:00 · 學生魚蛋潮' },
  { id: 'night', label: '深宵霓虹檔', open: 16, close: 23, tag: '16:00–23:00 · 夜更貼士高' },
  { id: 'full', label: '全日街坊檔', open: 9, close: 22, tag: '09:00–22:00 · 客流最全面' },
];

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'tv',
    name: '懷舊大牛龜 CRT 電視',
    icon: '📺',
    price: 35,
    desc: '櫃檯後牆掛機播經典劇集同風球報告！減慢街坊唔耐煩 + 貼士 +HK$2',
  },
  {
    id: 'fridge',
    name: '雪櫃極速製冷壓縮機',
    icon: '❄️',
    price: 45,
    desc: '雪櫃 2°C 凍飲透心涼！全店每張單額外多賺 +HK$3',
  },
  {
    id: 'neon',
    name: '霓虹「通宵營業」招牌',
    icon: '💡',
    price: 50,
    desc: '店外掛起發光霓虹牌！吸引更多街坊 + 夜更每單額外 +HK$3',
  },
  {
    id: 'warmer',
    name: '雙層不鏽鋼魚蛋燒賣爐',
    icon: '🍢',
    price: 60,
    desc: '升級熱食保溫火力！咖喱魚蛋及燒賣利潤 +HK$4，煮食黃金區間加闊！',
  },
  {
    id: 'gacha',
    name: '懷舊士多扭蛋機',
    icon: '🪙',
    price: 70,
    desc: '街坊幫襯後 68% 機會入 HK$4–8 銀仔，清錢箱仲有機會抽懷舊珍藏！',
  },
  {
    id: 'raffle',
    name: '經典撕紙抽獎板',
    icon: '🎟️',
    price: 110,
    desc: '每單額外 +HK$4，街客晉升常客好感度加成 +6（10 → 16）',
  },
];

export function makeDefaultInventory(): InventoryMap {
  return {
    vitasoy_glass: { cold: 4, room: 2 },
    lemontea_pak: { cold: 4, room: 2 },
    creamsoda_glass: { cold: 3, room: 2 },
    ice_cream: { qty: 3 },
    mamee_noodle: { qty: 3 },
    spectacle_choc: { qty: 3 },
    white_rabbit: { qty: 3 },
    squid_shred: { qty: 3 },
    doll_noodle: { qty: 3 },
    curry_fishball: { qty: 4 },
    fish_siumai: { qty: 4 },
  };
}

export function getSeasonInfo(month: number): SeasonInfo {
  if (month >= 3 && month <= 5) {
    return { key: 'spring', label: '春季', icon: '🌸', summary: '檸檬茶、維他奶、媽咪麵平穩熱賣' };
  }
  if (month >= 6 && month <= 8) {
    return { key: 'summer', label: '盛夏', icon: '☀️', summary: '🍦雪糕、❄️凍飲需求暴升！' };
  }
  if (month >= 9 && month <= 11) {
    return { key: 'autumn', label: '秋涼', icon: '🍂', summary: '🍢熱辣魚蛋燒賣、放學零食大旺！' };
  }
  return { key: 'winter', label: '寒冬', icon: '🧣', summary: '🌡️室溫維他奶、公仔麵、熱食魚蛋搶手！' };
}

const COMMUNITY_TRENDS = [
  {
    id: 'sports_day',
    title: '🏫 隔離小學陸運會',
    hint: '學生哥滿頭大汗衝入嚟，凍檸檬茶、雪糕杯、眼鏡朱古力、咖喱魚蛋勁好賣！',
    hotIds: ['lemontea_pak', 'ice_cream', 'spectacle_choc', 'curry_fishball'],
  },
  {
    id: 'tv_finale',
    title: '📺 昨晚大台劇集大結局',
    hint: '成條街都討論大結局，媽咪麵、香辣魷魚絲、忌廉汽水搶購一空！',
    hotIds: ['mamee_noodle', 'squid_shred', 'creamsoda_glass'],
  },
  {
    id: 'badminton',
    title: '🏸 屋邨羽毛球友誼賽',
    hint: '打完波最需要解渴同補能量：凍維他奶、檸檬茶、雪糕、燒賣！',
    hotIds: ['vitasoy_glass', 'lemontea_pak', 'ice_cream', 'fish_siumai'],
  },
  {
    id: 'retro_day',
    title: '👵 街坊懷舊零食聚會',
    hint: '老街坊重溫童年味道：大白兔奶糖、眼鏡朱古力、麻油公仔麵、室溫維他奶！',
    hotIds: ['white_rabbit', 'spectacle_choc', 'doll_noodle', 'vitasoy_glass'],
  },
  {
    id: 'after_school_feast',
    title: '🍢 補習社放學掃街潮',
    hint: '香氣飄到隔離街！咖喱魚蛋、魚肉燒賣、凍檸檬茶係今日必備王牌！',
    hotIds: ['curry_fishball', 'fish_siumai', 'lemontea_pak', 'mamee_noodle'],
  },
];

export function getDailyCommunityTrend(day: number, month: number, weekday: number): CommunityTrend {
  const season = getSeasonInfo(month);
  const idx = (day - 1 + month) % COMMUNITY_TRENDS.length;
  const base = COMMUNITY_TRENDS[idx];
  const weekdayLabel = WEEKDAY_NAMES[weekday % 7];
  const isWeekend = weekday % 7 >= 5;
  return {
    ...base,
    season,
    weekdayLabel,
    isWeekend,
  };
}
