'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CODE_PATTERN, normalizeCode } from '@/lib/coupon-math';
import { createCoupon, deleteCoupon, restoreCoupon, setCouponActive, setCouponBanner } from '@/lib/coupons';
import { requireAdmin, requireFeature } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

const PAGE = '/admin/coupons/';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

function done(message: string, undo?: string, coupon?: string): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?${new URLSearchParams({ message, ...(undo ? { undo } : {}), ...(coupon ? { coupon } : {}) })}`);
}

type CouponUndo = { id: string; active?: boolean; showBanner?: boolean };

export async function addCoupon(form: FormData) {
  await requireAdmin();
  await requireFeature('coupons');
  const code = normalizeCode(form.get('code'));
  if (!CODE_PATTERN.test(code)) done('bad-code');

  const kind = text(form, 'kind') === 'amount' ? 'amount' : 'percent';
  const amount = Number(text(form, 'value'));
  if (!Number.isFinite(amount) || amount <= 0) done('bad-value');
  if (kind === 'percent' && (amount > 100 || !Number.isInteger(amount))) done('bad-value');
  const value = kind === 'percent' ? amount : Math.round(amount * 100);

  const startsOn = text(form, 'startsOn') || null;
  const endsOn = text(form, 'endsOn') || null;
  if ((startsOn && !DATE.test(startsOn)) || (endsOn && !DATE.test(endsOn)) || (startsOn && endsOn && endsOn < startsOn)) done('bad-dates');

  const maxText = text(form, 'maxUses');
  const maxUses = maxText ? Number(maxText) : null;
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) done('bad-max');

  const forEveryone = text(form, 'who') !== 'chosen';
  const extra = text(form, 'extraEmails')
    .split(/[\s,;]+/)
    .map((email) => email.toLowerCase())
    .filter(Boolean);
  if (extra.some((email) => !EMAIL.test(email) || email.length > 255)) done('bad-email');
  const clients = forEveryone ? [] : [...new Set([...form.getAll('clients').map((email) => String(email).toLowerCase()), ...extra])];
  if (!forEveryone && clients.length === 0) done('no-clients');

  const showBanner = forEveryone && form.get('showBanner') === 'on';
  const result = await createCoupon({
    code,
    kind,
    value,
    forEveryone,
    startsOn,
    endsOn,
    maxUses,
    onePerClient: form.get('onePerClient') === 'on',
    showBanner,
    bannerText: showBanner ? text(form, 'bannerText').slice(0, 160) || null : null,
    clients,
  });
  if (result === 'exists') done('exists');
  done('created', await recordUndo('coupon-created', 'admin', { id: result.id }), result.id);
}

export async function toggleCoupon(id: string, active: boolean) {
  await requireAdmin();
  await requireFeature('coupons');
  await setCouponActive(id, active);
  done(active ? 'turned-on' : 'turned-off', await recordUndo('coupon-active', 'admin', { id, active: !active }));
}

export async function toggleBanner(id: string, show: boolean) {
  await requireAdmin();
  await requireFeature('coupons');
  await setCouponBanner(id, show);
  done(show ? 'banner-on' : 'banner-off', await recordUndo('coupon-banner', 'admin', { id, showBanner: !show }));
}

export async function removeCoupon(id: string) {
  await requireAdmin();
  await requireFeature('coupons');
  await deleteCoupon(id);
  done('deleted', await recordUndo('coupon-deleted', 'admin', { id }));
}

export async function undoCouponAction(undoId: string) {
  await requireAdmin();
  await requireFeature('coupons');
  const undo = await takeUndo<CouponUndo>(undoId, 'admin');
  if (!undo) done('undo-expired');
  const { id } = undo.payload;
  if (undo.kind === 'coupon-created') await deleteCoupon(id);
  else if (undo.kind === 'coupon-deleted') {
    if (!(await restoreCoupon(id))) done('undo-expired');
  } else if (undo.kind === 'coupon-active') await setCouponActive(id, Boolean(undo.payload.active));
  else if (undo.kind === 'coupon-banner') await setCouponBanner(id, Boolean(undo.payload.showBanner));
  done('undone');
}
