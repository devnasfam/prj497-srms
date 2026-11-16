import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { AUDIT_SCOPES, COLLECTIONS, ROLE_LABEL, type AuditLogDoc } from '@shared/models';
import { formatDateTime } from '@/lib/format';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Select, Skeleton } from '@/ui';
import { titleCase } from './people/lookups';
import { usePaged } from './people/usePaged';

function Snapshot({ label, value }: { label: string; value: Record<string, unknown> | null }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-ink">{label}</p>
      <pre className="num mt-1 max-h-64 overflow-auto rounded-md border border-line bg-surface p-3 text-xs text-ink-soft">{value ? JSON.stringify(value, null, 2) : 'Nothing recorded'}</pre>
    </div>
  );
}

function Entry({ log }: { log: AuditLogDoc }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-14 w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-paper-deep sm:flex-row sm:items-center sm:gap-5 sm:px-5"
      >
        <span className="num shrink-0 text-sm text-ink-muted sm:w-40">{formatDateTime(log.at)}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink">{log.summary}</span>
          <span className="block truncate text-sm text-ink-muted">{log.actorName}, {ROLE_LABEL[log.actorRole]}</span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <Badge>{titleCase(log.scope)}</Badge>
          <ChevronDown aria-hidden className={`size-4 text-ink-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && (
        <div className="grid gap-3 border-t border-line bg-paper px-4 py-4 sm:px-5">
          <p className="text-sm text-ink-muted">Action: <span className="num text-ink-soft">{log.action}</span></p>
          {log.reason && <p className="text-sm text-ink-soft">Reason: {log.reason}</p>}
          <p className="text-sm break-all text-ink-muted">Target: {log.targetType} <span className="num">{log.targetId}</span></p>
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
      <div className="mb-4 w-full sm:w-72">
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
