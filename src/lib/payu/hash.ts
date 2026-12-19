import { createHash, timingSafeEqual } from "node:crypto";

const sha512 = (s: string) => createHash("sha512").update(s).digest("hex");

export type PayuRequestFields = {
  key: string;
  txnid: string;
  amount: string;
  productinfo: string;
  firstname: string;
  email: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
};

/** Request hash: key|txnid|amount|productinfo|firstname|email|udf1..udf5||||||salt */
export function requestHash(f: PayuRequestFields, salt: string): string {
  const parts = [
    f.key, f.txnid, f.amount, f.productinfo, f.firstname, f.email,
    f.udf1 ?? "", f.udf2 ?? "", f.udf3 ?? "", f.udf4 ?? "", f.udf5 ?? "",
    "", "", "", "", "",
    salt,
  ];
  return sha512(parts.join("|"));
}

/**
 * Response hash (reverse order):
 * [additionalCharges|]salt|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
 */
export function responseHash(p: Record<string, string | undefined>, salt: string): string {
  const base = [
    salt, p.status ?? "",
    "", "", "", "", "",
    p.udf5 ?? "", p.udf4 ?? "", p.udf3 ?? "", p.udf2 ?? "", p.udf1 ?? "",
    p.email ?? "", p.firstname ?? "", p.productinfo ?? "", p.amount ?? "", p.txnid ?? "", p.key ?? "",
  ].join("|");
  const full = p.additionalCharges ? `${p.additionalCharges}|${base}` : base;
  return sha512(full);
}

export function verifyResponseHash(p: Record<string, string | undefined>, salt: string): boolean {
  const received = (p.hash ?? "").toLowerCase();
  if (!received) return false;
  const expected = responseHash(p, salt);
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Hash for the server-to-server verify_payment API: key|command|var1|salt */
export function postServiceHash(key: string, command: string, var1: string, salt: string): string {
  return sha512([key, command, var1, salt].join("|"));
}
