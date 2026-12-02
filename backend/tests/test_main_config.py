import json
from pathlib import Path

import main

REPO_ROOT = Path(__file__).resolve().parents[2]
RESEARCHERS_JSON = REPO_ROOT / "listic-database" / "listic personnes" / "listic_personnes.complete_structure.json"


def test_cors_defaults_to_local_frontend_only():
    assert main.parse_cors_origins(None) == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert "*" not in main.parse_cors_origins("")


def test_cors_env_value_is_split_and_trimmed():
    assert main.parse_cors_origins(" https://a.example , ,https://b.example ") == ["https://a.example", "https://b.example"]


def test_matchmaking_categories_exist_in_source_data():
    # B-01: the code once used "emerites" while the data key is "émérite", so that group never matched.
    root = json.loads(RESEARCHERS_JSON.read_text(encoding="utf-8"))
    root = root[0] if isinstance(root, list) else root
    stored = set(root["data"].keys())
    assert set(main.MATCHMAKING_CANDIDATE_CATEGORIES) <= stored


def test_unique_indexes_cover_upsert_and_lookup_keys():
    unique = {(c, tuple(k for k, _ in keys)) for c, keys, opts in main.INDEXES if opts.get("unique")}
    assert ("publications", ("halId_s",)) in unique
    assert ("researchers", ("_unique_id",)) in unique
