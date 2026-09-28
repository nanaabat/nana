import { isEduEmail } from "@/lib/doud-campus/program";

/** One Doud Campus account: school email from Join, plus the Google identity that signed in. */
export type StoredCampusAccount = {
  schoolEmail: string;
  userId: string;
  googleEmail: string;
};

/**
 * Keep the school address and the Google identity together.
 * The Google email does not have to be .edu, and it does not have to match the school email.
 */
export function storeCampusAccount(input: {
  schoolEmail: string;
  userId: string;
  googleEmail: string;
}): StoredCampusAccount | null {
  const schoolEmail = input.schoolEmail.trim().toLowerCase();
  const userId = input.userId.trim();
  const googleEmail = input.googleEmail.trim().toLowerCase();
  if (!isEduEmail(schoolEmail) || !userId || !googleEmail.includes("@")) return null;
  return { schoolEmail, userId, googleEmail };
}

/** Return visits use the linked Google user id. They do not compare Google email to school email. */
export function findStoredCampusAccount(
  rows: readonly StoredCampusAccount[],
  userId: string,
): StoredCampusAccount | null {
  const id = userId.trim();
  if (!id) return null;
  return rows.find((row) => row.userId === id) ?? null;
}
