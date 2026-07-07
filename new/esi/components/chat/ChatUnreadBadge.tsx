type Props = {
  count?: number;
};

export function ChatUnreadBadge({ count }: Props) {
  if (!count) return null;
  return <span className="esi-chat-unread-badge">{count > 99 ? "99+" : count}</span>;
}
