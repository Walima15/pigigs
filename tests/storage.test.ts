import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { promises as fs } from "fs";
import path from "path";

const blobData = new Map<string, string>();
const getStoreMock = vi.fn((_opts: { name: string; consistency?: string }) => ({
  get: async (key: string) => blobData.get(key) ?? null,
  set: async (key: string, value: string) => {
    blobData.set(key, value);
  },
}));

vi.mock("@netlify/blobs", () => ({
  getStore: (opts: { name: string; consistency?: string }) => getStoreMock(opts),
}));

import { getBackend, isNetlifyEnvironment, BLOB_STORE_NAME } from "@/lib/storage";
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
  getStoreMock.mockClear();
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
    expect(getStoreMock).toHaveBeenCalledWith({ name: BLOB_STORE_NAME, consistency: "strong" });
    expect(BLOB_STORE_NAME).toBe("pigigs-data");
  });

  it("falls back to the filesystem when Blobs cannot be configured", async () => {
    process.env.NETLIFY_BLOBS_CONTEXT = "bad";
    getStoreMock.mockImplementationOnce(() => {
      throw new Error("MissingBlobsEnvironmentError");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const backend = await getBackend();
    expect(backend.kind).toBe("filesystem");
    warn.mockRestore();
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
