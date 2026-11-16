import { useState } from 'react';
import { Button, Input } from '@/ui';

/** A one-time setup link in a read-only field with a Copy button. */
export function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false));
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input readOnly value={link} aria-label="Setup link" onFocus={(event) => event.target.select()} className="min-w-0 flex-1" />
      <Button variant="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
    </div>
  );
}
