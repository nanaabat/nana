"use client";

import { useCallback, useEffect, useState } from "react";
import { chatExternalLinks } from "@/lib/chat/external-links";
import {
  isBrowserNotificationSupported,
  readBrowserNotifyEnabled,
  requestBrowserNotificationPermission,
  writeBrowserNotifyEnabled,
} from "@/lib/chat/browser-notifications";

type Props = {
  channelLabel: string;
  context: "lounge" | "team";
};

export function ChatAlertsBar({ channelLabel, context }: Props) {
  const [notifyOn, setNotifyOn] = useState(false);
  const [notifyState, setNotifyState] = useState<"idle" | "denied" | "unsupported">("idle");
  const links = chatExternalLinks(channelLabel, context);

  useEffect(() => {
    setNotifyOn(readBrowserNotifyEnabled());
    if (!isBrowserNotificationSupported()) setNotifyState("unsupported");
  }, []);

  const toggleNotify = useCallback(async () => {
    if (!isBrowserNotificationSupported()) {
      setNotifyState("unsupported");
      return;
    }
    if (notifyOn) {
      writeBrowserNotifyEnabled(false);
      setNotifyOn(false);
      return;
    }
    const perm = await requestBrowserNotificationPermission();
    if (perm === "granted") {
      writeBrowserNotifyEnabled(true);
      setNotifyOn(true);
      setNotifyState("idle");
    } else if (perm === "denied") {
      setNotifyState("denied");
    }
  }, [notifyOn]);

  return (
    <div className="esi-chat-alerts">
      <div className="esi-chat-alerts__row">
        <button
          type="button"
          className={`esi-chat-alerts__btn${notifyOn ? " is-on" : ""}`}
          onClick={() => void toggleNotify()}
          disabled={notifyState === "unsupported"}
          title="Browser pop-ups when someone replies (tab in background)"
        >
          🔔 {notifyOn ? "Alerts on" : "Enable alerts"}
        </button>

        <a
          href={links.video_meet_url}
          target="_blank"
          rel="noopener noreferrer"
          className="esi-chat-alerts__btn esi-chat-alerts__link"
          title="Start a Google Meet room for this channel"
        >
          📹 Video call
        </a>

        {links.whatsapp_url ? (
          <a
            href={links.whatsapp_url}
            target="_blank"
            rel="noopener noreferrer"
            className="esi-chat-alerts__btn esi-chat-alerts__link"
            title="Open WhatsApp to message the team"
          >
            WhatsApp
          </a>
        ) : null}

        {links.imessage_url ? (
          <a
            href={links.imessage_url}
            className="esi-chat-alerts__btn esi-chat-alerts__link"
            title="Open Messages / iMessage to text the team"
          >
            iMessage
          </a>
        ) : null}
      </div>

      <p className="esi-chat-alerts__hint">
        Alerts work like iMessage pop-ups in your browser. Email is sent when someone replies to your thread.
        {notifyState === "denied" ? (
          <>
            {" "}
            Notifications blocked — allow them in browser settings for{" "}
            <strong>{typeof window !== "undefined" ? window.location.hostname : "this site"}</strong>.
          </>
        ) : null}
        {!links.whatsapp_url && !links.imessage_url ? (
          <> Set <code>ESI_CHAT_WHATSAPP_E164</code> on Vercel to enable WhatsApp / iMessage shortcuts.</>
        ) : null}
      </p>
    </div>
  );
}
