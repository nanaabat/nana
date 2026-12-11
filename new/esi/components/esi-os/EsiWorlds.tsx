"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { PHYSICAL_OS } from "@/lib/copy/physical-os";
import "./esi-worlds.css";

const WORLDS = [
  {
    id: "esi-car",
    index: "01",
    name: "Cars",
    title: "The car is one system.",
    accent: "Esi drives it.",
    body: "Esi sits between the vehicle hardware and the driving software. Steering, brakes, motors, and the planner share one runtime.",
    hardware: ["Steer", "Brakes", "Motors", "Battery"],
    software: ["Perception", "Planner", "Vehicle runtime"],
  },
  {
    id: "esi-engine",
    index: "02",
    name: "Engines",
    title: "The engine stays in time.",
    accent: "Esi times it.",
    body: "Crank, fuel, spark, and cooling are hardware. Esi is the control law that keeps them coordinated, cycle by cycle.",
    hardware: ["Crank", "Fuel", "Spark", "Cooling"],
    software: ["Sensor bus", "Control law", "Actuator map"],
  },
  {
    id: "esi-plane",
    index: "03",
    name: "Planes",
    title: "The airframe is addressable.",
    accent: "Esi flies it.",
    body: "Surfaces, engines, and navigation are one machine. Esi runs guidance and flight controls on the same system as the hardware.",
    hardware: ["Surfaces", "Engines", "Air data", "Gear"],
    software: ["Guidance", "Navigation", "Flight controls"],
  },
  {
    id: "esi-robot",
    index: "04",
    name: "Robots",
    title: "The arm is a program.",
    accent: "Esi moves it.",
    body: "Joints, gripper, and perception share a clock. Esi turns a trajectory into torque, and torque back into a reported pose.",
    hardware: ["Joints", "Gripper", "Encoders", "IO"],
    software: ["Perception", "Motion", "Runtime"],
  },
] as const;

export function EsiWorlds() {
  return (
    <div className="esi-worlds">
      <section className="esi-worlds__band" aria-labelledby="esi-system-title">
        <p className="esi-worlds__kicker">Esi</p>
        <h2 id="esi-system-title">
          Hardware and <span>software</span>, one operating system.
        </h2>
        <p>
          Esi runs physical systems. Each world below is a demo of that system under Esi: the machine, the software, and the live signals between them.
        </p>
        <ol className="esi-worlds__index">
          {WORLDS.map((world) => (
            <li key={world.id}>
              <a href={`#${world.id}`}>
                <span>{world.index}</span>
                {world.name}
              </a>
            </li>
          ))}
        </ol>
      </section>

      {WORLDS.map((world) => (
        <section key={world.id} id={world.id} className="esi-world" aria-labelledby={`${world.id}-title`}>
          <div className="esi-world__copy">
            <p className="esi-world__index">{world.index} / {world.name}</p>
            <h2 id={`${world.id}-title`}>
              {world.title} <span>{world.accent}</span>
            </h2>
            <p>{world.body}</p>
            <div className="esi-world__split">
              <div>
                <p>Hardware</p>
                <ul>
                  {world.hardware.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p>Software</p>
                <ul>
                  {world.software.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <Demo world={world.id} />
        </section>
      ))}

      <section className="esi-worlds__close" aria-labelledby="esi-worlds-close">
        <h2 id="esi-worlds-close">{PHYSICAL_OS.headline}.</h2>
        <p>{PHYSICAL_OS.line}</p>
        <p>{PHYSICAL_OS.subline}</p>
        <div className="esi-worlds__actions">
          <Link href="/contact-sales" className="esi-worlds__btn">
            Book a time
          </Link>
          <Link href="/begin" className="esi-worlds__btn esi-worlds__btn--solid">
            Join
          </Link>
        </div>
      </section>
    </div>
  );
}

function Demo({ world }: { world: (typeof WORLDS)[number]["id"] }) {
  if (world === "esi-car") return <CarDemo />;
  if (world === "esi-engine") return <EngineDemo />;
  if (world === "esi-plane") return <PlaneDemo />;
  return <RobotDemo />;
}

function Panel({
  kicker,
  children,
  meters,
}: {
  kicker: string;
  children: ReactNode;
  meters: readonly { label: string; value: string }[];
}) {
  return (
    <div className="esi-panel" aria-hidden="true">
      <header>
        <span>{kicker}</span>
        <span className="esi-panel__live">Live demo</span>
      </header>
      <div className="esi-panel__stage">{children}</div>
      <dl className="esi-panel__meters">
        {meters.map((meter) => (
          <div key={meter.label}>
            <dt>{meter.label}</dt>
            <dd>{meter.value}</dd>
          </div>
        ))}
      </dl>
      <div className="esi-panel__graph" />
    </div>
  );
}

function CarDemo() {
  return (
    <Panel
      kicker="Esi · Car"
      meters={[
        { label: "Speed", value: "86 km/h" },
        { label: "Torque", value: "214 Nm" },
        { label: "Steer", value: "+3.2°" },
        { label: "Pack", value: "41°C" },
      ]}
    >
      <svg className="esi-schematic" viewBox="0 0 640 280">
        <path className="esi-schematic__body" d="M70 190 H150 L190 140 H360 L410 120 H520 L560 160 H590 V190 H540 a28 28 0 0 1-56 0 H210 a28 28 0 0 1-56 0 H70 Z" />
        <path className="esi-schematic__glass" d="M200 142 H350 L396 124 H430" />
        <rect className="esi-schematic__pack" x="230" y="168" width="120" height="16" rx="3" />
        <circle className="esi-wheel" cx="154" cy="190" r="26" />
        <circle className="esi-wheel" cx="512" cy="190" r="26" />
        <path className="esi-signal" d="M250 176 H430" />
      </svg>
    </Panel>
  );
}

function EngineDemo() {
  return (
    <Panel
      kicker="Esi · Engine"
      meters={[
        { label: "RPM", value: "4,280" },
        { label: "MAP", value: "86 kPa" },
        { label: "Lambda", value: "1.00" },
        { label: "Coolant", value: "91°C" },
      ]}
    >
      <svg className="esi-schematic" viewBox="0 0 640 280">
        <rect className="esi-schematic__body" x="160" y="70" width="320" height="160" rx="16" />
        <rect className="esi-piston" x="292" y="96" width="56" height="70" rx="6" />
        <circle className="esi-schematic__crank" cx="320" cy="196" r="22" />
        <path className="esi-signal" d="M180 196 H250" />
        <path className="esi-signal esi-signal--delay" d="M390 196 H470" />
      </svg>
    </Panel>
  );
}

function PlaneDemo() {
  return (
    <Panel
      kicker="Esi · Plane"
      meters={[
        { label: "Alt", value: "8,200 ft" },
        { label: "IAS", value: "240 kt" },
        { label: "Pitch", value: "+2.1°" },
        { label: "N1", value: "94%" },
      ]}
    >
      <svg className="esi-schematic" viewBox="0 0 640 280">
        <path className="esi-schematic__body" d="M80 150 H250 L300 118 H470 L560 150 H590 L560 168 H470 L430 196 H300 L250 168 H80 Z" />
        <path className="esi-wing" d="M300 146 L180 70 H230 L340 146" />
        <path className="esi-wing esi-wing--right" d="M340 146 L500 78 H450 L310 146" />
        <path className="esi-signal" d="M120 150 H250" />
      </svg>
    </Panel>
  );
}

function RobotDemo() {
  return (
    <Panel
      kicker="Esi · Robot"
      meters={[
        { label: "J1", value: "18°" },
        { label: "J2", value: "64°" },
        { label: "J3", value: "-22°" },
        { label: "Grip", value: "41 N" },
      ]}
    >
      <svg className="esi-schematic" viewBox="0 0 640 280">
        <rect className="esi-schematic__body" x="250" y="210" width="140" height="28" rx="6" />
        <g className="esi-arm">
          <line x1="320" y1="210" x2="320" y2="120" />
          <circle cx="320" cy="120" r="8" />
          <g className="esi-forearm">
            <line x1="320" y1="120" x2="430" y2="90" />
            <circle cx="430" cy="90" r="7" />
          </g>
        </g>
        <path className="esi-signal" d="M160 224 H250" />
      </svg>
    </Panel>
  );
}
