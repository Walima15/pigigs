import { promises as fs } from "fs";
import path from "path";
import { SEED_GIGS, SEED_USERS } from "./seed";
import type { AppState, Gig, PaymentRecord, UserProfile, GigCategory } from "./types";
import { BADGE_LADDER } from "./types";

const DATA_DIR = process.env.PIGIGS_DATA_DIR || path.join("/tmp", "pigigs-data");
const STATE_FILE = path.join(DATA_DIR, "state.json");

function emptyState(): AppState {
  const users: Record<string, UserProfile> = {};
  for (const u of SEED_USERS) users[u.uid] = { ...u, badges: [...u.badges] };
  return {
    gigs: SEED_GIGS.map((g) => ({
      ...g,
      checklist: g.checklist.map((c) => ({ ...c })),
    })),
    users,
    payments: [],
  };
}

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readState(): Promise<AppState> {
  await ensureDir();
  try {
    const raw = await fs.readFile(STATE_FILE, "utf8");
    return JSON.parse(raw) as AppState;
  } catch {
    const state = emptyState();
    await writeState(state);
    return state;
  }
}

export async function writeState(state: AppState): Promise<void> {
  await ensureDir();
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

export async function resetState(): Promise<AppState> {
  const state = emptyState();
  await writeState(state);
  return state;
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40) || "gig"
  );
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function computeBadges(completed: number): string[] {
  return BADGE_LADDER.filter((b) => completed >= b.min).map((b) => b.name);
}

export function computeReputation(completed: number, streakDays: number): number {
  return Math.min(99, 60 + completed * 4 + Math.min(streakDays, 14));
}

export async function upsertUser(
  uid: string,
  username: string,
): Promise<UserProfile> {
  const state = await readState();
  if (!state.users[uid]) {
    state.users[uid] = {
      uid,
      username,
      completedGigs: 0,
      reputation: 60,
      badges: [],
      streakDays: 0,
      createdAt: new Date().toISOString(),
    };
    await writeState(state);
  } else if (username && state.users[uid].username !== username) {
    state.users[uid].username = username;
    await writeState(state);
  }
  return state.users[uid];
}

export async function listGigs(opts?: {
  category?: GigCategory | "All";
  q?: string;
  status?: string;
}): Promise<Gig[]> {
  const state = await readState();
  let gigs = [...state.gigs];
  if (opts?.category && opts.category !== "All") {
    gigs = gigs.filter((g) => g.category === opts.category);
  }
  if (opts?.status) {
    gigs = gigs.filter((g) => g.status === opts.status);
  }
  if (opts?.q) {
    const q = opts.q.toLowerCase();
    gigs = gigs.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q),
    );
  }
  return gigs.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getGig(id: string): Promise<Gig | undefined> {
  const state = await readState();
  return state.gigs.find((g) => g.id === id || g.shareSlug === id);
}

export async function createGig(input: {
  title: string;
  description: string;
  category: GigCategory;
  rewardPi: number;
  turnaroundHours: number;
  checklist: { label: string; required: boolean }[];
  posterUid: string;
  posterUsername: string;
}): Promise<Gig> {
  const state = await readState();
  await upsertUser(input.posterUid, input.posterUsername);
  const id = newId("gig");
  const gig: Gig = {
    id,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    rewardPi: input.rewardPi,
    turnaroundHours: input.turnaroundHours,
    checklist: input.checklist.map((c, i) => ({
      id: `c${i + 1}`,
      label: c.label,
      required: c.required,
    })),
    status: "open",
    posterUid: input.posterUid,
    posterUsername: input.posterUsername,
    shareSlug: `${slugify(input.title)}-${id.slice(-6)}`,
    createdAt: new Date().toISOString(),
  };
  state.gigs.unshift(gig);
  await writeState(state);
  return gig;
}

export async function fundGig(
  gigId: string,
  paymentId: string,
): Promise<Gig> {
  const state = await readState();
  const gig = state.gigs.find((g) => g.id === gigId);
  if (!gig) throw new Error("Gig not found");
  if (gig.status !== "open" && gig.status !== "funded") {
    throw new Error(`Cannot fund gig in status ${gig.status}`);
  }
  gig.status = "funded";
  gig.paymentId = paymentId;
  gig.fundedAt = new Date().toISOString();
  await writeState(state);
  return gig;
}

export async function claimGig(
  gigId: string,
  solverUid: string,
  solverUsername: string,
): Promise<Gig> {
  const state = await readState();
  const gig = state.gigs.find((g) => g.id === gigId);
  if (!gig) throw new Error("Gig not found");
  if (gig.status !== "funded") throw new Error("Gig is not open for claiming");
  if (gig.posterUid === solverUid) throw new Error("Cannot claim your own gig");
  await upsertUser(solverUid, solverUsername);
  gig.status = "claimed";
  gig.solverUid = solverUid;
  gig.solverUsername = solverUsername;
  gig.claimedAt = new Date().toISOString();
  await writeState(state);
  return gig;
}

export async function submitProof(
  gigId: string,
  solverUid: string,
  proofUrl: string,
  proofNote: string,
): Promise<Gig> {
  const state = await readState();
  const gig = state.gigs.find((g) => g.id === gigId);
  if (!gig) throw new Error("Gig not found");
  if (gig.status !== "claimed") throw new Error("Gig is not claimed");
  if (gig.solverUid !== solverUid) throw new Error("Only the solver can submit proof");
  gig.status = "submitted";
  gig.proofUrl = proofUrl;
  gig.proofNote = proofNote;
  gig.submittedAt = new Date().toISOString();
  await writeState(state);
  return gig;
}

export async function releasePayout(
  gigId: string,
  posterUid: string,
  payoutPaymentId?: string,
): Promise<Gig> {
  const state = await readState();
  const gig = state.gigs.find((g) => g.id === gigId);
  if (!gig) throw new Error("Gig not found");
  if (gig.status !== "submitted") throw new Error("Gig proof not submitted");
  if (gig.posterUid !== posterUid) throw new Error("Only the poster can release payout");
  gig.status = "completed";
  gig.completedAt = new Date().toISOString();
  if (payoutPaymentId) gig.payoutPaymentId = payoutPaymentId;

  if (gig.solverUid) {
    const solver = state.users[gig.solverUid];
    if (solver) {
      solver.completedGigs += 1;
      solver.badges = computeBadges(solver.completedGigs);
      solver.reputation = computeReputation(solver.completedGigs, solver.streakDays);
    }
  }
  await writeState(state);
  return gig;
}

export async function recordPayment(
  payment: Omit<PaymentRecord, "createdAt"> & { createdAt?: string },
): Promise<PaymentRecord> {
  const state = await readState();
  const record: PaymentRecord = {
    ...payment,
    createdAt: payment.createdAt || new Date().toISOString(),
  };
  const existing = state.payments.findIndex((p) => p.paymentId === record.paymentId);
  if (existing >= 0) state.payments[existing] = { ...state.payments[existing], ...record };
  else state.payments.unshift(record);
  await writeState(state);
  return record;
}

export async function getPayment(paymentId: string): Promise<PaymentRecord | undefined> {
  const state = await readState();
  return state.payments.find((p) => p.paymentId === paymentId);
}

export async function checkIn(uid: string, username: string): Promise<UserProfile> {
  await upsertUser(uid, username);
  const state = await readState();
  const user = state.users[uid];
  if (!user) throw new Error("User missing after upsert");
  const today = new Date().toISOString().slice(0, 10);
  if (user.lastCheckIn === today) return user;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (user.lastCheckIn === yesterday) user.streakDays += 1;
  else user.streakDays = 1;
  user.lastCheckIn = today;
  user.reputation = computeReputation(user.completedGigs, user.streakDays);
  user.badges = computeBadges(user.completedGigs);
  await writeState(state);
  return user;
}
