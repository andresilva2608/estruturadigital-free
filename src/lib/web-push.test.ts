import { beforeEach, describe, expect, it, vi } from 'vitest';

const { subscribeApi, getKeyApi } = vi.hoisted(() => ({
  subscribeApi: vi.fn(),
  getKeyApi: vi.fn(),
}));

vi.mock('@/lib/api/push', () => ({
  pushApi: {
    getVapidPublicKey: getKeyApi,
    subscribe: subscribeApi,
    unsubscribe: vi.fn(),
  },
}));

import { enablePush, isPushSupported } from '@/lib/web-push';

describe('web push do aluno', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'PushManager', { configurable: true, value: function PushManager() {} });
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: { permission: 'default', requestPermission: vi.fn() },
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({}), getRegistration: vi.fn() },
    });
  });

  it('não tenta registrar quando o aluno nega a permissão nativa', async () => {
    window.Notification.requestPermission = vi.fn().mockResolvedValue('denied');
    const result = await enablePush();
    expect(result).toEqual({ ok: false, reason: 'denied' });
    expect(subscribeApi).not.toHaveBeenCalled();
  });

  it('registra a assinatura depois da autorização explícita', async () => {
    const subscription = { toJSON: () => ({ endpoint: 'https://push.example/sub', keys: { p256dh: 'p', auth: 'a' } }) };
    const pushManager = { getSubscription: vi.fn().mockResolvedValue(null), subscribe: vi.fn().mockResolvedValue(subscription) };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({ pushManager }), getRegistration: vi.fn() },
    });
    window.Notification.requestPermission = vi.fn().mockResolvedValue('granted');
    getKeyApi.mockResolvedValue({ publicKey: 'AQAB' });
    subscribeApi.mockResolvedValue({ success: true });

    const result = await enablePush();

    expect(isPushSupported()).toBe(true);
    expect(result).toEqual({ ok: true });
    expect(pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
    expect(subscribeApi).toHaveBeenCalledWith(subscription.toJSON());
  });
});
