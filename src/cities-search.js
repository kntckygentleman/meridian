// Fast offline city & US-state/country normalizer for Meridian's 4,500-city GeoNames index.

const US_STATE_CODES = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS", missouri: "MO",
  montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH", "new jersey": "NJ",
  "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", ohio: "OH",
  oklahoma: "OK", oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
  "district of columbia": "DC", "washington dc": "DC"
};

const US_CODE_SET = new Set(Object.values(US_STATE_CODES));

const COUNTRY_ALIASES = {
  usa: "US", "u.s.a.": "US", "u.s.": "US", "united states": "US", america: "US",
  uk: "GB", "u.k.": "GB", "united kingdom": "GB", england: "GB", scotland: "GB", wales: "GB",
  canada: "CA", australia: "AU", ireland: "IE", "new zealand": "NZ",
  france: "FR", germany: "DE", italy: "IT", spain: "ES", mexico: "MX", japan: "JP", india: "IN", brazil: "BR"
};

function normalizeTokens(rawQuery) {
  const cleaned = String(rawQuery || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!cleaned) {
    return { cityPart: "", regionHint: "", countryHint: "", dualUsOrCountryCode: "", rawLower: "" };
  }

  const parts = cleaned.split(",").map(s => s.trim()).filter(Boolean);
  let cityPart = parts[0].toLowerCase();
  let regionHint = "";
  let countryHint = "";
  let dualUsOrCountryCode = "";

  // Handle "Chicago IL" or "Seattle Washington" typed without a comma
  if (parts.length === 1) {
    const words = cleaned.split(" ");
    if (words.length >= 2) {
      const rawLast = words[words.length - 1];
      const last = rawLast.toLowerCase();
      const twoWordState = words.length >= 3 ? `${words[words.length - 2]} ${words[words.length - 1]}`.toLowerCase() : "";
      if (US_STATE_CODES[twoWordState]) {
        regionHint = US_STATE_CODES[twoWordState];
        countryHint = "US";
        cityPart = words.slice(0, -2).join(" ").toLowerCase();
      } else if (US_STATE_CODES[last]) {
        regionHint = US_STATE_CODES[last];
        countryHint = "US";
        cityPart = words.slice(0, -1).join(" ").toLowerCase();
      } else if (COUNTRY_ALIASES[last]) {
        countryHint = COUNTRY_ALIASES[last];
        cityPart = words.slice(0, -1).join(" ").toLowerCase();
      } else if (rawLast.length === 2 && /^[A-Za-z]{2}$/.test(rawLast)) {
        const up = rawLast.toUpperCase();
        if (US_CODE_SET.has(up)) {
          dualUsOrCountryCode = up;
          cityPart = words.slice(0, -1).join(" ").toLowerCase();
        }
      }
    }
  } else if (parts.length === 2) {
    const tok = parts[1].toLowerCase();
    if (US_STATE_CODES[tok]) {
      regionHint = US_STATE_CODES[tok];
      countryHint = "US";
    } else if (COUNTRY_ALIASES[tok]) {
      countryHint = COUNTRY_ALIASES[tok];
    } else if (tok.length === 2 && /^[a-z]{2}$/.test(tok)) {
      const up = tok.toUpperCase();
      if (US_CODE_SET.has(up)) {
        // Could be US state ("Chicago, IL", "Paris, TX") OR ISO country ("London, CA", "Bogota, CO")
        dualUsOrCountryCode = up;
      } else {
        countryHint = up;
      }
    } else {
      regionHint = tok.toUpperCase();
    }
  } else {
    // 3+ comma-separated parts, e.g. "Chicago, IL, US" or "London, Ontario, CA"
    const regTok = parts[1].toLowerCase();
    const ccTok = parts[parts.length - 1].toLowerCase();
    regionHint = US_STATE_CODES[regTok] || regTok.toUpperCase();
    countryHint = COUNTRY_ALIASES[ccTok] || ccTok.toUpperCase();
  }

  return {
    cityPart,
    regionHint,
    countryHint,
    dualUsOrCountryCode,
    rawLower: cleaned.toLowerCase()
  };
}

export function searchCities(rawQuery, cities, limit = 8) {
  const { cityPart, regionHint, countryHint, dualUsOrCountryCode, rawLower } = normalizeTokens(rawQuery);
  if (!cityPart || cityPart.length < 2 || !Array.isArray(cities)) return [];

  const scored = [];
  for (let idx = 0; idx < cities.length; idx++) {
    const [name, region, cc, lat, lon, tz, alt] = cities[idx];
    const nameLow = name.toLowerCase();
    const regUp = (region || "").toUpperCase();
    const ccUp = (cc || "").toUpperCase();
    const full = region ? `${name}, ${region}, ${cc}` : `${name}, ${cc}`;
    const fullLow = full.toLowerCase();

    const exactCity = nameLow === cityPart || (alt && alt === cityPart);
    const prefixCity = !exactCity && (nameLow.startsWith(cityPart) || (alt && alt.startsWith(cityPart)));
    const substrMatch = !exactCity && !prefixCity && (fullLow.includes(rawLower) || nameLow.includes(cityPart));

    if (!exactCity && !prefixCity && !substrMatch) continue;

    // Strict qualifier filtering so "Paris, TX" never snaps to Paris, France
    if (dualUsOrCountryCode) {
      const matchesUsState = ccUp === "US" && regUp === dualUsOrCountryCode;
      const matchesIsoCountry = ccUp === dualUsOrCountryCode;
      if (!matchesUsState && !matchesIsoCountry) continue;
    }
    if (countryHint && ccUp !== countryHint) continue;
    if (regionHint) {
      const regMatches = regUp === regionHint || regUp.startsWith(regionHint);
      if (!regMatches) continue;
    }

    let rank = exactCity ? 0 : prefixCity ? 10 : 25;
    if (dualUsOrCountryCode && ccUp === "US" && regUp === dualUsOrCountryCode) {
      rank -= 2;
    }

    scored.push({
      full,
      name,
      region,
      cc,
      lat,
      lon,
      tz,
      score: rank + idx * 0.0001
    });

    if (scored.length >= 80 && rank <= 0) break;
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit);
}

export function matchBestCity(rawQuery, cities) {
  const parsed = normalizeTokens(rawQuery);
  const hits = searchCities(rawQuery, cities, 5);
  if (!hits.length) return null;

  // Require at least a prefix or exact city match for automatic resolution
  const top = hits[0];
  const topLow = top.name.toLowerCase();
  if (topLow !== parsed.cityPart && !topLow.startsWith(parsed.cityPart)) {
    return null;
  }

  // If the user gave NO state/country hint and two exact-name cities sit in different timezones
  // (e.g. "Portland" OR vs ME, or "Springfield"), require picking from the dropdown.
  const hasExplicitQualifier = Boolean(parsed.regionHint || parsed.countryHint || parsed.dualUsOrCountryCode);
  if (!hasExplicitQualifier && hits.length >= 2) {
    const second = hits[1];
    if (
      top.name.toLowerCase() === parsed.cityPart &&
      second.name.toLowerCase() === parsed.cityPart &&
      top.tz !== second.tz
    ) {
      return null;
    }
  }

  return top;
}
