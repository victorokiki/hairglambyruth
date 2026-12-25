import { inferAdditionalFields, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  plugins: [
    // After the password, accounts with two-step login go on to enter their code.
    twoFactorClient({ twoFactorPage: '/login/two-step/' }),
    inferAdditionalFields({
      user: {
        firstName: { type: 'string', required: true },
        lastName: { type: 'string', required: true },
        // The sign-up form's Terms box; the server refuses an account without it.
        acceptedTerms: { type: 'boolean', required: false },
      },
    }),
  ],
});
