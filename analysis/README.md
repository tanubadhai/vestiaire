# Vestiaire diary pipeline

The web app computes personal recommendations in the browser from the signed-in user's data. MongoDB groups journal entries by account and calendar month for the Wrapped archive. No Python runtime, hosted model, analytics vendor or scheduled job is needed by the deployment.

## Export one account

From Wardrobe Wrapped, open **My data** and download the diary JSON. The export contains a date, numbered entry, numbered piece and garment category per placement. These numbers are local to the file. Keep the export private. Never join different exports by these numbers. The export omits photos, user IDs, garment names, notes and prices.

## Reproduce the offline reports

Run the following from the project root. The scripts accept a path to one export and an output folder. Use a fresh folder inside the ignored `.local` directory for each run. The transformation uses pandas and DuckDB. The modelling step uses pandas and scikit-learn. They can run in separate environments.

```powershell
python analysis/diary.py .local/vestiaire-diary.json .local/results
$env:OMP_NUM_THREADS = "1"
$env:LOKY_MAX_CPU_COUNT = "1"
& "$HOME/anaconda3/python.exe" analysis/model.py .local/results
```

The second command uses this workstation's existing Anaconda environment. If one Python environment has all three packages, use that Python executable for both scripts.

- `wears.csv` contains one row per entry and piece after validation and deduplication.
- `monthly.csv` separates distinct days, looks and pieces.
- `pairs.csv` includes pairs seen at least three times and their lift.
- `outfit_groups.csv` clusters the category mix of at least six varied looks. It is a separate exploratory analysis from the live Style DNA groupings, which also use colours, occasions and style tags.
- `reuse_scores.csv` evaluates next logged day reuse of previously observed pieces after at least twelve active days and examples of both reuse and non-use. Only earlier observations contribute to each prediction. The last 20% of diary days, rounded up, are held out. The script prints top-five hits for both frequency and logistic regression. Results on very short histories or wardrobes of five or fewer pieces have little predictive value.

## Live interpretation

Style DNA uses available liked or pinned looks once each and one signal per journal entry. A diary entry is labelled with its most frequent garment aesthetic. Six signals enable deterministic K-means grouping. The online classifier learns from at least three general likes and three general dislikes. It adds a bounded adjustment to the existing cosine ranking. Specific dislike reasons affect only the relevant preference features. A skip hides a look for the local day.

Pair suggestions require at least three shared journal entries and lift above one. This is a two-item Apriori pass. Hard exclusions, readiness and curated theme constraints continue to apply. The numbers are descriptive, not evidence that one piece causes another to be worn.

Cost per wear divides a user-entered purchase price by diary entries for a piece marked owned. Existing uploads default to owned and catalogue entries default to inspiration. Unknown prices and unworn items show a dash. Removing an entry changes results when the page is reopened.