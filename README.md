# Cambodia disaster tools

One website with six tools that turn open data on floods, droughts and storms in Cambodia into answers.

These are prototypes for learning and planning. **Do not use them for safety decisions.**

| Tool | Problem | Solution |
|---|---|---|
| Commune risk map | Risk data is scattered, so it is hard to say who needs help first | One map that scores 1,639 of 1,646 communes and shows why |
| Drought early warning | Drought is noticed only after crops fail | Monthly alerts from rain and crop greenness, 1984 to 2026 |
| Research assistant | Findings are buried in 833 papers | Search with cited passages and written answers |
| Flood access finder | Flood maps don't show who gets stuck | Districts ranked by people exposed and time to get out |
| Satellite flood mapper | Cloud hides floods from normal satellite photos | A small model that finds water in radar images |
| Flood impact predictor | River forecasts don't say which provinces get hurt | River flow turned into a chance of damage per province |

## Run it

The site is plain HTML and JavaScript, with nothing to build. It has to be served, because browsers block data files opened straight from disk.

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Everything works this way except the written answers in the research assistant. Those use Claude and appear only when the site is opened as a Claude artifact. Search and cited passages work everywhere.

## How well the tools work

| Tool | Check | Result |
|---|---|---|
| Drought early warning | Reported drought when both signals were low, 1996 to 2016 | 56% of province-years, against 24% otherwise |
| Research assistant | Right paper first, on 12 questions we wrote | 11 of 12 |
| Satellite flood mapper | Overlap with hand labels, on tiles the model had not seen | 81%, against 78% for a simple cut-off |
| Flood impact predictor | Telling damaged province-years from the rest (AUC; 0.5 is guessing), on years it had not seen | 0.74, against 0.63 for past records alone |
| Flood impact predictor | Yearly top-5 provinces that did report serious damage | 53 of 105, against **57** for past records alone |

The risk map and the flood access finder combine published scores. They have not been checked against real outcomes. Each tool lists its own limits at the bottom of its page.

## What is where

```
index.html        page shell and home page
lib/              shared code: navigation, map, loading, search, styles
tools/<name>/     one folder per tool: view.html and tool.js
data/             the prepared data that the site reads
pipeline/         scripts that build data/ from the original files
tests/            search and browser tests
```

To add a tool, create `tools/<name>/` with the same two files and add a line to `TOOLS` in `lib/app.js`.

## Rebuild the data

The original files are not in this repository, because of their size and licences. [DATA.md](DATA.md) links to each one. With the collected folders in place:

```sh
pip install -r pipeline/requirements.txt
pipeline/run.sh "path/to/Open datasets" "path/to/Research papers"
```

It also needs Node.js, `unzip` and `pdftotext` (from Poppler), and takes about two minutes.

## Test

```sh
pip install playwright && playwright install chromium
npm test
```
# Environment-Prototype
