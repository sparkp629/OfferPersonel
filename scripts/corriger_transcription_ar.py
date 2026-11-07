#!/usr/bin/env python3
"""Audit d'un SRT arabe + propositions de corrections via l'API OpenAI, sans toucher à l'original.

Utilisation depuis la racine du projet Remotion :
  py -3.13 scripts/corriger_transcription_ar.py --source data/transcript.ar.srt
  py -3.13 scripts/corriger_transcription_ar.py --source data/transcript.ar.srt --api

En mode --api : pip install openai ; OPENAI_API_KEY dans .env (à la racine) ou l'environnement.
Le modèle ne reçoit QUE LE TEXTE (pas l'audio), donc les corrections restent des propositions.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

TIMECODE = re.compile(r"^(\d{2,}):(\d{2}):(\d{2})[,\.](\d{3})\s*-->\s*(\d{2,}):(\d{2}):(\d{2})[,\.](\d{3})$")
AR = re.compile(r"[\u0600-\u06ff]")
NON_AR_SCRIPT = re.compile(r"[A-Za-z\u0370-\u03FF\u0400-\u04FF]")


def timestamp_seconds(t: str) -> float:
    h, m, s_ms = t.replace('.', ',').split(':')
    sec, ms = s_ms.split(',')
    return int(h) * 3600 + int(m) * 60 + int(sec) + int(ms) / 1000


def read_srt(path: Path) -> list[dict]:
    content = path.read_text(encoding="utf-8-sig")
    segments: list[dict] = []
    for block in re.split(r"\n\s*\n", content.replace("\r\n", "\n").strip()):
        lines = [s.strip() for s in block.splitlines() if s.strip()]
        found = next(((i, line) for i, line in enumerate(lines) if TIMECODE.match(line)), None)
        if not found:
            continue
        i, line = found
        times = TIMECODE.match(line)
        assert times
        original_number = lines[i - 1] if i else str(len(segments))
        text = " ".join(lines[i + 1:]).strip()
        start, end = line.split("-->")
        segments.append({"id": len(segments), "number": original_number,
                         "start": start.strip(), "end": end.strip(), "original": text,
                         "proposed": text, "text": text, "uncertain": False, "reason": ""})
    if not segments:
        raise ValueError(f"Aucun segment SRT trouvé dans {path}")
    return segments


def audit(rows: list[dict]) -> dict[int, list[str]]:
    issues: dict[int, list[str]] = {s["id"]: [] for s in rows}
    for i, s in enumerate(rows):
        tags = issues[s["id"]]
        start, end = timestamp_seconds(s["start"]), timestamp_seconds(s["end"])
        if end <= start:
            tags.append("durée négative ou nulle")
        if i and start < timestamp_seconds(rows[i-1]["end"]) - 0.001:
            tags.append("chevauchement avec le segment précédent")
        if not s["original"]:
            tags.append("segment vide")
        if "\ufffd" in s["original"]:
            tags.append("caractère invalide / encodage corrompu")
        if NON_AR_SCRIPT.search(s["original"]):
            tags.append("lettres hors alphabet arabe (vérifier s'il s'agit d'un emprunt réel)")
        if i and s["original"] == rows[i-1]["original"]:
            tags.append("répétition exacte du segment précédent : réécouter")
        if end - start > 12:
            tags.append("long segment : vérifier la segmentation")
    return issues


def load_key(dotenv: Path) -> None:
    if os.environ.get("OPENAI_API_KEY"):
        return
    if not dotenv.exists():
        return
    for line in dotenv.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        if line.startswith("OPENAI_API_KEY="):
            value = line.split("=", 1)[1].strip().strip('"\'')
            if value:
                os.environ["OPENAI_API_KEY"] = value
            return


SCHEMA = {
    "type": "object",
    "properties": {"segments": {"type": "array", "items": {
        "type": "object", "properties": {
            "id": {"type": "integer"},
            "proposed": {"type": "string"},
            "uncertain": {"type": "boolean"},
            "reason": {"type": "string"}
        },
        "required": ["id", "proposed", "uncertain", "reason"],
        "additionalProperties": False
    }}},
    "required": ["segments"],
    "additionalProperties": False
}


def apply_llm(rows: list[dict], prompt: str, model: str, batch: int) -> None:
    try:
        from openai import OpenAI
    except ImportError as exc:
        raise RuntimeError("Installer l'outil API : py -3.13 -m pip install openai") from exc
    if not os.environ.get("OPENAI_API_KEY"):
        raise RuntimeError("OPENAI_API_KEY introuvable dans l'environnement ou .env")
    client = OpenAI()
    for offset in range(0, len(rows), batch):
        subset = rows[offset:offset + batch]
        context = rows[max(0, offset-2):min(len(rows), offset+batch+2)]
        payload = {
            "context": [{"id": x["id"], "text": x["original"]} for x in context],
            "to_correct": [{"id": x["id"], "text": x["original"]} for x in subset],
        }
        print(f"Analyse linguistique : segments {offset + 1}–{offset + len(subset)} / {len(rows)}", flush=True)
        response = client.responses.create(
            model=model,
            instructions=prompt,
            input=json.dumps(payload, ensure_ascii=False),
            text={"format": {"type": "json_schema", "name": "arabic_transcription_review",
                             "strict": True, "schema": SCHEMA}},
        )
        if not response.output_text:
            raise RuntimeError("L'API n'a pas retourné de texte structuré")
        items = json.loads(response.output_text)["segments"]
        received = [x["id"] for x in items]
        expected = [x["id"] for x in subset]
        if sorted(received) != sorted(expected) or len(received) != len(expected):
            raise RuntimeError(f"Segments renvoyés incorrects : attendu {expected}, reçu {received}")
        by_id = {x["id"]: x for x in items}
        for s in subset:
            correction = by_id[s["id"]]
            proposed = correction["proposed"].strip() or s["original"]
            s["proposed"] = proposed
            s["uncertain"] = bool(correction["uncertain"])
            s["reason"] = correction["reason"].strip()
            # Protection contre les inventions : un passage déclaré incertain
            # reste dans le SRT original, la proposition est dans le rapport.
            s["text"] = s["original"] if s["uncertain"] else proposed


def create_outputs(rows: list[dict], issues: dict[int, list[str]], src: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    srt = []
    for s in rows:
        srt.append(f'{s["number"]}\n{s["start"]} --> {s["end"]}\n{s["text"]}')
    dest.write_text("\n\n".join(srt) + "\n", encoding="utf-8-sig")
    json_path = dest.with_suffix(".json")
    obj = {"language": "ar", "segments": [{
        "start": timestamp_seconds(s["start"]), "end": timestamp_seconds(s["end"]),
        "text": s["text"], "words": []
    } for s in rows]}
    json_path.write_text(json.dumps(obj, indent=2, ensure_ascii=False), encoding="utf-8")
    md_path = dest.with_name(dest.stem + ".rapport.md")
    report = ["# Révision de transcription arabe — propositions à contrôler",
              "", f"Source intacte : `{src}`", "",
              "Le modèle n'a pas écouté la voix. Les passages incertains restent inchangés dans le SRT révisé.",
              "Les horodatages sont recopiés à l'identique et peuvent encore se chevaucher.", ""]
    flagged = 0
    for s in rows:
        notes = issues[s["id"]]
        if s["uncertain"] or notes or s["proposed"] != s["original"]:
            flagged += 1
            report += [f'## Segment {s["number"]} — {s["start"]} → {s["end"]}',
                       "", f'- Original : {s["original"]}',
                       f'- Proposition : {s["proposed"]}',
                       f'- Statut : {"À réécouter" if s["uncertain"] else "À relire"}',
                       f'- Motif : {s["reason"] or "—"}']
            if notes:
                report.append('- Alertes techniques : ' + ' ; '.join(notes))
            report.append("")
    md_path.write_text("\n".join(report), encoding="utf-8-sig")
    print(f"Fichiers créés : {dest}, {json_path}, {md_path}")
    print(f"Segments : {len(rows)} ; à examiner dans le rapport : {flagged}")
    print("IMPORTANT : ne remplace pas data/transcript.json avant validation à l'écoute.")


def main() -> int:
    p = argparse.ArgumentParser(description="Contrôle des SRT arabes et propositions de correction")
    p.add_argument("--source", default="data/transcript.ar.srt")
    p.add_argument("--dest", default="data/transcript.ar.revu.srt")
    p.add_argument("--prompt", default="PROMPT_TRANSCRIPTION_AR.md")
    p.add_argument("--api", action="store_true", help="Propositions par IA (appel API facturé)")
    p.add_argument("--model", default="gpt-5.6-terra", help="Modèle OpenAI à utiliser si --api")
    p.add_argument("--batch", type=int, default=8, help="Segments par requête API")
    p.add_argument("--dotenv", default=".env")
    args = p.parse_args()
    if not (1 <= args.batch <= 30):
        p.error("--batch doit être entre 1 et 30")
    source = Path(args.source)
    if not source.is_file():
        p.error(f"Fichier SRT absent : {source}. Lance le script depuis la racine du projet.")
    rows = read_srt(source)
    issues = audit(rows)
    if args.api:
        prompt_path = Path(args.prompt)
        if not prompt_path.is_file():
            p.error(f"Fichier de prompt absent : {prompt_path}")
        load_key(Path(args.dotenv))
        apply_llm(rows, prompt_path.read_text(encoding="utf-8-sig"), args.model, args.batch)
    create_outputs(rows, issues, source, Path(args.dest))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, ValueError, UnicodeError) as error:
        print(f"Erreur : {error}", file=sys.stderr)
        sys.exit(1)
