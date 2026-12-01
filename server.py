"""Hockey Desk server.

Run:
    pip install flask
    python server.py
Then open http://localhost:5000
Your games and notes are saved in data.json next to this file.
"""
import json
import os
import tempfile
import threading

from flask import Flask, jsonify, request, send_from_directory

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE, "data.json")
app = Flask(__name__, static_folder=os.path.join(BASE, "static"), static_url_path="/static")
lock = threading.Lock()


def read_data():
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def write_data(data):
    # Write to a temp file first so a crash never leaves a half-written data.json.
    fd, tmp = tempfile.mkstemp(dir=BASE, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DATA_FILE)


@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/api/store/<path:key>")
def get_value(key):
    with lock:
        return jsonify({"key": key, "value": read_data().get(key)})


@app.put("/api/store/<path:key>")
def put_value(key):
    body = request.get_json(silent=True) or {}
    value = body.get("value")
    if not isinstance(value, str) or len(value) > 500_000 or len(key) > 100:
        return jsonify({"error": "invalid value"}), 400
    with lock:
        data = read_data()
        data[key] = value
        write_data(data)
    return jsonify({"key": key, "saved": True})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
