import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Privacy Policy — PiGigs",
  description: "What PiGigs stores, why, and how to request deletion.",
};

const CONTACT = "alfredwalima@gmail.com";
const UPDATED = "13 December 2026";

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: "What we store",
    body: (
      <ul className="list-disc pl-4 space-y-1">
        <li>
          <strong>Pi Network identity</strong> — your Pi username and UID, only after you choose
          “Sign in with Pi”. We never see or store your Pi passphrase or wallet keys.
        </li>
        <li>
          <strong>Gig listings</strong> — titles, descriptions, categories, locations, rewards in π
          and status of gigs you post or claim.
        </li>
        <li>
          <strong>Proof links</strong> — the links or notes you submit as proof of completed work.
        </li>
        <li>
          <strong>Daily check-in streaks</strong> — your streak count and last check-in date.
        </li>
        <li>
          <strong>Payment references</strong> — Pi payment IDs and transaction IDs used to fund and
          release escrow (no card or bank details, ever).
        </li>
      </ul>
    ),
  },
  {
    title: "Where it lives",
    body: (
      <p>
        App data is kept in Netlify Blobs storage attached to the PiGigs deployment. Payments are
        processed by Pi Network through the official Pi SDK and Pi Platform API; PiGigs only keeps
        the references needed to approve, complete and track escrow.
      </p>
    ),
  },
  {
    title: "How we use it",
    body: (
      <p>
        Only to run the marketplace: showing gigs, matching posters with solvers, holding and
        releasing π escrow, and keeping your streak. We do not sell your data.
      </p>
    ),
  },
  {
    title: "No ad tracking",
    body: (
      <p>
        PiGigs has no third-party advertising, ad trackers or cross-site analytics cookies.
      </p>
    ),
  },
  {
    title: "Your choices & deletion",
    body: (
      <p>
        You can browse without signing in. To access or delete the data linked to your Pi
        username, email{" "}
        <a className="font-bold text-violet underline" href={`mailto:${CONTACT}`}>
          {CONTACT}
        </a>{" "}
        from any address and include your Pi username. We respond within 30 days. Gig records tied
        to an escrow payment may be kept in anonymised form where needed to settle that payment.
      </p>
    ),
  },
  {
    title: "Changes",
    body: (
      <p>
        If this policy changes we will update this page and the date below.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <AppHeader
        title="Privacy Policy"
        subtitle="Plain-language summary of what PiGigs keeps and why."
      />
      <section className="px-4 space-y-3 pb-8">
        <div className="pg-card p-4 bg-gradient-to-r from-violet-soft to-gold-soft">
          <p className="text-xs font-bold uppercase tracking-wide text-violet">In short</p>
          <p className="text-base font-extrabold mt-1 text-ink">
            Minimal data, no ad tracking, delete anytime.
          </p>
        </div>
        {sections.map((s) => (
          <div key={s.title} className="pg-card p-4 text-sm leading-relaxed text-muted">
            <p className="font-extrabold text-ink mb-2">{s.title}</p>
            {s.body}
          </div>
        ))}
        <p className="text-xs text-muted text-center pt-1">
          Last updated {UPDATED} ·{" "}
          <Link href="/readiness" className="underline">
            Back to readiness
          </Link>
        </p>
      </section>
    </>
  );
}
