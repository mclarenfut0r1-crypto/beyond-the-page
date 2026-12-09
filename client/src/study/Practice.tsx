import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  EyeOff,
  GraduationCap,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import {
  chapterName,
  scenes,
  splitPassage,
  type Discussion,
  type PrivatePassage,
} from "./catalog";
import {
  cambridgeExample,
  essays,
  objectives,
  privateQuestions,
  specimen2028,
  specimenMark,
} from "./exam";
import { ExtLink, useLocal } from "./ui";

type Pick = {
  kind: "scene" | "private" | "essay" | "specimen";
  id: string;
  variant?: number;
};
const seconds = 45 * 60;
function random<T>(values: T[]) {
  return values[Math.floor(Math.random() * values.length)];
}
export function Practice({
  passages,
  onStudy,
  onTutor,
  onSyllabus,
}: {
  passages: PrivatePassage[];
  onStudy: (n: number) => void;
  onTutor: (d: Discussion) => void;
  onSyllabus: () => void;
}) {
  const [selected, setSelected] = useState<Pick>(() => ({
    kind: "scene",
    id: String(random(scenes).chapter),
  }));
  const [answers, setAnswers] = useLocal<Record<string, string>>("answers", {});
  const [source, setSource] = useState<"book" | "mine">("book");
  const [show, setShow] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [left, setLeft] = useState(seconds);
  const [end, setEnd] = useState<number | null>(null);
  useEffect(() => {
    if (end === null) return;
    const tick = () => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(n);
      if (!n) setEnd(null);
    };
    tick();
    const task = window.setInterval(tick, 250);
    return () => window.clearInterval(task);
  }, [end]);
  const scene =
    selected.kind === "scene"
      ? scenes.find(s => String(s.chapter) === selected.id)
      : undefined;
  const privatePassage =
    selected.kind === "private"
      ? passages.find(p => p.id === selected.id)
      : undefined;
  const essay =
    selected.kind === "essay" ? essays[Number(selected.id)] : undefined;
  const specimen = selected.kind === "specimen" ? cambridgeExample : undefined;
  const question =
    scene?.question ||
    essay?.question ||
    specimen?.question ||
    privateQuestions[selected.variant ?? 0];
  const key = `${selected.kind}:${selected.id}:${selected.variant ?? 0}`;
  const draft = answers[key] || "";
  const count = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const format = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  function resetTimer() {
    setEnd(null);
    setLeft(seconds);
  }
  function choose(next: Pick) {
    setSelected(next);
    setShow(false);
    setChecked([]);
    resetTimer();
  }
  function draw(kind = selected.kind) {
    if (kind === "essay") {
      const ids = essays
        .map((_, i) => String(i))
        .filter(i => selected.kind !== "essay" || i !== selected.id);
      choose({ kind, id: random(ids) });
    } else if (source === "mine" && passages.length) {
      const items = passages.filter(p => p.id !== selected.id);
      choose({
        kind: "private",
        id: random(items.length ? items : passages).id,
        variant: random(
          [0, 1, 2].filter(
            n => selected.kind !== "private" || selected.variant !== n
          )
        ),
      });
    } else {
      const ids = scenes.filter(
        s => String(s.chapter) !== selected.id || selected.kind !== "scene"
      );
      choose({ kind: "scene", id: String(random(ids).chapter) });
    }
  }
  function feedback() {
    const context = specimen
      ? `Section A 官方样卷引导题：${question}。${specimen.context}`
      : essay
        ? `Section B 全书论述。题目：${question}。参考场景：${essay.plan}`
        : `Section A 选段题。题目：${question}。${scene ? `前情：${scene.before} 后续：${scene.after}` : "此选段由用户导入。"}`;
    onTutor({
      title: specimen
        ? "Cambridge 样卷 · 第 1 题"
        : essay
          ? "Section B · 全书论述"
          : scene
            ? `练习 · ${scene.title}`
            : `练习 · ${privatePassage?.title}`,
      kind: specimen
        ? "原作短引"
        : essay
          ? "原创场景改写"
          : scene?.original
            ? "原作短引"
            : scene
              ? "原创场景改写"
              : "用户导入原文",
      evidence: "",
      passage: specimen
        ? specimen.evidence.join("\n")
        : scene
          ? scene.blocks.map(b => b.passage).join("\n")
          : privatePassage?.text || "",
      context,
      prompt: `请依 AO1–AO4 对照题目点评我的英语草稿。指出我最强的一处，举出一个跳步，示范改写 1–2 句。不要给官方预估分。\n\n${draft}`,
    });
  }
  return (
    <div className="practice page-card">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <GraduationCap size={17} /> CAMBRIDGE IGCSE 0408 / PAPER 3
          </div>
          <h1>考场练习</h1>
          <p>随机抽题。先独立写，再对照分析要点和英文示范。</p>
        </div>
        <button className="button outline" onClick={onSyllabus}>
          AO1–AO4 与大纲 <ArrowRight size={15} />
        </button>
      </div>
      <div className="practice-bar">
        <div className="segmented" aria-label="选择题型">
          <button
            aria-pressed={!essay}
            onClick={() => {
              if (essay) draw("scene");
            }}
          >
            A · 选段分析
          </button>
          <button
            aria-pressed={!!essay}
            onClick={() => {
              if (!essay) draw("essay");
            }}
          >
            B · 全书论述
          </button>
        </div>
        <button className="button primary" onClick={() => draw()}>
          <Shuffle size={17} /> 随机换题
        </button>
      </div>
      {!essay && (
        <div className="practice-source">
          <label>
            选段来源{" "}
            <select
              value={source}
              onChange={e => {
                const next = e.target.value as "book" | "mine";
                setSource(next);
                if (next === "mine" && passages.length)
                  choose({
                    kind: "private",
                    id: random(passages).id,
                    variant: 0,
                  });
                else
                  choose({ kind: "scene", id: String(random(scenes).chapter) });
              }}
            >
              <option value="book">站内练习选段</option>
              <option value="mine" disabled={!passages.length}>
                我导入的原文
              </option>
            </select>
          </label>
          {!passages.length && (
            <small>在「我的笔记」导入原文后，可随机抽取自己的选段。</small>
          )}
          <button
            className="text-button"
            onClick={() => choose({ kind: "specimen", id: "2028-1" })}
          >
            练官方样卷选段 <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="practice-question">
        <div className="eyebrow">
          {essay ? "SECTION B · ESSAY" : "SECTION A · EXTRACT-BASED"}
          <span> / {specimen ? "官方样卷 · 引导题" : "原创练习题"}</span>
        </div>
        <h2 lang="en">{question}</h2>
        <p>
          正式卷每题 25 分；这里的一段英文示范不是整篇答案。
          {!essay && "正式卷给的是原文。"}
        </p>
      </div>
      {specimen && (
        <article className="drill-text">
          <div className="eyebrow">
            <BookOpen size={15} /> CAMBRIDGE 官方样卷 · 第 1 题
          </div>
          <p className="specimen-hint">
            先读官方 PDF 第 2–3
            页的完整小说选段及题目，再回本站作答。本站不复制试卷全文。
          </p>
          <ExtLink href={specimen2028}>打开官方原文和题目</ExtLink>
        </article>
      )}
      {(scene || privatePassage) && (
        <article className="drill-text">
          <div className="eyebrow">
            <BookOpen size={15} />
            {privatePassage
              ? "用户导入原文"
              : scene?.original
                ? "原作短引 · 非连续"
                : "原创场景改写 · 非原文"}
          </div>
          {scene
            ? scene.blocks.map((b, i) => (
                <p className="passage-text" lang="en" key={i}>
                  {scene.original ? `“${b.passage}”` : b.passage}
                </p>
              ))
            : splitPassage(privatePassage!.text).map(c => (
                <p className="passage-text" lang="en" key={c.start}>
                  {c.text}
                </p>
              ))}
          <div className="muted">
            {scene
              ? chapterName(scene.chapter) + " · " + scene.title
              : privatePassage?.title}
          </div>
        </article>
      )}
      <div className="timer-bar">
        <div className="timer">
          <Clock3 size={17} />
          <strong>{format}</strong>
          <span>单题练习 · 建议 45 分钟</span>
        </div>
        <div className="button-set">
          <button
            className="button outline"
            disabled={!left}
            onClick={() =>
              end !== null ? setEnd(null) : setEnd(Date.now() + left * 1000)
            }
          >
            {end !== null ? "暂停" : left === seconds ? "开始计时" : "继续"}
          </button>
          <button
            className="icon-button"
            aria-label="重置倒计时"
            onClick={resetTimer}
          >
            <RotateCcw size={17} />
          </button>
        </div>
      </div>
      {!left && (
        <p className="muted" role="status">
          练习时间到。你的草稿仍保留，可以对照要点复盘。
        </p>
      )}
      <label className="draft-label">
        我的英文作答 <span>{count} 词</span>
        <textarea
          rows={8}
          maxLength={9500}
          value={draft}
          onChange={e => setAnswers(a => ({ ...a, [key]: e.target.value }))}
          placeholder="Make a point about the question. Select a precise detail, then explain how the writer shapes your response…"
        />
      </label>
      <div className="button-set review-actions">
        <button className="button primary" onClick={() => setShow(!show)}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}{" "}
          {show ? "收起参考分析" : "查看参考分析"}
        </button>
        <button
          className="button outline"
          disabled={!draft.trim()}
          onClick={feedback}
        >
          <Sparkles size={16} /> 请导师点评草稿
        </button>
        {scene && (
          <button
            className="text-button"
            onClick={() => onStudy(scene.chapter)}
          >
            回到本章精读 <ArrowRight size={15} />
          </button>
        )}
      </div>
      {show && (
        <div className="answer-panel">
          <div className="eyebrow">
            <CheckCircle2 size={16} /> 回看自己的答案
          </div>
          <h2>{privatePassage ? "先依据原文自查" : "分析要点与示范"}</h2>
          {(scene || specimen) && (
            <ul>
              {(scene?.checkpoints || specimen!.checkpoints).map(c => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
          {essay && <p>{essay.plan}</p>}
          {privatePassage && (
            <p>
              你的选段没有预写示范。可以把草稿交给导师，让它根据这段文字提出另一种读法。
            </p>
          )}
          {(scene || essay || specimen) && (
            <blockquote lang="en">
              {scene?.answer || essay?.model || specimen?.answer}
            </blockquote>
          )}
          {specimen && <ExtLink href={specimenMark}>对照官方评分细则</ExtLink>}
          <details open className="paper-details">
            <summary>
              按 AO1–AO4 自查 <span>{checked.length}/4</span>
              <ChevronDown size={16} />
            </summary>
            <div className="ao-checks">
              {objectives.map(o => (
                <label key={o.id}>
                  <input
                    type="checkbox"
                    checked={checked.includes(o.id)}
                    onChange={e =>
                      setChecked(prev =>
                        e.target.checked
                          ? [...prev, o.id]
                          : prev.filter(x => x !== o.id)
                      )
                    }
                  />
                  <span>
                    <strong>
                      {o.id} · {o.full}
                    </strong>
                    {o.check}
                  </span>
                </label>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
