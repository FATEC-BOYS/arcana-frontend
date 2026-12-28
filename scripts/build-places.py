"""Builds public/data/places.json, the city list used to locate a birthplace.

Source: GeoNames (CC BY 4.0), as packaged by geonamescache 3.0.2. Run with:
    pip install geonamescache==3.0.2 && python scripts/build-places.py
"""
import json
import unicodedata
from pathlib import Path

import geonamescache

# GeoNames codes of the Brazilian states.
STATES = {
    "01": "AC", "02": "AL", "03": "AP", "04": "AM", "05": "BA", "06": "CE", "07": "DF", "08": "ES", "11": "MS",
    "13": "MA", "14": "MT", "15": "MG", "16": "PA", "17": "PB", "18": "PR", "20": "PI", "21": "RJ", "22": "RN",
    "23": "RS", "24": "RO", "25": "RR", "26": "SC", "27": "SP", "28": "SE", "29": "GO", "30": "PE", "31": "TO",
}
MIN_POPULATION_ABROAD = 15_000
# Only big cities usually have a name of their own in Portuguese (Lisboa, Londres).
MIN_POPULATION_OTHER_NAMES = 400_000
# The chart API accepts births between these latitudes.
MAX_LATITUDE = 66


def plain(text):
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).lower()


def latin(text):
    return text[:1].isupper() and 3 < len(text) <= 24 and all(c in " -'" or "LATIN" in unicodedata.name(c, "") for c in text)


cities = geonamescache.GeonamesCache(min_city_population=500).get_cities().values()
zones, places = {}, []
for city in sorted(cities, key=lambda c: -c["population"]):
    brazil = city["countrycode"] == "BR"
    if abs(city["latitude"]) > MAX_LATITUDE or not (brazil or city["population"] >= MIN_POPULATION_ABROAD):
        continue
    place = [
        city["name"],
        city["countrycode"],
        # Other countries only when the code is readable, like the American states.
        STATES.get(city["admin1code"], "") if brazil else city["admin1code"] if city["admin1code"].isalpha() else "",
        round(city["latitude"], 3),
        round(city["longitude"], 3),
        zones.setdefault(city["timezone"], len(zones)),
    ]
    if not brazil and city["population"] >= MIN_POPULATION_OTHER_NAMES:
        seen, others = {plain(city["name"])}, []
        for name in city["alternatenames"]:
            if latin(name) and plain(name) not in seen:
                seen.add(plain(name))
                others.append(name)
        if others:
            place.append(others)
    places.append(place)

target = Path(__file__).parent.parent / "public/data/places.json"
target.write_text(json.dumps({"zones": list(zones), "places": places}, ensure_ascii=False, separators=(",", ":")))
print(len(places), "places,", target.stat().st_size // 1024, "KB")
