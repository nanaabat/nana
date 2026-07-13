import type { ReactNode } from "react";
import "@/app/ii1-feed.css";

type PortfolioIi1FrameProps = {
  children: ReactNode;
};

/**
 * II.I content embedded in the signed-in Portfolio folder (workspace chrome).
 * Same feed/search/post/profile surfaces as /explore, without a second icon rail.
 */
export function PortfolioIi1Frame({ children }: PortfolioIi1FrameProps) {
  return (
    <div className="ii1-app ii1-app--embedded">
      <div className="ii1-app__body">{children}</div>
    </div>
  );
}
