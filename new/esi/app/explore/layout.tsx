import "@/app/signup-chronicle.css";
import "@/app/ii1-feed.css";
import "@/app/workspace.css";
import { ExploreShellGate } from "@/components/explore/ExploreShellGate";

/** Explore uses II.I icon chrome; brand tokens come from workspace-landing-theme via .ii1-app. */
export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return <ExploreShellGate>{children}</ExploreShellGate>;
}
