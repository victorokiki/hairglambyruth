'use client';

import { site } from '@/data/site';
import { startTransition, useActionState } from 'react';
import { saveProfile, type ProfileState } from '@/app/account/actions';
import { field, fieldLabel, formError } from '@/lib/forms';
import PhoneInput from '@/components/PhoneInput';
import Dismissible from '@/components/Dismissible';
import { limits } from '@/lib/profile';

type Profile = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  hairNotes?: string | null;
};

const initial: ProfileState = {};

export default function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, initial);

  return (
    <form key={state.version ?? 0} className="grid justify-items-start gap-5" action={action}>
      <div className="grid w-full gap-5 xs:grid-cols-2">
        <label className={fieldLabel}>
          First name
          <input
            className={field}
            name="firstName"
            autoComplete="given-name"
            maxLength={limits.name}
            defaultValue={profile.firstName}
            placeholder="Tasha"
            required
          />
        </label>
        <label className={fieldLabel}>
          Last name
          <input
            className={field}
            name="lastName"
            autoComplete="family-name"
            maxLength={limits.name}
            defaultValue={profile.lastName}
            placeholder="Brown"
            required
          />
        </label>
      </div>
      <div className="grid w-full gap-[0.35rem]">
        <p className="font-semibold">Email</p>
        <p className="break-words">{profile.email}</p>
      </div>
      <div className={fieldLabel}>
        <span>Phone</span>
        <PhoneInput defaultValue={profile.phone} />
      </div>
      <label className={fieldLabel}>
        Hair notes
        <textarea
          className={field}
          name="hairNotes"
          rows={5}
          maxLength={limits.hairNotes}
          defaultValue={profile.hairNotes ?? ''}
          placeholder="Tender scalp, usually wear medium knotless"
        />
        <span className="text-[0.9375rem] font-normal">
          Allergies, a sensitive scalp, your usual style. {site.owner} can read these.
        </span>
      </label>
      {state.error && (
        <p role="alert" className={formError}>
          {state.error}
        </p>
      )}
      {state.saved && !pending && (
        <Dismissible key={state.version}>
        <p className="flex flex-wrap items-center gap-x-3 font-semibold">
          Saved.
          {state.previous && (
            <button
              className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-[0.18em]"
              type="button"
              onClick={() => {
                // Saves the details as they were before, the same way as the form.
                const before = new FormData();
                Object.entries(state.previous!).forEach(([name, value]) => before.set(name, value));
                startTransition(() => action(before));
              }}
            >
              Undo
            </button>
          )}
        </p>
        </Dismissible>
      )}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save details'}
      </button>
    </form>
  );
}
