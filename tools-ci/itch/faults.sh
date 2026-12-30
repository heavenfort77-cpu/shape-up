#!/usr/bin/env bash
# Refuses (exit 1) while open-faults.txt names a fault, or when the list itself is missing.
F="$(cd "$(dirname "$0")" && pwd)/open-faults.txt"
[ -f "$F" ] || { echo "REFUSED: the list of open faults is missing ($F)"; exit 1; }
L=$(grep -vE '^[[:space:]]*(#|$)' "$F" || true)
[ -z "$L" ] && { echo "PASS no open fault on the list"; exit 0; }
echo "REFUSED: no zip while these faults are open:"; echo "$L" | sed 's/^/  - /'; exit 1
