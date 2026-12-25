import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { addPhoto, fileName, SIZES, uploadDir } from '@/lib/gallery';
import { currentUserIfAvailable } from '@/lib/session';

const MAX_BYTES = 3 * 1024 * 1024;

// A real JPEG starts with these bytes, whatever the file claims to be.
const isJpeg = (data: Buffer) => data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;

// Ruth's phone shrinks the photo to two sizes before sending, so the server never has to resize.
export async function POST(request: Request) {
  // Only from Ruth's own admin page, never a form on another site.
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  const user = await currentUserIfAvailable();
  if (user?.role !== 'admin') return NextResponse.json({ error: 'Not allowed' }, { status: 403 });

  const form = await request.formData().catch(() => null);
  const caption = String(form?.get('caption') ?? '').trim().slice(0, 80);
  const width = Number(form?.get('width'));
  const height = Number(form?.get('height'));
  if (!form || !caption || !Number.isInteger(width) || !Number.isInteger(height) || width < 200 || height < 200 || width > 4000 || height > 4000) {
    return NextResponse.json({ error: 'Add a short caption and choose a photo.' }, { status: 400 });
  }

  const files: Buffer[] = [];
  for (const size of SIZES) {
    const blob = form.get(`photo${size}`);
    if (!(blob instanceof Blob) || blob.size === 0 || blob.size > MAX_BYTES) return NextResponse.json({ error: 'That photo is too large.' }, { status: 400 });
    const data = Buffer.from(await blob.arrayBuffer());
    if (!isJpeg(data)) return NextResponse.json({ error: 'That file isn’t a photo the site can use.' }, { status: 400 });
    files.push(data);
  }

  const id = randomUUID();
  try {
    await mkdir(uploadDir(), { recursive: true });
    await Promise.all(SIZES.map((size, index) => writeFile(path.join(uploadDir(), fileName(id, size)), files[index])));
    await addPhoto({ id, caption, width, height });
  } catch {
    console.error('Could not save an uploaded photo.');
    return NextResponse.json({ error: 'The photo couldn’t be saved. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ id });
}
