import { EventEmitter } from "node:events";

const emitter = new EventEmitter();
emitter.setMaxListeners(0);

const REQUESTS_CHANGED = "requests-changed";

/** Tells open badge streams to re-read today's pending count. */
export function notifyRequestsChanged() {
  emitter.emit(REQUESTS_CHANGED);
}

export function subscribeRequestsChanged(listener) {
  emitter.on(REQUESTS_CHANGED, listener);
  return () => emitter.off(REQUESTS_CHANGED, listener);
}
