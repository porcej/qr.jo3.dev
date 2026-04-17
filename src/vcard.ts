/** Escape vCard field values per RFC 6350 (fold long lines handled by consumer; we keep lines short). */
function escapeVCardValue(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export type VCardInput = {
  fullName: string;
  organization?: string;
  title?: string;
  phone?: string;
  email?: string;
  url?: string;
  note?: string;
};

export function buildVCardPayload(input: VCardInput): string {
  const lines: string[] = ["BEGIN:VCARD", "VERSION:3.0"];

  const fn = input.fullName.trim();
  if (!fn) {
    throw new Error("Full name is required for a vCard.");
  }
  lines.push(`FN:${escapeVCardValue(fn)}`);

  const org = input.organization?.trim();
  if (org) lines.push(`ORG:${escapeVCardValue(org)}`);

  const title = input.title?.trim();
  if (title) lines.push(`TITLE:${escapeVCardValue(title)}`);

  const phone = input.phone?.trim();
  if (phone) lines.push(`TEL;TYPE=CELL:${escapeVCardValue(phone)}`);

  const email = input.email?.trim();
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${escapeVCardValue(email)}`);

  const url = input.url?.trim();
  if (url) lines.push(`URL:${escapeVCardValue(url)}`);

  const note = input.note?.trim();
  if (note) lines.push(`NOTE:${escapeVCardValue(note)}`);

  lines.push("END:VCARD");
  return lines.join("\r\n");
}
