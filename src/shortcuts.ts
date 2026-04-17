export type ShortcutKind = "tel" | "sms" | "mailto";

/** How to encode SMS URIs — OS parsers differ (`?body=` vs `&body=`; `smsto:` on Android). */
export type SmsLinkMode = "sms-query" | "sms-amp" | "smsto";

function normalizePhone(raw: string): string {
  const t = raw.trim().replace(/\s+/g, "");
  if (!t) throw new Error("Enter a phone number.");
  if (t.startsWith("+")) return `+${t.slice(1).replace(/\D/g, "")}`;
  return t.replace(/\D/g, "");
}

function normalizeEmail(raw: string): string {
  const t = raw.trim();
  if (!t) throw new Error("Enter an email address.");
  return t;
}

function buildSmsUri(phone: string, body: string | undefined, mode: SmsLinkMode): string {
  const n = normalizePhone(phone);
  const b = body?.trim();
  if (mode === "smsto") {
    if (b) return `smsto:${n}?body=${encodeURIComponent(b)}`;
    return `smsto:${n}`;
  }
  if (mode === "sms-amp") {
    if (b) return `sms:${n}&body=${encodeURIComponent(b)}`;
    return `sms:${n}`;
  }
  /* sms-query: `sms:number?body=` — common on Android and many iOS builds */
  if (b) return `sms:${n}?body=${encodeURIComponent(b)}`;
  return `sms:${n}`;
}

export function buildShortcutPayload(
  kind: ShortcutKind,
  fields: {
    phone?: string;
    email?: string;
    smsBody?: string;
    mailSubject?: string;
    mailBody?: string;
    smsMode?: SmsLinkMode;
  }
): string {
  if (kind === "tel") {
    const n = normalizePhone(fields.phone ?? "");
    return `tel:${n}`;
  }
  if (kind === "sms") {
    const mode = fields.smsMode ?? "sms-query";
    return buildSmsUri(fields.phone ?? "", fields.smsBody, mode);
  }
  const email = normalizeEmail(fields.email ?? "");
  const subject = (fields.mailSubject ?? "").trim();
  const body = (fields.mailBody ?? "").trim();
  const q = new URLSearchParams();
  if (subject) q.set("subject", subject);
  if (body) q.set("body", body);
  const qs = q.toString();
  return qs ? `mailto:${email}?${qs}` : `mailto:${email}`;
}
