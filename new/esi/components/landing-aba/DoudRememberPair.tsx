import type { ReactNode } from "react";
import "@/app/dev/doud-pair/doud-pair.css";

/** Original Doud pair. Smaller and centered. Replaces the desktop card on the landing. */
export function DoudRememberPair() {
  return (
    <div className="esi-doud-pair__row">
      <article className="esi-doud-pair__col">
        <div className="esi-doud-pair__shot" aria-hidden>
          <RememberStill />
        </div>
        <p className="esi-doud-pair__caption">
          <strong>Doud remembers while you work.</strong> See what changed, go back, branch out, and keep
          creating.
        </p>
      </article>

      <article className="esi-doud-pair__col">
        <div className="esi-doud-pair__shot" aria-hidden>
          <AskStill />
        </div>
        <p className="esi-doud-pair__caption">
          <strong>Ask Doud when you&apos;re stuck.</strong>{" "}
          <span className="esi-doud-pair__soon">Coming soon</span> Talk, sketch, point, or describe what
          you&apos;re trying to do.
        </p>
      </article>
    </div>
  );
}

function RememberStill() {
  return (
    <div className="esi-pair-mem">
      <WorkScene id="mem" />
      <div className="esi-pair-mem__card">
        <MemoryRow label="Kept" detail="Courtyard" ring="conic-gradient(#1d1d1f 0 100%, #e6e6ea 0)" />
        <MemoryRow label="Changed" detail="North wall moved" ring="conic-gradient(#1d1d1f 0 72%, #e6e6ea 0)" />
        <MemoryRow label="Branch" detail="East light" ring="conic-gradient(#1d1d1f 0 40%, #e6e6ea 0)" />
      </div>
      <div className="esi-pair-mem__lane">
        <p className="esi-pair-mem__lane-title">Go back</p>
        <div className="esi-pair-mem__track esi-pair-mem__track--branch">
          <span />
          <span />
          <span className="esi-pair-mem__frame is-stem" />
          <span className="esi-pair-mem__frame" />
          <span />
          <span />
          <span />
        </div>
        <div className="esi-pair-mem__track">
          {["", "", "is-fork", "", "is-here", "", ""].map((state, index) => (
            <span key={index} className={state ? `esi-pair-mem__frame ${state}` : "esi-pair-mem__frame"} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MemoryRow({ label, detail, ring }: { label: string; detail: string; ring: string }) {
  return (
    <div className="esi-pair-mem__row">
      <span className="esi-pair-mem__ring" style={{ background: ring }} />
      <span>
        <span className="esi-pair-mem__label">{label}</span>
        <span className="esi-pair-mem__detail">{detail}</span>
      </span>
    </div>
  );
}

function WorkScene({ id, dim = false }: { id: string; dim?: boolean }) {
  return (
    <svg
      className={dim ? "esi-doud-pair__scene is-dim" : "esi-doud-pair__scene"}
      viewBox="0 0 800 720"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e4d3bc" />
          <stop offset="46%" stopColor="#b08968" />
          <stop offset="100%" stopColor="#5a4638" />
        </linearGradient>
        <linearGradient id={`${id}-land`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a6552" />
          <stop offset="100%" stopColor="#2e2722" />
        </linearGradient>
      </defs>
      <rect width="800" height="720" fill={`url(#${id}-sky)`} />
      <ellipse cx="250" cy="150" rx="160" ry="54" fill="#fff4e4" opacity="0.28" />
      <path d="M0 470 C200 410 600 420 800 490 L800 720 L0 720 Z" fill={`url(#${id}-land)`} />
      <ellipse cx="400" cy="560" rx="250" ry="22" fill="#1a140f" opacity="0.22" />
      <path d="M150 520 L650 520 L690 575 L110 575 Z" fill="#d9cbb8" />
      <path d="M110 575 L690 575 L660 608 L140 608 Z" fill="#b5a48f" />
      <path d="M250 360 L470 360 L470 520 L250 520 Z" fill="#f6f1e8" />
      <path d="M470 360 L545 392 L545 548 L470 520 Z" fill="#e3d8c8" />
      <path d="M220 360 L500 360 L545 392 L195 392 Z" fill="#fbf7f1" />
      <path d="M230 328 L490 328 L520 360 L210 360 Z" fill="#fffdf8" />
      <path d="M490 328 L545 360 L500 360 L470 328 Z" fill="#eadfd2" />
      <path d="M520 430 L640 430 L640 520 L520 520 Z" fill="#efe6da" />
      <path d="M640 430 L690 452 L690 542 L640 520 Z" fill="#d8ccbc" />
      <path d="M500 430 L660 430 L690 452 L490 452 Z" fill="#f7f2ea" />
      <path d="M318 430 L402 430 L402 520 L318 520 Z" fill="#2c241c" />
    </svg>
  );
}

function AskStill() {
  return (
    <div className="esi-pair-ask">
      <WorkScene id="ask" dim />
      <div className="esi-pair-ask__sheet">
        <div className="esi-pair-ask__head">
          <p>Ask Doud</p>
          <span>Coming soon</span>
        </div>
        <ul className="esi-pair-ask__modes">
          <Mode name="Talk" icon={<TalkIcon />} />
          <Mode name="Sketch" icon={<SketchIcon />} />
          <Mode name="Point" icon={<PointIcon />} />
          <Mode name="Describe" icon={<DescribeIcon />} />
        </ul>
        <p className="esi-pair-ask__field">What are you trying to do?</p>
      </div>
    </div>
  );
}

function Mode({ name, icon }: { name: string; icon: ReactNode }) {
  return (
    <li>
      {icon}
      <span>{name}</span>
    </li>
  );
}

function TalkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 10v4M9 7v10M13 9v6M17 6v12M21 10v4" />
    </svg>
  );
}

function SketchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4 17.5 15.2 6.3a1.8 1.8 0 0 1 2.5 2.5L6.5 20H4v-2.5Z" />
      <path d="m13.8 7.7 2.5 2.5" />
    </svg>
  );
}

function PointIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M6 4.5 18 12l-6.2 1.2L9.2 19 6 4.5Z" />
    </svg>
  );
}

function DescribeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 7h14M5 12h14M5 17h9" />
    </svg>
  );
}
