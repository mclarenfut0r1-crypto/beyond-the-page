import {
  BookOpen,
  Check,
  ChevronDown,
  FilePlus2,
  Highlighter,
  NotebookPen,
  PencilLine,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import {
  chapterName,
  scenes,
  splitPassage,
  themes,
  themeIds,
  type Discussion,
  type Note,
  type PrivatePassage,
  type Theme,
} from "./catalog";
import { Sheet, Tag } from "./ui";

type WorkspaceProps = {
  passages: PrivatePassage[];
  notes: Record<string, Note[]>;
  onSave: (p: PrivatePassage) => void;
  onDelete: (p: PrivatePassage) => void;
  onRemoveNote: (key: string, id: string) => void;
  onNote: (
    key: string,
    quote: string,
    ids: Theme[],
    at?: number,
    note?: Note
  ) => void;
  onTutor: (d: Discussion) => void;
  onChapter: (n: number) => void;
  storageError: boolean;
  selected: string;
  setSelected: (id: string) => void;
};
export function SourceNotes({
  list,
  onEdit,
  onRemove,
}: {
  list: Note[];
  onEdit: (n: Note) => void;
  onRemove: (n: Note) => void;
}) {
  return (
    <div className="note-list">
      {list.map(note => (
        <article className="saved-note" key={note.id}>
          <div className="saved-note-head">
            <blockquote>{note.quote}</blockquote>
            <button
              className="icon-button"
              aria-label="编辑批注"
              onClick={() => onEdit(note)}
            >
              <PencilLine size={16} />
            </button>
            <button
              className="icon-button delete"
              aria-label="删除批注"
              onClick={() => onRemove(note)}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <div className="tags">
            {note.themes.map(t => (
              <Tag id={t} key={t} />
            ))}
          </div>
          <p>{note.text}</p>
        </article>
      ))}
    </div>
  );
}

export function Workspace({
  passages,
  notes,
  onSave,
  onDelete,
  onRemoveNote,
  onNote,
  onTutor,
  onChapter,
  storageError,
  selected,
  setSelected,
}: WorkspaceProps) {
  const current = passages.find(p => p.id === selected) ?? passages[0];
  const [edit, setEdit] = useState<PrivatePassage | null>(null);
  const [confirm, setConfirm] = useState<PrivatePassage | null>(null);
  const [remove, setRemove] = useState<{ key: string; note: Note } | null>(
    null
  );
  const [focus, setFocus] = useState<{
    quote: string;
    at: number;
    index: number;
  } | null>(null);
  const currentKey = current ? `passage:${current.id}` : "";
  const currentNotes = notes[currentKey] ?? [];
  const chunks = current ? splitPassage(current.text) : [];
  const savedChapters = scenes
    .map(s => ({ s, list: notes[`chapter:${s.chapter}`] || [] }))
    .filter(({ list }) => list.length);
  const discussion = (
    p: PrivatePassage,
    index: number,
    quote: string,
    at: number
  ) => {
    const around = chunks
      .slice(Math.max(0, index - 1), index + 2)
      .map(c => c.text)
      .join("\n\n");
    onTutor({
      title: p.title,
      kind: "用户导入原文",
      passage: around,
      evidence: quote,
      notebook: { key: `passage:${p.id}`, at },
      context: `第 ${index + 1} 组。来源：${p.meta || "用户未填写"}。仅根据所给文本判断，不猜测缺失的前后情节。`,
      prompt:
        "请按 0408 Paper 3 Section A 精读这一组选段：选关键短引，给两种有依据的解读，对比哪种更强，说明此处与相邻句的联系和读者效果。",
    });
  };
  function capture(node: HTMLParagraphElement, start: number, index: number) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (
      !node.contains(range.startContainer) ||
      !node.contains(range.endContainer)
    )
      return;
    const q = sel.toString();
    if (!q.trim()) return;
    const pre = document.createRange();
    pre.selectNodeContents(node);
    pre.setEnd(range.startContainer, range.startOffset);
    setFocus({
      quote: q.trim().slice(0, 1450),
      at: start + pre.toString().length + q.length - q.trimStart().length,
      index,
    });
  }
  function painted(text: string, start: number) {
    const ranges = currentNotes
      .flatMap(n =>
        typeof n.at === "number" &&
        n.at >= start &&
        n.at + n.quote.length <= start + text.length &&
        text.slice(n.at - start, n.at - start + n.quote.length) === n.quote
          ? [{ n, from: n.at - start, to: n.at - start + n.quote.length }]
          : []
      )
      .sort((a, b) => a.from - b.from || b.to - a.to);
    const parts: React.ReactNode[] = [];
    let head = 0;
    for (const { n, from, to } of ranges) {
      if (from < head) continue;
      if (from > head) parts.push(text.slice(head, from));
      parts.push(
        <mark
          key={n.id}
          style={{ background: themes[n.themes[0] || "voice"].light }}
          title={n.themes.map(t => themes[t].cn).join(" · ")}
        >
          {text.slice(from, to)}
        </mark>
      );
      head = to;
    }
    return [...parts, text.slice(head)];
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!edit || !edit.title.trim() || !edit.text.trim()) return;
    onSave({
      ...edit,
      title: edit.title.trim(),
      meta: edit.meta.trim(),
      text: edit.text.trim(),
    });
    setEdit(null);
    setFocus(null);
  }
  return (
    <div className="workspace page-card">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <NotebookPen size={15} /> READING NOTEBOOK
          </div>
          <h1>我的笔记</h1>
          <p>用自己的英文选段练 AO1–AO4。批注默认只存在当前浏览器。</p>
        </div>
        <div className="button-set">
          <button
            className="button outline"
            disabled={!passages.length && !savedChapters.length}
            onClick={() => window.print()}
          >
            <Printer size={16} /> 打印 / PDF
          </button>
          <button
            className="button primary"
            onClick={() =>
              setEdit({
                id: crypto.randomUUID(),
                title: "",
                meta: "",
                text: "",
              })
            }
          >
            <Plus size={17} /> 导入选段
          </button>
        </div>
      </div>
      {storageError && (
        <p className="error" role="alert">
          浏览器未能保存这些改动。离开前请打印或复制备份。
        </p>
      )}
      {!current ? (
        <div className="empty workspace-empty">
          <FilePlus2 size={34} />
          <h2>从一小段原文开始</h2>
          <p>
            粘贴你有权使用的英文内容。原文会每两到三句分组（保留原有段落），可直接标注并向导师提问。
          </p>
          <button
            className="button primary"
            onClick={() =>
              setEdit({
                id: crypto.randomUUID(),
                title: "",
                meta: "",
                text: "",
              })
            }
          >
            <Plus size={17} /> 新建私人选段
          </button>
        </div>
      ) : (
        <>
          <div className="workspace-toolbar">
            <label>
              选段{" "}
              <select
                value={current.id}
                onChange={e => {
                  setSelected(e.target.value);
                  setFocus(null);
                }}
              >
                {passages.map(p => (
                  <option value={p.id} key={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="button-set">
              <button
                className="button outline"
                onClick={() => setEdit(current)}
              >
                <PencilLine size={16} /> 编辑原文
              </button>
              <button
                className="icon-button delete"
                aria-label="移除选段"
                onClick={() => setConfirm(current)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
          <div className="import-caption">
            <p>
              <strong>{current.title}</strong>
              {current.meta && ` · ${current.meta}`}
            </p>
            <small>
              选中一小段英文再点「标记所选文字」，或直接给整组加批注。
            </small>
          </div>
          {chunks.map((chunk, i) => (
            <article
              className="personal-chunk"
              key={`${current.id}:${chunk.start}`}
            >
              <div className="eyebrow">
                {String(i + 1).padStart(2, "0")} /{" "}
                {String(chunks.length).padStart(2, "0")} · 导入原文
              </div>
              <p
                className="passage-text"
                lang="en"
                onPointerUp={e => capture(e.currentTarget, chunk.start, i)}
                onTouchEnd={e => {
                  const node = e.currentTarget;
                  window.setTimeout(() => capture(node, chunk.start, i), 250);
                }}
                onKeyUp={e => capture(e.currentTarget, chunk.start, i)}
                tabIndex={0}
              >
                {painted(chunk.text, chunk.start)}
              </p>
              <div className="button-set">
                {focus?.index === i && (
                  <button
                    className="button primary"
                    onClick={() => {
                      onNote(currentKey, focus.quote, [], focus.at);
                      setFocus(null);
                    }}
                  >
                    <Highlighter size={16} /> 标记所选文字
                  </button>
                )}
                <button
                  className="button outline"
                  onClick={() =>
                    onNote(
                      currentKey,
                      chunk.text.slice(0, 1450),
                      [],
                      chunk.start
                    )
                  }
                >
                  <NotebookPen size={16} /> 给本组加批注
                </button>
                <button
                  className="button outline"
                  onClick={() =>
                    discussion(
                      current,
                      i,
                      focus?.index === i
                        ? focus.quote
                        : chunk.text.slice(0, 1450),
                      focus?.index === i ? focus.at : chunk.start
                    )
                  }
                >
                  <Sparkles size={16} /> AI 精读本组
                </button>
              </div>
            </article>
          ))}
          <details
            className="paper-details"
            open={currentNotes.length > 0 ? true : undefined}
          >
            <summary>
              <NotebookPen size={17} /> 此选段的批注{" "}
              <span>{currentNotes.length}</span>
              <ChevronDown size={16} />
            </summary>
            {currentNotes.length ? (
              <SourceNotes
                list={currentNotes}
                onEdit={n => onNote(currentKey, n.quote, n.themes, n.at, n)}
                onRemove={note => setRemove({ key: currentKey, note })}
              />
            ) : (
              <p className="muted">
                还没有批注。先挑一个最能支撑你观点的词组。
              </p>
            )}
          </details>
        </>
      )}
      <details open className="paper-details">
        <summary>
          <BookOpen size={17} /> 章节精读笔记{" "}
          <span>
            {savedChapters.reduce((sum, s) => sum + s.list.length, 0)}
          </span>
          <ChevronDown size={16} />
        </summary>
        {savedChapters.map(({ s, list }) => (
          <section key={s.chapter}>
            <div className="notebook-chapter">
              <strong>
                {chapterName(s.chapter)} · {s.title}
              </strong>
              <button
                className="text-button"
                onClick={() => onChapter(s.chapter)}
              >
                回到章节
              </button>
            </div>
            <SourceNotes
              list={list}
              onEdit={n =>
                onNote(`chapter:${s.chapter}`, n.quote, n.themes, n.at, n)
              }
              onRemove={note =>
                setRemove({ key: `chapter:${s.chapter}`, note })
              }
            />
          </section>
        ))}
        {!savedChapters.length && (
          <p className="muted">
            在章节精读里点击蓝色高亮，再用「我的批注」保存自己的想法。
          </p>
        )}
      </details>
      <div className="print-only notebook-print">
        <h1>A Man of the People｜个人精读笔记</h1>
        <p>Cambridge IGCSE World Literature (0408) · Paper 3</p>
        {passages.map(p => (
          <section key={p.id}>
            <h2>{p.title}</h2>
            <p>{p.meta}</p>
            <div className="printed-text">{p.text}</div>
            {(notes[`passage:${p.id}`] ?? []).map(n => (
              <div className="print-note" key={n.id}>
                <strong>{n.quote}</strong>
                <div>{n.themes.map(t => themes[t].cn).join(" · ")}</div>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
        ))}
        {savedChapters.map(({ s, list }) => (
          <section key={s.chapter}>
            <h2>
              {chapterName(s.chapter)} · {s.title}
            </h2>
            <p>
              {s.original
                ? "原作短引：Chinua Achebe，《A Man of the People》第 1 章"
                : "以下高亮出自原创场景改写"}
            </p>
            {list.map(n => (
              <div className="print-note" key={n.id}>
                <strong>{n.quote}</strong>
                <div>{n.themes.map(t => themes[t].cn).join(" · ")}</div>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
        ))}
      </div>
      {edit && (
        <Sheet
          title={
            passages.some(p => p.id === edit.id)
              ? "编辑这段原文"
              : "导入自己的选段"
          }
          description="只添加你有权用于学习的文字。文本不会自动发送给 AI。"
          onClose={() => setEdit(null)}
          wide
        >
          <form className="field-form" onSubmit={submit}>
            <label>
              选段标题
              <input
                autoFocus
                placeholder="如：第 3 章 · 部长的宅邸"
                maxLength={100}
                required
                value={edit.title}
                onChange={e => setEdit({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              章节、页码或版本（可选）
              <input
                placeholder="如：Penguin Books 版，第 3 章"
                maxLength={180}
                value={edit.meta}
                onChange={e => setEdit({ ...edit, meta: e.target.value })}
              />
            </label>
            <label>
              英文原文
              <textarea
                rows={8}
                placeholder="在这里粘贴一段英文…"
                maxLength={20000}
                required
                value={edit.text}
                onChange={e => setEdit({ ...edit, text: e.target.value })}
              />
            </label>
            <div className="form-foot">
              <span className="fine-print">
                {edit.text.length.toLocaleString()} / 20,000 字符
              </span>
              <button
                className="button primary"
                disabled={!edit.title.trim() || !edit.text.trim()}
              >
                <Check size={16} /> 保存选段
              </button>
            </div>
          </form>
        </Sheet>
      )}
      {confirm && (
        <Sheet
          title="移除这段选段？"
          description="这会一起移除当前浏览器里该选段的批注。"
          onClose={() => setConfirm(null)}
        >
          <div className="form-foot">
            <button className="button outline" onClick={() => setConfirm(null)}>
              取消
            </button>
            <button
              className="button danger"
              onClick={() => {
                onDelete(confirm);
                setConfirm(null);
                setFocus(null);
              }}
            >
              移除选段
            </button>
          </div>
        </Sheet>
      )}
      {remove && (
        <Sheet
          title="删除这条批注？"
          description="其他批注和选段不会改变。"
          onClose={() => setRemove(null)}
        >
          <div className="form-foot">
            <button className="button outline" onClick={() => setRemove(null)}>
              取消
            </button>
            <button
              className="button danger"
              onClick={() => {
                onRemoveNote(remove.key, remove.note.id);
                setRemove(null);
              }}
            >
              删除批注
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export function NoteEditor({
  note,
  onClose,
  onSave,
}: {
  note: Note;
  onClose: () => void;
  onSave: (n: Note) => void;
}) {
  const [draft, setDraft] = useState(note.text);
  const [tags, setTags] = useState(note.themes);
  return (
    <Sheet
      title={note.id ? "编辑个人批注" : "写一条批注"}
      description="试写出证据如何支撑你的解释，以及另一种可行读法。"
      onClose={onClose}
    >
      <form
        className="field-form"
        onSubmit={e => {
          e.preventDefault();
          if (draft.trim())
            onSave({
              ...note,
              id: note.id || crypto.randomUUID(),
              text: draft.trim(),
              themes: tags,
            });
        }}
      >
        <blockquote className="note-quote" lang="en">
          {note.quote}
        </blockquote>
        <div>
          <label>主题（可多选）</label>
          <div className="tags">
            {themeIds.map(t => (
              <Tag
                key={t}
                id={t}
                pressed={tags.includes(t)}
                onClick={() =>
                  setTags(
                    tags.includes(t) ? tags.filter(x => x !== t) : [...tags, t]
                  )
                }
              />
            ))}
          </div>
        </div>
        <label>
          我的分析
          <textarea
            autoFocus
            rows={6}
            maxLength={3500}
            value={draft}
            required
            onChange={e => setDraft(e.target.value)}
            placeholder="AO1：我选的证据… AO2 / AO3：它怎样改变读者的判断？"
          />
        </label>
        <div className="form-foot">
          <button className="button primary" disabled={!draft.trim()}>
            <Check size={16} /> 保存批注
          </button>
        </div>
      </form>
    </Sheet>
  );
}
