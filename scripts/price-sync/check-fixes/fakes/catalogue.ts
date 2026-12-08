/** Stand-in for refresh-catalogue: the check has no catalogue cache to refresh. */
export const refreshed = { count: 0 };
export function refreshCatalogue(): void {
  refreshed.count++;
}
