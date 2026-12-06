/**
 * A stand-in monobank acquiring API on 127.0.0.1, for scripts/billing-check.
 * Serves what billing calls: the webhook public key, invoices, the card wallet,
 * charges to a saved card, and refuses bank subscriptions (so checkout falls
 * back to an invoice, the road G2-49 is about). Webhook bodies are signed with
 * a key made at start, the way monobank signs them.
 */
import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";

const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();

export interface Invoice {
  invoiceId: string;
  status: string;
  amount: number;
  ccy: number;
  reference: string;
  failureReason?: string;
}

export const bank = {
  invoices: new Map<string, Invoice>(),
  /** Saved cards by wallet (the user id). */
  wallets: new Map<string, Array<{ cardToken: string; maskedPan: string; expDate: string }>>(),
  /** What the next charges to a saved card answer, in order; "success" when empty. */
  chargeAnswers: [] as Array<{ status: string; failureReason?: string }>,
  /** Every charge to a saved card. */
  charges: [] as Invoice[],
  /** Every invoice id asked about via invoice/status. */
  statusQueries: [] as string[],
  /** Runs after a charge is made and before the bank answers it — a webhook can arrive first. */
  onCharge: undefined as undefined | ((inv: Invoice) => Promise<void>),
  reset() {
    this.invoices.clear();
    this.wallets.clear();
    this.chargeAnswers = [];
    this.charges = [];
    this.statusQueries = [];
    this.onCharge = undefined;
  },
};

let n = 0;
const newId = (prefix: string) => `${prefix}${++n}`;

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};

  if (url.pathname === "/api/merchant/pubkey") {
    return send(res, 200, { key: Buffer.from(publicPem).toString("base64") });
  }
  if (url.pathname === "/api/merchant/subscription/create") {
    return send(res, 400, { errCode: "1001", errText: "subscriptions are not enabled (fake)" });
  }
  if (url.pathname === "/api/merchant/invoice/create") {
    const inv: Invoice = {
      invoiceId: newId("inv"),
      status: "created",
      amount: body.amount,
      ccy: body.ccy,
      reference: body.merchantPaymInfo?.reference,
    };
    bank.invoices.set(inv.invoiceId, inv);
    return send(res, 200, { invoiceId: inv.invoiceId, pageUrl: `https://pay.example/${inv.invoiceId}` });
  }
  if (url.pathname === "/api/merchant/invoice/status") {
    bank.statusQueries.push(url.searchParams.get("invoiceId") ?? "");
    const inv = bank.invoices.get(url.searchParams.get("invoiceId") ?? "");
    return inv ? send(res, 200, inv) : send(res, 404, { errText: "invoice not found" });
  }
  if (url.pathname === "/api/merchant/wallet") {
    return send(res, 200, { wallet: bank.wallets.get(url.searchParams.get("walletId") ?? "") ?? [] });
  }
  if (url.pathname === "/api/merchant/wallet/payment") {
    const answer = bank.chargeAnswers.shift() ?? { status: "success" };
    const inv: Invoice = {
      invoiceId: newId("chg"),
      status: answer.status,
      amount: body.amount,
      ccy: body.ccy,
      reference: body.merchantPaymInfo?.reference,
      failureReason: answer.failureReason,
    };
    bank.invoices.set(inv.invoiceId, inv);
    bank.charges.push(inv);
    await bank.onCharge?.(inv);
    return send(res, 200, inv);
  }
  send(res, 404, { errText: `fake monobank: ${url.pathname} is not served` });
});

export async function startBank(): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

export function stopBank(): void {
  server.close();
}

/** A webhook request as monobank would send it for this invoice, signed. */
export function signedWebhook(inv: Invoice): Request {
  const raw = JSON.stringify(inv);
  const sign = crypto.createSign("SHA256");
  sign.update(raw);
  sign.end();
  return new Request("https://goo.test/api/billing/webhook", {
    method: "POST",
    headers: { "x-sign": sign.sign(privateKey).toString("base64") },
    body: raw,
  });
}
