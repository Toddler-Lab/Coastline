'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Plus, XCircle } from '@/components/ui/icons';
import type {
  AdminDestinationDetailDto,
  PortalAlertDto,
  SpotAlertKind,
  SpotAlertSeverity,
} from '@coastline/api-contracts';
import { SPOT_ALERT_KINDS, SPOT_ALERT_SEVERITIES } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';

export function AlertsManager({
  mode,
  destinations,
  initialAlerts,
}: {
  mode: 'admin' | 'desk';
  destinations: AdminDestinationDetailDto[];
  initialAlerts: PortalAlertDto[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [alerts, setAlerts] = useState(initialAlerts);
  const [open, setOpen] = useState(false);
  const [destinationId, setDestinationId] = useState(destinations[0]?.id ?? '');
  const [spotId, setSpotId] = useState('');
  const [kind, setKind] = useState<SpotAlertKind>('NOTICE');
  const [severity, setSeverity] = useState<SpotAlertSeverity>('CAUTION');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [durationHours, setDurationHours] = useState('24');
  const [saving, setSaving] = useState(false);
  const [endingId, setEndingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedDestination = destinations.find((d) => d.id === destinationId);
  const apiBase = mode === 'admin' ? '/admin/alerts' : '/desk/alerts';

  async function publishAlert() {
    if (!destinationId || !title.trim()) {
      setError('Choose a destination and enter an alert title.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const hours = Math.max(1, Number(durationHours) || 24);
      const startsAt = new Date().toISOString();
      const endsAt = new Date(Date.now() + hours * 3_600_000).toISOString();
      const created = await clientApi<PortalAlertDto>(apiBase, {
        method: 'POST',
        body: JSON.stringify({
          destinationId,
          spotId: spotId || null,
          kind,
          severity,
          title: title.trim(),
          body: body.trim() || null,
          startsAt,
          endsAt,
        }),
      });
      setAlerts((prev) => [created, ...prev]);
      setOpen(false);
      setTitle('');
      setBody('');
      setSpotId('');
      toast.push('Alert published.', 'success');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not publish alert.');
    } finally {
      setSaving(false);
    }
  }

  async function endAlert(alertId: string) {
    setEndingId(alertId);
    try {
      const updated = await clientApi<PortalAlertDto>(
        `${apiBase}/${encodeURIComponent(alertId)}/end`,
        { method: 'POST', body: '{}' },
      );
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? updated : a)));
      toast.push('Alert ended.', 'success');
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not end alert.',
        'danger',
      );
    } finally {
      setEndingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)} disabled={destinations.length === 0}>
          <Plus aria-hidden className="size-4" /> Publish alert
        </Button>
      </div>

      {alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No alerts yet"
          body="Published weather, sea, closure or visitor notice alerts will appear on destination and spot hubs."
        />
      ) : (
        <Card as="div" className="divide-y divide-line">
          {alerts.map((alert) => {
            const tone =
              alert.severity === 'DANGER'
                ? 'danger'
                : alert.severity === 'CAUTION'
                  ? 'warn'
                  : 'info';
            return (
              <div
                key={alert.id}
                className="flex flex-col gap-3 p-4 md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={tone} label={`${alert.severity} · ${alert.kind}`} />
                    <StatusBadge
                      tone={alert.isActiveNow ? 'success' : 'neutral'}
                      label={alert.isActiveNow ? 'Active' : 'Ended'}
                    />
                    <span className="text-caption text-muted">
                      {alert.destinationName}
                      {alert.spotName ? ` · ${alert.spotName}` : ' · All spots'}
                    </span>
                  </div>
                  <p className="text-title-sm">{alert.title}</p>
                  {alert.body ? <p className="text-body-sm text-muted">{alert.body}</p> : null}
                  <p className="text-caption text-muted">
                    Starts {formatDateTime(alert.startsAt)}
                    {alert.endsAt ? ` · Ends ${formatDateTime(alert.endsAt)}` : ''}
                    {alert.createdByName ? ` · By ${alert.createdByName}` : ''}
                  </p>
                </div>
                {alert.isActiveNow ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={endingId === alert.id}
                    onClick={() => void endAlert(alert.id)}
                  >
                    <XCircle aria-hidden className="size-4" /> End now
                  </Button>
                ) : null}
              </div>
            );
          })}
        </Card>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Publish destination or spot alert"
        footer={
          <Button size="lg" block loading={saving} onClick={() => void publishAlert()}>
            Publish alert
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Destination" htmlFor="alert-dest">
            <Select
              id="alert-dest"
              value={destinationId}
              onChange={(e) => {
                setDestinationId(e.target.value);
                setSpotId('');
              }}
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Spot" htmlFor="alert-spot" optional>
            <Select id="alert-spot" value={spotId} onChange={(e) => setSpotId(e.target.value)}>
              <option value="">All spots in {selectedDestination?.name ?? 'destination'}</option>
              {(selectedDestination?.spots ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kind" htmlFor="alert-kind">
              <Select
                id="alert-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as SpotAlertKind)}
              >
                {SPOT_ALERT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Severity" htmlFor="alert-severity">
              <Select
                id="alert-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SpotAlertSeverity)}
              >
                {SPOT_ALERT_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Headline" htmlFor="alert-title">
            <Input
              id="alert-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. High tide advisory along Laboni and Kolatoli"
            />
          </Field>
          <Field label="Guidance details" htmlFor="alert-body" optional>
            <TextArea
              id="alert-body"
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Plain visitor guidance. Do not imply Coastline dispatches emergency services."
            />
          </Field>
          <Field label="Active duration (hours)" htmlFor="alert-hours">
            <Input
              id="alert-hours"
              type="number"
              min={1}
              max={720}
              value={durationHours}
              onChange={(e) => setDurationHours(e.target.value)}
            />
          </Field>
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </div>
      </Sheet>
    </div>
  );
}
