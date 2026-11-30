"""FUNSD field extraction. Stops if the dataset is missing."""
import sys
from pathlib import Path

path = Path(__file__).resolve().parent / "data" / "funsd"
if not path.exists():
    sys.exit("Missing dataset. Place FUNSD in ml/validation/data/funsd/. This script will not substitute simulated forms.")
print("Dataset found. The extractor is not implemented in this build.")
sys.exit(1)
