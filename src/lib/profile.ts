export const limits = { name: 80, phone: 30, hairNotes: 2000, clientNote: 5000 };

type Profile = {
  firstName?: unknown;
  lastName?: unknown;
  phone?: unknown;
  hairNotes?: unknown;
};

const tooLong = (value: unknown, max: number) => typeof value === 'string' && value.length > max;
const blank = (value: unknown) => typeof value === 'string' && value.trim() === '';

// Checked on the server for every change to an account, however the request arrives.
export function profileProblem({ firstName, lastName, phone, hairNotes }: Profile): string | null {
  if (blank(firstName) || blank(lastName)) return 'Please enter your first and last name.';
  if (tooLong(firstName, limits.name) || tooLong(lastName, limits.name)) {
    return `Names can be up to ${limits.name} characters.`;
  }
  if (tooLong(phone, limits.phone)) return `Phone numbers can be up to ${limits.phone} characters.`;
  if (tooLong(hairNotes, limits.hairNotes)) return `Hair notes can be up to ${limits.hairNotes} characters.`;
  return null;
}
