import { sendToParent } from './messaging';

// Its own file: a `let` global can't be deleted, so it would shadow the
// globalThis bridges the tests in messaging.test.ts set up.

const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const DESKTOP_PAYLOAD = Object.freeze({ event: 'filter', filter: Object.freeze([]) });

function runScript(source: string) {
  const script = document.createElement('script');
  script.textContent = source;
  document.head.appendChild(script);
}

describe('sendToParent with a lexically declared bridge', () => {
  beforeEach(() => {
    window.parent.postMessage = jest.fn();
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: ANDROID_UA, maxTouchPoints: 5 },
      configurable: true,
    });
  });

  it('uses a bridge the host declared with let, which is not a property of globalThis', () => {
    runScript('window.__bridgeCalls = []; let domofilter = { postMessage: m => window.__bridgeCalls.push(m) };');
    expect((globalThis as any).domofilter).toBeUndefined();

    sendToParent('filter', DESKTOP_PAYLOAD, 'domofilter', '[]', []);

    expect((window as any).__bridgeCalls).toEqual(['[]']);
    expect(window.parent.postMessage).not.toHaveBeenCalled();
  });
});
