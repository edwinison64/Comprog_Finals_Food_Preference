from datetime import datetime
from pathlib import Path
import re
import pandas as pd
from flask import Flask, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "data" / "Food_Preference.csv"
COLUMNS = ["Timestamp", "Participant_ID", "Gender", "Nationality", "Age", "Food", "Juice", "Dessert"]
CHOICES = {
    "Gender": ["Female", "Male"],
    "Food": ["Traditional food", "Western Food"],
    "Juice": ["Fresh Juice", "Carbonated drinks"],
    "Dessert": ["Yes", "Maybe", "No"],
}

app = Flask(__name__, template_folder="templates", static_folder="static")


def load_data():
    if not DATA_FILE.exists():
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        pd.DataFrame(columns=COLUMNS).to_csv(DATA_FILE, index=False)
    df = pd.read_csv(DATA_FILE)
    for col in COLUMNS:
        if col not in df.columns:
            df[col] = None
    return df[COLUMNS]


def records_for_json(df):
    return df.astype(object).where(pd.notna(df), None).to_dict(orient="records")


def next_participant_id(df):
    existing = df["Participant_ID"].dropna().astype(str).tolist()
    prefix = "FPS"
    numbers = []
    for value in existing:
        match = re.fullmatch(r"([A-Za-z_-]*?)(\d+)", value.strip())
        if match:
            prefix = match.group(1) or prefix
            numbers.append(int(match.group(2)))
    return f"{prefix}{(max(numbers) if numbers else 0) + 1:03d}"


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/preferences")
def list_preferences():
    return jsonify(records_for_json(load_data()))


@app.get("/api/stats")
def get_stats():
    df = load_data()
    nationality = request.args.get("nationality")
    if nationality and nationality != "ALL":
        df = df[df["Nationality"].fillna("").astype(str) == nationality]
    age = pd.to_numeric(df["Age"], errors="coerce").dropna()
    return jsonify({
        "total": int(len(df)),
        "mean_age": round(float(age.mean()), 1) if not age.empty else None,
        "median_age": round(float(age.median()), 1) if not age.empty else None,
        "food": df["Food"].fillna("Not specified").value_counts().to_dict(),
        "gender": df["Gender"].fillna("Not specified").value_counts().to_dict(),
        "juice": df["Juice"].fillna("Not specified").value_counts().to_dict(),
        "dessert": df["Dessert"].fillna("Not specified").value_counts().to_dict(),
        "nationality": df["Nationality"].fillna("Not specified").value_counts().to_dict(),
        "age_values": age.astype(int).tolist(),
    })


@app.post("/api/preferences")
def add_preference():
    data = request.get_json(silent=True) or {}
    nationality = " ".join(str(data.get("Nationality", "")).split()).title()
    try:
        age = int(float(data.get("Age")))
    except (TypeError, ValueError):
        age = None

    row = {"Nationality": nationality or None, "Age": age}
    for field, allowed in CHOICES.items():
        value = str(data.get(field, "")).strip().lower()
        row[field] = next((choice for choice in allowed if choice.lower() == value), None)

    errors = [f"{field} is invalid or missing." for field, value in row.items()
              if value is None or (field == "Age" and not 1 <= value <= 120)]
    if errors:
        return jsonify({"error": " ".join(errors)}), 400

    df = load_data()
    row["Timestamp"] = datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S")
    row["Participant_ID"] = next_participant_id(df)
    updated = pd.concat([df, pd.DataFrame([{key: row.get(key) for key in COLUMNS}])], ignore_index=True)
    updated.to_csv(DATA_FILE, index=False)
    return jsonify(row), 201


if __name__ == "__main__":
    app.run(debug=True)
