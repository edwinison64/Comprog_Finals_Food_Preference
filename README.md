# FoodScope — Food Preference Analytics

A combined Flask + HTML/CSS/JavaScript application for the Food Preferences by Nationality project.

## Project structure

```text
food_preference_integrated/
├── app.py
├── requirements.txt
├── data/
│   └── Food_Preference.csv
├── templates/
│   └── index.html
└── static/
    ├── css/styles.css
    └── js/app.js
```

## Run locally (Windows PowerShell)

```powershell
py -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
py app.py
```

Open http://127.0.0.1:5000/ in your browser.

## API endpoints

- `GET /api/preferences` — returns all CSV records as JSON.
- `POST /api/preferences` — validates and appends a response to the CSV.
- `GET /api/stats` — returns totals and category counts; optionally accepts `?nationality=Indian`.

The dashboard and explorer both use the same `/api/preferences` endpoint. The CSV in `data/` is the initial dataset; new responses are appended to it.

## Notes

- The original dataset is retained in `data/Food_Preference.csv`.
- Existing participant IDs are preserved. New IDs continue from the highest numeric ID found in the file.
- Chart.js is loaded from jsDelivr, and Google Fonts are optional external resources; an internet connection is needed for those CDN assets.
