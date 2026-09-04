/**
 * Phone cold-open readiness: splash waits for Ladder home before revealing.
 */

export const II1_SPLASH_HARD_CAP_MS = 1600;

type Listener = () => void;

let homeReady = false;
const listeners = new Set<Listener>();

export function isPhoneHomeReady(): boolean {
  return homeReady;
}

export function notifyPhoneHomeReady(): void {
  if (homeReady) return;
  homeReady = true;
  for (const listener of [...listeners]) {
    listener();
  }
}

export function waitForPhoneHomeReady(): Promise<void> {
  if (homeReady) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      listeners.delete(done);
      resolve();
    };
    listeners.add(done);
  });
}

/** Test helper only. */
export function resetPhoneHomeReadyForTests(): void {
  homeReady = false;
  listeners.clear();
}
