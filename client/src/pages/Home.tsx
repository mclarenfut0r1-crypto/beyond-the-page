import { lazy, Suspense, useState, type CSSProperties } from "react";
import { useLocation, Link } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  GraduationCap,
  Highlighter,
  Layers3,
  LibraryBig,
  NotebookPen,
  Sparkles,
  UsersRound,
  LockKeyhole,
  FileText,
  PencilLine,
} from "lucide-react";
import {
  annotationCount,
  bookURL,
  chapterDiscussion,
  chapterName,
  criticismURL,
  encyclopediaURL,
  scenes,
  themes,
  themeIds,
  type Discussion,
  type Note,
  type PrivatePassage,
  type Theme,
} from "../study/catalog";
import {
  official0408,
  objectives,
  pastPapers,
  syll2027,
  syll2030,
  specimen2027Format,
  specimen2028,
  specimenMark,
} from "../study/exam";
import { Reader } from "../study/Reader";
import { Workspace, NoteEditor } from "../study/Workspace";
import { Practice } from "../study/Practice";
import { Tutor } from "../study/Tutor";
import { useLocal, ExtLink, Sheet } from "../study/ui";
import { StudyHero } from "../components/StudyHero";

import { useClassroom } from "../study/classroom/session";
import { useNotebook } from "../study/useNotebook";
import { noteLocation, reanchorNote } from "../study/notebookLocation";
import { MyInsights } from "../study/MyInsights";
import { Classroom } from "../study/classroom/Classroom";
import { NoteBubbles } from "../components/NoteBubbles";
import "../study/notebook.css";
const PdfDesk = lazy(() =>
  import("../study/pdf/PdfDesk").then(m => ({ default: m.PdfDesk }))
);

const nav = [
  { path: "/", name: "Close Reading", Icon: BookOpen },
  { path: "/themes", name: "Themes", Icon: Layers3 },
  { path: "/practice", name: "Exam Practice", Icon: GraduationCap },
  { path: "/workspace", name: "My Notebook", Icon: NotebookPen },
  { path: "/classroom", name: "Classroom", Icon: UsersRound },
];
function scrollToReader() {
  setTimeout(
    () =>
      document
        .getElementById("reader")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    60
  );
}

export default function Home() {
  const [location, navigate] = useLocation();
  const path = location.replace(/\/$/, "") || "/";
  const [chapter, setChapter] = useState(1);
  const [entry, setEntry] = useState(0);
  const [currentBlock, setCurrentBlock] = useState(0);
  const [filter, setFilter] = useState<Theme | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [syllabus, setSyllabus] = useState(false);
  const [tutor, setTutor] = useState<Discussion | null>(null);
  const [noteEditor, setNoteEditor] = useState<{
    key: string;
    note: Note;
  } | null>(null);
  const { user, accountKey, error: sessionError, refresh } = useClassroom();
  const notebook = useNotebook();
  const { notes } = notebook;
  const [noteMessage, setNoteMessage] = useState("");
  const [desk, setDesk] = useState<"pdf" | "insights" | "extracts">("pdf");
  const [passages, setPassages, passageError] = useLocal<PrivatePassage[]>(
    "passages",
    []
  );
  const [selected, setSelected] = useState("");
  const [visited, setVisited] = useLocal<number[]>("visited", [1]);
  const scene = scenes.find(s => s.chapter === chapter) ?? scenes[0];
  const chapterKey = `chapter:${scene.chapter}`;
  function openChapter(n: number, forTheme: Theme | null = null, block = 0) {
    if (!scenes.some(s => s.chapter === n)) return;
    setChapter(n);
    setEntry(block);
    setCurrentBlock(block);
    setFilter(forTheme);
    setIndexOpen(false);
    setVisited(v => (v.includes(n) ? v : [...v, n]));
    if (path !== "/") navigate("/");
    scrollToReader();
  }
  function editNote(
    key: string,
    quote: string,
    tags: Theme[],
    at?: number,
    note?: Note
  ) {
    const existing =
      note ||
      notes[key]?.find(
        n =>
          n.quote === quote &&
          (n.at === at || (key.startsWith("chapter:") && n.at == null))
      );
    setNoteEditor({
      key,
      note: existing ?? { id: "", quote, text: "", themes: tags, at },
    });
  }
  async function saveNote(n: Note) {
    if (!noteEditor) return;
    const key = noteEditor.key;
    const location = noteLocation(key, n, passages);
    await notebook.put(key, { ...n, location });
    setNoteEditor(null);
    window.dispatchEvent(
      new CustomEvent("study-note-saved", {
        detail: { id: n.id, text: n.text, quote: n.quote, location },
      })
    );
  }
  async function removeNote(key: string, id: string) {
    try {
      await notebook.drop(key, id);
      window.dispatchEvent(
        new CustomEvent("study-note-removed", { detail: { id } })
      );
      setNoteMessage("");
      return true;
    } catch (e) {
      setNoteMessage(
        e instanceof Error ? e.message : "Could not remove this note."
      );
      return false;
    }
  }
  async function savePassage(p: PrivatePassage) {
    const prev = passages.find(x => x.id === p.id);
    const key = `passage:${p.id}`;
    try {
      if (prev && (prev.text !== p.text || prev.title !== p.title)) {
        if (notebook.busy || notebook.loadError)
          throw new Error(
            "Wait for the notebook to load before updating an extract."
          );
        for (const note of notes[key] ?? []) {
          const next = reanchorNote(note, p);
          if (next.at !== note.at || next.location !== note.location)
            await notebook.put(key, next);
        }
      }
      setPassages(list =>
        list.some(x => x.id === p.id)
          ? list.map(x => (x.id === p.id ? p : x))
          : [...list, p]
      );
      setSelected(p.id);
      setNoteMessage("");
    } catch (e) {
      setNoteMessage(
        e instanceof Error ? e.message : "The extract could not be updated."
      );
    }
  }
  async function deletePassage(p: PrivatePassage) {
    const key = `passage:${p.id}`;
    if (notebook.busy || notebook.loadError) {
      setNoteMessage(
        "Wait for your notebook to load before removing an extract."
      );
      return;
    }
    for (const n of notes[key] ?? [])
      if (!(await removeNote(key, n.id))) return;
    setPassages(list => list.filter(x => x.id !== p.id));
    if (selected === p.id) setSelected("");
  }
  function openTutor() {
    setTutor(chapterDiscussion(scene, currentBlock));
  }
  return (
    <div className="site">
      <a className="skip" href="#main">
        Skip to main content
      </a>
      <header className="site-header">
        <div className="frame header-inner">
          <Link
            href="/"
            className="brand"
            onClick={() => window.scrollTo(0, 0)}
          >
            <img src="/icons/portrait-180.png" width={39} height={39} alt="" />
            <span>
              <strong>Beyond the Page</strong>
              <small>WORLD LITERATURE</small>
            </span>
          </Link>
          <nav className="top-nav" aria-label="Main navigation">
            {nav.map(({ path: p, name, Icon }) => (
              <Link
                key={p}
                href={p}
                aria-current={path === p ? "page" : undefined}
                className={path === p ? "active" : ""}
                onClick={() => window.scrollTo(0, 0)}
              >
                <Icon size={16} />
                {name}
              </Link>
            ))}
          </nav>
          <button className="button header-tutor outline" onClick={openTutor}>
            <Sparkles size={16} />
            <span>AI Tutor</span>
          </button>
        </div>
      </header>
      <main className="frame" id="main">
        {(noteMessage || notebook.loadError || sessionError) && (
          <div className="notebook-alert" role="alert">
            {noteMessage || notebook.loadError || sessionError}{" "}
            <button
              className="text-button"
              onClick={() => {
                setNoteMessage("");
                if (sessionError) void refresh();
                else if (notebook.loadError) void notebook.reload();
              }}
            >
              {sessionError || notebook.loadError ? "Retry" : "Dismiss"}
            </button>
          </div>
        )}
        {path === "/" && (
          <>
            <StudyHero
              onStartReading={scrollToReader}
              onChooseChapter={openChapter}
            />
            <section
              className="edition-bar"
              aria-label="Study guide at a glance"
            >
              <div>
                <LibraryBig size={18} />
                <strong>13</strong>
                <span>chapters</span>
              </div>
              <div>
                <Highlighter size={18} />
                <strong>{annotationCount}</strong>
                <span>annotations</span>
              </div>
              <div>
                <GraduationCap size={19} />
                <strong>AO1–AO4</strong>
                <span>exam skills</span>
              </div>
              <button className="text-button" onClick={() => setSyllabus(true)}>
                Cambridge syllabus guide <ArrowUpRight size={16} />
              </button>
            </section>
            <section
              className="study-grid"
              aria-label="Close reading by chapter"
            >
              <aside
                className={`chapter-index ${indexOpen ? "expanded" : ""}`}
                aria-label="Chapters"
              >
                <div className="index-head">
                  <div className="eyebrow">
                    <span className="index-stripe" /> READING INDEX
                  </div>
                  <div className="index-title">
                    <h2>Chapters</h2>
                    <span>01—13</span>
                  </div>
                  <p>Twenty annotations per chapter</p>
                </div>
                <button
                  className="mobile-index button outline"
                  onClick={() => setIndexOpen(!indexOpen)}
                  aria-expanded={indexOpen}
                >
                  <BookMarked size={17} /> {chapterName(scene.chapter)} ·{" "}
                  {scene.title}
                  <ChevronDown size={17} />
                </button>
                <ol className="chapter-list">
                  {scenes.map(s => (
                    <li key={s.chapter}>
                      <button
                        className={scene.chapter === s.chapter ? "current" : ""}
                        aria-current={
                          scene.chapter === s.chapter ? "step" : undefined
                        }
                        onClick={() => openChapter(s.chapter)}
                      >
                        <span>{String(s.chapter).padStart(2, "0")}</span>
                        <span>{s.title}</span>
                        {scene.chapter === s.chapter && (
                          <ChevronRight size={14} />
                        )}
                      </button>
                    </li>
                  ))}
                </ol>
                <div className="index-progress">
                  <span>
                    Visited <strong>{visited.length} / 13</strong>
                  </span>
                  <progress
                    value={visited.length}
                    max={13}
                    aria-label="Chapters visited"
                  />
                </div>
              </aside>
              <Reader
                key={`${scene.chapter}:${entry}`}
                scene={scene}
                filter={filter}
                setFilter={setFilter}
                initialBlock={entry}
                onEvidenceChange={setCurrentBlock}
                onChapter={openChapter}
                onTutor={setTutor}
                notes={notes[chapterKey] ?? []}
                onNote={(q, t, i) => editNote(chapterKey, q, t, i)}
                onEdit={n => editNote(chapterKey, n.quote, n.themes, n.at, n)}
              />
            </section>
            <section className="book-card" aria-label="About the novel">
              <div>
                <img
                  src="/penguin-cover.jpg"
                  alt="Cover of the Penguin edition of A Man of the People"
                  loading="lazy"
                />
              </div>
              <div>
                <div className="eyebrow">ABOUT THE BOOK</div>
                <h2>Who speaks for the people?</h2>
                <p>
                  <strong>Odili Samalu</strong>, a young teacher, tells the
                  story. <strong>Chief Nanga</strong>, his former teacher and
                  now Minister of Culture, is the man of the title. The novel
                  takes place in an unnamed, recently independent West African
                  country and draws on Nigerian political history.
                </p>
                <p>
                  Use this guide to locate scenes and compare readings. To
                  analyse Achebe’s exact wording, use your copy of the novel or
                  add an extract you have permission to use to My Notebook. The
                  site reproduces only a few short quotations.
                </p>
                <div className="button-set">
                  <Link
                    className="button outline"
                    href="/workspace"
                    onClick={() => {
                      setDesk("pdf");
                      window.scrollTo(0, 0);
                    }}
                  >
                    <FileText size={16} />
                    Open PDF notebook
                  </Link>
                  <ExtLink href={bookURL}>Penguin editions</ExtLink>
                  <ExtLink href={encyclopediaURL}>Britannica biography</ExtLink>
                  <ExtLink href={criticismURL}>
                    David Carroll’s commentary
                  </ExtLink>
                </div>
              </div>
            </section>
          </>
        )}
        {path === "/themes" && (
          <div className="theme-map page-card">
            <div className="reader-top">
              <div>
                <div className="eyebrow">
                  <Layers3 size={17} /> THEMATIC INDEX
                </div>
                <h1>Themes</h1>
                <p>
                  Follow a theme across chapters. Compare how later scenes
                  change your reading of an earlier one, then use those
                  connections in a Section B essay.
                </p>
              </div>
              <Link
                href="/practice"
                className="button outline"
                onClick={() => window.scrollTo(0, 0)}
              >
                Practise an exam question <ArrowRight size={16} />
              </Link>
            </div>
            <div className="theme-stack">
              {themeIds.map((id, i) => {
                const t = themes[id];
                const matches = scenes.flatMap(s => {
                  const block = s.blocks.findIndex(b => b.themes.includes(id));
                  return block < 0 ? [] : [{ s, block }];
                });
                return (
                  <article
                    className="theme-card"
                    key={id}
                    style={
                      { "--tone": t.color, "--pale": t.faint } as CSSProperties
                    }
                  >
                    <div className="theme-number">0{i + 1}</div>
                    <div>
                      <h2>{t.en}</h2>
                      <p>{t.description}</p>
                      <div className="chapter-chips">
                        {matches.map(({ s, block }) => (
                          <button
                            key={s.chapter}
                            onClick={() => openChapter(s.chapter, id, block)}
                          >
                            {chapterName(s.chapter)} · {s.title}
                            <ChevronRight size={13} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
        {path === "/practice" && (
          <Practice
            passages={passages}
            onStudy={openChapter}
            onTutor={setTutor}
            onSyllabus={() => setSyllabus(true)}
          />
        )}
        {path === "/classroom" && <Classroom />}
        {path === "/workspace" && (
          <>
            <section className="notebook-intro">
              <div>
                <div className="eyebrow">
                  <NotebookPen size={16} /> PERSONAL READING DESK
                </div>
                <h1>My Notebook</h1>
                <p>
                  Read page by page, pin an observation, and decide who gets to
                  see it.
                </p>
              </div>
              <div className="notebook-privacy">
                <LockKeyhole size={15} />
                {user
                  ? "Account notebook · private by default"
                  : "Guest notebook · on this browser"}
              </div>
            </section>
            <nav className="desk-tabs" aria-label="Notebook views">
              {(
                [
                  ["pdf", "PDF notebook", FileText],
                  ["insights", "My insights", PencilLine],
                  ["extracts", "Extracts & chapter notes", BookOpen],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-pressed={desk === id}
                  onClick={() => setDesk(id)}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
              <Link href="/classroom">
                <UsersRound size={16} />
                Class notebooks
              </Link>
            </nav>
            {desk === "pdf" && (
              <Suspense
                fallback={<p className="muted">Opening the PDF desk…</p>}
              >
                <PdfDesk
                  notes={notes}
                  onNote={editNote}
                  onRemoveNote={removeNote}
                  accountKey={accountKey}
                />
              </Suspense>
            )}
            {desk === "insights" && (
              <MyInsights
                notes={notes}
                passages={passages}
                onEdit={(k, n) => editNote(k, n.quote, n.themes, n.at, n)}
              />
            )}
            {desk === "extracts" && (
              <Workspace
                passages={passages}
                notes={notes}
                onSave={savePassage}
                onDelete={deletePassage}
                onNote={editNote}
                onRemoveNote={removeNote}
                onTutor={setTutor}
                onChapter={openChapter}
                storageError={notebook.localError || passageError}
                selected={selected}
                setSelected={setSelected}
              />
            )}
          </>
        )}
      </main>
      <footer className="site-footer">
        <div className="frame">
          <div>
            <img src="/margin.svg" width={26} height={26} alt="" />
            <span>
              Beyond the Page{" "}
              <small>
                · Independent study guide. Not affiliated with Cambridge.
              </small>
            </span>
          </div>
          <button className="text-button" onClick={() => setSyllabus(true)}>
            <CircleHelp size={16} /> 0408 exam guide
          </button>
        </div>
      </footer>
      {syllabus && (
        <Sheet
          title="Cambridge IGCSE World Literature"
          description="0408 · Paper 3 Set Text · Syllabus guide"
          onClose={() => setSyllabus(false)}
          wide
        >
          <div className="syllabus-intro">
            <p>
              A Man of the People is a set text for 2027, 2028 and 2029. Paper 3
              is closed book and lasts 90 minutes. Answer one extract-based
              question in Section A and one whole-text essay in Section B, each
              worth 25 marks. From 2028, Section A explicitly asks you to show
              where the extract fits in the work.
            </p>
            <p>
              Site-written questions are for practice. Cambridge considers the
              four assessment objectives together when marking an answer. An
              interpretation can earn credit if the text supports it, even when
              it differs from the examples in the mark scheme.
            </p>
          </div>
          <div className="objective-list">
            {objectives.map(o => (
              <div key={o.id}>
                <strong>{o.id}</strong>
                <section>
                  <h3>{o.full}</h3>
                  <p>{o.check}</p>
                  <small>{o.tip}</small>
                </section>
              </div>
            ))}
          </div>
          <div className="syllabus-links">
            <ExtLink href={official0408}>Cambridge subject page</ExtLink>
            <ExtLink href={syll2027}>2025–2027 syllabus</ExtLink>
            <ExtLink href={syll2030}>2028–2030 syllabus</ExtLink>
            <ExtLink href={specimen2027Format}>
              Specimen for the 2027 format
            </ExtLink>
            <ExtLink href={specimen2028}>
              2028 specimen with an Achebe extract
            </ExtLink>
            <ExtLink href={specimenMark}>Official 2028 mark scheme</ExtLink>
            <ExtLink href={pastPapers}>Official past papers</ExtLink>
          </div>
        </Sheet>
      )}
      {tutor && (
        <Tutor
          session={tutor}
          onClose={() => setTutor(null)}
          onSave={text => {
            if (!tutor.notebook || !tutor.evidence) return;
            const { key, at, tags } = tutor.notebook;
            const existing = notes[key]?.find(
              n => n.quote === tutor.evidence && n.at === at
            );
            setNoteEditor({
              key,
              note: {
                ...existing,
                id: existing?.id || "",
                quote: tutor.evidence,
                themes: existing?.themes ?? tags ?? [],
                at,
                text: [existing?.text, text]
                  .filter(Boolean)
                  .join("\n\n")
                  .slice(0, 3500),
              },
            });
            setTutor(null);
          }}
        />
      )}

      <NoteBubbles />
      {noteEditor && (
        <NoteEditor
          note={noteEditor.note}
          sourceKey={noteEditor.key}
          location={noteLocation(noteEditor.key, noteEditor.note, passages)}
          onClose={() => setNoteEditor(null)}
          onSave={saveNote}
        />
      )}
    </div>
  );
}
