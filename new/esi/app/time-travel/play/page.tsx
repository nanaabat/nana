import { TimeTravelIntro } from "@/components/time-machine-game/TimeTravelIntro";

export const metadata = {
  title: "Time Travel",
  robots: { index: false, follow: false },
};

export default function TimeTravelPlayPage() {
  return <TimeTravelIntro />;
}
