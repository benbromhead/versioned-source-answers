"""Fixture corpus loading and arm-specific source selection.

This module intentionally reads only the input manifest, lockfile, and package
files. Gold labels live in fixtures/gold.json and are never loaded here.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from .lockfile import Lockfile, load_lockfile, resolve_pinned_package, verify_pinned_file_digest
from .receipts import compute_text_sha256, normalize_text

ARMS = ("docs-only", "code-only", "pinned-docs-and-source")


@dataclass(frozen=True)
class SourceDocument:
    """Normalized source or documentation file with immutable version metadata."""

    source_id: str
    package: str
    version: str
    tag: str
    repo: str
    commit: str
    path: str
    source_kind: str
    relative_file: str
    sha256: str
    is_latest: bool
    text: str


@dataclass(frozen=True)
class TaskCase:
    """Single unlabelled input case passed to an arm."""

    case_id: str
    package: str
    category: str
    question: str


@dataclass(frozen=True)
class InputManifest:
    """Unlabelled benchmark inputs: lockfile, source catalog, and questions."""

    fixture_id: str
    description: str
    text_normalization: str
    lockfile: Lockfile
    documents: dict[str, SourceDocument]
    cases: tuple[TaskCase, ...]


def default_fixtures_dir() -> Path:
    """Locate the repository fixtures/ directory (editable or non-editable install)."""
    pkg_adjacent = Path(__file__).resolve().parent.parent / "fixtures"
    if pkg_adjacent.is_dir():
        return pkg_adjacent
    cwd_fixtures = Path.cwd() / "fixtures"
    if cwd_fixtures.is_dir():
        return cwd_fixtures
    raise FileNotFoundError(
        f"Could not locate fixtures/ directory at {pkg_adjacent} or {cwd_fixtures}"
    )


def load_input_manifest(fixtures_dir: Path | None = None) -> InputManifest:
    """Load the unlabelled input manifest and verify all fixture file SHA-256 digests."""
    base = fixtures_dir if fixtures_dir is not None else default_fixtures_dir()
    manifest_data = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    lockfile = load_lockfile(base / manifest_data["lockfile_path"])

    documents: dict[str, SourceDocument] = {}
    for item in manifest_data["catalog"]:
        file_path = base / item["relative_file"]
        normalized = normalize_text(file_path.read_text(encoding="utf-8"))
        actual_sha = compute_text_sha256(normalized)
        expected_sha = str(item["sha256"])
        if actual_sha != expected_sha:
            raise ValueError(
                f"Digest mismatch for {item['source_id']}: "
                f"expected {expected_sha}, got {actual_sha}"
            )

        if item["package"] in lockfile.packages:
            pinned = lockfile.packages[item["package"]]
            if (
                pinned.version == item["version"]
                and pinned.commit == item["commit"]
                and not verify_pinned_file_digest(pinned, item["path"], normalized)
            ):
                raise ValueError(
                    f"Lockfile digest mismatch for pinned file {item['source_id']}"
                )

        doc = SourceDocument(
            source_id=str(item["source_id"]),
            package=str(item["package"]),
            version=str(item["version"]),
            tag=str(item["tag"]),
            repo=str(item["repo"]),
            commit=str(item["commit"]),
            path=str(item["path"]),
            source_kind=str(item["source_kind"]),
            relative_file=str(item["relative_file"]),
            sha256=actual_sha,
            is_latest=bool(item["is_latest"]),
            text=normalized,
        )
        documents[doc.source_id] = doc

    cases = tuple(
        TaskCase(
            case_id=str(c["case_id"]),
            package=str(c["package"]),
            category=str(c["category"]),
            question=str(c["question"]),
        )
        for c in manifest_data["cases"]
    )

    return InputManifest(
        fixture_id=str(manifest_data["fixture_id"]),
        description=str(manifest_data["description"]),
        text_normalization=str(manifest_data["text_normalization"]),
        lockfile=lockfile,
        documents=documents,
        cases=cases,
    )


def select_arm_sources(
    manifest: InputManifest,
    package: str,
    arm: str,
) -> list[SourceDocument]:
    """Select the exact source documents visible to an arm for a given package.

    - docs-only: unpinned latest docs for the package (ignores lockfile).
    - code-only: resolves lockfile first, returns only pinned source files.
    - pinned-docs-and-source: resolves lockfile first, returns pinned source + docs.
    """
    if arm not in ARMS:
        raise ValueError(f"Unknown arm {arm!r}; expected one of {ARMS}")

    if arm == "docs-only":
        return sorted(
            [
                doc
                for doc in manifest.documents.values()
                if doc.package == package
                and doc.source_kind == "docs"
                and doc.is_latest
            ],
            key=lambda d: d.source_id,
        )

    pinned = resolve_pinned_package(manifest.lockfile, package)
    pinned_docs = [
        doc
        for doc in manifest.documents.values()
        if doc.package == pinned.name
        and doc.version == pinned.version
        and doc.commit == pinned.commit
    ]

    if arm == "code-only":
        return sorted(
            [doc for doc in pinned_docs if doc.source_kind == "source"],
            key=lambda d: d.source_id,
        )

    # pinned-docs-and-source: list source before docs deterministically
    return sorted(
        pinned_docs,
        key=lambda d: (0 if d.source_kind == "source" else 1, d.source_id),
    )
