import { isIOS, isMobile } from "./general";
import { domoDebug } from "./debug";

type BridgeName = 'domofilter' | 'domovariable';

type PostTarget = { postMessage?: (message: any) => void } | undefined;

function postToParent(event: string, payload: object): void {
  domoDebug.log('messages', 'sent:postMessage', event, payload);
  window.parent.postMessage(JSON.stringify(payload), '*');
}

/**
 * Resolves the native bridge global without throwing when it was never defined.
 * `typeof` is used rather than `globalThis[name]` because it also finds globals
 * a host declares with let/const, which are not properties of globalThis.
 */
function nativeBridge(name: BridgeName): PostTarget {
  if (name === 'domofilter') return typeof domofilter === 'undefined' ? undefined : domofilter;
  return typeof domovariable === 'undefined' ? undefined : domovariable;
}

/**
 * Posts through a mobile bridge if it exists. Returns false when the bridge is
 * missing or throws, so the caller can fall through to the next transport.
 */
function tryPost(event: string, via: string, target: PostTarget, message: unknown): boolean {
  if (typeof target?.postMessage !== 'function') return false;

  try {
    domoDebug.log('messages', 'sent:mobile', event, { via, payload: message });
    target.postMessage(message);
    return true;
  } catch (error) {
    console.error(`Failed to post message using ${via}:`, error);
    return false;
  }
}

/**
 * Sends a message to the parent window, with mobile bridge fallback cascade:
 *   1. Native bridge (domofilter/domovariable global)
 *   2. WebKit messageHandler (iOS)
 *   3. window.parent.postMessage (fallback)
 *
 * On desktop, always uses window.parent.postMessage directly.
 *
 * Mobile browsers and some native hosts never define the bridge globals, so they
 * are resolved with a `typeof` guard; a bare reference would throw a
 * ReferenceError before any fallback runs (DOMO-509635).
 */
export function sendToParent(
  event: string,
  desktopPayload: object,
  bridgeName?: BridgeName,
  nativeBridgePayload?: string,
  webkitPayload?: any
): void {
  if (!isMobile() || !bridgeName) {
    postToParent(event, desktopPayload);
    return;
  }

  if (tryPost(event, bridgeName, nativeBridge(bridgeName), nativeBridgePayload)) return;
  if (isIOS() && tryPost(event, 'webkit', window.webkit?.messageHandlers?.[bridgeName], webkitPayload)) return;

  postToParent(event, desktopPayload);
}
