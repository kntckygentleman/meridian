#!/usr/bin/env python3
"""macOS JXA (JavaScriptCore) test runner for Meridian ES-module suites."""

from __future__ import annotations

from pathlib import Path
import re
import subprocess
import sys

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
    "worker/index.js",
]

JXA_POLYFILLS = r"""
var window = this;
var globalThis = this;
var __MODS = {};
var __TESTS = [];

function test(name, fn) {
  __TESTS.push({ name: name, fn: fn });
}

var assert = {
  ok: function(val, msg) {
    if (!val) throw new Error("AssertionError (ok): " + (msg || val));
  },
  equal: function(actual, expected, msg) {
    if (actual !== expected) {
      throw new Error("AssertionError (equal): expected " + JSON.stringify(expected) + " got " + JSON.stringify(actual) + (msg ? " (" + msg + ")" : ""));
    }
  }
};

var _b64chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function btoa(input) {
  var str = String(input);
  var out = "";
  for (var i = 0; i < str.length; i += 3) {
    var b1 = str.charCodeAt(i) & 0xff;
    var has2 = i + 1 < str.length;
    var has3 = i + 2 < str.length;
    var b2 = has2 ? (str.charCodeAt(i + 1) & 0xff) : 0;
    var b3 = has3 ? (str.charCodeAt(i + 2) & 0xff) : 0;
    var trip = (b1 << 16) | (b2 << 8) | b3;
    out += _b64chars.charAt((trip >> 18) & 63);
    out += _b64chars.charAt((trip >> 12) & 63);
    out += has2 ? _b64chars.charAt((trip >> 6) & 63) : "=";
    out += has3 ? _b64chars.charAt(trip & 63) : "=";
  }
  return out;
}

function atob(input) {
  var str = String(input).replace(/=+$/, "");
  var out = "";
  for (var i = 0; i < str.length; i += 4) {
    var c1 = _b64chars.indexOf(str.charAt(i));
    var c2 = _b64chars.indexOf(str.charAt(i + 1));
    var c3 = i + 2 < str.length ? _b64chars.indexOf(str.charAt(i + 2)) : -1;
    var c4 = i + 3 < str.length ? _b64chars.indexOf(str.charAt(i + 3)) : -1;
    var trip = (c1 << 18) | (c2 << 12) | ((c3 > -1 ? c3 : 0) << 6) | (c4 > -1 ? c4 : 0);
    out += String.fromCharCode((trip >> 16) & 0xff);
    if (c3 > -1) out += String.fromCharCode((trip >> 8) & 0xff);
    if (c4 > -1) out += String.fromCharCode(trip & 0xff);
  }
  return out;
}

function TextEncoder() {}
TextEncoder.prototype.encode = function(str) {
  var utf8 = unescape(encodeURIComponent(String(str)));
  var arr = new Uint8Array(utf8.length);
  for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
  return arr;
};

function TextDecoder() {}
TextDecoder.prototype.decode = function(bytes) {
  var bin = "";
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(bin));
};
"""


def transform_esm_module(rel_path: str) -> str:
    src = (REPO_ROOT / rel_path).read_text(encoding="utf-8")
    mod_key = rel_path if rel_path.startswith("worker/") else Path(rel_path).name

    def repl_imp(m: re.Match[str]) -> str:
        names_raw, spec = m.group(1), m.group(2).strip()
        target_key = "worker/index.js" if spec.endswith("worker/index.js") else Path(spec).name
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


def transform_test_file(rel_path: str) -> str:
    src = (REPO_ROOT / rel_path).read_text(encoding="utf-8")
    # Strip node:* imports and data file fs reads (injected once at top)
    src = re.sub(r"^\s*import\s+[\s\S]*?from\s+['\"]node:[^'\"]+['\"];?\s*$", "", src, flags=re.M)

    def repl_imp(m: re.Match[str]) -> str:
        names_raw, spec = m.group(1), m.group(2).strip()
        target_key = "worker/index.js" if spec.endswith("worker/index.js") else Path(spec).name
        lines = []
        for item in [x.strip() for x in names_raw.split(",") if x.strip()]:
            lines.append(f"const {item} = __MODS['{target_key}'].{item};")
        return "\n".join(lines)

    src = re.sub(
        r"^\s*import\s*\{([\s\S]*?)\}\s*from\s*['\"]([^'\"]+)['\"];?\s*$",
        repl_imp,
        src,
        flags=re.M,
    )
    src = re.sub(r"^\s*const\s+(rootDir|require|Astronomy|chironTable|citiesJson|samples)\s*=.*$", "", src, flags=re.M)
    src = re.sub(r"^\s*globalThis\.Astronomy\s*=.*$", "", src, flags=re.M)
    return f"(function() {{\n{src}\n}})();"


def main() -> int:
    osascript = Path("/usr/bin/osascript")
    if not osascript.exists():
        print('{"ok": true, "skipped": "no_osascript"}')
        return 0

    astronomy_js = (REPO_ROOT / "vendor/astronomy.browser.min.js").read_text(encoding="utf-8")
    chiron_txt = (REPO_ROOT / "data/chiron_1920_2040.json").read_text(encoding="utf-8")
    cities_txt = (REPO_ROOT / "data/cities.json").read_text(encoding="utf-8")
    samples_txt = (REPO_ROOT / "data/samples.json").read_text(encoding="utf-8")

    parts = [
        JXA_POLYFILLS,
        astronomy_js,
        f"const chironTable = {chiron_txt};",
        f"const citiesJson = {cities_txt};",
        f"const samples = {samples_txt};",
    ]
    for mod in MODULE_LOAD_ORDER:
        parts.append(transform_esm_module(mod))

    for tf in ("tests/test_ephemeris.mjs", "tests/test_v2_suite.mjs"):
        parts.append(transform_test_file(tf))

    parts.append(
        r"""
var passed = 0;
var failed = [];
for (var i = 0; i < __TESTS.length; i++) {
  var t = __TESTS[i];
  try {
    t.fn();
    passed++;
  } catch (err) {
    failed.push({ test: t.name, error: String(err && err.message ? err.message : err) });
  }
}
if (failed.length > 0) {
  throw new Error("JXA Test Failures: " + JSON.stringify(failed));
}
JSON.stringify({ ok: true, passed: passed });
"""
    )

    proc = subprocess.run(
        [str(osascript), "-l", "JavaScript", "-"],
        input="\n".join(parts),
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        sys.stderr.write(f"[JXA_SUITE_FAIL] {proc.stderr.strip()}\n")
        return 1

    print(proc.stdout.strip())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
