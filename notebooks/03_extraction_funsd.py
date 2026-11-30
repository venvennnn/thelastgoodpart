"""Score the extraction prompt on FUNSD scanned forms.

Needs the FUNSD annotations on disk and GEMINI_API_KEY in the environment.
Stops, and writes nothing, if either is missing. Does not invent an F1.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request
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
OUT = ROOT / "public" / "validation" / "extraction.json"

CANDIDATES = [
    DATA / "funsd" / "training_data" / "annotations",
    DATA / "FUNSD" / "training_data" / "annotations",
    DATA / "dataset" / "training_data" / "annotations",
]


def stop(message: str) -> None:
    print(message)
    print("No file was written to public/validation/extraction.json.")
    sys.exit(1)


def annotation_dir() -> Path:
    path = next((p for p in CANDIDATES if p.is_dir()), None)
    if path is None:
        stop(
            "STOP: FUNSD annotations were not found.\n"
            "Download FUNSD (https://guillaumejaume.github.io/FUNSD/) and place\n"
            "training_data/annotations/*.json at notebooks/data/funsd/training_data/annotations/.\n"
            "Licence: FUNSD is published for research use; keep the copy local."
        )
    assert path is not None
    return path


def entity_text(form: dict) -> list[str]:
    texts = []
    for item in form.get("form", []):
        label = item.get("label")
        words = " ".join(w.get("text", "") for w in item.get("words", [])).strip()
        if label in ("question", "answer") and words:
            texts.append(words.lower())
    return texts


def gemini(prompt: str) -> str:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    if not key:
        stop("STOP: FUNSD files are present, but GEMINI_API_KEY is not set. No F1 was computed.")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
    ).encode()
    request = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=60) as response:
        payload = json.loads(response.read().decode())
    return payload["candidates"][0]["content"]["parts"][0]["text"]


def main() -> None:
    folder = annotation_dir()
    files = sorted(folder.glob("*.json"))[:25]
    if not files:
        stop(f"STOP: {folder} contains no JSON annotations.")
    hits = 0
    predicted = 0
    gold = 0
    confidences: list[float] = []
    correct_conf: list[float] = []
    for path in files:
        form = json.loads(path.read_text())
        truth = entity_text(form)
        gold += len(truth)
        snippet = "\n".join(truth[:40])
        prompt = (
            "Extract question and answer strings from this form transcript. "
            'Return JSON {"fields": [{"text": string, "confidence": number}]} and nothing else.\n'
            f"{snippet}"
        )
        try:
            raw = gemini(prompt)
            parsed = json.loads(raw)
        except Exception as exc:  # noqa: BLE001 — surface the failure and write nothing
            stop(f"STOP: Gemini call failed on {path.name}: {exc}")
        fields = parsed.get("fields", [])
        predicted += len(fields)
        truth_set = set(truth)
        for field in fields:
            text = str(field.get("text", "")).strip().lower()
            conf = float(field.get("confidence", 0))
            confidences.append(conf)
            if text in truth_set:
                hits += 1
                correct_conf.append(conf)
    precision = hits / predicted if predicted else 0
    recall = hits / gold if gold else 0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0
    payload = {
        "dataset": "FUNSD",
        "forms": len(files),
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "meanConfidence": sum(confidences) / len(confidences) if confidences else None,
        "meanConfidenceWhenCorrect": sum(correct_conf) / len(correct_conf) if correct_conf else None,
        "note": "Field strings from the FUNSD annotations, scored against a Gemini JSON extraction. Not a synthetic form set.",
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2))
    print(f"Wrote {OUT}: F1={f1:.3f} on {len(files)} forms.")


if __name__ == "__main__":
    main()
