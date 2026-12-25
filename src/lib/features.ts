// The parts of the site the super admin can turn on or off for a salon. Safe to use in the browser.
export const FEATURES = ['shop', 'coupons', 'waitlist', 'reports', 'team'] as const;
export type Feature = (typeof FEATURES)[number];
