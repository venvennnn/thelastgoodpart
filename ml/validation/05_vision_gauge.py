"""Gauge-photo accuracy. Stops if hand labels are missing."""
import sys
from pathlib import Path

path = Path(__file__).resolve().parent / "data" / "gauges" / "labels.csv"
if not path.exists():
    sys.exit("Missing dataset. Add hand-labelled gauge photos and ml/validation/data/gauges/labels.csv. This script will not invent a sample size.")
print("Labels found. The scorer is not implemented in this build.")
sys.exit(1)
