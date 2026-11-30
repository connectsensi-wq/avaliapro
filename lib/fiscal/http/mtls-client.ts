import https from "https";
import { URL } from "url";

export interface MtlsCredentials {
  certPem: string;
  keyPem: string;
  caChainPem?: string[];
}

export interface FiscalHttpRequest {
  method: "GET" | "POST" | "HEAD";
  url: string;
  body?: unknown;
  headers?: Record<string, string>;
  credentials?: MtlsCredentials;
  timeoutMs?: number;
}

export interface FiscalHttpResponse<T = unknown> {
  status: number;
  ok: boolean;
  data: T | null;
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
}

export async function fiscalHttpsRequest<T = unknown>(
  req: FiscalHttpRequest
): Promise<FiscalHttpResponse<T>> {
  const target = new URL(req.url);
  const payload =
    req.body !== undefined && req.method !== "GET" && req.method !== "HEAD"
      ? typeof req.body === "string"
        ? req.body
        : JSON.stringify(req.body)
      : undefined;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(payload !== undefined
      ? {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": String(Buffer.byteLength(payload, "utf8")),
        }
      : {}),
    ...req.headers,
  };

  const options: https.RequestOptions = {
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port ? Number(target.port) : 443,
    path: `${target.pathname}${target.search}`,
    method: req.method,
    headers,
    minVersion: "TLSv1.2",
    timeout: req.timeoutMs ?? 30_000,
    ...(req.credentials
      ? {
          cert:
            req.credentials.caChainPem && req.credentials.caChainPem.length > 0
              ? [req.credentials.certPem, ...req.credentials.caChainPem].join("\n")
              : req.credentials.certPem,
          key: req.credentials.keyPem,
        }
      : {}),
  };

  return new Promise<FiscalHttpResponse<T>>((resolve, reject) => {
    const request = https.request(options, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        const rawBody = Buffer.concat(chunks).toString("utf8");
        const status = res.statusCode ?? 0;
        let data: T | null = null;
        if (rawBody.trim()) {
          try {
            data = JSON.parse(rawBody) as T;
          } catch {
            data = null;
          }
        }
        resolve({
          status,
          ok: status >= 200 && status < 300,
          data,
          rawBody,
          headers: res.headers,
        });
      });
    });

    request.on("timeout", () => {
      request.destroy(new Error(`Timeout na requisicao HTTPS para ${req.url}`));
    });

    request.on("error", (err) => reject(err));

    if (payload !== undefined) {
      request.write(payload);
    }
    request.end();
  });
}
