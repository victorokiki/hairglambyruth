// Points each photo at a copy made ahead of time by scripts/resize-photos.mjs.
// Shared hosting has too little memory and CPU to resize photos while visitors wait.
export default function photoLoader({ src, width }: { src: string; width: number }) {
  // Next.js names imported photos like /_next/static/media/box-braids.1a2b3c.webp
  const name = src.split('/').pop()?.split('.')[0];
  return `/photos/${name}-${width}.webp`;
}
