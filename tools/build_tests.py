#!/usr/bin/env python3
"""Build data/tests.json from local test files and their published GitHub refs."""
import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODE = ROOT.parent / "code"
OUT = ROOT / "data" / "tests.json"

CASE_ID = re.compile(r"\b(?:UT|IT|UI|NF)(?:-[A-Z]{2,3})?-\d{2,3}\b")
TEST_CALL = re.compile(r"\b(?:test|it)\s*\(\s*(['\"`])(.*?)\1")
DESCRIBE_CALL = re.compile(r"\bdescribe\s*\(\s*(['\"`])(.*?)\1")
KOTLIN_FUN = re.compile(r"\bfun\s+`?([A-Za-z0-9_ ]+)`?\s*\(")
PYTHON_DEF = re.compile(r"\bdef\s+(test_[A-Za-z0-9_]+)\s*\(")

SKIP = {"node_modules", "dist", "build", ".git", "target", "out", ".gradle", "coverage"}

REPOS = [
    ("promo70-web", "Promo-70/promo70-web", ["origin/feature/TG-19-casos-prueba-se-01", "origin/feature/S7-prototipo-webCliente", "origin/dev", "origin/main"]),
    ("promo70-mobile", "Promo-70/promo70-mobile", ["origin/dev", "origin/main"]),
    ("promo70-backend", "Promo-70/promo70-backend", ["origin/dev", "origin/main"]),
    ("promo70-ai", "Promo-70/promo70-ai", ["origin/dev", "origin/main"]),
]


def git(repo, *args):
    proc = subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        return None
    return proc.stdout.strip()


def test_files(repo):
    for path in repo.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP for part in path.parts):
            continue
        if path.name.endswith((".test.ts", ".test.tsx", ".spec.ts", ".spec.tsx", ".test.kt")):
            yield path
        elif path.name.startswith("test_") and path.suffix == ".py":
            yield path


def framework(path):
    if path.name.endswith((".spec.ts", ".spec.tsx")):
        return "playwright"
    if path.name.endswith(".test.kt"):
        return "kotlin.test"
    if path.suffix == ".py":
        return "pytest"
    return "vitest"


def published_ref(repo, rel, refs):
    for ref in refs:
        sha = git(repo, "rev-parse", "--verify", ref)
        if not sha:
            continue
        if git(repo, "cat-file", "-e", f"{sha}:{rel}") is not None:
            return ref, sha
    return None, None


def test_entries(path, repo_name, github, rel, ref, sha):
    lines = path.read_text(errors="replace").splitlines()
    fw = framework(path)
    out = []
    for number, line in enumerate(lines, 1):
        kind = None
        title = None
        if fw in ("vitest", "playwright"):
            match = TEST_CALL.search(line)
            if match:
                kind, title = "test", match.group(2)
            else:
                match = DESCRIBE_CALL.search(line)
                if match:
                    kind, title = "describe", match.group(2)
        elif fw == "kotlin.test":
            match = KOTLIN_FUN.search(line)
            if match:
                kind, title = "test", match.group(1).strip()
        else:
            match = PYTHON_DEF.search(line)
            if match:
                kind, title = "test", match.group(1)
        if not kind:
            continue
        cases = sorted(set(CASE_ID.findall(f"{title} {line}")))
        url = f"https://github.com/{github}/blob/{sha}/{rel}#L{number}" if sha else None
        out.append({
            "repo": repo_name,
            "framework": fw,
            "file": rel,
            "line": number,
            "kind": kind,
            "title": title,
            "case_ids": cases,
            "url": url,
            "ref": ref,
            "published": bool(url),
        })
    return out


def prefer_tests(entries):
    grouped = {}
    untraceable = []
    for entry in entries:
        if not entry["case_ids"]:
            untraceable.append(entry)
            continue
        for case_id in entry["case_ids"]:
            grouped.setdefault((entry["repo"], entry["file"], case_id), []).append(entry)
    kept = []
    seen = set()
    for group in grouped.values():
        tests = [e for e in group if e["kind"] == "test"]
        chosen = tests or group[:1]
        for entry in chosen:
            key = (entry["repo"], entry["file"], entry["line"], entry["kind"], entry["title"])
            if key not in seen:
                seen.add(key)
                kept.append(entry)
    return kept + untraceable


def main():
    tests = []
    sources = []
    for name, github, refs in REPOS:
        repo = CODE / name
        if not (repo / ".git").exists():
            continue
        head = git(repo, "rev-parse", "HEAD")
        published = bool(git(repo, "branch", "-r", "--contains", "HEAD"))
        sources.append({
            "repo": name,
            "github": github,
            "head": head,
            "head_published": published,
            "refs": refs,
        })
        for path in test_files(repo):
            rel = path.relative_to(repo).as_posix()
            ref, sha = published_ref(repo, rel, refs)
            tests.extend(test_entries(path, name, github, rel, ref, sha))

    tests.sort(key=lambda t: (t["repo"], t["file"], t["line"]))
    tests = prefer_tests(tests)
    traced = sum(1 for t in tests if t["case_ids"])
    payload = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sources": sources,
        "summary": {
            "tests": len(tests),
            "traced": traced,
            "untraced": len(tests) - traced,
            "cases": len({c for t in tests for c in t["case_ids"]}),
            "published": sum(1 for t in tests if t["published"]),
        },
        "tests": tests,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(payload["summary"], ensure_ascii=False))


if __name__ == "__main__":
    main()
