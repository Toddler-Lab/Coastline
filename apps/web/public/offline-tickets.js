/* Public offline shell: no account HTML or API responses are cached by the worker. */
(() => {
  const target = document.getElementById('tickets');
  const key = 'coastline_offline_tickets_v1';
  const cookies = document.cookie.split('; ');
  const demo = cookies.find((entry) => entry.startsWith('coastline_demo_user='));
  // A signed-in session (httpOnly) always comes with the readable CSRF cookie, and like the server
  // it outranks a demo persona. Online, every page re-scopes the cache to the current account and
  // clears it for guests and on sign-out, so a cache present here belongs to that session.
  const signedIn = cookies.some((entry) => entry.startsWith('coastline_csrf='));
  const owner = (cache) =>
    signedIn
      ? (cache?.userId ?? null)
      : demo
        ? decodeURIComponent(demo.slice(demo.indexOf('=') + 1))
        : null;
  const text = (parent, tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  };
  try {
    const cache = JSON.parse(localStorage.getItem(key) ?? 'null');
    const userId = owner(cache);
    if (!userId || cache?.userId !== userId) {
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
