'use client';
import { NavLink } from '@/components/ui/progress-line';

import { useEffect, useState, useRef } from 'react';
import QRCode from 'react-qr-code';
import { useSession } from '@/components/patterns/session';
import { useOnline } from '@/components/patterns/visitor-nav';
import { Card } from '@/components/ui/display';
import { Notice } from '@/components/ui/feedback-states';
import { TicketQr } from './trip-sections';
import { readTickets, saveTickets, fetchTicket, type SavedTicket } from '@/lib/offline-tickets';
import { formatMoney } from '@/lib/format';

const NO_TICKETS: SavedTicket[] = [];

/** Keep the server view online; use account-scoped tickets when offline or fetching fails. */
export function OfflineTickets({
  tickets = NO_TICKETS,
  failed = false,
  ticketRef,
  refreshRef,
  children,
}: {
  tickets?: SavedTicket[];
  failed?: boolean;
  ticketRef?: string;
  refreshRef?: string;
  children?: React.ReactNode;
}) {
  const { userId } = useSession();
  const qrRoot = useRef<HTMLDivElement>(null);
  const online = useOnline();
  const [fetched, setFetched] = useState<SavedTicket[]>(NO_TICKETS);
  const cacheTickets = tickets.length ? tickets : fetched;
  const [saved, setSaved] = useState<{ userId: string; tickets: SavedTicket[] } | null>(null);
  useEffect(() => {
    const snapshots = cacheTickets.map((ticket) => {
      const node = Array.from(qrRoot.current?.querySelectorAll('[data-cache-ref]') ?? []).find(
        (el) => el.getAttribute('data-cache-ref') === ticket.trip.ref,
      );
      return { ...ticket, qrSvg: node?.querySelector('svg')?.outerHTML ?? ticket.qrSvg };
    });
    saveTickets(userId, snapshots);
    setSaved({ userId, tickets: readTickets(userId) });
  }, [userId, cacheTickets]);
  useEffect(() => {
    if (!online || !refreshRef || !userId) return;
    let active = true;
    void fetchTicket(refreshRef)
      .then((ticket) => {
        if (!active) return;
        setFetched([ticket]);
        saveTickets(userId, [ticket]);
        setSaved({ userId, tickets: readTickets(userId) });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, online, refreshRef]);
  const cached =
    saved && saved.userId === userId
      ? saved.tickets.filter((t) => !ticketRef || t.trip.ref === ticketRef)
      : [];
  if ((failed || !online) && cached.length)
    return (
      <div className="space-y-4">
        <Notice tone="info" title="Saved offline">
          Last saved ticket details. Connect to refresh the booking status.
        </Notice>
        {cached.map(({ trip, ticket, payments, status }) => (
          <Card key={trip.ref} className="space-y-3 p-5">
            <NavLink className="text-title-sm underline" href={`/trips/${trip.ref}`}>
              {trip.title}
            </NavLink>
            <p className="font-mono text-caption">
              {trip.ref} · {status}
            </p>
            <p>{trip.timeLabel}</p>
            {ticket ? (
              <TicketQr {...ticket} />
            ) : (
              <p className="text-muted">Use your booking reference at the venue.</p>
            )}
            {payments
              .filter((p) => p.status === 'SUCCEEDED')
              .map((p) => (
                <p key={p.id} className="text-caption">
                  {p.type} · {p.purpose} · {formatMoney(p.amountMinor, p.currency)} · {p.provider} ·{' '}
                  {p.externalRef}
                </p>
              ))}
          </Card>
        ))}
      </div>
    );
  return (
    <>
      <div ref={qrRoot} hidden aria-hidden>
        {cacheTickets
          .filter((t) => t.ticket)
          .map((t) => (
            <div key={t.trip.ref} data-cache-ref={t.trip.ref}>
              <QRCode value={t.ticket!.payload} size={248} level="M" />
            </div>
          ))}
      </div>
      {children}
    </>
  );
}
