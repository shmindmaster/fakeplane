"""Build the final "retired" releases of CrewScore (PyPI) and GitPin (npm).

Their source repositories were removed, so each final release is the last published
artifact with the same code and new metadata: a retirement notice and links that resolve.
The input is checked against a pinned SHA-256 before anything is read from it.

    python retired/build.py crewscore --out dist
    python retired/build.py gitpin --out dist

Standard library only. This script publishes nothing.
"""

from __future__ import annotations

import argparse
import base64
import gzip
import hashlib
import io
import json
import re
import tarfile
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = "https://github.com/shmindmaster/faultplane"

CREWSCORE_OLD, CREWSCORE_NEW = "0.6.14", "0.6.15"
CREWSCORE_SHA256 = "8baea9b4514571860729783c179747e447f050eed92e1d9c2f08a59b5e3b6a00"
GITPIN_OLD, GITPIN_NEW = "0.6.4", "0.6.5"
GITPIN_SHA256 = "ed4dc2b34f516a3d7244fbdf2e2940023c61fb351787e9c70e4603226e3be9ce"


def fetch(url: str, sha256: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as response:
        data = response.read()
    actual = hashlib.sha256(data).hexdigest()
    if actual != sha256:
        raise SystemExit(f"{url}: SHA-256 is {actual}, expected {sha256}")
    return data


def notice(package: str) -> str:
    return (HERE / package / "README.md").read_text(encoding="utf-8").replace("\r\n", "\n")


def crewscore_metadata(old: str) -> str:
    headers = old.split("\n\n", 1)[0].split("\n")
    drop = ("Version:", "Summary:", "Project-URL:", "Author-email:", "Maintainer-email:", "Classifier: Development Status")
    kept = [line for line in headers if not line.startswith(drop)]
    at = kept.index("Name: crewscore") + 1
    kept[at:at] = [
        f"Version: {CREWSCORE_NEW}",
        "Summary: Retired. Use prompt-safeguards, which scores the same 23 written safeguards.",
        f"Project-URL: Homepage, {REPO}/tree/main/packages/safeguards",
        f"Project-URL: Replacement, https://pypi.org/project/prompt-safeguards/",
        f"Project-URL: Repository, {REPO}/tree/main/retired/crewscore",
        f"Project-URL: Issues, {REPO}/issues",
        "Author: Sarosh Hussain",
        "Classifier: Development Status :: 7 - Inactive",
    ]
    return "\n".join(kept) + "\n\n" + notice("crewscore")


def build_crewscore(out: Path) -> Path:
    name = f"crewscore-{CREWSCORE_OLD}-py3-none-any.whl"
    url = f"https://files.pythonhosted.org/packages/py3/c/crewscore/{name}"
    source = zipfile.ZipFile(io.BytesIO(fetch(url, CREWSCORE_SHA256)))
    old_info, new_info = (f"crewscore-{v}.dist-info/" for v in (CREWSCORE_OLD, CREWSCORE_NEW))
    files: list[tuple[str, bytes]] = []
    for entry in source.namelist():
        if entry == old_info + "RECORD" or entry.endswith("/"):
            continue
        data = source.read(entry)
        if entry == old_info + "METADATA":
            data = crewscore_metadata(data.decode("utf-8").replace("\r\n", "\n")).encode("utf-8")
        elif entry == "crewscore/__init__.py":
            data = data.replace(f'"{CREWSCORE_OLD}"'.encode(), f'"{CREWSCORE_NEW}"'.encode())
        files.append((entry.replace(old_info, new_info), data))

    record = []
    for entry, data in files:
        digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=").decode()
        record.append(f"{entry},sha256={digest},{len(data)}")
    record.append(f"{new_info}RECORD,,")
    files.append((new_info + "RECORD", ("\n".join(record) + "\n").encode("utf-8")))

    target = out / f"crewscore-{CREWSCORE_NEW}-py3-none-any.whl"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as wheel:
        for entry, data in files:
            info = zipfile.ZipInfo(entry, date_time=(2020, 1, 1, 0, 0, 0))
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            wheel.writestr(info, data)
    return target


def gitpin_manifest(old: dict) -> dict:
    manifest = {k: v for k, v in old.items() if k not in ("scripts", "devDependencies", "packageManager")}
    manifest["version"] = GITPIN_NEW
    manifest["description"] = "Retired and unmaintained. No further fixes or security updates."
    manifest["homepage"] = f"{REPO}/tree/main/retired/gitpin#readme"
    manifest["repository"] = {"type": "git", "url": f"git+{REPO}.git", "directory": "retired/gitpin"}
    manifest["bugs"] = {"url": f"{REPO}/issues"}
    return manifest


def gitpin_server(old: dict) -> dict:
    old["version"] = GITPIN_NEW
    old["repository"] = {"url": REPO, "source": "github", "subfolder": "retired/gitpin"}
    for package in old["packages"]:
        package["version"] = GITPIN_NEW
    return old


def build_gitpin(out: Path) -> Path:
    url = f"https://registry.npmjs.org/gitpin/-/gitpin-{GITPIN_OLD}.tgz"
    source = tarfile.open(fileobj=io.BytesIO(fetch(url, GITPIN_SHA256)), mode="r:gz")
    target = out / f"gitpin-{GITPIN_NEW}.tgz"
    with target.open("wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", mtime=0, filename="") as zipped:
        with tarfile.open(fileobj=zipped, mode="w") as package:
            for member in source.getmembers():
                if not member.isfile() or not re.fullmatch(r"package/(?!.*\.\.).+", member.name):
                    continue
                data = source.extractfile(member).read()
                if member.name == "package/README.md":
                    data = notice("gitpin").encode("utf-8")
                elif member.name == "package/package.json":
                    data = (json.dumps(gitpin_manifest(json.loads(data)), indent=2) + "\n").encode("utf-8")
                elif member.name == "package/server.json":
                    data = (json.dumps(gitpin_server(json.loads(data)), indent=2) + "\n").encode("utf-8")
                member.size = len(data)
                package.addfile(member, io.BytesIO(data))
    return target


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("package", choices=("crewscore", "gitpin"))
    parser.add_argument("--out", type=Path, default=Path("dist"))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    target = {"crewscore": build_crewscore, "gitpin": build_gitpin}[args.package](args.out)
    print(f"{target}  sha256 {hashlib.sha256(target.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
