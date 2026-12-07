#!/usr/bin/env python3
"""Bundle Meridian into a standalone file://-openable staged_preview.html (zero local server needed)."""

from __future__ import annotations

import json
from pathlib import Path
import re

REPO_ROOT = Path(__file__).resolve().parents[1]

MODULE_LOAD_ORDER = [
    "src/voice-guard.js",
    "src/glyph-vectors.js",
    "src/ephemeris.js",
    "src/houses.js",
    "src/patterns.js",
    "src/magi.js",
    "src/transits.js",
    "src/typology.js",
    "src/passport.js",
    "src/assessments.js",
    "src/multisystem.js",
    "src/cities-search.js",
    "src/interpretations-db.js",
    "src/fallback-synthesis.js",
    "src/api.js",
    "src/wheel-svg.js",
    "src/state.js",
    "src/onboarding-ui.js",
    "src/ui.js",
]


def sanitize_inline_tag_text(raw: str) -> str:
    return raw.replace("</script", "<\\/script").replace("</style", "<\\/style")


def bundle_esm_module(rel_path: str) -> str:
    src = (REPO_ROOT / rel_path).read_text(encoding="utf-8")
    mod_key = Path(rel_path).name

    def repl_imp(m: re.Match[str]) -> str:
        names_raw, spec = m.group(1), m.group(2).strip()
        target_key = Path(spec).name
        lines = []
        for item in [x.strip() for x in names_raw.split(",") if x.strip()]:
            if " as " in item:
                orig, alias = [p.strip() for p in item.split(" as ", 1)]
                lines.append(f"const {alias} = __MODS['{target_key}'].{orig};")
            else:
                lines.append(f"const {item} = __MODS['{target_key}'].{item};")
        return "\n".join(lines)

    src = re.sub(
        r"^\s*import\s*\{([\s\S]*?)\}\s*from\s*['\"]([^'\"]+)['\"];?\s*$",
        repl_imp,
        src,
        flags=re.M,
    )
    exported: list[str] = []

    def repl_exp(m: re.Match[str]) -> str:
        kw, name = m.group(1), m.group(2)
        exported.append(name)
        return f"{kw} {name}"

    src = re.sub(
        r"^\s*export\s+(const|let|var|function|async\s+function)\s+([A-Za-z0-9_$]+)",
        repl_exp,
        src,
        flags=re.M,
    )
    if re.search(r"^\s*export\s+default\s+", src, flags=re.M):
        src = re.sub(r"^\s*export\s+default\s+", "const __defaultExport = ", src, flags=re.M)
        exported.append("default: __defaultExport")

    ret_fields = ", ".join(exported)
    return f"__MODS['{mod_key}'] = (function() {{\n{src}\nreturn {{ {ret_fields} }};\n}})();"


def build_staged_html() -> Path:
    html = (REPO_ROOT / "index.html").read_text(encoding="utf-8")
    css = sanitize_inline_tag_text((REPO_ROOT / "assets/styles.css").read_text(encoding="utf-8"))
    astronomy_js = sanitize_inline_tag_text((REPO_ROOT / "vendor/astronomy.browser.min.js").read_text(encoding="utf-8"))

    chiron_json = json.loads((REPO_ROOT / "data/chiron_1920_2040.json").read_text(encoding="utf-8"))
    samples_json = json.loads((REPO_ROOT / "data/samples.json").read_text(encoding="utf-8"))
    cities_json = json.loads((REPO_ROOT / "data/cities.json").read_text(encoding="utf-8"))

    preload_small = sanitize_inline_tag_text(
        json.dumps({"chironTable": chiron_json, "samples": samples_json}, separators=(",", ":"))
    )
    cities_blob = sanitize_inline_tag_text(
        json.dumps(cities_json.get("cities", []), separators=(",", ":"), ensure_ascii=False)
    )

    bundled_modules = "\n".join(bundle_esm_module(m) for m in MODULE_LOAD_ORDER)
    bundled_modules = sanitize_inline_tag_text(bundled_modules)

    # Relax CSP strictly inside the local standalone preview so inline scripts/styles work over file://
    html = re.sub(
        r'<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]+"\s*/>',
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src https://meridian-synth.meridian-almanac.workers.dev; form-action \'none\';" />',
        html,
    )

    # Inline stylesheet
    html = html.replace(
        '<link rel="stylesheet" href="./assets/styles.css" />',
        f"<style>\n{css}\n</style>",
    )

    # Inline vendor, preloaded data, and bundled ES modules before </body>
    inline_footer = "\n".join(
        [
            f'<script id="preloadedCities" type="application/json">{cities_blob}</script>',
            "<script>",
            astronomy_js,
            f"globalThis.__PRELOADED_DATA__ = {preload_small};",
            "const __MODS = {};",
            bundled_modules,
            "</script>",
        ]
    )

    html = html.replace(
        '  <script src="./vendor/astronomy.browser.min.js"></script>\n  <script type="module" src="./src/ui.js"></script>',
        inline_footer,
    )

    out_path = REPO_ROOT / "staged_preview.html"
    out_path.write_text(html, encoding="utf-8")
    return out_path


if __name__ == "__main__":
    out = build_staged_html()
    print(json.dumps({"ok": True, "path": str(out), "bytes": out.stat().st_size}))
