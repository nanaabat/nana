"use client";

import { FashionEditorialSketch } from "@/components/landing-aba/fashion-collab/FashionEditorialSketch";

type Props = {
  showCaption?: boolean;
};

/** Live three-figure couture sketch on screen. */
export function FashionDesignerPaper({ showCaption = true }: Props) {
  return (
    <div className="esi-fc-paper">
      {showCaption ? (
        <p className="esi-fc-paper__beat">
          <span className="esi-fc-film-caption__strong">You sketch the tops.</span>{" "}
          <span className="esi-fc-film-caption__soft">Louis Vuitton. Waist up.</span>
        </p>
      ) : null}
      <FashionEditorialSketch />
    </div>
  );
}

