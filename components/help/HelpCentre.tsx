"use client";

import { Link } from "@/lib/i18n/navigation";
import { useMemo, useState } from "react";
import { Accordion } from "@/components/ui/Accordion";
import { CreditCard, Download, ListIcon, PlaneLanding, Search, Star, User } from "@/components/ui/icons";
import { HELP_ARTICLES, HELP_ENTRY_POINTS, HELP_TOPICS, type HelpTopicId } from "@/lib/help";
import { useLocale, useNamespace } from "@/lib/i18n/client";
import { format, plural } from "@/lib/i18n/format";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/help/help-centre.module.css";

const ICONS = {
  all: <ListIcon />,
  star: <Star />,
  download: <Download />,
  landing: <PlaneLanding width={16} height={16} />,
  card: <CreditCard />,
  user: <User />,
};

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** `initialArticle` (from /faq/?article=no-internet) opens that article in its topic. */
export function HelpCentre({ initialTopic, initialArticle }: { initialTopic?: HelpTopicId; initialArticle?: string }) {
  const t = useNamespace("help");
  const locale = useLocale();
  const linked = HELP_ARTICLES.find((article) => article.id === initialArticle);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<HelpTopicId | "all">(linked?.topic ?? initialTopic ?? "all");
  const [openId, setOpenId] = useState<string | undefined>(linked?.id);

  const articles = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return HELP_ARTICLES.filter(
      (article) =>
        (topic === "all" || article.topic === topic) &&
        words.every((word) => fold(`${t.items[article.id].question} ${t.items[article.id].answer}`).includes(word)),
    );
  }, [query, topic, t]);

  const topics = [
    { id: "all" as const, label: t.allTopics, icon: "all" as const, count: HELP_ARTICLES.length },
    ...HELP_TOPICS.map((item) => ({
      ...item,
      label: t.topics[item.id],
      count: HELP_ARTICLES.filter((article) => article.topic === item.id).length,
    })),
  ];

  return (
    <>
      <ul className={styles.entries}>
        {HELP_ENTRY_POINTS.map((entry) => (
          <li key={entry.id} className={styles.entry}>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTopic(entry.topic);
                setOpenId(entry.article);
                document.getElementById("articles-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <strong>{t.entries[entry.id].label}</strong>
              <span>{t.entries[entry.id].body}</span>
            </button>
            <Link href={`${ROUTES.contact}?topic=${entry.contactTopic}`}>{t.contactAbout}</Link>
          </li>
        ))}
      </ul>

      <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
        <Search className={styles.searchIcon} />
        <label htmlFor="help-search" className="visually-hidden">
          {t.searchLabel}
        </label>
        <input
          id="help-search"
          type="search"
          className={styles.searchInput}
          placeholder={t.searchPlaceholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenId(undefined);
          }}
          autoComplete="off"
        />
      </form>

      <div className={styles.topics} role="group" aria-label={t.topicsLabel}>
        {topics.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.topic}
            aria-pressed={topic === item.id}
            onClick={() => {
              setTopic(item.id);
              setOpenId(undefined);
            }}
          >
            <span className={styles.topicIcon} aria-hidden="true">
              {ICONS[item.icon]}
            </span>
            <strong>{item.label}</strong>
            <span>{plural(locale, item.count, t.articles)}</span>
          </button>
        ))}
      </div>

      <section aria-labelledby="articles-title" className={styles.articles}>
        <header className={styles.articlesHeader}>
          <h2 id="articles-title">{topic === "all" ? t.allTopics : t.topics[topic]}</h2>
          <p aria-live="polite">
            {plural(locale, articles.length, t.results)}
          </p>
        </header>

        {articles.length === 0 ? (
          <p className={styles.empty}>
            {format(t.empty, { query })}
          </p>
        ) : (
          <Accordion
            // Re-mount when the list changes so the first match opens.
            key={`${topic}:${query}:${openId ?? ""}`}
            name="help"
            variant="cards"
            defaultOpen={articles.some((a) => a.id === openId) ? openId : articles[0].id}
            items={articles.map((article) => ({
              id: article.id,
              eyebrow: t.topics[article.topic],
              title: t.items[article.id].question,
              body: t.items[article.id].answer,
            }))}
          />
        )}
      </section>
    </>
  );
}
