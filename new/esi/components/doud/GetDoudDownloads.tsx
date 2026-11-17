"use client";

import { useEffect, useState } from "react";
import {
  DOUD_DOWNLOAD_PLATFORMS,
  DOUD_PLATFORM_INFO,
  detectDoudPlatform,
  doudDownloadHref,
  type DoudDownloadOs,
  type DoudDownloadPlatform,
} from "@/lib/doud/download-platforms";

type UaDataLike = {
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string; platform?: string }>;
};

const OS_ORDER: { os: DoudDownloadOs; title: string }[] = [
  { os: "mac", title: "Mac" },
  { os: "windows", title: "Windows" },
  { os: "linux", title: "Linux" },
];

/** Separate buttons per platform; the one matching this computer is highlighted. */
export function GetDoudDownloads() {
  const [detected, setDetected] = useState<DoudDownloadPlatform | null>(null);

  useEffect(() => {
    let alive = true;
    const nav = navigator as Navigator & { userAgentData?: UaDataLike };
    const detect = async () => {
      const ua = nav.userAgent;
      const data = nav.userAgentData;
      let platform = data?.platform ?? null;
      let architecture: string | null = null;
      if (data?.getHighEntropyValues) {
        try {
          const v = await data.getHighEntropyValues(["architecture", "platform"]);
          platform = v.platform ?? platform;
          architecture = v.architecture ?? null;
        } catch {
          // Low-entropy UA is enough to pick the OS.
        }
      }
      if (alive) setDetected(detectDoudPlatform(ua, { platform, architecture }));
    };
    void detect();
    return () => {
      alive = false;
    };
  }, []);

  const primary = detected ? DOUD_PLATFORM_INFO[detected] : null;

  return (
    <section className="esi-get-doud__downloads" aria-labelledby="get-doud-title">
      <p className="esi-get-doud__kicker">Doud Desktop Host</p>
      <h1 id="get-doud-title" className="esi-get-doud__title">
        Get Doud.
      </h1>
      {primary ? (
        <div className="esi-get-doud__primary">
          <a href={doudDownloadHref(primary.id)} className="esi-get-doud__cta" data-platform={primary.id}>
            Download for {primary.label}
          </a>
          <p className="esi-get-doud__fine">{primary.detail}</p>
        </div>
      ) : (
        <p className="esi-get-doud__body">Pick the installer for your computer.</p>
      )}

      <div className="esi-get-doud__grid">
        {OS_ORDER.map(({ os, title }) => (
          <div key={os} className="esi-get-doud__group">
            <h2 className="esi-get-doud__group-title">{title}</h2>
            <ul className="esi-get-doud__list">
              {DOUD_DOWNLOAD_PLATFORMS.filter((id) => DOUD_PLATFORM_INFO[id].os === os).map((id) => {
                const info = DOUD_PLATFORM_INFO[id];
                const current = id === detected;
                return (
                  <li key={id}>
                    <a
                      href={doudDownloadHref(id)}
                      className={`esi-get-doud__option${current ? " is-current" : ""}`}
                      aria-current={current ? "true" : undefined}
                      data-platform={id}
                    >
                      <span className="esi-get-doud__option-label">{info.label}</span>
                      <span className="esi-get-doud__option-detail">{info.detail}</span>
                      {current ? <span className="esi-get-doud__badge">This computer</span> : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="esi-get-doud__fine">
        Links are private to your account and expire after a few minutes.
      </p>
    </section>
  );
}
