"""MVTec surface AUROC. Stops if the dataset is missing."""
import sys
from pathlib import Path

path = Path(__file__).resolve().parent / "data" / "mvtec"
if not path.exists():
    sys.exit("Missing dataset. Place MVTec AD in ml/validation/data/mvtec/. This script will not substitute simulated images.")
print("Dataset found. PatchCore is not implemented in this build.")
sys.exit(1)
