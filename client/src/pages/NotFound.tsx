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
        <h2>这页没有找到</h2>
        <Link href="/" className="button primary">
          <ArrowLeft size={16} /> 返回章节精读
        </Link>
      </div>
    </main>
  );
}
