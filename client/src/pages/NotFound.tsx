import { Link } from "wouter";
import { ArrowLeft, BookOpen } from "lucide-react";
import { useEffect } from "react";

export default function NotFound() {
  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    if (window.location.pathname.replace(/\/$/, "") !== "/404")
      window.location.replace("/404");
    return () => robots.remove();
  }, []);
  return (
    <main className="frame">
      <div className="page-card empty">
        <BookOpen size={32} />
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <Link href="/" className="button primary">
          <ArrowLeft size={16} /> Back to close reading
        </Link>
      </div>
    </main>
  );
}
