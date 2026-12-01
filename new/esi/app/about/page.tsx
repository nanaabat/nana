import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";

/** The founder story lives at /becoming-doud. */
export default async function AboutPage() {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) permanentRedirect("https://nanaabaturkson.com/");
  permanentRedirect("/becoming-doud");
}
