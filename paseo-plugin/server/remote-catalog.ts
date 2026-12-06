import { AgentProfileCatalogSchema } from "../shared/profiles.ts";
import { REMOTE_CATALOG_URL } from "../shared/remote-catalog-rpc.ts";
import type { RpcOutput } from "@getpaseo/plugin";
import type { fetchRemoteCatalogRpc } from "../shared/remote-catalog-rpc.ts";

const MAX_CATALOG_BYTES = 128 * 1024;
const FETCH_TIMEOUT_MS = 10_000;

export type RemoteCatalogResult = RpcOutput<typeof fetchRemoteCatalogRpc>;

async function readBoundedText(response: Response): Promise<string> {
  if (!response.body) {
    throw new Error("Empty response body");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_CATALOG_BYTES) {
        await reader.cancel();
        throw new Error(`Catalog exceeds ${MAX_CATALOG_BYTES} bytes limit`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(combined);
}

export async function fetchRemoteCatalog(
  fetchImpl: typeof fetch = fetch,
  url: string = REMOTE_CATALOG_URL,
): Promise<RemoteCatalogResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `GitHub returned HTTP ${response.status}`,
      };
    }

    const text = await readBoundedText(response);
    const parsed = AgentProfileCatalogSchema.parse(JSON.parse(text));

    return {
      ok: true,
      profiles: parsed.agentProfiles,
      fetchedAt: Date.now(),
      sourceUrl: url,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: message || "Failed to fetch remote profile catalog",
    };
  } finally {
    clearTimeout(timer);
  }
}
