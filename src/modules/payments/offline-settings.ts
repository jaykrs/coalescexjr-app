import { z } from "zod";
import { db } from "@/lib/db";

export const offlineSettingsSchema = z.object({
  upiId: z.string().trim().max(80).regex(/^[\w.\-]{2,}@[a-zA-Z]{2,}$/, "Enter a UPI ID like name@bank").or(z.literal("")),
  upiPayeeName: z.string().trim().max(80),
  bankName: z.string().trim().max(80),
  accountName: z.string().trim().max(80),
  accountNumber: z.string().trim().max(24).regex(/^\d*$/, "Account number should be digits only"),
  ifsc: z.string().trim().toUpperCase().max(11).regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/, "IFSC looks like HDFC0001234"),
  instructions: z.string().trim().max(500),
});
export type OfflineSettings = z.infer<typeof offlineSettingsSchema>;

const EMPTY: OfflineSettings = { upiId: "", upiPayeeName: "", bankName: "", accountName: "", accountNumber: "", ifsc: "", instructions: "" };
export const KEY = "offlinePayment";

export async function getOfflineSettings(): Promise<OfflineSettings> {
  const row = await db.siteSetting.findUnique({ where: { key: KEY } });
  const parsed = offlineSettingsSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : EMPTY;
}

export const upiEnabled = (s: OfflineSettings) => s.upiId !== "";
export const bankEnabled = (s: OfflineSettings) => s.accountNumber !== "" && s.ifsc !== "";
