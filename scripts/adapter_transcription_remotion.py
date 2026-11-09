from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "transcriptions_fr_ar"

ARABIC_RE = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]")
END_PUNCTUATION = (".", "!", "?", "؟", "؛")


def detect_script(text):
    has_arabic = bool(ARABIC_RE.search(text))
    has_latin = bool(re.search(r"[A-Za-z]", text))
    if has_arabic and has_latin:
        return "mixed"
    if has_arabic:
        return "arabic"
    if has_latin:
        return "latin"
    return "unknown"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--pause", type=float, default=0.65)
    parser.add_argument("--max-words", type=int, default=8)
    parser.add_argument("--public-output", type=Path, default=ROOT / "public" / "transcription" / "transcript.remotion.json")
    args = parser.parse_args()

    candidates = sorted(
        DATA_DIR.rglob("transcript.words.json"),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    ) if args.input is None else [args.input]

    if not candidates:
        raise FileNotFoundError("Aucune transcription trouvée.")

    source = candidates[0].resolve()
    words = json.loads(source.read_text(encoding="utf-8"))

    if not isinstance(words, list) or not words:
        raise ValueError("Transcription vide ou invalide.")

    segments = []
    current = []

    def flush():
        if not current:
            return

        text = " ".join(str(w["word"]).strip() for w in current)
        segments.append({
            "start": float(current[0]["start"]),
            "end": float(current[-1]["end"]),
            "text": text,
            "script": detect_script(text),
            "language": None,
            "words": [
                {
                    "word": w["word"],
                    "start": float(w["start"]),
                    "end": float(w["end"]),
                    "score": w.get("score"),
                    "language": w.get("language"),
                    "source_chunk": w.get("source_chunk"),
                }
                for w in current
            ],
        })
        current.clear()

    previous_start = -1.0

    for i, word in enumerate(words):
        start = float(word["start"])
        end = float(word["end"])
        text = str(word["word"]).strip()

        if not text or start < 0 or end <= start or start < previous_start:
            raise ValueError(f"Mot invalide à l'index {i}.")

        previous_start = start

        if current:
            gap = start - float(current[-1]["end"])
            previous_text = str(current[-1]["word"]).strip()

            if (
                gap > args.pause
                or len(current) >= args.max_words
                or previous_text.endswith(END_PUNCTUATION)
            ):
                flush()

        current.append(word)

    flush()

    recovered = sum(len(s["words"]) for s in segments)
    if recovered != len(words):
        raise RuntimeError("Des mots ont été perdus.")

    output = args.output or source.with_name("transcript.remotion.json")
    output.parent.mkdir(parents=True, exist_ok=True)

    result = {
        "schema_version": 1,
        "source_file": source.name,
        "duration": max(float(w["end"]) for w in words),
        "word_count": len(words),
        "segment_count": len(segments),
        "language": None,
        "direction": "auto",
        "segments": segments,
    }

    serialized = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    output.write_text(serialized, encoding="utf-8")
    public_output = args.public_output.resolve()
    public_output.parent.mkdir(parents=True, exist_ok=True)
    public_output.write_text(serialized, encoding="utf-8")

    print("Adaptation terminée.")
    print(f"Mots source    : {len(words)}")
    print(f"Mots exportés  : {recovered}")
    print(f"Segments       : {len(segments)}")
    print(f"Durée          : {result['duration']:.3f} s")
    print(f"Fichier        : {output}")
    print(f"Copie Remotion : {public_output}")


if __name__ == "__main__":
    main()
