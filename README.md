# Pipeline de transcription français–arabe et montage Remotion

Ce dépôt réunit un pipeline de transcription audio français/arabe et le projet Remotion du documentaire arabe existant.

## 1. Ce qui fonctionne actuellement

Le script principal est `scripts/pipeline_transcription_fr_ar.py`.

Il effectue automatiquement :

1. le découpage du fichier audio en morceaux (240 secondes par défaut, avec 8 secondes de chevauchement) ;
2. la transcription de chaque morceau avec l'API OpenAI `gpt-transcribe` ;
3. l'alignement du texte complet de chaque morceau avec WhisperX ;
4. la réunification des mots et la reconstitution de leurs temps dans l'enregistrement original ;
5. la génération d'un TXT, d'un JSON mot à mot, d'un SRT et de rapports de contrôle.

La transcription utilise l'endpoint de transcription audio, pas l'endpoint de traduction. Le texte doit suivre les paroles dans leur ordre, sans traduction ni résumé. L'arabe peut être écrit en alphabet arabe ou translittéré en caractères latins : cette différence d'écriture n'est pas un motif de rejet.

Le traitement a été exécuté avec succès sur un enregistrement de 21 min 25 s : six morceaux transcrits, 2 962 mots réunis et 447 blocs SRT générés. Le rapport a signalé 427 éléments à contrôler. Ce résultat valide le fonctionnement technique de la chaîne, mais ne certifie pas à lui seul l'exactitude de toutes les paroles ni de tous les temps. Les passages signalés doivent être réécoutés.

## 2. Pré-requis Windows

- Python 3.13 (version utilisée pour les essais de ce projet) ;
- Node.js et npm ;
- FFmpeg et FFprobe ;
- une clé API OpenAI.

Le pipeline repère FFmpeg dans le PATH ou dans l'installation WinGet connue. Il ajoute le dossier trouvé au PATH du processus afin que les workers WhisperX puissent également appeler `ffmpeg`.

## 3. Installation des environnements Python

Les deux environnements sont séparés volontairement : l'API OpenAI tourne dans `.venv`, tandis que WhisperX tourne dans `.venv-whisperx`.

Depuis la racine du projet :

```powershell
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
& .\.venv\Scripts\python.exe -m pip install -r .\requirements-api.txt

python -m venv .venv-whisperx
& .\.venv-whisperx\Scripts\python.exe -m pip install --upgrade pip
& .\.venv-whisperx\Scripts\python.exe -m pip install -r .\requirements-whisperx.txt
```

Installer les dépendances JavaScript :

```powershell
npm.cmd ci
```

`npm.cmd` évite les problèmes de politique d'exécution qui peuvent bloquer `npm.ps1` dans PowerShell.

## 4. Configuration de la clé API

Créer `.env` à partir de `.env.example` si le fichier n'existe pas :

```powershell
if (!(Test-Path .\.env)) { Copy-Item .\.env.example .\.env }
notepad .\.env
```

Y renseigner :

```text
OPENAI_API_KEY=ta_cle_api
```

Ne jamais publier `.env`, une clé API, des audios sources ou des modèles dans Git.

## 5. Lancer une nouvelle transcription complète

Placer l'audio dans `public/audio/` (ce dossier est ignoré par Git), puis lancer une seule commande depuis la racine :

```powershell
& .\.venv\Scripts\python.exe .\scripts\pipeline_transcription_fr_ar.py ".\public\audio\mon-enregistrement.mp3"
```

Le découpage est automatique. Pour modifier les paramètres :

```powershell
& .\.venv\Scripts\python.exe .\scripts\pipeline_transcription_fr_ar.py ".\public\audio\mon-enregistrement.mp3" --chunk-seconds 240 --overlap-seconds 8
```

Après une interruption, relancer exactement la même commande : le pipeline réutilise les morceaux audio, textes et alignements déjà présents dans le dossier de traitement correspondant.

Les appels API sont facturés selon l'utilisation. Le découpage permet de respecter la limite de taille des fichiers envoyés à l'API.

## 6. Où trouver les résultats

Les résultats sont créés sous :

`data/transcriptions_fr_ar/<nom_audio>_<empreinte>/`

Fichiers principaux :

- `transcript.txt` : transcription complète ;
- `transcript.words.json` : liste des mots avec `start`, `end` et `score` ; c'est la référence horodatée la plus détaillée ;
- `transcript.srt` : sous-titres regroupés à partir des mots horodatés ;
- `rapport_qualite_alignement.md` : rapport lisible des mots ou temps à contrôler ;
- `rapport_qualite_alignement.json` : même rapport sous forme structurée.

Le SRT est un export de sous-titres, pas le fichier maître d'alignement. Le JSON mot à mot conserve les temps individuels. Le pipeline actuel génère le TXT et le SRT complets ; l'outil de sélection/export de plages horaires multiples reste à ajouter.

### Lire le rapport de qualité

Le rapport signale notamment :

- les scores WhisperX inférieurs aux seuils définis ;
- les durées très courtes ou longues ;
- les horodatages invalides ;
- les chevauchements temporels.

Le score WhisperX est un indicateur d'alignement, pas une probabilité que le mot soit correctement transcrit. Un score faible est une invitation à réécouter, pas une correction automatique. Les paroles ne sont jamais modifiées automatiquement par ce rapport.

## 7. Correction de transcription arabe

Le correcteur facultatif est `scripts/corriger_transcription_ar.py`. Son prompt est `PROMPT_TRANSCRIPTION_AR.md`.

Afficher ses paramètres :

```powershell
& .\.venv\Scripts\python.exe .\scripts\corriger_transcription_ar.py --help
```

Il est destiné à la révision d'une transcription arabe. Les propositions incertaines doivent être contrôlées à l'écoute. Ne jamais remplacer le fichier maître par un résultat révisé sans validation humaine.

## 8. Projet vidéo Remotion existant

Le montage actuellement présent est celui du documentaire arabe existant. Ses données actives comprennent notamment :

- `data/transcript.json` ;
- `src/storyboard.json` ;
- les composants dans `src/` ;
- la narration utilisée par le storyboard dans `public/audio/`.

Commandes utiles :

```powershell
npm.cmd run check
npm.cmd run compositions
npm.cmd run dev
npm.cmd run render
npm.cmd run render:vertical
```

- `check` vérifie TypeScript et les données du montage ;
- `compositions` affiche les compositions disponibles ;
- `dev` ouvre le studio Remotion ;
- `render` produit le rendu horizontal ;
- `render:vertical` produit le rendu vertical.

**Limite actuelle pour une nouvelle vidéo :** `transcript.words.json` est une liste de mots horodatés, tandis que le montage existant lit `data/transcript.json` dans un format de segments différent. La conversion automatique entre ces formats, ainsi que la création d'un nouveau storyboard adapté à chaque nouvel enregistrement, ne sont pas encore intégrées. Ne pas copier directement `transcript.words.json` à la place de `data/transcript.json`.

## 9. Structure conservée

- `scripts/pipeline_transcription_fr_ar.py` : pipeline principal ;
- `scripts/corriger_transcription_ar.py` et `PROMPT_TRANSCRIPTION_AR.md` : révision arabe facultative ;
- les scripts `.mjs` : validation, aperçu, rapport de storyboard, synchronisation et vérification des rendus Remotion ;
- `src/` et `data/transcript.json` : montage arabe actuel ;
- `public/audio/` : audios locaux ;
- `models/` : modèles locaux ;
- `data/transcriptions_fr_ar/` : résultats locaux des transcriptions.

Les environnements Python, `node_modules`, les audios, les modèles, les rendus et les sorties de transcription sont exclus du dépôt Git.