export function serializeJsonLd(value: Record<string, unknown>): string {
  const slash = String.fromCharCode(92);
  return JSON.stringify(value)
    .replaceAll("<", slash + "u003c")
    .replaceAll(">", slash + "u003e")
    .replaceAll("&", slash + "u0026")
    .replaceAll(String.fromCharCode(0x2028), slash + "u2028")
    .replaceAll(String.fromCharCode(0x2029), slash + "u2029");
}
