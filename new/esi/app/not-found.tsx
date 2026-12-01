import Link from "next/link";

export default function NotFound() {
  return (
    <main className="doud-miss">
      <p className="doud-miss__home">
        <Link href="/">Doud</Link>
      </p>
      <p className="doud-miss__note">This page is not here.</p>
      <p className="doud-miss__note">
        <Link href="/time-travel/play">Play with Doud</Link>
      </p>
    </main>
  );
}
