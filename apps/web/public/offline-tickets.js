/* Public offline shell: no account HTML or API responses are cached by the worker. */
(() => {
  const target = document.getElementById('tickets');
  const key = 'coastline_offline_tickets_v1';
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('coastline_demo_user='));
  const userId = cookie
    ? decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1))
    : '00000000-0000-4000-8000-000000000002';
  const text = (parent, tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  };
  try {
    const cache = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (cache?.userId !== userId) {
      localStorage.removeItem(key);
      throw new Error('No tickets');
    }
    const ref = decodeURIComponent(location.pathname.split('/')[2] ?? '').toUpperCase();
    const tickets = cache.tickets.filter(
      (t) =>
        (!ref || t.trip.ref === ref) &&
        !['CANCELLED', 'EXPIRED', 'PENDING_PAYMENT', 'PENDING_DEPOSIT'].includes(t.status),
    );
    if (!tickets.length) throw new Error('No tickets');
    for (const saved of tickets) {
      const card = document.createElement('article');
      target.append(card);
      text(card, 'h2', saved.trip.title);
      text(card, 'code', `${saved.trip.ref} · ${saved.status}`);
      text(card, 'p', saved.trip.timeLabel);
      if (saved.ticket && saved.qrSvg) {
        const qr = document.createElement('img');
        qr.alt = `QR ticket ${saved.ticket.code}`;
        // Scripts do not execute in an SVG image. Never insert storage as HTML.
        qr.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(saved.qrSvg)}`;
        card.append(qr);
      }
      if (saved.ticket) text(card, 'p', `Pass code: ${saved.ticket.code}`);
      for (const payment of saved.payments.filter((p) => p.status === 'SUCCEEDED')) {
        text(
          card,
          'p',
          `${payment.type} · ${payment.purpose} · ${payment.currency} ${(payment.amountMinor / 100).toFixed(2)} · ${payment.provider} · ${payment.externalRef ?? ''}`,
        );
      }
    }
  } catch {
    text(
      target,
      'p',
      'No saved ticket is available for this account. Open Trips while connected to save your tickets.',
    );
  }
})();
