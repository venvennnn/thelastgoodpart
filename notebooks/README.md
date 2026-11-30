# Offline validation

These notebooks check each method on a public dataset. They are not part of the running app. The containment story on the floor stays simulated, because no public dataset links a steel lot to a customer truck. `/validation` says so.

Each notebook **stops** if its dataset is not on disk. It does not invent rows and save them under the real dataset’s name. Output JSON lands in `/public/validation/` only after a real file has been read.

`notebooks/data/` is git-ignored. Download the files yourself.

## 1. Changepoint — `01_changepoint_bosch_secom.ipynb`

Runs the same Bayesian online changepoint detector as `/lib/changepoint` (Adams & MacKay 2007, Normal-Gamma, constant hazard).

One of:

- **UCI SECOM** (semiconductor process measurements). Licence: UCI / CC BY 4.0 on the current archive page. Download `secom.data` from <https://archive.ics.uci.edu/dataset/179/secom> and save it as `notebooks/data/secom.data`.
- **Bosch Production Line Performance** (Kaggle). Kaggle requires a login. Download `train_numeric.csv` and save it as `notebooks/data/bosch/train_numeric.csv`. The notebook reads the first numeric feature, at most 600 finite values.

Writes `public/validation/changepoint_real.json` with the standardised sample, the posterior over the start of the current regime, the MAP index, and the 90% interval.

## 2. Tool life — `02_toolwear_weibull.ipynb`

Fits a two-parameter Weibull by maximum likelihood to observed time-to-wear.

One of:

- **University of Michigan CNC mill tool wear** (Kaggle, login required). Save the CSV as `notebooks/data/toolwear.csv` or `notebooks/data/cnc/train.csv`.
- **PHM Society 2010 milling** cut file with a time column and a wear column (`wear`, `flank`, `VB`). Save as `notebooks/data/phm2010/c1.csv`.

Writes `public/validation/toolwear.json` (`k`, `lambda`, a standard-error interval when there are at least eight lives, and the source path). The app does not read this file automatically. Settings keeps the assumed Weibull until you copy `k` and `lambda` in and set the source to validation.

## 3. Extraction — `03_extraction_funsd.ipynb`

Scores the Gemini extraction prompt on **FUNSD** (noisy scanned forms). Research licence: see <https://guillaumejaume.github.io/FUNSD/>.

Unzip so annotations are at:

`notebooks/data/funsd/training_data/annotations/*.json`

Also set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`). If the annotations are present and the key is not, the notebook stops and writes no score.

Writes `public/validation/extraction.json` with field-level precision, recall, F1, and the model’s mean confidence on the first 25 training forms.

## Run

```bash
python3 notebooks/01_changepoint_bosch_secom.py
python3 notebooks/02_toolwear_weibull.py
python3 notebooks/03_extraction_funsd.py
```

Or open the matching `.ipynb`. Python 3.11. The standard library is enough; notebook 3 calls the Gemini REST API.
