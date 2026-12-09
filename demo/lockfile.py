"""Lockfile parsing and immutable dependency version resolution."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from .receipts import compute_text_sha256


@dataclass(frozen=True)
class PinnedPackage:
    """Immutable dependency identity resolved from a project lockfile."""

    name: str
    version: str
    tag: str
    repo: str
    commit: str
    file_digests: dict[str, str]


@dataclass(frozen=True)
class Lockfile:
    """Parsed dependency lockfile."""

    lockfile_version: str
    project: str
    packages: dict[str, PinnedPackage]


def load_lockfile(path: Path) -> Lockfile:
    """Load and validate a project lockfile JSON file."""
    data = json.loads(path.read_text(encoding="utf-8"))
    packages: dict[str, PinnedPackage] = {}
    for pkg_name, entry in data["packages"].items():
        packages[pkg_name] = PinnedPackage(
            name=pkg_name,
            version=str(entry["version"]),
            tag=str(entry["tag"]),
            repo=str(entry["repo"]),
            commit=str(entry["commit"]),
            file_digests={k: str(v) for k, v in entry["files"].items()},
        )
    return Lockfile(
        lockfile_version=str(data["lockfile_version"]),
        project=str(data["project"]),
        packages=packages,
    )


def resolve_pinned_package(lockfile: Lockfile, package_name: str) -> PinnedPackage:
    """Resolve the pinned version and immutable commit for a package."""
    if package_name not in lockfile.packages:
        raise KeyError(f"Package {package_name!r} is not pinned in lockfile")
    return lockfile.packages[package_name]


def verify_pinned_file_digest(
    pinned: PinnedPackage,
    relative_path: str,
    normalized_text: str,
) -> bool:
    """Verify that a source/doc file matches the immutable SHA-256 recorded in the lockfile."""
    expected = pinned.file_digests.get(relative_path)
    if expected is None:
        return False
    return compute_text_sha256(normalized_text) == expected
