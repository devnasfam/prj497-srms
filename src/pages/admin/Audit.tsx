import { useState } from 'react';
import { orderBy, where } from 'firebase/firestore';
import { AUDIT_SCOPES, COLLECTIONS, ROLE_LABEL, type AuditLogDoc } from '@shared/models';
import { formatDateTime } from '@/lib/format';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Select, Skeleton } from '@/ui';
import { titleCase } from './people/lookups';
import { usePaged } from './people/usePaged';

function Snapshot({ label, value }: { label: string; value: Record<string, unknown> | null }) {
  return (
    <div className="min-w-0">
      <p className="text-xs tracking-wide text-ink-muted uppercase">{label}</p>
      <pre className="num mt-1 max-h-64 overflow-auto rounded-md bg-paper-deep p-3 text-xs text-ink-soft">{value ? JSON.stringify(value, null, 2) : 'Nothing recorded'}</pre>
    </div>
  );
}

function Entry({ log }: { log: AuditLogDoc }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="px-4 py-3 sm:px-5">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full flex-col gap-1 text-left sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{log.summary}</span>
          <span className="block text-xs text-ink-muted">{log.actorName}, {ROLE_LABEL[log.actorRole]} · <span className="num">{log.action}</span></span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <Badge>{titleCase(log.scope)}</Badge>
          <span className="num text-xs text-ink-muted">{formatDateTime(log.at)}</span>
        </span>
      </button>
      {open && (
        <div className="mt-3 grid gap-3">
          {log.reason && <p className="text-sm text-ink-soft">Reason: {log.reason}</p>}
          <p className="text-xs break-all text-ink-muted">Target: {log.targetType} <span className="num">{log.targetId}</span></p>
          <div className="grid gap-3 md:grid-cols-2">
            <Snapshot label="Before" value={log.before} />
            <Snapshot label="After" value={log.after} />
          </div>
        </div>
      )}
    </li>
  );
}

export default function Audit() {
  const [scope, setScope] = useState('');
  const logs = usePaged<AuditLogDoc>(scope, COLLECTIONS.auditLogs, () => [...(scope ? [where('scope', '==', scope)] : []), orderBy('at', 'desc')]);

  return (
    <>
      <PageHeader title="Audit log" description="Every change made in the system, newest first." />
      <div className="mb-4 max-w-xs">
        <Select aria-label="Filter by area" value={scope} onChange={(event) => setScope(event.target.value)} placeholder="All areas" options={AUDIT_SCOPES.map((value) => ({ value, label: titleCase(value) }))} />
      </div>
      {logs.error && <Alert tone="danger" className="mb-4">{logs.error.message}</Alert>}
      <Card padded={false}>
        {logs.loading && <div className="grid gap-3 p-5">{[0, 1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-10 w-full" />)}</div>}
        {logs.items?.length === 0 && !logs.error && <EmptyState title="No entries" body="Changes will be listed here as they happen." />}
        {logs.items && logs.items.length > 0 && <ul className="divide-y divide-line">{logs.items.map((log) => <Entry key={log.id} log={log} />)}</ul>}
      </Card>
      {logs.hasMore && <div className="mt-4 flex justify-center"><Button variant="secondary" loading={logs.moreBusy} onClick={logs.loadMore}>Load more</Button></div>}
    </>
  );
}
