"""Generate ranked English forms from david47k's CC BY 3.0 English Books list."""
import hashlib
import json
import re
import sys

raw = sys.stdin.buffer.read()
assert hashlib.sha256(raw).hexdigest() == "f9920c664b06b1ce3e94f2a355e11729774329f5838c623cc68e73ebaa374e1b"
words = list(dict.fromkeys(w for w in raw.decode().splitlines() if re.fullmatch(r"[a-z]{2,24}", w)))[:20_000]
assert len(words) == 20_000
print(json.dumps(words, separators=(",", ":")))
