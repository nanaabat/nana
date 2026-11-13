/** How a Let's Play username and email attach to an existing player row. */
export function playerClaimPlan(input: {
  email: string;
  username: string;
  userId: string;
  byEmail: { username: string; userId: string | null } | null;
  byUsername: { email: string } | null;
}): "link" | "rename" | "insert" | "username" | "email" {
  const { email, username, userId, byEmail, byUsername } = input;
  if (byUsername && byUsername.email !== email) return "username";
  if (!byEmail) return "insert";
  if (byEmail.userId && byEmail.userId !== userId) return "email";
  if (byEmail.username === username) return "link";
  if (!byEmail.userId) return "rename";
  return "email";
}
