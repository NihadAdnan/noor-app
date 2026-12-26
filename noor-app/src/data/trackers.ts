import {
  BookHeart, BookOpen, BookOpenCheck, CircleDot, HandCoins, HandHeart, Heart, Moon, MoonStar, Repeat, Sparkles, Star, Sun, Sunrise, Sunset,
  UtensilsCrossed, type LucideIcon
} from 'lucide-react';

export interface TrackerDef {
  id: string;
  name: string;
  icon: LucideIcon;
  /** 1 = a simple check mark */
  goal: number;
  unit?: string;
  /** How much one tap adds */
  step?: number;
  hint?: string;
  /** Counted by another part of the app */
  source?: 'tasbih' | 'duas';
  fridayOnly?: boolean;
  custom?: boolean;
}

export const TRACKERS: TrackerDef[] = [
  { id: 'quran', name: 'Quran', icon: BookOpen, goal: 2, unit: 'pages' },
  { id: 'morning', name: 'Morning adhkar', icon: Sun, goal: 1 },
  { id: 'evening', name: 'Evening adhkar', icon: Sunset, goal: 1 },
  { id: 'dhikr', name: 'Dhikr', icon: CircleDot, goal: 100, unit: 'counted', source: 'tasbih', hint: 'Counts with your tasbih' },
  { id: 'duas', name: 'Duas', icon: HandHeart, goal: 3, unit: 'read', source: 'duas', hint: 'Counts when you tap “I read this” on a dua' },
  { id: 'sadaqah', name: 'Sadaqah', icon: HandCoins, goal: 1 },
  { id: 'sunnah', name: 'Sunnah prayers', icon: Star, goal: 12, unit: "rak'ahs", step: 2 },
  { id: 'witr', name: 'Witr', icon: Moon, goal: 1 },
  { id: 'tahajjud', name: 'Tahajjud', icon: MoonStar, goal: 1 },
  { id: 'duha', name: 'Duha', icon: Sunrise, goal: 1 },
  { id: 'fasting', name: 'Fasting', icon: UtensilsCrossed, goal: 1 },
  { id: 'istighfar', name: 'Istighfar', icon: Repeat, goal: 100, unit: 'times', step: 10 },
  { id: 'durood', name: 'Durood', icon: Heart, goal: 100, unit: 'times', step: 10 },
  { id: 'mulk', name: 'Surah Al-Mulk', icon: BookOpenCheck, goal: 1 },
  { id: 'kahf', name: 'Surah Al-Kahf', icon: BookHeart, goal: 1, fridayOnly: true, hint: 'Shown on Fridays' }
];

export const CUSTOM_ICON = Sparkles;
export const DEFAULT_TRACKERS = ['quran', 'morning', 'evening', 'dhikr', 'duas', 'sadaqah'];
