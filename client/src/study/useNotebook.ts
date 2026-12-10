import { useCallback, useEffect, useRef, useState } from "react";
import { api, useClassroom } from "./classroom/session";
import { useLocal } from "./ui";
import { useableThemes, type Note } from "./catalog";

export type NoteMap = Record<string, Note[]>;
type StoredNote = Note & { sourceKey: string };
export function useNotebook() {
  const { user, error: sessionError } = useClassroom();
  const [local, setLocal, localError] = useLocal<NoteMap>("notes", {});
  const [cloud, setCloud] = useState<NoteMap>({});
  const [busy, setBusy] = useState(!!user);
  const [loadError, setLoadError] = useState("");
  const live = useRef(true);
  const load = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    try {
      const { notes } = await api<{ notes: StoredNote[] }>(
        "/api/classroom/notes"
      );
      const map: NoteMap = Object.create(null);
      for (const row of notes) {
        const n = {
          ...row,
          themes: useableThemes(row.themes),
          at: typeof row.at === "number" ? row.at : undefined,
          reference: row.sourceKey.startsWith("pdf:")
            ? row.location?.split(" · ").slice(1).join(" · ")
            : undefined,
        };
        (map[row.sourceKey] ??= []).push(n);
      }
      if (live.current) {
        setCloud(map);
        setLoadError("");
      }
    } catch {
      if (live.current)
        setLoadError(
          "Your cloud notebook could not be loaded. Retry before changing any notes."
        );
    } finally {
      if (live.current) setBusy(false);
    }
  }, [user?.id]);
  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
    };
  }, [load]);
  const guestSnapshot = useRef(local);
  function saveGuest(update: (prev: NoteMap) => NoteMap) {
    const next = update(guestSnapshot.current);
    try {
      localStorage.setItem("margin-v1:notes", JSON.stringify(next));
    } catch {
      throw new Error(
        "This browser could not save the note. Keep a copy of your text or free browser storage and retry."
      );
    }
    guestSnapshot.current = next;
    setLocal(next);
  }
  async function put(key: string, n: Note) {
    if (busy || loadError || sessionError)
      throw new Error(
        "The notebook is not ready. Keep your text and retry the connection."
      );
    if (user) {
      await api("/api/classroom/note", {
        id: n.id,
        sourceKey: key,
        text: n.text,
        quote: n.quote,
        location: n.location,
        themes: n.themes,
        at: n.at,
        visibility: n.visibility ?? "private",
        classId: n.visibility === "class" ? n.classId : null,
      });
    } else if (n.visibility && n.visibility !== "private")
      throw new Error("Sign in to share an insight.");
    const update = (all: NoteMap) => ({
      ...all,
      [key]: [...(all[key] ?? []).filter(old => old.id !== n.id), n],
    });
    if (!user) {
      saveGuest(update);
      return;
    }
    setCloud(update);
  }
  async function drop(key: string, id: string) {
    if (busy || loadError || sessionError)
      throw new Error("The notebook is not ready. Please retry.");
    if (user) await api("/api/classroom/remove-note", { id });
    const update = (all: NoteMap) => ({
      ...all,
      [key]: (all[key] ?? []).filter(n => n.id !== id),
    });
    if (!user) {
      saveGuest(update);
      return;
    }
    setCloud(update);
  }
  return {
    notes: user ? cloud : local,
    put,
    drop,
    busy,
    loadError,
    reload: load,
    localError: !user && localError,
  };
}
