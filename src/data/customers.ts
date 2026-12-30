import portraitChan from '../assets/portrait_chan.jpg';
import portraitYan from '../assets/portrait_yan.jpg';
import portraitMing from '../assets/portrait_ming.jpg';
import portraitFong from '../assets/portrait_fong.jpg';
import portraitHo from '../assets/portrait_ho.jpg';
import portraitKeung from '../assets/portrait_keung.jpg';
import type { CustomerProfile } from './types';

function makeStorybookSvgPortrait(opts: {
  bgA: string;
  bgB: string;
  skin: string;
  hair: string;
  shirt: string;
  acc: string;
  emoji: string;
  hasGlasses?: boolean;
}): string {
  const glasses = opts.hasGlasses
    ? `<circle cx="48" cy="54" r="9" fill="rgba(255,255,255,0.22)" stroke="#2B1F3A" stroke-width="2.5"/>
       <circle cx="72" cy="54" r="9" fill="rgba(255,255,255,0.22)" stroke="#2B1F3A" stroke-width="2.5"/>
       <line x1="57" y1="54" x2="63" y2="54" stroke="#2B1F3A" stroke-width="2.5"/>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${opts.bgA}"/>
        <stop offset="100%" stop-color="${opts.bgB}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="18" fill="url(#bg)"/>
    <circle cx="24" cy="24" r="14" fill="rgba(255,255,255,0.28)"/>
    <circle cx="96" cy="30" r="10" fill="rgba(255,255,255,0.2)"/>
    <path d="M22 120 C24 88 40 80 60 80 C80 80 96 88 98 120 Z" fill="${opts.shirt}" stroke="#2B1F3A" stroke-width="3.5"/>
    <path d="M48 80 L60 95 L72 80" fill="${opts.acc}" stroke="#2B1F3A" stroke-width="2.5"/>
    <rect x="52" y="68" width="16" height="16" rx="6" fill="${opts.skin}" stroke="#2B1F3A" stroke-width="3"/>
    <circle cx="60" cy="52" r="24" fill="${opts.skin}" stroke="#2B1F3A" stroke-width="3.5"/>
    <path d="M35 48 C35 25 85 25 85 48 C79 37 68 35 60 36 C50 36 42 40 35 48 Z" fill="${opts.hair}" stroke="#2B1F3A" stroke-width="3"/>
    <circle cx="49" cy="54" r="3.4" fill="#2B1F3A"/>
    <circle cx="71" cy="54" r="3.4" fill="#2B1F3A"/>
    <circle cx="47.8" cy="52.6" r="1.1" fill="#FFF"/>
    <circle cx="69.8" cy="52.6" r="1.1" fill="#FFF"/>
    <ellipse cx="42" cy="60" rx="4.5" ry="2.6" fill="#FB7185" opacity="0.45"/>
    <ellipse cx="78" cy="60" rx="4.5" ry="2.6" fill="#FB7185" opacity="0.45"/>
    <path d="M53 63 Q60 69 67 63" fill="none" stroke="#2B1F3A" stroke-width="3" stroke-linecap="round"/>
    ${glasses}
    <circle cx="98" cy="96" r="16" fill="#FFF7EA" stroke="#2B1F3A" stroke-width="2.5"/>
    <text x="98" y="102" font-size="16" text-anchor="middle">${opts.emoji}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const CUSTOMER_PROFILES: CustomerProfile[] = [
  {
    id: 'chan',
    name: '夜更的士陳叔',
    role: '20年紅的老司機',
    isWalkIn: false,
    portraitUrl: portraitChan,
    voicePitch: 0.85,
    voiceRate: 0.96,
    favIds: ['vitasoy_glass', 'lemontea_pak', 'curry_fishball', 'doll_noodle'],
    outfit: {
      skin: '#f0c5a0',
      hair: '#3f3f46',
      hairStyle: 'short',
      shirt: '#7dd3fc',
      accent: '#f59e0b',
      pants: '#334155',
    },
    scenarios: [
      {
        quote: '老闆！啱啱由紅隧過海落客，塞到頭都暈，快手整嘢提提神！',
        choices: [
          {
            text: '「辛苦晒陳叔！紅隧永遠都係咁塞，飲啖凍飲順順氣！」',
            reply: '係呀！仲係你呢間士多最有人情味，多謝晒老闆！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 3,
          },
          {
            text: '「早啲行西隧咪唔塞囉，慳嗰幾十蚊！」',
            reply: '唉，西隧貴咁多，搵食艱難呀老闆……',
            tone: 'bad',
            affinityDelta: -4,
            tipBonus: 0,
          },
        ],
      },
      {
        quote: '今晚條街好旺喎！順便買啲嘢放喺車頭，半夜交更前醫吓肚。',
        choices: [
          {
            text: '「夜更最緊要保重身體，幫你揀支最凍／最熱辣嘅！」',
            reply: '哈哈，你真係識做生意！聽日再兜過嚟幫襯你！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 4,
          },
          {
            text: '「咁夜仲開工唔攰咩？」',
            reply: '唔開工邊有飯食啫……快手幫我包好啦。',
            tone: 'bad',
            affinityDelta: -3,
            tipBonus: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'yan',
    name: '補習放學阿欣',
    role: '隔離中學乖學生',
    isWalkIn: false,
    portraitUrl: portraitYan,
    voicePitch: 1.24,
    voiceRate: 1.06,
    favIds: ['lemontea_pak', 'ice_cream', 'spectacle_choc', 'curry_fishball', 'fish_siumai'],
    outfit: {
      skin: '#fce0cc',
      hair: '#271c19',
      hairStyle: 'bob',
      shirt: '#93c5fd',
      accent: '#fde047',
      pants: '#60a5fa',
      isSkirt: true,
    },
    scenarios: [
      {
        quote: '老闆叔叔～啱啱補完數學肚好餓呀！好想食零食同熱辣辣小食！',
        choices: [
          {
            text: '「數學咁難都頂得順，抵讚！加多啲秘製甜豉油俾你！」',
            reply: '耶！多謝老闆！聯發士多啲嘢係全區最好味嘅！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 3,
          },
          {
            text: '「唔好成日食零食啦，返屋企食飯！」',
            reply: '唓……阿媽都未開飯嘛，唔開心添。',
            tone: 'bad',
            affinityDelta: -4,
            tipBonus: 0,
          },
        ],
      },
      {
        quote: '今日小息同學都話你呢度隻眼鏡朱古力同雪糕好正，我專登行過嚟買！',
        choices: [
          {
            text: '「下次帶埋同學一齊嚟，留定最靚貨俾你哋！」',
            reply: '好呀好呀！我聽日一定叫埋全班嚟掃貨！',
            tone: 'good',
            affinityDelta: 13,
            tipBonus: 3,
          },
          {
            text: '「得啦得啦，快啲揀完返屋企做功課。」',
            reply: '哦……咁我快啲走啦。',
            tone: 'bad',
            affinityDelta: -4,
            tipBonus: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'ming',
    name: 'OT 加班阿明',
    role: '中環打拼 IT 仔',
    isWalkIn: false,
    portraitUrl: portraitMing,
    voicePitch: 1.0,
    voiceRate: 1.02,
    favIds: ['creamsoda_glass', 'squid_shred', 'doll_noodle', 'fish_siumai'],
    outfit: {
      skin: '#f6d5b8',
      hair: '#1e1b24',
      hairStyle: 'short',
      shirt: '#f8fafc',
      accent: '#1e3a8a',
      pants: '#334155',
      hasGlasses: true,
    },
    scenarios: [
      {
        quote: '呼……終於收工返到舊區！寫咗成日 code，行入士多聞到陣味即刻放鬆晒。',
        choices: [
          {
            text: '「辛苦晒阿明！飲返支凍汽水、食串魚蛋充充電先！」',
            reply: '真係救命！成日最期待就係收工嚟你度吹水買宵夜！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 4,
          },
          {
            text: '「後生仔捱多兩年就習慣㗎啦。」',
            reply: '哈哈……講就容易，我個肝頂唔順喇。',
            tone: 'bad',
            affinityDelta: -3,
            tipBonus: 0,
          },
        ],
      },
      {
        quote: '老闆，今晚想買包公仔麵加啲香口嘢返去睇波，你有冇好介紹？',
        choices: [
          {
            text: '「麻油公仔麵配香辣魷魚絲再加凍忌廉，宵夜天花板！」',
            reply: '嘩！聽你講完即刻流口水，就聽你支笛！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 4,
          },
          {
            text: '「貨架喺嗰邊自己睇啦，我好忙。」',
            reply: '哦……唔好意思阻住你。',
            tone: 'bad',
            affinityDelta: -5,
            tipBonus: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'fong',
    name: '街市買餸芳姨',
    role: '屋邨熱心好鄰居',
    isWalkIn: false,
    portraitUrl: portraitFong,
    voicePitch: 1.12,
    voiceRate: 1.04,
    favIds: ['white_rabbit', 'vitasoy_glass', 'doll_noodle', 'mamee_noodle'],
    outfit: {
      skin: '#f3cfb3',
      hair: '#3b2f2f',
      hairStyle: 'curly',
      shirt: '#fda4af',
      accent: '#fef08a',
      pants: '#57534e',
    },
    scenarios: [
      {
        quote: '哎呀老闆！街市啲菜今日貴到飛起，順路入嚟買啲糖俾個孫仔食先！',
        choices: [
          {
            text: '「芳姨咁錫個孫仔！大白兔奶糖最新返貨，又軟又香！」',
            reply: '就係鍾意你夠老實！唔怪得全邨街坊都讚你間士多！',
            tone: 'good',
            affinityDelta: 13,
            tipBonus: 3,
          },
          {
            text: '「菜貴咪唔好煮囉，出街食仲方便。」',
            reply: '後生仔識咩啫，屋企煲湯先有營養呀嘛！',
            tone: 'bad',
            affinityDelta: -4,
            tipBonus: 0,
          },
        ],
      },
      {
        quote: '聽講聽日可能落雨喎，入嚟買定幾包麵同維他奶擺屋企看門口！',
        choices: [
          {
            text: '「芳姨最有先見之明！幫你入個厚身膠袋唔怕濕！」',
            reply: '哎呀真係細心！攞去，唔使找散紙喇！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 4,
          },
          {
            text: '「天文台成日估錯嘅，唔使買咁多。」',
            reply: '有備無患嘛，你做生意點會叫人唔好買㗎！',
            tone: 'bad',
            affinityDelta: -3,
            tipBonus: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'ho',
    name: '屋邨波友阿豪',
    role: '球場三分王',
    isWalkIn: false,
    portraitUrl: portraitHo,
    voicePitch: 0.94,
    voiceRate: 1.08,
    favIds: ['lemontea_pak', 'creamsoda_glass', 'ice_cream', 'curry_fishball'],
    outfit: {
      skin: '#e6b187',
      hair: '#1c1917',
      hairStyle: 'spiky',
      shirt: '#dc2626',
      accent: '#facc15',
      pants: '#1f2937',
      isShortSleeve: true,
    },
    scenarios: [
      {
        quote: '老闆！啱啱跟隊打完三場全場，贏到對手無聲出！快手整支最凍嘅解渴！',
        choices: [
          {
            text: '「勁呀阿豪！雪櫃最入面 2°C 冰到起霧嗰支留俾你！」',
            reply: '嘩正呀！你最明白波友心意，下次帶成隊嚟幫襯！',
            tone: 'good',
            affinityDelta: 12,
            tipBonus: 3,
          },
          {
            text: '「打完波滿身汗，咪滴到地下濕晒呀。」',
            reply: '喂唔好咁惡嘛老闆，我會企定定㗎啦。',
            tone: 'bad',
            affinityDelta: -5,
            tipBonus: 0,
          },
        ],
      },
      {
        quote: '打完波特別肚餓，聞到你部熱食爐陣咖喱香味，忍唔住要隊兩串！',
        choices: [
          {
            text: '「即刻幫你撈最入味嗰批！要唔要加多匙辣油？」',
            reply: '梗係要啦！越辣越爽，多謝大佬！',
            tone: 'good',
            affinityDelta: 13,
            tipBonus: 4,
          },
          {
            text: '「仲未煮好要等㗎，急就買包乾糧啦。」',
            reply: '吓……好失望喎。',
            tone: 'bad',
            affinityDelta: -4,
            tipBonus: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'keung',
    name: '夜更保安強哥',
    role: '大廈守護神',
    isWalkIn: false,
    portraitUrl: portraitKeung,
    voicePitch: 0.82,
    voiceRate: 0.94,
    favIds: ['vitasoy_glass', 'squid_shred', 'doll_noodle', 'fish_siumai'],
    outfit: {
      skin: '#ebbf9a',
      hair: '#3f3f46',
      hairStyle: 'short',
      shirt: '#bae6fd',
      accent: '#1e3a8a',
      pants: '#1e293b',
      hasMustache: true,
    },
    scenarios: [
      {
        quote: '老闆仲開緊呀？今晚大廈平安無事，巡完樓落嚟買啲嘢頂肚！',
        choices: [
          {
            text: '「多謝強哥日夜照應我哋成條街！幫你揀最好味嘅！」',
            reply: '客氣客氣！街坊鄰里互相照應係應該嘅，加油呀老闆！',
            tone: 'good',
            affinityDelta: 13,
            tipBonus: 4,
          },
          {
            text: '「咁得閒落嚟行，唔怕俾管理處捉咩？」',
            reply: '我係食飯時間落嚟咋老闆，講笑唔好咁認真呀。',
            tone: 'bad',
            affinityDelta: -4,
            tipBonus: 0,
          },
        ],
      },
    ],
  },
  // Walk-in neighborhood visitors (can promote to Regulars at >= 30 affinity!)
  {
    id: 'wk_delivery',
    name: '速遞阿哥阿健',
    role: '快馬加鞭送貨員',
    isWalkIn: true,
    portraitUrl: makeStorybookSvgPortrait({
      bgA: '#FEF3C7', bgB: '#FDBA74', skin: '#EAB996', hair: '#292524', shirt: '#F97316', acc: '#FFF7EA', emoji: '📦',
    }),
    voicePitch: 0.96,
    voiceRate: 1.1,
    favIds: ['lemontea_pak', 'curry_fishball', 'vitasoy_glass'],
    outfit: { skin: '#eab996', hair: '#292524', hairStyle: 'cap', shirt: '#f97316', accent: '#fef3c7', pants: '#334155', isShortSleeve: true },
    scenarios: [
      {
        quote: '趕時間送貨呀老闆！口乾到爆，快手幫我拎嘢！',
        choices: [
          { text: '「明白！即刻快手幫你搞掂，路上小心呀！」', reply: '多謝晒！你手腳真快，下次經過再搵你！', tone: 'good', affinityDelta: 12, tipBonus: 3 },
          { text: '「慢慢嚟啦，急都急唔嚟。」', reply: '唉，陣間客催單我就慘喇！', tone: 'bad', affinityDelta: -4, tipBonus: 0 },
        ],
      },
    ],
  },
  {
    id: 'wk_ol',
    name: '收工白領嘉敏',
    role: '愛吃零食 OL',
    isWalkIn: true,
    portraitUrl: makeStorybookSvgPortrait({
      bgA: '#FCE7F3', bgB: '#FBCFE8', skin: '#FCE0CC', hair: '#3B2314', shirt: '#F472B6', acc: '#FFFDF8', emoji: '💼', hasGlasses: true,
    }),
    voicePitch: 1.18,
    voiceRate: 1.04,
    favIds: ['ice_cream', 'white_rabbit', 'fish_siumai', 'lemontea_pak'],
    outfit: { skin: '#fce0cc', hair: '#3b2314', hairStyle: 'bun', shirt: '#f472b6', accent: '#fff', pants: '#475569', isSkirt: true, hasGlasses: true },
    scenarios: [
      {
        quote: '嘩，呢度仲有以前細個食開嘅懷舊零食同雪糕喎，好掛住呀！',
        choices: [
          { text: '「歡迎歡迎！我哋全部搵老師傅批發返嚟，原汁原味！」', reply: '好治癒呀！收工行入嚟即刻開心晒！', tone: 'good', affinityDelta: 13, tipBonus: 3 },
          { text: '「咪普通士多囉，有咩特別。」', reply: '哦……咁我買完就走啦。', tone: 'bad', affinityDelta: -4, tipBonus: 0 },
        ],
      },
    ],
  },
  {
    id: 'wk_dog',
    name: '放狗鄰居福伯',
    role: '唐樓退休老街坊',
    isWalkIn: true,
    portraitUrl: makeStorybookSvgPortrait({
      bgA: '#DCFCE7', bgB: '#86EFAC', skin: '#ECC4A4', hair: '#94A3B8', shirt: '#10B981', acc: '#FEF3C7', emoji: '🐕',
    }),
    voicePitch: 0.84,
    voiceRate: 0.9,
    favIds: ['vitasoy_glass', 'white_rabbit', 'doll_noodle'],
    outfit: { skin: '#ecc4a4', hair: '#94a3b8', hairStyle: 'short', shirt: '#10b981', accent: '#fef3c7', pants: '#57534e', hasMustache: true },
    scenarios: [
      {
        quote: '老闆早晨／好呀！我隻旺財喺門口睇實隻肥橘貓唔肯走添，哈哈！',
        choices: [
          { text: '「哈哈，波仔最鐘意同旺財做朋友！福伯今日想買啲咩？」', reply: '你間舖氣氛真好，好似返返去八十年代咁！', tone: 'good', affinityDelta: 14, tipBonus: 3 },
          { text: '「唔好俾隻狗嚇親我隻貓呀！」', reply: '旺財好乖㗎嘛，唔好咁緊張啦後生仔。', tone: 'bad', affinityDelta: -4, tipBonus: 0 },
        ],
      },
    ],
  },
  {
    id: 'wk_skate',
    name: '踩板少年阿朗',
    role: '街頭滑板仔',
    isWalkIn: true,
    portraitUrl: makeStorybookSvgPortrait({
      bgA: '#DBEAFE', bgB: '#93C5FD', skin: '#E9BD96', hair: '#1E293B', shirt: '#6366F1', acc: '#FDE047', emoji: '🛹',
    }),
    voicePitch: 1.02,
    voiceRate: 1.1,
    favIds: ['creamsoda_glass', 'mamee_noodle', 'curry_fishball', 'ice_cream'],
    outfit: { skin: '#e9bd96', hair: '#1e293b', hairStyle: 'spiky', shirt: '#6366f1', accent: '#fde047', pants: '#1e293b', isShortSleeve: true },
    scenarios: [
      {
        quote: 'Yo 老闆！喺公園練完招 Ollie，即刻衝過嚟掃冰凍汽水同魚蛋！',
        choices: [
          { text: '「好有型喎！飲飽食醉再練過，幫你整最正嗰份！」', reply: 'Respect 老闆！聯發士多世一！', tone: 'good', affinityDelta: 12, tipBonus: 3 },
          { text: '「踩板小心撞到街坊呀。」', reply: '知啦知啦，我好有分寸㗎。', tone: 'bad', affinityDelta: -3, tipBonus: 0 },
        ],
      },
    ],
  },
];

export const CUSTOMER_BY_ID: Record<string, CustomerProfile> = Object.fromEntries(
  CUSTOMER_PROFILES.map((c) => [c.id, c]),
);
