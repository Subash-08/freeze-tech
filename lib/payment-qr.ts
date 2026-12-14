import "server-only";
import QRCode from "qrcode";
import type { Settings } from "@/lib/billing";

export async function paymentQr(settings: Settings) {
  if (!settings.upi) return undefined;
  return QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(settings.upi)}&pn=${encodeURIComponent(settings.holder || settings.name)}&cu=INR`, {
    width: 240, margin: 2, errorCorrectionLevel: "M",
  });
}
