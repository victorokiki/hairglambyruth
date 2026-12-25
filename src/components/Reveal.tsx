import type { CSSProperties } from 'react';

type HeadingTag = 'h1' | 'h2' | 'h3';

// A heading whose words rise into view. `now` plays as the page loads (for headings at the top
// of a page), otherwise it waits until the heading scrolls into view (see ScrollReveal).
// Screen readers get the whole heading from aria-label, not a word at a time.
export function RevealHeading({
  as: Tag = 'h2',
  children,
  className,
  id,
  now,
}: {
  as?: HeadingTag;
  children: string;
  className?: string;
  id?: string;
  now?: boolean;
}) {
  const words = children.split(' ');
  return (
    <Tag
      id={id}
      className={className}
      aria-label={children}
      {...(now ? { 'data-reveal-now': 'words' } : { 'data-reveal': 'words' })}
    >
      {words.map((word, index) => (
        <span key={index} aria-hidden="true">
          <span className="reveal-word">
            <span className="reveal-word-inner" style={{ '--i': Math.min(index, 10) } as CSSProperties}>
              {word}
            </span>
          </span>
          {index < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  );
}
