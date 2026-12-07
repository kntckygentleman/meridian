#!/usr/bin/env python3
"""Clone-safe structural Zero-PII, secret, and sample-allowlist gate for Meridian."""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]
ALLOWED_SAMPLE_IDS = {"sagan", "leguin"}

PERSONAL_EMAIL_RE = re.compile(
    r"[A-Za-z0-9_.+-]+@(?:gmail|googlemail|icloud|me|yahoo|outlook|hotmail)\.com\b",
    re.IGNORECASE,
)
SECRET_KEY_RE = re.compile(
    r"(?:AIza[0-9A-Za-z_-]{35}|cfat_[A-Za-z0-9_-]{20,}|cfut_[A-Za-z0-9_-]{20,}|cfk_[A-Za-z0-9_-]{20,}|gh[po]_[A-Za-z0-9]{20,})"
)
HOST_PATH_RE = re.compile(r"/(?:Users|home)/[A-Za-z0-9._-]+")
INTERNAL_CDN_RE = re.compile(r"gstatic\.com/antigravity", re.IGNORECASE)
UUID_RE = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.IGNORECASE)
EM_EN_DASH_RE = re.compile(r"[\u2013\u2014]")

TEXT_EXTS = {".html", ".js", ".mjs", ".css", ".json", ".md", ".yml", ".yaml", ".py"}
SKIP_DIRS = {".git", "_site", "node_modules", "__pycache__"}


def _iter_repo_files() -> list[tuple[str, Path]]:
    """Return tracked repository files via git ls-files, falling back to os.walk outside git."""
    if (REPO_ROOT / ".git").exists():
        res = subprocess.run(
            ["git", "-C", str(REPO_ROOT), "ls-files", "-z"],
            capture_output=True,
            check=False,
        )
        if res.returncode == 0:
            files: list[tuple[str, Path]] = []
            for raw_rel in res.stdout.split(b"\x00"):
                if not raw_rel:
                    continue
                rel = raw_rel.decode("utf-8", errors="surrogateescape")
                full = REPO_ROOT / rel
                if full.is_file():
                    files.append((rel, full))
            return sorted(files, key=lambda pair: pair[0])

    files = []
    for dirpath, dirnames, filenames in os.walk(REPO_ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in sorted(filenames):
            full = Path(dirpath) / fn
            rel = full.relative_to(REPO_ROOT).as_posix()
            files.append((rel, full))
    return sorted(files, key=lambda pair: pair[0])


def main() -> int:
    errors: list[str] = []

    samples_path = REPO_ROOT / "data" / "samples.json"
    if not samples_path.is_file():
        errors.append("Missing data/samples.json")
    else:
        samples = json.loads(samples_path.read_text(encoding="utf-8"))
        found_keys = set(samples.keys())
        if found_keys != ALLOWED_SAMPLE_IDS:
            errors.append(f"Sample allowlist violation: expected {sorted(ALLOWED_SAMPLE_IDS)}, got {sorted(found_keys)}")

    for rel, full in _iter_repo_files():
        if full.suffix.lower() not in TEXT_EXTS:
            continue
        txt = full.read_text(encoding="utf-8", errors="replace")

        for label, pat in (
            ("personal_email", PERSONAL_EMAIL_RE),
            ("secret_key", SECRET_KEY_RE),
            ("host_path", HOST_PATH_RE),
            ("internal_cdn", INTERNAL_CDN_RE),
            ("uuid", UUID_RE),
        ):
            for m in pat.finditer(txt):
                if rel in ("vendor/astronomy.browser.min.js", "staged_preview.html") and m.group(0).lower().startswith("cosinekitty@"):
                    continue
                errors.append(f"{rel}: {label} match '{m.group(0)[:40]}'")

        if rel.startswith(("src/", "worker/", "data/samples.json", "README.md")):
            if EM_EN_DASH_RE.search(txt):
                errors.append(f"{rel}: em/en dash found in authored prose or source")

    if errors:
        for err in errors:
            sys.stderr.write(f"[CI_GATE_FAIL] {err}\n")
        return 1

    jxa_runner = REPO_ROOT / "scripts" / "run_jxa_tests.py"
    if Path("/usr/bin/osascript").exists() and jxa_runner.is_file():
        res = subprocess.run([sys.executable, str(jxa_runner)], check=False)
        if res.returncode != 0:
            return res.returncode

    print(json.dumps({"ok": True, "checked_samples": sorted(ALLOWED_SAMPLE_IDS)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
