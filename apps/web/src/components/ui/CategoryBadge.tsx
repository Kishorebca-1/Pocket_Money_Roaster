import {
  Bus,
  Clapperboard,
  Cookie,
  GraduationCap,
  Receipt,
  ShoppingBag,
  Sparkles,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '@pocket-roast/shared';

export const CATEGORY_ICON_MAP: Record<Category, LucideIcon> = {
  Food: Utensils,
  Snacks: Cookie,
  Transport: Bus,
  Entertainment: Clapperboard,
  Shopping: ShoppingBag,
  Education: GraduationCap,
  'Personal Care': Sparkles,
  Other: Receipt,
};

export const CATEGORY_COLOR_MAP: Record<Category, string> = {
  Food: 'bg-orange-50 text-orange-700 border-orange-100',
  Snacks: 'bg-amber-50 text-amber-700 border-amber-100',
  Transport: 'bg-sky-50 text-sky-700 border-sky-100',
  Entertainment: 'bg-violet-50 text-violet-700 border-violet-100',
  Shopping: 'bg-pink-50 text-pink-700 border-pink-100',
  Education: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  'Personal Care': 'bg-teal-50 text-teal-700 border-teal-100',
  Other: 'bg-navy-50 text-navy-700 border-navy-100',
};

export function CategoryBadge({ category }: { category: Category }): JSX.Element {
  const Icon = CATEGORY_ICON_MAP[category] ?? Receipt;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${CATEGORY_COLOR_MAP[category]}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {category}
    </span>
  );
}

export function CategoryIcon({ category, className = 'h-5 w-5' }: { category: Category; className?: string }): JSX.Element {
  const Icon = CATEGORY_ICON_MAP[category] ?? Receipt;
  return <Icon className={className} aria-hidden="true" />;
}
