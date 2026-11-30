"""Changepoint lead time on Bosch or SECOM. Stops if the dataset is missing."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
candidates = [ROOT / "ml" / "validation" / "data" / "secom.csv", ROOT / "ml" / "validation" / "data" / "bosch"]
if not any(path.exists() for path in candidates):
    sys.exit("Missing dataset. Place SECOM at ml/validation/data/secom.csv or Bosch files in ml/validation/data/bosch/. This script will not substitute simulated rows.")
print("Dataset found. The estimator is not implemented in this build — do not treat this as a result.")
sys.exit(1)
