import type { ReactNode } from 'react';
import type { AccountStatus } from '@shared/models';
import { BATCH_STATUS_LABEL, type BatchStatus } from '@shared/workflow';
import { TONE_SOFT, type Tone } from './tones';
import { cx } from './cx';

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex h-5.5 items-center rounded-sm px-1.5 text-xs leading-none font-medium whitespace-nowrap', TONE_SOFT[tone], className)}>
      {children}
    </span>
  );
}

/** Amber while waiting on a reviewer, red when the lecturer must act, teal once it is official. */
const BATCH_TONE: Record<BatchStatus, Tone> = {
  draft: 'neutral',
  submitted: 'warning',
  under_review: 'warning',
  returned: 'danger',
  approved: 'info',
  published: 'success',
};

export function StatusBadge({ status }: { status: BatchStatus }) {
  return <Badge tone={BATCH_TONE[status]}>{BATCH_STATUS_LABEL[status]}</Badge>;
}

const ACCOUNT: Record<AccountStatus, { tone: Tone; label: string }> = {
  active: { tone: 'success', label: 'Active' },
  suspended: { tone: 'warning', label: 'Suspended' },
  deactivated: { tone: 'neutral', label: 'Deactivated' },
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return <Badge tone={ACCOUNT[status].tone}>{ACCOUNT[status].label}</Badge>;
}
