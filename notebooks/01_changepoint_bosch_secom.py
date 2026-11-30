"""BOCPD on a real process series.

Looks for Bosch Production Line or SECOM measurements under notebooks/data.
Stops if neither file is present. Never writes a synthetic series under these names.
"""

from __future__ import annotations

import csv
import json
import math
import sys
from pathlib import Path

def _roots() -> tuple[Path, Path]:
    try:
        here = Path(__file__).resolve().parent
        return here.parent, here / "data"
    except NameError:
        cwd = Path.cwd()
        here = cwd / "notebooks" if (cwd / "notebooks").is_dir() else cwd
        root = cwd if (cwd / "public").is_dir() else cwd.parent
        return root, here / "data"


ROOT, DATA = _roots()
OUT = ROOT / "public" / "validation" / "changepoint_real.json"

CANDIDATES = [
    DATA / "secom.data",
    DATA / "secom" / "secom.data",
    DATA / "uci-secom" / "secom.data",
    DATA / "bosch" / "train_numeric.csv",
    DATA / "train_numeric.csv",
]


def stop(message: str) -> None:
    print(message)
    print("No file was written to public/validation/changepoint_real.json.")
    sys.exit(1)


def lgamma(x: float) -> float:
    return math.lgamma(x)


def logsumexp(values: list[float]) -> float:
    finite = [v for v in values if math.isfinite(v)]
    if not finite:
        return float("-inf")
    m = max(finite)
    return m + math.log(sum(math.exp(v - m) for v in finite))


def bocpd(values: list[float], hazard_run: int = 80) -> dict:
    """Adams & MacKay 2007, Normal-Gamma, constant hazard. Same indexing as /lib/changepoint."""
    hazard = 1 / max(2, hazard_run)
    prior = {"kappa": 2.0, "mu": 0.0, "alpha": 2.0, "beta": 1e-5}
    log_r = [0.0]
    stats = [dict(prior)]

    def update(s: dict, x: float) -> dict:
        kappa = s["kappa"] + 1
        mu = (s["kappa"] * s["mu"] + x) / kappa
        alpha = s["alpha"] + 0.5
        beta = s["beta"] + (s["kappa"] * (x - s["mu"]) ** 2) / (2 * kappa)
        return {"kappa": kappa, "mu": mu, "alpha": alpha, "beta": beta}

    def log_pred(x: float, s: dict) -> float:
        nu = 2 * s["alpha"]
        scale2 = (s["beta"] * (s["kappa"] + 1)) / (s["alpha"] * s["kappa"])
        z = (x - s["mu"]) ** 2 / (nu * scale2)
        return (
            lgamma((nu + 1) / 2)
            - lgamma(nu / 2)
            - 0.5 * math.log(nu * math.pi * scale2)
            - ((nu + 1) / 2) * math.log(1 + z)
        )

    for x in values:
        preds = [log_pred(x, s) for s in stats]
        growth = [float("-inf")] * (len(stats) + 1)
        cp_terms = []
        for r, s in enumerate(stats):
            base = log_r[r] + preds[r]
            growth[r + 1] = base + math.log(1 - hazard)
            cp_terms.append(base + math.log(hazard))
        log_new = [logsumexp(cp_terms), *growth[1:]]
        norm = logsumexp(log_new)
        log_r = [v - norm for v in log_new]
        stats = [dict(prior), *[update(s, x) for s in stats]]

    t = len(values)
    posterior = [0.0] * t
    for r, mass in enumerate(log_r):
        start = t - 1 if r == 0 else t - r
        if 0 <= start < t:
            posterior[start] += math.exp(mass)
    total = sum(posterior) or 1
    posterior = [p / total for p in posterior]
    map_index = max(range(t), key=lambda i: posterior[i])
    order = sorted(range(t), key=lambda i: posterior[i], reverse=True)
    covered = 0.0
    chosen = []
    for i in order:
        chosen.append(i)
        covered += posterior[i]
        if covered >= 0.9:
            break
    return {
        "mapIndex": map_index,
        "interval": [min(chosen), max(chosen)],
        "posterior": [round(p, 6) for p in posterior],
        "mapMass": posterior[map_index],
    }


def load_series() -> tuple[str, str, list[float]]:
    path = next((p for p in CANDIDATES if p.is_file()), None)
    if path is None:
        stop(
            "STOP: real process data was not found.\n"
            "Download one of:\n"
            "  - UCI SECOM: place secom.data at notebooks/data/secom.data\n"
            "    https://archive.ics.uci.edu/dataset/179/secom\n"
            "  - Bosch Production Line Performance (Kaggle, needs a login):\n"
            "    place train_numeric.csv at notebooks/data/bosch/train_numeric.csv\n"
            "This notebook will not invent a series and call it SECOM or Bosch."
        )
    assert path is not None
    if path.name == "secom.data":
        values = read_secom(path)
        return "UCI SECOM", str(path.relative_to(DATA.parent.parent)), values
    values = read_bosch(path)
    return "Bosch Production Line Performance", str(path.relative_to(DATA.parent.parent)), values


def read_secom(path: Path) -> list[float]:
    rows: list[list[float]] = []
    with path.open() as handle:
        for line in handle:
            parts = line.split()
            if len(parts) < 10:
                continue
            try:
                rows.append([float(p) if p != "NaN" else math.nan for p in parts])
            except ValueError:
                continue
    if len(rows) < 50:
        stop(f"STOP: {path} did not contain a usable SECOM matrix.")
    # First feature with enough finite values. Index, not a tuned result.
    width = max(len(r) for r in rows)
    best_col = None
    best_count = 0
    for col in range(min(width, 40)):
        count = sum(1 for r in rows if col < len(r) and math.isfinite(r[col]))
        if count > best_count:
            best_count = count
            best_col = col
    if best_col is None or best_count < 50:
        stop("STOP: SECOM file has no numeric column with 50 finite values.")
    series = [r[best_col] for r in rows if best_col < len(r) and math.isfinite(r[best_col])]
    return series[:600]


def read_bosch(path: Path) -> list[float]:
    with path.open(newline="") as handle:
        reader = csv.reader(handle)
        header = next(reader, None)
        if not header:
            stop(f"STOP: {path} is empty.")
        numeric = [i for i, name in enumerate(header) if name not in ("Id", "Response")]
        if not numeric:
            stop("STOP: Bosch CSV has no numeric feature columns.")
        col = numeric[0]
        values: list[float] = []
        for row in reader:
            if len(values) >= 600:
                break
            if col >= len(row) or row[col] == "":
                continue
            try:
                values.append(float(row[col]))
            except ValueError:
                continue
    if len(values) < 50:
        stop("STOP: Bosch CSV did not yield 50 numeric readings in the first feature.")
    return values


def main() -> None:
    source, rel, raw = load_series()
    mean = sum(raw) / len(raw)
    var = sum((x - mean) ** 2 for x in raw) / max(1, len(raw) - 1)
    std = math.sqrt(var) or 1
    centered = [(x - mean) / std for x in raw]
    result = bocpd(centered)
    payload = {
        "dataset": source,
        "path": rel,
        "n": len(centered),
        "note": "Standardised real measurements. Posterior is over the start index of the current regime.",
        "mapIndex": result["mapIndex"],
        "mapMass": result["mapMass"],
        "interval": result["interval"],
        "seriesSample": [round(v, 4) for v in centered[:80]],
        "posteriorSample": result["posterior"][:80],
        "posteriorSum": round(sum(result["posterior"]), 6),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2))
    print(f"Wrote {OUT} from {source} ({len(centered)} points). MAP index {result['mapIndex']}.")


if __name__ == "__main__":
    main()
