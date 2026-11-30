"""Weibull time-to-wear on a public CNC tool-wear set.

Accepts the University of Michigan CNC mill tool-wear CSV or a PHM 2010 cut file.
Stops if the file is missing. Does not fit a Weibull to simulated wear.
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
OUT = ROOT / "public" / "validation" / "toolwear.json"

CANDIDATES = [
    DATA / "toolwear.csv",
    DATA / "cnc" / "train.csv",
    DATA / "phm2010" / "c1.csv",
    DATA / "phm" / "c1_wear.csv",
]


def stop(message: str) -> None:
    print(message)
    print("No file was written to public/validation/toolwear.json.")
    sys.exit(1)


def find_file() -> Path:
    path = next((p for p in CANDIDATES if p.is_file()), None)
    if path is None:
        stop(
            "STOP: no CNC tool-wear file was found.\n"
            "Download one of these into notebooks/data (gitignored):\n"
            "  - University of Michigan CNC Mill Tool Wear (Kaggle): notebooks/data/toolwear.csv\n"
            "    or notebooks/data/cnc/train.csv\n"
            "  - PHM Society 2010 milling: notebooks/data/phm2010/c1.csv\n"
            "    with a time or cut column and a wear column (VB, wear, flank).\n"
            "This notebook will not substitute a synthetic lifetime sample."
        )
    assert path is not None
    return path


def column(header: list[str], names: tuple[str, ...]) -> int | None:
    lowered = [h.strip().lower() for h in header]
    for name in names:
        if name in lowered:
            return lowered.index(name)
    for i, h in enumerate(lowered):
        if any(name in h for name in names):
            return i
    return None


def lifetimes(path: Path) -> tuple[str, list[float]]:
    with path.open(newline="") as handle:
        reader = csv.reader(handle)
        header = next(reader, None)
        if not header:
            stop(f"STOP: {path} is empty.")
        wear_i = column(header, ("wear", "flank", "vb", "tool_wear", "flank_wear"))
        time_i = column(header, ("time", "cut", "minute", "cycle", "timestamp"))
        if wear_i is None:
            stop(
                f"STOP: {path.name} has no wear column (looked for wear, flank, VB, tool_wear). "
                "Refusing to treat another column as tool wear."
            )
        rows = []
        for row in reader:
            if wear_i >= len(row) or row[wear_i] == "":
                continue
            try:
                wear = float(row[wear_i])
            except ValueError:
                continue
            time = None
            if time_i is not None and time_i < len(row) and row[time_i] != "":
                try:
                    time = float(row[time_i])
                except ValueError:
                    time = None
            rows.append((time if time is not None else float(len(rows) + 1), wear))
    if len(rows) < 8:
        stop("STOP: fewer than 8 wear readings. Not enough for a Weibull fit.")
    # Time to first crossing of the upper quartile of observed wear, per contiguous run.
    wears = [w for _, w in rows]
    threshold = sorted(wears)[int(0.75 * (len(wears) - 1))]
    times: list[float] = []
    start = rows[0][0]
    crossed = False
    for t, w in rows:
        if w >= threshold and not crossed:
            span = t - start
            if span > 0:
                times.append(span)
            crossed = True
        if w < threshold and crossed:
            start = t
            crossed = False
    if len(times) < 3:
        # One tool, one life: duration of the file in the time column.
        span = rows[-1][0] - rows[0][0]
        if span <= 0:
            stop("STOP: the time column does not increase, so there is no lifetime to fit.")
        times = [span]
        note = "Single observed life (file duration until the series ends). Interval will be wide."
    else:
        note = f"Lives are time to flank wear ≥ {threshold:.4g} (75th percentile of this file)."
    return note, times


def weibull_mle(times: list[float]) -> dict:
    """Newton fit of a 2-parameter Weibull. Scale is in the same unit as `times`."""
    xs = [t for t in times if t > 0]
    if len(xs) < 1:
        stop("STOP: no positive lifetimes.")
    # Shape via the standard one-dimensional MLE.
    def score(k: float) -> float:
        logs = [math.log(x) for x in xs]
        mean_log = sum(logs) / len(xs)
        xk = [x**k for x in xs]
        return 1 / k + mean_log - sum(xk[i] * logs[i] for i in range(len(xs))) / sum(xk)

    lo, hi = 0.2, 8.0
    if score(lo) * score(hi) > 0:
        k = 1.5
    else:
        for _ in range(60):
            mid = 0.5 * (lo + hi)
            if score(lo) * score(mid) <= 0:
                hi = mid
            else:
                lo = mid
        k = 0.5 * (lo + hi)
    lam = (sum(x**k for x in xs) / len(xs)) ** (1 / k)
    # Observed information for k is rough; report a Wald interval only when n ≥ 8.
    return {"k": k, "lambda": lam, "n": len(xs)}


def main() -> None:
    path = find_file()
    note, times = lifetimes(path)
    fit = weibull_mle(times)
    if fit["n"] >= 8:
        # Crude SE from the second derivative of the profile log-likelihood at the MLE.
        k = fit["k"]
        eps = 1e-3 * k

        def nll(shape: float) -> float:
            lam = (sum(x**shape for x in times) / len(times)) ** (1 / shape)
            return -sum(math.log(shape / lam) + (shape - 1) * math.log(x / lam) - (x / lam) ** shape for x in times)

        curv = (nll(k + eps) - 2 * nll(k) + nll(k - eps)) / eps**2
        se = 1 / math.sqrt(curv) if curv > 0 else None
    else:
        se = None
    payload = {
        "dataset": path.name,
        "path": str(path.relative_to(DATA.parent.parent)),
        "k": fit["k"],
        "lambda": fit["lambda"],
        "lambdaUnit": "same unit as the time column in the source file",
        "nLives": fit["n"],
        "kStandardError": se,
        "kInterval95": [fit["k"] - 1.96 * se, fit["k"] + 1.96 * se] if se else None,
        "note": note,
        "source": "weibull-mle-on-downloaded-file",
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2))
    print(f"Wrote {OUT}: k={fit['k']:.3f}, lambda={fit['lambda']:.3f}, n={fit['n']}.")


if __name__ == "__main__":
    main()
