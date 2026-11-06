import { ChallengeSelect } from "@/components/time-machine-game/ChallengeSelect";

export const metadata = { title: "Choose your challenge", robots: { index: false, follow: false } };

export default function TimeTravelChallengesPage() {
  return <ChallengeSelect />;
}
