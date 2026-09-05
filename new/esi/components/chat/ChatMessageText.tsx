"use client";

import { useMemo } from "react";
import { lineDisplayBody } from "@/lib/chat/line-privacy";
import { handlesForMember, segmentMessageBody } from "@/lib/chat/mentions";

type Member = { email: string; name: string; handles?: string[] };

type Props = {
  body: string;
  roster?: Member[];
  className?: string;
};

export function ChatMessageText({ body, roster, className = "esi-beta-slack__msg-text" }: Props) {
  const knownHandles = useMemo(() => {
    if (!roster?.length) return undefined;
    const set = new Set<string>();
    for (const member of roster) {
      const handles = member.handles?.length
        ? member.handles
        : handlesForMember(member.email, member.name);
      for (const handle of handles) {
        set.add(handle);
      }
    }
    return set;
  }, [roster]);

  const segments = segmentMessageBody(lineDisplayBody(body), knownHandles);

  return (
    <p className={className}>
      {segments.map((seg, i) =>
        seg.type === "mention" ? (
          <span key={i} className="esi-chat-mention">
            {seg.value}
          </span>
        ) : (
          <span key={i}>{seg.value}</span>
        )
      )}
    </p>
  );
}
