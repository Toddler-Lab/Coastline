'use client';

import type { ApprovalDiffFieldDto } from '@coastline/api-contracts';
import { Card } from '@/components/ui/display';

/** Side-by-side live vs proposed comparison for Admin listing revision reviews (design.md 8). */
export function ApprovalDiff({ fields }: { fields: ApprovalDiffFieldDto[] }) {
  if (fields.length === 0) {
    return (
      <Card className="p-4 text-body-sm text-muted">
        No material field differences recorded in this revision.
      </Card>
    );
  }

  return (
    <Card as="div" className="divide-y divide-line overflow-hidden">
      {fields.map((row) => (
        <div key={row.field} className="grid gap-3 p-3.5 md:grid-cols-[160px_1fr_1fr]">
          <div className="flex items-start gap-2">
            <span className="text-label text-fg">{row.label}</span>
            {row.changed ? (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-caption font-semibold text-primary">
                Changed
              </span>
            ) : null}
          </div>
          <div className="rounded-sm border border-line bg-surface-alt/60 p-2.5">
            <p className="mb-1 text-caption font-semibold uppercase tracking-wide text-muted">
              Live (Before)
            </p>
            <p className="whitespace-pre-wrap break-words text-body-sm text-muted">{row.before}</p>
          </div>
          <div
            className={
              row.changed
                ? 'rounded-sm border border-primary/50 bg-primary-soft/50 p-2.5'
                : 'rounded-sm border border-line bg-surface-alt/40 p-2.5'
            }
          >
            <p className="mb-1 text-caption font-semibold uppercase tracking-wide text-primary">
              Proposed (After)
            </p>
            <p className="whitespace-pre-wrap break-words text-body-sm text-fg">{row.after}</p>
          </div>
        </div>
      ))}
    </Card>
  );
}
