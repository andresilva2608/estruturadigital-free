import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { expect, it, vi } from 'vitest';

const script = readFileSync(resolve(process.cwd(), 'public/tracking.js'), 'utf8');

it.each([false, true])('pairs scroll only when the external Pixel delegates it (%s)', async delegate => {
  const dom = new JSDOM('<script data-meta-mode="external" data-project="example"></script>', {
    url: 'https://example.invalid/offers',
    runScripts: 'outside-only',
  });
  try {
    const { window } = dom;
    const tag = window.document.querySelector('script')!;
    if (delegate) tag.setAttribute('data-scroll-pixel', 'script');
    Object.defineProperty(window.document, 'currentScript', { value: tag });
    Object.defineProperty(window.document.documentElement, 'scrollHeight', { value: 2000 });
    Object.defineProperty(window, 'scrollY', { value: 700 });
    const pixel = vi.fn();
    Object.assign(window, { fbq: pixel });
    const events: { type: string; data: { eventId: string; metaDispatch: boolean } }[] = [];
    window.fetch = async (url, options) => {
      if (String(url).includes('/public/tracking-config')) {
        return new Response(JSON.stringify({ projectId: 'example', companyId: 'merchant', pixels: { fbPixelId: '123456' } }));
      }
      events.push(JSON.parse(String(options?.body)));
      return new Response(null);
    };
    window.eval(script);
    await new Promise(resolve => setImmediate(resolve));
    window.dispatchEvent(new window.Event('scroll'));
    window.dispatchEvent(new window.Event('scroll'));
    const views = events.filter(event => event.type === 'ViewContent');
    expect(views).toHaveLength(1);
    expect(views[0].data.metaDispatch).toBe(delegate);
    expect(events.find(event => event.type === 'PageView')?.data.metaDispatch).toBe(false);
    expect(pixel.mock.calls).toEqual(delegate
      ? [['trackSingle', '123456', 'ViewContent', {}, { eventID: views[0].data.eventId }]] : []);
  } finally {
    dom.window.close();
  }
});
