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
import { Heart, X } from "lucide-react";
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
import "./style.css";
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
      <p>Each piece counts once per saved look. Wear is not tracked.</p>
      <section className="stats">
        <div>
          {[
            ["Most styled", ranked.filter(([, n]) => n).slice(0, 5)],
            ["Yet to style", ranked.filter(([, n]) => !n)],
          ].map(([title, list]) => (
            <section key={title}>
              <h2>{title}</h2>
              {!list.length && "No pieces here."}
              {list.map(([g, n]) => (
                <div className="line" key={g._id}>
                  <img src={src(g)} alt="" />
                  {g.name}
                  <b>{n}</b>
                </div>
              ))}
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
function App() {
  const data = useWorkspace();
  const fav = useLocation().search.includes("favorites");
  return (
    <Workspace.Provider value={data}>
      <header>
        <Link className="logo" to="/">
          Vestiaire
        </Link>
        <nav>
          {["Wardrobe", "Studio", "Lookbook", "Calendar", "Insights"].map(
            (k, i) => (
              <NavLink key={k} to={i ? "/" + k.toLowerCase() : "/"}>
                {k}
              </NavLink>
            ),
          )}
        </nav>
        <div className="account">
          <Link aria-label="Favourite pieces" to={fav ? "/" : "/?favorites"}>
            <Heart fill={fav ? "currentColor" : "none"} />
          </Link>
          <span aria-label="Local wardrobe">T</span>
        </div>
      </header>
      <main>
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
            <Route path="/" element={<Wardrobe />} />
            <Route path="/studio/:id?" element={<Studio />} />
            <Route path="/lookbook" element={<Lookbook />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="*" element={<Link to="/">Return to wardrobe</Link>} />
          </Routes>
        ) : (
          !data.error && "Opening wardrobe…"
        )}
      </main>
    </Workspace.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
