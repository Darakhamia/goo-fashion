/** Stand-in for lib/server/health-alerts: the service checks are not what is tested here. */
export type HealthAlertResult = { failing: string[]; alerted: string[] };
export async function runHealthAlerts(): Promise<HealthAlertResult> {
  return { failing: [], alerted: [] };
}
