/** Escape vCard field values per RFC 6350 (fold long lines handled by consumer; we keep lines short). */
function escapeVCardValue(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export type VCardInput = {
  prefix?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  suffix?: string;
  organization?: string;
  title?: string;
  phone?: string;
  email?: string;
  url?: string;
  note?: string;
};

export function buildVCardPayload(input: VCardInput): string {
  const lines: string[] = ["BEGIN:VCARD", "VERSION:3.0"];

  const prefix = input.prefix?.trim() ?? "";
  const first = input.firstName?.trim() ?? "";
  const middle = input.middleName?.trim() ?? "";
  const last = input.lastName?.trim() ?? "";
  const suffix = input.suffix?.trim() ?? "";
  const org = input.organization?.trim() ?? "";
  const isCompany = !first && !last;
  if (isCompany && !org) {
    throw new Error("A first name, last name, or organization is required for a vCard.");
  }

  if (isCompany) {
    // N must be present in vCard 3.0 but may be empty; FN falls back to the company name.
    lines.push("N:;;;;");
    lines.push(`FN:${escapeVCardValue(org)}`);
  } else {
    // N is what most phone contact apps read for the name.
    lines.push(`N:${[last, first, middle, prefix, suffix].map(escapeVCardValue).join(";")}`);
    const displayName = [prefix, first, middle, last].filter(Boolean).join(" ");
    lines.push(`FN:${escapeVCardValue(suffix ? `${displayName}, ${suffix}` : displayName)}`);
  }

  if (org) lines.push(`ORG:${escapeVCardValue(org)}`);
  if (isCompany) lines.push("X-ABShowAs:COMPANY");

  const title = input.title?.trim();
  if (title) lines.push(`TITLE:${escapeVCardValue(title)}`);

  const phone = input.phone?.trim();
  if (phone) lines.push(`TEL;TYPE=${isCompany ? "WORK" : "CELL"}:${escapeVCardValue(phone)}`);

  const email = input.email?.trim();
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${escapeVCardValue(email)}`);

  const url = input.url?.trim();
  if (url) lines.push(`URL:${escapeVCardValue(url)}`);

  const note = input.note?.trim();
  if (note) lines.push(`NOTE:${escapeVCardValue(note)}`);

  lines.push("END:VCARD");
  return lines.join("\r\n");
}
