/** Instagram /embed URL for a post or reel. Other hosts stay as plain links. */
export function instagramEmbedSrc(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== "instagram.com" && host !== "www.instagram.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if ((parts[0] === "reel" || parts[0] === "p") && parts[1]) {
    return `https://www.instagram.com/${parts[0]}/${parts[1]}/embed`;
  }
  return null;
}
