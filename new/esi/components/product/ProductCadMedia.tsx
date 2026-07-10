/**
 * Feature-first CAD stages: each scene is a different design story that explains the product.
 */

import {
  CAR_BODY_D,
  CAR_GLASS_D,
  CAR_DOOR_D,
  CAR_HOOD_D,
  CAR_CONSTRUCTION_D,
  CAR_REAR_WHEEL,
  CAR_FRONT_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
} from "@/lib/landing/car-side-profile";
import type { ProductSlug } from "@/lib/product/product-pages";
import { PRODUCT_MEDIA } from "@/lib/product/product-media";

type Props = {
  slug: ProductSlug;
  sceneId: string;
  priority?: boolean;
};

type FeatureKind =
  | "design"
  | "capture"
  | "ooo"
  | "return"
  | "collab"
  | "line"
  | "inherit"
  | "model"
  | "suggest"
  | "fork"
  | "handoff"
  | "multiverse"
  | "restore"
  | "review";

type CarParts = "ground" | "body" | "door" | "hood" | "glass" | "wheels";

const FEATURE_COPY: Record<FeatureKind, { title: string; meaning: string }> = {
  design: {
    title: "Design the car",
    meaning: "Build the form in CAD — ground, body, panels, glass.",
  },
  capture: {
    title: "Echo captures",
    meaning: "You keep designing. Every save becomes a moment on History.",
  },
  ooo: {
    title: "OOO underneath",
    meaning: "Vault · Chronicle · Jump · Commit — memory under the design.",
  },
  return: {
    title: "Land last Tuesday",
    meaning: "Scrub History. The earlier car comes back — form and intent.",
  },
  collab: {
    title: "Mist · same file",
    meaning: "Two people on one car, one vault. No emailed finals.",
  },
  line: {
    title: "Past → present",
    meaning: "Every version stays on one Chronicle line, in order.",
  },
  inherit: {
    title: "Inherit the present",
    meaning: "Start from this car — not a blank page — then build next.",
  },
  model: {
    title: "Echo + Orwrd",
    meaning: "Vault memory aimed forward at the next form.",
  },
  suggest: {
    title: "OOO autocomplete",
    meaning: "Suggestions from your past work. You stay in control.",
  },
  fork: {
    title: "Rejoin or fork",
    meaning: "Merge to the trunk, or publish a new direction with lineage.",
  },
  handoff: {
    title: "Stop the export loop",
    meaning: "Same car across .3dm → .dwg → .ai on one vault.",
  },
  multiverse: {
    title: "Many universes",
    meaning: "Rhino, AutoCAD, Illustrator — one project, linked.",
  },
  restore: {
    title: "Restore what worked",
    meaning: "A version breaks. Land the checkpoint that still did.",
  },
  review: {
    title: "Comment on the work",
    meaning: "Feedback pins to the car moment — not a buried email.",
  },
};

function featureFor(slug: ProductSlug, sceneId: string): FeatureKind {
  if (sceneId === "hero") {
    if (slug === "echo") return "line";
    if (slug === "orwrd") return "design";
    if (slug === "inum") return "multiverse";
    return "collab";
  }
  const map: Record<string, FeatureKind> = {
    capture: "capture",
    ooo: "ooo",
    return: "return",
    mist: "collab",
    line: "line",
    inherit: "inherit",
    model: "model",
    suggest: "suggest",
    forward: "fork",
    handoff: "handoff",
    multiverse: "multiverse",
    restore: "restore",
    "same-file": "collab",
    review: "review",
    together: "collab",
  };
  return map[sceneId] ?? "design";
}

function CarSvg({
  variant = "solid",
  parts,
  className = "",
}: {
  variant?: "draw" | "solid" | "ghost" | "broken" | "sketch";
  parts?: CarParts[];
  className?: string;
}) {
  const show = (p: CarParts) => !parts || parts.includes(p);
  const wr = CAR_SIDE_WHEEL_RX;
  const wh = CAR_SIDE_WHEEL_RY;
  return (
    <svg
      className={`esi-ps__car esi-ps__car--${variant} ${className}`.trim()}
      viewBox="70 40 710 190"
      aria-hidden
    >
      {show("ground") ? <path className="esi-ps__car-ground" d={CAR_CONSTRUCTION_D} /> : null}
      {show("body") ? <path className="esi-ps__car-body" d={CAR_BODY_D} /> : null}
      {show("door") ? <path className="esi-ps__car-door" d={CAR_DOOR_D} /> : null}
      {show("hood") ? <path className="esi-ps__car-hood" d={CAR_HOOD_D} /> : null}
      {show("glass") ? <path className="esi-ps__car-glass" d={CAR_GLASS_D} /> : null}
      {show("wheels") ? (
        <>
          <ellipse className="esi-ps__car-wheel" cx={CAR_REAR_WHEEL.x} cy={CAR_REAR_WHEEL.y} rx={wr} ry={wh} />
          <ellipse
            className="esi-ps__car-wheel esi-ps__car-wheel--front"
            cx={CAR_FRONT_WHEEL.x}
            cy={CAR_FRONT_WHEEL.y}
            rx={wr}
            ry={wh}
          />
        </>
      ) : null}
    </svg>
  );
}

function FeatureBanner({ feature }: { feature: FeatureKind }) {
  const copy = FEATURE_COPY[feature];
  return (
    <div className="esi-ps__featbanner">
      <p className="esi-ps__featbanner-title">{copy.title}</p>
      <p className="esi-ps__featbanner-meaning">{copy.meaning}</p>
    </div>
  );
}

function FeatureStage({ feature }: { feature: FeatureKind }) {
  switch (feature) {
    case "design":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--design">
          <div className="esi-ps__design-main">
            <CarSvg variant="draw" />
            <div className="esi-ps__parttags">
              <span className="esi-ps__parttag esi-ps__parttag--body">1 · Body</span>
              <span className="esi-ps__parttag esi-ps__parttag--door">2 · Door</span>
              <span className="esi-ps__parttag esi-ps__parttag--hood">3 · Hood</span>
              <span className="esi-ps__parttag esi-ps__parttag--glass">4 · Glass</span>
            </div>
          </div>
          <ol className="esi-ps__buildsteps">
            <li>Ground line</li>
            <li>Body shell</li>
            <li>Door panel</li>
            <li>Hood</li>
            <li>Glass</li>
            <li className="is-hot">Design ready</li>
          </ol>
        </div>
      );

    case "capture":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--capture">
          <div className="esi-ps__capture-split">
            <div className="esi-ps__capture-work">
              <span className="esi-ps__panel-label">You design</span>
              <CarSvg variant="solid" />
              <div className="esi-ps__saveflash">⌘S · Saved</div>
            </div>
            <div className="esi-ps__capture-history">
              <span className="esi-ps__panel-label">Echo History</span>
              <div className="esi-ps__momentstack">
                <div className="esi-ps__momentcard">
                  <CarSvg variant="sketch" parts={["ground", "body"]} />
                  <em>Mon · body</em>
                </div>
                <div className="esi-ps__momentcard">
                  <CarSvg variant="sketch" parts={["ground", "body", "door"]} />
                  <em>Tue · door</em>
                </div>
                <div className="esi-ps__momentcard is-new">
                  <CarSvg variant="sketch" />
                  <em>Now · save</em>
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case "ooo":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--ooo">
          <div className="esi-ps__ooo-stack">
            <div className="esi-ps__ooo-car">
              <span className="esi-ps__panel-label">Your car</span>
              <CarSvg variant="solid" />
            </div>
            <div className="esi-ps__ooo-engine">
              <span className="esi-ps__panel-label">OOO engine</span>
              <div className="esi-ps__ooo-grid">
                <div className="esi-ps__ooo-cell">
                  <strong>Vault</strong>
                  <small>Where files live</small>
                </div>
                <div className="esi-ps__ooo-cell">
                  <strong>Chronicle</strong>
                  <small>Ordered moments</small>
                </div>
                <div className="esi-ps__ooo-cell">
                  <strong>Jump</strong>
                  <small>Land any time</small>
                </div>
                <div className="esi-ps__ooo-cell">
                  <strong>Commit</strong>
                  <small>Lock a moment</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case "return":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--return">
          <div className="esi-ps__return-board">
            <div className="esi-ps__return-now">
              <span className="esi-ps__panel-label">Today</span>
              <CarSvg variant="solid" className="esi-ps__return-fade" />
            </div>
            <div className="esi-ps__return-dialwrap">
              <div className="esi-ps__feat-dial">
                <i />
                <b>History</b>
                <span>Tue</span>
              </div>
              <em>Scrub → land</em>
            </div>
            <div className="esi-ps__return-past">
              <span className="esi-ps__panel-label is-hot">Tuesday lands</span>
              <CarSvg variant="solid" className="esi-ps__return-land" />
            </div>
          </div>
        </div>
      );

    case "collab":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--collab">
          <div className="esi-ps__collab-board">
            <div className="esi-ps__collab-person esi-ps__collab-person--a">
              <span className="esi-ps__avatar">A</span>
              <span>Alex · door</span>
            </div>
            <div className="esi-ps__collab-car">
              <CarSvg variant="solid" />
              <span className="esi-ps__hotpart esi-ps__hotpart--door" />
              <span className="esi-ps__hotpart esi-ps__hotpart--hood" />
              <span className="esi-ps__feat-cursor esi-ps__feat-cursor--a">
                <svg viewBox="0 0 24 24">
                  <path d="M4 3 L4 19 L9 14 L13 22 L16 21 L12 13 L20 13 Z" />
                </svg>
              </span>
              <span className="esi-ps__feat-cursor esi-ps__feat-cursor--y">
                <svg viewBox="0 0 24 24">
                  <path d="M4 3 L4 19 L9 14 L13 22 L16 21 L12 13 L20 13 Z" />
                </svg>
              </span>
            </div>
            <div className="esi-ps__collab-person esi-ps__collab-person--y">
              <span className="esi-ps__avatar is-y">Y</span>
              <span>Yuri · hood</span>
            </div>
          </div>
          <p className="esi-ps__collab-note">One chassis.3dm · one vault · live</p>
        </div>
      );

    case "line":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--line">
          <div className="esi-ps__chronicle">
            <div className="esi-ps__chron-item">
              <CarSvg variant="sketch" parts={["ground", "body"]} />
              <span>v1</span>
              <small>Body only</small>
            </div>
            <div className="esi-ps__chron-item">
              <CarSvg variant="sketch" parts={["ground", "body", "door", "wheels"]} />
              <span>v2</span>
              <small>+ Door</small>
            </div>
            <div className="esi-ps__chron-item">
              <CarSvg variant="sketch" parts={["ground", "body", "door", "hood", "wheels"]} />
              <span>v3</span>
              <small>+ Hood</small>
            </div>
            <div className="esi-ps__chron-item is-now">
              <CarSvg variant="solid" />
              <span>Now</span>
              <small>Complete</small>
            </div>
          </div>
          <div className="esi-ps__chron-rail" aria-hidden>
            <i />
            <i />
            <i />
            <i className="is-now" />
          </div>
        </div>
      );

    case "inherit":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--inherit">
          <div className="esi-ps__inherit-board">
            <div className="esi-ps__inherit-card">
              <span className="esi-ps__panel-label">Echo present</span>
              <CarSvg variant="solid" />
              <small>Form · materials · intent</small>
            </div>
            <div className="esi-ps__inherit-arrow">
              <span>Carry forward</span>
            </div>
            <div className="esi-ps__inherit-card is-next">
              <span className="esi-ps__panel-label is-hot">Orwrd next</span>
              <CarSvg variant="draw" />
              <small>Continue — don’t restart</small>
            </div>
          </div>
        </div>
      );

    case "model":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--model">
          <div className="esi-ps__model-board">
            <div className="esi-ps__model-col">
              <span className="esi-ps__panel-label">Echo memory</span>
              <div className="esi-ps__model-mem">
                <CarSvg variant="sketch" parts={["ground", "body"]} />
                <CarSvg variant="sketch" parts={["ground", "body", "door"]} />
                <CarSvg variant="sketch" />
              </div>
            </div>
            <div className="esi-ps__model-bridge">
              <span>Echo</span>
              <em>+</em>
              <span className="is-hot">Orwrd</span>
              <i />
            </div>
            <div className="esi-ps__model-col is-future">
              <span className="esi-ps__panel-label is-hot">Aimed forward</span>
              <CarSvg variant="draw" />
            </div>
          </div>
        </div>
      );

    case "suggest":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--suggest">
          <div className="esi-ps__suggest-board">
            <div className="esi-ps__suggest-main">
              <span className="esi-ps__panel-label">Your car</span>
              <CarSvg variant="solid" />
            </div>
            <div className="esi-ps__suggest-opts">
              <span className="esi-ps__panel-label">OOO suggests</span>
              <button type="button" className="esi-ps__suggest-card" tabIndex={-1}>
                <CarSvg variant="ghost" parts={["hood"]} />
                <strong>Hood A</strong>
                <small>From Tue pattern</small>
              </button>
              <button type="button" className="esi-ps__suggest-card is-alt" tabIndex={-1}>
                <CarSvg variant="ghost" parts={["door"]} />
                <strong>Door B</strong>
                <small>From last project</small>
              </button>
            </div>
          </div>
        </div>
      );

    case "fork":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--fork">
          <div className="esi-ps__fork-tree">
            <div className="esi-ps__fork-root">
              <span className="esi-ps__panel-label">Shared present</span>
              <CarSvg variant="solid" />
            </div>
            <div className="esi-ps__fork-y" aria-hidden />
            <div className="esi-ps__fork-arms">
              <div className="esi-ps__fork-arm">
                <span className="esi-ps__panel-label">Trunk · rejoin</span>
                <CarSvg variant="solid" />
              </div>
              <div className="esi-ps__fork-arm is-fork">
                <span className="esi-ps__panel-label is-hot">Fork · publish</span>
                <CarSvg variant="ghost" />
                <small>License + attribution</small>
              </div>
            </div>
          </div>
        </div>
      );

    case "handoff":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--handoff">
          <div className="esi-ps__handoff-row">
            <div className="esi-ps__appframe">
              <header>
                <b>Rhino</b>
                <em>.3dm</em>
              </header>
              <CarSvg variant="solid" />
            </div>
            <span className="esi-ps__handoff-link">same vault</span>
            <div className="esi-ps__appframe">
              <header>
                <b>AutoCAD</b>
                <em>.dwg</em>
              </header>
              <CarSvg variant="sketch" />
            </div>
            <span className="esi-ps__handoff-link">same vault</span>
            <div className="esi-ps__appframe">
              <header>
                <b>Illustrator</b>
                <em>.ai</em>
              </header>
              <CarSvg variant="ghost" parts={["body", "glass"]} />
            </div>
          </div>
        </div>
      );

    case "multiverse":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--multiverse">
          <div className="esi-ps__universe-row">
            <div className="esi-ps__universe">
              <span className="esi-ps__panel-label">Rhino · 3D</span>
              <CarSvg variant="solid" />
              <small>Model space</small>
            </div>
            <div className="esi-ps__universe">
              <span className="esi-ps__panel-label">AutoCAD · drawing</span>
              <CarSvg variant="sketch" />
              <small>2D docs</small>
            </div>
            <div className="esi-ps__universe">
              <span className="esi-ps__panel-label">Illustrator · layout</span>
              <CarSvg variant="ghost" />
              <small>Presentation</small>
            </div>
          </div>
          <p className="esi-ps__universe-note">One Chronicle ties every universe</p>
        </div>
      );

    case "restore":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--restore">
          <div className="esi-ps__restore-board">
            <div className="esi-ps__restore-card is-bad">
              <span className="esi-ps__panel-label is-bad">Broken in app</span>
              <CarSvg variant="broken" />
              <small>Bad export / crash</small>
            </div>
            <div className="esi-ps__restore-action">
              <span>Jump</span>
              <i />
              <strong>Restore</strong>
            </div>
            <div className="esi-ps__restore-card is-good">
              <span className="esi-ps__panel-label is-hot">Echo checkpoint</span>
              <CarSvg variant="solid" />
              <small>Lands healthy</small>
            </div>
          </div>
        </div>
      );

    case "review":
      return (
        <div className="esi-ps__storystage esi-ps__storystage--review">
          <div className="esi-ps__review-board">
            <CarSvg variant="solid" />
            <div className="esi-ps__review-pin esi-ps__review-pin--1">
              <b>Maya</b>
              <p>Keep this shoulder line</p>
            </div>
            <div className="esi-ps__review-pin esi-ps__review-pin--2">
              <b>Jon</b>
              <p>Try the Tue glass</p>
            </div>
          </div>
        </div>
      );

    default:
      return (
        <div className="esi-ps__storystage">
          <CarSvg variant="draw" />
        </div>
      );
  }
}

export function ProductCadMedia({ slug, sceneId }: Props) {
  const scene = PRODUCT_MEDIA[slug]?.[sceneId];
  if (!scene) return null;

  const feature = featureFor(slug, sceneId);

  return (
    <div className="esi-ps__cadmedia" data-feature={feature}>
      <div className="esi-ps__cadchrome" aria-hidden>
        <div className="esi-ps__cadchrome-dots">
          <span />
          <span />
          <span />
        </div>
        <span className="esi-ps__cadchrome-file">{scene.label}</span>
        <span className="esi-ps__cadchrome-tool">{feature}</span>
      </div>

      <FeatureBanner feature={feature} />

      <div className="esi-ps__carstage">
        <FeatureStage feature={feature} />
      </div>
    </div>
  );
}
