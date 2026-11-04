import { TimeTravelDoodle } from "@/components/time-machine-game/TimeTravelDoodle";
import "@/app/public-marketing.css";

export const metadata = {
  title: "Time Travel",
  robots: { index: false, follow: false },
};

export default function TimeTravelPlayPage() {
  return <TimeTravelDoodle />;
}
