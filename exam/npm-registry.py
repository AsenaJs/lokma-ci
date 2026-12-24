import base64
import hashlib
import http.server
import json
import pathlib
import sys
import tarfile
import urllib.parse

folder = pathlib.Path(sys.argv[1])
port_file = pathlib.Path(sys.argv[2])
manifests = {}
files = {}
for path in sorted(folder.glob("*.tgz")):
    body = path.read_bytes()
    with tarfile.open(path, "r:gz") as archive:
        manifest = json.load(archive.extractfile("package/package.json"))
    manifests[manifest["name"]] = (manifest, path.name, body)
    files[path.name] = body


def document(name, address):
    manifest, file, body = manifests[name]
    version = manifest["version"]
    entry = dict(manifest)
    entry["_id"] = f"{name}@{version}"
    entry["hasInstallScript"] = "postinstall" in manifest.get("scripts", {})
    entry["dist"] = {
        "tarball": f"{address}/-/{file}",
        "integrity": "sha512-" + base64.b64encode(hashlib.sha512(body).digest()).decode(),
        "shasum": hashlib.sha1(body).hexdigest(),
    }
    when = "2020-01-01T00:00:00.000Z"
    return {"name": name, "dist-tags": {"latest": version}, "versions": {version: entry}, "modified": when, "time": {"created": when, "modified": when, version: when}}


class Registry(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = urllib.parse.unquote(self.path.split("?")[0]).strip("/")
        address = f"http://127.0.0.1:{self.server.server_address[1]}"
        if path.startswith("-/") and path[2:] in files:
            self.answer(200, "application/octet-stream", files[path[2:]])
        elif path in manifests:
            self.answer(200, "application/json", json.dumps(document(path, address)).encode())
        else:
            self.answer(404, "application/json", b'{"error":"Not found"}')

    def answer(self, status, kind, body):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Registry)
port_file.write_text(str(server.server_address[1]))
server.serve_forever()
