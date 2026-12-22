"""Offline analysis of one export. No network, account IDs or image files."""
import sys
from pathlib import Path
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import normalize


def evaluate(folder):
    rows = pd.read_csv(folder / "wears.csv", parse_dates=["date"])
    matrix = pd.crosstab(rows.entry, rows.category)
    if len(matrix) >= 6 and len(matrix.drop_duplicates()) > 1:
        k = min(3, len(matrix.drop_duplicates()), len(matrix) // 3)
        groups = KMeans(n_clusters=k, n_init=10, random_state=0).fit_predict(normalize(matrix))
        matrix.assign(group=groups).to_csv(folder / "outfit_groups.csv")
    else:
        print("Need six entries with varied categories to cluster")
    # Earlier days supply all features. The final 20% is a rolling test.
    days = sorted(rows.date.unique())
    if len(days) < 12:
        print("Need 12 distinct diary days to evaluate next-day reuse")
        return
    samples = []
    history = {}
    for i, date in enumerate(days):
        worn = set(rows.loc[rows.date == date, "piece"])
        for piece, dates in history.items():
            samples.append((i, piece, len(dates)/i, i-dates[-1], int(piece in worn)))
        for piece in worn:
            history.setdefault(piece, []).append(i)
    frame = pd.DataFrame(samples, columns=["day", "piece", "frequency", "gap", "worn"])
    train = frame.day < int(len(days)*0.8)
    if frame[train].worn.nunique() < 2:
        print("Need both repeated and unused pieces in the training period")
        return
    features = ["frequency", "gap"]
    model = LogisticRegression(random_state=0).fit(frame.loc[train, features], frame.loc[train, "worn"])
    test = frame.loc[~train].copy()
    test["score"] = model.predict_proba(test[features])[:, 1]
    test.to_csv(folder / "reuse_scores.csv", index=False)
    for key in ("frequency", "score"):
        hits = [int(group.nlargest(5, key).worn.any()) for _, group in test.groupby("day")]
        print(f"{key} top-five reuse hits {sum(hits)}/{len(hits)} held-out days")


if __name__ == "__main__":
    evaluate(Path(sys.argv[1]))