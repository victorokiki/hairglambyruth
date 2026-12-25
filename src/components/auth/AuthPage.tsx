import { site } from '@/data/site';
import { salon } from '@/data/salon';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Account pages stay out of search results.
export const privateMeta = (title: string): Metadata => ({
  title: `${title} | ${site.name}`,
  description: salon.search.account,
  robots: { index: false, follow: false },
});

export default function AuthPage({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap max-w-[34rem]">
        <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">{title}</h1>
        <div className="mt-6 glass p-[clamp(1.25rem,3vw,2.5rem)]">{children}</div>
        {footer && <p className="mt-5">{footer}</p>}
      </div>
    </section>
  );
}
