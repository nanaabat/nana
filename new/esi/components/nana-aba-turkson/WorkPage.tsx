import { ArchiveShell } from "@/components/nana-aba-turkson/ArchiveShell";
import { WorkFilter } from "@/components/nana-aba-turkson/WorkFilter";
import { nanaAbaTurkson } from "@/content/nana-aba-turkson";

export function WorkPage() {
  return (
    <ArchiveShell current="work">
      <header className="nat-page">
        <h1>Work</h1>
        <p className="nat-lede">
          Things I have built, researched, designed, tested, and learned from.
        </p>
      </header>
      <WorkFilter projects={nanaAbaTurkson.projects} />
    </ArchiveShell>
  );
}
