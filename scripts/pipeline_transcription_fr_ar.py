"""Pipeline FR-AR : découpage, transcription OpenAI, alignement WhisperX, TXT + SRT + JSON Remotion.

À placer dans <projet>/scripts/ puis lancer depuis la racine du projet.
Le programme est reprenable : il réutilise les morceaux déjà transcrits/alignés.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CHUNK_SECONDS = 240
DEFAULT_OVERLAP_SECONDS = 8
DEFAULT_BITRATE = "96k"
API_MODEL = "gpt-transcribe"


def atomic_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + ".tmp")
    temp.write_text(content, encoding="utf-8")
    temp.replace(path)


def atomic_json(path: Path, value) -> None:
    atomic_text(path, json.dumps(value, ensure_ascii=False, indent=2))


def find_ffmpeg_tool(name: str) -> str:
    found = shutil.which(name)
    candidate = Path(found) if found else None

    if candidate is None:
        local = Path(os.environ.get("LOCALAPPDATA", ""))
        candidates = [
            local / "Microsoft" / "WinGet" / "Packages" / "Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe" / "ffmpeg-9.0.2-full_build" / "bin" / f"{name}.exe",
            local / "hermes" / "tools" / "ffmpeg-9.0.1-win32-x64" / "bin" / f"{name}.exe",
        ]
        candidate = next((item for item in candidates if item.is_file()), None)

    if candidate is not None and candidate.is_file():
        tool_dir = str(candidate.resolve().parent)
        existing = os.environ.get("PATH", "").split(os.pathsep)
        normalized = {
            os.path.normcase(os.path.abspath(entry))
            for entry in existing if entry.strip()
        }
        if os.path.normcase(os.path.abspath(tool_dir)) not in normalized:
            os.environ["PATH"] = tool_dir + os.pathsep + os.environ.get("PATH", "")
        return str(candidate)

    raise FileNotFoundError(
        f"{name} introuvable. VÃ©rifie que FFmpeg est installÃ© et prÃ©sent dans le PATH."
    )

def probe_duration(ffprobe: str, source: Path) -> float:
    result = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(source)],
        check=True,
        capture_output=True,
        text=True,
    )
    try:
        duration = float(result.stdout.strip())
    except ValueError as exc:
        raise RuntimeError(f"Impossible de lire la durée du fichier : {source}") from exc
    if duration <= 0:
        raise RuntimeError("La durée du fichier audio est nulle ou invalide.")
    return duration


def file_fingerprint(path: Path, config: str) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while True:
            block = stream.read(1024 * 1024)
            if not block:
                break
            digest.update(block)
    digest.update(config.encode("utf-8"))
    return digest.hexdigest()[:12]


def make_chunks(source: Path, run_dir: Path, ffmpeg: str, duration: float,
                chunk_seconds: int, overlap_seconds: int):
    step = chunk_seconds - overlap_seconds
    if step <= 0:
        raise ValueError("La durée d'un segment doit être supérieure au chevauchement.")

    audio_dir = run_dir / "chunks_audio"
    text_dir = run_dir / "chunks_text"
    aligned_dir = run_dir / "chunks_aligned"
    audio_dir.mkdir(parents=True, exist_ok=True)
    text_dir.mkdir(parents=True, exist_ok=True)
    aligned_dir.mkdir(parents=True, exist_ok=True)

    chunks = []
    index = 1
    start = 0.0
    while start < duration - 0.05:
        length = min(float(chunk_seconds), duration - start)
        audio_path = audio_dir / f"audio_{index:03d}.mp3"
        text_path = text_dir / f"texte_{index:03d}.txt"
        aligned_path = aligned_dir / f"segment_{index:03d}.json"

        if not audio_path.exists() or audio_path.stat().st_size < 1000:
            temp_audio = audio_path.with_name(audio_path.stem + ".tmp.mp3")
            command = [
                ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                "-ss", f"{start:.3f}", "-i", str(source), "-t", f"{length:.3f}",
                "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "16000",
                "-c:a", "libmp3lame", "-b:a", DEFAULT_BITRATE, str(temp_audio),
            ]
            subprocess.run(command, check=True)
            if not temp_audio.exists() or temp_audio.stat().st_size < 1000:
                raise RuntimeError(f"Le segment audio {index} n'a pas été créé correctement.")
            temp_audio.replace(audio_path)

        chunks.append({
            "number": index,
            "start": start,
            "duration": length,
            "audio": audio_path,
            "text": text_path,
            "aligned": aligned_path,
        })
        index += 1
        start += step

    return chunks


def transcribe_chunk(client, chunk: dict) -> None:
    text_path = chunk["text"]
    if text_path.exists() and text_path.stat().st_size > 0:
        print(f"  Texte déjà présent : {text_path.name} (repris)")
        return

    prompt = (
        "Enregistrement pouvant alterner entre le français et l'arabe. "
        "Transcris intégralement les paroles réellement prononcées, dans l'ordre. "
        "Ne traduis pas, ne résume pas, ne paraphrase pas et n'ajoute rien. "
        "Conserve le français en français. Pour les paroles arabes, "
        "une translittération fidèle en caractères latins est acceptable "
        "et préférable pour faciliter l'alignement. Ne traduis jamais leur sens. "
        "Respecte les noms propres, les citations et les termes religieux. "
        "Conserve les répétitions audibles et ne complète pas les mots incertains."
    )
    last_error = None
    for attempt in range(1, 5):
        try:
            with chunk["audio"].open("rb") as audio_file:
                result = client.audio.transcriptions.create(
                    model=API_MODEL,
                    file=audio_file,
                    prompt=prompt,
                    extra_body={"languages": ["fr", "ar"]},
                )
            text = (result.text or "").strip()
            if not text:
                raise RuntimeError("L'API a renvoyé une transcription vide.")
            atomic_text(text_path, text + "\n")
            print(f"  Transcription enregistrée : {text_path.name} ({len(text)} caractères)")
            return
        except Exception as exc:
            last_error = exc
            if attempt == 4:
                break
            pause = 3 * (2 ** (attempt - 1))
            print(f"  Échec API (essai {attempt}/4) : {type(exc).__name__}. Nouvelle tentative dans {pause}s.")
            time.sleep(pause)
    raise RuntimeError(f"Transcription impossible pour {chunk['audio'].name} : {last_error}")


def run_alignment_worker(audio_path: Path, text_path: Path, output_path: Path) -> None:
    import whisperx
    import math

    print(f"Lecture audio : {audio_path.name}", flush=True)
    audio = whisperx.load_audio(str(audio_path))
    duration = len(audio) / 16000.0

    text = text_path.read_text(encoding="utf-8").strip()
    if not text:
        raise ValueError(f"Texte vide : {text_path}")

    expected_words = len(text.split())

    print("Chargement du modèle d'alignement français...", flush=True)
    model, metadata = whisperx.load_align_model(
        language_code="fr",
        device="cpu",
    )

    print("Alignement du texte complet...", flush=True)

    aligned = whisperx.align(
        [{"start": 0.0, "end": duration, "text": text}],
        model,
        metadata,
        audio,
        "cpu",
        return_char_alignments=False,
    )

    output_words = []
    rejected = 0

    for item in aligned.get("word_segments", []):
        if item.get("start") is None or item.get("end") is None:
            rejected += 1
            continue

        word = str(item.get("word", "")).strip()
        start = float(item["start"])
        end = float(item["end"])

        if (
            not word
            or not math.isfinite(start)
            or not math.isfinite(end)
            or start < 0
            or end <= start
            or end > duration + 0.25
        ):
            rejected += 1
            continue

        output_words.append({
            "word": word,
            "start": round(start, 3),
            "end": round(end, 3),
            "score": (
                round(float(item["score"]), 4)
                if item.get("score") is not None
                else None
            ),
        })

    output_words.sort(key=lambda item: (item["start"], item["end"]))

    if not output_words:
        raise RuntimeError("WhisperX n'a renvoyé aucun mot aligné.")

    atomic_json(output_path, output_words)

    print(
        f"Alignement enregistré : {len(output_words)} mots "
        f"pour {expected_words} mots attendus.",
        flush=True,
    )

    if len(output_words) != expected_words or rejected:
        print(
            f"AVERTISSEMENT : {rejected} entrées rejetées ; "
            "nombre de mots différent du texte initial.",
            flush=True,
        )



def run_worker_cli() -> bool:
    if len(sys.argv) >= 2 and sys.argv[1] == "--align-worker":
        if len(sys.argv) != 5:
            raise SystemExit("Arguments du processus d'alignement incorrects.")
        run_alignment_worker(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
        return True
    return False


def srt_timestamp(seconds: float) -> str:
    ms = max(0, round(seconds * 1000))
    hours, ms = divmod(ms, 3_600_000)
    minutes, ms = divmod(ms, 60_000)
    secs, ms = divmod(ms, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def sentence_end(word: str) -> bool:
    return bool(re.search(r"[.!?؟۔…][\"'»”’）)\]]*$", word))


def build_srt(words: list[dict], max_words: int = 8, max_seconds: float = 4.8):
    cues = []
    group = []

    def flush():
        nonlocal group
        if not group:
            return
        text = " ".join(item["word"] for item in group if item["word"])
        pieces = text.split()
        lines = []
        line = ""
        for piece in pieces:
            candidate = piece if not line else line + " " + piece
            if len(candidate) > 42 and line:
                lines.append(line)
                line = piece
            else:
                line = candidate
        if line:
            lines.append(line)
        if len(lines) > 2:
            # Évite les sous-titres de plus de deux lignes : on répartit en deux moitiés.
            midpoint = max(1, len(pieces) // 2)
            lines = [" ".join(pieces[:midpoint]), " ".join(pieces[midpoint:])]
        cues.append({
            "start": group[0]["start"],
            "end": max(group[-1]["end"], group[0]["start"] + 0.12),
            "text": "\n".join(lines[:2]),
        })
        group = []

    for item in words:
        token = str(item.get("word", "")).strip()
        if not token:
            continue
        start = float(item["start"])
        end = max(float(item["end"]), start + 0.05)
        if group and (len(group) >= max_words or end - group[0]["start"] > max_seconds):
            flush()
        group.append({"word": token, "start": start, "end": end})
        if sentence_end(token):
            flush()
    flush()
    return cues



# RAPPORT_QUALITE_ALIGNEMENT_V1
def write_alignment_quality_report(words: list[dict], run_dir: Path) -> None:
    """Signale les mots dont l'alignement mérite une vérification humaine."""
    import math

    ordered = sorted(
        words,
        key=lambda item: (float(item.get("start", 0)), float(item.get("end", 0)))
    )

    flagged = []
    low_scores = 0
    invalid_count = 0
    overlap_count = 0
    long_count = 0
    short_count = 0

    def timestamp(value: float) -> str:
        ms = max(0, round(value * 1000))
        hours, ms = divmod(ms, 3_600_000)
        minutes, ms = divmod(ms, 60_000)
        seconds, ms = divmod(ms, 1000)
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}.{ms:03d}"

    def safe(value) -> str:
        return str(value).replace("|", "\\|").replace("\n", " ").strip()

    for index, item in enumerate(ordered):
        reasons = []

        word = str(item.get("word", "")).strip()

        try:
            start = float(item["start"])
            end = float(item["end"])
            duration = end - start
            valid = (
                math.isfinite(start)
                and math.isfinite(end)
                and start >= 0
                and duration > 0
            )
        except (KeyError, TypeError, ValueError):
            start, end, duration = 0.0, 0.0, 0.0
            valid = False

        if not valid:
            invalid_count += 1
            reasons.append("Horodatage invalide")

        raw_score = item.get("score")
        score = None

        if raw_score is None:
            reasons.append("Score d'alignement absent")
        else:
            try:
                score = float(raw_score)
                if not math.isfinite(score):
                    score = None
                    reasons.append("Score invalide")
                elif score < 0.40:
                    low_scores += 1
                    reasons.append("Score très faible (< 0,40)")
                elif score < 0.60:
                    low_scores += 1
                    reasons.append("Score faible (< 0,60)")
            except (TypeError, ValueError):
                reasons.append("Score illisible")

        if valid:
            if duration < 0.05:
                short_count += 1
                reasons.append("Durée très courte (< 0,05 s)")
            elif duration > 1.50:
                long_count += 1
                reasons.append("Durée longue (> 1,50 s)")

        previous = ordered[index - 1] if index > 0 else None
        following = ordered[index + 1] if index + 1 < len(ordered) else None

        if previous and valid:
            try:
                previous_end = float(previous["end"])
                if start < previous_end - 0.03:
                    overlap_count += 1
                    reasons.append("Chevauchement avec le mot précédent")
            except (KeyError, TypeError, ValueError):
                pass

        if reasons:
            context = " ".join(
                str(x.get("word", ""))
                for x in (previous, item, following)
                if x
            )

            flagged.append({
                "index": index + 1,
                "word": word,
                "start": round(start, 3),
                "end": round(end, 3),
                "duration": round(duration, 3),
                "score": round(score, 4) if score is not None else None,
                "reasons": reasons,
                "context": context,
            })

    report = {
        "total_words": len(ordered),
        "words_to_review": len(flagged),
        "low_scores": low_scores,
        "invalid_timestamps": invalid_count,
        "overlaps": overlap_count,
        "long_durations": long_count,
        "short_durations": short_count,
        "score_interpretation": (
            "Le score WhisperX est un indicateur d'alignement, "
            "pas une probabilité de transcription correcte."
        ),
        "items": flagged,
    }

    run_dir.mkdir(parents=True, exist_ok=True)

    atomic_json(
        run_dir / "rapport_qualite_alignement.json",
        report
    )

    lines = [
        "# Rapport de contrôle de l'alignement",
        "",
        f"- Nombre de mots : **{len(ordered)}**",
        f"- Mots à contrôler : **{len(flagged)}**",
        f"- Scores faibles : **{low_scores}**",
        f"- Horodatages invalides : **{invalid_count}**",
        f"- Chevauchements : **{overlap_count}**",
        f"- Durées longues : **{long_count}**",
        f"- Durées très courtes : **{short_count}**",
        "",
        "> Le score WhisperX est un indicateur d'alignement, "
        "pas une probabilité que le mot soit correctement transcrit.",
        "",
        "Les passages ci-dessous sont à écouter. "
        "Aucune parole n'a été corrigée automatiquement.",
        "",
        "| N° | Intervalle | Mot | Score | Durée | Motif | Contexte |",
        "|---:|---|---|---:|---:|---|---|",
    ]

    for item in flagged:
        interval = (
            f"{timestamp(item['start'])} – {timestamp(item['end'])}"
        )
        score_text = (
            f"{item['score']:.3f}"
            if item["score"] is not None
            else "?"
        )
        reasons_text = "; ".join(item["reasons"])

        lines.append(
            f"| {item['index']} "
            f"| {interval} "
            f"| {safe(item['word'])} "
            f"| {score_text} "
            f"| {item['duration']:.3f} s "
            f"| {safe(reasons_text)} "
            f"| {safe(item['context'])} |"
        )

    if not flagged:
        lines.extend([
            "",
            "Aucune anomalie détectée selon les seuils définis.",
            "Une écoute de contrôle globale reste recommandée.",
        ])

    atomic_text(
        run_dir / "rapport_qualite_alignement.md",
        "\n".join(lines) + "\n"
    )

    print(
        f"Rapport qualité : {len(flagged)} mot(s) à contrôler "
        f"sur {len(ordered)}.",
        flush=True,
    )




def build_remotion_segments(words: list[dict]) -> list[dict]:
    """Regroupe les mots alignés en segments lisibles pour le rendu Remotion."""
    segments: list[dict] = []
    group: list[dict] = []
    arabic_re = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]")
    latin_re = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]")

    def flush() -> None:
        nonlocal group
        if not group:
            return
        tokens = [str(item.get("word", "")).strip() for item in group]
        has_arabic = any(arabic_re.search(token) for token in tokens)
        has_latin = any(latin_re.search(token) for token in tokens)
        if has_arabic and has_latin:
            script = "mixed"
        elif has_arabic:
            script = "arabic"
        elif has_latin:
            script = "latin"
        else:
            script = "unknown"

        segment_words = []
        for item in group:
            segment_words.append({
                "word": str(item.get("word", "")),
                "start": round(float(item["start"]), 3),
                "end": round(float(item["end"]), 3),
                "score": item.get("score"),
                "language": item.get("language"),
                "source_chunk": item.get("source_chunk"),
            })
        segments.append({
            "start": segment_words[0]["start"],
            "end": segment_words[-1]["end"],
            "text": " ".join(tokens),
            "script": script,
            "language": None,
            "words": segment_words,
        })
        group = []

    for item in words:
        token = str(item.get("word", "")).strip()
        if not token:
            continue
        start = float(item["start"])
        end = float(item["end"])
        if group:
            gap = start - float(group[-1]["end"])
            group_duration = end - float(group[0]["start"])
            # Nouvelle ligne sur une pause nette, une fin de phrase ou un groupe trop long.
            if (
                gap > 0.85
                or sentence_end(str(group[-1].get("word", "")))
                or len(group) >= 18
                or group_duration > 8.0
            ):
                flush()
        group.append(item)
        if sentence_end(token):
            flush()
    flush()
    return segments


def write_remotion_transcript(words: list[dict], run_dir: Path, duration: float) -> None:
    """Écrit le JSON consommé par Root.tsx, en plus des exports TXT/SRT."""
    segments = build_remotion_segments(words)
    payload = {
        "schema_version": 1,
        "duration": round(float(duration), 6),
        "word_count": len(words),
        "segment_count": len(segments),
        "language": None,
        "direction": "auto",
        "segments": segments,
    }
    output = run_dir / "transcript.remotion.json"
    atomic_json(output, payload)
    print(f"  JSON Remotion : {output}")


def merge_and_export(chunks: list[dict], run_dir: Path, overlap_seconds: int, duration: float) -> None:
    all_words = []
    for index, chunk in enumerate(chunks):
        path = chunk["aligned"]
        if not path.is_file() or path.stat().st_size == 0:
            raise FileNotFoundError(f"Alignement manquant : {path}")
        words = json.loads(path.read_text(encoding="utf-8"))
        for item in words:
            local_start = float(item["start"])
            # Les segments se chevauchent de 8 s. On garde cette zone uniquement
            # dans le segment précédent, pour éviter les mots doublés dans le SRT.
            if index > 0 and local_start < overlap_seconds:
                continue
            global_start = chunk["start"] + local_start
            global_end = chunk["start"] + float(item["end"])
            all_words.append({
                "word": item["word"],
                "start": global_start,
                "end": max(global_end, global_start + 0.05),
                "score": item.get("score"),
                "language": item.get("language"),
                "source_chunk": chunk["number"],
            })

    all_words.sort(key=lambda item: (item["start"], item["end"]))
    # Suppression de doublons stricts très proches, en gardant le score le plus élevé.
    cleaned = []
    for item in all_words:
        if cleaned:
            previous = cleaned[-1]
            same = item["word"].casefold() == previous["word"].casefold()
            different_chunks = item.get("source_chunk") != previous.get("source_chunk")
            intersection = (
                min(float(item["end"]), float(previous["end"]))
                - max(float(item["start"]), float(previous["start"]))
            )
            duplicate = same and different_chunks and intersection > 0.05
            if duplicate:
                if (item.get("score") or 0) > (previous.get("score") or 0):
                    cleaned[-1] = item
                continue
        cleaned.append(item)

    words_path = run_dir / "transcript.words.json"
    text_path = run_dir / "transcript.txt"
    srt_path = run_dir / "transcript.srt"
    atomic_json(words_path, cleaned)
    atomic_text(text_path, " ".join(item["word"] for item in cleaned) + "\n")

    cues = build_srt(cleaned)
    lines = []
    for number, cue in enumerate(cues, start=1):
        lines.extend([
            str(number),
            f"{srt_timestamp(cue['start'])} --> {srt_timestamp(cue['end'])}",
            cue["text"],
            "",
        ])
    # BOM UTF-8 pour une meilleure compatibilité avec certains éditeurs Windows.
    srt_path.write_text("\ufeff" + "\n".join(lines), encoding="utf-8")

    print("\nFichiers finaux créés :")
    print(f"  Texte : {text_path}")
    print(f"  Mots horodatés : {words_path}")
    print(f"  Sous-titres : {srt_path}")
    print(f"  Nombre de mots alignés : {len(cleaned)}")
    print(f"  Nombre de blocs SRT : {len(cues)}")

    write_alignment_quality_report(cleaned, run_dir)
    write_remotion_transcript(cleaned, run_dir, duration)

def resolve_source(raw: str) -> Path:
    candidate = Path(raw).expanduser()
    if not candidate.is_absolute():
        candidate = Path.cwd() / candidate
    if not candidate.exists():
        alternate = ROOT / raw
        if alternate.exists():
            candidate = alternate
    if not candidate.is_file():
        raise FileNotFoundError(f"Fichier audio introuvable : {raw}")
    return candidate.resolve()


def publish_series_assets(source: Path, run_dir: Path, series_id: str,
                          ffmpeg: str, ffprobe: str) -> None:
    """Publie l'audio et le JSON Remotion dans public/, sans déplacer les sources."""
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}", series_id):
        raise ValueError(
            "Identifiant de série invalide. Utilise uniquement lettres, chiffres, '.', '_' ou '-'."
        )

    public_root = ROOT / "public"
    audio_dir = public_root / "audio" / "series" / series_id
    transcript_dir = public_root / "transcription" / "series" / series_id
    audio_dir.mkdir(parents=True, exist_ok=True)
    transcript_dir.mkdir(parents=True, exist_ok=True)

    # Les sources vidéo sont converties en MP3 audio seul. Les fichiers audio
    # sont copiés tels quels afin d'éviter une conversion inutile.
    video_extensions = {".mp4", ".m4v", ".mov", ".mkv", ".webm", ".avi", ".mpeg", ".mpg"}
    if source.suffix.lower() in video_extensions:
        audio_name = f"{source.stem}.mp3"
        audio_destination = audio_dir / audio_name
        subprocess.run(
            [
                ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                "-i", str(source), "-map", "0:a:0", "-vn",
                "-ar", "48000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "192k",
                str(audio_destination),
            ],
            check=True,
        )
    else:
        audio_name = source.name
        audio_destination = audio_dir / audio_name
        try:
            same_file = source.resolve() == audio_destination.resolve()
        except OSError:
            same_file = False
        if not same_file:
            shutil.copy2(source, audio_destination)

    remotion_source = run_dir / "transcript.remotion.json"
    if not remotion_source.is_file() or remotion_source.stat().st_size == 0:
        raise FileNotFoundError(
            f"JSON Remotion introuvable après export : {remotion_source}"
        )
    transcript_destination = transcript_dir / "transcript.remotion.json"
    shutil.copy2(remotion_source, transcript_destination)

    published_audio_duration = probe_duration(ffprobe, audio_destination)
    audio_src = audio_destination.relative_to(public_root).as_posix()
    transcript_src = transcript_destination.relative_to(public_root).as_posix()
    print("\n=== PUBLICATION DES FICHIERS DE LA SÉRIE ===")
    print(f"Audio publié : {audio_destination}")
    print(f"Transcription Remotion publiée : {transcript_destination}")
    print("\nValeurs à reporter dans src/transcription-course.config.ts :")
    print(f"  seriesId: '{series_id}',")
    print(f"  audioSrc: '{audio_src}',")
    print(f"  transcriptSrc: '{transcript_src}',")
    print(f"  audioDuration: {published_audio_duration:.6f},")


def main():
    parser = argparse.ArgumentParser(
        description="Transcription FR-AR complète : OpenAI + alignement WhisperX + TXT/SRT/JSON Remotion."
    )
    parser.add_argument("audio", help="Chemin du fichier audio/vidéo contenant une piste audio")
    parser.add_argument("--chunk-seconds", type=int, default=DEFAULT_CHUNK_SECONDS,
                        help="Durée d'un morceau (défaut : 240 secondes)")
    parser.add_argument("--overlap-seconds", type=int, default=DEFAULT_OVERLAP_SECONDS,
                        help="Chevauchement entre morceaux (défaut : 8 secondes)")
    parser.add_argument(
        "--series-id",
        help=(
            "Identifiant de la série. Publie l'audio et transcript.remotion.json "
            "dans public/audio/series/<id>/ et public/transcription/series/<id>/. "
            "Sans cette option, le comportement historique est conservé."
        ),
    )
    args = parser.parse_args()

    source = resolve_source(args.audio)
    ffmpeg = find_ffmpeg_tool("ffmpeg")
    ffprobe = find_ffmpeg_tool("ffprobe")

    try:
        from dotenv import load_dotenv
        load_dotenv(ROOT / ".env")
    except ImportError:
        pass

    if not os.environ.get("OPENAI_API_KEY"):
        raise RuntimeError(
            "OPENAI_API_KEY introuvable. Vérifie que le fichier .env existe à la racine du projet."
        )
    try:
        from openai import OpenAI
    except ImportError as exc:
        raise RuntimeError(
            "Le SDK OpenAI n'est pas installé dans l'environnement Python actif. "
            "Lance : python -m pip install openai python-dotenv"
        ) from exc

    if args.chunk_seconds < 60:
        raise ValueError("Choisis des morceaux d'au moins 60 secondes.")
    if args.overlap_seconds < 0 or args.overlap_seconds >= args.chunk_seconds:
        raise ValueError("Le chevauchement doit être positif et inférieur à la durée du segment.")
    if args.series_id and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}", args.series_id):
        raise ValueError(
            "Identifiant de série invalide. Utilise uniquement lettres, chiffres, '.', '_' ou '-'."
        )

    align_python = ROOT / ".venv-whisperx" / "Scripts" / "python.exe"
    if not align_python.is_file():
        raise FileNotFoundError(
            f"Interpréteur WhisperX introuvable : {align_python}\n"
            "Vérifie que l'environnement .venv-whisperx a bien été créé."
        )

    duration = probe_duration(ffprobe, source)
    config = f"{API_MODEL}|{args.chunk_seconds}|{args.overlap_seconds}|dual-fr-ar-v1"
    fingerprint = file_fingerprint(source, config)
    safe_stem = re.sub(r"[^A-Za-z0-9._-]+", "_", source.stem).strip("._-") or "audio"
    run_dir = ROOT / "data" / "transcriptions_fr_ar" / f"{safe_stem}_{fingerprint}"
    run_dir.mkdir(parents=True, exist_ok=True)

    print("\n=== PIPELINE DE TRANSCRIPTION FR-AR ===")
    print(f"Source : {source}")
    print(f"Durée : {duration / 60:.2f} minutes")
    print(f"Dossier de travail : {run_dir}")
    print(f"Découpage : {args.chunk_seconds}s avec {args.overlap_seconds}s de chevauchement")

    chunks = make_chunks(
        source, run_dir, ffmpeg, duration, args.chunk_seconds, args.overlap_seconds
    )
    print(f"\n{len(chunks)} morceau(x) audio prêt(s).")

    client = OpenAI(timeout=900.0, max_retries=0)
    print("\n=== 1/3 — TRANSCRIPTION API ===")
    for chunk in chunks:
        print(f"\nMorceau {chunk['number']}/{len(chunks)} : {chunk['audio'].name}")
        transcribe_chunk(client, chunk)

    print("\n=== 2/3 — ALIGNEMENT WHISPERX ===")
    print("Chaque morceau est aligné dans un processus Python séparé pour limiter les plantages Windows.")
    for chunk in chunks:
        if chunk["aligned"].exists() and chunk["aligned"].stat().st_size > 0:
            print(f"Alignement déjà présent : {chunk['aligned'].name} (repris)")
            continue
        command = [
            str(align_python), str(Path(__file__).resolve()), "--align-worker",
            str(chunk["audio"]), str(chunk["text"]), str(chunk["aligned"]),
        ]
        subprocess.run(command, cwd=str(ROOT), check=True)

    print("\n=== 3/3 — FUSION ET EXPORT ===")
    merge_and_export(chunks, run_dir, args.overlap_seconds, duration)
    if args.series_id:
        publish_series_assets(source, run_dir, args.series_id, ffmpeg, ffprobe)
    print("\nPipeline terminée avec succès.")
    print("Pour reprendre après une interruption, relance exactement la même commande : les étapes déjà terminées seront réutilisées.")


if __name__ == "__main__":
    if not run_worker_cli():
        main()
