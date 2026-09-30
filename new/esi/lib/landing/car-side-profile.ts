/** Side-profile coupe geometry shared by scroll-story CAD sketch beats. */

export const CAR_BODY_D =
  "M 124 204 C 100 204 84 196 84 182 C 92 160 116 146 154 142 L 298 133 C 346 129 380 110 412 86 C 444 62 476 52 518 52 C 578 52 622 68 662 99 L 726 138 C 748 151 760 170 762 186 C 762 196 748 204 724 204 L 688 204 C 676 186 654 174 622 174 C 590 174 568 186 556 204 L 258 204 C 246 186 224 174 194 174 C 164 174 142 186 130 204 C 128 204 126 204 124 204 Z";

export const CAR_GLASS_D =
  "M 410 132 C 442 88 474 74 516 74 C 562 74 604 88 642 114 L 668 132 Z";

export const CAR_BODY_ROOF_D =
  "M 154 142 L 298 133 C 346 129 380 110 412 86 C 444 62 476 52 518 52 C 578 52 622 68 662 99 L 726 138 C 748 151 760 170 762 186";

export const CAR_BODY_LOWER_D =
  "M 124 204 C 100 204 84 196 84 182 C 92 160 116 146 154 142";

export const CAR_BODY_SILL_D = "M 258 204 L 556 204";

export const CAR_BODY_TAIL_D = "M 124 204 C 128 204 126 204 124 204";

export const CAR_BODY_NOSE_D =
  "M 688 204 C 676 186 654 174 622 174 C 590 174 568 186 556 204";

/** Feature regions derived from the side profile each becomes an attached 3D part. */
export const CAR_DOOR_D =
  "M 272 204 L 548 204 L 528 188 L 508 148 L 418 136 L 338 138 L 298 142 L 268 188 Z";

export const CAR_HOOD_D =
  "M 556 204 L 724 204 L 762 186 L 726 138 L 662 99 L 598 72 L 538 58 L 556 204 Z";

export const CAR_REAR_QUARTER_D =
  "M 124 204 C 100 204 84 196 84 182 C 92 160 116 146 154 142 L 268 188 L 272 204 Z";

export const CAR_ROOF_PANEL_D =
  "M 298 133 L 380 110 L 412 86 C 444 62 476 52 518 52 L 598 72 L 662 99 L 668 132 L 508 148 L 418 136 L 298 133 Z";

export const CAR_SILL_D =
  "M 130 204 L 738 204 L 724 198 L 556 198 L 272 198 L 130 204 Z";

/**
 * "Try something different" branch from v02: same nose, wheels and sill,
 * but a long shooting-brake roof instead of the fastback deck.
 */
export const CAR_BRANCH_BODY_D =
  "M 124 204 C 100 204 84 196 84 182 C 86 150 96 106 132 86 C 160 70 200 62 250 60 L 518 52 C 578 52 622 68 662 99 L 726 138 C 748 151 760 170 762 186 C 762 196 748 204 724 204 L 688 204 C 676 186 654 174 622 174 C 590 174 568 186 556 204 L 258 204 C 246 186 224 174 194 174 C 164 174 142 186 130 204 C 128 204 126 204 124 204 Z";

export const CAR_BRANCH_GLASS_D =
  "M 172 132 C 178 106 198 86 252 80 L 516 74 C 562 74 604 88 642 114 L 668 132 Z";

/** Full-width construction line draws first, then trims to the car baseline. */
export const CAR_CONSTRUCTION_D = "M 102 204 L 748 204";

/** Orange sill segment becomes the bottom edge of the side profile. */
export const CAR_BASELINE_D = "M 124 204 L 738 204";

/** @deprecated Use CAR_CONSTRUCTION_D + CAR_BASELINE_D */
export const CAR_GROUND_D = CAR_CONSTRUCTION_D;

export const CAR_REAR_WHEEL = { x: 194, y: 204 };
export const CAR_FRONT_WHEEL = { x: 622, y: 204 };
export const CAR_SIDE_WHEEL_RX = 40;
export const CAR_SIDE_WHEEL_RY = 16.8;

export const CAD_WORKSPACE = {
  x: 128,
  y: 78,
  w: 944,
  h: 444,
  cx: 600,
  cy: 300,
} as const;

export const CAD_TILE = {
  x: 482,
  y: 448,
  w: 236,
  h: 78,
  cx: 600,
  cy: 487,
} as const;

export const CHRONICLE = { cx: 198, cy: 300, r: 72 } as const;

export const CAD_SKETCH_ORIGIN = { x: 220, y: 195 } as const;

/**
 * Sketch frame in world units (after CAD_SKETCH_ORIGIN).
 * Body tail x304, nose x982, roof y247, tyre bottom y416.
 * About 10 units of margin so the coupe fills the frame without clipping strokes.
 * CSS aspect-ratio in scroll-story.css must match w / h.
 */
export const SKETCH_VIEWBOX = { x: 294, y: 237, w: 698, h: 188 } as const;
