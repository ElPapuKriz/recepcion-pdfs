export type PromiseOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown };

/** Convierte éxito y error en un valor para que el llamador los maneje con un solo `await`. */
export async function settlePromise<T>(promise: Promise<T>): Promise<PromiseOutcome<T>> {
  const [outcome] = await Promise.allSettled([promise]);
  return outcome.status === "fulfilled"
    ? { ok: true, value: outcome.value }
    : { ok: false, error: outcome.reason };
}
