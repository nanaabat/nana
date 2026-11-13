import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";

const ORIGIN = "https://nanaabaturkson.com";

export async function assertNanaArchiveHost(): Promise<void> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (!isNanaAbaTurksonHost(host)) notFound();
}

export async function nanaArchiveMetadata(input: {
  title: string;
  description: string;
  path: string;
}): Promise<Metadata> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (!isNanaAbaTurksonHost(host)) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  const path = input.path === "/" ? "/" : input.path;
  const url = `${ORIGIN}${path === "/" ? "/" : path}`;
  return {
    title: { absolute: input.title },
    description: input.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: "Nana Aba Aprewa Turkson",
      title: input.title,
      description: input.description,
      url,
      images: [],
    },
    twitter: {
      card: "summary",
      title: input.title,
      description: input.description,
    },
  };
}
