'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { COMPLAINT_LIMITS, type ComplaintStaffDto } from '@coastline/api-contracts';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Select, TextArea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { complaintsApi, type StaffBase } from '@/lib/complaints';
import { errorMessage } from '@/lib/lost-found';

type SheetKind = 'escalate' | 'resolve' | null;

/** Runs one staff action, then refreshes the server-rendered page. */
function useAction() {
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(key: string, action: () => Promise<unknown>, success: string) {
    setBusy(key);
    try {
      await action();
      toast.push(success, 'success');
      nav.refresh();
      return true;
    } catch (error) {
      toast.push(errorMessage(error), 'danger');
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { busy, run };
}

/**
 * Desk and admin actions on one complaint. The API returns which actions are
 * allowed (`complaint.actions`); the panel only offers those.
 */
export function ComplaintStaffActions({
  complaint,
  base,
}: {
  complaint: ComplaintStaffDto;
  base: StaffBase;
}) {
  const id = useId();
  const { busy, run } = useAction();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [note, setNote] = useState('');
  const [visibleToTourist, setVisibleToTourist] = useState(false);
  const [reason, setReason] = useState('');
  const [resolution, setResolution] = useState('');
  const [assigneeId, setAssigneeId] = useState(complaint.assignedTo?.id ?? '');
  const can = new Set(complaint.actions);
  const ref = complaint.ref;

  if (can.size === 0) {
    return <p className="text-body-sm text-muted">This complaint is closed. No further actions.</p>;
  }

  return (
    <div className="space-y-6">
      {can.has('acknowledge') || can.has('escalate') || can.has('resolve') ? (
        <div className="flex flex-wrap gap-2">
          {can.has('acknowledge') ? (
            <Button
              loading={busy === 'acknowledge'}
              onClick={() =>
                void run(
                  'acknowledge',
                  () => complaintsApi.acknowledge(ref),
                  'Acknowledged. The visitor can see it is being handled.',
                )
              }
            >
              Acknowledge
            </Button>
          ) : null}
          {can.has('resolve') ? (
            <Button variant="secondary" onClick={() => setSheet('resolve')}>
              Resolve
            </Button>
          ) : null}
          {can.has('escalate') ? (
            <Button variant="secondary" onClick={() => setSheet('escalate')}>
              Escalate to operations
            </Button>
          ) : null}
        </div>
      ) : null}

      {can.has('assign') ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(
              'assign',
              () => complaintsApi.assign(ref, { assigneeId }),
              'Assigned. The assignment is internal.',
            );
          }}
        >
          <Field label="Assign to" htmlFor={`${id}-assignee`} className="min-w-56 flex-1">
            <Select
              id={`${id}-assignee`}
              required
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              <option value="" disabled>
                Choose a person
              </option>
              {complaint.assignees.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} ({person.role === 'ADMIN' ? 'operations' : 'desk'})
                </option>
              ))}
            </Select>
          </Field>
          <Button
            type="submit"
            variant="secondary"
            loading={busy === 'assign'}
            disabled={!assigneeId || assigneeId === complaint.assignedTo?.id}
          >
            Assign
          </Button>
        </form>
      ) : null}

      {can.has('note') ? (
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const ok = await run(
              'note',
              () => complaintsApi.note(base, ref, { note: note.trim(), visibleToTourist }),
              visibleToTourist ? 'Note sent to the visitor.' : 'Internal note added.',
            );
            if (ok) {
              setNote('');
              setVisibleToTourist(false);
            }
          }}
        >
          <Field
            label="Add a note"
            htmlFor={`${id}-note`}
            hint={
              visibleToTourist
                ? 'The visitor will read this note.'
                : 'Internal: only desk staff and Coastline operations read this.'
            }
          >
            <TextArea
              id={`${id}-note`}
              required
              maxLength={COMPLAINT_LIMITS.noteMax}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <Checkbox
            label="Visible to the visitor"
            description="Leave unticked for internal notes."
            checked={visibleToTourist}
            onChange={(event) => setVisibleToTourist(event.target.checked)}
          />
          <Button
            type="submit"
            variant="secondary"
            loading={busy === 'note'}
            disabled={note.trim().length === 0}
          >
            {visibleToTourist ? 'Send note to visitor' : 'Add internal note'}
          </Button>
        </form>
      ) : null}

      <Sheet
        open={sheet === 'escalate'}
        onClose={() => setSheet(null)}
        title={`Escalate ${ref}`}
        description="Coastline operations take it over. The reason stays internal; the visitor only sees that it was escalated."
        footer={
          <Button
            block
            loading={busy === 'escalate'}
            disabled={reason.trim().length < 3}
            onClick={async () => {
              if (
                await run(
                  'escalate',
                  () => complaintsApi.escalate(ref, reason.trim()),
                  'Escalated to Coastline operations.',
                )
              ) {
                setReason('');
                setSheet(null);
              }
            }}
          >
            Escalate
          </Button>
        }
      >
        <Field label="Why escalate?" htmlFor={`${id}-reason`}>
          <TextArea
            id={`${id}-reason`}
            maxLength={COMPLAINT_LIMITS.noteMax}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      </Sheet>

      <Sheet
        open={sheet === 'resolve'}
        onClose={() => setSheet(null)}
        title={`Resolve ${ref}`}
        description="The visitor reads this resolution and can reopen once within 7 days. Refunds go through the normal refund process."
        footer={
          <Button
            block
            loading={busy === 'resolve'}
            disabled={resolution.trim().length < 3}
            onClick={async () => {
              if (
                await run(
                  'resolve',
                  () => complaintsApi.resolve(base, ref, resolution.trim()),
                  'Resolved. The visitor has been told.',
                )
              ) {
                setResolution('');
                setSheet(null);
              }
            }}
          >
            Resolve complaint
          </Button>
        }
      >
        <Field label="What was done?" htmlFor={`${id}-resolution`}>
          <TextArea
            id={`${id}-resolution`}
            maxLength={COMPLAINT_LIMITS.noteMax}
            value={resolution}
            onChange={(event) => setResolution(event.target.value)}
          />
        </Field>
      </Sheet>
    </div>
  );
}
