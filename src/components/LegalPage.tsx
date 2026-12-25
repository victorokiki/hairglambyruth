import type { ReactNode } from 'react';
import { RevealHeading } from '@/components/Reveal';

// The shared layout for the Terms, Privacy, Cookies and Refunds pages.
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <section className="pt-[clamp(1rem,3vw,2.5rem)]">
      <div className="wrap max-w-[46rem]">
        <RevealHeading as="h1" now className="text-[clamp(1.875rem,4.5vw,2.75rem)]">
          {title}
        </RevealHeading>
        <p className="mt-3 text-[0.94rem] text-soft">Last updated {updated}</p>
        <div className="glass glass-pad legal-text mt-7">{children}</div>
      </div>
    </section>
  );
}
