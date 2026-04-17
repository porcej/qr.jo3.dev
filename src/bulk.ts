/** One payload per line, or CSV with a header row containing "content" or "url". */
export function parseBulkInput(text: string): string[] {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const head = lines[0].toLowerCase();
  const skipHeader =
    head.includes("content") || head.includes("payload") || head === "url" || head.startsWith("url,");

  const body = skipHeader ? lines.slice(1) : lines;

  return body
    .map((line) => {
      if (line.startsWith('"')) {
        const m = /^"((?:[^"]|"")*)"/.exec(line);
        if (m) return m[1].replace(/""/g, '"');
      }
      const comma = line.indexOf(",");
      if (comma >= 0) {
        const first = line.slice(0, comma).trim().replace(/^"|"$/g, "");
        return first;
      }
      return line;
    })
    .filter((s) => s.length > 0);
}
