import { WelcomePlayer } from "@/components/time-machine-game/WelcomePlayer";

export const metadata = { title: "Welcome", robots: { index: false, follow: false } };

export default function TimeTravelWelcomePage() {
  return <WelcomePlayer />;
}
