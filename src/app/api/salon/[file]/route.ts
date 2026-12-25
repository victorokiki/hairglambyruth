import { readFile } from 'node:fs/promises';
import { salonDir } from '@/data/salon';

export const dynamic = 'force-dynamic';

// Serves the salon's logo, icons and share picture from its own folder. next.config.mjs points the usual
// addresses, such as /logo.png, here. Only these names are accepted, so nothing else in the folder can be read.
const TYPES: Record<string, string> = {
  'logo.png': 'image/png',
  'share.jpg': 'image/jpeg',
  'favicon.ico': 'image/x-icon',
  'favicon-16.png': 'image/png',
  'favicon-32.png': 'image/png',
  'favicon-48.png': 'image/png',
  'icon-192.png': 'image/png',
  'icon-512.png': 'image/png',
  'apple-touch-icon.png': 'image/png',
};

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!Object.hasOwn(TYPES, file)) return new Response(null, { status: 404 });
  try {
    const data = await readFile(/* turbopackIgnore: true */ `${salonDir()}/${file}`);
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': TYPES[file],
        // A day, so a new logo reaches everyone by the next one.
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
