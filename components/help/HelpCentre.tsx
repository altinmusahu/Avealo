"use client";

import { Link } from "@/lib/i18n/navigation";
import { useMemo, useState } from "react";
import { Accordion } from "@/components/ui/Accordion";
import { CreditCard, Download, ListIcon, PlaneLanding, Search, Star, User } from "@/components/ui/icons";
import { HELP_ARTICLES, HELP_ENTRY_POINTS, HELP_TOPICS, type HelpTopicId } from "@/lib/help";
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

const TOPIC_LABEL = Object.fromEntries(HELP_TOPICS.map((t) => [t.id, t.label])) as Record<HelpTopicId, string>;

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const countLabel = (n: number) => `${n} ${n === 1 ? "article" : "articles"}`;

/** `initialArticle` (from /faq/?article=no-internet) opens that article in its topic. */
export function HelpCentre({ initialTopic, initialArticle }: { initialTopic?: HelpTopicId; initialArticle?: string }) {
  const linked = HELP_ARTICLES.find((article) => article.id === initialArticle);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<HelpTopicId | "all">(linked?.topic ?? initialTopic ?? "all");
  const [openId, setOpenId] = useState(linked?.id);

  const articles = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return HELP_ARTICLES.filter(
      (article) =>
        (topic === "all" || article.topic === topic) &&
        words.every((word) => fold(`${article.question} ${article.answer}`).includes(word)),
    );
  }, [query, topic]);

  const topics = [
    { id: "all" as const, label: "All topics", icon: "all" as const, count: HELP_ARTICLES.length },
    ...HELP_TOPICS.map((t) => ({ ...t, count: HELP_ARTICLES.filter((a) => a.topic === t.id).length })),
  ];

  return (
    <>
      <ul className={styles.entries}>
        {HELP_ENTRY_POINTS.map((entry) => (
          <li key={entry.label} className={styles.entry}>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTopic(entry.topic);
                setOpenId(entry.article);
                document.getElementById("articles-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <strong>{entry.label}</strong>
              <span>{entry.body}</span>
            </button>
            <Link href={`${ROUTES.contact}?topic=${entry.contactTopic}`}>Contact us about this</Link>
          </li>
        ))}
      </ul>

      <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
        <Search className={styles.searchIcon} />
        <label htmlFor="help-search" className="visually-hidden">
          Search help articles
        </label>
        <input
          id="help-search"
          type="search"
          className={styles.searchInput}
          placeholder="Try “install”, “top up” or “refund”"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenId(undefined);
          }}
          autoComplete="off"
        />
      </form>

      <div className={styles.topics} role="group" aria-label="Help topics">
        {topics.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.topic}
            aria-pressed={topic === t.id}
            onClick={() => {
              setTopic(t.id);
              setOpenId(undefined);
            }}
          >
            <span className={styles.topicIcon} aria-hidden="true">
              {ICONS[t.icon]}
            </span>
            <strong>{t.label}</strong>
            <span>{countLabel(t.count)}</span>
          </button>
        ))}
      </div>

      <section aria-labelledby="articles-title" className={styles.articles}>
        <header className={styles.articlesHeader}>
          <h2 id="articles-title">{topic === "all" ? "All topics" : TOPIC_LABEL[topic]}</h2>
          <p aria-live="polite">
            {articles.length} {articles.length === 1 ? "result" : "results"}
          </p>
        </header>

        {articles.length === 0 ? (
          <p className={styles.empty}>
            Nothing matches “{query}”. Try fewer words, or contact us and we’ll answer directly.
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
              eyebrow: TOPIC_LABEL[article.topic],
              title: article.question,
              body: article.answer,
            }))}
          />
        )}
      </section>
    </>
  );
}
