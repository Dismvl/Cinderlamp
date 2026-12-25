#!/usr/bin/env python3
"""Fail if any two named hub-preview stills share a SHA-256 hash."""
from __future__ import annotations

import hashlib
import sys
from collections import defaultdict
from pathlib import Path

ROOTS = [
    Path("/opt/cursor/artifacts/hub-previews"),
    Path("/cursor/stores/self/artifacts/hub-previews"),
    Path("/cursor/stores/self/hub-previews"),
]


def hashes_for(root: Path) -> dict[str, list[str]]:
    found: dict[str, list[str]] = defaultdict(list)
    if not root.is_dir():
        return found
    for path in sorted(root.glob("*.png")):
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        found[digest].append(path.name)
    return found


def main() -> int:
    failed = False
    checked = 0
    for root in ROOTS:
        groups = hashes_for(root)
        if not groups:
            continue
        checked += 1
        for digest, names in groups.items():
            if len(names) > 1:
                failed = True
                print(f"{root}: duplicate hash {digest[:16]} -> {', '.join(names)}", file=sys.stderr)
    if checked == 0:
        print("no hub-preview stills found", file=sys.stderr)
        return 1
    if failed:
        return 1
    print("still hashes unique")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
