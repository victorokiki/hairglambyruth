import { sendContactEmail } from '@/lib/booking-email';
import { saveMessage } from '@/lib/messages';

// Saves a message from the Contact page to Ruth's inbox and emails it to her. Logs nothing the client typed.
// It counts as sent if either works, so a mail problem never loses a message.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const text = (name: string) => String(form.get(name) ?? '').trim();

  // Only bots fill this in. Answering as normal gives them nothing to work around.
  if (text('website')) return new Response(null, { status: 204 });

  const name = text('name');
  const email = text('email').toLowerCase();
  const phone = text('phone');
  const message = text('message');
  if (
    !name ||
    name.length > 170 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 255 ||
    // Optional, but if given it must look like a phone number: a +code, then digits and spacing.
    (phone && !/^\+\d{1,4} [\d\s().-]{4,20}$/.test(phone)) ||
    !message ||
    message.length > 3000
  ) {
    return new Response(null, { status: 400 });
  }

  const [saved, emailed] = await Promise.allSettled([
    saveMessage({ name, email, phone, body: message }),
    sendContactEmail({ name, email, phone, message }),
  ]);
  if (saved.status === 'rejected') console.error('Could not save a contact message.');
  if (emailed.status === 'rejected') console.error('Could not email a contact message.');
  if (saved.status === 'rejected' && emailed.status === 'rejected') return new Response(null, { status: 502 });
  return new Response(null, { status: 204 });
}
