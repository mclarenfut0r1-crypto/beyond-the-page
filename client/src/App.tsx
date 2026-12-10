import { Router, useLocation } from "wouter";
import { ClassroomProvider, useClassroom } from "./study/classroom/session";
import { assetUrl } from "./lib/assetUrl";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

const STATIC_SITE = import.meta.env.VITE_STATIC_SITE === "true";
const ROUTES = STATIC_SITE
  ? ["/", "/themes", "/practice", "/workspace"]
  : ["/", "/themes", "/practice", "/workspace", "/classroom"];

function Routes() {
  const { ready, accountKey } = useClassroom();
  const [location] = useLocation();
  if (!ROUTES.includes(location.replace(/\/$/, "") || "/")) return <NotFound />;
  if (!ready)
    return (
      <main aria-busy="true" className="frame session-loading">
        <img src={assetUrl("margin.svg")} width="42" height="42" alt="" />
        <p>Opening Beyond the Page…</p>
      </main>
    );
  return <Home key={accountKey} />;
}

export default function App() {
  return (
    <Router base={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <ClassroomProvider>
        <Routes />
      </ClassroomProvider>
    </Router>
  );
}
