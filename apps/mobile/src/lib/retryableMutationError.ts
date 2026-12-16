/**
 * True for an error that looks like the request never reached — or never got a response
 * back from — the server (a dropped connection, no network, DNS still resolving right
 * after reconnecting): safe to retry, since nothing has necessarily changed server-side.
 *
 * False for a `PostgrestError` (what every query function in packages/shared/src/queries
 * throws via `if (error) throw error` after a real round trip — see
 * node_modules/@supabase/postgrest-js's PostgrestError, tagged `name: 'PostgrestError'`):
 * a request that reached Postgres and was rejected (RLS, a constraint, bad input) will be
 * rejected identically every time, so retrying only delays the real error reaching the user.
 */
export function isRetryableMutationError(error: unknown): boolean {
  if (error instanceof Error && error.name === "PostgrestError") return false;
  return true;
}
