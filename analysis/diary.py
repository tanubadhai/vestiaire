"""Transform a single private Vestiaire export into local, reproducible reports."""
import argparse
import json
from pathlib import Path
import duckdb
import pandas as pd


def transform(source, output):
    payload = json.loads(source.read_text(encoding="utf-8"))
    if payload.get("version") != 1 or not payload.get("wears"):
        raise ValueError("Choose a non-empty version 1 diary export")
    rows = pd.DataFrame(payload["wears"])[["entry", "piece", "date", "category"]]
    for column in ("entry", "piece"):
        if not pd.api.types.is_integer_dtype(rows[column]) or rows[column].min() < 1:
            raise ValueError("Invalid entry or piece number")
    rows["date"] = pd.to_datetime(rows["date"], format="%Y-%m-%d", errors="raise")
    if rows.isna().any().any() or not rows.category.str.fullmatch("[A-Za-z ]{1,40}").all():
        raise ValueError("Missing data or invalid category")
    if rows.groupby("entry").date.nunique().max() > 1 or rows.groupby("piece").category.nunique().max() > 1:
        raise ValueError("Inconsistent diary records")
    raw_count = len(rows)
    rows = rows.drop_duplicates(["entry", "piece"])
    output.mkdir(parents=True, exist_ok=True)
    with duckdb.connect() as db:
        db.register("wears", rows)
        monthly = db.sql("""
            SELECT strftime(date, '%Y-%m') AS month,
                   count(DISTINCT date) AS days_logged,
                   count(DISTINCT entry) AS looks,
                   count(DISTINCT piece) AS pieces
            FROM wears GROUP BY 1 ORDER BY 1
        """).df()
        pairs = db.sql("""
            WITH freq AS (SELECT piece, count(*) AS n FROM wears GROUP BY piece HAVING count(*) >= 3),
            pairs AS (SELECT a.piece AS first_id, b.piece AS second_id, count(*) AS together
            FROM wears a JOIN wears b USING (entry) WHERE a.piece < b.piece
            GROUP BY 1, 2 HAVING count(*) >= 3)
            SELECT pairs.*, together * (SELECT count(DISTINCT entry) FROM wears) / (x.n*y.n) AS lift
            FROM pairs JOIN freq x ON x.piece=first_id JOIN freq y ON y.piece=second_id
            ORDER BY together DESC, lift DESC
        """).df()
    for name, table in [("wears", rows), ("monthly", monthly), ("pairs", pairs)]:
        table.to_csv(output / (name + ".csv"), index=False)
    audit = {"version": 1, "placements": len(rows), "duplicates_removed": raw_count-len(rows),
             "looks": int(rows.entry.nunique()), "distinct_pieces": int(rows.piece.nunique()),
             "repeat_pieces": int((rows.groupby("piece").size() > 1).sum()),
             "months": len(monthly), "supported_pairs": len(pairs)}
    (output / "quality.json").write_text(json.dumps(audit, indent=2), encoding="utf-8")
    print(f"{len(rows)} unique placements, {len(monthly)} months, {len(pairs)} supported pairs")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    transform(args.source, args.output)