export const CATEGORIES = [
  'Food',
  'Snacks',
  'Transport',
  'Entertainment',
  'Shopping',
  'Education',
  'Personal Care',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_ICONS: Record<Category, string> = {
  Food: 'utensils',
  Snacks: 'cookie',
  Transport: 'bus',
  Entertainment: 'clapperboard',
  Shopping: 'shopping-bag',
  Education: 'graduation-cap',
  'Personal Care': 'sparkles',
  Other: 'receipt',
};

export const CURRENCY = 'INR' as const;
export const CURRENCY_SYMBOL = '₹' as const;
export const IST_TIMEZONE = 'Asia/Kolkata' as const;

export const INTENTS = ['expense', 'bonus', 'not_expense', 'clarification_required'] as const;
export type Intent = (typeof INTENTS)[number];

export const AI_LANGUAGES = ['auto', 'hinglish', 'bengali', 'banglish'] as const;
export type AiLanguage = (typeof AI_LANGUAGES)[number];
export type DetectedLanguage = Exclude<AiLanguage, 'auto'> | 'english';
export type DetectedScript = 'latin' | 'bengali' | 'mixed';

export const AI_LANGUAGE_OPTIONS: ReadonlyArray<{ value: AiLanguage; label: string; hint: string }> = [
  { value: 'auto', label: 'Auto Detect', hint: 'Let the AI detect your language' },
  { value: 'hinglish', label: 'Hinglish', hint: 'Hindi + English in Roman script' },
  { value: 'bengali', label: 'বাংলা', hint: 'Bengali script (never transliterated)' },
  { value: 'banglish', label: 'Roman Bengali', hint: 'Bengali written in Roman script' },
];

export type LanguageOptionLabel = (typeof AI_LANGUAGE_OPTIONS)[number];

export const ROAST_MODES = ['friendly', 'savage', 'ultra_savage'] as const;
export type RoastMode = (typeof ROAST_MODES)[number];

export const ROAST_MODE_OPTIONS: ReadonlyArray<{
  value: RoastMode;
  label: string;
  description: string;
}> = [
  { value: 'friendly', label: 'Friendly', description: 'Playful and light-hearted teasing.' },
  { value: 'savage', label: 'Savage', description: 'Clever, sarcastic and properly funny.' },
  { value: 'ultra_savage', label: 'Ultra Savage', description: 'Dramatic, exaggerated and entertainingly brutal.' },
];

export const ALLOWANCE_PERIOD_TYPES = ['daily', 'weekly', 'monthly', 'custom'] as const;
export type AllowancePeriodType = (typeof ALLOWANCE_PERIOD_TYPES)[number];

export const ALLOWANCE_PERIOD_OPTIONS: ReadonlyArray<{
  value: AllowancePeriodType;
  label: string;
  description: string;
}> = [
  { value: 'daily', label: 'Daily', description: 'Resets every day at midnight IST.' },
  { value: 'weekly', label: 'Weekly', description: 'Monday to Sunday, IST.' },
  { value: 'monthly', label: 'Monthly', description: 'First to last day of the month, IST.' },
  { value: 'custom', label: 'Custom range', description: 'Pick your own start and end dates.' },
];

export const SITUATIONS = [
  'overspending',
  'impulsive_purchase',
  'within_budget',
  'savings_milestone',
  'spending_mistake',
  'maintaining_discipline',
  'positive_achievement',
] as const;
export type Situation = (typeof SITUATIONS)[number];

export const SITUATION_LABELS: Record<Situation, string> = {
  overspending: 'Overspending',
  impulsive_purchase: 'Impulsive purchase',
  within_budget: 'Within budget',
  savings_milestone: 'Savings milestone',
  spending_mistake: 'Recovering from a mistake',
  maintaining_discipline: 'Maintaining discipline',
  positive_achievement: 'Positive achievement',
};

export const MUSIC_MOODS = ['lofi', 'piano', 'orchestral', 'energetic'] as const;
export type MusicMood = (typeof MUSIC_MOODS)[number];

export const MUSIC_MOOD_LABELS: Record<MusicMood, string> = {
  lofi: 'Lo-fi — study & discipline',
  piano: 'Emotional piano — spending setbacks',
  orchestral: 'Epic orchestral — savings milestones',
  energetic: 'Energetic — positive achievements',
};

export const MUSIC_MOOD_BY_SITUATION: Record<Situation, MusicMood> = {
  overspending: 'piano',
  impulsive_purchase: 'piano',
  spending_mistake: 'piano',
  within_budget: 'lofi',
  maintaining_discipline: 'lofi',
  savings_milestone: 'orchestral',
  positive_achievement: 'energetic',
};

export const MENTOR_IDS = ['kael', 'sora', 'mira', 'orin', 'rin'] as const;
export type MentorId = (typeof MENTOR_IDS)[number];

export interface MentorDialogueSet {
  overspending: string;
  impulsive_purchase: string;
  within_budget: string;
  savings_milestone: string;
  spending_mistake: string;
  maintaining_discipline: string;
  positive_achievement: string;
}

export interface Mentor {
  id: MentorId;
  name: string;
  archetype: string;
  title: string;
  personality: string;
  motto: string;
  palette: {
    background: string;
    primary: string;
    accent: string;
    glow: string;
  };
  dialogues: MentorDialogueSet;
}

/**
 * Original anime-inspired mentors. Names, art direction and dialogue are original
 * works created for Pocket Roast AI. They do not reference or reproduce any
 * existing franchise, character likeness, voice performance or soundtrack.
 */
export const MENTORS: readonly Mentor[] = [
  {
    id: 'kael',
    name: 'Kael',
    archetype: 'The Determined Warrior',
    title: 'Keeper of the First Step',
    personality: 'Disciplined, blunt and quietly encouraging. Believes small daily choices forge strength.',
    motto: 'One deliberate choice is worth a hundred excuses.',
    palette: { background: '#0f1b3d', primary: '#2f4bd8', accent: '#ffd166', glow: '#7289ff' },
    dialogues: {
      overspending:
        'A blade dulls when swung without thought. Your wallet is no different. Sheathe it tonight, and choose one small win tomorrow.',
      impulsive_purchase:
        'The impulse is a loud opponent, not an unbeatable one. You already noticed it — that is the first block in your stance.',
      within_budget:
        'Steady hands win long battles. You stayed inside your limit today. Hold that form and tomorrow will feel lighter.',
      savings_milestone:
        'Every saved rupee is a stone placed in your fortress. Look at what discipline has built — and keep building.',
      spending_mistake:
        'A true warrior does not win every battle. They learn from every defeat. Tomorrow, fight smarter.',
      maintaining_discipline:
        'Discipline is not a dramatic strike; it is the quiet training nobody sees. Keep showing up.',
      positive_achievement:
        'You set a target and met it. That is not luck — that is the warrior you are becoming.',
    },
  },
  {
    id: 'sora',
    name: 'Sora Venn',
    archetype: 'The Strategic Genius',
    title: 'Architect of Smart Choices',
    personality: 'Analytical, witty and calm. Treats every rupee like a piece on a chessboard.',
    motto: 'A clever plan beats an expensive impulse every time.',
    palette: { background: '#10232b', primary: '#1c8f8a', accent: '#f6c453', glow: '#6fe3d9' },
    dialogues: {
      overspending:
        'Interesting move. Your budget just blundered into check. No panic — we reset the board and plan the next three moves.',
      impulsive_purchase:
        'Ah, the classic impulse gambit. Fast, thrilling, and usually a trap. Next time, let the idea sit for a day before it costs you.',
      within_budget:
        'Efficient. Clean. You played your allowance well this period. Keep this opening — it scales beautifully.',
      savings_milestone:
        'Your savings just compounded into a real advantage. This is what happens when patience outplays impulse.',
      spending_mistake:
        'A miscalculated move only matters if you repeat it. Review the pattern, adjust the strategy, and continue the game.',
      maintaining_discipline:
        'Consistency is the strongest strategy on the board. Keep logging, keep adjusting — boring is profitable.',
      positive_achievement:
        'Outstanding calculation. You turned a simple budget into a winning position. I would call it elegant.',
    },
  },
  {
    id: 'mira',
    name: 'Mira',
    archetype: 'The Loyal Adventurer',
    title: 'Compass-Bearer of Big Dreams',
    personality: 'Warm, energetic and optimistic. Connects every saving goal to an adventure worth having.',
    motto: 'Every small stash is a ticket to somewhere new.',
    palette: { background: '#2a1633', primary: '#a64dff', accent: '#ffcf5c', glow: '#e0a3ff' },
    dialogues: {
      overspending:
        'Whoa, that was a detour off the map. No big deal — explorers reroute all the time. Let us check the trail and head back.',
      impulsive_purchase:
        'That shiny souvenir was calling your name, huh? Souvenirs are nice, but remember what destination you are saving for.',
      within_budget:
        'You stayed on the path! That takes real navigation. Imagine how far this habit can carry you.',
      savings_milestone:
        'Look at the horizon — you actually saved that much! Your future adventure just got a little closer.',
      spending_mistake:
        'A wrong turn is just a story waiting to be told later. Pack the lesson, drop the guilt, and keep walking.',
      maintaining_discipline:
        'Every day you track your spending, you are mapping the way forward. The best adventurers know where their supplies go.',
      positive_achievement:
        'Goal reached! You did not just dream about it — you travelled there. I am genuinely proud of you.',
    },
  },
  {
    id: 'orin',
    name: 'Elder Orin',
    archetype: 'The Calm Guardian',
    title: 'Keeper of Quiet Strength',
    personality: 'Gentle, patient and grounding. Reminds students that money mistakes are not moral failures.',
    motto: 'Calm hands make kind and wise decisions.',
    palette: { background: '#12241f', primary: '#3f8f6b', accent: '#ffd98a', glow: '#9be3c2' },
    dialogues: {
      overspending:
        'Breathe. Money got ahead of the plan, not ahead of your worth. We will look at the numbers calmly and begin again.',
      impulsive_purchase:
        'The urge came quickly, and you noticed it. That awareness is a seed. Next time, give it a moment to settle before you decide.',
      within_budget:
        'You kept your balance and your peace. This is responsibility without harshness — the healthiest kind.',
      savings_milestone:
        'Quiet effort has grown into something real. Let yourself feel proud of this, gently.',
      spending_mistake:
        'Mistakes are teachers, not verdicts. Pick up what you learned and walk on. Your next choice is still yours.',
      maintaining_discipline:
        'You do not need to be perfect, only present. Keep logging, keep noticing, and let steadiness do its work.',
      positive_achievement:
        'That was thoughtful and well done. Carry this feeling with you — it is proof of what calm effort achieves.',
    },
  },
  {
    id: 'rin',
    name: 'Rin',
    archetype: 'The Unbreakable Champion',
    title: 'Rising Flame of Comebacks',
    personality: 'Bold, fiery and resilient. Treats every setback as the setup for a comeback.',
    motto: 'Knocked down? Good. Now rise louder.',
    palette: { background: '#2b1420', primary: '#e04f5f', accent: '#ffd166', glow: '#ff9aa5' },
    dialogues: {
      overspending:
        'So the budget took a hit. Big deal. Champions do not stay down — they review the tape and come back sharper.',
      impulsive_purchase:
        'Caught by the impulse monster? It happens. Tag yourself back in and make the next purchase a smart one.',
      within_budget:
        'Now that is champion form. You held the line. Do it again and again until it becomes your default.',
      savings_milestone:
        'Look at that progress. You turned small habits into a real winning streak. Keep that fire burning.',
      spending_mistake:
        'Everyone fumbles. The difference is what happens next. Get up, log it, learn it, and go again stronger.',
      maintaining_discipline:
        'Showing up daily is the most underrated superpower. You are building yours one expense at a time.',
      positive_achievement:
        'Yes! That is the energy of someone who refuses to lose to their own habits. Keep rising.',
    },
  },
] as const;

export const MENTOR_MAP: Record<MentorId, Mentor> = Object.fromEntries(
  MENTORS.map((mentor) => [mentor.id, mentor]),
) as Record<MentorId, Mentor>;

export const DEFAULT_MENTOR_ID: MentorId = 'kael';

export const GUEST_STORAGE_KEY = 'pocket-roast:guest-data' as const;
export const GUEST_STORAGE_VERSION = 1 as const;
export const GUEST_MODE_KEY = 'pocket-roast:guest-mode' as const;

export const LIMITS = {
  maxMessageLength: 500,
  maxDescriptionLength: 120,
  maxAmount: 10_000_000,
  maxImportItems: 500,
  minConfidenceToSave: 0.6,
  idempotencyTtlMs: 10 * 60 * 1000,
} as const;

export const FALLBACK_SAVING_TIP =
  'Try a 24-hour pause on non-essential buys — if you still want it tomorrow, plan for it in your next allowance.';
