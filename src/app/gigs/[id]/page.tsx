import { Suspense } from "react";
import { GigDetailClient } from "@/components/GigDetailClient";

export default async function GigPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="px-4 pt-6 text-muted">Loading gig…</div>}>
      <GigDetailClient id={id} />
    </Suspense>
  );
}
