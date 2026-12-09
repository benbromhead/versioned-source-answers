"""Integrity tests verifying manifest/gold separation and exact fixture slices."""

from __future__ import annotations

import json

from demo.corpus import ARMS, default_fixtures_dir, load_input_manifest, select_arm_sources


def test_input_manifest_has_no_gold_label_fields() -> None:
    fixtures_dir = default_fixtures_dir()
    raw_manifest = json.loads((fixtures_dir / "manifest.json").read_text(encoding="utf-8"))
    forbidden_keys = {
        "expected_status",
        "expected_answer",
        "expected_version",
        "acceptable_evidence",
        "trap_version",
    }
    for case in raw_manifest["cases"]:
        assert forbidden_keys.isdisjoint(case.keys())


def test_replay_responses_match_arm_visible_sources_and_exact_slices() -> None:
    fixtures_dir = default_fixtures_dir()
    manifest = load_input_manifest(fixtures_dir)
    replay = json.loads((fixtures_dir / "replay_responses.json").read_text(encoding="utf-8"))
    assert replay["replay_label"] == "synthetic fixture replay"

    for arm in ARMS:
        for case in manifest.cases:
            visible = {
                doc.source_id: doc
                for doc in select_arm_sources(manifest, case.package, arm)
            }
            entry = replay["arms"][arm][case.case_id]
            if entry["status"] == "answered":
                source_id = entry["source_id"]
                assert source_id in visible
                doc = visible[source_id]
                start = entry["start"]
                end = entry["end"]
                assert 0 <= start < end <= len(doc.text)
                assert doc.text[start:end] == entry["quoted_text"]
            else:
                assert entry["source_id"] is None
                assert entry["start"] is None
                assert entry["end"] is None
                assert entry["quoted_text"] is None
