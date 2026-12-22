import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useData, src } from "./workspace";
import { ready } from "./stylist";
const objects = [
  [
    "1925",
    "After dark",
    "French evening dress",
    "In the 1920s, lower waistlines and higher hems gave dresses a straighter outline. Beading caught the light on the dance floor.",
    "Start with a dress. Echo the glint of beadwork with a metallic clutch or chandelier earrings.",
    "Satin Midi",
    155976,
  ],
  [
    "1947",
    "The waist returns",
    "Dior, Bar",
    "The Met catalogues this spring and summer ensemble as two pieces, a jacket and skirt. Look at the line where they meet.",
    "Balance a short fitted jacket with a full skirt. Try a different shoe without changing the proportions above the ankle.",
    "Tailored Blazer",
    81460,
  ],
  [
    "1972",
    "Soft structure",
    "Halston, Dress",
    "Halston used Ultrasuede for a shirtwaist dress that could take on different characters through styling.",
    "Take one simple dress from morning to evening. Lock the dress, then change every accessory.",
    "Wrap Mini",
    80821,
  ],
  [
    "20th century",
    "The line of a fold",
    "Indian silk sari",
    "This silk sari in the Asian Art collection measures nearly five metres long. Consider how folding and draping shape a length of cloth.",
    "Translate the folds into a pleated maxi skirt. Add earrings, then compare a beaded bag with a structured handbag.",
    "Pleated Maxi",
    86155,
  ],
];
export default function Archive() {
  const { garments } = useData(),
    [index, set] = useState(0);
  const [date, title, subject, history, prompt, piece, id] = objects[index],
    g = garments.find((g) => g.subcategory === piece && ready(g));
  return (
    <>
      <div className="heading">
        <h1>
          Fashion <i>archive</i>
        </h1>
      </div>
      <div className="filters">
        {objects.map(([year], i) => (
          <button
            key={year}
            className={index === i ? "primary" : "outline"}
            onClick={() => set(i)}
          >
            {year}
          </button>
        ))}
      </div>
      <div key={index} className="duo brief turn archive">
        <div>
          {g && <img src={src(g)} alt={g.name} />}
          <small>Styling reference · {g?.name || piece}</small>
        </div>
        <div>
          <h2>{title}</h2>
          <p>
            {subject} · {date}
          </p>
          <p>{history}</p>
          <a
            href={"https://www.metmuseum.org/art/collection/search/" + id}
            target="_blank"
            rel="noreferrer"
          >
            View the original at The Met ↗
          </a>
          <hr />
          <h3>Your styling exercise</h3>
          <p>{prompt}</p>
          <Link className="primary" to={g ? "/dress?pin=" + g._id : "/dress"}>
            Interpret this look
          </Link>
        </div>
      </div>
    </>
  );
}
