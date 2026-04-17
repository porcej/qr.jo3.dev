/** Escape `;` `,` `\` in Wi‑Fi QR field values (ZXing-style). */
export function escapeWifiField(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

/** Personal (PSK) security token for `WIFI:T:`. */
export type WifiPersonalSecurity = "nopass" | "WEP" | "WPA" | "SAE";

export type WifiEapMethod = "PEAP" | "TTLS" | "PWD";

/** Inner / Phase 2 auth (device-dependent). */
export type WifiPhase2 = "None" | "MSCHAPV2" | "GTC" | "PAP";

export type WifiPersonalInput = {
  netType: "personal";
  ssid: string;
  security: WifiPersonalSecurity;
  password: string;
  hidden: boolean;
};

export type WifiEnterpriseInput = {
  netType: "enterprise";
  ssid: string;
  hidden: boolean;
  /** WPA2‑EAP is most widely supported; WPA3‑EAP on newer devices. */
  eapWpa: "WPA2-EAP" | "WPA3-EAP";
  eapMethod: WifiEapMethod;
  identity: string;
  password: string;
  phase2: WifiPhase2;
  anonymousIdentity: string;
};

export type WifiInput = WifiPersonalInput | WifiEnterpriseInput;

function buildPersonalPayload(input: WifiPersonalInput): string {
  const ssid = input.ssid.trim();
  if (!ssid) throw new Error("Enter a network name (SSID).");

  const S = escapeWifiField(ssid);
  const T = input.security;

  if (T === "nopass") {
    const h = input.hidden ? ";H:true" : "";
    return `WIFI:T:nopass;S:${S}${h};;`;
  }

  const pw = input.password;
  if (!pw.trim()) throw new Error("Enter the Wi‑Fi password, or choose Open network.");

  const P = escapeWifiField(pw);
  const h = input.hidden ? ";H:true" : "";
  return `WIFI:T:${T};S:${S};P:${P}${h};;`;
}

/**
 * Enterprise / 802.1X — `WIFI:T:WPA2-EAP;S:…;E:…;I:…;P:…` (scanner support varies by OS).
 */
function buildEnterprisePayload(input: WifiEnterpriseInput): string {
  const ssid = input.ssid.trim();
  if (!ssid) throw new Error("Enter a network name (SSID).");

  const id = input.identity.trim();
  if (!id) throw new Error("Enter identity (username) for 802.1X.");

  const pw = input.password;
  if (!pw.trim()) throw new Error("Enter the network password for 802.1X.");

  const S = escapeWifiField(ssid);
  const T = input.eapWpa;
  const E = input.eapMethod;
  const I = escapeWifiField(id);
  const P = escapeWifiField(pw);

  const parts: string[] = [`WIFI:T:${T}`, `S:${S}`, `E:${E}`, `I:${I}`, `P:${P}`];

  const ph = input.phase2;
  if (E !== "PWD" && ph !== "None") {
    parts.push(`PH2:${ph}`);
  }

  const anon = input.anonymousIdentity.trim();
  if (anon) parts.push(`A:${escapeWifiField(anon)}`);

  if (input.hidden) parts.push("H:true");

  return `${parts.join(";")};;`;
}

/**
 * Builds a `WIFI:...` string for QR readers (Android, iOS Camera, etc.).
 * @see https://github.com/zxing/zxing/wiki/Barcode-Contents
 */
export function buildWifiPayload(input: WifiInput): string {
  if (input.netType === "enterprise") return buildEnterprisePayload(input);
  return buildPersonalPayload(input);
}
