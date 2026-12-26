"""Select TwinT9's ranked Swedish test list from the official Flex archive.
Usage: python scripts/make-flex.py /path/to/flex.csv.zip
Data: Niklas Zechner (2025), Språkbanken, doi:10.23695/7kq9-6n10, CC BY 4.0.
"""
import csv
import heapq
import io
import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path

N = 20_000
ALLOWED = re.compile(r"[a-zåäö]{1,48}")

with zipfile.ZipFile(sys.argv[1]) as archive:
    with archive.open("flex.csv") as data:
        ranked = []
        best = {}
        for row in csv.reader(io.TextIOWrapper(data, encoding="utf-8"), delimiter="\t"):
            if len(row) != 4:
                continue
            word = unicodedata.normalize("NFC", row[0]).lower()
            if not ALLOWED.fullmatch(word):
                continue
            try:
                freq = float(row[3])
            except ValueError:
                continue
            if freq > 0 and freq > best.get(word, 0):
                best[word] = freq
        ranked = heapq.nsmallest(N, best.items(), key=lambda item: (-item[1], item[0]))
assert len(ranked)==N
Path("src/swedish-flex.json").write_text(json.dumps([word for word,_ in ranked], ensure_ascii=False, separators=(",",":"))+"\n", encoding="utf-8")
