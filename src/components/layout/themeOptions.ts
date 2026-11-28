import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';

import type { ThemeMode } from '@/theme/theme';

export const THEME_OPTIONS: readonly { value: ThemeMode; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];
