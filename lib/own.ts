/** Another site open in the browser can reach a local port too: its host or its origin gives it away. */
export function isOwnPage(host: string | null, origin: string | null): boolean {
  if (!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return false;
  return origin === null || origin === `http://${host}`;
}
