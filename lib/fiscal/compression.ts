import zlib from "zlib";

export function gzipToBase64(xml: string): string {
  const compressed = zlib.gzipSync(Buffer.from(xml, "utf8"));
  return compressed.toString("base64");
}

export function gunzipFromBase64(base64Payload: string): string {
  const compressed = Buffer.from(base64Payload, "base64");
  const decompressed = zlib.gunzipSync(compressed);
  return decompressed.toString("utf8");
}
