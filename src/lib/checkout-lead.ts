type LeadState = { eventId: string; pixelCalled: boolean; accepted: boolean };

export function createCheckoutLead(scope: string, createId: () => string) {
  const key = 'checkout-lead:' + scope;
  let state: LeadState = { eventId: createId(), pixelCalled: false, accepted: false };
  let pending = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null') as LeadState | null;
    if (saved && typeof saved.eventId === 'string' && /^[a-z0-9_-]{1,160}$/i.test(saved.eventId)) state = saved;
  } catch { /* Storage is optional. */ }

  function remember() {
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch { /* Storage is optional. */ }
  }

  async function report(send: (eventId: string) => Promise<unknown>, callPixel?: (eventId: string) => boolean) {
    if (pending || state.accepted) return;
    pending = true;
    try {
      if (!state.pixelCalled && callPixel) {
        try { state.pixelCalled = callPixel(state.eventId); } catch { /* CAPI can still report the lead. */ }
      }
      remember();
      await send(state.eventId);
      state.accepted = true;
      remember();
    } finally {
      pending = false;
    }
  }

  return { scope, report };
}
