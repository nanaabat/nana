import { redirect } from "next/navigation";

/** Doud't Click opens the time-travel game. */
export default function DoudtClickPage() {
  redirect("/time-travel/play");
}
