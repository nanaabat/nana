import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ShellProps = Omit<ComponentPropsWithoutRef<"section">, "className"> & {
  className?: string;
  children: ReactNode;
};

/** Vertical band: horizontal padding + section scroll margin. Children own max-width. */
export function LandingSection({ id, className = "", children, ...rest }: ShellProps) {
  return (
    <section
      id={id}
      className={`esi-landing__band scroll-mt-20 px-6 py-12 md:px-10 md:py-16 ${className}`.trim()}
      {...rest}
    >
      {children}
    </section>
  );
}

type IntroProps = {
  eyebrow?: string;
  title?: string;
  intro?: string;
  /** For `aria-labelledby` on wrapping `<section>` */
  titleId?: string;
  /** Extra margin below intro block */
  className?: string;
};

/** Centered headline stack — reuse under `max-w-5xl` or alone in narrow sections */
export function LandingIntro({ eyebrow, title, intro, titleId, className = "" }: IntroProps) {
  if (!eyebrow && !title && !intro) return null;
  return (
    <div className={`mx-auto max-w-3xl text-center ${className}`.trim()}>
      {eyebrow ? (
        <p className="text-sm uppercase tracking-[0.18em] text-[var(--esi-text)]">{eyebrow}</p>
      ) : null}
      {title ? (
        <h2
          id={titleId}
          className={`${eyebrow ? "mt-4" : ""} text-3xl font-semibold tracking-tight text-[var(--esi-text)]`.trim()}
        >
          {title}
        </h2>
      ) : null}
      {intro ? (
        <p className="mt-4 text-lg leading-8 text-[var(--esi-text-muted)]">{intro}</p>
      ) : null}
    </div>
  );
}
