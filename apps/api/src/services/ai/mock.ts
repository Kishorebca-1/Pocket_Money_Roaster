import {
  CATEGORIES,
  FALLBACK_SAVING_TIP,
  LIMITS,
  addDays,
  detectLanguage,
  todayInIST,
  type AiExpenseAnalysis,
  type AiExpenseRequestParsed,
  type AiRoastRequestParsed,
  type Category,
  type DetectedLanguage,
  type RoastMode,
  type DetectedScript,
} from '@pocket-roast/shared';
import type { AiProvider, RoastResult } from './types.js';

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const HI_DIGITS = '०१२३४५६७८९';

function normalizeDigits(text: string): string {
  return text.replace(/[০-৯०-९٠-٩]/g, (char) => {
    const bn = BN_DIGITS.indexOf(char);
    if (bn >= 0) return String(bn);
    const hi = HI_DIGITS.indexOf(char);
    if (hi >= 0) return String(hi);
    return char;
  });
}

const CURRENCY = '(?:₹|rs\\.?|inr|rupees?|rupaye?|rupaiya|rupay|taka|tk|bdt|bucks|টাকা|টাকায়|টাকার|রুপি|রুপী|রুপিয়া)';
const NUM = '(\\d+(?:[.,]\\d{1,2})?)';

export function extractMockAmount(raw: string): number | null {
  const text = normalizeDigits(raw);
  const patterns = [
    new RegExp(`${CURRENCY}\\s*(\\d+(?:\\.\\d+)?)\\s*k\\b`, 'i'),
    new RegExp(`${CURRENCY}\\s*${NUM}`, 'i'),
    new RegExp(`${NUM}\\s*${CURRENCY}`, 'i'),
  ];
  let candidate: number | null = null;
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      candidate = Number(match[1].replace(/,/g, ''));
      break;
    }
  }
  if (candidate === null) {
    const cleaned = text
      .replace(/\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/g, ' ')
      .replace(/\d{1,2}:\d{2}/g, ' ');
    const numbers = [...cleaned.matchAll(/\d+(?:[.,]\d{1,2})?/g)].map((m) => Number(m[0].replace(/,/g, '')));
    candidate = numbers.length > 0 ? numbers[0]! : null;
  }
  if (candidate === null || !Number.isFinite(candidate) || candidate <= 0 || candidate > LIMITS.maxAmount) return null;
  return Math.round(candidate * 100) / 100;
}

const EXPENSE_CUE =
  /\b(spent|spend|paid|pay|bought|buy|purchased?|kharch\w*|kharid\w*|liya|liye|khelam|khelum|kheyechi|khabo|kinechi|kinlam|nilam|niyechi|diye|diyechi)\b|খরচ|কিনলাম|কিনেছি|খেলাম|খেয়েছি|দিয়েছি|দিয়ে|নিয়েছি/i;

const BONUS_CUE =
  /\b(bonus|pocket\s*money|allowance|received|got\s+(?:rs\.?|₹|\d)|earned|gifted|gift\s*money|extra\s*money|mila|mili|peyechi|pelam)\b|বোনাস|পকেট\s*মানি|পেয়েছি|পেলাম|দিয়েছে/i;

const STOP_WORDS = new Set(
  [
    'i', 'me', 'my', 'we', 'he', 'she', 'they', 'you', 'it', 'a', 'an', 'the', 'of', 'to', 'at', 'in', 'into', 'from',
    'spent', 'spend', 'spending', 'paid', 'pay', 'bought', 'buy', 'purchased', 'purchase', 'on', 'for', 'today',
    'yesterday', 'tonight', 'morning', 'evening', 'only', 'just', 'about', 'around', 'approx', 'approximately', 'was',
    'were', 'is', 'are', 'and', 'with', 'by', 'rs', 'inr', 'rupee', 'rupees', 'rupaye', 'rupaiya', 'rupay', 'paisa',
    'paise', 'taka', 'tk', 'bdt', 'bucks', 'maine', 'main', 'mera', 'meri', 'mere', 'mujhe', 'ne', 'ki', 'ka', 'ke',
    'ko', 'se', 'mein', 'me', 'pe', 'par', 'tha', 'thi', 'the', 'hai', 'hain', 'kiya', 'kiye', 'gaya', 'gayi', 'khaya',
    'khaye', 'kharid', 'kharida', 'kharidi', 'liya', 'liye', 'kharch', 'kharcha', 'kar', 'karke', 'karta', 'karti',
    'ami', 'amar', 'amake', 'aaj', 'aj', 'kal', 'kalke', 'gotokal', 'theke', 'diye', 'diyechi', 'korechi', 'korlam',
    'korte', 'khelam', 'khelum', 'kheyechi', 'khacchi', 'kinlam', 'kinechi', 'kinbo', 'nilam', 'niyechi', 'holo',
    'hoyeche', 'chilo', 'chhilo', 'ekta', 'ekti', 'k', 'e', 'te', 'ta', 'er', 'ar', 'o',
    'আজ', 'কাল', 'গতকাল', 'আমি', 'আমার', 'আমাকে', 'খরচ', 'করলাম', 'করে', 'দিয়ে', 'দিয়েছি', 'খেলাম', 'খেয়েছি',
    'কিনলাম', 'কিনেছি', 'নিয়েছি', 'একটা', 'একটি', 'জন্য', 'থেকে', 'হলো', 'ছিল', 'টা', 'টাকা', 'টাকায়', 'টাকার',
    'রুপি', 'রুপী', 'রুপিয়া', 'মধ্যে', 'এবং', 'ও',
  ].map((word) => word.toLowerCase()),
);

const CATEGORY_KEYWORDS: Array<{ category: Category; keywords: string[] }> = [
  {
    category: 'Snacks',
    keywords: ['chips', 'samosa', 'singara', 'biscuit', 'chocolate', 'cake', 'pastry', 'cold drink', 'coke', 'pepsi', 'fanta', 'sprite', 'snack', 'chanachur', 'nimki', 'candy', 'ice cream', 'sweets', 'misti', 'চিপস', 'সিঙ্গাড়া', 'সামোসা', 'বিস্কুট', 'চকলেট', 'কেক', 'স্ন্যাকস', 'মিষ্টি', 'আইসক্রিম'],
  },
  {
    category: 'Food',
    keywords: ['momos', 'momo', 'biryani', 'pizza', 'burger', 'roll', 'chowmin', 'chowmein', 'noodles', 'maggi', 'canteen', 'lunch', 'dinner', 'breakfast', 'tiffin', 'khana', 'khaana', 'khabar', 'khaoa', 'restaurant', 'thali', 'rice', 'dal', 'egg', 'chicken', 'fish', 'coffee', 'tea', 'chai', 'milk', 'fruit', 'meal', 'momo', 'মোমো', 'বিরিয়ানি', 'ভাত', 'মাছ', 'মাংস', 'ডিম', 'রুটি', 'চা', 'কফি', 'দুধ', 'খাবার', 'খাওয়া', 'ফল', 'রেস্টুরেন্ট'],
  },
  {
    category: 'Transport',
    keywords: ['bus', 'auto', 'metro', 'train', 'cab', 'taxi', 'uber', 'ola', 'rickshaw', 'petrol', 'diesel', 'fuel', 'ticket', 'fare', 'toto', 'bike', 'scooter', 'transport', 'বাস', 'অটো', 'মেট্রো', 'ট্রেন', 'ট্যাক্সি', 'রিকশা', 'পেট্রোল', 'ভাড়া', 'টিকিট'],
  },
  {
    category: 'Entertainment',
    keywords: ['movie', 'cinema', 'film', 'game', 'gaming', 'netflix', 'prime video', 'spotify', 'subscription', 'party', 'concert', 'arcade', 'bowling', 'pubg', 'bgmi', 'reel', 'সিনেমা', 'মুভি', 'গেম', 'পার্টি', 'সাবস্ক্রিপশন'],
  },
  {
    category: 'Shopping',
    keywords: ['shirt', 't-shirt', 'tshirt', 'jeans', 'pant', 'pants', 'shoes', 'sneakers', 'dress', 'kurti', 'saree', 'clothes', 'amazon', 'flipkart', 'myntra', 'bag', 'backpack', 'watch', 'headphones', 'earphones', 'gadget', 'charger', 'gift', 'জামা', 'জুতো', 'শার্ট', 'প্যান্ট', 'শাড়ি', 'ব্যাগ', 'ঘড়ি', 'কাপড়'],
  },
  {
    category: 'Education',
    keywords: ['book', 'books', 'notebook', 'copy', 'pen', 'pencil', 'exam', 'exam fee', 'fee', 'fees', 'tuition', 'course', 'udemy', 'coursera', 'stationery', 'photocopy', 'xerox', 'print', 'class', 'বই', 'খাতা', 'কলম', 'পরীক্ষা', 'ফি', 'টিউশন', 'কোর্স', 'স্টেশনারি'],
  },
  {
    category: 'Personal Care',
    keywords: ['soap', 'shampoo', 'haircut', 'salon', 'trim', 'cream', 'face wash', 'facewash', 'lotion', 'deodorant', 'perfume', 'medicine', 'doctor', 'tablet', 'gym', 'protein', 'makeup', 'সাবান', 'শ্যাম্পু', 'সেলুন', 'ক্রিম', 'ওষুধ', 'ডাক্তার', 'জিম'],
  },
];

function matchesKeyword(text: string, keyword: string): boolean {
  if (/^[a-z0-9 -]+$/.test(keyword)) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z])${escaped}(?:[^a-z]|$)`, 'i').test(text);
  }
  return text.includes(keyword);
}

export function classifyExpense(raw: string): Category {
  const text = raw.toLowerCase();
  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((keyword) => matchesKeyword(text, keyword))) return category;
  }
  return 'Other';
}

export function extractMockDescription(raw: string): string {
  const text = normalizeDigits(raw)
    .replace(new RegExp(CURRENCY, 'gi'), ' ')
    .replace(new RegExp(`\\d+(?:\\.\\d+)?\\s*${CURRENCY}`, 'gi'), ' ')
    .replace(new RegExp(`${CURRENCY}\\s*\\d+(?:\\.\\d+)?\\s*k?`, 'gi'), ' ')
    .replace(/\d+(?:[.,]\d{1,2})?/g, ' ');
  const tokens = text
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !STOP_WORDS.has(token.toLowerCase()));
  if (tokens.length === 0) return '';
  const description = tokens.slice(0, 6).join(' ');
  return description.charAt(0).toUpperCase() + description.slice(1);
}

function extractMockDate(raw: string, now: Date): string {
  const today = todayInIST(now);
  const text = normalizeDigits(raw).toLowerCase();
  const daysAgo = text.match(/(\d+)\s*(?:days?|din|দিন)\s*(?:ago|pehle|aage|আগে)/);
  if (daysAgo?.[1]) return addDays(today, -Number(daysAgo[1]));
  if (/\b(yesterday|gotokal|kal|kalke)\b|গতকাল|কাল/.test(text)) return addDays(today, -1);
  return today;
}

const ROAST_TEMPLATES: Record<DetectedLanguage, Record<RoastMode, string[]>> = {
  english: {
    friendly: [
      '₹{amount} on {desc}? Bold choice. Your wallet is pretending not to cry.',
      '{desc} for ₹{amount} — worth it? Only your bank balance knows the truth.',
      'Another day, another {desc}. Your wallet has started keeping a diary.',
    ],
    savage: [
      '₹{amount} on {desc}. Incredible. Your wallet just filed a missing person report.',
      'You and {desc}: a love story your allowance never consented to.',
      '₹{amount} for {desc}. Your future self just sighed loud enough to shake the piggy bank.',
    ],
    ultra_savage: [
      '₹{amount} on {desc}?! The audacity! Your wallet has left the group chat and changed its number.',
      'Breaking news: local student spends ₹{amount} on {desc}; piggy bank last seen sobbing in the corner.',
      '₹{amount} on {desc}. The piggy bank has drafted a will and left everything to someone more responsible.',
    ],
  },
  hinglish: {
    friendly: [
      '₹{amount} {desc} pe? Tareef toh badhiya hai, par wallet thoda naraz hai.',
      'Waah, {desc} aur ₹{amount} — combo mast hai, bas budget ne muh banaya hai.',
      '{desc} ke liye ₹{amount}? Dil khush, wallet thoda sad. Balance zaroor dekh lena.',
    ],
    savage: [
      '₹{amount} {desc} pe uda diye. Wallet ne bas ek hi decision liya — rona.',
      'Aap aur {desc} — ek prem kahani jise allowance ne kabhi approve nahi kiya.',
      '₹{amount} for {desc}? Lagta hai budget aur aap ka rishta ab official nahi raha.',
    ],
    ultra_savage: [
      '₹{amount} {desc} pe?! Tauba tauba! Wallet ne ghar chhod diya, number badal liya aur ab complaint likh raha hai.',
      'Breaking news: {desc} ke liye ₹{amount} gaye. Gullak kone mein baith ke soch raha hai usne kya paap kiya tha.',
      '₹{amount} {desc} pe? Piggy bank ne aansu ponchh ke seedha retirement plan bana liya.',
    ],
  },
  banglish: {
    friendly: [
      '₹{amount} diye {desc} kinle? Khushi beshi, kintu wallet ektu mukh bana diyeche.',
      '{desc} ar ₹{amount} — combo ta darun, shudhu budget ektu chupchap kede portache.',
      '{desc} er jonno ₹{amount}? Mojar, kintu balance ta ekbar dekhe niyo.',
    ],
    savage: [
      '₹{amount} diye {desc}? Wallet tor sathe bondho kore kotha bolar icche korche na.',
      'Tui ar {desc} — ek prem kahani ja allowance kokhono approve korlo na.',
      '₹{amount} {desc} er jonno? Budget ar tor bondhutto ekhon ekta kotha hoye gelo.',
    ],
    ultra_savage: [
      '₹{amount} {desc} er jonno?! Wallet bari chhere paliyeche, number change koreche, ar ekhon complaint likhche.',
      'Breaking news: {desc} er jonno ₹{amount} gelo. Gullak konaye boshe bhabshe choto belay ki bhul korechilo.',
      '₹{amount} {desc}? Piggy bank chokher jal muchhe retirement er plan korte boshe geche.',
    ],
  },
  bengali: {
    friendly: [
      '₹{amount} দিয়ে {desc}? সাহস আছে! ওয়ালেট শুধু চোখের জল চেপে রেখেছে।',
      '{desc}-এ ₹{amount} — খুশি বেশ, শুধু মানিব্যাগটা একটু দীর্ঘশ্বাস ফেলছে।',
      '{desc}-এর জন্য ₹{amount}? মজা হয়েছে, তবে ব্যালান্সটা একবার দেখে নিন।',
    ],
    savage: [
      '₹{amount} দিয়ে {desc}? দুর্দান্ত! আপনার ওয়ালেট এই মুহূর্তে নিখোঁজ হওয়ার রিপোর্ট দিয়েছে।',
      'আপনি আর {desc} — এমন এক প্রেমের গল্প, যেখানে অ্যামাউন্টের কোনো সম্মতি ছিল না।',
      '₹{amount} দিয়ে {desc}? মনে হচ্ছে বাজেট আর আপনার সম্পর্ক এখন আর অফিসিয়াল নয়।',
    ],
    ultra_savage: [
      '₹{amount} দিয়ে {desc}?! কী দুঃসাহস! ওয়ালেট ঘর ছেড়ে চলে গেছে আর ফোন নম্বর বদলে ফেলেছে।',
      'ব্রেকিং নিউজ: {desc}-এর পেছনে ₹{amount} গেল। গুল্লক কোণায় বসে ভাবছে, ছোটবেলায় কী ভুল করেছিল!',
      '₹{amount} দিয়ে {desc}? পিগি ব্যাংক চোখের জল মুছে সরাসরি রিটায়ারমেন্ট প্ল্যান বানিয়ে ফেলেছে।',
    ],
  },
};

const TIPS: Record<Category, Record<DetectedLanguage, string>> = {
  Food: {
    english: 'Cook one meal at home instead of eating out this week — a single home-cooked dinner can save you ₹80–₹120.',
    hinglish: 'Is hafte ek baar bahar ka khana skip karke ghar pe bana lo — ek meal se hi ₹80–₹120 bach sakte hain.',
    banglish: 'Ei saptah ekbar baire khaoa bad diye bari te ranna koro — ekta meal thekei ₹80–₹120 bache jete pare.',
    bengali: 'এই সপ্তাহে একবার বাইরের খাবার বাদ দিয়ে বাড়িতে রান্না করুন — একবারেই ₹80–₹120 বাঁচতে পারে।',
  },
  Snacks: {
    english: 'Carry a water bottle and a pack of homemade snacks — small cravings can quietly cost ₹50–₹100 a week.',
    hinglish: 'Ghar se paani ki bottle aur thoda ghar ka snack le jao — chhoti cravings hafte mein chupke se ₹50–₹100 kha jaati hain.',
    banglish: 'Bari theke jol er bottle ar ektu ghorey toiri snack niye jao — choto chahida saptah e chupchap ₹50–₹100 kheye fele.',
    bengali: 'বাড়ি থেকে জলের বোতল আর একটু ঘরে তৈরি নাস্তা নিয়ে যান — ছোট্ট চাহিদা সপ্তাহে চুপচাপ ₹50–₹100 খেয়ে ফেলে।',
  },
  Transport: {
    english: 'Check whether a bus pass or shared auto is cheaper for this route — passes often pay for themselves within a week.',
    hinglish: 'Agli baar is route ke liye bus pass ya shared auto ka hisaab lagao — aksar pass hafte bhar mein hi paisa wasool kar deta hai.',
    banglish: 'Porobarti bar ei route e bus pass ba shared auto sosta pore — pass prai saptah er moddhei taka tule dey.',
    bengali: 'পরের বার এই রুটে বাস পাস বা শেয়ার অটো সস্তা পড়ে কি না দেখুন — পাস প্রায় এক সপ্তাহেই টাকা তুলে দেয়।',
  },
  Entertainment: {
    english: 'Set a small monthly cap for fun and wait 24 hours before paying for any subscription or in-game item.',
    hinglish: 'Masti ke liye ek chhota monthly budget fix karo aur kisi bhi subscription ya in-game item se pehle 24 ghante ruko.',
    banglish: 'Moja r jonno choto monthly budget fix koro ar kono subscription ba in-game item er age 24 ghonta opeksha koro.',
    bengali: 'আনন্দের জন্য একটি ছোট মাসিক বাজেট ঠিক করুন এবং যেকোনো সাবস্ক্রিপশন বা ইন-গেম আইটেমের আগে ২৪ ঘণ্টা অপেক্ষা করুন।',
  },
  Shopping: {
    english: 'Use a 24-hour wishlist rule: if you still need it tomorrow, plan it into next week’s budget instead of buying it now.',
    hinglish: '24 ghante ka wishlist rule follow karo: agar kal bhi zaroorat lage, toh abhi lene ke bajaye agle hafte ke budget mein plan karo.',
    banglish: '24 ghontar wishlist rule follow koro: kal o jodi dorkar hoy, tahole ekhoni na kine next week er budget e plan koro.',
    bengali: '২৪ ঘণ্টার উইশলিস্ট নিয়ম মানুন: আগামীকালও যদি দরকার হয়, তাহলে এখনই না কিনে পরের সপ্তাহের বাজেটে রাখুন।',
  },
  Education: {
    english: 'Check your library or borrow from a classmate before buying study material — one reused textbook can save ₹200 or more.',
    hinglish: 'Study material khareedne se pehle library ya classmate se borrow karo — ek reused book hi ₹200 ya zyada bacha sakti hai.',
    banglish: 'Study material kinar age library ba classmate er kach theke borrow koro — ekta reused book i ₹200 ba beshi bachate pare.',
    bengali: 'স্টাডি মেটেরিয়াল কেনার আগে লাইব্রেরি বা বন্ধুর কাছ থেকে ধার নিন — একটি পুনর্ব্যবহৃত বইই ₹200 বা বেশি বাঁচাতে পারে।',
  },
  'Personal Care': {
    english: 'Compare price per ml and pick a refill or value pack next time — a simple switch can trim ₹50–₹150 off the bill.',
    hinglish: 'Price per ml compare karo aur agli baar refill ya value pack lo — ek simple switch se ₹50–₹150 tak kam ho sakte hain.',
    banglish: 'Price per ml compare koro ar porer bar refill ba value pack nao — ekta simple switch e ₹50–₹150 kome jete pare.',
    bengali: 'প্রতি মিলিলিটারের দাম মিলিয়ে দেখুন এবং পরের বার রিফিল বা ভ্যালু প্যাক নিন — এই বদলেই ₹50–₹150 কমতে পারে।',
  },
  Other: {
    english: FALLBACK_SAVING_TIP,
    hinglish: 'Koi bhi non-essential cheez lene se pehle 24 ghante ruko — phir bhi chahiye toh agle allowance mein plan karo.',
    banglish: 'Kono non-essential jinish kenar age 24 ghonta opeksha koro — tarpor o dorkar hole next allowance e plan koro.',
    bengali: 'অপ্রয়োজনীয় কিছু কেনার আগে ২৪ ঘণ্টা থামুন — তারপরও দরকার হলে পরের অ্যালাউন্সে সেটির জন্য জায়গা রাখুন।',
  },
};

const CLARIFY_AMOUNT: Record<DetectedLanguage, string> = {
  english: 'How much did you spend, in rupees? I will not guess your money.',
  hinglish: 'Arre, kitne ka kharcha hua? Rupees mein amount batao na, main andaza nahi lagaunga.',
  banglish: 'Arre, koto taka kharch holo? Amount ta bolo na, ami anuman korbo na.',
  bengali: 'আরে, কত টাকা খরচ হলো? অঙ্কটা বলুন তো, আমি অনুমান করব না।',
};

const CLARIFY_ITEM: Record<DetectedLanguage, string> = {
  english: 'What did you spend it on? Give me the item and the amount, like “₹100 on momos”.',
  hinglish: 'Paisa kis cheez pe gaya? Item aur amount batao, jaise “₹100 momos pe”.',
  banglish: 'Taka ta kisher pe gelo? Jinish ar amount bolo, jemon “₹100 momos”.',
  bengali: 'টাকাটা কীসের পেছনে গেল? জিনিস আর অঙ্কটা বলুন, যেমন “মোমোতে ₹100”।',
};

const NOT_EXPENSE: Record<DetectedLanguage, string> = {
  english: 'That does not sound like an expense. Tell me something you spent on — for example, “I spent ₹100 on momos today.”',
  hinglish: 'Ye koi kharcha nahi lag raha. Batao kis cheez pe paisa gaya — jaise “Aaj ₹100 momos pe kharch kiye.”',
  banglish: 'Eta kono kharcha mone hocche na. Bolo kishe taka gElo — jemon “Aaj ₹100 diye momos khelam.”',
  bengali: 'এটা কোনো খরচ মনে হচ্ছে না। বলুন কীসে টাকা গেল — যেমন “আজ মোমোতে ₹100 খরচ করলাম।”',
};

function mockSeed(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return hash;
}

function renderRoast(language: DetectedLanguage, mode: RoastMode, amount: number, description: string, seed: number): string {
  const templates = ROAST_TEMPLATES[language][mode];
  const template = templates[seed % templates.length]!;
  return template.replaceAll('{amount}', String(amount)).replaceAll('{desc}', description);
}

function emptyAnalysis(
  language: DetectedLanguage,
  script: DetectedScript,
  roast: string,
  clarification: string,
  confidence: number,
): AiExpenseAnalysis {
  return {
    intent: 'clarification_required',
    amount: null,
    description: null,
    category: null,
    expense_date: null,
    detected_language: language,
    detected_script: script,
    roast,
    saving_tip: null,
    confidence,
    clarification,
  };
}

/**
 * Deterministic, offline stand-in for Gemini used by automated tests and the explicit
 * MOCK_AI development mode. Every response is labelled source: "mock"; it never
 * pretends to be a Gemini response.
 */
export function createMockAiProvider(now: () => Date = () => new Date()): AiProvider {
  return {
    source: 'mock',
    async analyzeExpense(input: AiExpenseRequestParsed): Promise<AiExpenseAnalysis> {
      const current = now();
      const detection = detectLanguage(input.message, input.language);
      const { language, script } = detection;
      const amount = extractMockAmount(input.message);
      const hasBonusCue = BONUS_CUE.test(input.message) && !EXPENSE_CUE.test(input.message);
      const hasCue = EXPENSE_CUE.test(input.message);
      const description = extractMockDescription(input.message);

      if (hasBonusCue && amount !== null) {
        return {
          intent: 'bonus',
          amount,
          description: 'Bonus',
          category: null,
          expense_date: null,
          detected_language: language,
          detected_script: script,
          roast: `₹${amount} bonus?! Look at you suddenly acting rich—don't let it evaporate on momos by tonight.`,
          saving_tip: `Added to your allowance! Lock away at least ₹${Math.round(amount * 0.3)} right now before impulse spending kicks in.`,
          confidence: 0.92,
          clarification: null,
        };
      }

      const applyBudgetTone = (baseRoast: string, baseTip: string, spentAmount: number): { roast: string; savingTip: string } => {
        const ctx = input.budgetContext;
        if (!ctx || ctx.remaining === null) return { roast: baseRoast, savingTip: baseTip };
        const projectedRemaining = ctx.remaining - spentAmount;
        if (projectedRemaining < 0) {
          return {
            roast: `${baseRoast} Seriously though, your budget is already ₹${Math.abs(Math.round(projectedRemaining))} in the red—your wallet is on life support.`,
            savingTip: `You are over your ${ctx.periodType} budget. Pause all non-essential spends for the next few days and stick strictly to essentials.`,
          };
        }
        if (ctx.allowanceAmount > 0 && projectedRemaining / ctx.allowanceAmount < 0.2) {
          return {
            roast: `${baseRoast} Heads up: your budget is super tight now with only ₹${Math.round(projectedRemaining)} left.`,
            savingTip: `Your ${ctx.periodType} budget is under 20% remaining. Skip impulse snacks/delivery and cook or eat at home until the reset.`,
          };
        }
        return { roast: baseRoast, savingTip: baseTip };
      };

      if (amount !== null && description.length > 0 && (hasCue || input.message.trim().split(/\s+/).length <= 5)) {
        const category = classifyExpense(input.message);
        const seed = mockSeed(input.message.toLowerCase());
        const { roast, savingTip } = applyBudgetTone(
          renderRoast(language, input.roastMode, amount, description, seed),
          TIPS[category][language],
          amount,
        );
        return {
          intent: 'expense',
          amount,
          description,
          category,
          expense_date: extractMockDate(input.message, current),
          detected_language: language,
          detected_script: script,
          roast,
          saving_tip: savingTip,
          confidence: 0.93,
          clarification: null,
        };
      }

      if (amount !== null && description.length > 0) {
        const category = classifyExpense(input.message);
        const seed = mockSeed(input.message.toLowerCase());
        return {
          intent: 'expense',
          amount,
          description,
          category,
          expense_date: extractMockDate(input.message, current),
          detected_language: language,
          detected_script: script,
          roast: renderRoast(language, input.roastMode, amount, description, seed),
          saving_tip: TIPS[category][language],
          confidence: 0.8,
          clarification: null,
        };
      }

      if (amount !== null && description.length === 0) {
        return emptyAnalysis(language, script, 'Money moved, but the detective needs more clues.', CLARIFY_ITEM[language], 0.5);
      }
      if (hasCue) {
        return emptyAnalysis(language, script, 'Nice try, but my calculator needs a number.', CLARIFY_AMOUNT[language], 0.45);
      }
      return {
        intent: 'not_expense',
        amount: null,
        description: null,
        category: null,
        expense_date: null,
        detected_language: language,
        detected_script: script,
        roast: 'I roast spending, not small talk. Give me a receipt to work with.',
        saving_tip: null,
        confidence: 0.85,
        clarification: NOT_EXPENSE[language],
      };
    },

    async roastExpense(input: AiRoastRequestParsed): Promise<RoastResult> {
      const detection = detectLanguage(input.description, input.language);
      const language = detection.language;
      const seed = mockSeed(`${input.description}|${input.amount}`);
      return {
        roast: renderRoast(language, input.roastMode, input.amount, input.description, seed),
        saving_tip: TIPS[input.category][language],
        detected_language: language,
        roast_mode: input.roastMode,
      };
    },
  };
}

export { CATEGORIES };
