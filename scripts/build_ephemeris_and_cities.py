#!/usr/bin/env python3
"""Build 4-channel NASA JPL Horizons Chiron ephemeris (1920..2041) and expanded GeoNames city index."""

from __future__ import annotations

import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import zipfile

REPO_DIR = Path(__file__).resolve().parents[1]


def http_get(url: str, timeout: int = 60) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "meridian-ephemeris-builder/2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def parse_horizons_soe(result_txt: str, label: str) -> list[list[str]]:
    if "$$SOE" not in result_txt or "$$EOE" not in result_txt:
        raise RuntimeError(f"Missing $$SOE/$$EOE in Horizons {label} response: {result_txt[:400]}")
    body = result_txt.split("$$SOE", 1)[1].split("$$EOE", 1)[0].strip()
    rows: list[list[str]] = []
    for line in body.splitlines():
        line_s = line.strip()
        if not line_s:
            continue
        rows.append([c.strip() for c in line_s.split(",")])
    return rows


def build_chiron_4d() -> dict:
    # 1. Geocentric apparent RA/DEC (QUANTITIES=2) and apparent tropical ecliptic lon/lat of date (QUANTITIES=31)
    obs_params = {
        "format": "json",
        "COMMAND": "'DES=2002060;'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'500@399'",
        "START_TIME": "'1920-01-01'",
        "STOP_TIME": "'2041-01-20'",
        "STEP_SIZE": "'8 d'",
        "QUANTITIES": "'2,31'",
        "ANG_FORMAT": "'DEG'",
        "CAL_FORMAT": "'JD'",
        "CSV_FORMAT": "'YES'",
    }
    obs_url = "https://ssd.jpl.nasa.gov/api/horizons.api?" + urllib.parse.urlencode(obs_params)
    obs_json = json.loads(http_get(obs_url, timeout=90).decode("utf-8"))
    obs_rows = parse_horizons_soe(obs_json.get("result", ""), "observer")

    # Inspect header right before $$SOE to locate exact column indices safely
    header_part = obs_json.get("result", "").split("$$SOE", 1)[0].splitlines()
    col_header = [ln for ln in header_part if "JDTDB" in ln or "Date__" in ln or "ObsEcLon" in ln][-1]
    col_names = [c.strip() for c in col_header.split(",")]
    dec_idx = next(i for i, n in enumerate(col_names) if n.startswith("DEC_"))
    lon_idx = next(i for i, n in enumerate(col_names) if "ObsEcLon" in n)

    geo_map: dict[str, tuple[float, float]] = {}
    for parts in obs_rows:
        jd_k = f"{float(parts[0]):.1f}"
        dec_v = round(float(parts[dec_idx]), 3)
        lon_v = round(float(parts[lon_idx]), 4)
        geo_map[jd_k] = (lon_v, dec_v)

    # 2. Heliocentric geometric J2000 equatorial vectors (CENTER='500@10', REF_PLANE='FRAME', OUT_UNITS='AU-D')
    vec_params = {
        "format": "json",
        "COMMAND": "'DES=2002060;'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'VECTORS'",
        "CENTER": "'500@10'",
        "REF_PLANE": "'FRAME'",
        "VEC_TABLE": "'1'",
        "OUT_UNITS": "'AU-D'",
        "START_TIME": "'1920-01-01'",
        "STOP_TIME": "'2041-01-20'",
        "STEP_SIZE": "'8 d'",
        "CSV_FORMAT": "'YES'",
    }
    vec_url = "https://ssd.jpl.nasa.gov/api/horizons.api?" + urllib.parse.urlencode(vec_params)
    vec_json = json.loads(http_get(vec_url, timeout=90).decode("utf-8"))
    vec_rows = parse_horizons_soe(vec_json.get("result", ""), "vectors")

    vec_inputs = []
    for parts in vec_rows:
        # CSV VEC_TABLE=1 columns: JDTDB, Calendar Date, X, Y, Z, ...
        jd_val = float(parts[0])
        x_au = float(parts[2])
        y_au = float(parts[3])
        z_au = float(parts[4])
        vec_inputs.append([round(jd_val, 1), x_au, y_au, z_au])

    # Rotate heliocentric J2000 vectors via astronomy-engine CombineRotation(Rotation_EQJ_EQD, Rotation_EQD_ECT)
    astro_src = (REPO_DIR / "vendor" / "astronomy.browser.min.js").read_text(encoding="utf-8")
    jxa_script = (
        astro_src
        + "\nvar VECS = "
        + json.dumps(vec_inputs)
        + """;
var out = [];
for (var i = 0; i < VECS.length; i++) {
  var row = VECS[i];
  var jd = row[0];
  var utcMs = (jd - 2440587.5) * 86400000;
  var t = Astronomy.MakeTime(new Date(utcMs));
  var rotEqd = Astronomy.Rotation_EQJ_EQD(t);
  var rotEct = Astronomy.CombineRotation(rotEqd, Astronomy.Rotation_EQD_ECT(t));
  var v = new Astronomy.Vector(row[1], row[2], row[3], t);
  var ec = Astronomy.SphereFromVector(Astronomy.RotateVector(rotEct, v));
  var hlon = ((ec.lon % 360) + 360) % 360;
  out.push([jd.toFixed(1), Number(hlon.toFixed(4)), Number(ec.lat.toFixed(3))]);
}
JSON.stringify(out);
"""
    )
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as tf:
        tf.write(jxa_script)
        tf_path = tf.name
    try:
        proc = subprocess.run(
            ["/usr/bin/osascript", "-l", "JavaScript", tf_path],
            capture_output=True,
            text=True,
            check=True,
        )
        helio_rows = json.loads(proc.stdout.strip())
    finally:
        Path(tf_path).unlink(missing_ok=True)

    helio_map = {r[0]: (r[1], r[2]) for r in helio_rows}
    common_keys = sorted(set(geo_map.keys()) & set(helio_map.keys()), key=float)
    jds = [float(k) for k in common_keys]
    for i in range(1, len(jds)):
        diff = round(jds[i] - jds[i - 1], 4)
        if diff != 8.0:
            raise RuntimeError(f"Non-uniform JD step at index {i}: {jds[i-1]} -> {jds[i]}")

    lons = [geo_map[k][0] for k in common_keys]
    decs = [geo_map[k][1] for k in common_keys]
    hlons = [helio_map[k][0] for k in common_keys]
    hlats = [helio_map[k][1] for k in common_keys]

    payload = {
        "body": "2060 Chiron",
        "frame": "geocentric_apparent_lon_dec_and_heliocentric_tropical_ecliptic_of_date",
        "source": "NASA JPL SSD Horizons (DES=2002060, OBSERVER QUANTITIES=2,31 + HELIO J2000 VECTORS rotated to ECT)",
        "start_jd": jds[0],
        "step_days": 8.0,
        "count": len(lons),
        "lons": lons,
        "decs": decs,
        "hlons": hlons,
        "hlats": hlats,
    }
    out_path = REPO_DIR / "data" / "chiron_1920_2040.json"
    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    return {
        "count": len(lons),
        "start_jd": jds[0],
        "end_jd": jds[-1],
        "bytes": out_path.stat().st_size,
        "sample_0": {"lon": lons[0], "dec": decs[0], "hlon": hlons[0], "hlat": hlats[0]},
    }


def build_expanded_cities() -> dict:
    zbytes = http_get("https://download.geonames.org/export/dump/cities5000.zip", timeout=90)
    zf = zipfile.ZipFile(io.BytesIO(zbytes))
    raw_txt = zf.read("cities5000.txt").decode("utf-8")

    admin_raw = http_get("https://download.geonames.org/export/dump/admin1CodesASCII.txt", timeout=30).decode("utf-8")
    admin_map: dict[str, str] = {}
    ca_prov = {
        "01": "AB", "02": "BC", "03": "MB", "04": "NB", "05": "NL", "07": "NS",
        "08": "ON", "09": "PE", "10": "QC", "11": "SK", "12": "YT", "13": "NT", "14": "NU",
    }
    for line in admin_raw.splitlines():
        cols = line.split("\t")
        if len(cols) >= 2:
            code, name = cols[0].strip(), cols[1].strip()
            if code.startswith("US."):
                admin_map[code] = code.split(".", 1)[1]
            elif code.startswith("CA."):
                sub = code.split(".", 1)[1]
                admin_map[code] = ca_prov.get(sub, name)
            else:
                admin_map[code] = name

    priority_records = []
    global_records = []
    for line in raw_txt.splitlines():
        cols = line.split("\t")
        if len(cols) < 19:
            continue
        name = cols[1].strip()
        ascii_name = cols[2].strip() or name
        lat = round(float(cols[4]), 4)
        lon = round(float(cols[5]), 4)
        cc = cols[8].strip()
        admin1 = cols[10].strip()
        pop = int(cols[14] or "0")
        tz = cols[17].strip()
        if not tz or "/" not in tz:
            continue
        region = admin_map.get(f"{cc}.{admin1}", admin1 if len(admin1) <= 3 and admin1.isalpha() else "")
        alt = ascii_name.lower() if ascii_name.lower() != name.lower() else ""
        row = (pop, [name, region, cc, lat, lon, tz, alt])

        if cc in ("US", "CA", "GB", "AU", "NZ", "IE") and pop >= 5000:
            priority_records.append(row)
        elif pop >= 25000:
            global_records.append(row)

    merged = priority_records + global_records
    merged.sort(key=lambda r: -r[0])
    compact = [r[1] for r in merged]

    payload = {
        "license": "GeoNames CC-BY 4.0 (https://www.geonames.org/)",
        "source": "cities5000 (5000+ US/CA/GB/AU/NZ/IE, 25000+ global)",
        "columns": ["name", "region", "country", "lat", "lon", "tz", "alt"],
        "cities": compact,
    }
    out_path = REPO_DIR / "data" / "cities.json"
    out_path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    return {
        "city_count": len(compact),
        "priority_count": len(priority_records),
        "global_count": len(global_records),
        "bytes": out_path.stat().st_size,
    }


def main() -> None:
    if "--cities-only" in sys.argv:
        city_stats = build_expanded_cities()
        print(json.dumps({"cities": city_stats}, indent=2))
        return
    chiron_stats = build_chiron_4d()
    city_stats = build_expanded_cities()
    print(json.dumps({"chiron_4d": chiron_stats, "cities": city_stats}, indent=2))


if __name__ == "__main__":
    main()
