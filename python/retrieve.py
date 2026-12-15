"""Deterministic retrieval: no external calls and no generative model."""
import json
import re
import sys
from collections import Counter

def words(text):
    return Counter(re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)*", text.lower()))

def retrieve(query, sources, catalogue_id):
    wanted = set(words(query)) - {"what", "is", "the", "for", "of", "a", "an", "this", "in", "are", "it", "was"}
    ranked = []
    for source in sources:
        if source.get("catalogueId") != catalogue_id or source.get("status") != "approved" or source.get("mismatch"):
            continue
        text = f"{source['title']} {source['claim']} {source['catalogueId']}"
        found = words(text)
        weight = sum(min(found[w], 2) for w in wanted)
        if weight:
            ranked.append((weight, source))
    ranked.sort(key=lambda entry: (-entry[0], -entry[1]["year"], entry[1]["id"]))
    matches = [source for _, source in ranked[:4]]
    return {"mode": "keyword-retrieval-no-ai", "matches": matches, "message": None if matches else "No approved sample evidence matched your query."}

if __name__ == "__main__":
    data = json.loads(sys.argv[1])
    print(json.dumps(retrieve(data["query"], data["sources"], data["catalogueId"])))
