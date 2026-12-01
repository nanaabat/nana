import Link from "next/link";
import { DoudRunSection } from "@/components/doud-run/DoudRun";

export default function NotFound() {
  return (
    <main className="doud-miss">
      <p className="doud-miss__home">
        <Link href="/">Doud</Link>
      </p>
      <p className="doud-miss__note">This page is not here.</p>
      <DoudRunSection />
    </main>
  );
}
