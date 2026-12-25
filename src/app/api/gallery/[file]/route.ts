import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { uploadDir } from '@/lib/gallery';

// Serves Ruth's uploaded photos. Only names the site made itself are accepted, so nothing else in
// the folder, or outside it, can be read.
const NAME = /^[0-9a-f-]{36}-(1600|800)\.jpg$/;

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!NAME.test(file)) return new Response(null, { status: 404 });
  try {
    const data = await readFile(path.join(uploadDir(), file));
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': 'image/jpeg',
        // A photo's file never changes: a new upload gets a new name.
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
