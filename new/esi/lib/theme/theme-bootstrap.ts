/**
 * Pre-paint theme script. The Doud host script only names wedoudin hosts.
 * The Esi script keeps the Esi OS-follow list for esixvv / tryesi deployments.
 */

import { ESI_OS_FOLLOW_HOSTS } from "@/lib/config/esi-os-follow-hosts";
import { isDoudMarketingHost } from "@/lib/config/public-hosts";

const DOUD_BOOTSTRAP = `(function(){try{var host0=location.hostname;if(host0==="nanaabaturkson.com"||host0==="www.nanaabaturkson.com"){document.documentElement.dataset.esiTheme="light";document.documentElement.style.colorScheme="light";document.documentElement.classList.add("nat-host");return;}function cookie(name){var m=document.cookie.match(new RegExp("(?:^|; )"+name+"=([^;]*)"));return m?decodeURIComponent(m[1]):""}var p=new URLSearchParams(location.search),t=p.get("doud-theme")||p.get("esi-theme"),path=location.pathname||"/",host=location.hostname,followOs=host==="wedoudin.com"||host==="www.wedoudin.com"||host==="localhost"||host==="127.0.0.1";if(t!=="light"&&t!=="dark"){var saved=cookie("doud-theme")||cookie("esi-theme");if(saved==="light"||saved==="dark")t=saved}if(t!=="light"&&t!=="dark"){var marketingLight=path==="/"||/^\\/(meet-doud|waitlist|about|ooo|login|legal|joindoudcampus|careers|sneak-peek|becoming-doud|doudt-click)(\\/|$)/.test(path);t=(marketingLight&&!followOs)?"light":(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}document.documentElement.dataset.doudTheme=t;delete document.documentElement.dataset.esiTheme;document.documentElement.style.colorScheme=t;document.cookie="doud-theme="+t+"; path=/; max-age=31536000; SameSite=Lax";if(p.get("embed")==="1")document.documentElement.classList.add("doud-embed-root")}catch(e){}})();`;

function esiBootstrap(): string {
  const follow = JSON.stringify(ESI_OS_FOLLOW_HOSTS);
    return `(function(){try{var host0=location.hostname;if(host0==="nanaabaturkson.com"||host0==="www.nanaabaturkson.com"){document.documentElement.dataset.esiTheme="light";document.documentElement.style.colorScheme="light";document.documentElement.classList.add("nat-host");return;}var FOLLOW=${follow};var p=new URLSearchParams(location.search),t=p.get("esi-theme"),path=location.pathname||"/",host=location.hostname,followOs=FOLLOW.indexOf(host)!==-1||host.indexOf("esi-test-git-")===0||host.indexOf("esi-main-git-")===0;if(t!=="light"&&t!=="dark"){var marketingLight=path==="/"||/^\\/(meet-doud|waitlist|about|ooo|login|legal|joindoudcampus|careers|sneak-peek|becoming-doud|doudt-click)(\\/|$)/.test(path);t=marketingLight?"light":(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}document.documentElement.dataset.esiTheme=t;document.documentElement.style.colorScheme=t;document.cookie="esi-theme="+t+"; path=/; max-age=31536000; SameSite=Lax";if(p.get("embed")==="1")document.documentElement.classList.add("esi-embed-root")}catch(e){}})();`;
}

/** Inline script for this request host. Doud HTML does not contain the Esi host list. */
export function themeBootstrapForHost(host: string | null | undefined): string {
  if (isDoudMarketingHost(host)) return DOUD_BOOTSTRAP;
  return esiBootstrap();
}

export function themeScriptId(host: string | null | undefined): string {
  return isDoudMarketingHost(host) ? "doud-theme-bootstrap" : "esi-theme-bootstrap";
}
