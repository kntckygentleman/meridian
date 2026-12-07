#!/usr/bin/env python3
"""macOS JavaScriptCore (jsc / JXA) test runner for Meridian ES-module suites."""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

REPO_ROOT = Path(__file__).resolve().parents[1]
JSC_BIN = Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc")
RESULT_SENTINEL = "__JXA_RESULT__"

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

function __deepEq(a, b) {
  if (a === b) return true;
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  var ka = Object.keys(a);
  var kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (var i = 0; i < ka.length; i++) {
    var k = ka[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!__deepEq(a[k], b[k])) return false;
  }
  return true;
}

var assert = {
  ok: function(val, msg) {
    if (!val) throw new Error("AssertionError (ok): " + (msg || val));
  },
  equal: function(actual, expected, msg) {
    if (actual !== expected) {
      throw new Error("AssertionError (equal): expected " + JSON.stringify(expected) + " got " + JSON.stringify(actual) + (msg ? " (" + msg + ")" : ""));
    }
  },
  notEqual: function(actual, expected, msg) {
    if (actual === expected) {
      throw new Error("AssertionError (notEqual): did not expect " + JSON.stringify(expected) + (msg ? " (" + msg + ")" : ""));
    }
  },
  deepEqual: function(actual, expected, msg) {
    if (!__deepEq(actual, expected)) {
      throw new Error("AssertionError (deepEqual): expected " + JSON.stringify(expected) + " got " + JSON.stringify(actual) + (msg ? " (" + msg + ")" : ""));
    }
  },
  throws: function(fn, pattern, msg) {
    var threw = false;
    var errObj = null;
    try {
      fn();
    } catch (e) {
      threw = true;
      errObj = e;
    }
    if (!threw) throw new Error("AssertionError (throws): expected function to throw" + (msg ? " (" + msg + ")" : ""));
    if (pattern instanceof RegExp && !pattern.test(String(errObj && errObj.message ? errObj.message : errObj))) {
      throw new Error("AssertionError (throws): error did not match " + pattern);
    }
  },
  rejects: async function(fnOrPromise, pattern, msg) {
    var threw = false;
    var errObj = null;
    try {
      await (typeof fnOrPromise === "function" ? fnOrPromise() : fnOrPromise);
    } catch (e) {
      threw = true;
      errObj = e;
    }
    if (!threw) throw new Error("AssertionError (rejects): expected rejection" + (msg ? " (" + msg + ")" : ""));
    if (pattern instanceof RegExp && !pattern.test(String(errObj && errObj.message ? errObj.message : errObj))) {
      throw new Error("AssertionError (rejects): error did not match " + pattern);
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

// Lightweight Fetch / Headers / Request / Response / URL & FIPS 180-4 SHA-256 polyfills for Worker unit tests
if (typeof Headers === "undefined") {
  globalThis.Headers = function Headers(init) {
    this._map = {};
    if (init && typeof init === "object") {
      var ks = Object.keys(init);
      for (var i = 0; i < ks.length; i++) {
        this._map[ks[i].toLowerCase()] = String(init[ks[i]]);
      }
    }
  };
  globalThis.Headers.prototype.get = function(k) {
    var key = String(k).toLowerCase();
    return Object.prototype.hasOwnProperty.call(this._map, key) ? this._map[key] : null;
  };
  globalThis.Headers.prototype.set = function(k, v) {
    this._map[String(k).toLowerCase()] = String(v);
  };
}

if (typeof Request === "undefined") {
  globalThis.Request = function Request(url, init) {
    init = init || {};
    this.url = String(url);
    this.method = String(init.method || "GET").toUpperCase();
    this.headers = init.headers instanceof Headers ? init.headers : new Headers(init.headers || {});
    this._body = init.body !== undefined && init.body !== null ? String(init.body) : "";
  };
  globalThis.Request.prototype.text = async function() { return this._body; };
  globalThis.Request.prototype.json = async function() { return JSON.parse(this._body); };
}

if (typeof Response === "undefined") {
  globalThis.Response = function Response(body, init) {
    init = init || {};
    this._body = body !== undefined && body !== null ? String(body) : "";
    this.status = init.status !== undefined ? Number(init.status) : 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.headers = init.headers instanceof Headers ? init.headers : new Headers(init.headers || {});
  };
  globalThis.Response.prototype.text = async function() { return this._body; };
  globalThis.Response.prototype.json = async function() { return JSON.parse(this._body); };
}

if (typeof URL === "undefined") {
  globalThis.URL = function URL(raw) {
    var m = /^([a-z]+:)\/\/([^/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$/i.exec(String(raw));
    if (!m) throw new TypeError("Invalid URL: " + raw);
    this.href = String(raw);
    this.protocol = m[1];
    this.host = m[2];
    this.pathname = m[3] || "/";
    this.search = m[4] || "";
    this.hash = m[5] || "";
  };
}

if (typeof crypto === "undefined" || !crypto.subtle) {
  function __sha256Bytes(bytes) {
    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bitLen = bytes.length * 8;
    var paddedLen = (((bytes.length + 9 + 63) >> 6) << 6);
    var msg = new Uint8Array(paddedLen);
    msg.set(bytes);
    msg[bytes.length] = 0x80;
    var dv = new DataView(msg.buffer);
    dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(paddedLen - 4, bitLen >>> 0, false);
    var W = new Uint32Array(64);
    for (var off = 0; off < paddedLen; off += 64) {
      for (var t = 0; t < 16; t++) W[t] = dv.getUint32(off + t * 4, false);
      for (var t = 16; t < 64; t++) {
        var s0 = ((W[t-15] >>> 7) | (W[t-15] << 25)) ^ ((W[t-15] >>> 18) | (W[t-15] << 14)) ^ (W[t-15] >>> 3);
        var s1 = ((W[t-2] >>> 17) | (W[t-2] << 15)) ^ ((W[t-2] >>> 19) | (W[t-2] << 13)) ^ (W[t-2] >>> 10);
        W[t] = (W[t-16] + s0 + W[t-7] + s1) >>> 0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (var t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ ((~e) & g);
        var t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        h=g; g=f; f=e; e=(d + t1) >>> 0; d=c; c=b; b=a; a=(t1 + t2) >>> 0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    var out = new Uint8Array(32);
    var odv = new DataView(out.buffer);
    for (var i = 0; i < 8; i++) odv.setUint32(i * 4, H[i], false);
    return out.buffer;
  }
  globalThis.crypto = {
    subtle: {
      digest: async function(alg, data) {
        if (String(alg).toUpperCase() !== "SHA-256") throw new Error("Unsupported alg: " + alg);
        var u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
        return __sha256Bytes(u8);
      }
    }
  };
}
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
    src = re.sub(r"^\s*import\s+[\s\S]*?from\s+['\"]node:[^'\"]+['\"];?\s*$", "", src, flags=re.M)

    def repl_default_and_named(m: re.Match[str]) -> str:
        def_name, names_raw, spec = m.group(1), m.group(2), m.group(3).strip()
        target_key = "worker/index.js" if spec.endswith("worker/index.js") else Path(spec).name
        lines = [f"const {def_name} = __MODS['{target_key}'].default;"]
        for item in [x.strip() for x in names_raw.split(",") if x.strip()]:
            if " as " in item:
                orig, alias = [p.strip() for p in item.split(" as ", 1)]
                lines.append(f"const {alias} = __MODS['{target_key}'].{orig};")
            else:
                lines.append(f"const {item} = __MODS['{target_key}'].{item};")
        return "\n".join(lines)

    src = re.sub(
        r"^\s*import\s+([A-Za-z0-9_$]+)\s*,\s*\{([\s\S]*?)\}\s*from\s*['\"]([^'\"]+)['\"];?\s*$",
        repl_default_and_named,
        src,
        flags=re.M,
    )

    def repl_default(m: re.Match[str]) -> str:
        def_name, spec = m.group(1), m.group(2).strip()
        target_key = "worker/index.js" if spec.endswith("worker/index.js") else Path(spec).name
        return f"const {def_name} = __MODS['{target_key}'].default;"

    src = re.sub(
        r"^\s*import\s+([A-Za-z0-9_$]+)\s+from\s*['\"]([^'\"]+)['\"];?\s*$",
        repl_default,
        src,
        flags=re.M,
    )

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
    src = re.sub(r"^\s*const\s+(rootDir|require|Astronomy|chironTable|citiesJson|samples)\s*=.*$", "", src, flags=re.M)
    src = re.sub(r"^\s*globalThis\.Astronomy\s*=.*$", "", src, flags=re.M)
    return f"(function() {{\n{src}\n}})();"


def build_bundle(extra_test_js: str = "") -> str:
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

    if extra_test_js:
        parts.append(f"(function() {{\n{extra_test_js}\n}})();")

    return "\n".join(parts)


def run_bundle(bundle_js: str) -> tuple[int, str, str]:
    if JSC_BIN.exists():
        runner_tail = f"""
(async function() {{
  var passed = 0;
  var failed = [];
  for (var i = 0; i < __TESTS.length; i++) {{
    var t = __TESTS[i];
    try {{
      var res = t.fn();
      if (res && typeof res.then === "function") {{
        await res;
      }}
      passed++;
    }} catch (err) {{
      failed.push({{ test: t.name, error: String(err && err.message ? err.message : err) }});
    }}
  }}
  print("{RESULT_SENTINEL}" + JSON.stringify({{
    ok: failed.length === 0 && passed === __TESTS.length,
    passed: passed,
    total: __TESTS.length,
    failed: failed
  }}));
}})().catch(function(err) {{
  print("{RESULT_SENTINEL}" + JSON.stringify({{
    ok: false,
    passed: 0,
    total: __TESTS.length,
    failed: [{{ test: "__runner__", error: String(err && err.message ? err.message : err) }}]
  }}));
}});
"""
        with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as tf:
            tf.write(bundle_js + "\n" + runner_tail)
            tmp_path = tf.name
        try:
            proc = subprocess.run([str(JSC_BIN), tmp_path], capture_output=True, text=True, check=False)
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
        for ln in reversed(proc.stdout.splitlines()):
            if ln.startswith(RESULT_SENTINEL):
                payload = json.loads(ln[len(RESULT_SENTINEL) :])
                if payload.get("ok") is True and proc.returncode == 0:
                    return 0, json.dumps({"ok": True, "passed": payload["passed"], "runtime": "jsc"}), ""
                return 1, "", f"[JXA_SUITE_FAIL] {json.dumps(payload)}"
        return 1, "", f"[JXA_SUITE_FAIL] Missing result sentinel (rc={proc.returncode}): {proc.stderr.strip() or proc.stdout.strip()}"

    osascript = Path("/usr/bin/osascript")
    if not osascript.exists():
        return 0, '{"ok": true, "skipped": "no_jsc_or_osascript"}', ""

    # Fail-closed fallback if jsc is absent: explicitly reject any Promise-returning test
    sync_tail = """
var passed = 0;
var failed = [];
for (var i = 0; i < __TESTS.length; i++) {
  var t = __TESTS[i];
  try {
    var res = t.fn();
    if (res && typeof res.then === "function") {
      throw new Error("Async test returned a Promise; jsc runtime required to await async tests");
    }
    passed++;
  } catch (err) {
    failed.push({ test: t.name, error: String(err && err.message ? err.message : err) });
  }
}
if (failed.length > 0) {
  throw new Error("JXA Test Failures: " + JSON.stringify(failed));
}
JSON.stringify({ ok: true, passed: passed, runtime: "osascript" });
"""
    proc = subprocess.run(
        [str(osascript), "-l", "JavaScript", "-"],
        input=bundle_js + "\n" + sync_tail,
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        return 1, "", f"[JXA_SUITE_FAIL] {proc.stderr.strip()}"
    return 0, proc.stdout.strip(), ""


def main() -> int:
    rc, out, err = run_bundle(build_bundle())
    if rc != 0:
        sys.stderr.write(err + "\n")
        return rc
    print(out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
