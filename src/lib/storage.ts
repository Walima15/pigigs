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
 *
 * Reliability design (fix for the /api/gigs 30s hang seen on Netlify):
 *  1. Blobs is called with the UNPATCHED global fetch. Next.js patches
 *     globalThis.fetch inside route handlers (data cache / request dedupe) and the
 *     Netlify Next.js runtime itself works around this by stashing the original
 *     fetch under Symbol.for("nf-not-patched-fetch"). The Blobs client otherwise
 *     captures the patched fetch and its requests never settle.
 *  2. Every Blobs call has a hard deadline (BLOBS_TIMEOUT_MS) enforced with an
 *     AbortController, so a stalled request can never hold a route for 30s, and
 *     the client's built-in retry chain (5 x 5s) is cut short.
 *  3. After a failure a circuit breaker routes traffic to a local fallback
 *     (in-memory last-known state + /tmp file) for BLOBS_COOLDOWN_MS, so the app
 *     stays fast and usable and automatically returns to Blobs afterwards.
 */

export const BLOB_STORE_NAME = "pigigs-data";
export const STATE_KEY = "state.json";

/** Hard deadline for any single Netlify Blobs read or write. */
export const BLOBS_TIMEOUT_MS = Number(process.env.PIGIGS_BLOBS_TIMEOUT_MS) || 3000;
/** After a Blobs failure, skip Blobs for this long and serve from the fallback. */
export const BLOBS_COOLDOWN_MS = Number(process.env.PIGIGS_BLOBS_COOLDOWN_MS) || 15000;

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

type FetchFn = typeof globalThis.fetch;

/**
 * The fetch implementation from before Next.js patched it. The Netlify Next.js
 * runtime exposes it under Symbol.for("nf-not-patched-fetch"); Next also keeps it
 * on fetch._nextOriginalFetch. next.internal=true opts out of Next's data cache
 * in case we still end up with the patched one.
 */
export function getUnpatchedFetch(): FetchFn {
  const g = globalThis as unknown as Record<symbol, FetchFn | undefined> & {
    fetch: FetchFn & { _nextOriginalFetch?: FetchFn };
  };
  const stashed = g[Symbol.for("nf-not-patched-fetch")];
  if (typeof stashed === "function") return stashed;
  const base = g.fetch._nextOriginalFetch ?? g.fetch;
  return ((input, init) =>
    base(input, { ...init, next: { internal: true } } as RequestInit)) as FetchFn;
}

function abortableFetch(signal: AbortSignal): FetchFn {
  const base = getUnpatchedFetch();
  return ((input, init) => {
    if (signal.aborted) return Promise.reject(new Error("Netlify Blobs request aborted (deadline)"));
    return base(input, { ...init, signal });
  }) as FetchFn;
}

/** Runs one Blobs operation with a hard deadline; aborts in-flight requests on expiry. */
async function withDeadline<T>(op: (fetchImpl: FetchFn) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`Netlify Blobs timed out after ${BLOBS_TIMEOUT_MS}ms`));
    }, BLOBS_TIMEOUT_MS);
  });
  const work = op(abortableFetch(controller.signal));
  work.catch(() => {}); // the loser of the race must never become an unhandled rejection
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

// ---- degraded-mode state (per warm function instance) -----------------------
let blobsDownUntil = 0;
let lastKnown: string | null = null;
let warnedAt = 0;

/** Test hook: forget circuit-breaker and last-known state. */
export function resetStorageRuntime(): void {
  blobsDownUntil = 0;
  lastKnown = null;
  warnedAt = 0;
}

function tripBreaker(err: unknown): void {
  blobsDownUntil = Date.now() + BLOBS_COOLDOWN_MS;
  if (Date.now() - warnedAt > BLOBS_COOLDOWN_MS) {
    warnedAt = Date.now();
    console.warn(
      "[pigigs] Netlify Blobs unavailable, serving from fallback storage for",
      BLOBS_COOLDOWN_MS,
      "ms:",
      err instanceof Error ? err.message : String(err),
    );
  }
}

async function getStoreWith(fetchImpl: FetchFn) {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: BLOB_STORE_NAME, consistency: "strong", fetch: fetchImpl });
}

function resilientBlobsBackend(): StorageBackend {
  const fallback = fileBackend();
  return {
    kind: "netlify-blobs",
    async read() {
      if (Date.now() >= blobsDownUntil) {
        try {
          const value = await withDeadline(async (f) => {
            const store = await getStoreWith(f);
            return (await store.get(STATE_KEY, { type: "text" })) ?? null;
          });
          if (value !== null) lastKnown = value;
          return value;
        } catch (err) {
          tripBreaker(err);
        }
      }
      return lastKnown ?? (await fallback.read());
    },
    async write(json) {
      lastKnown = json; // newest state always wins locally, even if Blobs is down
      if (Date.now() >= blobsDownUntil) {
        try {
          await withDeadline(async (f) => {
            const store = await getStoreWith(f);
            await store.set(STATE_KEY, json);
          });
          return;
        } catch (err) {
          tripBreaker(err);
        }
      }
      await fallback.write(json).catch(() => {}); // best effort; memory copy already holds it
    },
  };
}

/** Picks the backend on every call so env changes (tests) take effect. */
export async function getBackend(): Promise<StorageBackend> {
  if (isNetlifyEnvironment()) return resilientBlobsBackend();
  return fileBackend();
}
