#!/usr/bin/env python3
"""Canonical boards from reference/trio.py for parity tests."""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "reference"))
import trio  # noqa: E402

def panes(b):
    n = b["n"]
    clues = [{"r": i, "c": j, "set": sorted(s)} for (i, j), s in sorted(b["clues"].items())]
    sol = [[b["sol"][(r, c)] for c in range(n)] for r in range(n)]
    return {"n": n, "k": b["k"], "clues": clues, "sol": sol, "grade": b["grade"],
            "attempts": b["attempts"], "seedUsed": b["seed_used"], "reseeds": b["reseeds"]}

def lanterns(b):
    lanterns = [{"r": r, "c": c, "d": d} for (r, c), d in sorted(b["lanterns"].items())]
    sol = [[r, c] for r, c in b["sol"]]
    return {"n": b["n"], "k": b["K"], "lanterns": lanterns, "sol": sol, "grade": b["grade"],
            "attempts": b["attempts"], "seedUsed": b["seed_used"], "reseeds": b["reseeds"]}

def candles(b):
    names = sorted(b["lens"])
    candles = [{"id": name, "len": b["lens"][name]} for name in names]
    clues = []
    for c in b["clues"]:
        t = c[0]
        if t in ("litAt", "darkAt"):
            clues.append({"t": t, "a": c[1], "h": c[2]})
        else:
            clues.append({"t": t, "a": c[1], "b": c[2]})
    return {"hours": b["T"], "candles": candles, "profile": list(b["prof"]), "clues": clues,
            "sol": {k: b["sol"][k] for k in names}, "grade": b["grade"],
            "attempts": b["attempts"], "seedUsed": b["seed_used"], "reseeds": b["reseeds"]}

OUT = {}
SEEDS = [1, 2, 42]
TIERS = ["mon", "wed", "sun"]
MAP = {"panes": ("stained", panes), "lanterns": ("ripple", lanterns), "candles": ("vigil", candles)}
for label, (ptype, canon) in MAP.items():
    OUT[label] = {}
    for tier in TIERS:
        OUT[label][tier] = {}
        for seed in SEEDS:
            print(f"gen {label} {tier} {seed}", flush=True)
            board = trio.generate(ptype, tier, seed)
            OUT[label][tier][str(seed)] = canon(board)

dest = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "parity.json"
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(json.dumps(OUT, indent=2) + "\n")
print("wrote", dest)
