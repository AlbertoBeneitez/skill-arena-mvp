import type { Metadata } from "next";
import InternalPanel from "@/components/InternalPanel";

/** v238 · Internal panel. The page itself holds nothing: the data comes from /api/internal/metrics, owner only. */
export const metadata: Metadata = { title: "Panel interno · GALACTIC GAMES", robots: { index: false, follow: false } };
export default function InternalPage() {
  return <InternalPanel />;
}
