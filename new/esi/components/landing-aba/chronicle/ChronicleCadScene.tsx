"use client";

import { LaptopCadWireframe } from "@/components/landing-aba/chronicle/LaptopCadWireframe";
import type { CadStage, ChronicleRelation } from "@/lib/landing/chronicle-timeline";

type Props = {
  relation: ChronicleRelation;
  stage: CadStage;
  lit: number;
};

/** CAD-only drama — no captions; wireframes carry the story. */
export function ChronicleCadScene({ relation, stage, lit }: Props) {
  switch (relation) {
    case "branch":
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--branch">
          <div className="esi-chronicle-cad-scene__branch-source">
            <LaptopCadWireframe variant="main" stage="door" lit={lit} compact idSuffix="src" />
          </div>
          <svg className="esi-chronicle-cad-scene__fork-svg" viewBox="0 0 120 80" aria-hidden>
            <path d="M 60 4 L 60 28 L 18 72" fill="none" stroke="rgba(251,191,36,0.8)" strokeWidth="2" strokeLinecap="round" />
            <path d="M 60 28 L 102 72" fill="none" stroke="rgba(147,197,253,0.85)" strokeWidth="2" strokeLinecap="round" />
            <circle cx="60" cy="28" r="4" fill="#fff" className="esi-chronicle-cad-scene__fork-dot" />
          </svg>
          <div className="esi-chronicle-cad-scene__branch-targets">
            <div className="esi-chronicle-cad-scene__branch-item">
              <LaptopCadWireframe variant="chassis" stage="massing" lit={lit} compact idSuffix="ch" />
            </div>
            <div className="esi-chronicle-cad-scene__branch-item">
              <LaptopCadWireframe variant="display" stage="window" lit={lit} compact idSuffix="dp" />
            </div>
          </div>
        </div>
      );

    case "inherit":
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--inherit">
          <div className="esi-chronicle-cad-scene__inherit-from">
            <LaptopCadWireframe variant="display" stage="window" lit={lit * 0.9} compact idSuffix="inh-f" />
          </div>
          <svg className="esi-chronicle-cad-scene__inherit-arrow" viewBox="0 0 72 28" aria-hidden>
            <path d="M 4 14 L 52 14" stroke="rgba(147,197,253,0.85)" strokeWidth="2" strokeDasharray="4 3" />
            <rect x="54" y="8" width="14" height="12" rx="2" fill="rgba(147,197,253,0.25)" stroke="rgba(147,197,253,0.9)" strokeWidth="1" />
          </svg>
          <div className="esi-chronicle-cad-scene__inherit-to">
            <LaptopCadWireframe variant="merged" stage="window" lit={lit} compact idSuffix="inh-t" />
          </div>
        </div>
      );

    case "unite":
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--unite">
          <div className="esi-chronicle-cad-scene__unite-inputs">
            <div className="esi-chronicle-cad-scene__unite-item">
              <LaptopCadWireframe variant="chassis" stage="trim" lit={lit * 0.9} compact idSuffix="u-c" />
            </div>
            <span className="esi-chronicle-cad-scene__plus" aria-hidden>
              +
            </span>
            <div className="esi-chronicle-cad-scene__unite-item">
              <LaptopCadWireframe variant="display" stage="window" lit={lit * 0.9} compact idSuffix="u-d" />
            </div>
          </div>
          <svg className="esi-chronicle-cad-scene__merge-arrow" viewBox="0 0 40 48" aria-hidden>
            <path d="M 20 4 L 20 44" stroke="rgba(196,181,253,0.85)" strokeWidth="2" />
            <path d="M 20 44 L 14 36 M 20 44 L 26 36" stroke="rgba(196,181,253,0.85)" strokeWidth="2" fill="none" />
          </svg>
          <div className="esi-chronicle-cad-scene__unite-result">
            <LaptopCadWireframe variant="merged" stage={stage} lit={lit} idSuffix="u-m" />
          </div>
        </div>
      );

    case "split":
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--split">
          <div className="esi-chronicle-cad-scene__split-source">
            <LaptopCadWireframe variant="merged" stage="trim" lit={lit * 0.85} compact idSuffix="sp-s" />
          </div>
          <svg className="esi-chronicle-cad-scene__split-svg" viewBox="0 0 120 80" aria-hidden>
            <path d="M 60 4 L 60 24 L 18 72" fill="none" stroke="rgba(110,231,183,0.85)" strokeWidth="2" strokeLinecap="round" />
            <path d="M 60 24 L 102 72" fill="none" stroke="rgba(251,191,36,0.8)" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div className="esi-chronicle-cad-scene__split-targets">
            <div className="esi-chronicle-cad-scene__branch-item">
              <LaptopCadWireframe variant="ship" stage="ship" lit={lit} compact idSuffix="sp-ship" />
            </div>
            <div className="esi-chronicle-cad-scene__branch-item">
              <LaptopCadWireframe variant="chassis" stage="massing" lit={lit * 0.8} compact idSuffix="sp-alt" />
            </div>
          </div>
        </div>
      );

    case "jump":
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--jump">
          <div className="esi-chronicle-cad-scene__jump-ghost" aria-hidden>
            <LaptopCadWireframe variant="merged" stage="trim" lit={lit * 0.35} compact idSuffix="jg" />
          </div>
          <svg className="esi-chronicle-cad-scene__jump-arc" viewBox="0 0 100 40" aria-hidden>
            <path d="M 88 20 C 70 4, 30 4, 12 20" fill="none" stroke="rgba(34,211,238,0.75)" strokeWidth="2" strokeDasharray="5 4" />
            <path d="M 12 20 L 18 16 M 12 20 L 18 24" stroke="rgba(34,211,238,0.75)" strokeWidth="2" fill="none" />
          </svg>
          <div className="esi-chronicle-cad-scene__jump-land">
            <LaptopCadWireframe variant="main" stage={stage} lit={lit} idSuffix="jl" />
          </div>
        </div>
      );

    case "restore":
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--restore">
          <div className="esi-chronicle-cad-scene__restore-future" aria-hidden>
            <LaptopCadWireframe variant="main" stage="door" lit={lit * 0.3} compact idSuffix="rf" />
          </div>
          <svg className="esi-chronicle-cad-scene__restore-arrow" viewBox="0 0 48 24" aria-hidden>
            <path d="M 44 12 L 8 12" stroke="rgba(74,222,128,0.8)" strokeWidth="2" />
            <path d="M 8 12 L 14 8 M 8 12 L 14 16" stroke="rgba(74,222,128,0.8)" strokeWidth="2" fill="none" />
          </svg>
          <div className="esi-chronicle-cad-scene__restore-land">
            <LaptopCadWireframe variant="main" stage={stage} lit={lit} idSuffix="rl" />
          </div>
        </div>
      );

    default:
      return (
        <div className="esi-chronicle-cad-scene esi-chronicle-cad-scene--single">
          <LaptopCadWireframe variant="main" stage={stage} lit={lit} idSuffix="single" />
        </div>
      );
  }
}
