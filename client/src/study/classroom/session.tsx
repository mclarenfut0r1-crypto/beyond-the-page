import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type StudyClass = {
  id: number;
  name: string;
  role: "teacher" | "student";
  code?: string;
};
type Session = {
  user: { id: number; name: string } | null;
  classes: StudyClass[];
};
type ClassroomContext = Session & {
  ready: boolean;
  error: string;
  accountKey: string;
  refresh: () => Promise<void>;
};
const Context = createContext<ClassroomContext | null>(null);
const STATIC_SITE = import.meta.env.VITE_STATIC_SITE === "true";

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers:
      body === undefined
        ? { Accept: "application/json" }
        : { "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(18000),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error("The classroom service did not respond. Please try again.");
  }
  if (!res.ok)
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "The request could not be completed. Please try again."
    );
  return data as T;
}
export function ClassroomProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ user: null, classes: [] });
  const [ready, setReady] = useState(STATIC_SITE);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (STATIC_SITE) {
      setSession({ user: null, classes: [] });
      setError("");
      setReady(true);
      return;
    }
    const attempt = ++generation.current;
    try {
      const data = await api<Session>("/api/classroom/session");
      if (generation.current === attempt) {
        setSession(data);
        setError("");
      }
    } catch {
      if (generation.current === attempt) {
        setSession({ user: null, classes: [] });
        setError(
          "Could not verify your classroom account. Retry before saving or sharing classroom work."
        );
      }
    } finally {
      if (generation.current === attempt) setReady(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
    return () => {
      generation.current++;
    };
  }, [refresh]);
  const accountKey = session.user
    ? `user-${session.user.id}`
    : error
      ? "offline"
      : "guest";
  return (
    <Context.Provider value={{ ...session, ready, error, accountKey, refresh }}>
      {children}
    </Context.Provider>
  );
}
export function useClassroom() {
  const context = useContext(Context);
  if (!context) throw new Error("ClassroomProvider is missing");
  return context;
}
