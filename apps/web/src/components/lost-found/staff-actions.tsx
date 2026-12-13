'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import {
  LOST_FOUND_DISPOSALS,
  LOST_FOUND_LIMITS,
  type LostFoundDisposal,
  type LostFoundQuestionInput,
  type LostFoundStaffClaimDto,
} from '@coastline/api-contracts';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { DISPOSAL_LABEL, errorMessage, lostFoundApi } from '@/lib/lost-found';
import { QuestionsEditor, emptyQuestions } from './form-parts';

/** Runs one desk action, then refreshes the server-rendered page. */
function useAction() {
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(
    key: string,
    action: () => Promise<unknown>,
    success: string,
  ): Promise<boolean> {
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

export function ReceiveForm({
  reference,
  needsQuestions,
}: {
  reference: string;
  needsQuestions: boolean;
}) {
  const id = useId();
  const { busy, run } = useAction();
  const [storageLocation, setStorageLocation] = useState('');
  const [questions, setQuestions] = useState<LostFoundQuestionInput[]>(emptyQuestions);
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void run(
          'receive',
          () =>
            lostFoundApi.receive(reference, {
              storageLocation: storageLocation.trim(),
              questions: needsQuestions ? questions : undefined,
            }),
          'Item received and listed on the board.',
        );
      }}
    >
      <Field label="Where is it stored?" htmlFor={`${id}-storage`}>
        <Input
          id={`${id}-storage`}
          required
          minLength={2}
          maxLength={LOST_FOUND_LIMITS.storageLocationMax}
          value={storageLocation}
          onChange={(event) => setStorageLocation(event.target.value)}
        />
      </Field>
      {needsQuestions ? <QuestionsEditor value={questions} onChange={setQuestions} /> : null}
      <Button type="submit" loading={busy === 'receive'}>
        Confirm receipt
      </Button>
    </form>
  );
}

export function MatchButtons({ matchId }: { matchId: string }) {
  const { busy, run } = useAction();
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        loading={busy === 'confirm'}
        disabled={busy !== null}
        onClick={() =>
          void run('confirm', () => lostFoundApi.confirmMatch(matchId), 'Match confirmed.')
        }
      >
        Confirm
      </Button>
      <Button
        size="sm"
        variant="secondary"
        loading={busy === 'dismiss'}
        disabled={busy !== null}
        onClick={() =>
          void run('dismiss', () => lostFoundApi.dismissMatch(matchId), 'Match dismissed.')
        }
      >
        Dismiss
      </Button>
    </div>
  );
}

/** Verify, reject, or record the in-person handover of one claim. */
export function ClaimActions({ claim }: { claim: LostFoundStaffClaimDto }) {
  const id = useId();
  const { busy, run } = useAction();
  const [sheet, setSheet] = useState<'reject' | 'handover' | null>(null);
  const [reason, setReason] = useState('');
  const [idChecked, setIdChecked] = useState(false);
  const [note, setNote] = useState('');
  if (claim.status !== 'SUBMITTED' && claim.status !== 'VERIFIED') return null;

  return (
    <div className="flex flex-wrap gap-2">
      {claim.status === 'SUBMITTED' ? (
        <Button
          size="sm"
          loading={busy === 'verify'}
          onClick={() =>
            void run('verify', () => lostFoundApi.verifyClaim(claim.ref), 'Claim verified.')
          }
        >
          Verify
        </Button>
      ) : (
        <Button size="sm" onClick={() => setSheet('handover')}>
          Hand over
        </Button>
      )}
      <Button size="sm" variant="secondary" onClick={() => setSheet('reject')}>
        Reject
      </Button>

      <Sheet
        open={sheet === 'reject'}
        onClose={() => setSheet(null)}
        title={`Reject claim ${claim.ref}`}
        description="The claimant sees the reason."
        footer={
          <Button
            variant="danger"
            block
            loading={busy === 'reject'}
            disabled={reason.trim().length < 3}
            onClick={async () => {
              if (
                await run(
                  'reject',
                  () => lostFoundApi.rejectClaim(claim.ref, reason.trim()),
                  'Claim rejected.',
                )
              ) {
                setSheet(null);
              }
            }}
          >
            Reject claim
          </Button>
        }
      >
        <Field label="Reason" htmlFor={`${id}-reason`}>
          <TextArea
            id={`${id}-reason`}
            maxLength={LOST_FOUND_LIMITS.noteMax}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      </Sheet>

      <Sheet
        open={sheet === 'handover'}
        onClose={() => setSheet(null)}
        title={`Hand over to ${claim.claimantName}`}
        description="Check the claimant's photo ID in person first. Do not record ID numbers."
        footer={
          <Button
            block
            loading={busy === 'handover'}
            disabled={!idChecked}
            onClick={async () => {
              if (
                await run(
                  'handover',
                  () =>
                    lostFoundApi.handover(claim.ref, { idChecked, note: note.trim() || undefined }),
                  'Handed over. The item is marked returned.',
                )
              ) {
                setSheet(null);
              }
            }}
          >
            Record handover
          </Button>
        }
      >
        <div className="space-y-3">
          <Checkbox
            label="I checked the claimant's photo ID"
            description="Required. Other open claims on this item are rejected."
            checked={idChecked}
            onChange={(event) => setIdChecked(event.target.checked)}
          />
          <Field label="Note" htmlFor={`${id}-note`} optional hint="No ID or document numbers.">
            <TextArea
              id={`${id}-note`}
              maxLength={LOST_FOUND_LIMITS.noteMax}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}

export function DisposeForm({ reference }: { reference: string }) {
  const id = useId();
  const { busy, run } = useAction();
  const [method, setMethod] = useState<LostFoundDisposal>('DONATED');
  const [note, setNote] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.confirm('Record disposal? This cannot be undone.')) return;
        void run(
          'dispose',
          () => lostFoundApi.dispose(reference, { method, note: note.trim() || undefined }),
          'Disposal recorded.',
        );
      }}
    >
      <Notice tone="info">The holding period has ended and nobody claimed this item.</Notice>
      <Field label="What happened to it?" htmlFor={`${id}-method`}>
        <Select
          id={`${id}-method`}
          value={method}
          onChange={(event) => setMethod(event.target.value as LostFoundDisposal)}
        >
          {LOST_FOUND_DISPOSALS.map((value) => (
            <option key={value} value={value}>
              {DISPOSAL_LABEL[value]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Note" htmlFor={`${id}-note`} optional>
        <Input
          id={`${id}-note`}
          maxLength={LOST_FOUND_LIMITS.noteMax}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </Field>
      <Button type="submit" variant="secondary" loading={busy === 'dispose'}>
        Record disposal
      </Button>
    </form>
  );
}
