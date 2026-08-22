import { isIi1BrandPath, isIi1ProductHost } from "@/lib/config/public-hosts";

/** Front door: ii.tryesi.com, /ii.i, /II.I, /ii, /III */
export function isIi1FrontDoor(hostname: string, pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (isIi1ProductHost(hostname) && path === "/") return true;
  return isIi1BrandPath(pathname) || isIi1BrandPath(path);
}

/** Unsigned: welcome. Session present: feed (welcome still claims handle if needed). */
export function ii1FrontDoorDestination(hasSession: boolean): "/welcome" | "/explore" {
  return hasSession ? "/explore" : "/welcome";
}
