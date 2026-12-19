import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { requestHash, responseHash, verifyResponseHash } from "@/lib/payu/hash";

const sha = (s: string) => createHash("sha512").update(s).digest("hex");
const SALT = "testsalt";

describe("PayU hashing", () => {
  it("builds the documented request hash sequence", () => {
    const h = requestHash(
      { key: "K", txnid: "T1", amount: "100.00", productinfo: "P", firstname: "A", email: "a@b.c", udf1: "ORD1" },
      SALT,
    );
    expect(h).toBe(sha("K|T1|100.00|P|A|a@b.c|ORD1||||||||||testsalt".replace("ORD1||||||||||", "ORD1||||||||||")));
  });

  it("builds the reverse response hash and verifies it", () => {
    const params = { key: "K", txnid: "T1", amount: "100.00", productinfo: "P", firstname: "A", email: "a@b.c", status: "success", udf1: "ORD1" };
    const hash = responseHash(params, SALT);
    expect(verifyResponseHash({ ...params, hash }, SALT)).toBe(true);
  });

  it("rejects a tampered amount", () => {
    const params = { key: "K", txnid: "T1", amount: "100.00", productinfo: "P", firstname: "A", email: "a@b.c", status: "success" };
    const hash = responseHash(params, SALT);
    expect(verifyResponseHash({ ...params, amount: "1.00", hash }, SALT)).toBe(false);
  });

  it("rejects a missing or wrong hash", () => {
    expect(verifyResponseHash({ txnid: "T1", status: "success" }, SALT)).toBe(false);
    expect(verifyResponseHash({ txnid: "T1", status: "success", hash: "abc" }, SALT)).toBe(false);
  });

  it("includes additionalCharges when present", () => {
    const p = { key: "K", txnid: "T1", amount: "10.00", status: "success" };
    expect(responseHash({ ...p, additionalCharges: "2.00" }, SALT)).not.toBe(responseHash(p, SALT));
  });
});
