const STORAGE_KEY = "esi_chat_browser_notify";

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function readBrowserNotifyEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeBrowserNotifyEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!isBrowserNotificationSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return Notification.requestPermission();
}

export function showBrowserChatNotification(input: {
  title: string;
  body: string;
  tag?: string;
  href?: string;
}): void {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission !== "granted") return;
  if (!readBrowserNotifyEnabled()) return;
  if (typeof document !== "undefined" && !document.hidden) return;

  try {
    const n = new Notification(input.title, {
      body: input.body.slice(0, 240),
      tag: input.tag,
      icon: "/favicon.ico",
    });
    n.onclick = () => {
      window.focus();
      if (input.href) window.location.href = input.href;
      n.close();
    };
  } catch {
    /* Safari / permission edge cases */
  }
}

export type NotifiableMessage = {
  id: string;
  type: string;
  author_email?: string;
  author_name: string;
  body: string;
  thread_title?: string;
};

export function pickMessagesForNotification(
  incoming: NotifiableMessage[],
  seenIds: Set<string>,
  userEmail: string
): NotifiableMessage[] {
  const me = userEmail.trim().toLowerCase();
  return incoming.filter((m) => {
    if (seenIds.has(m.id)) return false;
    const author = m.author_email?.trim().toLowerCase();
    if (author && author === me) return false;
    return true;
  });
}

export function notificationCopy(
  msg: NotifiableMessage,
  channelLabel: string
): { title: string; body: string } {
  const label = channelLabel.startsWith("@") ? channelLabel : `#${channelLabel.replace(/^#/, "")}`;
  if (msg.type === "reply") {
    return {
      title: `Reply in ${label}`,
      body: `${msg.author_name}: ${msg.body.slice(0, 120)}`,
    };
  }
  return {
    title: label.startsWith("@") ? `Message from ${label.slice(1)}` : label,
    body: `${msg.author_name}: ${msg.body.slice(0, 120)}`,
  };
}
