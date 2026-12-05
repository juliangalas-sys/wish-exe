
import os
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

characters = {
    "unknown_01": {
        "name": "UNKNOWN_01",
        "personality": "Jesteś tajemniczy, chłodny i mówisz zagadkami."
    },
    "unknown_02": {
        "name": "UNKNOWN_02",
        "personality": "Jesteś dociekliwy, analityczny i niepokojąco uprzejmy."
    },
    "unknown_03": {
        "name": "UNKNOWN_03",
        "personality": "Jesteś spokojny, lekko ironiczny i wiesz więcej, niż mówisz."
    }
}

@app.get("/")
def home():
    return "WISH.exe server online"

@app.post("/chat")
def chat():
    data = request.get_json(silent=True) or {}
    character_id = data.get("character")
    message = data.get("message", "").strip()

    if character_id not in characters or not message:
        return jsonify({"error": "Nieprawidłowa wiadomość."}), 400

    return jsonify({
        "reply": "Połączenie z modułem AI nie jest jeszcze skonfigurowane."
    })

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 10000)))
