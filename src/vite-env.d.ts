/// <reference types="vite/client" />

declare module "jszip" {
  export default class JSZip {
    file(
      name: string,
      data: string | Uint8Array | ArrayBuffer | number[],
      options?: { base64?: boolean; binary?: boolean }
    ): this;
    generateAsync(options: { type: "blob" }): Promise<Blob>;
  }
}
