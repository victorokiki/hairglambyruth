'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { field, fieldLabel, formError } from '@/lib/forms';

// Shrinks a photo in the browser, so a 5 MB phone photo uploads as a few hundred KB and the server
// never has to resize anything. Turns the photo upright first, as phones store it sideways.
async function shrink(file: File, longest: number) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84));
  if (!blob) throw new Error('Could not shrink the photo.');
  return { blob, width, height };
}

export default function PhotoUpload() {
  const router = useRouter();
  const [state, setState] = useState<{ pending?: boolean; error?: string; done?: boolean }>({});
  const [preview, setPreview] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) return setState({ error: 'Choose a photo first.' });
    setState({ pending: true });
    try {
      const [large, small] = await Promise.all([shrink(file, 1600), shrink(file, 800)]);
      const body = new FormData();
      body.set('caption', String(form.get('caption') ?? ''));
      body.set('width', String(large.width));
      body.set('height', String(large.height));
      body.set('photo1600', large.blob, 'photo-1600.jpg');
      body.set('photo800', small.blob, 'photo-800.jpg');
      const response = await fetch('/api/admin/gallery/', { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setState({ error: result.error ?? 'The photo couldn’t be uploaded. Please try again.' });
      formElement.reset();
      setPreview(null);
      setState({ done: true });
      router.refresh();
    } catch {
      setState({ error: 'That photo couldn’t be read. Try a JPG or a photo straight from your camera roll.' });
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <label className={fieldLabel}>
        Photo
        <input
          className={`${field} cursor-pointer`}
          type="file"
          name="file"
          accept="image/*"
          required
          onChange={(event) => {
            const file = event.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : null);
            setState({});
          }}
        />
      </label>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="aspect-[3/4] w-40 rounded-xl object-cover" src={preview} alt="The photo you chose" />
      )}
      <label className={fieldLabel}>
        Caption
        <input className={field} name="caption" maxLength={80} placeholder="Medium knotless braids" required />
        <span className="text-sm text-soft">Read out by screen readers.</span>
      </label>
      {state.error && (
        <p role="alert" className={formError}>
          {state.error}
        </p>
      )}
      {state.done && (
        <p role="status" className="font-medium">
          Uploaded. It’s first in “A few looks” on the home page.
        </p>
      )}
      <p>
        <button className="btn" type="submit" disabled={state.pending}>
          {state.pending ? 'Uploading…' : 'Upload photo'}
        </button>
      </p>
    </form>
  );
}
