import { createHash, randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';
import type { RowDataPacket } from 'mysql2/promise';
import { site, siteUrl } from '@/data/site';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { profileProblem } from '@/lib/profile';

const EMAIL_LIMIT = { attempts: 10, windowMs: 15 * 60 * 1000 };
const EMAIL_LIMITED_PATHS = ['/sign-in/email', '/sign-up/email', '/request-password-reset', '/send-verification-email'];

// The built-in limit goes by IP address, which a request can fake on some hosts. This one goes by the
// account being targeted, so password guessing and email flooding stop wherever they come from.
// Each path counts separately, so someone blocked from logging in can still reset their password.
async function limitByEmail(path: string, email: string) {
  const id = createHash('sha256').update(`${path}:${email.trim().toLowerCase()}`).digest('hex');
  const key = `email:${id}`;
  const now = Date.now();
  const windowStart = now - EMAIL_LIMIT.windowMs;

  await db().query(
    `INSERT INTO \`rate_limit\` (\`id\`, \`key\`, \`count\`, \`lastRequest\`) VALUES (?, ?, 1, ?)
     ON DUPLICATE KEY UPDATE
       \`count\` = IF(\`lastRequest\` < ?, 1, \`count\` + 1),
       \`lastRequest\` = IF(\`lastRequest\` < ?, VALUES(\`lastRequest\`), \`lastRequest\`)`,
    [randomUUID(), key, now, windowStart, windowStart],
  );
  const [rows] = await db().query<({ count: number } & RowDataPacket)[]>(
    'SELECT `count` FROM `rate_limit` WHERE `key` = ?',
    [key],
  );
  if ((rows[0]?.count ?? 0) > EMAIL_LIMIT.attempts) {
    throw new APIError('TOO_MANY_REQUESTS', { message: 'Too many attempts. Please try again later.' });
  }
}

// Without a mailbox nobody could confirm their email, so refuse rather than promise an email that never comes.
function checkEmailIsSetUp() {
  if (process.env.NODE_ENV === 'production' && !process.env.SMTP_HOST) {
    console.error('SMTP_HOST is not set, so new accounts are turned off.');
    throw new APIError('SERVICE_UNAVAILABLE', {
      message: 'New accounts aren’t available right now. Please try again later.',
    });
  }
}

function checkProfile(data: Record<string, unknown>) {
  const problem = profileProblem(data);
  if (problem) throw new APIError('BAD_REQUEST', { message: problem });
  if (typeof data.name === 'string' && data.name.length > 170) {
    throw new APIError('BAD_REQUEST', { message: 'That name is too long.' });
  }
}

function createAuth() {
  return betterAuth({
    appName: site.name,
    baseURL: siteUrl(),
    secret: process.env.BETTER_AUTH_SECRET,
    database: db(),
    // While testing on a computer, also trust the address the page was opened on, such as a phone on
    // the same Wi-Fi using the computer's network address. The live site only trusts its own address.
    trustedOrigins:
      process.env.NODE_ENV === 'production'
        ? []
        : (request) => {
            const origin = request?.headers.get('origin');
            const host = request?.headers.get('host');
            try {
              return origin && host && new URL(origin).host === host ? [origin] : [];
            } catch {
              return [];
            }
          },
    // The site's addresses all end in a slash, so requests reach these routes that way too.
    advanced: { skipTrailingSlashes: true },
    // The store is the database because the host may run several copies of the site at once.
    rateLimit: { enabled: true, storage: 'database', modelName: 'rate_limit' },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (EMAIL_LIMITED_PATHS.includes(ctx.path) && typeof ctx.body?.email === 'string') {
          await limitByEmail(ctx.path, ctx.body.email);
        }
      }),
    },
    user: {
      additionalFields: {
        firstName: { type: 'string', required: true },
        lastName: { type: 'string', required: true },
        phone: { type: 'string', required: false },
        hairNotes: { type: 'string', required: false },
        // input: false means no request can set this. See scripts/make-admin.mjs.
        role: { type: 'string', required: false, defaultValue: 'client', input: false },
        // The sign-up form's "I agree to the Terms" box. Checked again below; the time is set here, never by the request.
        acceptedTerms: { type: 'boolean', required: false, defaultValue: false },
        termsAcceptedAt: { type: 'date', required: false, input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        // A team member Ruth just added has no password yet, so this is their invitation.
        const [accounts] = await db().query<RowDataPacket[]>("SELECT 1 FROM account WHERE userId = ? AND providerId = 'credential' LIMIT 1", [user.id]);
        if (accounts.length === 0 && (user as { role?: string }).role === 'staff') {
          await sendEmail(
            user.email,
            `You've been added to the ${site.name} team`,
            `${site.owner} added you to the ${site.name} team, so you can help with appointments, clients and messages.\n\nChoose your password with this link:\n\n${url}\n\nThen log in at ${siteUrl()}/login/ with this email address.`,
          );
          return;
        }
        await sendEmail(
          user.email,
          `Reset your ${site.name} password`,
          `Use this link to choose a new password:\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`,
        );
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail(
          user.email,
          `Confirm your ${site.name} account`,
          `Use this link to confirm your email address:\n\n${url}\n\nIf you didn't create an account, you can ignore this email.`,
        );
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            checkEmailIsSetUp();
            checkProfile(user);
            // No account without agreeing to the Terms and Refund policy, even if the form is skipped.
            if ((user as { acceptedTerms?: unknown }).acceptedTerms !== true) {
              throw new APIError('BAD_REQUEST', { message: 'Please agree to the Terms and Refund policy to create an account.' });
            }
            return { data: { ...user, termsAcceptedAt: new Date() } };
          },
        },
        update: { before: async (user) => checkProfile(user) },
      },
    },
    // Must stay last, so that cookies set by server actions reach the browser.
    // Two-step login is optional, and only offered on Ruth's Settings page.
    plugins: [twoFactor({ issuer: site.name, schema: { twoFactor: { modelName: 'two_factor' } } }), nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

// Created on first use so the site can still build without a database or secret.
export function auth() {
  instance ??= createAuth();
  return instance;
}
