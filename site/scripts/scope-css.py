#!/usr/bin/env python3
"""Scope every section stylesheet under its wrapper class (plan.md §4.4 step 5).

For each site/src/sections/<folder>/style.css:
  * @font-face blocks stay at top level (unchanged bytes).
  * @keyframes blocks (including any nested inside @media) are hoisted to top
    level, their names prefixed with "<folder>-", and every
    animation / animation-name use updated to the prefixed name.
  * Everything else is wrapped in `@scope (.<folder>-root) { ... }`.
  * Inside the scope, html / body / :root / #root selector components become
    :scope (html,body,#root lists collapse to a single :scope).

Run from site/:  python scripts/scope-css.py
Idempotent: an existing top-level @scope block is unwrapped and re-emitted.
"""
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
SECTIONS = [
    "benchmark-report",
    "main-navigation",
    "gtm-platform",
    "gtm-ai-playbook-use-cases",
    "customer-testimonial",
    "platform-architecture",
    "gtm-ai-strategy-resources",
    "demo-call-to-action",
    "footer",
]
GROUP_ATRULES = {"media", "supports", "layer", "container"}


# ---------------------------------------------------------------- scanner ---
def parse_nodes(text):
    """Split CSS text into top-level nodes honoring strings/comments/parens.

    Node: {prelude, body|None, raw, kind_stmt} where kind_stmt is True for
    ';'-terminated statements (e.g. @import).
    """
    nodes = []
    n = len(text)
    i = 0
    while i < n:
        start = i
        depth_paren = depth_brack = 0
        in_str = None
        in_comment = False
        j = i
        found = None
        while j < n:
            c = text[j]
            if in_comment:
                if c == "*" and j + 1 < n and text[j + 1] == "/":
                    in_comment = False
                    j += 2
                    continue
                j += 1
                continue
            if in_str:
                if c == "\\":
                    j += 2
                    continue
                if c == in_str:
                    in_str = None
                j += 1
                continue
            if c == "/" and j + 1 < n and text[j + 1] == "*":
                in_comment = True
                j += 2
                continue
            if c in "\"'":
                in_str = c
                j += 1
                continue
            if c == "(":
                depth_paren += 1
            elif c == ")":
                depth_paren -= 1
            elif c == "[":
                depth_brack += 1
            elif c == "]":
                depth_brack -= 1
            elif depth_paren == 0 and depth_brack == 0 and c in "{;":
                found = c
                break
            j += 1
        if found is None:
            tail = text[start:]
            if tail.strip():
                nodes.append({"prelude": tail, "body": None, "raw": tail, "stmt": False, "trailing": True})
            break
        prelude = text[start:j]
        if found == ";":
            nodes.append({"prelude": prelude, "body": None, "raw": text[start:j + 1], "stmt": True, "trailing": False})
            i = j + 1
            continue
        depth = 1
        k = j + 1
        in_str = None
        in_comment = False
        while k < n and depth > 0:
            c = text[k]
            if in_comment:
                if c == "*" and k + 1 < n and text[k + 1] == "/":
                    in_comment = False
                    k += 2
                    continue
                k += 1
                continue
            if in_str:
                if c == "\\":
                    k += 2
                    continue
                if c == in_str:
                    in_str = None
                k += 1
                continue
            if c == "/" and k + 1 < n and text[k + 1] == "*":
                in_comment = True
                k += 2
                continue
            if c in "\"'":
                in_str = c
                k += 1
                continue
            if c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    break
            k += 1
        body = text[j + 1:k]
        nodes.append({"prelude": prelude, "body": body, "raw": text[start:k + 1], "stmt": False, "trailing": False})
        i = k + 1
    return nodes


def strip_comments(s):
    out = []
    i = 0
    n = len(s)
    in_str = None
    while i < n:
        c = s[i]
        if in_str:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(s[i + 1])
                i += 2
                continue
            if c == in_str:
                in_str = None
            i += 1
            continue
        if c in "\"'":
            in_str = c
            out.append(c)
            i += 1
            continue
        if c == "/" and i + 1 < n and s[i + 1] == "*":
            end = s.find("*/", i + 2)
            i = n if end == -1 else end + 2
            out.append(" ")
            continue
        out.append(c)
        i += 1
    return "".join(out)


def atrule_name(prelude):
    m = re.match(r"\s*@([-\w]+)", strip_comments(prelude))
    return m.group(1).lower() if m else None


def keyframe_name(prelude):
    m = re.search(r"@(?:-\w+-)?keyframes\s+([-\w]+)", strip_comments(prelude), re.I)
    return m.group(1) if m else None


def classify(node):
    if node.get("trailing"):
        return "trailing"
    if node["stmt"]:
        return "statement"
    name = atrule_name(node["prelude"])
    if name is None:
        return "style"
    if name == "font-face":
        return "fontface"
    if name.endswith("keyframes"):
        return "keyframes"
    if name in GROUP_ATRULES:
        return "group"
    if name == "scope":
        return "scope"
    return "atrule"


# --------------------------------------------------------- selector utils ---
def split_top_commas(s):
    parts = []
    depth_paren = depth_brack = 0
    in_str = None
    in_comment = False
    start = 0
    i = 0
    n = len(s)
    while i < n:
        c = s[i]
        if in_comment:
            if c == "*" and i + 1 < n and s[i + 1] == "/":
                in_comment = False
                i += 2
                continue
            i += 1
            continue
        if in_str:
            if c == "\\":
                i += 2
                continue
            if c == in_str:
                in_str = None
            i += 1
            continue
        if c == "/" and i + 1 < n and s[i + 1] == "*":
            in_comment = True
            i += 2
            continue
        if c in "\"'":
            in_str = c
        elif c == "(":
            depth_paren += 1
        elif c == ")":
            depth_paren -= 1
        elif c == "[":
            depth_brack += 1
        elif c == "]":
            depth_brack -= 1
        elif c == "," and depth_paren == 0 and depth_brack == 0:
            parts.append(s[start:i])
            start = i + 1
        i += 1
    parts.append(s[start:])
    return parts


def tokenize_complex(s):
    """Split one complex selector into (compound|combinator, text) tokens."""
    tokens = []
    buf = []
    depth = 0
    in_str = None
    in_comment = False
    i = 0
    n = len(s)

    def flush():
        if buf:
            tokens.append(("compound", "".join(buf)))
            buf.clear()

    while i < n:
        c = s[i]
        if in_comment:
            buf.append(c)
            if c == "*" and i + 1 < n and s[i + 1] == "/":
                buf.append(s[i + 1])
                i += 2
                in_comment = False
                continue
            i += 1
            continue
        if in_str:
            buf.append(c)
            if c == "\\" and i + 1 < n:
                buf.append(s[i + 1])
                i += 2
                continue
            if c == in_str:
                in_str = None
            i += 1
            continue
        if c == "/" and i + 1 < n and s[i + 1] == "*":
            in_comment = True
            buf.append(c)
            i += 1
            continue
        if c in "\"'":
            in_str = c
            buf.append(c)
            i += 1
            continue
        if c in "([":
            depth += 1
            buf.append(c)
            i += 1
            continue
        if c in ")]":
            depth -= 1
            buf.append(c)
            i += 1
            continue
        if depth == 0 and c in ">+~":
            flush()
            tokens.append(("combinator", c))
            i += 1
            while i < n and s[i].isspace():
                i += 1
            continue
        if depth == 0 and c.isspace():
            j = i
            while j < n and s[j].isspace():
                j += 1
            if j < n and s[j] in ">+~":
                i = j
                continue
            if not "".join(buf).strip():
                i = j
                continue
            flush()
            tokens.append(("combinator", " "))
            i = j
            continue
        buf.append(c)
        i += 1
    flush()
    return tokens


ROOTISH = re.compile(r"^(html|body|:root|#root)(?=$|[.#\[:])", re.I)


def convert_compound(compound, stats):
    m = ROOTISH.match(compound)
    if m:
        stats["conversions"] += 1
        return ":scope" + compound[m.end():]
    return compound


def convert_complex(part, stats):
    tokens = tokenize_complex(part)
    out = []
    for kind, text in tokens:
        if kind == "compound":
            out.append([kind, convert_compound(text, stats)])
        else:
            out.append([kind, text])
    # Collapse "html body" (both became :scope joined by descendant combinator)
    merged = []
    idx = 0
    while idx < len(out):
        if (
            idx + 2 < len(out)
            and out[idx][0] == "compound" and out[idx][1] == ":scope"
            and out[idx + 1][0] == "combinator" and out[idx + 1][1] == " "
            and out[idx + 2][0] == "compound" and out[idx + 2][1] == ":scope"
        ):
            merged.append(out[idx + 2])
            idx += 3
            continue
        merged.append(out[idx])
        idx += 1
    text = ""
    for kind, t in merged:
        text += t if kind == "compound" else (" " if t == " " else f" {t} ")
    return text


def convert_selector_list(sel, stats):
    parts = split_top_commas(sel)
    converted = []
    seen = set()
    for part in parts:
        c = convert_complex(part, stats)
        key = c.strip()
        if not key:
            continue
        if key in seen:
            continue
        seen.add(key)
        converted.append(c)
    return ",".join(converted)


def convert_prelude(prelude, stats):
    # Preserve leading trivia (whitespace/comments) before the selector list.
    i = 0
    n = len(prelude)
    while i < n:
        if prelude[i].isspace():
            i += 1
            continue
        if prelude.startswith("/*", i):
            end = prelude.find("*/", i + 2)
            i = n if end == -1 else end + 2
            continue
        break
    return prelude[:i] + convert_selector_list(prelude[i:], stats)


# ------------------------------------------------------------- animations ---
ANIM_DECL = re.compile(r"(?i)\b(animation(?:-name)?)(\s*:\s*)([^;{}]*)")


def rename_animation_uses(body, renames, stats):
    if not renames:
        return body

    def repl(m):
        val = m.group(3)
        for old, new in renames.items():
            new_val = re.sub(r"(?<![\w-])" + re.escape(old) + r"(?![\w-])", new, val)
            if new_val != val:
                stats["animation_uses"] += 1
                val = new_val
        return m.group(1) + m.group(2) + val

    return ANIM_DECL.sub(repl, body)


def render_keyframes(node, renames):
    def repl(m):
        return m.group(1) + renames.get(m.group(2), m.group(2))

    prelude = re.sub(r"(@(?:-\w+-)?keyframes\s+)([-\w]+)", repl, node["prelude"], count=1, flags=re.I)
    return prelude + "{" + node["body"] + "}"


# -------------------------------------------------------------- processing ---
def collect_keyframes(nodes, folder, renames):
    for node in nodes:
        kind = classify(node)
        if kind == "keyframes":
            old = keyframe_name(node["prelude"])
            if old and old not in renames:
                renames[old] = old if old.startswith(folder + "-") else f"{folder}-{old}"
        elif kind in ("group", "scope"):
            collect_keyframes(parse_nodes(node["body"]), folder, renames)


def process(nodes, is_root, renames, stats):
    """Return (kept_rendered_list, top_level_rendered_list)."""
    kept = []
    top = []
    for node in nodes:
        kind = classify(node)
        if kind == "trailing":
            if node["raw"].strip():
                kept.append(node["raw"])
        elif kind == "statement":
            (top if is_root else kept).append(node["raw"])
        elif kind == "fontface":
            (top if is_root else kept).append(node["raw"])
            if is_root:
                stats["fontfaces"] += 1
        elif kind == "keyframes":
            top.append(render_keyframes(node, renames))
        elif kind == "group":
            child_kept, child_top = process(parse_nodes(node["body"]), False, renames, stats)
            top.extend(child_top)
            if any(s.strip() for s in child_kept):
                kept.append(node["prelude"] + "{" + "".join(child_kept) + "}")
            else:
                stats["dropped_empty_groups"] += 1
        elif kind == "scope":
            child_kept, child_top = process(parse_nodes(node["body"]), False, renames, stats)
            top.extend(child_top)
            kept.extend(child_kept)
        elif kind == "style":
            prelude = convert_prelude(node["prelude"], stats)
            body = rename_animation_uses(node["body"], renames, stats)
            kept.append(prelude + "{" + body + "}")
        else:  # unknown block at-rule: preserve raw
            kept.append(node["raw"])
    return kept, top


def transform_file(path, folder):
    text = path.read_text(encoding="utf-8")
    nodes = parse_nodes(text)
    renames = {}
    collect_keyframes(nodes, folder, renames)
    stats = {"fontfaces": 0, "conversions": 0, "animation_uses": 0, "dropped_empty_groups": 0}
    kept, top = process(nodes, True, renames, stats)
    out = "".join(top)
    if out and not out.endswith("\n"):
        out += "\n"
    out += f"@scope (.{folder}-root) {{\n" + "".join(kept) + "\n}\n"
    path.write_text(out, encoding="utf-8", newline="\n")
    renamed = ", ".join(f"{o}->{n}" for o, n in renames.items()) or "(none)"
    print(
        f"{folder}: font-face={stats['fontfaces']} keyframes[{renamed}] "
        f"animation-uses-renamed={stats['animation_uses']} rootish-conversions={stats['conversions']} "
        f"dropped-empty-groups={stats['dropped_empty_groups']}"
    )


def main():
    base = SITE / "src" / "sections"
    missing = [f for f in SECTIONS if not (base / f / "style.css").exists()]
    if missing:
        print(f"Missing stylesheets: {missing}", file=sys.stderr)
        return 1
    for folder in SECTIONS:
        transform_file(base / folder / "style.css", folder)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
