import Link from "next/link";
import { PHYSICAL_OS } from "@/lib/copy/physical-os";
import "./esi-worlds.css";

const STEPS = [
  {
    id: "esi-system",
    index: "01",
    title: "One operating system.",
    line: "Esi is the operating system for physical systems.",
    tone: "sage",
    mark: "light",
  },
  {
    id: "esi-runs",
    index: "02",
    title: "It runs the machine.",
    line: "Sensors, actuators, controllers, and the software that drives them.",
    tone: "forest",
    mark: "dark",
  },
  {
    id: "esi-does",
    index: "03",
    title: "Physical work, coordinated.",
    line: "Programmable, intelligent, and coordinated. A car, an engine, a plane, or a robot is only an example.",
    tone: "cream",
    mark: "light",
  },
] as const;

export function EsiWorlds() {
  return (
    <div className="esi-worlds">
      {STEPS.map((step) => (
        <section
          key={step.id}
          id={step.id}
          className={`esi-step esi-step--${step.tone}`}
          aria-labelledby={`${step.id}-title`}
        >
          <div className="esi-step__copy">
            <p className="esi-step__index">{step.index}</p>
            <h2 id={`${step.id}-title`}>{step.title}</h2>
            <p>{step.line}</p>
          </div>
          <img
            className="esi-step__mark"
            src={step.mark === "dark" ? "/brand/esi-mark-dark-theme.svg" : "/brand/esi-mark-light-theme.svg"}
            alt=""
          />
        </section>
      ))}

      <section className="esi-step esi-step--close" aria-labelledby="esi-worlds-close">
        <div className="esi-step__copy">
          <h2 id="esi-worlds-close">{PHYSICAL_OS.headline}.</h2>
          <p>{PHYSICAL_OS.line}</p>
        </div>
        <div className="esi-step__actions">
          <Link href="/contact-sales" className="esi-step__btn">
            Book a time
          </Link>
          <Link href="/begin" className="esi-step__btn esi-step__btn--solid">
            Join
          </Link>
        </div>
      </section>
    </div>
  );
}
