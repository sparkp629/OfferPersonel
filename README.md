# Les preuves évangéliques — production des épisodes

**Branche : `production/preuves-evangeliques`**. Série de 13 cours. Épisode actif : **5/13** — « La proclamation explicite dans l'Évangile que Jésus est un serviteur de Dieu ».

Ne pas fusionner automatiquement avec `main` : cette branche est réservée à cette série ; `main` conserve le projet de montage distinct. `master` est le socle historique. Voir [BRANCHES.md](https://github.com/sparkp629/OfferPersonel/blob/main/BRANCHES.md).

## Règles de rendu intégral paysage (1920 × 1080, 30 fps, audio ×1)

- Volet gauche (60 %) : transcription synchronisée OU citation complète, centrée **dans ce volet**. Aucun recouvrement du volet droit.
- Volet droit (40 %) visible pendant toute la vidéo : numéro /13 (20 px), identité de l'épître, auteur français et arabe, invocation de miséricorde, titre unique du cours, mention Commentaire de notre frère et nom arabe de l'intervenant. Le titre n'est pas répété à gauche.
- Coran : verset intégral en arabe et français, encadré par ۝, références dans les deux langues, passage effectivement cité mis en doré dans les deux textes lorsqu'il a été identifié.
- Bible : passage intégral et références dans les deux langues. Les marqueurs peuvent être configurés via markerStart/markerEnd ; les guillemets sont le défaut provisoire, à contrôler avec le modèle validé localement.
- Ne pas inventer ni compléter les références, les traductions ni les minutages sans vérification.
- Aucun être vivant représenté, aucune musique ajoutée. Ne pas modifier les six teasers historiques.
- Aucun téléversement/publication avant validation humaine du MP4.

## Emplacements locaux permanents (Windows)

Le poste de production utilise le dossier suivant, relatif au profil Windows courant :

```powershell
$projectRoot = Join-Path $HOME 'Downloads\kit_video_faceless_html_remotion\faceless-html-ai-workflow'
$audioRoot = Join-Path $projectRoot 'public\audio\Les Preuves Evangéliques'
$cacheRoot = Join-Path $projectRoot 'data\transcriptions_fr_ar'
$outputRoot = Join-Path $projectRoot 'out'
```

Ces chemins sont les références pour tous les 13 épisodes. Les fichiers audio originaux restent dans `$audioRoot`, les transcriptions et caches dans `$cacheRoot`, et les rendus dans `$outputRoot`. Ne pas redemander les chemins à l'utilisateur à chaque reprise : vérifier d'abord ces dossiers sur le poste local lorsqu'un accès est disponible. Ne pas confondre connaissance du chemin et accès au disque. Si aucun accès local n'est disponible, indiquer uniquement le blocage d'accès, sans demander à nouveau le chemin. Les médias, secrets et chemins absolus contenant le nom du profil Windows ne doivent pas être publiés dans ce dépôt public.

## Reprise épisode 5

Le dépôt ne contient pas les audios privés, les transcriptions locales ou les MP4. Conserver le dossier local et les caches existants. Avant de reprendre, examiner les modifications Git locales ; ne pas écraser le correctif local ni changer le nom de l'audio ou les paramètres de découpage déjà utilisés.

Audio source identifié : `public/audio/Les Preuves Evangéliques/04-la proclamation eplicite dans l evangile que Jesus est un serviteur de Dieu - 10 rabi alawwal 1443.mp3` (chemin historique à vérifier sur le poste). Identifiant de sortie proposé : `preuves-evangeliques-05`. Si un autre identifiant existe déjà localement, adapter la configuration sans retranscrire l'audio.

1. Reprendre uniquement les morceaux manquants de la transcription avec la commande et le cache déjà utilisés. Exporter le MP3 et le JSON Remotion vers les chemins de `src/transcription-course.config.ts`.
2. Créer `public/transcription/series/preuves-evangeliques-05/course-metadata.json` à partir de `config/course-metadata.template.json`. Renseigner la durée exacte mesurée par ffprobe. Pour chaque preuve, renseigner start/end (secondes vidéo), kind (quran/bible/hadith), arabic, french, referenceAr, referenceFr, et highlightArabic/highlightFrench si le passage oral doit être distingué. Les citations doivent être chronologiques, non chevauchantes, et intégrales. Les marqueurs bibliques sont à vérifier. Ne passer citationsReviewed à true qu'après contrôle du texte, des références et des minutages. Le rendu refuse une fiche non validée.
3. Vérifier `npx.cmd tsc --noEmit`, puis contrôler le rendu de 30 secondes et des images prises au milieu des citations avant le rendu complet. Le contrôle visuel reste indispensable, notamment pour les longs versets.
4. Exécuter `powershell -ExecutionPolicy Bypass -File .\render_transcription_paysage.ps1 -Mode Preview` puis, après contrôle, avec `-Mode Full`.

Sortie locale : `out/series/preuves-evangeliques-05/landscape/<horodatage>/transcription-paysage-integrale.mp4`.

YouTube : non conçu pour les enfants ; langue audio et métadonnées françaises ; déclaration de contenu synthétique réaliste selon le rendu réel ; miniature automatique à examiner après import ; titre et description à valider. Publication après accord humain seulement.

**État : code et configuration préparés, médias locaux et citations vérifiées indispensables ; aucune vidéo produite ou publiée par cette mise à jour.**

---

# Documentation historique du workflow commun

Les exemples ci-dessous décrivent principalement le cours 1 et les teasers. Ne pas reprendre leurs durées, chemins ou références pour le cours 5. Les règles et commandes de reprise ci-dessus priment.

# Workflow vidéo pédagogique FR–AR — Transcription et Remotion

## 1. Présentation du projet

Ce dépôt regroupe deux parties complémentaires :

- Le projet documentaire Remotion historique, avec ses compositions horizontale et verticale.
- Un workflow réutilisable pour produire des vidéos de cours à partir d'enregistrements audio français et arabe.

Le workflow des cours comprend :
- la transcription audio avec l'API OpenAI ;
- l'alignement mot à mot avec WhisperX ;
- les exports TXT, JSON, SRT et JSON Remotion ;
- la génération de six extraits audio teaser ;
- le montage vertical des teasers ;
- le montage intégral paysage du cours.

Le projet Remotion est unique. Les cours sont organisés par identifiant de série, sans devoir dupliquer tout le dossier du projet.

## 2. État du premier cours

La première série est identifiée par :

`avant-propos-introduction`

Son titre est « Avant-propos et introduction ».

Le rendu intégral a été produit et vérifié techniquement :

- Fichier : `transcription-paysage-integrale.mp4`
- Résolution : 1920 × 1080
- Fréquence : 30 images par seconde
- Codec vidéo : H.264
- Codec audio : AAC
- Durée : environ 1 284,8 secondes
- Taille du fichier : environ 84,77 Mo
- Vitesse audio : ×1

La mise en page comporte deux séquences :

1. Une ouverture avec le titre doré en haut à droite et la formule introductive centrée.
2. Une disposition en deux colonnes, avec la transcription à gauche et le titre ainsi que le nom arabe du professeur à droite.

Le changement de disposition commence à 9,741 secondes et utilise une transition de 0,7 seconde.

Le mot prononcé est mis en évidence en doré, tandis que les autres mots sont affichés en ivoire avec une intensité réduite.

Les six compositions verticales de teasers sont distinctes de la composition longue.

## 3. Pré-requis Windows

- Windows PowerShell ;
- Python 3.13, version utilisée pour les essais ;
- Node.js et npm ;
- FFmpeg et FFprobe ;
- une clé API OpenAI.

FFmpeg et FFprobe doivent être accessibles dans le PATH pour les scripts qui les appellent directement.

Vérifier leur disponibilité :

```powershell
Get-Command ffmpeg -ErrorAction SilentlyContinue
Get-Command ffprobe -ErrorAction SilentlyContinue
```

Si les commandes ne sont pas trouvées, ajouter le dossier `bin` de l'installation FFmpeg au PATH de Windows, puis ouvrir une nouvelle fenêtre PowerShell.

## 4. Installation

Ouvrir PowerShell à la racine du projet.

### Environnement API

```powershell
python -m venv .venv

& .\.venv\Scripts\python.exe -m pip install --upgrade pip

& .\.venv\Scripts\python.exe -m pip install -r .\requirements-api.txt
```

### Environnement WhisperX

```powershell
python -m venv .venv-whisperx

& .\.venv-whisperx\Scripts\python.exe -m pip install --upgrade pip

& .\.venv-whisperx\Scripts\python.exe -m pip install -r .\requirements-whisperx.txt
```

### Dépendances JavaScript

```powershell
npm.cmd ci
```

Utiliser `npm.cmd` sous PowerShell afin d'éviter les problèmes éventuels de politique d'exécution avec `npm.ps1`.

## 5. Configuration de la clé API

Créer le fichier `.env` s'il n'existe pas :

```powershell
if (!(Test-Path .\.env)) {
    Copy-Item .\.env.example .\.env
}

notepad .\.env
```

Y renseigner :

```text
OPENAI_API_KEY=ta_cle_api
```

Ne jamais publier la clé API ni les fichiers `.env`.

## 6. Transcription d'un nouveau cours

Le script principal est :

`scripts/pipeline_transcription_fr_ar.py`

Il effectue notamment :

1. le découpage de l'audio en morceaux de 240 secondes par défaut ;
2. un chevauchement de 8 secondes entre les morceaux ;
3. la transcription avec l'API OpenAI ;
4. l'alignement avec WhisperX ;
5. la réunification des mots et de leurs minutages ;
6. la génération des exports de transcription ;
7. la publication de l'audio et du JSON Remotion lorsqu'un identifiant de série est fourni.

### Préparer le fichier audio

Placer l'enregistrement source dans `public/audio/`, par exemple :

`public/audio/cours-02.mp3`

### Lancer la transcription

```powershell
& .\.venv\Scripts\python.exe .\scripts\pipeline_transcription_fr_ar.py ".\public\audio\cours-02.mp3" --series-id cours-02
```

Le paramètre `--series-id` organise les fichiers publiés dans :

- `public/audio/series/cours-02/`
- `public/transcription/series/cours-02/`

Le pipeline affiche les chemins et la durée à reporter dans la configuration du cours.

### Paramètres de découpage

Les valeurs par défaut sont de 240 secondes et 8 secondes de chevauchement.

Elles peuvent être modifiées :

```powershell
& .\.venv\Scripts\python.exe .\scripts\pipeline_transcription_fr_ar.py ".\public\audio\cours-02.mp3" --series-id cours-02 --chunk-seconds 240 --overlap-seconds 8
```

### Reprendre un traitement interrompu

Relancer exactement la même commande permet au pipeline de réutiliser les morceaux et alignements déjà présents lorsque le nom du fichier, son contenu et les paramètres de découpage correspondent.

Éviter de changer inutilement le nom du fichier source ou les paramètres si l'on souhaite bénéficier de cette reprise.

**Important :** lorsqu'un audio possède déjà une transcription exploitable, ne pas relancer les appels API uniquement pour modifier la mise en page ou les compositions vidéo.

## 7. Résultats de transcription

Les résultats détaillés sont créés sous :

`data/transcriptions_fr_ar/<nom_audio>_<empreinte>/`

Les fichiers principaux sont :

- `transcript.txt` : texte complet ;
- `transcript.words.json` : mots et minutages individuels ;
- `transcript.srt` : sous-titres ;
- `rapport_qualite_alignement.md` : rapport lisible ;
- `rapport_qualite_alignement.json` : rapport structuré.

Le JSON mot à mot est la référence la plus détaillée pour les minutages.

Les scores WhisperX sont des indicateurs d'alignement, et non une probabilité de justesse de transcription. Les passages signalés doivent être contrôlés à l'écoute.

Aucun rapport automatique ne remplace la vérification humaine.

## 8. Adaptateur de transcription Remotion

Le script facultatif est :

`scripts/adapter_transcription_remotion.py`

Il permet de construire un JSON Remotion à partir d'une transcription mot à mot.

Afficher les options :

```powershell
& .\.venv\Scripts\python.exe .\scripts\adapter_transcription_remotion.py --help
```

Paramètres disponibles :

- `--input` : transcription mot à mot source ;
- `--output` : JSON Remotion de sortie ;
- `--pause` : seuil de séparation des segments ;
- `--max-words` : nombre maximal de mots par segment ;
- `--public-output` : destination de publication.

Exemple :

```powershell
& .\.venv\Scripts\python.exe .\scripts\adapter_transcription_remotion.py `
    --input ".\data\transcriptions_fr_ar\DOSSIER\transcript.words.json" `
    --output ".\data\transcriptions_fr_ar\DOSSIER\transcript.remotion.json" `
    --pause 0.65 `
    --max-words 8 `
    --public-output ".\public\transcription\series\cours-02\transcript.remotion.json"
```

Le pipeline principal avec `--series-id` produit déjà le JSON Remotion nécessaire. Il n'est donc pas nécessaire d'utiliser cet adaptateur systématiquement.

## 9. Configuration d'un nouveau cours

Le fichier de configuration actif est :

`src/transcription-course.config.ts`

Il contient notamment :

- `seriesId` : identifiant de série ;
- `title` : titre du cours ;
- `speakerName` : nom arabe du professeur ;
- `audioSrc` : chemin audio relatif à `public/` ;
- `transcriptSrc` : chemin du JSON Remotion relatif à `public/` ;
- `audioDuration` : durée exacte de l'audio en secondes ;
- `introDuration` : durée de l'introduction avant la transition ;
- `timeScale` : vitesse de lecture ;
- `showArabicOriginal` : affichage des expressions arabes reconnues.

Pour le cours n° 1, la vitesse du format intégral est ×1 et la durée d'introduction est de 9,741 secondes.

Pour chaque nouveau cours, reporter les chemins et la durée affichés par le pipeline. Déterminer `introDuration` à l'écoute : ne pas recopier automatiquement la durée du cours précédent.

Conserver `timeScale: 1` pour le format intégral.

## 10. Création des six teasers audio

Le script réutilisable est :

`scripts/generer_teasers_audio.ps1`

Il reçoit un fichier JSON de sélection.

Le modèle est :

`config/teasers-selection.template.json`

### Préparer la configuration d'une nouvelle série

Créer un dossier de configuration :

```powershell
New-Item -ItemType Directory -Force ".\config\series-cours-02" | Out-Null

Copy-Item ".\config\teasers-selection.template.json" ".\config\series-cours-02\teasers-audio.json"
```

Renseigner les paramètres :

```json
{
  "seriesId": "cours-02",
  "sourceAudio": "public/audio/series/cours-02/cours-02.mp3",
  "speed": 1.5,
  "fadeDuration": 0.25,
  "clips": [
    {
      "name": "teaser-01-titre",
      "start": 100.0,
      "end": 130.0,
      "muffleAt": null
    }
  ]
}
```

Les valeurs de cet exemple sont illustratives : remplacer les temps et les noms par les sélections réellement validées.

Chaque clip comporte :

- `name` : identifiant du fichier sans extension ;
- `start` : début en secondes dans l'audio original ;
- `end` : fin en secondes dans l'audio original ;
- `muffleAt` : instant facultatif d'application de l'étouffement sonore.

Les temps de coupe sont exprimés dans l'audio source non accéléré.

La vitesse utilisée pour les teasers est ×1,5. Elle doit être identique au `teaserTimeScale` de `src/transcription-teasers.config.ts`.

Si `outputDirectory` n'est pas renseigné, les WAV sont générés dans :

`public/audio/series/cours-02/teasers/`

Le script vérifie notamment la durée réelle de la source, les bornes des extraits, l'unicité des noms et la plage de vitesse. Il utilise FFmpeg et FFprobe.

### Générer les WAV

```powershell
& .\scripts\generer_teasers_audio.ps1 -SelectionConfig ".\config\series-cours-02\teasers-audio.json"
```

## 11. Configuration des teasers dans Remotion

Le fichier :

`src/transcription-teasers.config.ts`

contient :

- la vitesse des teasers ;
- les identifiants de composition ;
- les titres ;
- les chemins audio ;
- les points de départ dans la source ;
- les durées ;
- les textes superposés et leurs références.

Les chemins audio sont relatifs au dossier `public/`.

Pour une nouvelle série, actualiser les six entrées avec les nouveaux WAV, les nouveaux minutages, les titres et les éventuelles citations. Ne pas réutiliser les minutages ou références du cours précédent.

Le fichier `src/Root.tsx` enregistre les compositions Remotion. Il faut également mettre à jour les six compositions teaser pour qu'elles correspondent à la nouvelle configuration.

Les métadonnées de transcription, les minutages et les citations doivent être contrôlés avant tout rendu final.

## 12. Rendu des six teasers

Le script est :

`render_teasers_finaux.ps1`

Il lance les six compositions actuellement définies dans `Root.tsx` :

- `Teaser01Question`
- `Teaser02Hypostase`
- `Teaser03Consanguinite`
- `Teaser04CroyanceJesus`
- `Teaser05PointBascule`
- `Teaser06Enjeu`

Il effectue directement les rendus finaux, sans aperçu préalable.

Commande :

```powershell
& .\render_teasers_finaux.ps1
```

Les six MP4 sont enregistrés dans un dossier horodaté sous :

`out/teasers-finaux/`

Ce script utilise les six identifiants de composition actuels. Pour une nouvelle série, mettre d'abord à jour les compositions et leurs références.

Le facteur ×1,5 concerne les teasers seulement. Il ne doit pas être appliqué à la vidéo intégrale.

## 13. Rendu intégral paysage

Le script dédié est :

`render_transcription_paysage.ps1`

La composition utilisée est :

`TranscriptionFRAR`

Caractéristiques :

- 1920 × 1080 ;
- 30 images par seconde ;
- vitesse audio normale ×1 ;
- ouverture puis transition vers les deux colonnes ;
- transcription synchronisée ;
- identité du cours et du professeur dans la colonne droite.

### Vérifier la compilation

```powershell
npx.cmd tsc --noEmit
```

Ou effectuer la vérification complète du projet :

```powershell
npm.cmd run check
```

### Aperçu de 30 secondes

Pour le cours n° 1 :

```powershell
& .\render_transcription_paysage.ps1 -Mode Preview
```

### Rendu intégral

Après vérification de l'aperçu :

```powershell
& .\render_transcription_paysage.ps1 -Mode Full
```

Les résultats sont enregistrés dans :

`out/series/<seriesId>/landscape/<horodatage>/`

Pour une nouvelle série, fournir explicitement ses trois chemins, car les valeurs audio et transcription par défaut du script correspondent au cours n° 1.

Exemple :

```powershell
& .\render_transcription_paysage.ps1 `
    -Mode Preview `
    -SeriesId cours-02 `
    -AudioPath "public\audio\series\cours-02\cours-02.mp3" `
    -TranscriptPath "public\transcription\series\cours-02\transcript.remotion.json"
```

Puis, après validation :

```powershell
& .\render_transcription_paysage.ps1 `
    -Mode Full `
    -SeriesId cours-02 `
    -AudioPath "public\audio\series\cours-02\cours-02.mp3" `
    -TranscriptPath "public\transcription\series\cours-02\transcript.remotion.json"
```

Les chemins doivent correspondre à ceux de `src/transcription-course.config.ts`.

## 14. Commandes Remotion générales

Les commandes disponibles dans `package.json` sont :

```powershell
npm.cmd run check
npm.cmd run compositions
npm.cmd run dev
npm.cmd run render
npm.cmd run render:vertical
npm.cmd run preview:frames
npm.cmd run sync:timing
npm.cmd run storyboard
npm.cmd run verify:renders
```

Le projet documentaire historique conserve les compositions :

- `FacelessVideo` ;
- `FacelessShort`.

Les commandes générales `render` et `render:vertical` concernent ce montage historique. Pour les cours FR–AR, utiliser les scripts dédiés décrits dans les sections précédentes.

## 15. Organisation des fichiers

Principaux dossiers :

| Dossier | Rôle |
|---|---|
| `src/` | Compositions et composants Remotion |
| `scripts/` | Pipeline, adaptateur, outils de transcription et scripts annexes |
| `config/` | Modèles et paramètres de sélection des teasers |
| `public/audio/` | Audios sources et WAV locaux |
| `public/transcription/` | JSON Remotion publiés localement |
| `data/transcriptions_fr_ar/` | Transcriptions, alignements et rapports |
| `data/teasers/` | Données intermédiaires des teasers |
| `assets/` | Ressources graphiques |
| `out/` | Rendus vidéo |
| `models/` | Modèles locaux |
| `sauvegardes/` | Sauvegardes locales |

Les fichiers générés et les données propres aux cours ne doivent pas être publiés automatiquement sans contrôle de leur contenu.

## 16. Protection des données et préparation Git

Le dépôt exclut notamment :

- `.env` et les secrets ;
- les environnements `.venv` et `.venv-whisperx` ;
- `node_modules/` ;
- les modèles locaux ;
- les audios sources et médias volumineux ;
- les rendus dans `out/` ;
- les transcriptions complètes et les alignements locaux ;
- les sauvegardes dans `sauvegardes/` ;
- les JSON Remotion locaux sous `public/transcription/`.

Avant tout commit :

```powershell
git status --short
git diff --check
git diff -- .gitignore
```

Examiner également tous les fichiers non suivis avant de les ajouter.

Ne jamais utiliser aveuglément `git add -A` sans avoir contrôlé les médias, transcriptions, secrets et fichiers locaux.

Le dépôt Git doit contenir le code, les scripts, les configurations réutilisables, les modèles de configuration et la documentation, pas les enregistrements privés ni les rendus volumineux.

## 17. Identit? commune des vid?os compl?tes

Toutes les compositions de cours compl?tes utilisent le bandeau d'identification
d?fini dans `src/course-identity.config.ts`. Il pr?sente le titre g?n?ral
? Les preuves ?vang?liques ?, l'identit? de l'auteur et la formule de
mis?ricorde, en plus du titre du cours et du nom de l'intervenant.

Cette identit? commune s'applique aux formats paysage et portrait. Les
compositions teaser restent ind?pendantes et ne sont pas modifi?es.
