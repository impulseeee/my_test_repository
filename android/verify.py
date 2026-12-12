"""Ensure the APK contains a complete local app and no deployable bundles or signing material."""
from html.parser import HTMLParser
import gzip
import sys
from urllib.parse import urlsplit
import zipfile

class LinkedFiles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files = []
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("link", "script"):
            path = dict(attrs).get("src" if tag == "script" else "href")
            if path:
                assert not urlsplit(path).scheme and not path.startswith("//"), path
                norm = urlsplit(path).path.removeprefix("./").lstrip("/")
                self.files.append(norm)
                if tag == "script":
                    self.scripts.append(norm)

with zipfile.ZipFile(sys.argv[1]) as apk:
    assert apk.testzip() is None
    files = set(apk.namelist())
    assert not any(f.endswith((".apk", ".zip", ".p12", ".keystore", ".map", ".jks")) for f in files)
    assert {"AndroidManifest.xml", "classes.dex", "resources.arsc"} <= files
    prefix = "assets/app/"
    refs = LinkedFiles()
    refs.feed(apk.read(prefix + "index.html").decode())
    assert refs.scripts, "No executable script in index.html"
    for required in refs.files + ["icon.svg", "camera.webp", "ocr/worker.min.js", "ocr/tesseract-core-lstm.wasm.js",
            "ocr/tesseract-core-simd-lstm.wasm.js", "examples/contract.jpg", "examples/notes.jpg", "examples/mountain.jpg", "examples/coffee.jpg"]:
        assert apk.getinfo(prefix + required).file_size > 0, required
    for language in ("chi_sim", "eng"):
        assert len(gzip.decompress(apk.read(prefix + f"ocr/{language}.traineddata.gz"))) > 1_000_000
    print("APK asset checks passed")
