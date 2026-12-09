"""Tests for lockfile version pinning and arm-specific source selection."""

from __future__ import annotations

import pytest

from demo.corpus import load_input_manifest, select_arm_sources
from demo.lockfile import resolve_pinned_package, verify_pinned_file_digest


def test_lockfile_pins_v1_releases_while_catalog_contains_v2() -> None:
    manifest = load_input_manifest()
    ledgerkit_pin = resolve_pinned_package(manifest.lockfile, "ledgerkit")
    retry_pin = resolve_pinned_package(manifest.lockfile, "retrypolicy")

    assert ledgerkit_pin.version == "1.4.0"
    assert ledgerkit_pin.tag == "v1.4.0"
    assert retry_pin.version == "1.2.0"
    assert retry_pin.tag == "v1.2.0"

    # Verify pinned files match lockfile digests
    src_doc = manifest.documents["ledgerkit@v1.4.0:src/ledgerkit/exporter.py"]
    assert verify_pinned_file_digest(ledgerkit_pin, src_doc.path, src_doc.text)
    assert not verify_pinned_file_digest(ledgerkit_pin, src_doc.path, src_doc.text + " ")

    with pytest.raises(KeyError):
        resolve_pinned_package(manifest.lockfile, "unknown-pkg")


def test_arm_source_selection_respects_lockfile_pinning() -> None:
    manifest = load_input_manifest()

    docs_only = select_arm_sources(manifest, "ledgerkit", "docs-only")
    assert len(docs_only) == 1
    assert docs_only[0].version == "2.0.0"
    assert docs_only[0].source_kind == "docs"

    code_only = select_arm_sources(manifest, "ledgerkit", "code-only")
    assert len(code_only) == 1
    assert code_only[0].version == "1.4.0"
    assert code_only[0].source_kind == "source"

    paired = select_arm_sources(manifest, "ledgerkit", "pinned-docs-and-source")
    assert [d.source_kind for d in paired] == ["source", "docs"]
    assert all(d.version == "1.4.0" for d in paired)
    assert sum(len(d.text) for d in code_only) < sum(len(d.text) for d in paired)
