"""Build or verify the offline player download. Uses only Python's standard library."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_json(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def package(check):
    version = read_json("package.json")["version"]
    archive = ROOT / "docs" / f"last-fry-{version}.zip"
    checksum = archive.with_suffix(".sha256")
    files = {
        name: (ROOT / path).read_bytes()
        for name, path in [
            ("index.html", "index.html"),
            ("replay.html", "replay.html"),
            ("duel-card.png", "docs/duel-card.png"),
            ("README.txt", "docs/PLAY.txt"),
        ]
    }
    if version not in files["README.txt"].decode().splitlines()[0]:
        raise ValueError("Update the version in docs/PLAY.txt")
    report = read_json("eval/results-4.json")
    page = digest(files["index.html"])
    if not (report["run"]["pass"] and report["online"]["pass"] and
            report["run"]["mode"] == "full" and
            report["run"]["htmlSha256"] == page == report["online"]["sourceSha256"]):
        raise ValueError("The release must match both the full and live game reports")
    files["SHA256SUMS.txt"] = "".join(
        f"{digest(data)}  {name}\n" for name, data in files.items()
    ).encode()
    if not check:
        with ZipFile(archive, "w") as output:
            for name, data in files.items():
                entry = ZipInfo(name, (2026, 12, 12, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                output.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        checksum.write_bytes(f"{digest(archive.read_bytes())}  {archive.name}\n".encode())
    with ZipFile(archive) as opened:
        if opened.namelist() != list(files):
            raise ValueError("Unexpected file or missing player file")
        for name, data in files.items():
            if opened.read(name) != data:
                raise ValueError(f"Packaged file differs from source: {name}")
    expected = f"{digest(archive.read_bytes())}  {archive.name}\n"
    if checksum.read_text(encoding="utf-8") != expected:
        raise ValueError("ZIP checksum mismatch")
    print(expected.strip())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="only verify an existing archive")
    package(parser.parse_args().check)
