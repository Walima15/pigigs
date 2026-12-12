export type GigCategory =
  | "Design"
  | "Local Errands"
  | "Translation"
  | "Reviews"
  | "Tech Quick-Fixes";

export type GigStatus =
  | "open"
  | "funded"
  | "claimed"
  | "submitted"
  | "completed"
  | "cancelled";

export interface VerificationItem {
  id: string;
  label: string;
  required: boolean;
}

export interface Gig {
  id: string;
  title: string;
  description: string;
  category: GigCategory;
  rewardPi: number;
  turnaroundHours: number;
  checklist: VerificationItem[];
  status: GigStatus;
  posterUid: string;
  posterUsername: string;
  solverUid?: string;
  solverUsername?: string;
  proofUrl?: string;
  proofNote?: string;
  paymentId?: string;
  payoutPaymentId?: string;
  shareSlug: string;
  createdAt: string;
  fundedAt?: string;
  claimedAt?: string;
  submittedAt?: string;
  completedAt?: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  completedGigs: number;
  reputation: number;
  badges: string[];
  streakDays: number;
  lastCheckIn?: string;
  createdAt: string;
}

export interface PaymentRecord {
  paymentId: string;
  gigId: string;
  amount: number;
  memo: string;
  direction: "U2A" | "A2U";
  status: "pending" | "approved" | "completed" | "cancelled";
  txid?: string;
  sandbox: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface AppState {
  gigs: Gig[];
  users: Record<string, UserProfile>;
  payments: PaymentRecord[];
}

export const CATEGORIES: GigCategory[] = [
  "Design",
  "Local Errands",
  "Translation",
  "Reviews",
  "Tech Quick-Fixes",
];

export const BADGE_LADDER = [
  { min: 1, name: "First Gig", emoji: "🌱" },
  { min: 3, name: "Rising Solver", emoji: "⚡" },
  { min: 5, name: "Trusted Pioneer", emoji: "🏅" },
  { min: 10, name: "Gig Legend", emoji: "👑" },
] as const;
