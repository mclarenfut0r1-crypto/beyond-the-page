import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Globe2,
  GraduationCap,
  Loader2,
  LockKeyhole,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Users,
  X,
} from "lucide-react";
import * as loginHelpers from "../../const";
import { useClassroom, api } from "./session";
import "./Classroom.css";
import { newestPeerNote, peerNoteKey } from "./peerNotes";

type Mode = "daily" | "short" | "understanding" | "exam";
type Submission = {
  id: number;
  studentId: number;
  studentName: string;
  mode: string;
  taskKey: string;
  question: string;
  response: string;
  practiceDate: string;
  updatedAt: string;
};
type Note = {
  id: number | string;
  authorId: number;
  authorName: string;
  text: string;
  location: string;
};
type ClassroomInfo = {
  id: number;
  name: string;
  role: "teacher" | "student";
  code?: string;
};
export type SubmitPracticeProps = {
  mode: Mode;
  taskKey: string;
  question: string;
  response: string;
  practiceDate?: string;
};
const modeNames: Record<Mode, string> = {
  daily: "Daily response",
  short: "Short answer",
  understanding: "Understanding",
  exam: "Exam practice",
};
const personName = (name: string) =>
  name && !name.includes("@") ? name : "Reader";
const modeLabel = (mode: string) => modeNames[mode as Mode] || mode;
const messageOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
function dateOnly(value: string) {
  return String(value || "").slice(0, 10);
}
function readableDate(value: string) {
  const raw = dateOnly(value);
  const parsed = new Date(`${raw}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? raw || "Date unavailable"
    : parsed.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
function updatedLabel(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Saved"
    : `Updated ${parsed.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
}
function LoginButton() {
  const [error, setError] = useState("");
  function login() {
    try {
      // Some app versions expose a URL; the current app starts OAuth in an event handler.
      const helpers = loginHelpers as unknown as {
        getLoginUrl?: () => string | void;
        startLogin?: () => void;
      };
      if (helpers.getLoginUrl) {
        const url = helpers.getLoginUrl();
        if (url) window.location.assign(url);
      } else if (helpers.startLogin) helpers.startLogin();
      else
        throw new Error(
          "Sign-in is not configured. Please contact the site owner."
        );
    } catch (error) {
      setError(messageOf(error));
    }
  }
  return (
    <>
      <button type="button" className="mn-primary" onClick={login}>
        <LogIn size={16} /> Sign in
      </button>
      {error && (
        <p className="mn-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
function LogoutButton({ disabled = false }: { disabled?: boolean }) {
  const { refresh } = useClassroom();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    if (busy || disabled) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{
        result?: { data?: { json?: { success?: boolean } } };
      }>("/api/trpc/auth.logout", { json: null });
      if (!result.result?.data?.json?.success)
        throw new Error("Sign out could not be confirmed. Please try again.");
      await refresh();
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mn-logout">
      <button
        type="button"
        className="mn-text-button"
        disabled={busy || disabled}
        onClick={logout}
      >
        {busy ? (
          <Loader2 size={13} className="mn-spin" />
        ) : (
          <LogOut size={13} />
        )}
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error && (
        <p role="alert" className="mn-error">
          {error}
        </p>
      )}
    </div>
  );
}

function CopyDraft({ response }: { response: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setCopied(false);
    setError("");
  }, [response]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(response);
      setCopied(true);
      setError("");
    } catch {
      setError(
        "Clipboard access is unavailable. Select and copy your response in the practice editor before signing in."
      );
    }
  }
  return (
    <div className="mn-copy-draft">
      <button
        type="button"
        className="mn-secondary"
        onClick={copy}
        disabled={!response.trim()}
      >
        <Copy size={15} />
        {copied ? "Response copied" : "Copy response"}
      </button>
      {copied && (
        <p className="mn-success" role="status">
          Copied. After signing in, paste into your account’s practice editor
          before submitting.
        </p>
      )}
      {error && (
        <p className="mn-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Empty({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mn-empty">
      <span className="mn-empty-icon" aria-hidden="true">
        {icon || <BookOpen size={24} />}
      </span>
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  );
}
function ClassForms({ onComplete }: { onComplete?: () => void }) {
  const { user, refresh, ready } = useClassroom();
  const id = useId();
  const [kind, setKind] = useState<"join" | "create">("join");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = kind === "join" ? code.trim() : name.trim();
    if (!value || busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    let saved = false;
    try {
      await api(
        `/api/classroom/${kind}`,
        kind === "join" ? { code: value } : { name: value }
      );
      saved = true;
      setCode("");
      setName("");
      await refresh();
      setSuccess(
        kind === "join"
          ? "You joined the class. Select it to get started."
          : "Class created. Select it to find your invite code."
      );
      onComplete?.();
    } catch (error) {
      setError(
        saved
          ? "Your class was saved, but the class list could not refresh. Refresh the classroom before trying again."
          : messageOf(error)
      );
    } finally {
      setBusy(false);
    }
  }
  if (!ready)
    return (
      <p className="mn-loading" role="status">
        <Loader2 size={16} className="mn-spin" /> Checking your account…
      </p>
    );
  if (!user)
    return (
      <div className="mn-access">
        <LockKeyhole size={20} />
        <div>
          <h3>A place for your class</h3>
          <p>
            Sign in to join with an invite code, or create a class of your own.
          </p>
          <LoginButton />
        </div>
      </div>
    );
  return (
    <div className="mn-class-forms">
      <div className="mn-segment" aria-label="Class membership actions">
        <button
          type="button"
          disabled={busy}
          aria-pressed={kind === "join"}
          onClick={() => {
            setKind("join");
            setError("");
            setSuccess("");
          }}
        >
          Join a class
        </button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={kind === "create"}
          onClick={() => {
            setKind("create");
            setError("");
            setSuccess("");
          }}
        >
          <Plus size={14} /> Create a class
        </button>
      </div>
      <p className="mn-muted">
        {kind === "join"
          ? "Ask your teacher for the class invite code."
          : "You’ll manage this class as its teacher. This role applies only to the class you create."}
      </p>
      <form onSubmit={submit} className="mn-inline-form">
        <label className="mn-sr-only" htmlFor={`${id}-value`}>
          {kind === "join" ? "Class invite code" : "Class name"}
        </label>
        <input
          id={`${id}-value`}
          value={kind === "join" ? code : name}
          onChange={event =>
            kind === "join"
              ? setCode(event.target.value)
              : setName(event.target.value)
          }
          placeholder={
            kind === "join" ? "Enter invite code" : "e.g. Literature · Year 12"
          }
          maxLength={kind === "join" ? 32 : 120}
          pattern={kind === "join" ? "[a-fA-F0-9]{32}" : undefined}
          title={
            kind === "join"
              ? "Enter the full 32-character invite code supplied by your teacher."
              : undefined
          }
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={busy}
          autoComplete="off"
        />
        <button
          className="mn-primary"
          type="submit"
          disabled={busy || !(kind === "join" ? code.trim() : name.trim())}
        >
          {busy ? (
            <Loader2 size={16} className="mn-spin" />
          ) : (
            <ArrowRight size={16} />
          )}
          {busy ? "Saving…" : kind === "join" ? "Join" : "Create"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mn-error">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mn-success">
          {success}
        </p>
      )}
    </div>
  );
}

export function SubmitPractice({
  mode,
  taskKey,
  question,
  response,
  practiceDate,
}: SubmitPracticeProps) {
  const { user, classes, refresh, ready, error: sessionError } = useClassroom();
  const id = useId();
  const date = practiceDate || localDate();
  const [classId, setClassId] = useState("");
  const studentClasses = classes.filter(item => item.role === "student");
  const selected = studentClasses.find(item => String(item.id) === classId);
  const [existing, setExisting] = useState<Submission | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checkError, setCheckError] = useState("");
  const [retry, setRetry] = useState(0);
  const [receipt, setReceipt] = useState<{
    signature: string;
    className: string;
  } | null>(null);
  const scope = JSON.stringify([user?.id, classId, mode, taskKey, date]);
  const currentScope = useRef(scope);
  currentScope.current = scope;
  useEffect(() => {
    setClassId("");
  }, [user?.id]);
  const signature = JSON.stringify([
    user?.id,
    classId,
    mode,
    taskKey,
    question,
    response,
    date,
  ]);
  useEffect(() => {
    let active = true;
    setExisting(null);
    setCheckError("");
    setError("");
    setReceipt(null);
    if (!user || !selected) {
      setChecking(false);
      return;
    }
    setChecking(true);
    api<{ submissions: Submission[] }>(
      `/api/classroom/submissions?classId=${selected.id}`
    )
      .then(data => {
        if (active)
          setExisting(
            data.submissions.find(
              item =>
                item.studentId === user.id &&
                item.mode === mode &&
                item.taskKey === taskKey &&
                dateOnly(item.practiceDate) === dateOnly(date)
            ) || null
          );
      })
      .catch(error => {
        if (active) setCheckError(messageOf(error));
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, selected?.id, mode, taskKey, date, retry]);
  const alreadySaved =
    receipt?.signature === signature ||
    (!!existing &&
      existing.question === question.trim() &&
      existing.response === response.trim());
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (
      !selected ||
      !user ||
      busy ||
      checking ||
      checkError ||
      !response.trim() ||
      !question.trim() ||
      !taskKey.trim()
    )
      return;
    setBusy(true);
    setError("");
    const snapshot = { signature, className: selected.name };
    try {
      await api("/api/classroom/submit", {
        classId: selected.id,
        mode,
        taskKey,
        question,
        response,
        practiceDate: date,
      });
      if (currentScope.current !== scope) return;
      setReceipt(snapshot);
      setExisting({
        id: existing?.id || 0,
        studentId: user.id,
        studentName: user.name,
        mode,
        taskKey,
        question: question.trim(),
        response: response.trim(),
        practiceDate: date,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mn-submit" aria-label="Submit practice to a class">
      <div className="mn-submit-heading">
        <span className="mn-small-icon">
          <Send size={17} />
        </span>
        <div>
          <h3>Share with your teacher</h3>
          <p>Your draft stays yours until you submit it.</p>
        </div>
      </div>
      {sessionError && (
        <p role="alert" className="mn-error">
          {sessionError}
        </p>
      )}
      {!ready ? (
        <p className="mn-loading" role="status">
          <Loader2 size={16} className="mn-spin" /> Checking your account…
        </p>
      ) : sessionError ? (
        <button
          type="button"
          className="mn-secondary"
          onClick={() => void refresh()}
        >
          Retry account check
        </button>
      ) : !user ? (
        <div className="mn-submit-path">
          <p>
            Signing in opens your account’s drafts. This guest draft does not
            move automatically. Copy your response first if you want to keep it,
            then sign in and paste it into your account’s practice editor.
            Signing in does not send your work.
          </p>
          <p>
            On a shared device, clear the clipboard after use. Nothing is copied
            unless you choose to copy it.
          </p>
          <CopyDraft response={response} />
          <LoginButton />
        </div>
      ) : !studentClasses.length ? (
        <>
          <p className="mn-muted">
            {classes.length
              ? "You manage your current classes as a teacher. Practice can be submitted only to a class you join as a student. Ask another class teacher for an invite code, then join below."
              : "You haven’t joined a class yet. Join below as a student, then choose where to send this response."}
          </p>
          <ClassForms />
        </>
      ) : (
        <>
          <form onSubmit={submit}>
            <p className="mn-account">
              Submitting as <strong>{personName(user.name)}</strong>
            </p>
            <LogoutButton disabled={busy} />
            <label htmlFor={`${id}-class`}>Send to class</label>
            <select
              id={`${id}-class`}
              value={selected ? classId : ""}
              onChange={event => {
                setClassId(event.target.value);
                setError("");
                setReceipt(null);
              }}
              disabled={busy}
            >
              <option value="">Choose a class…</option>
              {studentClasses.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} ·{" "}
                  {item.role === "teacher"
                    ? "you manage this class"
                    : "student"}
                </option>
              ))}
            </select>
            {selected ? (
              <p className="mn-consent">
                <LockKeyhole size={14} />{" "}
                <span>
                  Submitting shares this question and your full response with
                  the teacher of <strong>{selected.name}</strong>. It does not
                  publish to the public gallery or classmates’ notebooks.
                  Sending the same task for this date updates your previous
                  submission.
                </span>
              </p>
            ) : (
              <p className="mn-muted">
                Choose the audience yourself. Nothing is submitted
                automatically.
              </p>
            )}
            <div className="mn-submit-footer">
              <span className="mn-muted">
                {modeLabel(mode)} · {readableDate(date)}
              </span>
              <button
                type="submit"
                className="mn-primary"
                disabled={
                  !selected ||
                  busy ||
                  checking ||
                  !!checkError ||
                  !response.trim() ||
                  !question.trim() ||
                  !taskKey.trim() ||
                  alreadySaved
                }
              >
                {busy || checking ? (
                  <Loader2 size={15} className="mn-spin" />
                ) : alreadySaved ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <Send size={15} />
                )}
                {busy
                  ? "Sending…"
                  : checking
                    ? "Checking…"
                    : alreadySaved
                      ? "Submitted"
                      : existing
                        ? "Update submission"
                        : "Submit response"}
              </button>
            </div>
            {!response.trim() && (
              <p className="mn-muted">Write a response before submitting.</p>
            )}
            {checkError && (
              <div className="mn-error" role="alert">
                Could not check your previous submission: {checkError}{" "}
                <button
                  type="button"
                  className="mn-text-button"
                  onClick={() => setRetry(value => value + 1)}
                >
                  Retry
                </button>
              </div>
            )}
            {error && (
              <p className="mn-error" role="alert">
                {error}
              </p>
            )}
            {receipt && (
              <p className="mn-success" role="status">
                {receipt.signature === signature
                  ? `Saved to ${receipt.className}. Your teacher can now read this response.`
                  : "The submitted version is saved. Your latest edits have not been sent yet."}
              </p>
            )}
            {!receipt && existing && (
              <p className="mn-muted">
                A response for this task and date is already saved.{" "}
                {alreadySaved
                  ? "It matches your current response."
                  : "Submit again to replace it with this version."}
              </p>
            )}
          </form>
          <details className="mn-other-class">
            <summary>Need a different class?</summary>
            <ClassForms />
          </details>
        </>
      )}
    </section>
  );
}

function Invite({ classroom }: { classroom: ClassroomInfo }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setCopied(false);
    setError("");
  }, [classroom.id]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(classroom.code || "");
      setCopied(true);
      setError("");
    } catch {
      setError("Copy isn’t available here. Select and copy the code below.");
    }
  }
  if (classroom.role !== "teacher") return null;
  return (
    <div className="mn-invite">
      <div>
        <span className="mn-eyebrow">Class invite</span>
        <p>Share this code with your students.</p>
      </div>
      {classroom.code ? (
        <div className="mn-code-wrap">
          <code>{classroom.code}</code>
          <button
            type="button"
            className="mn-icon-button"
            onClick={copy}
            aria-label="Copy class invite code"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
        </div>
      ) : (
        <p className="mn-muted">
          Invite code unavailable. Refresh the classroom to try again.
        </p>
      )}
      {copied && (
        <span className="mn-success" role="status">
          Copied
        </span>
      )}
      {error && (
        <p role="alert" className="mn-error">
          {error}
        </p>
      )}
    </div>
  );
}

function Submissions({ classroom }: { classroom: ClassroomInfo }) {
  const { user } = useClassroom();
  const id = useId();
  const [data, setData] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [date, setDate] = useState("");
  const [mode, setMode] = useState("");
  const [student, setStudent] = useState("");
  const teacher = classroom.role === "teacher";
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setData([]);
    api<{ submissions: Submission[] }>(
      `/api/classroom/submissions?classId=${classroom.id}`
    )
      .then(result => {
        if (active) setData(result.submissions);
      })
      .catch(error => {
        if (active) setError(messageOf(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classroom.id, user?.id, retry]);
  const students = useMemo(
    () =>
      [
        ...new Map(
          data.map(item => [
            item.studentId,
            { id: item.studentId, name: personName(item.studentName) },
          ])
        ).values(),
      ].sort((a, b) => a.name.localeCompare(b.name)),
    [data]
  );
  const filtered = data
    .filter(
      item =>
        (!date || dateOnly(item.practiceDate) === date) &&
        (!mode || item.mode === mode) &&
        (!student || String(item.studentId) === student)
    )
    .sort(
      (a, b) =>
        b.practiceDate.localeCompare(a.practiceDate) ||
        b.updatedAt.localeCompare(a.updatedAt)
    );
  const daily = data.filter(item => item.mode === "daily").length;
  const hasFilters = !!(date || mode || student);
  return (
    <section className="mn-submissions" aria-labelledby={`${id}-title`}>
      <div className="mn-section-heading">
        <div>
          <span className="mn-eyebrow">
            {teacher ? "Teacher’s desk" : "Your work"}
          </span>
          <h2 id={`${id}-title`}>
            {teacher
              ? "Read the thinking, not just the tally."
              : "Your submitted responses"}
          </h2>
          <p>
            {teacher
              ? "Read complete responses and follow each student’s practice."
              : "Only your submissions appear here. Your class teacher can read them."}
          </p>
        </div>
        <button
          className="mn-secondary"
          type="button"
          onClick={() => setRetry(value => value + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? "mn-spin" : ""} /> Refresh
        </button>
      </div>
      {!loading && !error && (
        <div className="mn-stats">
          <div>
            <strong>{data.length}</strong>
            <span>Saved responses</span>
          </div>
          <div>
            <strong>{daily}</strong>
            <span>Daily responses</span>
          </div>
          {teacher && (
            <div>
              <strong>{students.length}</strong>
              <span>Students with submissions</span>
            </div>
          )}
        </div>
      )}
      <div className="mn-filters">
        <div>
          <label htmlFor={`${id}-date`}>Practice date</label>
          <input
            id={`${id}-date`}
            type="date"
            value={date}
            onChange={event => setDate(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${id}-mode`}>Practice type</label>
          <select
            id={`${id}-mode`}
            value={mode}
            onChange={event => setMode(event.target.value)}
          >
            <option value="">All practice</option>
            {Object.entries(modeNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {teacher && (
          <div>
            <label htmlFor={`${id}-student`}>Student</label>
            <select
              id={`${id}-student`}
              value={student}
              onChange={event => setStudent(event.target.value)}
            >
              <option value="">All who submitted</option>
              {students.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {hasFilters && (
          <button
            className="mn-text-button"
            type="button"
            onClick={() => {
              setDate("");
              setMode("");
              setStudent("");
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {teacher && (
        <p className="mn-coverage">
          <Users size={14} />
          This view lists saved submissions, not a class roster. Students
          without submissions are not listed; no response here is not a zero
          mark.
        </p>
      )}
      {loading ? (
        <p className="mn-loading" role="status">
          <Loader2 className="mn-spin" size={19} /> Loading responses…
        </p>
      ) : error ? (
        <div className="mn-error-box" role="alert">
          <h3>Responses couldn’t load</h3>
          <p>{error}</p>
          <button
            type="button"
            className="mn-secondary"
            onClick={() => setRetry(value => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : !filtered.length ? (
        <Empty
          title={
            hasFilters
              ? "No responses match these filters"
              : "No submissions yet"
          }
          icon={<Send size={24} />}
        >
          <p>
            {hasFilters
              ? "Change the date, practice type or student to see other saved work."
              : teacher
                ? "When a student submits practice to this class, their full response will appear here."
                : "Open a practice task, write your response, then use “Share with your teacher” to send it to this class."}
          </p>
          {hasFilters && (
            <button
              type="button"
              className="mn-secondary"
              onClick={() => {
                setDate("");
                setMode("");
                setStudent("");
              }}
            >
              Show all responses
            </button>
          )}
        </Empty>
      ) : (
        <>
          <p className="mn-result-count" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "response" : "responses"}
            {hasFilters ? " match your filters" : " in this class"}
          </p>
          <div className="mn-response-list">
            {filtered.map(item => (
              <article className="mn-response" key={item.id}>
                <header>
                  <div className="mn-person">
                    <span className="mn-avatar" aria-hidden="true">
                      {personName(item.studentName).slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <h3>{personName(item.studentName)}</h3>
                      <p>{readableDate(item.practiceDate)}</p>
                    </div>
                  </div>
                  <span
                    className={`mn-mode ${item.mode === "daily" ? "mn-mode-daily" : ""}`}
                  >
                    {modeLabel(item.mode)}
                  </span>
                </header>
                <div className="mn-question">
                  <span className="mn-eyebrow">Question</span>
                  <p>{item.question || "Question unavailable"}</p>
                </div>
                <div className="mn-answer">
                  <span className="mn-eyebrow">Response</span>
                  <p>
                    {item.response || "This submission has no response text."}
                  </p>
                </div>
                <footer>
                  <CheckCircle2 size={13} />
                  <span>{updatedLabel(item.updatedAt)}</span>
                  <span className="mn-task-key">Task: {item.taskKey}</span>
                </footer>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Notebooks({
  classId,
  scope,
}: {
  classId?: number;
  scope: "class" | "public";
}) {
  const { user } = useClassroom();
  const id = useId();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [peerKey, setPeerKey] = useState<string | null>(null);
  const [peerOpen, setPeerOpen] = useState(false);
  const [refreshingNotes, setRefreshingNotes] = useState(false);
  const requestRefresh = useRef<() => void>(() => {});
  useEffect(() => {
    let active = true;
    let inFlight = false;
    let baselineLoaded = false;
    let previous = new Set<string>();
    setLoading(true);
    setError("");
    setNotes([]);
    setAuthorId(null);
    setPeerKey(null);
    setPeerOpen(false);
    if (scope === "class" && !classId) {
      setLoading(false);
      return;
    }
    async function load() {
      if (!active || inFlight) return;
      inFlight = true;
      setRefreshingNotes(true);
      try {
        const result = await api<{ notes: Note[] }>(
          scope === "public"
            ? "/api/classroom/gallery?public=1"
            : `/api/classroom/gallery?classId=${classId}`
        );
        if (!active) return;
        const nextKeys = new Set(result.notes.map(peerNoteKey));
        const fresh =
          scope === "class" && baselineLoaded
            ? newestPeerNote(previous, result.notes, user?.id)
            : undefined;
        previous = nextKeys;
        baselineLoaded = true;
        setNotes(result.notes);
        setError("");
        setPeerKey(key =>
          fresh ? peerNoteKey(fresh) : key && nextKeys.has(key) ? key : null
        );
        if (fresh) setPeerOpen(false);
        setAuthorId(current =>
          current !== null &&
          !result.notes.some(note => note.authorId === current)
            ? null
            : current
        );
      } catch (error) {
        if (active) {
          setError(messageOf(error));
          setNotes([]);
          setPeerKey(null);
          setPeerOpen(false);
        }
      } finally {
        inFlight = false;
        if (active) {
          setLoading(false);
          setRefreshingNotes(false);
        }
      }
    }
    requestRefresh.current = () => {
      void load();
    };
    void load();
    // This director runs only while the class notebook view is mounted and visible.
    const visibleRefresh = () => {
      if (!document.hidden) void load();
    };
    const interval =
      scope === "class" ? window.setInterval(visibleRefresh, 28000) : undefined;
    if (scope === "class")
      document.addEventListener("visibilitychange", visibleRefresh);
    return () => {
      active = false;
      requestRefresh.current = () => {};
      if (interval !== undefined) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", visibleRefresh);
    };
  }, [scope, classId, user?.id]);
  const peer =
    scope === "class"
      ? notes.find(
          note => peerNoteKey(note) === peerKey && note.authorId !== user?.id
        )
      : undefined;
  const notebooks = useMemo(() => {
    const groups = new Map<
      number,
      { id: number; name: string; notes: Note[] }
    >();
    notes.forEach(note => {
      const group = groups.get(note.authorId) || {
        id: note.authorId,
        name: personName(note.authorName),
        notes: [],
      };
      group.notes.push(note);
      groups.set(note.authorId, group);
    });
    return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [notes]);
  const opened = notebooks.find(item => item.id === authorId);
  return (
    <section aria-labelledby={`${id}-title`} className="mn-notebooks">
      <div className="mn-section-heading">
        <div>
          <span className="mn-eyebrow">
            {scope === "class" ? "Shared in this class" : "Open to everyone"}
          </span>
          <h2 id={`${id}-title`}>
            {scope === "class"
              ? "A notebook for every voice."
              : "The public reading room."}
          </h2>
          <p>
            {scope === "class"
              ? "Explore insights shared with this class, one reader at a time."
              : "Read notes their authors chose to share publicly. No class membership needed."}
          </p>
        </div>
        <button
          className="mn-secondary"
          type="button"
          disabled={loading || refreshingNotes}
          onClick={() => requestRefresh.current()}
        >
          <RefreshCw
            size={15}
            className={loading || refreshingNotes ? "mn-spin" : ""}
          />{" "}
          Refresh
        </button>
      </div>
      <div
        className={`mn-scope-note ${scope === "public" ? "mn-public-note" : ""}`}
      >
        {scope === "class" ? <LockKeyhole size={17} /> : <Globe2 size={17} />}
        <p>
          {scope === "class"
            ? "Class scope: notes returned for this class only. Practice submissions are separate and are not shown in these notebooks."
            : "Public scope: these notes are visible to everyone, including people who are not signed in. Your private notes and practice submissions are not published by opening this page."}
        </p>
      </div>
      {loading ? (
        <p role="status" className="mn-loading">
          <Loader2 className="mn-spin" size={19} /> Opening notebooks…
        </p>
      ) : error ? (
        <div className="mn-error-box" role="alert">
          <h3>Notebooks couldn’t load</h3>
          <p>{error}</p>
          <button
            type="button"
            className="mn-secondary"
            onClick={() => requestRefresh.current()}
          >
            Try again
          </button>
        </div>
      ) : !notebooks.length ? (
        <Empty
          title={
            scope === "class"
              ? "No shared class notebooks yet"
              : "The reading room is quiet"
          }
        >
          <p>
            {scope === "class"
              ? "Notes appear here only when shared with this class. Private annotations and teacher submissions stay separate."
              : "No public notes have been shared yet. Private writing stays private."}
          </p>
        </Empty>
      ) : (
        <>
          <p className="mn-result-count">
            {notebooks.length}{" "}
            {notebooks.length === 1 ? "notebook" : "notebooks"} · {notes.length}{" "}
            {notes.length === 1 ? "insight" : "insights"}
          </p>
          <div className="mn-notebook-layout">
            <div
              className="mn-notebook-grid"
              aria-label="Choose an author’s notebook"
            >
              {notebooks.map((item, index) => (
                <button
                  type="button"
                  key={item.id}
                  className={`mn-notebook ${opened?.id === item.id ? "mn-notebook-active" : ""}`}
                  aria-pressed={opened?.id === item.id}
                  aria-controls={`${id}-reader`}
                  onClick={() => setAuthorId(item.id)}
                >
                  <span className="mn-notebook-top">
                    <BookOpen size={22} />
                    <span>{String(index + 1).padStart(2, "0")}</span>
                  </span>
                  <span className="mn-notebook-name">{item.name}</span>
                  <span className="mn-notebook-meta">
                    {item.notes.length}{" "}
                    {item.notes.length === 1 ? "insight" : "insights"}
                    <ArrowRight size={16} />
                  </span>
                </button>
              ))}
            </div>
            <div
              id={`${id}-reader`}
              className="mn-notebook-reader"
              tabIndex={-1}
            >
              {opened ? (
                <>
                  <header>
                    <div>
                      <span className="mn-eyebrow">
                        {scope === "class"
                          ? "Class notebook"
                          : "Public notebook"}
                      </span>
                      <h3>{opened.name}’s notebook</h3>
                    </div>
                    <button
                      type="button"
                      className="mn-icon-button"
                      onClick={() => setAuthorId(null)}
                      aria-label="Close notebook"
                    >
                      <ChevronLeft size={18} />
                    </button>
                  </header>
                  {opened.notes.map((note, index) => (
                    <article key={note.id} className="mn-insight">
                      <div className="mn-insight-location">
                        <span>{String(index + 1).padStart(2, "0")}</span>
                        <span>{note.location || "Reading insight"}</span>
                      </div>
                      <p>{note.text || "This note has no text."}</p>
                    </article>
                  ))}
                </>
              ) : (
                <Empty title="Choose a notebook">
                  <p>Select a reader to explore their shared insights.</p>
                </Empty>
              )}
            </div>
          </div>
        </>
      )}
      {peer && !error && (
        <aside className="mn-peer-director" aria-label="New class insight">
          <div className="mn-sr-only" role="status">
            A reader shared a new insight in this class. Open the insight bubble
            to read it.
          </div>
          {peerOpen ? (
            <div
              className="mn-peer-card"
              id={`${id}-peer-note`}
              tabIndex={-1}
              role="region"
              aria-label="Latest shared class insight"
            >
              <header>
                <div>
                  <span className="mn-eyebrow">Just shared · This class</span>
                  <h3>{personName(peer.authorName)}</h3>
                </div>
                <button
                  type="button"
                  className="mn-icon-button"
                  onClick={() => {
                    setPeerKey(null);
                    setPeerOpen(false);
                  }}
                  aria-label="Dismiss shared insight"
                >
                  <X size={16} />
                </button>
              </header>
              <p className="mn-peer-location">
                {peer.location || "Reading insight"}
              </p>
              <div
                className="mn-peer-text"
                tabIndex={0}
                aria-label="Shared insight text"
              >
                <p>{peer.text || "This insight has no text."}</p>
              </div>
              <button
                className="mn-text-button"
                type="button"
                onClick={() => {
                  setAuthorId(peer.authorId);
                  setPeerKey(null);
                  setPeerOpen(false);
                  document.getElementById(`${id}-reader`)?.focus();
                }}
              >
                Open their notebook <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="mn-peer-bubble-wrap">
              <button
                type="button"
                className="mn-peer-bubble"
                aria-label="Pop bubble to read a newly shared class insight"
                aria-expanded={false}
                aria-controls={`${id}-peer-note`}
                onClick={() => {
                  setPeerOpen(true);
                  window.requestAnimationFrame(() =>
                    document.getElementById(`${id}-peer-note`)?.focus()
                  );
                }}
              >
                <BookOpen size={23} />
                <span>New insight</span>
              </button>
              <button
                type="button"
                className="mn-peer-dismiss"
                aria-label="Dismiss new insight bubble"
                onClick={() => setPeerKey(null)}
              >
                <X size={13} />
              </button>
            </div>
          )}
        </aside>
      )}
    </section>
  );
}

export function Classroom() {
  const { user, classes, refresh, ready, error } = useClassroom();
  const id = useId();
  const [classId, setClassId] = useState("");
  const [tab, setTab] = useState<"responses" | "notebooks" | "public">(
    "responses"
  );
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const selected =
    classes.find(item => String(item.id) === classId) || classes[0];
  async function reload() {
    setRefreshing(true);
    setRefreshError("");
    try {
      await refresh();
    } catch (error) {
      setRefreshError(messageOf(error));
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <main className="mn-classroom">
      <header className="mn-classroom-hero">
        <div className="mn-hero-copy">
          <span className="mn-eyebrow">
            <span className="mn-live-dot" /> The classroom
          </span>
          <h1>
            Good thinking.
            <br />
            <span>Better, together.</span>
          </h1>
          <p>
            A shared space for thoughtful practice, teacher feedback and the
            notes worth passing on.
          </p>
        </div>
        <div className="mn-hero-mark" aria-hidden="true">
          <div className="mn-glass-book">
            <BookOpen size={48} strokeWidth={1.1} />
          </div>
          <span>READ · THINK · SHARE</span>
        </div>
      </header>
      {(error || refreshError) && (
        <div className="mn-error-box" role="alert">
          <p>{error || refreshError}</p>
          <button
            className="mn-secondary"
            type="button"
            disabled={refreshing}
            onClick={reload}
          >
            {refreshing ? "Refreshing…" : "Retry class list"}
          </button>
        </div>
      )}
      <div className="mn-classroom-shell">
        <aside className="mn-class-sidebar" aria-label="Your classes">
          <div className="mn-sidebar-title">
            <h2>Your classes</h2>
            <button
              type="button"
              className="mn-icon-button"
              onClick={reload}
              disabled={refreshing}
              aria-label="Refresh class list"
            >
              <RefreshCw size={16} className={refreshing ? "mn-spin" : ""} />
            </button>
          </div>
          {user ? (
            <>
              <p className="mn-account">
                Signed in as <strong>{personName(user.name)}</strong>
              </p>
              <LogoutButton />
              {classes.length ? (
                <div className="mn-class-list">
                  {classes.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`mn-class-card ${selected?.id === item.id && tab !== "public" ? "mn-selected" : ""}`}
                      aria-pressed={
                        selected?.id === item.id && tab !== "public"
                      }
                      onClick={() => {
                        setClassId(String(item.id));
                        if (tab === "public") setTab("responses");
                      }}
                    >
                      <span className="mn-class-icon">
                        {item.role === "teacher" ? (
                          <GraduationCap size={18} />
                        ) : (
                          <Users size={18} />
                        )}
                      </span>
                      <span>
                        <strong>{item.name}</strong>
                        <small>
                          {item.role === "teacher"
                            ? "Teacher in this class"
                            : "Student in this class"}
                        </small>
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mn-muted">
                  No classes yet. Use an invite code to join your teacher.
                </p>
              )}
              <ClassForms />
            </>
          ) : (
            <ClassForms />
          )}
          <button
            type="button"
            className={`mn-public-link ${tab === "public" ? "mn-selected" : ""}`}
            onClick={() => setTab("public")}
            aria-pressed={tab === "public"}
          >
            <Globe2 size={18} />
            <span>
              <strong>Public reading room</strong>
              <small>Shared notes, open to everyone</small>
            </span>
            <ArrowRight size={15} />
          </button>
        </aside>
        <div className="mn-class-main">
          {!ready && tab !== "public" ? (
            <p className="mn-loading" role="status">
              <Loader2 size={19} className="mn-spin" /> Loading your classroom…
            </p>
          ) : tab === "public" ? (
            <>
              <div className="mn-workspace-bar">
                <span className="mn-workspace-name">
                  <Globe2 size={17} /> Public reading room
                </span>
                {selected && (
                  <button
                    type="button"
                    className="mn-text-button"
                    onClick={() => setTab("responses")}
                  >
                    <ChevronLeft size={15} /> Back to class
                  </button>
                )}
              </div>
              <Notebooks scope="public" />
            </>
          ) : user && selected ? (
            <>
              <div className="mn-workspace-bar">
                <span className="mn-workspace-name">
                  <Users size={17} />
                  {selected.name}
                </span>
                <span className="mn-role-pill">
                  {selected.role === "teacher"
                    ? "Teacher in this class"
                    : "Student in this class"}
                </span>
              </div>
              <Invite classroom={selected} />
              <div className="mn-tabs" role="tablist" aria-label="Class views">
                <button
                  type="button"
                  id={`${id}-responses-tab`}
                  role="tab"
                  aria-selected={tab === "responses"}
                  aria-controls={`${id}-panel`}
                  tabIndex={tab === "responses" ? 0 : -1}
                  onClick={() => setTab("responses")}
                  onKeyDown={event => {
                    if (
                      event.key === "ArrowRight" ||
                      event.key === "ArrowLeft" ||
                      event.key === "End"
                    ) {
                      event.preventDefault();
                      setTab("notebooks");
                      document.getElementById(`${id}-notebooks-tab`)?.focus();
                    }
                  }}
                >
                  <Send size={16} />
                  {selected.role === "teacher"
                    ? "Student responses"
                    : "My submissions"}
                </button>
                <button
                  type="button"
                  id={`${id}-notebooks-tab`}
                  role="tab"
                  aria-selected={tab === "notebooks"}
                  aria-controls={`${id}-panel`}
                  tabIndex={tab === "notebooks" ? 0 : -1}
                  onClick={() => setTab("notebooks")}
                  onKeyDown={event => {
                    if (
                      event.key === "ArrowRight" ||
                      event.key === "ArrowLeft" ||
                      event.key === "Home"
                    ) {
                      event.preventDefault();
                      setTab("responses");
                      document.getElementById(`${id}-responses-tab`)?.focus();
                    }
                  }}
                >
                  <BookOpen size={16} />
                  Class notebooks
                </button>
              </div>
              <div
                role="tabpanel"
                id={`${id}-panel`}
                aria-labelledby={`${id}-${tab}-tab`}
                tabIndex={0}
              >
                {tab === "responses" ? (
                  <Submissions key={selected.id} classroom={selected} />
                ) : (
                  <Notebooks
                    key={selected.id}
                    scope="class"
                    classId={selected.id}
                  />
                )}
              </div>
            </>
          ) : (
            <Empty
              title={
                user
                  ? "Your class starts here"
                  : "Read together. Share by choice."
              }
              icon={<GraduationCap size={30} />}
            >
              <p>
                {user
                  ? "Join a class with your teacher’s invite code, or create a class to manage practice submissions. Your role belongs to each class, not your account."
                  : "Sign in to join a class and submit practice to its teacher. You can browse public notebooks without signing in."}
              </p>
              <button
                className="mn-secondary"
                type="button"
                onClick={() => setTab("public")}
              >
                <Globe2 size={16} /> Explore public notebooks
              </button>
            </Empty>
          )}
        </div>
      </div>
      <footer className="mn-classroom-footer">
        <LockKeyhole size={13} />
        <span>
          Practice is shared with a class teacher only when you submit. Public
          notebooks are a separate space.
        </span>
      </footer>
    </main>
  );
}
