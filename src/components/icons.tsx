import type { LucideIcon } from 'lucide-react';

// One icon system for the admin: Lucide, one stroke, a size per place.
// The stroke stays 1.75px at every size (absoluteStrokeWidth), so small icons don't look thin
// and large ones don't look heavy.
export const ICON_SIZE = {
  status: 14, // beside a small label, such as VIP
  button: 16, // inside buttons and fields, and chevrons on rows
  field: 16,
  content: 18, // in cards, rows and stats
  nav: 18, // the laptop sidebar and the phone menu
  header: 20, // the phone top bar: bell and menu
  tab: 22, // the phone bottom bar (set in CSS, since the same icon is used in the sidebar)
} as const;

export const ICON_STROKE = 1.75;

export type IconSize = keyof typeof ICON_SIZE;

// Decorative by default: the text beside it says what it means. Pass `label` for an icon on its own.
export function Icon({ icon: Glyph, size = 'content', className = '', label }: { icon: LucideIcon; size?: IconSize; className?: string; label?: string }) {
  return (
    <Glyph
      className={`icon flex-none ${className}`}
      size={ICON_SIZE[size]}
      strokeWidth={ICON_STROKE}
      absoluteStrokeWidth
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  );
}
