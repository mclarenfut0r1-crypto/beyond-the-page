import { useClassroom } from "./classroom/session";
import * as Dialog from "@radix-ui/react-dialog";
import { X, ArrowUpRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { themes, type Theme } from "./catalog";

export function useLocal<T>(key: string, initial: T) {
  const { accountKey } = useClassroom();
  const storageKey =
    accountKey === "guest"
      ? `margin-v1:${key}`
      : `margin-v2:${accountKey}:${key}`;
  const [val, setVal] = useState<T>(() => {
    try {
      const s = localStorage.getItem(storageKey);
      return s ? (JSON.parse(s) as T) : initial;
    } catch {
      return initial;
    }
  });
  const [error, setError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(val));
      setError(false);
    } catch {
      setError(true);
    }
  }, [storageKey, val]);
  return [val, setVal, error] as const;
}

export function Tag({
  id,
  onClick,
  pressed,
}: {
  id: Theme;
  onClick?: () => void;
  pressed?: boolean;
}) {
  const t = themes[id];
  const style = {
    "--tag": t.color,
    "--tint": t.faint,
    "--soft": t.light,
  } as React.CSSProperties;
  const text = (
    <>
      <i aria-hidden="true" />
      {t.en}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className="theme-tag"
      style={style}
      onClick={onClick}
      aria-pressed={pressed}
    >
      {text}
    </button>
  ) : (
    <span className="theme-tag" style={style}>
      {text}
    </span>
  );
}

export function Sheet({
  title,
  description,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modal-cover" />
        <Dialog.Content className={`modal ${wide ? "modal-wide" : ""}`}>
          <div className="modal-title">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>{description}</Dialog.Description>
            </div>
            <Dialog.Close className="icon-button" aria-label="Close dialog">
              <X size={21} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ExtLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a className="external" href={href} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  );
}
export function Evidence({
  text,
  evidence,
  onClick,
  color,
  active,
}: {
  text: string;
  evidence: string;
  onClick: () => void;
  color: Theme;
  active: boolean;
}) {
  const at = text.indexOf(evidence);
  if (at === -1 || !evidence) return <>{text}</>;
  const style = {
    "--ink": themes[color].color,
    "--highlight": themes[color].light,
  } as React.CSSProperties;
  return (
    <>
      {text.slice(0, at)}
      <button
        className={`evidence ${active ? "picked" : ""}`}
        aria-pressed={active}
        onClick={onClick}
        style={style}
      >
        {evidence}
      </button>
      {text.slice(at + evidence.length)}
    </>
  );
}
