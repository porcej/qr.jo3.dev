import QRCode, { type QRCodeRenderersOptions } from "qrcode";
import JSZip from "jszip";
import { buildVCardPayload, type VCardInput } from "./vcard";
import { buildWifiPayload, type WifiPersonalSecurity, type WifiPhase2 } from "./wifi";
import { buildShortcutPayload, type ShortcutKind, type SmsLinkMode } from "./shortcuts";
import { contrastRatio } from "./contrast";
import { loadSettings, saveSettings } from "./storage";
import { parseBulkInput } from "./bulk";
import "./style.css";

type Mode = "link" | "text" | "vcard" | "wifi" | "shortcut";

function normalizeUrl(raw: string): string {
  const t = raw.trim();
  if (!t) throw new Error("Enter a URL.");
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function getShortcutKind(root: HTMLElement): ShortcutKind {
  const r = root.querySelector<HTMLInputElement>('input[name="shortcut"]:checked');
  if (r?.value === "sms") return "sms";
  if (r?.value === "mailto") return "mailto";
  return "tel";
}

function getPayload(mode: Mode, root: HTMLElement): string {
  if (mode === "link") {
    const el = root.querySelector<HTMLInputElement>("#input-link");
    return normalizeUrl(el?.value ?? "");
  }
  if (mode === "text") {
    const el = root.querySelector<HTMLTextAreaElement>("#input-text");
    const v = el?.value ?? "";
    if (!v.trim()) throw new Error("Enter some text.");
    return v;
  }
  if (mode === "wifi") {
    const ssid = root.querySelector<HTMLInputElement>("#wifi-ssid")?.value ?? "";
    const hidden = root.querySelector<HTMLInputElement>("#wifi-hidden")?.checked ?? false;
    const net =
      root.querySelector<HTMLInputElement>('input[name="wifi-net"]:checked')?.value ?? "personal";

    if (net === "enterprise") {
      const eapWpa = (root.querySelector<HTMLSelectElement>("#wifi-eap-wpa")?.value ??
        "WPA2-EAP") as "WPA2-EAP" | "WPA3-EAP";
      const eapMethod = (root.querySelector<HTMLSelectElement>("#wifi-eap-method")?.value ??
        "PEAP") as "PEAP" | "TTLS" | "PWD";
      const identity = root.querySelector<HTMLInputElement>("#wifi-eap-identity")?.value ?? "";
      const eapPassword = root.querySelector<HTMLInputElement>("#wifi-eap-password")?.value ?? "";
      let phase2 = (root.querySelector<HTMLSelectElement>("#wifi-eap-phase2")?.value ??
        "MSCHAPV2") as WifiPhase2;
      if (eapMethod === "PWD") phase2 = "None";
      const anonymousIdentity =
        root.querySelector<HTMLInputElement>("#wifi-eap-anon")?.value ?? "";
      return buildWifiPayload({
        netType: "enterprise",
        ssid,
        hidden,
        eapWpa,
        eapMethod,
        identity,
        password: eapPassword,
        phase2,
        anonymousIdentity,
      });
    }

    const password = root.querySelector<HTMLInputElement>("#wifi-password")?.value ?? "";
    const security = (root.querySelector<HTMLSelectElement>("#wifi-security")?.value ??
      "WPA") as WifiPersonalSecurity;
    return buildWifiPayload({
      netType: "personal",
      ssid,
      password,
      security,
      hidden,
    });
  }
  if (mode === "shortcut") {
    const kind = getShortcutKind(root);
    const smsMode = (root.querySelector<HTMLSelectElement>("#shortcut-sms-mode")?.value ??
      "sms-query") as SmsLinkMode;
    return buildShortcutPayload(kind, {
      phone: root.querySelector<HTMLInputElement>("#shortcut-phone")?.value,
      email: root.querySelector<HTMLInputElement>("#shortcut-email")?.value,
      smsBody: root.querySelector<HTMLTextAreaElement>("#shortcut-sms-body")?.value,
      mailSubject: root.querySelector<HTMLInputElement>("#shortcut-mail-subject")?.value,
      mailBody: root.querySelector<HTMLTextAreaElement>("#shortcut-mail-body")?.value,
      smsMode: kind === "sms" ? smsMode : undefined,
    });
  }
  const input: VCardInput = {
    prefix: root.querySelector<HTMLInputElement>("#vcard-prefix")?.value,
    firstName: root.querySelector<HTMLInputElement>("#vcard-first")?.value,
    middleName: root.querySelector<HTMLInputElement>("#vcard-middle")?.value,
    lastName: root.querySelector<HTMLInputElement>("#vcard-last")?.value,
    suffix: root.querySelector<HTMLInputElement>("#vcard-suffix")?.value,
    organization: root.querySelector<HTMLInputElement>("#vcard-org")?.value,
    title: root.querySelector<HTMLInputElement>("#vcard-title")?.value,
    phone: root.querySelector<HTMLInputElement>("#vcard-phone")?.value,
    email: root.querySelector<HTMLInputElement>("#vcard-email")?.value,
    url: root.querySelector<HTMLInputElement>("#vcard-url")?.value,
    note: root.querySelector<HTMLTextAreaElement>("#vcard-note")?.value,
  };
  return buildVCardPayload(input);
}

function getMode(root: HTMLElement): Mode {
  const r = root.querySelector<HTMLInputElement>('input[name="mode"]:checked');
  const v = r?.value;
  if (v === "text" || v === "vcard" || v === "wifi" || v === "shortcut") return v;
  return "link";
}

function drawLogoCenter(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  logo: HTMLImageElement,
  coverage: number
): void {
  const w = canvas.width;
  const h = canvas.height;
  const logoSide = Math.min(w, h) * coverage;
  const pad = logoSide * 0.15;
  const box = logoSide + pad * 2;
  const bx = (w - box) / 2;
  const by = (h - box) / 2;
  const x = (w - logoSide) / 2;
  const y = (h - logoSide) / 2;
  const rBox = box * 0.12;
  const rLogo = logoSide * 0.08;

  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(bx, by, box, box, rBox);
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(x, y, logoSide, logoSide, rLogo);
  ctx.clip();
  ctx.drawImage(logo, x, y, logoSide, logoSide);
  ctx.restore();
}

let logoImage: HTMLImageElement | null = null;

function loadLogoFromFile(file: File | null): Promise<void> {
  logoImage = null;
  if (!file || !file.type.startsWith("image/")) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      logoImage = img;
      resolve();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not load that image."));
    };
    img.src = url;
  });
}

const app = document.querySelector<HTMLDivElement>("#app")!;

app.innerHTML = `
<div class="layout">
  <header class="no-print">
    <h1>qr.jo3.dev</h1>
    <p>Links, Wi‑Fi, text, vCard, and phone/email shortcuts — with colors, error correction, and optional logo.</p>
  </header>
  <div class="grid">
    <div class="col-stack">
      <div class="panel">
        <h2>Content</h2>
        <div class="field">
          <span class="label-like" style="display:block;margin-bottom:0.35rem;font-size:0.8rem;font-weight:500;color:var(--muted)">Type</span>
          <div class="segmented compact" role="group" aria-label="QR content type">
            <input type="radio" name="mode" id="mode-link" value="link" checked />
            <label class="option" for="mode-link">Link</label>
            <input type="radio" name="mode" id="mode-text" value="text" />
            <label class="option" for="mode-text">Text</label>
            <input type="radio" name="mode" id="mode-vcard" value="vcard" />
            <label class="option" for="mode-vcard">vCard</label>
            <input type="radio" name="mode" id="mode-wifi" value="wifi" />
            <label class="option" for="mode-wifi">Wi‑Fi</label>
            <input type="radio" name="mode" id="mode-shortcut" value="shortcut" />
            <label class="option" for="mode-shortcut">Call / SMS / Email</label>
          </div>
        </div>
        <div id="block-link" class="field">
          <label for="input-link">URL</label>
          <input type="url" id="input-link" value="https://example.com" placeholder="https://example.com" autocomplete="url" />
        </div>
        <div id="block-text" class="field hidden">
          <label for="input-text">Text</label>
          <textarea id="input-text" placeholder="Any text (UTF-8)"></textarea>
        </div>
        <div id="block-wifi" class="hidden">
          <div class="field">
            <label for="wifi-ssid">Network name (SSID)</label>
            <input type="text" id="wifi-ssid" autocomplete="off" spellcheck="false" placeholder="Guest WiFi" />
          </div>
          <div class="field">
            <span class="label-like" style="display:block;margin-bottom:0.35rem;font-size:0.8rem;font-weight:500;color:var(--muted)">Network type</span>
            <div class="segmented compact" role="group" aria-label="Wi‑Fi network type">
              <input type="radio" name="wifi-net" id="wifi-net-personal" value="personal" checked />
              <label class="option" for="wifi-net-personal">Personal (PSK)</label>
              <input type="radio" name="wifi-net" id="wifi-net-enterprise" value="enterprise" />
              <label class="option" for="wifi-net-enterprise">Enterprise (802.1X)</label>
            </div>
          </div>
          <div id="block-wifi-personal">
            <div class="field">
              <label for="wifi-security">Security</label>
              <select id="wifi-security">
                <option value="nopass">Open (no password)</option>
                <option value="WEP">WEP</option>
                <option value="WPA" selected>WPA / WPA2</option>
                <option value="SAE">WPA3 (SAE)</option>
              </select>
            </div>
            <div class="field">
              <label for="wifi-password">Password</label>
              <input type="password" id="wifi-password" autocomplete="off" spellcheck="false" />
            </div>
          </div>
          <div id="block-wifi-enterprise" class="hidden">
            <div class="field">
              <label for="wifi-eap-wpa">Enterprise WPA</label>
              <select id="wifi-eap-wpa">
                <option value="WPA2-EAP" selected>WPA2‑EAP</option>
                <option value="WPA3-EAP">WPA3‑EAP</option>
              </select>
            </div>
            <div class="field">
              <label for="wifi-eap-method">EAP method</label>
              <select id="wifi-eap-method">
                <option value="PEAP" selected>PEAP</option>
                <option value="TTLS">TTLS</option>
                <option value="PWD">PWD (EAP‑PWD)</option>
              </select>
            </div>
            <div class="field">
              <label for="wifi-eap-identity">Identity (username)</label>
              <input type="text" id="wifi-eap-identity" autocomplete="username" spellcheck="false" placeholder="user@company.com" />
            </div>
            <div class="field">
              <label for="wifi-eap-password">Password</label>
              <input type="password" id="wifi-eap-password" autocomplete="current-password" spellcheck="false" />
            </div>
            <div class="field" id="field-wifi-eap-phase2">
              <label for="wifi-eap-phase2">Phase 2 (inner auth)</label>
              <select id="wifi-eap-phase2">
                <option value="None">None</option>
                <option value="MSCHAPV2" selected>MSCHAPV2</option>
                <option value="GTC">GTC</option>
                <option value="PAP">PAP</option>
              </select>
            </div>
            <div class="field">
              <label for="wifi-eap-anon">Anonymous identity (optional)</label>
              <input type="text" id="wifi-eap-anon" autocomplete="off" spellcheck="false" placeholder="anonymous@realm" />
            </div>
            <p class="hint warn">802.1X QR support varies by phone/OS. Confirm with your IT network settings.</p>
          </div>
          <div class="field field-checkbox">
            <input type="checkbox" id="wifi-hidden" />
            <label for="wifi-hidden">Hidden network</label>
          </div>
          <p class="hint">Personal: <code style="font-family:var(--mono);font-size:0.8em">WIFI:T:WPA;S:…;P:…;;</code> · Enterprise: <code style="font-family:var(--mono);font-size:0.8em">WIFI:T:WPA2-EAP;…</code></p>
        </div>
        <div id="block-shortcut" class="hidden">
          <div class="field">
            <span class="label-like" style="display:block;margin-bottom:0.35rem;font-size:0.8rem;font-weight:500;color:var(--muted)">Shortcut</span>
            <div class="segmented compact" role="group" aria-label="Shortcut type">
              <input type="radio" name="shortcut" id="shortcut-tel" value="tel" checked />
              <label class="option" for="shortcut-tel">Call</label>
              <input type="radio" name="shortcut" id="shortcut-sms" value="sms" />
              <label class="option" for="shortcut-sms">SMS</label>
              <input type="radio" name="shortcut" id="shortcut-mailto" value="mailto" />
              <label class="option" for="shortcut-mailto">Email</label>
            </div>
          </div>
          <div id="block-shortcut-phone" class="field">
            <label for="shortcut-phone">Phone number</label>
            <input type="tel" id="shortcut-phone" placeholder="+1 555 123 4567" autocomplete="tel" />
          </div>
          <div id="block-shortcut-sms" class="field hidden">
            <div class="field">
              <label for="shortcut-sms-mode">SMS link format</label>
              <select id="shortcut-sms-mode">
                <option value="sms-query" selected>sms:…?body= (common default)</option>
                <option value="sms-amp">sms:…&amp;body= (some iOS)</option>
                <option value="smsto">smsto:… (Android Messages)</option>
              </select>
              <p class="hint">Different OS builds parse <code style="font-family:var(--mono);font-size:0.8em">sms:</code> vs <code style="font-family:var(--mono);font-size:0.8em">smsto:</code> differently; try another if the wrong app opens.</p>
            </div>
            <label for="shortcut-sms-body">Message (optional)</label>
            <textarea id="shortcut-sms-body" rows="2" placeholder="Running late…"></textarea>
          </div>
          <div id="block-shortcut-mailto" class="vcard-fields hidden">
            <div class="field">
              <label for="shortcut-email">Email</label>
              <input type="email" id="shortcut-email" placeholder="you@example.com" autocomplete="email" />
            </div>
            <div class="field">
              <label for="shortcut-mail-subject">Subject (optional)</label>
              <input type="text" id="shortcut-mail-subject" />
            </div>
            <div class="field">
              <label for="shortcut-mail-body">Body (optional)</label>
              <textarea id="shortcut-mail-body" rows="3"></textarea>
            </div>
          </div>
        </div>
        <div id="block-vcard" class="vcard-fields hidden">
          <div class="row-2">
            <div class="field">
              <label for="vcard-first">First name</label>
              <input type="text" id="vcard-first" placeholder="Alex" autocomplete="given-name" />
            </div>
            <div class="field">
              <label for="vcard-last">Last name</label>
              <input type="text" id="vcard-last" placeholder="Doe" autocomplete="family-name" />
            </div>
          </div>
          <div class="row-3">
            <div class="field">
              <label for="vcard-prefix">Prefix</label>
              <input type="text" id="vcard-prefix" placeholder="Dr." autocomplete="honorific-prefix" />
            </div>
            <div class="field">
              <label for="vcard-middle">Middle name</label>
              <input type="text" id="vcard-middle" autocomplete="additional-name" />
            </div>
            <div class="field">
              <label for="vcard-suffix">Suffix</label>
              <input type="text" id="vcard-suffix" placeholder="Jr." autocomplete="honorific-suffix" />
            </div>
          </div>
          <div class="row-2">
            <div class="field">
              <label for="vcard-org">Organization</label>
              <input type="text" id="vcard-org" autocomplete="organization" />
            </div>
            <div class="field">
              <label for="vcard-title">Title</label>
              <input type="text" id="vcard-title" autocomplete="organization-title" />
            </div>
          </div>
          <div class="row-2">
            <div class="field">
              <label for="vcard-phone">Phone</label>
              <input type="tel" id="vcard-phone" autocomplete="tel" />
            </div>
            <div class="field">
              <label for="vcard-email">Email</label>
              <input type="email" id="vcard-email" autocomplete="email" />
            </div>
          </div>
          <div class="field">
            <label for="vcard-url">Website</label>
            <input type="url" id="vcard-url" placeholder="https://" autocomplete="url" />
          </div>
          <div class="field">
            <label for="vcard-note">Note</label>
            <textarea id="vcard-note" rows="2" placeholder="Optional"></textarea>
          </div>
        </div>
      </div>
      <div class="panel no-print">
        <h2>Bulk (ZIP)</h2>
        <div class="field">
          <label for="bulk-input">One payload per line</label>
          <textarea id="bulk-input" class="bulk-area" spellcheck="false" placeholder="https://a.example&#10;https://b.example&#10;Or CSV with header row: content,note"></textarea>
          <p class="hint">Up to 200 lines. Uses the same colors, size, border, and logo as the preview.</p>
        </div>
        <button type="button" class="btn" id="btn-bulk-zip">Download ZIP of PNGs</button>
      </div>
      <div class="panel">
        <h2>Appearance</h2>
        <div class="field">
          <label for="output-size">Output size (px)</label>
          <input type="range" id="output-size" min="180" max="1024" value="320" step="4" />
          <div class="hint"><span id="output-size-val">320</span> px — total width and height of the image.</div>
        </div>
        <div class="field">
          <label for="border-modules">Border (quiet zone)</label>
          <input type="range" id="border-modules" min="0" max="8" value="2" step="1" />
          <div class="hint"><span id="border-modules-val">2</span> modules — margin around the QR pattern.</div>
        </div>
        <div class="field">
          <label for="ec-level">Error correction</label>
          <select id="ec-level">
            <option value="L">L — ~7% (smallest QR)</option>
            <option value="M">M — ~15%</option>
            <option value="Q">Q — ~25%</option>
            <option value="H" selected>H — ~30% (best for logos)</option>
          </select>
          <p id="ec-logo-hint" class="hint warn hidden">A logo is set: using H correction is strongly recommended.</p>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="color-dark">Fill (modules)</label>
            <input type="color" id="color-dark" value="#000000" />
          </div>
          <div class="field">
            <label for="color-light">Background</label>
            <input type="color" id="color-light" value="#ffffff" />
          </div>
        </div>
        <p id="contrast-hint" class="hint hidden" role="status"></p>
        <div class="field">
          <label for="logo-coverage">Logo size (center)</label>
          <input type="range" id="logo-coverage" min="10" max="40" value="24" step="1" />
          <div class="hint"><span id="logo-coverage-val">24</span>% of the QR — larger needs higher error correction.</div>
        </div>
        <div class="field">
          <label for="logo-input">Logo (optional)</label>
          <div class="file-row">
            <input type="file" id="logo-input" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" />
            <button type="button" class="btn secondary" id="logo-clear">Clear</button>
          </div>
          <p class="hint">Centered on the QR. Use PNG/SVG with transparency for best results.</p>
        </div>
      </div>
    </div>
    <div class="panel preview-panel">
      <h2 class="no-print">Preview</h2>
      <div class="preview-box">
        <div id="error-banner" class="error-banner hidden" role="alert"></div>
        <div class="field no-print" style="margin-bottom:0;width:100%">
          <label for="pdf-title">PDF / print title</label>
          <input type="text" id="pdf-title" placeholder="e.g. Guest Wi‑Fi — scan to join" autocomplete="off" />
        </div>
        <div class="canvas-wrap">
          <canvas id="qr-canvas" width="320" height="320" aria-label="QR code preview"></canvas>
        </div>
        <div class="actions no-print">
          <button type="button" class="btn secondary" id="btn-copy">Copy payload</button>
          <button type="button" class="btn secondary" id="btn-print">Print QR</button>
          <button type="button" class="btn" id="btn-png">Download PNG</button>
          <button type="button" class="btn secondary" id="btn-svg">Download SVG</button>
          <button type="button" class="btn" id="btn-pdf">Download PDF</button>
        </div>
        <p id="svg-hint" class="hint hidden">SVG export is disabled while a logo is set (raster only).</p>
      </div>
    </div>
  </div>
  <footer class="note no-print">
    <p>QR codes are generated in your browser. Your content is not sent to a server. Appearance settings are saved in this browser.</p>
    <p class="footer-copy">© <a href="https://jo3.dev" rel="noopener noreferrer" target="_blank">jo3.dev</a></p>
  </footer>
</div>
`;

const root = app.querySelector<HTMLElement>(".layout")!;
const canvas = root.querySelector<HTMLCanvasElement>("#qr-canvas")!;
const errorBanner = root.querySelector<HTMLDivElement>("#error-banner")!;
const blockLink = root.querySelector<HTMLDivElement>("#block-link")!;
const blockText = root.querySelector<HTMLDivElement>("#block-text")!;
const blockVcard = root.querySelector<HTMLDivElement>("#block-vcard")!;
const blockWifi = root.querySelector<HTMLDivElement>("#block-wifi")!;
const blockWifiPersonal = root.querySelector<HTMLDivElement>("#block-wifi-personal")!;
const blockWifiEnterprise = root.querySelector<HTMLDivElement>("#block-wifi-enterprise")!;
const fieldWifiEapPhase2 = root.querySelector<HTMLDivElement>("#field-wifi-eap-phase2")!;
const blockShortcut = root.querySelector<HTMLDivElement>("#block-shortcut")!;
const blockShortcutPhone = root.querySelector<HTMLDivElement>("#block-shortcut-phone")!;
const blockShortcutSms = root.querySelector<HTMLDivElement>("#block-shortcut-sms")!;
const blockShortcutMailto = root.querySelector<HTMLDivElement>("#block-shortcut-mailto")!;
const wifiSecurity = root.querySelector<HTMLSelectElement>("#wifi-security")!;
const wifiPassword = root.querySelector<HTMLInputElement>("#wifi-password")!;
const bulkInput = root.querySelector<HTMLTextAreaElement>("#bulk-input")!;
const outputSize = root.querySelector<HTMLInputElement>("#output-size")!;
const outputSizeVal = root.querySelector<HTMLSpanElement>("#output-size-val")!;
const borderModules = root.querySelector<HTMLInputElement>("#border-modules")!;
const borderModulesVal = root.querySelector<HTMLSpanElement>("#border-modules-val")!;
const ecLevel = root.querySelector<HTMLSelectElement>("#ec-level")!;
const ecLogoHint = root.querySelector<HTMLParagraphElement>("#ec-logo-hint")!;
const colorDark = root.querySelector<HTMLInputElement>("#color-dark")!;
const colorLight = root.querySelector<HTMLInputElement>("#color-light")!;
const contrastHint = root.querySelector<HTMLParagraphElement>("#contrast-hint")!;
const logoCoverage = root.querySelector<HTMLInputElement>("#logo-coverage")!;
const logoCoverageVal = root.querySelector<HTMLSpanElement>("#logo-coverage-val")!;
const logoInput = root.querySelector<HTMLInputElement>("#logo-input")!;
const logoClear = root.querySelector<HTMLButtonElement>("#logo-clear")!;
const btnCopy = root.querySelector<HTMLButtonElement>("#btn-copy")!;
const btnPrint = root.querySelector<HTMLButtonElement>("#btn-print")!;
const btnPng = root.querySelector<HTMLButtonElement>("#btn-png")!;
const btnSvg = root.querySelector<HTMLButtonElement>("#btn-svg")!;
const btnBulkZip = root.querySelector<HTMLButtonElement>("#btn-bulk-zip")!;
const btnPdf = root.querySelector<HTMLButtonElement>("#btn-pdf")!;
const pdfTitle = root.querySelector<HTMLInputElement>("#pdf-title")!;
const shortcutSmsMode = root.querySelector<HTMLSelectElement>("#shortcut-sms-mode")!;
const svgHint = root.querySelector<HTMLParagraphElement>("#svg-hint")!;

function setError(message: string | null): void {
  if (message) {
    errorBanner.textContent = message;
    errorBanner.classList.remove("hidden");
  } else {
    errorBanner.textContent = "";
    errorBanner.classList.add("hidden");
  }
}

function syncWifiPasswordState(): void {
  const net =
    root.querySelector<HTMLInputElement>('input[name="wifi-net"]:checked')?.value ?? "personal";
  if (net !== "personal") return;
  const nopass = wifiSecurity.value === "nopass";
  wifiPassword.disabled = nopass;
}

function syncWifiNetBlocks(): void {
  const net =
    root.querySelector<HTMLInputElement>('input[name="wifi-net"]:checked')?.value ?? "personal";
  const enterprise = net === "enterprise";
  blockWifiPersonal.classList.toggle("hidden", enterprise);
  blockWifiEnterprise.classList.toggle("hidden", !enterprise);
  syncWifiPasswordState();
  syncWifiEapPhase2();
}

function syncWifiEapPhase2(): void {
  const method = root.querySelector<HTMLSelectElement>("#wifi-eap-method")?.value ?? "PEAP";
  const isPwd = method === "PWD";
  fieldWifiEapPhase2.classList.toggle("hidden", isPwd);
  if (isPwd) {
    const sel = root.querySelector<HTMLSelectElement>("#wifi-eap-phase2");
    if (sel) sel.value = "None";
  }
}

function syncShortcutBlocks(): void {
  const k = getShortcutKind(root);
  blockShortcutPhone.classList.toggle("hidden", k !== "tel" && k !== "sms");
  blockShortcutSms.classList.toggle("hidden", k !== "sms");
  blockShortcutMailto.classList.toggle("hidden", k !== "mailto");
}

function syncModeBlocks(): void {
  const mode = getMode(root);
  blockLink.classList.toggle("hidden", mode !== "link");
  blockText.classList.toggle("hidden", mode !== "text");
  blockVcard.classList.toggle("hidden", mode !== "vcard");
  blockWifi.classList.toggle("hidden", mode !== "wifi");
  blockShortcut.classList.toggle("hidden", mode !== "shortcut");
  if (mode === "shortcut") syncShortcutBlocks();
  if (mode === "wifi") syncWifiNetBlocks();
}

function updateContrastHint(): void {
  const r = contrastRatio(colorDark.value, colorLight.value);
  if (r === null) {
    contrastHint.classList.add("hidden");
    return;
  }
  contrastHint.classList.remove("hidden");
  contrastHint.classList.remove("warn", "ok");
  const rounded = Math.round(r * 10) / 10;
  if (r < 3) {
    contrastHint.classList.add("warn");
    contrastHint.textContent = `Contrast ${rounded}:1 — low. Cameras may struggle; use darker fill and lighter background (or vice versa).`;
  } else if (r < 4.5) {
    contrastHint.textContent = `Contrast ${rounded}:1 — OK for QR; higher is better in bright light.`;
  } else {
    contrastHint.classList.add("ok");
    contrastHint.textContent = `Contrast ${rounded}:1 — strong for scanning.`;
  }
}

function updateEcHints(): void {
  const hasLogo = logoImage !== null;
  ecLogoHint.classList.toggle("hidden", !hasLogo || ecLevel.value === "H");
  const svgDisabled = hasLogo;
  btnSvg.disabled = svgDisabled;
  svgHint.classList.toggle("hidden", !svgDisabled);
}

function getLogoCoverageRatio(): number {
  return Number(logoCoverage.value) / 100;
}

let renderToken = 0;

async function renderQr(): Promise<void> {
  const my = ++renderToken;
  setError(null);

  let payload: string;
  try {
    payload = getPayload(getMode(root), root);
  } catch (e) {
    setError(e instanceof Error ? e.message : "Invalid input.");
    return;
  }

  const width = Number(outputSize.value);
  const margin = Number(borderModules.value);
  if (logoImage) ecLevel.value = "H";
  const errorCorrectionLevel = ecLevel.value as "L" | "M" | "Q" | "H";

  const opts: QRCodeRenderersOptions = {
    width,
    margin,
    errorCorrectionLevel,
    color: {
      dark: colorDark.value,
      light: colorLight.value,
    },
  };

  try {
    await QRCode.toCanvas(canvas, payload, opts);
  } catch (e) {
    setError(e instanceof Error ? e.message : "Could not build QR code.");
    return;
  }

  if (my !== renderToken) return;

  if (logoImage) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Canvas is unavailable.");
      return;
    }
    drawLogoCenter(ctx, canvas, logoImage, getLogoCoverageRatio());
  }

  updateEcHints();
  updateContrastHint();
}

function debounce(fn: () => void, ms: number): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  return () => {
    if (t) clearTimeout(t);
    t = setTimeout(fn, ms);
  };
}

const scheduleRender = debounce(() => {
  void renderQr();
}, 120);

const persistSettings = debounce(() => {
  saveSettings({
    outputSize: Number(outputSize.value),
    borderModules: Number(borderModules.value),
    ecLevel: ecLevel.value,
    colorDark: colorDark.value,
    colorLight: colorLight.value,
    logoCoverage: Number(logoCoverage.value),
    pdfTitle: pdfTitle.value,
    smsLinkMode: shortcutSmsMode.value,
  });
}, 400);

function applyStoredSettings(): void {
  const s = loadSettings();
  outputSize.value = String(s.outputSize);
  outputSizeVal.textContent = String(s.outputSize);
  borderModules.value = String(s.borderModules);
  borderModulesVal.textContent = String(s.borderModules);
  ecLevel.value = s.ecLevel;
  colorDark.value = s.colorDark;
  colorLight.value = s.colorLight;
  logoCoverage.value = String(s.logoCoverage);
  logoCoverageVal.textContent = String(s.logoCoverage);
  pdfTitle.value = s.pdfTitle;
  if (s.smsLinkMode === "sms-query" || s.smsLinkMode === "sms-amp" || s.smsLinkMode === "smsto") {
    shortcutSmsMode.value = s.smsLinkMode;
  }
}

root.addEventListener("change", (e) => {
  const t = e.target as HTMLElement;
  if (t.getAttribute("name") === "mode") {
    syncModeBlocks();
  }
  if (t.getAttribute("name") === "shortcut") {
    syncShortcutBlocks();
  }
  if (t.id === "wifi-security") {
    syncWifiPasswordState();
  }
  if (t.getAttribute("name") === "wifi-net") {
    syncWifiNetBlocks();
  }
  if (t.id === "wifi-eap-method") {
    syncWifiEapPhase2();
  }
  scheduleRender();
  persistSettings();
});

root.addEventListener("input", () => {
  scheduleRender();
  persistSettings();
});

logoInput.addEventListener("change", () => {
  const f = logoInput.files?.[0] ?? null;
  void loadLogoFromFile(f)
    .then(() => {
      if (logoImage) ecLevel.value = "H";
      updateEcHints();
      void renderQr();
    })
    .catch((e: unknown) => {
      setError(e instanceof Error ? e.message : "Logo failed to load.");
      logoInput.value = "";
      logoImage = null;
      updateEcHints();
      void renderQr();
    });
});

logoClear.addEventListener("click", () => {
  logoInput.value = "";
  logoImage = null;
  updateEcHints();
  void renderQr();
});

outputSize.addEventListener("input", () => {
  outputSizeVal.textContent = outputSize.value;
});

borderModules.addEventListener("input", () => {
  borderModulesVal.textContent = borderModules.value;
});

logoCoverage.addEventListener("input", () => {
  logoCoverageVal.textContent = logoCoverage.value;
});

btnCopy.addEventListener("click", async () => {
  try {
    const payload = getPayload(getMode(root), root);
    await navigator.clipboard.writeText(payload);
    const prev = btnCopy.textContent;
    btnCopy.textContent = "Copied!";
    setTimeout(() => {
      btnCopy.textContent = prev;
    }, 1600);
    setError(null);
  } catch (e) {
    setError(e instanceof Error ? e.message : "Could not copy.");
  }
});

btnPrint.addEventListener("click", () => {
  window.print();
});

btnPng.addEventListener("click", () => {
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = "qr-code.png";
  a.click();
});

btnPdf.addEventListener("click", () => {
  try {
    getPayload(getMode(root), root);
  } catch (e) {
    setError(e instanceof Error ? e.message : "Invalid input.");
    return;
  }
  setError(null);
  void import("./pdf").then(({ downloadQrPdf }) => {
    downloadQrPdf(pdfTitle.value, canvas);
  });
});

btnSvg.addEventListener("click", async () => {
  if (logoImage) return;
  let payload: string;
  try {
    payload = getPayload(getMode(root), root);
  } catch (e) {
    setError(e instanceof Error ? e.message : "Invalid input.");
    return;
  }
  const width = Number(outputSize.value);
  const margin = Number(borderModules.value);
  const errorCorrectionLevel = ecLevel.value as "L" | "M" | "Q" | "H";
  try {
    const svg = await QRCode.toString(payload, {
      type: "svg",
      width,
      margin,
      errorCorrectionLevel,
      color: {
        dark: colorDark.value,
        light: colorLight.value,
      },
    });
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qr-code.svg";
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    setError(e instanceof Error ? e.message : "Could not export SVG.");
  }
});

btnBulkZip.addEventListener("click", () => {
  void (async () => {
    const payloads = parseBulkInput(bulkInput.value);
    if (payloads.length === 0) {
      setError("Add at least one non-empty line or CSV row.");
      return;
    }
    if (payloads.length > 200) {
      setError("Maximum 200 codes per batch.");
      return;
    }
    setError(null);
    btnBulkZip.disabled = true;
    try {
      const zip = new JSZip();
      const width = Number(outputSize.value);
      const margin = Number(borderModules.value);
      if (logoImage) ecLevel.value = "H";
      const errorCorrectionLevel = ecLevel.value as "L" | "M" | "Q" | "H";
      const opts: QRCodeRenderersOptions = {
        width,
        margin,
        errorCorrectionLevel,
        color: {
          dark: colorDark.value,
          light: colorLight.value,
        },
      };
      const cov = getLogoCoverageRatio();

      for (let i = 0; i < payloads.length; i++) {
        const c = document.createElement("canvas");
        await QRCode.toCanvas(c, payloads[i], opts);
        if (logoImage) {
          const ctx = c.getContext("2d");
          if (ctx) drawLogoCenter(ctx, c, logoImage, cov);
        }
        const dataUrl = c.toDataURL("image/png");
        const base64 = dataUrl.split(",")[1];
        if (!base64) throw new Error("PNG encoding failed.");
        zip.file(`qr-${String(i + 1).padStart(3, "0")}.png`, base64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "qr-codes.zip";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Batch export failed.");
    } finally {
      btnBulkZip.disabled = false;
    }
  })();
});

applyStoredSettings();
syncModeBlocks();
syncShortcutBlocks();
syncWifiNetBlocks();
outputSizeVal.textContent = outputSize.value;
borderModulesVal.textContent = borderModules.value;
logoCoverageVal.textContent = logoCoverage.value;
updateEcHints();
updateContrastHint();
void renderQr();
