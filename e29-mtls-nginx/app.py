# E29 lab: the stand-in app behind nginx. Answers every request with one line of text.
# Python's standard library only; listens on 127.0.0.1:18080, this computer only.
from http.server import BaseHTTPRequestHandler, HTTPServer

class App(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b"Hello from the e29 lab app\n"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass

HTTPServer(("127.0.0.1", 18080), App).serve_forever()
