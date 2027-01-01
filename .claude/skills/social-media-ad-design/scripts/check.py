#!/usr/bin/env python3
"""One call per stage: the checks a job needs, with short output and a record that they ran.

  py check.py concepts <job> --category coffee --file <job>/concepts/concepts.md
  py check.py design   <job> <job>/designs/*.html [--format 1080x1350 --format 1080x1920]
  py check.py read     <job> "what the reviewer said the ad means" --understood yes --by subagent
  py check.py budget   <job> --depth fast            (or --tools 15 --tokens 120000)
  py check.py gate     <job>

design renders every HTML file (skipping files unchanged since their last render), validates each PNG, runs the
copy, styling and image slop checks, writes a 200 px thumbnail for the two-second test, and prints only problems.
That replaces separate render, validation and slop calls.

Every stage writes a receipt to <job>/checks.json. gate refuses delivery (exit 1) when a mandatory check is missing
or failed, or when the job is over its budget. Usage the agent couldn't measure is reported as UNMEASURED, never as
zero. Mandatory at every depth: concepts, design (no errors, not GENERIC), read (the two-second test).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import cli, expand  # noqa: E402

DEPTH_BUDGET = {"fast": {"tools": 15}, "professional": {"tools": 35}, "advanced": {"tools": 80}}


def receipts(job: Path) -> dict:
    f = job / "checks.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def save(job: Path, kind: str, data: dict):
    r = receipts(job)
    r[kind] = {**data, "at": round(time.time())}
    job.mkdir(parents=True, exist_ok=True)
    (job / "checks.json").write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")


def cmd_concepts(a):
    import concept_check
    from concept_check import parse_file as read_file
    cs = read_file(Path(a.file)) if a.file else a.concepts
    if not cs:
        sys.exit("no concepts: give --file or the concepts as arguments")
    res, n, cats = concept_check.check(cs, a.category)
    for i, r in enumerate(res, 1):
        near = r["nearest"][0] if r["nearest"] else None
        extra = f"  nearest {near['score']}: {near['note'][:70]}" if r["verdict"] != "FRESH" and near else ""
        worn = f"  worn: {r['worn_executions'][0]['execution']}" if r["worn_executions"] else ""
        print(f"{i}. {r['verdict']:8} {r['concept'][:70]}{worn}{extra}")
    save(Path(a.job), "concepts", {"count": len(cs), "verdicts": [r["verdict"] for r in res], "compared": n})
    print(f"compared with {n} ads. Replace WORN; change the mechanism of FAMILIAR.")


def digest(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:16]


def cmd_design(a):
    import design_validation
    import slop_check
    from PIL import Image
    job = Path(a.job)
    out = Path(a.outdir) if a.outdir else job / "exports"
    out.mkdir(parents=True, exist_ok=True)
    formats = a.format or ["1080x1350"]
    files = [Path(p) for p in expand(a.html)]
    old = receipts(job).get("design", {}).get("files", {})
    todo, results = [], {}
    for f in files:
        for fmt in formats:
            key = f"{f.name}@{fmt}"
            prev = old.get(key)
            png = Path(prev["png"]) if prev else None
            if prev and prev.get("hash") == digest(f) and png and png.exists() and not a.force:
                results[key] = prev  # unchanged since the last render: reuse, no browser
            else:
                todo.append((f, fmt, key))
    if todo:
        import render as R
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = R.launch_browser(p)
            for f, fmt, key in todo:
                for warn in R.lint_source(f):
                    print(f"  lint {f.name}: {warn}")
                png = R.render(f, fmt, out, 1.0, False, browser)
                results[key] = {"png": str(png), "hash": digest(f), "fresh": True}
            browser.close()
    bad = 0
    for key, r in results.items():
        png = Path(r["png"])
        if r.get("fresh") or "verdict" not in r:
            with Image.open(png) as im:
                ratio = im.width / im.height
                th = im.copy()
            th.thumbnail((200, 400))
            th.save(png.with_name(png.stem + "-200.png"))
            placement = "story" if ratio < .6 else "landscape" if ratio > 1.3 else "feed"
            v = design_validation.validate(png, None, placement, None)
            s = slop_check.check(png)
            html = next((f for f in files if key.startswith(f.name + "@")), None)
            sh = slop_check.check(html) if html else {"score": 0, "findings": []}
            r.update(verdict=v["verdict"], errors=v["errors"], warnings=v["warnings"],
                     issues=[f"{i['level']} {i['check']}: {i['msg']}" for i in v["issues"]][:8],
                     slop=max(s["score"], sh["score"]),
                     slop_notes=[f"{x['found']}" for x in (s["findings"] + sh["findings"]) if x["weight"] >= 2][:4])
            r.pop("fresh", None)
        state = "FAIL" if r["errors"] or r["slop"] >= 6 else "PASS"
        bad += state == "FAIL"
        print(f"{state} {key}  {r['errors']}E {r['warnings']}W slop {r['slop']}  thumb {Path(r['png']).stem}-200.png"
              + ("  (unchanged, reused)" if r["hash"] == old.get(key, {}).get("hash") and not a.force else ""))
        for i in r["issues"]:
            print(f"   {i}")
        for n in r["slop_notes"]:
            print(f"   slop: {n}")
    save(job, "design", {"files": results, "failed": bad})
    print("Look at each PNG once, then run the two-second test on the -200 thumbnails.")
    sys.exit(1 if bad else 0)


def cmd_read(a):
    save(Path(a.job), "read", {"said": a.said, "understood": a.understood == "yes", "by": a.by})
    print("recorded" + ("" if a.understood == "yes" else ": not understood, simplify before delivery"))


def cmd_budget(a):
    b = dict(DEPTH_BUDGET.get(a.depth, {})) if a.depth else {}
    if a.tools:
        b["tools"] = a.tools
    if a.tokens:
        b["tokens"] = a.tokens
    save(Path(a.job), "budget", {"depth": a.depth or "", **b})
    print(f"budget: {b}")


def usage(job: Path):
    f = job / "cost.jsonl"
    if not f.exists():
        return None
    rows = [json.loads(l) for l in f.read_text(encoding="utf-8").splitlines() if l.strip()]
    def tot(k):
        vals = [r.get(k) for r in rows if r.get(k) is not None]
        return sum(vals) if vals else None
    return {"tools": tot("tools"), "tokens": (tot("in") or 0) + (tot("out") or 0) if tot("in") is not None else None}


def cmd_gate(a):
    job = Path(a.job)
    r = receipts(job)
    problems, notes = [], []
    if "concepts" not in r:
        problems.append("concept check not run (check.py concepts)")
    elif "WORN" in r["concepts"]["verdicts"] and not a.accept_worn:
        problems.append("a WORN concept is still in the set")
    d = r.get("design")
    if not d:
        problems.append("designs not checked (check.py design)")
    elif d["failed"]:
        problems.append(f"{d['failed']} design(s) failed validation or slop")
    rd = r.get("read")
    if not rd:
        problems.append("two-second test not recorded (check.py read)")
    elif not rd["understood"]:
        problems.append("two-second test: not understood")
    elif rd["by"] == "self":
        notes.append("two-second test was done by the maker, not an independent reviewer")
    b = r.get("budget")
    u = usage(job)
    if b and u is None and getattr(a, "accept_unmeasured", False):
        notes.append("usage UNMEASURED, accepted: the budget couldn't be checked"); b = None
    if b:
        if u is None:
            problems.append("budget set but no usage logged: run job_cost.py log <job> --step all --tools N "
                            "(add --in/--out only if the agent shows tokens) or --accept-unmeasured")
        else:
            for k in ("tools", "tokens"):
                if b.get(k) and u.get(k) is None:
                    notes.append(f"{k} UNMEASURED")
                elif b.get(k) and u[k] > b[k]:
                    problems.append(f"over budget: {k} {u[k]} > {b[k]}")
    print(("PASS" if not problems else "FAIL") + f"  {job}")
    for p in problems:
        print(f"   missing/failed: {p}")
    for n in notes:
        print(f"   note: {n}")
    sys.exit(1 if problems else 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = ap.add_subparsers(dest="cmd", required=True)
    c = s.add_parser("concepts"); c.add_argument("job"); c.add_argument("concepts", nargs="*"); c.add_argument("--file"); c.add_argument("--category")
    d = s.add_parser("design"); d.add_argument("job"); d.add_argument("html", nargs="+"); d.add_argument("--format", action="append")
    d.add_argument("--outdir"); d.add_argument("--force", action="store_true")
    r = s.add_parser("read"); r.add_argument("job"); r.add_argument("said"); r.add_argument("--understood", choices=["yes", "no"], required=True)
    r.add_argument("--by", choices=["subagent", "person", "self"], required=True)
    b = s.add_parser("budget"); b.add_argument("job"); b.add_argument("--depth", choices=list(DEPTH_BUDGET)); b.add_argument("--tools", type=int); b.add_argument("--tokens", type=int)
    g = s.add_parser("gate"); g.add_argument("job"); g.add_argument("--accept-unmeasured", action="store_true"); g.add_argument("--accept-worn", action="store_true", help="keep a WORN idea on purpose; say why to the user")
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    cli(main)
