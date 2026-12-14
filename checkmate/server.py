#!/usr/bin/env python3
"""Checkmate backup server — stdlib only, no installs, no cost.
Serves index.html + brains/ on port 8080. Run on Jerry's Oracle box:
    python3 server.py
Later: an AI-engine key (Jerry enters it in server settings himself,
never in chat) plugs in at /api/ask to give Checkmate a thinking brain.
Until then /api/ask says so plainly instead of faking an answer.
"""
import http.server, json, os, socketserver, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8080"))

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def do_GET(self):
        if self.path == "/health":
            body = b'{"ok":true,"service":"checkmate-backup"}'
            self.send_response(200); self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body))); self.end_headers()
            self.wfile.write(body); return
        if self.path == "/":
            self.path = "/index.html"
        super().do_GET()
    def do_POST(self):
        if self.path == "/api/ask":
            # Placeholder for the AI engine. No key configured = honest no.
            key = os.environ.get("CHECKMATE_AI_KEY", "")
            if not key:
                body = json.dumps({"ok": False, "error": "no_ai_engine_key",
                    "message": "Checkmate's thinking brain isn't plugged in yet. "
                               "Answers on the page come from Jerry's written rules."}).encode()
                self.send_response(200); self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body))); self.end_headers()
                self.wfile.write(body); return
            # Engine: Gemini 4 Hydrogen free tier (Jerry's pick 2026-12-13).
            # Key comes ONLY from server env/settings, pasted by Jerry himself.
            model = os.environ.get("CHECKMATE_AI_MODEL", "gemini-4-hydrogen")
            try:
                n = int(self.headers.get("Content-Length", "0"))
                req_in = json.loads(self.rfile.read(n) or b"{}")
                job = str(req_in.get("job", ""))[:8000]
                brains = ""
                bdir = os.path.join(ROOT, "brains")
                for fn in sorted(os.listdir(bdir)):
                    if fn.endswith(".md"):
                        with open(os.path.join(bdir, fn), encoding="utf-8", errors="ignore") as f:
                            brains += "\n\n## " + fn + "\n" + f.read()[:12000]
                prompt = ("You are Checkmate, Jerry Tuter's one all-in-one backup builder "
                          "(scanner + casino + YouTube + research, one brain). Plain truth, "
                          "caveats up front, never stack code, locked master law, Jerry's phone "
                          "tap-test is the verdict. Gabby the narrator is he. Your written brain:\n"
                          + brains + "\n\nJerry's job: " + job)
                payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode()
                url = ("https://generativelanguage.googleapis.com/v1beta/models/"
                       + model + ":generateContent")
                req = urllib.request.Request(url, data=payload, method="POST",
                    headers={"Content-Type": "application/json", "x-goog-api-key": key})
                with urllib.request.urlopen(req, timeout=120) as r:
                    out = json.loads(r.read())
                text = out["candidates"][0]["content"]["parts"][0]["text"]
                body = json.dumps({"ok": True, "model": model, "message": text}).encode()
            except Exception as e:
                body = json.dumps({"ok": False, "error": "engine_error",
                    "message": "Engine call failed plainly: " + type(e).__name__}).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body))); self.end_headers()
            self.wfile.write(body); return
        self.send_response(404); self.end_headers()
    def log_message(self, *a):
        pass

if __name__ == "__main__":
    with socketserver.TCPServer(("0.0.0.0", PORT), H) as s:
        print(f"Checkmate backup serving on :{PORT} (root {ROOT})")
        s.serve_forever()
