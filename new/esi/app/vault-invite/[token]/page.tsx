import type { Metadata } from "next";
import { headers } from "next/headers";
import { VaultInviteAcceptClient } from "@/components/vault/VaultInviteAcceptClient";
import { getCurrentUser } from "@/lib/auth/session";
import { titleForServingHost } from "@/lib/seo/doud-document-title";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  return {
    title: titleForServingHost(host, "Vault invite · Esi"),
    robots: { index: false, follow: false },
  };
}

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function VaultInvitePage({ params }: PageProps) {
  const { token } = await params;
  const user = await getCurrentUser().catch(() => null);

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #0c0c0c 0%, #141414 100%)",
        color: "#f2f2f2",
        padding: "48px 20px",
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <p style={{ letterSpacing: "0.08em", textTransform: "uppercase", color: "#9a9a9a", fontSize: 12 }}>
          Esi · Collaboration
        </p>
        <VaultInviteAcceptClient
          token={token}
          signedIn={Boolean(user)}
          userEmail={user?.email ?? null}
        />
      </div>
    </main>
  );
}
