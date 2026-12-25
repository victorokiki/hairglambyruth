import { addTeamMember, removeTeamMember, undoTeamAction } from '@/app/admin/team/actions';
import { privateMeta } from '@/components/auth/AuthPage';
import ConfirmButton from '@/components/admin/ConfirmButton';
import Notice from '@/components/Notice';
import { field, fieldLabel } from '@/lib/forms';
import { requireAdmin, requireFeature } from '@/lib/session';
import { listTeam } from '@/lib/team';
import { canUndo } from '@/lib/undo';

export const metadata = privateMeta('Team');

const messages: Record<string, { text: string; bad?: boolean }> = {
  added: { text: 'Added. They’ll get an email to set up their login.' },
  'added-no-email': { text: 'Added, but the email didn’t send. Ask them to use “Forgot password” on the login page.', bad: true },
  removed: { text: 'Removed, and signed out of the admin.' },
  invalid: { text: 'Enter their first name, last name and email address.', bad: true },
  owner: { text: 'That’s your own account.', bad: true },
  already: { text: 'They’re already on your team.', bad: true },
  missing: { text: 'That team member wasn’t found.', bad: true },
  undone: { text: 'Undone.' },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const panel = 'glass glass-dim glass-pad';

export default async function Team({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string }> }) {
  await requireAdmin();
  await requireFeature('team');
  const { message, undo } = await searchParams;
  const team = await listTeam();
  const notice = typeof message === 'string' ? messages[message] : undefined;
  const undoable = typeof undo === 'string' && (await canUndo(undo, 'admin')) ? undo : null;

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-6 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Team</h1>
      </div>
      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoTeamAction.bind(null, undoable) : undefined} />}

      <p className="-mt-3 text-soft">Team can see appointments, clients and messages. Not money, prices or settings.</p>

      <section className="grid gap-3" aria-labelledby="add-title">
        <h2 id="add-title" className="admin-h2">
          Add someone
        </h2>
        <form className={`${panel} grid gap-4 sm:grid-cols-2`} action={addTeamMember}>
          <label className={fieldLabel}>
            First name
            <input className={field} name="firstName" maxLength={80} placeholder="Amara" autoComplete="off" required />
          </label>
          <label className={fieldLabel}>
            Last name
            <input className={field} name="lastName" maxLength={80} placeholder="Okafor" autoComplete="off" required />
          </label>
          <label className={`${fieldLabel} sm:col-span-2`}>
            Email
            <input className={field} type="email" name="email" maxLength={255} placeholder="amara@example.com" autoComplete="off" required />
          </label>
          <p className="text-[0.875rem] text-soft sm:col-span-2">
            They’ll get an email to set their password.
          </p>
          <div className="sm:col-span-2">
            <button className="btn" type="submit">
              Add to team
            </button>
          </div>
        </form>
      </section>

      <section className="grid gap-3" aria-labelledby="team-title">
        <h2 id="team-title" className="admin-h2">
          Your team
        </h2>
        {team.length === 0 ? (
          <p className={`${panel} text-soft`}>No one yet. Add someone above.</p>
        ) : (
          <ul className={`${panel} divide-y divide-ink/12 !py-2`}>
            {team.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{member.name}</p>
                  <p className="text-[0.9375rem] text-soft">{member.email}</p>
                </div>
                <ConfirmButton action={removeTeamMember.bind(null, member.id)} question={`Remove ${member.name} from your team? They’ll be signed out of the admin straight away.`}>
                  Remove
                </ConfirmButton>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
