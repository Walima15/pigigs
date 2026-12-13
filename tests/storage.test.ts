import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { promises as fs } from "fs";
import path from "path";

const blobData = new Map<string, string>();
type StoreOpts = { name: string; consistency?: string; fetch?: typeof fetch };
type StoreImpl = {
  get: (key: string, o?: unknown) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
};
const healthyStore = (): StoreImpl => ({
  get: async (key) => blobData.get(key) ?? null,
  set: async (key, value) => {
    blobData.set(key, value);
  },
});
const getStoreMock = vi.fn((_opts: StoreOpts): StoreImpl => healthyStore());

vi.mock("@netlify/blobs", () => ({
  getStore: (opts: StoreOpts) => getStoreMock(opts),
}));

import {
  getBackend,
  getUnpatchedFetch,
  isNetlifyEnvironment,
  resetStorageRuntime,
  BLOB_STORE_NAME,
  BLOBS_TIMEOUT_MS,
} from "@/lib/storage";
import {
  createGig,
  listGigs,
  readState,
  resetState,
  checkIn,
  claimGig,
  fundGig,
} from "@/lib/store";

const ENV_KEYS = ["NETLIFY", "NETLIFY_BLOBS_CONTEXT", "PIGIGS_DATA_DIR", "PIGIGS_FORCE_FS"] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  for (const k of ENV_KEYS) delete process.env[k];
  process.env.PIGIGS_DATA_DIR = `/tmp/pigigs-storage-${process.pid}-${Math.random().toString(36).slice(2)}`;
  blobData.clear();
  getStoreMock.mockReset();
  getStoreMock.mockImplementation(() => healthyStore());
  resetStorageRuntime();
});

afterEach(async () => {
  await fs.rm(process.env.PIGIGS_DATA_DIR!, { recursive: true, force: true });
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("backend selection", () => {
  it("detects Netlify via NETLIFY or NETLIFY_BLOBS_CONTEXT", () => {
    expect(isNetlifyEnvironment({})).toBe(false);
    expect(isNetlifyEnvironment({ NETLIFY: "true" })).toBe(true);
    expect(isNetlifyEnvironment({ NETLIFY_BLOBS_CONTEXT: "abc" })).toBe(true);
    expect(
      isNetlifyEnvironment({ NETLIFY: "true", PIGIGS_FORCE_FS: "true" }),
    ).toBe(false);
  });

  it("uses the filesystem locally and never touches Netlify Blobs", async () => {
    const backend = await getBackend();
    expect(backend.kind).toBe("filesystem");
    await readState();
    expect(getStoreMock).not.toHaveBeenCalled();
  });

  it("uses a strongly consistent pigigs-data Netlify Blobs store on Netlify", async () => {
    process.env.NETLIFY = "true";
    const backend = await getBackend();
    expect(backend.kind).toBe("netlify-blobs");
    await backend.read();
    expect(getStoreMock).toHaveBeenCalledTimes(1);
    const opts = getStoreMock.mock.calls[0][0];
    expect(opts.name).toBe(BLOB_STORE_NAME);
    expect(opts.consistency).toBe("strong");
    expect(typeof opts.fetch).toBe("function");
    expect(BLOB_STORE_NAME).toBe("pigigs-data");
  });
});

describe("unpatched fetch", () => {
  it("prefers the Netlify runtime's stashed pre-Next-patch fetch", () => {
    const sym = Symbol.for("nf-not-patched-fetch");
    const g = globalThis as unknown as Record<symbol, unknown>;
    const before = g[sym];
    const stub = vi.fn();
    g[sym] = stub;
    try {
      expect(getUnpatchedFetch()).toBe(stub);
    } finally {
      if (before === undefined) delete g[sym];
      else g[sym] = before;
    }
  });

  it("falls back to fetch._nextOriginalFetch and opts out of the Next data cache", async () => {
    const original = vi.fn(async () => new Response("ok"));
    const realFetch = globalThis.fetch;
    const patched = Object.assign(vi.fn(), { _nextOriginalFetch: original });
    globalThis.fetch = patched as unknown as typeof fetch;
    try {
      await getUnpatchedFetch()("https://example.test/x");
      expect(patched).not.toHaveBeenCalled();
      expect(original).toHaveBeenCalledTimes(1);
      const init = (original.mock.calls[0] as unknown as [string, { next?: { internal?: boolean } }])[1];
      expect(init.next?.internal).toBe(true);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe("Netlify Blobs resilience", () => {
  beforeEach(() => {
    process.env.NETLIFY = "true";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("falls back immediately when Blobs cannot be configured", async () => {
    getStoreMock.mockImplementation(() => {
      throw new Error("MissingBlobsEnvironmentError");
    });
    const started = Date.now();
    const gigs = await listGigs();
    expect(gigs.length).toBeGreaterThanOrEqual(6);
    expect(Date.now() - started).toBeLessThan(1500);
  });

  it("does not hang when a Blobs read never settles: aborts at the deadline and serves seed data", async () => {
    let abortedSignal: AbortSignal | undefined;
    getStoreMock.mockImplementation((opts) => ({
      get: () =>
        new Promise<string | null>((_resolve, reject) => {
          // simulates a stalled request that only ends when the deadline aborts it
          opts.fetch!("https://blobs.test/stall").catch(reject);
        }),
      set: async () => {},
    }));
    const realFetch = globalThis.fetch;
    const stalled = vi.fn((_u: unknown, init?: RequestInit) => {
      abortedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_res, rej) => {
        init?.signal?.addEventListener("abort", () => rej(new Error("aborted")));
      });
    });
    const sym = Symbol.for("nf-not-patched-fetch");
    (globalThis as unknown as Record<symbol, unknown>)[sym] = stalled;
    try {
      const started = Date.now();
      const gigs = await listGigs();
      const took = Date.now() - started;
      expect(gigs.length).toBeGreaterThanOrEqual(6);
      expect(took).toBeGreaterThanOrEqual(BLOBS_TIMEOUT_MS - 200);
      expect(took).toBeLessThan(BLOBS_TIMEOUT_MS + 1500);
      expect(abortedSignal?.aborted).toBe(true);
    } finally {
      delete (globalThis as unknown as Record<symbol, unknown>)[sym];
      globalThis.fetch = realFetch;
    }
  }, 15000);

  it("opens a circuit breaker so later calls skip Blobs and stay fast, state still persists", async () => {
    getStoreMock.mockImplementation(() => ({
      get: async () => {
        throw new Error("boom");
      },
      set: async () => {
        throw new Error("boom");
      },
    }));
    await listGigs(); // trips the breaker (error, not timeout)
    const callsAfterTrip = getStoreMock.mock.calls.length;
    const started = Date.now();
    const gig = await createGig({
      title: "Degraded gig",
      description: "d",
      category: "Design",
      rewardPi: 1,
      turnaroundHours: 1,
      checklist: [{ label: "x", required: true }],
      posterUid: "p-deg",
      posterUsername: "pdeg",
    });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(getStoreMock.mock.calls.length).toBe(callsAfterTrip); // Blobs skipped while open
    const again = await listGigs();
    expect(again.some((g) => g.id === gig.id)).toBe(true); // fallback keeps state
  });

  it("returns to Blobs after the cooldown and prefers its data", async () => {
    vi.useFakeTimers();
    try {
      let healthy = false;
      getStoreMock.mockImplementation(() => ({
        get: async () => {
          if (!healthy) throw new Error("down");
          return blobData.get("state.json") ?? null;
        },
        set: async (k, v) => {
          if (!healthy) throw new Error("down");
          blobData.set(k, v);
        },
      }));
      await readState(); // fails -> breaker opens, seeded in fallback
      expect(blobData.size).toBe(0);
      healthy = true;
      vi.advanceTimersByTime(60_000); // past cooldown
      await resetState();
      expect(blobData.has("state.json")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("filesystem persistence", () => {
  it("seeds on first read and persists writes to disk", async () => {
    const dir = process.env.PIGIGS_DATA_DIR!;
    await expect(fs.stat(path.join(dir, "state.json"))).rejects.toThrow();
    const first = await listGigs();
    expect(first.length).toBeGreaterThanOrEqual(6);
    const onDisk = JSON.parse(await fs.readFile(path.join(dir, "state.json"), "utf8"));
    expect(onDisk.gigs.length).toBe(first.length);

    const gig = await createGig({
      title: "Persisted gig",
      description: "d",
      category: "Design",
      rewardPi: 1,
      turnaroundHours: 1,
      checklist: [{ label: "x", required: true }],
      posterUid: "p-fs",
      posterUsername: "pfs",
    });
    const again = await listGigs();
    expect(again.some((g) => g.id === gig.id)).toBe(true);
  });

  it("re-seeds when the stored document is corrupt", async () => {
    const dir = process.env.PIGIGS_DATA_DIR!;
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "state.json"), "{not json", "utf8");
    const state = await readState();
    expect(state.gigs.length).toBeGreaterThanOrEqual(6);
  });
});

describe("Netlify Blobs persistence", () => {
  beforeEach(() => {
    process.env.NETLIFY = "true";
  });

  it("seeds the blob on first read and keeps seed data", async () => {
    expect(blobData.size).toBe(0);
    const gigs = await listGigs();
    expect(gigs.length).toBeGreaterThanOrEqual(6);
    expect(blobData.has("state.json")).toBe(true);
    expect(JSON.parse(blobData.get("state.json")!).gigs.length).toBe(gigs.length);
  });

  it("persists gigs, users and streaks across calls (simulated cold starts)", async () => {
    const gig = await createGig({
      title: "Blob gig",
      description: "d",
      category: "Reviews",
      rewardPi: 2,
      turnaroundHours: 2,
      checklist: [{ label: "x", required: true }],
      posterUid: "p-blob",
      posterUsername: "pblob",
    });
    await fundGig(gig.id, "pay-blob");
    await claimGig(gig.id, "s-blob", "sblob");
    await checkIn("s-blob", "sblob");

    // state lives only in the blob: nothing was written to the local data dir
    await expect(
      fs.stat(path.join(process.env.PIGIGS_DATA_DIR!, "state.json")),
    ).rejects.toThrow();

    const state = await readState();
    const stored = state.gigs.find((g) => g.id === gig.id);
    expect(stored?.status).toBe("claimed");
    expect(stored?.solverUid).toBe("s-blob");
    expect(state.users["p-blob"]).toBeDefined();
    expect(state.users["s-blob"].streakDays).toBe(1);
  });

  it("resetState restores seed data in the blob", async () => {
    await createGig({
      title: "Temp",
      description: "d",
      category: "Design",
      rewardPi: 1,
      turnaroundHours: 1,
      checklist: [{ label: "x", required: true }],
      posterUid: "p-t",
      posterUsername: "pt",
    });
    const reset = await resetState();
    expect(reset.gigs.some((g) => g.title === "Temp")).toBe(false);
    expect(reset.payments).toEqual([]);
  });
});
