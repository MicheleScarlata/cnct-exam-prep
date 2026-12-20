# CNCT Exam Prep

A static multiple-choice quiz site for exam practice. It runs entirely in the browser. Progress is saved in `localStorage`, so it stays with that browser on that device.

## Modes

- **Exam simulation**: 30 multiple-choice questions in 60 minutes, using the scoring in `questions/index.json`.
- **Practice**: multiple choice with feedback after each answer.
- **Browse questions**: read through every matching question, with answers shown or hidden. Nothing is timed or recorded.
- **Review mistakes**: questions you got wrong. One leaves the list after two correct multiple-choice answers in a row.

## Keyboard

| Key | Action |
|---|---|
| `Enter` | start, pick the focused answer, or go to the next question |
| `A`–`I` or `1`–`9` | pick an answer (again to clear it in an exam) |
| `↑` `↓` | move between answers |
| `←` `→` | previous or next question |
| `Q` | all questions, then arrows and `Enter` to jump |
| `Esc` | close the list of questions |
| `S` | show or hide answers (Browse) |

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` by double-clicking does not work, because browsers block loading the JSON files over `file://`.

After changing `style.css` or `app.js`, raise the `?v=` number on both links in `index.html`. Otherwise browsers can keep using their old cached copies.

## Adding questions

1. Create a JSON file in `questions/` containing an array of questions:

   ```json
   [
     {
       "id": "2024-06-q07",
       "source": "past",
       "exam": "2024-06",
       "topic": "Routing",
       "question": "Which protocol ...?",
       "options": ["...", "...", "...", "..."],
       "answer": 2,
       "explanation": "Optional, shown after answering."
     }
   ]
   ```

   - `source`: `"past"` or `"ai"`
   - `answer`: 0-based index into `options`, so `0` is the first option
   - `id`: must be unique across all files. Stats are stored by id, so don't change an id once you've practised with it.
   - `"verified": false` (optional) marks an answer that hasn't been checked yet.
   - Options are shuffled when shown, so don't write options like "All of the above".
2. Add the file name to `files` in `questions/index.json`.
3. Run `node scripts/validate.js`.

## Exam settings

In `questions/index.json` → `exam`:

| key | meaning |
|---|---|
| `numQuestions` | default number of questions |
| `minutes` | default time limit |
| `pointsCorrect` / `pointsWrong` / `pointsBlank` | marking scheme (e.g. `-0.33` for negative marking) |
| `scaleTo` | show the score rescaled to this value (e.g. `30`), or `null` |
| `passMark` | pass threshold on the shown scale, or `null` |

## Deploying (GitHub Pages)

1. Create a **public** repo named `cnct-exam-prep` on GitHub. Leave it empty.
2. Push this folder to the `main` branch.
3. In the repo, go to **Settings → Pages → Deploy from a branch → `main` / `(root)`**.
4. The site appears at `https://<username>.github.io/cnct-exam-prep/` after about a minute. Each later push redeploys it.

`sources/` (PDFs) is git-ignored, so course material is not published.
