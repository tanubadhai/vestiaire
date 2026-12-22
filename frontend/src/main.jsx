import { ActivityMeter, Owner, UsageNotice } from "./Pulse";
import { Shared } from "./Security";
import { themes } from "./themes";
import { Access, Account } from "./Account";
import Edits from "./FashionEdit";
const Archive = React.lazy(() => import("./Archive.jsx"));
import { Journal, Rotation, Wishes, Travel, Capsules } from "./Life";
import { Issues, Mirror } from "./Atelier";
import { Boards } from "./Studio";
import { Dress, Challenges, Quiz } from "./Play";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  Link,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import {
  House,
  Compass,
  Shirt,
  Scissors,
  UserRound,
  Heart,
  X,
} from "lucide-react";
import { Workspace, useWorkspace, useData, src } from "./workspace";
import Wardrobe from "./Wardrobe";
import Studio from "./Studio";
import { Lookbook, Calendar } from "./Collections";
import { stats } from "./stats";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/bodoni-moda/latin-400.css";
import "@fontsource/bodoni-moda/latin-400-italic.css";
import "@fontsource/bodoni-moda/latin-600.css";
import { Home, Explore, Theme } from "./Home";
import "./style.css";
import "./edition.css";
import "./discovery.css";
import "./refinement.css";
import "./atelier.css";
const Lab = React.lazy(() => import("./Lab.jsx"));
const WearTrends = React.lazy(() =>
  import("./WearTrends.jsx").then((module) => ({ default: module.WearTrends })),
);
import { Discover } from "./Discover";
function chapter(name) {
  return React.lazy(() =>
    import("./Portrait.jsx").then((m) => ({ default: m[name] })),
  );
}
const chapters = {
  dna: chapter("DNA"),
  report: chapter("Wrapped"),
  value: chapter("Value"),
  boutique: chapter("Boutique"),
  swipe: chapter("Swipe"),
};
const Week = React.lazy(() =>
  import("./Week.jsx").then((module) => ({ default: module.Week })),
);
function Insights() {
  const { garments, outfits } = useData();
  const { colour, category, ranked } = stats(garments, outfits);
  return (
    <>
      <div className="heading">
        <h1>
          Wardrobe <i>Insights</i>
        </h1>
      </div>
      <h2>
        {garments.length} pieces · {outfits.length} saved looks
      </h2>
      <div className="editLinks">
        <Link to="/dna">Style DNA →</Link>
        <Link to="/report">Wardrobe Wrapped →</Link>
        <Link to="/value">Cost per wear →</Link>
      </div>
      <React.Suspense fallback={<p>Loading diary trends…</p>}>
        <WearTrends />
      </React.Suspense>
      <Rotation />
      <h2>Saved looks</h2>
      <p>Each piece counts once per saved look.</p>
      <section className="stats">
        <div>
          {[
            ["Most styled", ranked.filter(([, n]) => n).slice(0, 5)],
            ["Yet to style", ranked.filter(([, n]) => !n)],
          ].map(([title, list]) => (
            <section key={title}>
              <h2>{title}</h2>
              {!list.length && "No pieces here."}
              <div
                className="scrollList"
                tabIndex={0}
                role="group"
                aria-label={title}
              >
                {list.map(([g, n]) => (
                  <div className="line" key={g._id}>
                    <img loading="lazy" src={src(g)} alt="" />
                    {g.name}
                    <b>{n}</b>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
        {[
          ["Category", category],
          ["Colour", colour],
        ].map(([title, list]) => (
          <section key={title}>
            <h2>{title}</h2>
            {list.map(([k, n]) => (
              <div key={k}>
                <div className="line">
                  {k}
                  <b>{n}</b>
                </div>
                <meter value={n} max={garments.length} aria-label={k} />
              </div>
            ))}
          </section>
        ))}
      </section>
    </>
  );
}
function App({ user }) {
  const data = useWorkspace(user);
  const { pathname } = useLocation();
  const previousPath = React.useRef(pathname);
  React.useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      document.getElementById("content")?.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
    document.title =
      (pathname === "/"
        ? "Home"
        : pathname
            .slice(1)
            .split("/")[0]
            .replace(/^./, (s) => s.toUpperCase())) + " · Vestiaire";
  }, [pathname]);
  const fav = useLocation().search.includes("favorites");
  return (
    <Workspace.Provider value={data}>
      {data.garments && <ActivityMeter />}
      <datalist id="styleTags">
        {themes.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <a href="#content" className="skipLink">
        Skip to main content
      </a>
      <header>
        <Link className="logo" title="Vestiaire home" to="/">
          Vestiaire
        </Link>
        <nav aria-label="Main navigation">
          {[
            ["Home", "/", House],
            ["Discover", "/discover", Compass],
            ["Wardrobe", "/wardrobe", Shirt],
            ["Studio", "/studio", Scissors],
            ["You", "/dna", UserRound],
          ].map(([title, url, Icon]) => (
            <NavLink key={url} to={url} end={url === "/"} viewTransition>
              <Icon size={19} />
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="account">
          <Explore />
          <Theme />
          <Link
            aria-label="Favourite pieces"
            to={fav ? "/wardrobe" : "/wardrobe?favorites"}
          >
            <Heart fill={fav ? "currentColor" : "none"} />
          </Link>
          {data.notes && <Account />}
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        <UsageNotice />
        {user.offline && (
          <div className="demoBar">
            Offline copy · Save changes via My account before leaving.
          </div>
        )}
        {user.id === "demo" && !user.offline && (
          <div className="demoBar">
            <span>Demo · resets on exit</span>
            <select
              aria-label="Demo profile"
              value={user.style}
              onChange={(e) =>
                location.assign("/?demo=" + encodeURIComponent(e.target.value))
              }
            >
              {[
                ...new Set([
                  user.style,
                  "Dark Academia",
                  "Coquette",
                  "Streetwear",
                ]),
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <a href="/">Exit demo</a>
          </div>
        )}
        {data.error && (
          <div role="alert" className="line">
            {data.error}
            {data.garments ? (
              <button aria-label="Dismiss" onClick={() => data.warn("")}>
                <X />
              </button>
            ) : (
              <button onClick={() => location.reload()}>Retry</button>
            )}
          </div>
        )}
        {data.garments ? (
          <Routes>
            <Route path="/admin" element={<Owner />} />
            <Route
              path="/lab"
              element={
                <React.Suspense fallback="Opening studio…">
                  <Lab />
                </React.Suspense>
              }
            />
            <Route path="/discover" element={<Discover />} />
            {Object.entries(chapters).map(([path, Page]) => (
              <Route
                key={path}
                path={"/" + path}
                element={
                  <React.Suspense fallback={<p>Opening your edition…</p>}>
                    <Page />
                  </React.Suspense>
                }
              />
            ))}
            <Route
              path="/week"
              element={
                <React.Suspense fallback={<p>Loading planner…</p>}>
                  <Week />
                </React.Suspense>
              }
            />
            <Route path="/edits" element={<Edits />} />
            <Route
              path="/archive"
              element={
                <React.Suspense fallback="Opening archive…">
                  <Archive />
                </React.Suspense>
              }
            />
            <Route path="/journal" element={<Journal />} />
            <Route path="/wishlist" element={<Wishes />} />
            <Route path="/travel" element={<Travel />} />
            <Route path="/capsule" element={<Capsules />} />
            <Route path="/issues" element={<Issues />} />
            <Route path="/mirror" element={<Mirror />} />
            <Route path="/boards" element={<Boards />} />
            <Route path="/dress" element={<Dress />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/offline" element={<Home />} />
            <Route path="/" element={<Home />} />
            <Route path="/wardrobe" element={<Wardrobe />} />
            <Route path="/studio/:id?" element={<Studio />} />
            <Route path="/lookbook" element={<Lookbook />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/insights" element={<Insights />} />
            <Route
              path="*"
              element={<Link to="/wardrobe">Return to wardrobe</Link>}
            />
          </Routes>
        ) : (
          !data.error && "Opening wardrobe…"
        )}
      </main>
    </Workspace.Provider>
  );
}
if (import.meta.env.MODE === "cloud" && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    {location.pathname === "/shared" ? (
      <Shared />
    ) : (
      <Access>{(user) => <App key={user.id} user={user} />}</Access>
    )}
  </BrowserRouter>,
);
