import { site } from '@/data/site';

// The HairGlambyRuth logo. The artwork is a cut-out (public/logo.png), painted in the text colour,
// so it's dark on the light theme and light on the dark one, like the words it replaces.
// Screen readers and search engines still get the name.
export default function Logo({ className = '' }: { className?: string }) {
  return <span role="img" aria-label={site.name} className={`brand-logo ${className}`} />;
}
