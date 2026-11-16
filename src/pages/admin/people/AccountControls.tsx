import { useState } from 'react';
import type { AccountStatus } from '@shared/models';
import { useAction } from '@/lib/data';
import { Alert, Button, ConfirmDialog } from '@/ui';
import { CopyLink } from './CopyLink';

/** Setup link and suspend / reactivate for one account (staff or student). */
export function AccountControls({ uid, name, status, canSetStatus = true, onChanged }: { uid: string; name: string; status: AccountStatus; canSetStatus?: boolean; onChanged: () => void }) {
  const setupLink = useAction('users.setupLink');
  const setStatus = useAction('users.setStatus', { successMessage: 'Account status changed.' });
  const [link, setLink] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const next: AccountStatus = status === 'active' ? 'suspended' : 'active';

  const makeLink = async () => {
    const result = await setupLink.run({ uid });
    if (result) setLink(result.setupLink);
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" loading={setupLink.pending} onClick={() => void makeLink()}>New setup link</Button>
        {canSetStatus && (
          <Button variant={next === 'suspended' ? 'danger' : 'secondary'} size="sm" onClick={() => setConfirming(true)}>
            {next === 'suspended' ? 'Suspend account' : 'Reactivate account'}
          </Button>
        )}
      </div>
      {link && (
        <Alert tone="info" title="One-time setup link">
          <p className="mb-2">Send this to {name}. It lets them set a password, and it is shown only once.</p>
          <CopyLink link={link} />
        </Alert>
      )}
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={next === 'suspended' ? `Suspend ${name}?` : `Reactivate ${name}?`}
        body={next === 'suspended' ? 'They will not be able to sign in until the account is reactivated.' : 'They will be able to sign in again.'}
        confirmLabel={next === 'suspended' ? 'Suspend' : 'Reactivate'}
        tone={next === 'suspended' ? 'danger' : 'primary'}
        reason={{ label: 'Reason', required: true, minLength: 3 }}
        onConfirm={async (reason) => {
          await setStatus.call({ uid, status: next, reason });
          onChanged();
        }}
      />
    </div>
  );
}
