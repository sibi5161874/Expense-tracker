/**
 * Races `promise` against a timer and never rejects: resolves with `fallback` if `promise`
 * either rejects or hasn't settled within `ms`. Used to bound auth/session calls that can
 * otherwise hang indefinitely offline (a rejected promise with no `.catch()` downstream, or
 * a `fetch` with no network and no AbortController, never resolves on its own).
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(fallback);
    }, ms);

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(fallback);
      }
    );
  });
}
