import { sendToParent } from './messaging';

const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

const DESKTOP_PAYLOAD = Object.freeze({ event: 'filter', filter: Object.freeze([]) });
const NATIVE_PAYLOAD = '[]';
const WEBKIT_PAYLOAD = Object.freeze({ event: 'filter', filter: Object.freeze([]) });

function setUserAgent(userAgent: string) {
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent, maxTouchPoints: userAgent === DESKTOP_UA ? 0 : 5 },
    configurable: true,
  });
}

function setWebkit(value: unknown) {
  Object.defineProperty(window, 'webkit', { value, configurable: true });
}

function send(bridgeName: 'domofilter' | 'domovariable' = 'domofilter') {
  sendToParent('filter', DESKTOP_PAYLOAD, bridgeName, NATIVE_PAYLOAD, WEBKIT_PAYLOAD);
}

describe('sendToParent', () => {
  beforeEach(() => {
    window.parent.postMessage = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    delete (globalThis as any).domofilter;
    delete (globalThis as any).domovariable;
    setWebkit(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete (globalThis as any).domofilter;
    delete (globalThis as any).domovariable;
  });

  it('uses window.parent.postMessage on desktop', () => {
    setUserAgent(DESKTOP_UA);
    send();
    expect(window.parent.postMessage).toHaveBeenCalledWith(JSON.stringify(DESKTOP_PAYLOAD), '*');
  });

  // DOMO-509635: Android browsers and the Android app expose no bridge global.
  it.each(['domofilter', 'domovariable'] as const)(
    'falls back to window.parent.postMessage on Android when the %s global was never defined',
    bridgeName => {
      setUserAgent(ANDROID_UA);
      expect(() => send(bridgeName)).not.toThrow();
      expect(window.parent.postMessage).toHaveBeenCalledWith(JSON.stringify(DESKTOP_PAYLOAD), '*');
    },
  );

  it('uses the native bridge when the global exists', () => {
    setUserAgent(ANDROID_UA);
    const postMessage = jest.fn();
    (globalThis as any).domofilter = { postMessage };
    send();
    expect(postMessage).toHaveBeenCalledWith(NATIVE_PAYLOAD);
    expect(window.parent.postMessage).not.toHaveBeenCalled();
  });

  it('falls back to window.parent.postMessage when the native bridge throws', () => {
    setUserAgent(ANDROID_UA);
    (globalThis as any).domofilter = { postMessage: jest.fn(() => { throw new Error('bridge down'); }) };
    send();
    expect(window.parent.postMessage).toHaveBeenCalledWith(JSON.stringify(DESKTOP_PAYLOAD), '*');
  });

  it('uses the webkit handler on iOS when the bridge global was never defined', () => {
    setUserAgent(IOS_UA);
    const postMessage = jest.fn();
    setWebkit({ messageHandlers: { domofilter: { postMessage } } });
    send();
    expect(postMessage).toHaveBeenCalledWith(WEBKIT_PAYLOAD);
    expect(window.parent.postMessage).not.toHaveBeenCalled();
  });

  it('falls back to window.parent.postMessage on iOS Safari with no bridge or webkit handler', () => {
    setUserAgent(IOS_UA);
    send();
    expect(window.parent.postMessage).toHaveBeenCalledWith(JSON.stringify(DESKTOP_PAYLOAD), '*');
  });

  it('falls back to window.parent.postMessage when the webkit handler throws', () => {
    setUserAgent(IOS_UA);
    setWebkit({ messageHandlers: { domofilter: { postMessage: jest.fn(() => { throw new Error('webkit down'); }) } } });
    send();
    expect(window.parent.postMessage).toHaveBeenCalledWith(JSON.stringify(DESKTOP_PAYLOAD), '*');
  });
});
