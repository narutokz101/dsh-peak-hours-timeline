/**
 * Host half of the DeepSeek peak-hours bundle.
 *
 * The whole feature is a Client-side decoration below the message composer: it
 * reads the clock and a bundled price snapshot, sends no request, and touches no
 * session data. There is therefore nothing to register on the Host.
 */
export function apply() {}
