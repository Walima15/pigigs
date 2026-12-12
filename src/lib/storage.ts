import { promises as fs } from "fs";
import path from "path";

/**
 * Persistence backend for the PiGigs state document.
 *
 * - On Netlify (NETLIFY=true or NETLIFY_BLOBS_CONTEXT present) the state is kept
 *   in Netlify Blobs (store "pigigs-data", strong consistency) so it survives
 *   cold starts and redeploys. Free tier, zero config when deployed on Netlify.
 * - Everywhere else (local dev, tests, next start) it falls back to a JSON file
 *   on the local filesystem (PIGIGS_DATA_DIR, default /tmp/pigigs-data).
 */

export const BLOB_STORE_NAME = "pigigs-data";
export const STATE_KEY = "state.json";

export interface StorageBackend {
  readonly kind: "netlify-blobs" | "filesystem";
  /** Returns the stored JSON text, or null when nothing has been stored yet. */
  read(): Promise<string | null>;
  write(json: string): Promise<void>;
}

export function isNetlifyEnvironment(env: Record<string, string | undefined> = process.env): boolean {
  if (env.PIGIGS_FORCE_FS === "true") return false;
  return env.NETLIFY === "true" || Boolean(env.NETLIFY_BLOBS_CONTEXT);
}

function fileBackend(): StorageBackend {
  const dir = process.env.PIGIGS_DATA_DIR || path.join("/tmp", "pigigs-data");
  const file = path.join(dir, "state.json");
  return {
    kind: "filesystem",
    async read() {
      try {
        return await fs.readFile(file, "utf8");
      } catch {
        return null;
      }
    },
    async write(json) {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(file, json, "utf8");
    },
  };
}

async function blobsBackend(): Promise<StorageBackend> {
  const { getStore } = await import("@netlify/blobs");
  const store = getStore({ name: BLOB_STORE_NAME, consistency: "strong" });
  return {
    kind: "netlify-blobs",
    async read() {
      const value = await store.get(STATE_KEY, { type: "text" });
      return value ?? null;
    },
    async write(json) {
      await store.set(STATE_KEY, json);
    },
  };
}

let warned = false;

/** Picks the backend on every call so env changes (tests) take effect. */
export async function getBackend(): Promise<StorageBackend> {
  if (isNetlifyEnvironment()) {
    try {
      return await blobsBackend();
    } catch (err) {
      if (!warned) {
        warned = true;
        console.warn(
          "[pigigs] Netlify Blobs unavailable, falling back to filesystem storage:",
          err instanceof Error ? err.message : String(err),
        );
      }
    }
  }
  return fileBackend();
}
