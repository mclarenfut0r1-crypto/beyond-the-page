import { ArrowUp, LoaderCircle, NotebookPen, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Discussion } from "./catalog";
import { Sheet } from "./ui";

type Message = { role: "user" | "assistant"; content: string };
const prompts = [
  "这个瞬间为什么有力量？",
  "有没有另一种说得通的解读？",
  "这句怎样承接或反转前文？",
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
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...session,
          passage: session.passage,
          evidence: session.evidence.slice(0, 1450),
          context: session.context.slice(0, 1400),
          messages: [...history.slice(-8), user],
        }),
        signal: AbortSignal.timeout(45000),
      });
      const out = await res.json();
      if (!res.ok || typeof out.reply !== "string")
        throw new Error(out.error || "导师暂时不可用，请稍后重试。");
      setHistory(list => [
        ...list,
        user,
        { role: "assistant", content: out.reply },
      ]);
      setDraft("");
    } catch (e) {
      setError(
        e instanceof Error &&
          e.name !== "TimeoutError" &&
          e.message !== "Failed to fetch" &&
          e.name !== "SyntaxError"
          ? e.message
          : "导师暂时没有回应。你的输入仍在，可以重试。"
      );
    } finally {
      setPending(false);
      setSubmitted("");
    }
  }
  return (
    <Sheet
      title="AI 精读导师"
      description={session.title}
      onClose={onClose}
      wide
    >
      <div className="tutor-context">
        <span className="eyebrow">{session.kind}</span>
        <div lang="en">
          {session.evidence
            ? `“${session.evidence}”`
            : session.passage.slice(0, 160)}
        </div>
      </div>
      <div className="chat-log" role="log" aria-label="与导师的对话">
        <div className="chat-intro">
          <Sparkles size={20} />
          <p>
            你可以先说说你读到了什么。我们一起找支撑这条解读的词，再看看能不能从另一面读。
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
                      <NotebookPen size={14} /> 保存为批注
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
              <LoaderCircle size={16} /> 导师正在读这段文字…
            </div>
          </>
        )}
        <div ref={bottom} />
      </div>
      {!history.length && !pending && (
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
          aria-label="向导师提问"
          maxLength={10000}
          value={draft}
          disabled={pending}
          onChange={e => setDraft(e.target.value)}
          placeholder="输入一个问题，或粘贴你的英文分析草稿…"
          rows={3}
        />
        <button
          className="button primary"
          disabled={pending || !draft.trim()}
          aria-label="发送给导师"
        >
          <ArrowUp size={19} />
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="fine-print">
        发送时会把当前选段和本次对话交给 AI
        分析。请核对引文，避免输入私人信息。关闭窗口后不保留对话，可把有用的回复保存为批注。
      </p>
    </Sheet>
  );
}
