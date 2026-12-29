"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import styles from "@/styles/admin/support.module.css";
import ui from "@/styles/admin/ui.module.css";
import { ActionButton } from "./actions";
import { StatusPill } from "./ui";

type Message = {
  id: string;
  sender: "CUSTOMER" | "AGENT";
  body: string;
  createdAt: string;
  author: string | null;
};

type Status = "OPEN" | "CLOSED";

const POLL_MS = 4000;

function merge(current: Message[], incoming: Message[]) {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Re-renders the server components (list, badges) every few seconds while the tab is visible. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}

/** One conversation: the history, live updates every few seconds, and the reply box. */
export function AdminChat({
  id,
  name,
  email,
  customerHref,
  startedAt,
  status: initialStatus,
  messages: initialMessages,
}: {
  id: string;
  name: string;
  email: string;
  customerHref: string | null;
  startedAt: string;
  status: Status;
  messages: Message[];
}) {
  const toast = useToast();
  const [messages, setMessages] = useState(initialMessages);
  const [status, setStatus] = useState(initialStatus);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const lastAt = useRef(initialMessages.at(-1)?.createdAt);

  // Server refreshes (AutoRefresh, close/reopen) bring a new status.
  useEffect(() => setStatus(initialStatus), [initialStatus]);

  useEffect(() => {
    lastAt.current = messages.at(-1)?.createdAt;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const after = lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : "";
      const result = await api<{ status: Status; messages: Message[] }>(`/admin/support/${id}/messages${after}`);
      if (!result.ok) return;
      setStatus(result.data.status);
      setMessages((current) => merge(current, result.data.messages));
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id]);

  async function send() {
    const body = draft.trim();
    if (!body || pending) return;
    setPending(true);
    const result = await api<Message>(`/admin/support/${id}/messages`, { body: { body } });
    setPending(false);
    if (!result.ok) return toast(result.error.message, "error");
    setDraft("");
    setStatus("OPEN");
    setMessages((current) => merge(current, [result.data]));
  }

  return (
    <section className={`${ui.card} ${styles.chat}`} aria-label={`Chat with ${name}`}>
      <header className={styles.chatHead}>
        <div>
          <p className={styles.chatName}>{name}</p>
          <p className={ui.subtle}>
            <a href={`mailto:${email}`}>{email}</a>
            {customerHref ? (
              <>
                {" · "}
                <a href={customerHref}>Customer account</a>
              </>
            ) : (
              " · Guest"
            )}
            {" · started "}
            {formatDateTime(new Date(startedAt))}
          </p>
        </div>
        <div className={styles.chatActions}>
          <StatusPill status={status} />
          {status === "OPEN" ? (
            <ActionButton endpoint={`/admin/support/${id}/close`} size="small" success="Chat closed">
              Close chat
            </ActionButton>
          ) : (
            <ActionButton endpoint={`/admin/support/${id}/reopen`} size="small" success="Chat reopened">
              Reopen
            </ActionButton>
          )}
        </div>
      </header>

      <ol ref={listRef} className={styles.messages}>
        {messages.map((message) => (
          <li key={message.id} className={styles.message} data-sender={message.sender}>
            <p className={styles.bubble} dir="auto">{message.body}</p>
            <span className={styles.meta}>
              {message.sender === "AGENT" ? (message.author ?? "Team") : name} · {formatDateTime(new Date(message.createdAt))}
            </span>
          </li>
        ))}
      </ol>

      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <textarea
          className={`${ui.input} ${styles.composerInput}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
          placeholder={status === "CLOSED" ? "Replying reopens the chat…" : "Write a reply… (Enter to send, Shift+Enter for a new line)"}
          aria-label="Reply"
          rows={2}
          maxLength={2000}
        />
        <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={pending || !draft.trim()}>
          {pending ? "Sending…" : "Send"}
        </button>
      </form>
    </section>
  );
}
