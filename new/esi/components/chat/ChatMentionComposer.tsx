"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { handlesForMember } from "@/lib/chat/mentions";

type Member = { email: string; name: string; handles?: string[] };

type Props = {
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  roster: Member[];
  disabled?: boolean;
  placeholder?: string;
  rows?: number;
};

export function ChatMentionComposer({
  value,
  onChange,
  onKeyDown,
  roster,
  disabled,
  placeholder,
  rows = 2,
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [menu, setMenu] = useState<{ query: string; start: number; index: number } | null>(null);

  const suggestions = useMemo(() => {
    if (!menu) return [];
    const q = menu.query.toLowerCase();
    return roster
      .map((member) => ({
        member,
        handle:
          member.handles?.[0] ??
          handlesForMember(member.email, member.name)[0] ??
          "",
      }))
      .filter(
        ({ member, handle }) =>
          handle && (!q || handle.includes(q) || member.name.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [menu, roster]);

  const updateMentionMenu = useCallback((text: string, caret: number) => {
    const before = text.slice(0, caret);
    const match = before.match(/@([a-zA-Z0-9._-]*)$/);
    if (match) {
      setMenu({ query: match[1] ?? "", start: caret - match[0].length, index: 0 });
    } else {
      setMenu(null);
    }
  }, []);

  function insertMention(handle: string) {
    if (!menu || !textareaRef.current) return;
    const caret = textareaRef.current.selectionStart ?? value.length;
    const before = value.slice(0, menu.start);
    const after = value.slice(caret);
    const insertion = `@${handle} `;
    const next = before + insertion + after;
    onChange(next);
    setMenu(null);
    requestAnimationFrame(() => {
      const pos = before.length + insertion.length;
      textareaRef.current?.setSelectionRange(pos, pos);
      textareaRef.current?.focus();
    });
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    onChange(e.target.value);
    updateMentionMenu(e.target.value, e.target.selectionStart ?? e.target.value.length);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (menu && suggestions.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMenu((m) => (m ? { ...m, index: Math.min(m.index + 1, suggestions.length - 1) } : null));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMenu((m) => (m ? { ...m, index: Math.max(m.index - 1, 0) } : null));
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const pick = suggestions[menu.index];
        if (pick) insertMention(pick.handle);
        return;
      }
      if (e.key === "Escape") {
        setMenu(null);
        return;
      }
    }
    onKeyDown?.(e);
  }

  return (
    <div className="esi-chat-composer-wrap">
      <textarea
        ref={textareaRef}
        rows={rows}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onClick={(e) =>
          updateMentionMenu(value, (e.target as HTMLTextAreaElement).selectionStart ?? 0)
        }
        placeholder={placeholder}
        disabled={disabled}
      />
      {menu && suggestions.length ? (
        <ul className="esi-chat-mention-menu" role="listbox">
          {suggestions.map(({ member, handle }, i) => (
            <li key={member.email}>
              <button
                type="button"
                role="option"
                aria-selected={i === menu.index}
                className={i === menu.index ? "is-active" : undefined}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(handle);
                }}
              >
                @{handle} <span>{member.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
