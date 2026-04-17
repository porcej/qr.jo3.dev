const KEY = "qr-jo3-dev:v1";
const LEGACY_KEY = "qr-studio:v1";

export type StoredSettings = {
  outputSize: number;
  borderModules: number;
  ecLevel: string;
  colorDark: string;
  colorLight: string;
  logoCoverage: number;
  pdfTitle: string;
  smsLinkMode: string;
};

const defaults: StoredSettings = {
  outputSize: 320,
  borderModules: 2,
  ecLevel: "H",
  colorDark: "#000000",
  colorLight: "#ffffff",
  logoCoverage: 24,
  pdfTitle: "",
  smsLinkMode: "sms-query",
};

export function loadSettings(): StoredSettings {
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_KEY);
      if (raw) {
        try {
          localStorage.setItem(KEY, raw);
        } catch {
          /* ignore */
        }
      }
    }
    if (!raw) return { ...defaults };
    const o = JSON.parse(raw) as Partial<StoredSettings>;
    return {
      outputSize: typeof o.outputSize === "number" ? o.outputSize : defaults.outputSize,
      borderModules: typeof o.borderModules === "number" ? o.borderModules : defaults.borderModules,
      ecLevel: typeof o.ecLevel === "string" ? o.ecLevel : defaults.ecLevel,
      colorDark: typeof o.colorDark === "string" ? o.colorDark : defaults.colorDark,
      colorLight: typeof o.colorLight === "string" ? o.colorLight : defaults.colorLight,
      logoCoverage: typeof o.logoCoverage === "number" ? o.logoCoverage : defaults.logoCoverage,
      pdfTitle: typeof o.pdfTitle === "string" ? o.pdfTitle : defaults.pdfTitle,
      smsLinkMode: typeof o.smsLinkMode === "string" ? o.smsLinkMode : defaults.smsLinkMode,
    };
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(partial: Partial<StoredSettings>): void {
  try {
    const cur = loadSettings();
    const next = { ...cur, ...partial };
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota / private mode */
  }
}
