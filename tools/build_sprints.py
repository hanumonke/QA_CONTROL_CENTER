#!/usr/bin/env python3
"""Build data/sprints.json: qué sprint de Taiga tiene asignada cada historia."""
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "sprints.json"


def taiga(*args):
    proc = subprocess.run(["taiga", *args], cwd=str(ROOT.parent), capture_output=True, text=True)
    if proc.returncode != 0:
        raise SystemExit(f"taiga {' '.join(args)} falló: {proc.stderr.strip()}")
    return json.loads(proc.stdout)


def main():
    milestones = taiga("milestones")
    names = {m["id"]: m["name"] for m in milestones}
    historias = {}
    for story in taiga("us", "--full", "--limit", "500"):
        code = story.get("subject", "").split("·")[0].strip()
        sprint = names.get(story.get("milestone"))
        if code and sprint:
            historias[code] = sprint
    payload = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sprints": [
            {"name": m["name"], "start": m["estimated_start"], "finish": m["estimated_finish"], "closed": m["closed"]}
            for m in milestones
        ],
        "historias": historias,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    por_sprint = {}
    for sprint in historias.values():
        por_sprint[sprint] = por_sprint.get(sprint, 0) + 1
    print(json.dumps({"historias": len(historias), "por_sprint": por_sprint}, ensure_ascii=False))


if __name__ == "__main__":
    main()
