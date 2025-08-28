import http.server
import socketserver
import socket

PORT = 8000

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

# Get local IP address
try:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.connect(("8.8.8.8", 80))
    local_ip = s.getsockname()[0]
    s.close()
except Exception as e:
    print(f"Could not get local IP, defaulting to localhost: {e}")
    local_ip = "localhost"

with socketserver.TCPServer(("", PORT), NoCacheHandler) as httpd:
    print(f"Serving at: http://{local_ip}:{PORT}")
    httpd.serve_forever()
