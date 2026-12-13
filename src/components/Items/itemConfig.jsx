import React from 'react';
import { BowArrow, Wand, Amphora, ScrollText, LayoutGridCircles } from 'lucide-react';

export function OctahedronIcon({ size = 16, className = '', ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12.859 21.652l8.845 -8.949a.984 .984 0 0 0 0 -1.407l-8.845 -8.948a1.233 1.233 0 0 0 -1.718 0l-8.845 8.949a.984 .984 0 0 0 0 1.407l8.845 8.949a1.234 1.234 0 0 0 1.718 -.001" />
      <path d="M2 12c.004 .086 .103 .178 .296 .246l8.845 2.632c.459 .163 1.259 .163 1.718 0l8.845 -2.632c.195 -.07 .294 -.156 .296 -.243" />
      <path d="M12 2.12v19.76" />
    </svg>
  );
}

export const ITEM_COLORS = [
  {
    id: 'slate',
    label: 'Slate',
    bg: 'bg-slate-800/40',
    text: 'text-slate-300',
    dot: 'bg-slate-400',
    color: '#94a3b8',
    glow: 'linear-gradient(to left, rgba(148, 163, 184, 0.3) 0%, rgba(148, 163, 184, 0.22) 10%, rgba(148, 163, 184, 0.13) 18%, rgba(148, 163, 184, 0.05) 25%, transparent 33.3%)',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    bg: 'bg-emerald-950/40',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    color: '#10b981',
    glow: 'linear-gradient(to left, rgba(16, 185, 129, 0.35) 0%, rgba(16, 185, 129, 0.25) 10%, rgba(16, 185, 129, 0.15) 18%, rgba(16, 185, 129, 0.06) 25%, transparent 33.3%)',
  },
  {
    id: 'sky',
    label: 'Sky',
    bg: 'bg-sky-950/40',
    text: 'text-sky-300',
    dot: 'bg-sky-400',
    color: '#0ea5e9',
    glow: 'linear-gradient(to left, rgba(14, 165, 233, 0.35) 0%, rgba(14, 165, 233, 0.25) 10%, rgba(14, 165, 233, 0.15) 18%, rgba(14, 165, 233, 0.06) 25%, transparent 33.3%)',
  },
  {
    id: 'purple',
    label: 'Purple',
    bg: 'bg-purple-950/40',
    text: 'text-purple-300',
    dot: 'bg-purple-400',
    color: '#a855f7',
    glow: 'linear-gradient(to left, rgba(168, 85, 247, 0.35) 0%, rgba(168, 85, 247, 0.25) 10%, rgba(168, 85, 247, 0.15) 18%, rgba(168, 85, 247, 0.06) 25%, transparent 33.3%)',
  },
  {
    id: 'amber',
    label: 'Amber',
    bg: 'bg-amber-950/60',
    text: 'text-amber-300',
    dot: 'bg-amber-400',
    color: '#f59e0b',
    glow: 'linear-gradient(to left, rgba(245, 158, 11, 0.4) 0%, rgba(245, 158, 11, 0.29) 10%, rgba(245, 158, 11, 0.17) 18%, rgba(245, 158, 11, 0.07) 25%, transparent 33.3%)',
  },
  {
    id: 'rose',
    label: 'Rose',
    bg: 'bg-rose-950/40',
    text: 'text-rose-300',
    dot: 'bg-rose-400',
    color: '#f43f5e',
    glow: 'linear-gradient(to left, rgba(244, 63, 94, 0.4) 0%, rgba(244, 63, 94, 0.29) 10%, rgba(244, 63, 94, 0.17) 18%, rgba(244, 63, 94, 0.07) 25%, transparent 33.3%)',
  },
];

export const RESOURCE_COLORS = [
  {
    id: 'none',
    label: 'No Color',
    bg: 'bg-dnd-card',
    text: 'text-slate-200',
    dot: 'border border-slate-500/80 bg-transparent',
    color: 'transparent',
    glow: 'none',
  },
  ...ITEM_COLORS,
];

export const COLOR_ORDER = {
  slate: 0,
  emerald: 1,
  sky: 2,
  purple: 3,
  amber: 4,
  rose: 5,
};

export const CATEGORY_ORDER = ['gear', 'magic', 'consumable', 'scroll', 'component', 'other'];

export const ITEM_CATEGORIES = [
  { id: 'gear', label: 'Gear & Equipment', shortLabel: 'Gear', icon: BowArrow },
  { id: 'magic', label: 'Magic Item', shortLabel: 'Magic', icon: Wand },
  { id: 'consumable', label: 'Consumables', shortLabel: 'Consumables', icon: Amphora },
  { id: 'scroll', label: 'Spell Scrolls', shortLabel: 'Scrolls', icon: ScrollText },
  { id: 'component', label: 'Spell Components', shortLabel: 'Components', icon: OctahedronIcon },
  { id: 'other', label: 'Other', shortLabel: 'Other', icon: LayoutGridCircles },
];

export function getCategoryConfig(categoryId) {
  const resolved = categoryId === 'general' ? 'gear' : categoryId;
  return ITEM_CATEGORIES.find((c) => c.id === resolved) || ITEM_CATEGORIES[0];
}

export function getCategoryIcon(category) {
  return getCategoryConfig(category).icon;
}

// Maps legacy rarity IDs to colors if present, or resolves color directly
export function getColorConfig(colorId) {
  if (colorId === 'none') {
    return RESOURCE_COLORS[0];
  }
  const legacyMap = {
    common: 'slate',
    uncommon: 'emerald',
    rare: 'sky',
    very_rare: 'purple',
    legendary: 'amber',
    artifact: 'rose',
    blue: 'sky',
  };
  const resolved = legacyMap[colorId] || colorId;
  return (
    ITEM_COLORS.find((c) => c.id === resolved) ||
    RESOURCE_COLORS.find((c) => c.id === resolved) ||
    ITEM_COLORS[0]
  );
}
