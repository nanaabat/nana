import { PlayerJoin } from "@/components/time-machine-game/PlayerJoin";

export const metadata = { title: "Join the Players", robots: { index: false, follow: false } };

export default function TimeTravelJoinPage() {
  return <PlayerJoin />;
}
