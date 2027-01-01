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

## 31 project prototypes

The [31 projects](http://localhost:8137/#projects) page links to a first working page for each project idea. They are for testing ideas with people, not finished products. Every page says at the top whether its numbers are real, assumed, simulated or typed in by the user.

| Kind | Projects |
|---|---|
| Real data | 3 windstorm, 8 forest fire, 9 smoke, 10 rice advisor, 14 harvest, 27 trash and floods, 29 methane, 30 trash carts |
| Real data and assumptions | 2 storm houses, 4 typhoon, 5 city heat, 6 worker heat, 11 irrigation, 12 pond, 13 crop loss, 15 pests, 16 livestock, 18 Tonle Sap, 19 dams, 21 schools, 22 displacement, 24 planner, 25 disease, 26 trash collection, 28 compost |
| Simulated | 1 lightning, 7 house fire |
| Typed in by the user | 17 riverbank, 20 reporting, 23 assistant, 31 river plastic |

- None has been tested with users or checked against real outcomes, except the harvest forecast, whose signals barely beat a simple guess.
- The Khmer text is a draft. A fluent speaker must check it.
- Records typed into a page are saved in MySQL and shown to everyone who uses the site.
- Weather pages can load a live 7-day forecast. Everything else is a saved copy. Refresh it with `python pipeline/open_sources.py`, then `php artisan db:seed`.

## Run it

React draws the pages, Laravel (PHP) answers `/api`, and MySQL holds the data. XAMPP and WampServer both work for MySQL. You need PHP 8.3 or newer and Node.js. XAMPP 8.2 has an older PHP, so use Laravel Herd for PHP with it.

1. Start MySQL in the XAMPP or WampServer control panel.
2. Run `setup.bat` once. It creates the `cambodia_disaster_tools` database, loads the data and builds the site.
3. Run `start.bat`. The site opens at <http://localhost:8137>.

The database settings are in `backend/.env`. They start as user `root` with no password on port 3306. See the tables in phpMyAdmin.

There are no logins. Anyone who can open the site can add records, so keep it on your own computer or network.

Written answers in the research assistant appear only when the site is opened as a Claude artifact. Search and cited passages work everywhere.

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
frontend/src/tailwind.css   Tailwind setup and site colours; style.css holds the shared look
frontend/src/App.jsx        menu, pages and error messages
frontend/src/pages/         pages written as React components
frontend/src/ToolHost.jsx   shows a tool from tools/ inside React
frontend/src/tools/<name>/  one folder per tool: tool.js, and view.html for the first six
frontend/src/lib/           shared code: map, charts, search, saved records
frontend/tests/             search and browser tests
backend/app/                Laravel: DataController (open data) and RecordController (saved entries)
backend/database/           table definitions, and the seeder that loads data/ into MySQL
backend/tests/              API tests
data/                       prepared open data, the source for the database
pipeline/                   scripts that build data/ from the original files
```

The home page, project index and reporting app are React components. The other 30 tools are plain JavaScript modules that React loads and shows.

To add a tool, create `frontend/src/tools/<name>/tool.js` with a `mount(root)` function and add a line to `lib/catalog.js` or `lib/projects.js`. After changing `data/`, run `php artisan db:seed` in `backend/`. It keeps the records people entered.

## Rebuild the data

The original files are not in this repository, because of their size and licences. [DATA.md](DATA.md) links to each one. With the collected folders in place:

```sh
pip install -r pipeline/requirements.txt
pipeline/run.sh "path/to/Open datasets" "path/to/Research papers"
```

It also needs Node.js, `unzip` and `pdftotext` (from Poppler), and takes about two minutes.

## Test

```sh
cd backend && php artisan test
cd frontend && npm test
```

The browser tests need `pip install playwright`, Chrome, and the running site. They add and remove records, so point `backend/.env` at a test database first.

```sh
cd frontend
python tests/site_test.py
python tests/projects_test.py
```
