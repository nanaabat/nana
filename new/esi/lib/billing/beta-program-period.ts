/** Pure helpers for beta program window vs Stripe / complimentary periods. */

/** Align program_ends_at to at least the Stripe billing period end. */
export function nextProgramEndFromStripe(params: {
  programEndsAt: string | null | undefined;
  stripePeriodEnd: string;
}): string {
  const programMs = params.programEndsAt ? Date.parse(params.programEndsAt) : 0;
  const stripeMs = Date.parse(params.stripePeriodEnd);
  const safeProgram = Number.isFinite(programMs) ? programMs : 0;
  const safeStripe = Number.isFinite(stripeMs) ? stripeMs : 0;
  return new Date(Math.max(safeProgram, safeStripe)).toISOString();
}
