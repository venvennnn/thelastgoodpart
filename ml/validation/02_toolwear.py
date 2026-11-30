"""Weibull tool-life fit. Stops if the CNC wear dataset is missing."""
import sys
from pathlib import Path

path = Path(__file__).resolve().parent / "data" / "toolwear"
if not path.exists():
    sys.exit("Missing dataset. Place the PHM 2010 or Michigan CNC mill files in ml/validation/data/toolwear/. This script will not substitute simulated rows.")
print("Dataset found. The fit is not implemented in this build.")
sys.exit(1)
