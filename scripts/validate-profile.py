from __future__ import annotations

import argparse
import pathlib
import re
import sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
README = ROOT / "README.md"
ALLOWLIST_SOURCE = ROOT / "scripts" / "lib" / "featured-repositories.mjs"
SVG_NAMESPACE = "{http://www.w3.org/2000/svg}"
SELECTED_START = "<!-- HORIZON:SELECTED-WORK:START -->"
SELECTED_END = "<!-- HORIZON:SELECTED-WORK:END -->"
WORD_BUDGET = 100
TOTAL_ASSET_BUDGET = 500 * 1024
HERO_ASSET_BUDGET = 200 * 1024


def fail(message: str) -> None:
    raise AssertionError(message)


def allowlist_names() -> list[str]:
    content = ALLOWLIST_SOURCE.read_text(encoding="utf-8")
    return re.findall(r'name:\s*"([^"]+)"', content)


def validate_svg(path: pathlib.Path) -> None:
    root = ET.parse(path).getroot()
    relative = path.relative_to(ROOT) if path.is_relative_to(ROOT) else path.name
    if root.tag != f"{SVG_NAMESPACE}svg":
        fail(f"Not an SVG document: {relative}")
    if root.get("role") != "img":
        fail(f"Missing role=img: {relative}")
    if not (root.get("aria-label") or root.get("aria-labelledby")):
        fail(f"Missing accessible name: {relative}")

    labelled_by = set((root.get("aria-labelledby") or "").split())
    ids = {element.get("id") for element in root.iter() if element.get("id")}
    if not {"title", "desc"}.issubset(ids):
        fail(f"Missing title/desc: {relative}")
    if not {"title", "desc"}.issubset(labelled_by):
        fail(f"aria-labelledby must reference title and desc: {relative}")
    title = root.find(f"{SVG_NAMESPACE}title")
    description = root.find(f"{SVG_NAMESPACE}desc")
    if title is None or not (title.text or "").strip():
        fail(f"Empty title: {relative}")
    if description is None or not (description.text or "").strip():
        fail(f"Empty description: {relative}")

    content = path.read_text(encoding="utf-8")
    if "<script" in content.lower():
        fail(f"Script element found in SVG: {relative}")
    if "prefers-reduced-motion" not in content:
        fail(f"Missing reduced-motion fallback: {relative}")
    if re.search(r"\son[a-z]+\s*=", content, re.IGNORECASE):
        fail(f"Event handler attribute found in SVG: {relative}")
    for href in re.findall(r'(?:href|src)\s*=\s*"([^"]*)"', content):
        if not href.startswith("#"):
            fail(f"External resource reference found in SVG: {relative} -> {href}")
    if re.search(r"https?://", content.replace("http://www.w3.org/2000/svg", "")):
        fail(f"Remote URL found in SVG: {relative}")


def validate_readme() -> list[str]:
    content = README.read_text(encoding="utf-8")
    local_references = re.findall(r'(?:src|srcset)="(\./assets/[^" ]+)', content)
    if not local_references:
        fail("README does not reference any local profile assets")

    missing = [
        reference
        for reference in local_references
        if not (ROOT / reference.removeprefix("./")).is_file()
    ]
    if missing:
        fail(f"Missing README assets: {missing}")

    if "img.shields.io" in content:
        fail("README must not contain third-party badges")
    if "raw.githubusercontent.com" in content:
        fail("README must not reference remote profile assets")
    if "contribution-grid-snake" in content or "snake" in content.lower():
        fail("Legacy contribution snake reference found in README")

    if content.count(SELECTED_START) != 1 or content.count(SELECTED_END) != 1:
        fail("README must contain exactly one selected-work marker pair")
    start = content.index(SELECTED_START) + len(SELECTED_START)
    end = content.index(SELECTED_END)
    if end < start:
        fail("README selected-work markers are out of order")
    block = content[start:end]
    allowed = {name.lower() for name in allowlist_names()}
    linked = re.findall(
        r"\]\(https://github\.com/KanzuXHorizon/([^)/?#]+)\)", block
    )
    if len(linked) > 3:
        fail("README must not feature more than three repositories")
    if len({name.lower() for name in linked}) != len(linked):
        fail("README features duplicate repositories")
    outside = [name for name in linked if name.lower() not in allowed]
    if outside:
        fail(f"README features repositories outside the allowlist: {outside}")

    visible = re.sub(r"<!--.*?-->", " ", content, flags=re.DOTALL)
    visible = re.sub(r"<[^>]+>", " ", visible)
    visible = re.sub(r"\]\([^)]*\)", " ", visible)
    visible = re.sub(r"https?://\S+", " ", visible)
    visible = re.sub(r"[*_`#>\-\[\]()·|]", " ", visible)
    words = re.findall(r"[0-9A-Za-zÀ-ỹ][0-9A-Za-zÀ-ỹ'’.-]*", visible)
    if len(words) > WORD_BUDGET:
        fail(f"README visible copy exceeds {WORD_BUDGET} words: {len(words)}")

    total_bytes = 0
    for reference in set(local_references):
        path = ROOT / reference.removeprefix("./")
        size = path.stat().st_size
        total_bytes += size
        if "hero" in path.name and size > HERO_ASSET_BUDGET:
            fail(f"Hero asset exceeds {HERO_ASSET_BUDGET} bytes: {path.name}")
    if total_bytes > TOTAL_ASSET_BUDGET:
        fail(
            f"README assets exceed {TOTAL_ASSET_BUDGET} bytes: {total_bytes}"
        )
    print(
        f"README copy: {len(words)} words. Referenced asset payload: {total_bytes} bytes."
    )
    return local_references


def validate_workflows() -> None:
    workflow_paths = sorted((ROOT / ".github" / "workflows").glob("*.yml"))
    if not workflow_paths:
        fail("No GitHub Actions workflows found")

    action_pattern = re.compile(r"^\s*uses:\s*([^\s#]+)", re.MULTILINE)
    for path in workflow_paths:
        content = path.read_text(encoding="utf-8")
        if "permissions:" not in content:
            fail(f"Workflow does not declare permissions: {path.relative_to(ROOT)}")
        if "timeout-minutes:" not in content:
            fail(f"Workflow job has no timeout: {path.relative_to(ROOT)}")
        if "pull_request_target" in content:
            fail(f"Workflow must not use pull_request_target: {path.relative_to(ROOT)}")
        if "contribution-grid-snake" in content:
            fail(f"Legacy snake workflow reference found: {path.relative_to(ROOT)}")

        for action in action_pattern.findall(content):
            if action.startswith("./"):
                continue
            if "@" not in action:
                fail(f"Action has no immutable reference: {action}")
            reference = action.rsplit("@", 1)[1]
            if not re.fullmatch(r"[0-9a-f]{40}", reference):
                fail(f"Action is not pinned to a full commit SHA: {action}")

    metrics_workflow = (
        ROOT / ".github" / "workflows" / "profile-metrics.yml"
    ).read_text(encoding="utf-8")
    if "GH_TOKEN: ${{ github.token }}" not in metrics_workflow:
        fail("Profile metrics workflow must use the scoped GITHUB_TOKEN")
    if "PROFILE_AGGREGATE_TOKEN: ${{ secrets.PROFILE_AGGREGATE_TOKEN }}" not in metrics_workflow:
        fail("Profile metrics workflow must expose the optional aggregate token secret")
    if "PROFILE_FEATURED_REPOSITORIES: ${{ vars.PROFILE_FEATURED_REPOSITORIES }}" not in metrics_workflow:
        fail("Profile metrics workflow must expose optional repository preferences")
    if "git add assets/horizon-*.svg README.md" not in metrics_workflow:
        fail("Profile metrics workflow must publish generated assets and README selection")
    if "python3 scripts/validate-profile.py" not in metrics_workflow:
        fail("Profile metrics workflow must validate before publishing")
    if (ROOT / ".github" / "workflows" / "contribution-snake.yml").exists():
        fail("Legacy contribution-snake workflow must be removed")


def validate_no_dynamic_hardcoding() -> None:
    inspected_paths = [
        ROOT / "scripts" / "generate-profile-metrics.mjs",
        ROOT / "scripts" / "lib" / "profile-data.mjs",
        ROOT / ".github" / "workflows" / "profile-metrics.yml",
    ]
    content = "\n".join(path.read_text(encoding="utf-8") for path in inspected_paths)
    for name in allowlist_names():
        if name in content:
            fail(f"Featured repository name is hardcoded outside the allowlist: {name}")
    profile_data = (ROOT / "scripts" / "lib" / "profile-data.mjs").read_text(
        encoding="utf-8"
    )
    if "privacy:PUBLIC" not in profile_data:
        fail("GraphQL query must request only public repositories")
    if "restrictedContributionsCount" not in profile_data:
        fail("Contribution metrics must use GitHub's aggregate private count")
    private_query = re.search(
        r"const PRIVATE_LANGUAGE_QUERY = `(.*?)`;", profile_data, re.DOTALL
    )
    if not private_query:
        fail("Private aggregate query is missing")
    query = private_query.group(1)
    if "privacy:PRIVATE" not in query:
        fail("Private aggregate query must stay scoped to owned private repositories")
    for forbidden_field in ("description", "url", "pushedAt", "defaultBranchRef"):
        if forbidden_field in query:
            fail(f"Private aggregate query must not request {forbidden_field}")
    if re.search(r"nodes\{\s*name", query):
        fail("Private aggregate query must not request repository names")


def validate_required_files() -> None:
    required = (
        README,
        ALLOWLIST_SOURCE,
        ROOT / "scripts" / "lib" / "profile-data.mjs",
        ROOT / "scripts" / "lib" / "design-tokens.mjs",
        ROOT / "scripts" / "lib" / "horizon-primitives.mjs",
        ROOT / "scripts" / "lib" / "render-assets.mjs",
        ROOT / "scripts" / "generate-profile-metrics.mjs",
        ROOT / "scripts" / "validate-profile.py",
        ROOT / "tests" / "profile-data.test.mjs",
        ROOT / "docs" / "horizon-quiet-infinity.md",
        ROOT / "package.json",
    )
    for theme in ("dark", "light"):
        for variant in ("desktop", "mobile"):
            for asset in ("hero", "telemetry", "chronicle", "signature"):
                required += (ASSETS / f"horizon-{asset}-{variant}-{theme}.svg",)
    missing = [str(path.relative_to(ROOT)) for path in required if not path.is_file()]
    if missing:
        fail(f"Missing required profile files: {missing}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate HORIZON profile assets and README")
    parser.add_argument(
        "--generated-dir",
        type=pathlib.Path,
        help="Optional directory containing freshly generated SVG previews",
    )
    arguments = parser.parse_args()

    validate_required_files()
    validate_readme()
    validate_workflows()
    validate_no_dynamic_hardcoding()

    svg_paths = sorted(ASSETS.rglob("*.svg"))
    if arguments.generated_dir:
        generated_dir = arguments.generated_dir.resolve()
        generated_paths = sorted(generated_dir.rglob("*.svg"))
        if len(generated_paths) < 16:
            fail(f"Expected 16 generated SVGs in {generated_dir}, found {len(generated_paths)}")
        svg_paths.extend(generated_paths)

    for path in svg_paths:
        validate_svg(path)

    print(
        f"Validated README, workflows, allowlist rules, and {len(svg_paths)} accessible SVG assets."
    )
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (AssertionError, ET.ParseError) as error:
        print(f"Validation failed: {error}", file=sys.stderr)
        raise SystemExit(1) from error
