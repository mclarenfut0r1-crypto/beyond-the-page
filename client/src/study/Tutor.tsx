import { ArrowUp, LoaderCircle, NotebookPen, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sourceLabels } from "@shared/study";
import type { Discussion } from "./catalog";
import { Sheet } from "./ui";

type Message = { role: "user" | "assistant"; content: string };
const prompts = [
  "What makes this moment powerful?",
  "What is another defensible reading?",
  "How does this detail change what came before?",
];

function Reply({ content }: { content: string }) {
  return (
    <>
      {content
        .split(/\n+/)
        .filter(Boolean)
        .map((paragraph, i) => (
          <p key={i}>
            {paragraph
              .replace(/^#{1,6}\s+/, "")
              .split(/(\*\*[^*]+\*\*)/g)
              .map((part, j) =>
                part.startsWith("**") && part.endsWith("**") ? (
                  <strong key={j}>{part.slice(2, -2)}</strong>
                ) : (
                  part
                )
              )}
          </p>
        ))}
    </>
  );
}

export function Tutor({
  session,
  onClose,
  onSave,
}: {
  session: Discussion;
  onClose: () => void;
  onSave: (text: string) => void;
}) {
  const [history, setHistory] = useState<Message[]>([]);
  const [draft, setDraft] = useState(session.prompt ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    request.current?.abort();
    setHistory([]);
    setDraft(session.prompt ?? "");
    setPending(false);
    setError("");
    setSubmitted("");
    return () => request.current?.abort();
  }, [session]);
  useEffect(() => {
    if (history.length || pending)
      bottom.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [history.length, pending]);
  async function send(text: string) {
    const value = text.trim();
    if (!value || pending) return;
    setDraft(value);
    setPending(true);
    setSubmitted(value);
    setError("");
    const user = { role: "user" as const, content: value };
    const controller = new AbortController();
    request.current = controller;
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...session,
          passage: session.passage,
          evidence: session.evidence,
          context: session.context,
          messages: [...history.slice(-8), user],
        }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(45000),
        ]),
      });
      const out = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok || typeof out.reply !== "string")
        throw new Error(
          out.error || "The tutor is unavailable. Please try again later."
        );
      setHistory(list => [
        ...list,
        user,
        { role: "assistant", content: out.reply },
      ]);
      setDraft("");
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(
        e instanceof Error &&
          e.name !== "TimeoutError" &&
          e.message !== "Failed to fetch" &&
          e.name !== "SyntaxError"
          ? e.message
          : "The tutor did not respond. Your question is still here; you can try again."
      );
    } finally {
      if (!controller.signal.aborted) {
        setPending(false);
        setSubmitted("");
        request.current = null;
      }
    }
  }
  return (
    <Sheet
      title="AI Close-Reading Tutor"
      description={session.title}
      onClose={onClose}
      wide
    >
      <div className="tutor-context">
        <span className="eyebrow">{sourceLabels[session.kind]}</span>
        <div lang="en">
          {session.evidence
            ? session.kind === "study-paraphrase" ||
              session.kind === "critical-paraphrase"
              ? session.evidence
              : `“${session.evidence}”`
            : session.passage}
        </div>
      </div>
      <div className="chat-log" role="log" aria-label="Tutor conversation">
        <div className="chat-intro">
          <Sparkles size={20} />
          <p>
            {session.prompt
              ? "Your draft analysis request is ready to edit below. Nothing is sent until you select Send."
              : "Tell me what you notice. We can find a detail that supports your reading, then test a different one."}
          </p>
        </div>
        {history.map((m, i) => (
          <div className={`message ${m.role}`} key={i}>
            {m.role === "user" ? (
              m.content
            ) : (
              <>
                <Reply content={m.content} />
                {session.notebook && (
                  <div className="chat-note">
                    <button
                      className="text-button"
                      onClick={() => onSave(m.content)}
                    >
                      <NotebookPen size={14} /> Save as a note
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
        {pending && (
          <>
            <div className="message user">{submitted}</div>
            <div className="message assistant waiting">
              <LoaderCircle size={16} /> Reading your question…
            </div>
          </>
        )}
        <div ref={bottom} />
      </div>
      {!session.prompt && !history.length && !pending && (
        <div className="quick-prompts">
          {prompts.map(p => (
            <button type="button" key={p} onClick={() => setDraft(p)}>
              {p}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={event => {
          event.preventDefault();
          void send(draft);
        }}
        className="chat-form"
      >
        <textarea
          aria-label="Ask the tutor"
          maxLength={10000}
          value={draft}
          disabled={pending}
          onChange={e => setDraft(e.target.value)}
          placeholder="Ask a question or paste your draft…"
          rows={3}
        />
        <button
          className="button primary"
          disabled={pending || !draft.trim()}
          aria-label="Send to tutor"
        >
          <ArrowUp size={19} /> Send
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="fine-print">
        AI draft analysis offers AO1–AO4 guidance, not an official mark, teacher
        assessment or automated plagiarism detection. Send shares the current
        extract, your message and recent chat with the AI service. Check
        quotations against your copy and leave out personal information. Closing
        the dialogue clears the chat. You can save a reply as a note when the
        session is linked to your notebook. This does not submit work to a
        class.
      </p>
    </Sheet>
  );
}
