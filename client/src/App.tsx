import { useLocation } from "wouter";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

export default function App() {
  const [location] = useLocation();
  if (
    !["/", "/themes", "/practice", "/workspace"].includes(
      location.replace(/\/$/, "") || "/"
    )
  )
    return <NotFound />;
  return <Home />;
}
