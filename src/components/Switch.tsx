import type { MouseEventHandler } from 'react';

// An on/off switch that acts the moment it's tapped. In a form with a server action it submits
// (type "submit"); elsewhere it calls onClick. The text says what's switched, and the switch shows the state.
export default function Switch({
  on,
  label,
  onLabel,
  offLabel,
  type = 'submit',
  onClick,
  ariaLabel,
  disabled,
  labelClassName = '',
  className = '',
}: {
  on: boolean;
  // Fixed text, or onLabel/offLabel to say the state in words too (Open / Closed).
  label?: string;
  onLabel?: string;
  offLabel?: string;
  type?: 'submit' | 'button';
  onClick?: MouseEventHandler<HTMLButtonElement>;
  ariaLabel?: string;
  disabled?: boolean;
  labelClassName?: string;
  className?: string;
}) {
  const text = label ?? (on ? onLabel : offLabel);
  return (
    <button type={type} role="switch" aria-checked={on} aria-label={ariaLabel} className={`switch-button ${className}`} onClick={onClick} disabled={disabled}>
      {text && <span className={labelClassName}>{text}</span>}
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
