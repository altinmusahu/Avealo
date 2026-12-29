"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chat, Close, Send, WhatsApp } from "@/components/ui/icons";
import { useApi, useLocale, useMessages } from "@/lib/i18n/client";
import { LOCALE_META } from "@/lib/i18n/config";
import { plural, rich } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/routes";
import { OPEN_SUPPORT_CHAT } from "@/lib/support";
import styles from "@/styles/support/support-widget.module.css";

type Message = {
  id: string;
  sender: "CUSTOMER" | "AGENT";
  body: string;
  createdAt: string;
};

type Poll = {
  conversation: { id: string; status: "OPEN" | "CLOSED"; name: string } | null;
  messages: Message[];
  unread: number;
};

type View = "closed" | "chat";

/** Set once this browser has started a chat, so other visitors' pages never poll. */
const HAS_CHAT_KEY = "avealo_has_chat";
/** While the chat window is open and the tab visible. */
const OPEN_POLL_MS = 4000;
/** While closed: only to keep the unread badge current. */
const BADGE_POLL_MS = 45_000;

function merge(current: Message[], incoming: Message[]) {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * The floating support buttons on every public page: WhatsApp on top (when
 * WHATSAPP_NUMBER is set) and the web chat below it. The chat polls the API
 * every few seconds while it's open.
 */
export function SupportWidget({ whatsapp, signedIn }: { whatsapp: string | null; signedIn: boolean }) {
  const api = useApi();
  const { support: t } = useMessages();
  const locale = useLocale();
  const [view, setView] = useState<View>("closed");
  const [poll, setPoll] = useState<Poll | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [offline, setOffline] = useState(false);
  /** The customer chose "Start a new chat" under a closed one. */
  const [fresh, setFresh] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const chatOpen = view === "chat";
  const lastAt = messages.at(-1)?.createdAt;

  const refresh = useCallback(
    async (full = false) => {
      const params = new URLSearchParams();
      if (!full && lastAt) params.set("after", lastAt);
      if (chatOpen) params.set("seen", "1");
      const query = params.toString();
      const result = await api<Poll>(`/support/chat${query ? `?${query}` : ""}`);
      if (!result.ok) {
        setOffline(result.error.code === "NETWORK_ERROR" || result.error.code === "INTERNAL_ERROR");
        return;
      }
      setOffline(false);
      setPoll(result.data);
      setMessages((current) => {
        // A different conversation (a new chat after a closed one): start over.
        if (full || (current.length > 0 && result.data.conversation?.id !== poll?.conversation?.id)) {
          return result.data.messages;
        }
        return merge(current, result.data.messages);
      });
    },
    [api, chatOpen, lastAt, poll?.conversation?.id],
  );
  // The polling loop below outlives renders; it always calls the latest refresh.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  // Open from ?chat=open (the reply email links there) or from any "Chat with us" button.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("chat") === "open") {
      setView("chat");
      url.searchParams.delete("chat");
      window.history.replaceState(window.history.state, "", url);
    }
    const open = () => setView("chat");
    window.addEventListener(OPEN_SUPPORT_CHAT, open);
    return () => window.removeEventListener(OPEN_SUPPORT_CHAT, open);
  }, []);

  // Polling: fast while the chat is open, slow (badge only) otherwise, paused in background tabs.
  const hasChat = signedIn || poll?.conversation != null;
  useEffect(() => {
    const known = hasChat || localStorage.getItem(HAS_CHAT_KEY) === "1";
    if (!chatOpen && !known) return;

    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState === "visible") await refreshRef.current();
      if (!stopped) timer = setTimeout(tick, chatOpen ? OPEN_POLL_MS : BADGE_POLL_MS);
    };
    tick();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [chatOpen, hasChat]);

  // Escape closes; focus returns to the launcher.
  useEffect(() => {
    if (view === "closed") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setView("closed");
      launcherRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [view]);

  function onLauncher() {
    setView(view === "closed" ? "chat" : "closed");
  }

  async function onStarted() {
    localStorage.setItem(HAS_CHAT_KEY, "1");
    setFresh(false);
    await refresh(true);
  }

  const unread = chatOpen ? 0 : (poll?.unread ?? 0);
  const conversation = fresh ? null : poll?.conversation ?? null;
  const whatsappHref = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(t.whatsappText)}` : null;

  return (
    <div className={styles.root}>
      {view !== "closed" && (
        <div className={styles.panel} role="dialog" aria-label={t.title} data-view={view}>
          <header className={styles.head}>
            <div className={styles.headText}>
              <p className={styles.title}>{t.title}</p>
              <p className={styles.subtitle}>
                <span className={styles.dot} aria-hidden="true" />
                {t.subtitle}
              </p>
            </div>
            {whatsappHref && (
              <a
                className={`${styles.iconBtn} ${styles.whatsappIconBtn}`}
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t.whatsappHint}
                title={t.whatsappHint}
              >
                <WhatsApp />
              </a>
            )}
            <button type="button" className={styles.iconBtn} onClick={() => setView("closed")} aria-label={t.close}>
              <Close />
            </button>
          </header>

          {view === "chat" &&
            (conversation ? (
              <Conversation
                messages={messages}
                closed={conversation.status === "CLOSED"}
                offline={offline}
                locale={LOCALE_META[locale].intl}
                onSent={(message) => setMessages((current) => merge(current, [message]))}
                onNewChat={() => setFresh(true)}
              />
            ) : poll || !hasChat ? (
              <StartForm signedIn={signedIn} onStarted={onStarted} />
            ) : (
              <div className={styles.loading} aria-busy="true" />
            ))}
        </div>
      )}

      {view === "closed" && whatsappHref && (
        <a
          className={styles.whatsappLauncher}
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t.whatsappHint}
          title={t.whatsappHint}
        >
          <WhatsApp width={22} height={22} />
        </a>
      )}

      <button
        ref={launcherRef}
        type="button"
        className={styles.launcher}
        onClick={onLauncher}
        aria-expanded={view !== "closed"}
        aria-label={unread > 0 ? `${t.launcher} · ${plural(locale, unread, t.unread)}` : t.launcher}
      >
        {view === "closed" ? <Chat width={22} height={22} /> : <Close width={20} height={20} />}
        {unread > 0 && view === "closed" && <span className={styles.launcherBadge}>{unread > 9 ? "9+" : unread}</span>}
      </button>
    </div>
  );
}

function StartForm({ signedIn, onStarted }: { signedIn: boolean; onStarted: () => Promise<void> }) {
  const api = useApi();
  const { support: t } = useMessages();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [notice, setNotice] = useState<string>();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();

    const missing: Record<string, string> = {};
    for (const key of signedIn ? ["message"] : ["name", "email", "message"]) {
      if (!value(key)) missing[key] = t.required;
    }
    setErrors(missing);
    setNotice(undefined);
    if (Object.keys(missing).length > 0) return;

    setPending(true);
    const result = await api("/support/chat", {
      body: signedIn ? { message: value("message") } : { name: value("name"), email: value("email"), message: value("message") },
    });
    if (result.ok) {
      await onStarted();
      setPending(false);
      return;
    }
    setPending(false);
    setErrors(Object.fromEntries(Object.entries(result.error.fieldErrors).map(([key, list]) => [key, list?.[0]])));
    if (result.error.code !== "VALIDATION_ERROR") setNotice(result.error.message);
  }

  return (
    <form className={styles.start} onSubmit={onSubmit} noValidate>
      <p className={styles.intro}>{t.intro}</p>
      {!signedIn && (
        <>
          <Field label={t.name} error={errors.name}>
            <input name="name" className={styles.input} autoComplete="name" maxLength={100} aria-invalid={errors.name ? true : undefined} />
          </Field>
          <Field label={t.email} error={errors.email}>
            <input
              name="email"
              type="email"
              className={styles.input}
              autoComplete="email"
              aria-invalid={errors.email ? true : undefined}
            />
          </Field>
        </>
      )}
      <Field label={t.message} error={errors.message}>
        <textarea
          name="message"
          className={`${styles.input} ${styles.textarea}`}
          placeholder={t.messagePlaceholder}
          rows={3}
          maxLength={2000}
          aria-invalid={errors.message ? true : undefined}
        />
      </Field>
      {notice && (
        <p className={styles.notice} role="alert">
          {notice}
        </p>
      )}
      <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
        {pending ? t.starting : t.start}
      </button>
      <p className={styles.legal}>{rich(t.privacy, { link: (text) => <Link href={ROUTES.privacy}>{text}</Link> })}</p>
    </form>
  );
}

function Conversation({
  messages,
  closed,
  offline,
  locale,
  onSent,
  onNewChat,
}: {
  messages: Message[];
  closed: boolean;
  offline: boolean;
  locale: string;
  onSent: (message: Message) => void;
  onNewChat: () => void;
}) {
  const api = useApi();
  const { support: t } = useMessages();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string>();
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scrolls down on every new message
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    if (!closed) inputRef.current?.focus();
  }, [closed]);

  async function send() {
    const body = draft.trim();
    if (!body || pending) return;
    setPending(true);
    setNotice(undefined);
    const result = await api<Message>("/support/chat/messages", { body: { body } });
    setPending(false);
    if (!result.ok) return setNotice(result.error.message);
    setDraft("");
    onSent(result.data);
    inputRef.current?.focus();
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <ol ref={listRef} className={styles.messages} aria-live="polite">
        {messages.map((message) => (
          <li key={message.id} className={styles.message} data-sender={message.sender}>
            {message.sender === "AGENT" && (
              <span className={styles.author}>{t.team}</span>
            )}
            <p className={styles.bubble}>{message.body}</p>
            <time className={styles.time} dateTime={message.createdAt}>
              {time(message.createdAt)}
            </time>
          </li>
        ))}
      </ol>

      {offline && <p className={styles.offline}>{t.offline}</p>}

      {closed ? (
        <div className={styles.closedBox}>
          <p>{t.closed}</p>
          <button type="button" className="btn btn--sm btn--primary" onClick={onNewChat}>
            {t.newChat}
          </button>
        </div>
      ) : (
        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          {notice && (
            <p className={styles.notice} role="alert">
              {notice}
            </p>
          )}
          <textarea
            ref={inputRef}
            className={styles.composerInput}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            rows={1}
            maxLength={2000}
          />
          <button type="submit" className={styles.sendBtn} disabled={pending || !draft.trim()} aria-label={t.send}>
            <Send />
          </button>
        </form>
      )}
    </>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {error && <span className={styles.error}>{error}</span>}
    </label>
  );
}
