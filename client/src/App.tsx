import { useLocation } from "wouter";
import { ClassroomProvider, useClassroom } from "./study/classroom/session";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

function Routes() {
  const { ready, accountKey } = useClassroom();
  const [location] = useLocation();
  if (
    !["/", "/themes", "/practice", "/workspace", "/classroom"].includes(
      location.replace(/\/$/, "") || "/"
    )
  )
    return <NotFound />;
  if (!ready)
    return (
      <main aria-busy="true" className="frame session-loading">
        <img src="/margin.svg" width="42" height="42" alt="" />
        <p>Opening Beyond the Page…</p>
      </main>
    );
  return <Home key={accountKey} />;
}

export default function App() {
  return (
    <ClassroomProvider>
      <Routes />
    </ClassroomProvider>
  );
}
