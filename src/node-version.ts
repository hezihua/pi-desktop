export function isNode24OrNewer(version: string): boolean {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  if (!match) return false;
  return Number(match[1]) >= 24;
}
