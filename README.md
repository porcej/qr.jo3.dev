# qr.jo3.dev

This repository contains the **source code for [qr.jo3.dev](https://qr.jo3.dev)** — a browser-only QR code generator built with Vite and TypeScript. Deployed builds of this app are what visitors see at that URL.

Create codes for links, plain text, vCards, Wi‑Fi (personal PSK and WPA2/WPA3‑EAP enterprise), and phone/email shortcuts. Customize colors, quiet zone, error correction, optional center logo, and export PNG, SVG, PDF, or a ZIP of PNGs for bulk lines.

All encoding runs locally in the client; payloads are not sent to a server.

## Requirements

- [Node.js](https://nodejs.org/) 18+ (recommended: current LTS)

## Development

```bash
npm install
npm run dev
```

Open the URL Vite prints (typically `http://localhost:5173`).

## Production build

```bash
npm run build
```

Static output is written to `dist/`. Preview it locally:

```bash
npm run preview
```

## Deploying on Cloudflare Pages

This app is a static site after build. In the Cloudflare Pages project (for example, the one serving **qr.jo3.dev**):

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Root directory:** repository root (or the folder containing this `package.json`)

No Workers are required unless you add server-side features later.

## Features (summary)

| Area | Notes |
|------|--------|
| Content types | URL, text, vCard, Wi‑Fi (PSK + 802.1X), call / SMS / `mailto` |
| SMS links | Choose `sms:?body=`, `sms:&body=`, or `smsto:` for device quirks |
| Appearance | Size, border modules, error correction, fill/background, contrast hint |
| Logo | Optional image with adjustable center size (high EC recommended) |
| Export | PNG, SVG (no logo), PDF with title, print stylesheet, bulk ZIP |
| Storage | Appearance, PDF title, and SMS link preference saved in `localStorage` |

## License

See [LICENSE](LICENSE) in this repository.
