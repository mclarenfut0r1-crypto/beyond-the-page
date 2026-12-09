import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Highlighter,
  Layers3,
  Link2,
  MessageCircle,
  NotebookPen,
  Printer,
  Sparkles,
} from "lucide-react";
import {
  chapterName,
  themes,
  themeIds,
  type Scene,
  type Theme,
  type Discussion,
  type Note,
} from "./catalog";
import { Evidence, ExtLink, Tag } from "./ui";

export function Reader({
  scene,
  filter,
  setFilter,
  onChapter,
  onTutor,
  onNote,
  onEdit,
  notes,
  initialBlock = 0,
  onEvidenceChange,
}: {
  scene: Scene;
  filter: Theme | null;
  setFilter: (filter: Theme | null) => void;
  onChapter: (n: number) => void;
  onTutor: (d: Discussion) => void;
  onNote: (quote: string, themes: Theme[]) => void;
  onEdit: (note: Note) => void;
  notes: Note[];
  initialBlock?: number;
  onEvidenceChange: (index: number) => void;
}) {
  const [selected, setSelected] = useState(initialBlock);
  const [tab, setTab] = useState<"read" | "link">("read");
  const [context, setContext] = useState(false);
  const [showInline, setShowInline] = useState(false);
  const visible = scene.blocks
    .map((block, i) => ({ block, i }))
    .filter(({ block }) => !filter || block.themes.includes(filter));
  const sel = visible.find(item => item.i === selected) ?? visible[0];
  const chosen = sel?.block;
  useEffect(() => {
    setSelected(initialBlock);
    setTab("read");
    setShowInline(false);
  }, [initialBlock, scene.chapter]);
  useEffect(() => {
    if (sel) onEvidenceChange(sel.i);
  }, [sel?.i, onEvidenceChange]);
  const discuss = () => {
    if (chosen)
      onTutor({
        title: `${chapterName(scene.chapter)} · ${scene.title}`,
        kind: scene.original ? "原作短引" : "原创场景改写",
        passage: scene.blocks.map(b => b.passage).join("\n"),
        evidence: chosen.evidence,
        notebook: { key: `chapter:${scene.chapter}`, tags: chosen.themes },
        context: `前情：${scene.before}\n后续：${scene.after}\n批注要点：${chosen.verdict}`,
      });
  };
  const changeBlock = (i: number) => {
    setSelected(i);
    setTab("read");
    setShowInline(true);
  };
  const analysis = chosen && sel && (
    <>
      <div className="inspector-label">
        <div className="eyebrow">
          <Highlighter size={14} /> 批注 {String(sel.i + 1).padStart(2, "0")}{" "}
          <span>/ {String(scene.blocks.length).padStart(2, "0")}</span>
        </div>
        <div className="annot-dots">
          {visible.map(({ i }) => (
            <button
              key={i}
              className={i === sel.i ? "active" : ""}
              title={`批注 ${i + 1}`}
              aria-label={`批注 ${i + 1}`}
              aria-pressed={i === sel.i}
              onClick={() => changeBlock(i)}
            />
          ))}
        </div>
      </div>
      <div className="inspector-quote" lang="en">
        “{chosen.evidence}”
      </div>
      <div className="tags">
        {chosen.themes.map(id => (
          <Tag id={id} key={id} />
        ))}
      </div>
      <p className="ao-micro">
        AO1 短引或细节 <span>→</span> AO2 / AO3 含义、手法与效果 <span>→</span>{" "}
        AO4 有依据的判断
      </p>
      <div className="inspect-tabs" aria-label="批注内容">
        <button
          className={tab === "read" ? "active" : ""}
          onClick={() => setTab("read")}
        >
          <Layers3 size={15} /> 双向解读
        </button>
        <button
          className={tab === "link" ? "active" : ""}
          onClick={() => setTab("link")}
        >
          <Link2 size={15} /> 前后文连接
        </button>
      </div>
      {tab === "read" ? (
        <div className="readings">
          <div className="reading">
            <b>A</b>
            <div>
              <h4>第一种读法</h4>
              <p>{chosen.readingA}</p>
            </div>
          </div>
          <div className="reading second">
            <b>B</b>
            <div>
              <h4>另一种可能</h4>
              <p>{chosen.readingB}</p>
            </div>
          </div>
          <div className="comparison">
            <h4>哪种读法更有说服力？</h4>
            <p>{chosen.verdict}</p>
          </div>
          <button
            className="text-button connection-action"
            onClick={() => setTab("link")}
          >
            展开前后文连接 <ArrowRight size={14} />
          </button>
        </div>
      ) : (
        <div className="connections">
          <div className="connect-label">
            <Link2 size={15} /> 承接、转折与呼应
          </div>
          <p>{chosen.link}</p>
          <div className="context-tip">
            <strong>前情</strong>
            <p>{scene.before}</p>
            <strong>后续</strong>
            <p>{scene.after}</p>
          </div>
        </div>
      )}
      <div className="inspect-actions">
        <button className="button primary" onClick={discuss}>
          <Sparkles size={16} /> 对这句提问
        </button>
        <button
          className="button outline"
          onClick={() => onNote(chosen.evidence, chosen.themes)}
        >
          <NotebookPen size={16} /> 我的批注
        </button>
      </div>
    </>
  );
  return (
    <div className="reader" id="reader">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <BookOpen size={15} /> {chapterName(scene.chapter)}{" "}
            <span className="upper-sep">/</span> {scene.en}
          </div>
          <h2>{scene.title}</h2>
          <p>{scene.description}</p>
        </div>
        <button
          className={`button outline context-toggle ${context ? "active" : ""}`}
          aria-expanded={context}
          onClick={() => setContext(!context)}
        >
          场景前后 <ChevronDown size={15} />
        </button>
      </div>
      {context && (
        <div className="context-strip">
          <section>
            <strong>前情</strong>
            <p>{scene.before}</p>
          </section>
          <section>
            <strong>后续</strong>
            <p>{scene.after}</p>
          </section>
        </div>
      )}
      <div className="filter-row">
        <span>
          <Highlighter size={15} /> 主题高亮
        </span>
        <div className="tags">
          <button
            className={`theme-tag all-tag ${!filter ? "chosen" : ""}`}
            onClick={() => setFilter(null)}
            aria-pressed={!filter}
          >
            全部
          </button>
          {themeIds.map(id => (
            <Tag
              id={id}
              key={id}
              onClick={() => setFilter(filter === id ? null : id)}
              pressed={filter === id}
            />
          ))}
        </div>
      </div>
      <div className="read-grid">
        <article className="passage-card">
          <div className="passage-head">
            <span>
              <BookOpen size={15} />{" "}
              {scene.original ? "原作短引" : "原创场景改写"}
            </span>
            <span>
              PASSAGE <strong>{String(scene.chapter).padStart(2, "0")}</strong>
            </span>
          </div>
          <div className="passage-body">
            <p className="locator">
              {scene.location || "根据本章情节改写 · 不可作原文引用"}
              <span className="mobile-read-hint"> · 点击蓝色文字看批注</span>
            </p>
            {scene.blocks.map((block, i) => (
              <div className="evidence-row" key={i}>
                <span className="line-number">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="passage-text" lang="en">
                    {scene.original && "“"}
                    {!filter || block.themes.includes(filter) ? (
                      <Evidence
                        text={block.passage}
                        evidence={block.evidence}
                        color={filter ?? block.themes[0]}
                        active={sel?.i === i}
                        onClick={() => changeBlock(i)}
                      />
                    ) : (
                      block.passage
                    )}
                    {scene.original && "”"}
                  </p>
                  {(!filter || block.themes.includes(filter)) && (
                    <div className="tags excerpt-tags">
                      {block.themes.map(t => (
                        <Tag key={t} id={t} />
                      ))}
                    </div>
                  )}
                  {showInline && sel?.i === i && (
                    <div
                      className="inspector inline-inspector"
                      id="inline-analysis"
                    >
                      {analysis}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div className="passage-footer">
              {scene.original ? (
                <span>
                  Chinua Achebe，《A Man of the People》，第 1 章第 1
                  段。不同版本页码不同。
                </span>
              ) : (
                <span>
                  这些英文句子为练习而写；分析着眼于小说里的情节安排和叙述视角。
                </span>
              )}
              <ExtLink href={scene.source}>核对章节情节</ExtLink>
            </div>
            {!visible.length && (
              <div className="mobile-inspector-toggle">
                <button className="text-button" onClick={() => setFilter(null)}>
                  本场景没有此主题，显示全部
                </button>
              </div>
            )}
            {notes.length > 0 && (
              <div className="chapter-notes">
                <h4>本章个人批注</h4>
                {notes.map(n => (
                  <button
                    className="note-preview"
                    key={n.id}
                    onClick={() => onEdit(n)}
                  >
                    <NotebookPen size={16} />
                    <span>
                      <strong>{n.quote}</strong>
                      {n.text}
                    </span>
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </article>
        <aside className="inspector desktop-inspector" aria-label="批注详情">
          {analysis || (
            <div className="empty small">
              <MessageCircle size={24} />
              <strong>本场景没有这个主题的高亮</strong>
              <button className="text-button" onClick={() => setFilter(null)}>
                显示全部
              </button>
            </div>
          )}
        </aside>
      </div>
      <div className="chapter-pager">
        <button
          className="button outline"
          disabled={scene.chapter === 1}
          onClick={() => onChapter(scene.chapter - 1)}
        >
          <ArrowLeft size={15} /> 上一章
        </button>
        <span>{scene.chapter} / 13</span>
        <button
          className="button outline"
          disabled={scene.chapter === 13}
          onClick={() => onChapter(scene.chapter + 1)}
        >
          下一章 <ArrowRight size={15} />
        </button>
      </div>
      <div className="review-print-row">
        <button className="text-button" onClick={() => window.print()}>
          <Printer size={15} /> 打印本章批注 / PDF
        </button>
      </div>
      <article className="annotations-print">
        <h1>
          {chapterName(scene.chapter)} · {scene.title}
        </h1>
        <p>
          A Man of the People · Chinua Achebe · Cambridge IGCSE World
          Literature（0408）
        </p>
        <p>
          {scene.original
            ? "原作短引 · 第 1 章第一段 · 非连续短引"
            : "英文为原创场景改写，不是 Achebe 原文"}
        </p>
        <h2>场景前后</h2>
        <p>{scene.before}</p>
        <p>{scene.after}</p>
        <h2>证据、读法与前后文</h2>
        {scene.blocks.map((b, i) => (
          <div className="annotation-print-block" key={i}>
            <blockquote lang="en">
              {scene.original ? `“${b.passage}”` : b.passage}
            </blockquote>
            <small>{b.themes.map(t => themes[t].cn).join(" · ")}</small>
            <h3>第一种读法</h3>
            <p>{b.readingA}</p>
            <h3>另一种读法</h3>
            <p>{b.readingB}</p>
            <h3>比较与前后文</h3>
            <p>{b.verdict}</p>
            <p>{b.link}</p>
          </div>
        ))}
        {notes.length > 0 && (
          <section>
            <h2>我的批注</h2>
            {notes.map(n => (
              <div className="annotation-print-block" key={n.id}>
                <blockquote>{n.quote}</blockquote>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
        )}
        <p>章节情节来源：{scene.source}</p>
      </article>
    </div>
  );
}
