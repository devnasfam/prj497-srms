import { Alert } from '@/ui';

export function ErrorAlert({ error }: { error: Error | null }) {
  return error ? <Alert tone="danger" title="Could not load this data" className="mb-4">{error.message}</Alert> : null;
}
