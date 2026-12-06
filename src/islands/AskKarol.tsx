/**
 * "Ask Karol": a one-question assistant card that streams from POST /api/chat and drives the page.
 * Answer sources light up their project cards through window events ("ask:sources" / "ask:clear",
 * wired in src/scripts/highlight.ts). Any network error, non-OK status or stream without its trailer
 * falls back to a client-side keyword answer, and so does a 200 whose answer text is empty. Server-rendered (and without JS) it shows the
 * suggestions as plain text; the form only appears once the island is live.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { fallbackAnswer } from "../lib/chat/fallback";
import { splitStream, stripMarkers } from "../lib/chat/protocol";
import type { KnowledgeItem } from "../lib/knowledge";
import { projectsSegment, type Lang } from "../lib/lang";
import "./ask.css";

export interface AskLabels {
  title: string;
  intro: string;
  label: string;
  placeholder: string;
  send: string;
  clear: string;
  suggestions: string;
  sources: string;
  thinking: string;
  offline: string;
  you: string;
  hint: string;
}

interface Props {
  lang: Lang;
  labels: AskLabels;
  suggestions: string[];
  /** Optional project slug the question is about (sent to the API as-is). */
  scope?: string;
  /** Keyword-fallback data, trimmed to the page language. */
  items: KnowledgeItem[];
}

type Status = "idle" | "streaming" | "done";

/** Same cap as the server guard. */
const MAX = 500;

/** Answer text without [[slug]] markers or the space a marker leaves before punctuation. */
const clean = (text: string) =>
  stripMarkers(text)
    .replace(/ {2,}/g, " ")
    .replace(/ +([.,;:!?])/g, "$1");

const emit = (name: "ask:sources" | "ask:clear", detail?: { slugs: string[] }) =>
  dispatchEvent(new CustomEvent(name, { detail }));

export default function AskKarol({ lang, labels, suggestions, scope, items }: Props) {
  const [live, setLive] = useState(false);
  const [value, setValue] = useState("");
  const [question, setQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<string[]>([]);
  const [offline, setOffline] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<AbortController | null>(null);
  const refocusRef = useRef(false);
  const streaming = status === "streaming";

  useEffect(() => setLive(true), []);
  useEffect(() => () => ctrlRef.current?.abort(), []);

  // Arriving from the palette's "Ask Karol" on another page (/{lang}/#ask): focus the input.
  useEffect(() => {
    if (!live || location.hash !== "#ask") return;
    history.replaceState(null, "", location.pathname + location.search);
    inputRef.current?.focus();
  }, [live]);

  // Disabling the input drops its focus; hand it back once the answer is in.
  useEffect(() => {
    if (status !== "streaming" && refocusRef.current) {
      refocusRef.current = false;
      inputRef.current?.focus({ preventScroll: true }); // the matched card may just have been scrolled into view
    }
  }, [status]);

  // Keep the newest text in view while it streams.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [answer, sources, question]);

  /** Esc anywhere (outside dialogs): stop a pending answer and clear the highlight. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (ctrlRef.current) {
        ctrlRef.current.abort();
        ctrlRef.current = null;
        setStatus("done");
      }
      emit("ask:clear");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const known = (slugs: string[]) => slugs.filter((s) => items.some((i) => i.slug === s));

  async function send(message: string) {
    const q = message.trim().slice(0, MAX);
    if (!q) return;
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    refocusRef.current = !!rootRef.current?.contains(document.activeElement);
    emit("ask:clear");
    setQuestion(q);
    setValue("");
    setAnswer("");
    setSources([]);
    setOffline(false);
    setStatus("streaming");

    const finish = (text: string, slugs: string[], isOffline: boolean) => {
      if (ctrlRef.current !== ctrl) return; // superseded or stopped
      ctrlRef.current = null;
      const valid = known(slugs);
      setAnswer(text);
      setSources(valid);
      setOffline(isOffline);
      setStatus("done");
      emit("ask:sources", { slugs: valid });
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(scope ? { message: q, lang, scope } : { message: q, lang }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) throw new Error(`chat: ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = "";
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        full += decoder.decode(chunk, { stream: true });
        if (ctrlRef.current !== ctrl) return;
        setAnswer(clean(splitStream(full).text));
      }
      full += decoder.decode();
      const { text, trailer } = splitStream(full);
      if (!trailer) throw new Error("chat: stream ended without its trailer");
      const final = clean(text).trim();
      if (!final) throw new Error("chat: empty answer");
      finish(final, trailer.sources, trailer.fallback);
    } catch {
      if (ctrl.signal.aborted) return;
      const fb = fallbackAnswer(q, items, lang, scope);
      finish(fb.text, fb.sources, true);
    }
  }

  function clear() {
    ctrlRef.current?.abort();
    ctrlRef.current = null;
    setQuestion(null);
    setAnswer("");
    setSources([]);
    setOffline(false);
    setStatus("idle");
    emit("ask:clear");
    inputRef.current?.focus();
  }

  const onSubmit = (e: Event) => {
    e.preventDefault();
    if (!streaming) void send(value);
  };

  const href = (slug: string) => `/${lang}/${projectsSegment(lang)}/${slug}/`;
  const title = (slug: string) => items.find((i) => i.slug === slug)?.title ?? slug;

  return (
    <div class="ask" ref={rootRef}>
      <div class="ask-head">
        <p class="ask-kicker" id="ask-title">
          <span aria-hidden="true">✦ </span>
          {labels.title}
        </p>
        {live && question !== null && !streaming && (
          <button type="button" class="ask-clear" onClick={clear}>
            {labels.clear}
          </button>
        )}
      </div>

      <div class="ask-log-wrap">
        <div class="ask-log" ref={logRef}>
          {question === null ? (
            <p class="ask-intro">{labels.intro}</p>
          ) : (
            <p class="ask-msg ask-user">
              <span class="sr-only">{labels.you}: </span>
              <span data-ask-question>{question}</span>
            </p>
          )}
          <div
            class="ask-msg ask-bot"
            data-ask-answer
            aria-live="polite"
            aria-busy={streaming ? "true" : "false"}
          >
            {answer || (streaming ? <span class="ask-thinking">{labels.thinking}</span> : "")}
          </div>
          {offline && <p class="ask-note">{labels.offline}</p>}
          {sources.length > 0 && (
            <div class="ask-sources">
              <span class="ask-sources-label" id="ask-sources-label">
                {labels.sources}
              </span>
              <ul aria-labelledby="ask-sources-label">
                {sources.map((s) => (
                  <li key={s}>
                    <a href={href(s)} data-ask-source={s}>
                      {title(s)}
                      <span aria-hidden="true"> ↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {live ? (
        <>
          <div class="ask-suggest" role="group" aria-label={labels.suggestions}>
            {suggestions.map((s) => (
              <button type="button" key={s} data-ask-suggestion disabled={streaming} onClick={() => void send(s)}>
                {s}
              </button>
            ))}
          </div>
          <form class="ask-form" onSubmit={onSubmit}>
            <label class="sr-only" for="ask-input">
              {labels.label}
            </label>
            <input
              ref={inputRef}
              id="ask-input"
              data-ask-input=""
              type="text"
              autocomplete="off"
              enterkeyhint="send"
              maxLength={MAX}
              placeholder={labels.placeholder}
              aria-describedby="ask-hint"
              disabled={streaming}
              value={value}
              onInput={(e) => setValue(e.currentTarget.value)}
            />
            <span class="sr-only" id="ask-hint">
              {labels.hint}
            </span>
            <button type="submit" class="ask-send" disabled={streaming || !value.trim()} aria-label={labels.send}>
              {streaming ? (
                <span class="ask-spinner" aria-hidden="true" />
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 5v6a3 3 0 0 1-3 3H5m0 0 4-4m-4 4 4 4" />
                </svg>
              )}
            </button>
          </form>
        </>
      ) : (
        <div class="ask-suggest-static">
          <p class="ask-sources-label">{labels.suggestions}</p>
          <ul class="ask-suggest">
            {suggestions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
