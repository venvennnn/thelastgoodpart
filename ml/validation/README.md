# Real-data validation

Each script stops if its dataset is not on disk. None of them invents a result or writes a JSON stand-in.

| Script | Looks for | Writes |
|---|---|---|
| `01_changepoint.py` | `data/bosch/` or `data/secom.csv` | `public/validation/changepoint_real.json` |
| `02_toolwear.py` | `data/toolwear/` | `public/models/toolwear.json` |
| `03_extraction.py` | `data/funsd/` | `public/validation/extraction.json` |
| `04_surface.py` | `data/mvtec/` | `public/validation/surface.json` |
| `05_vision_gauge.py` | `data/gauges/labels.csv` | `public/validation/vision.json` |

Run from the repo root: `python ml/validation/01_changepoint.py`. Until a dataset is present, `/validation` stays on "Not yet run".
