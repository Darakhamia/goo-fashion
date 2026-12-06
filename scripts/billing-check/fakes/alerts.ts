/** Stand-in for lib/server/billing-alerts: alerts are collected, not mailed. */
export type AlertChannel = { label: string; tag: string; footer: string };
export const sent: Array<{ subject: string; lines: string[] }> = [];

export async function sendBillingAlert(subject: string, lines: string[]): Promise<boolean> {
  sent.push({ subject, lines });
  return true;
}
export async function sendAdminAlert(subject: string, lines: string[]): Promise<boolean> {
  sent.push({ subject, lines });
  return true;
}
