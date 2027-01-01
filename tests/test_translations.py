"""The setup screens and the card must be translated into the same languages."""

import ast
import json
import re
from pathlib import Path

import pytest

from custom_components.album_slideshow import config_flow

ROOT = Path(config_flow.__file__).parent
ENGLISH = json.loads((ROOT / "translations" / "en.json").read_text(encoding="utf-8"))
LANGUAGES = sorted(path.stem for path in (ROOT / "www" / "translations").glob("*.json"))


def _flat(node, prefix=""):
    if not isinstance(node, dict):
        return {prefix: node}
    return {k: v for key, value in node.items() for k, v in _flat(value, f"{prefix}/{key}").items()}


def _placeholders(text):
    return sorted(re.findall(r"\{[^}]*\}", text))


def test_strings_match_english():
    assert json.loads((ROOT / "strings.json").read_text(encoding="utf-8")) == ENGLISH


@pytest.mark.parametrize("language", LANGUAGES)
def test_setup_screens_are_fully_translated(language):
    path = ROOT / "translations" / f"{language}.json"
    english, translated = _flat(ENGLISH), _flat(json.loads(path.read_text(encoding="utf-8")))

    assert translated.keys() == english.keys()
    for key, text in translated.items():
        assert text.strip(), key
        assert _placeholders(text) == _placeholders(english[key]), key


def test_every_dropdown_choice_has_a_label():
    tree = ast.parse(Path(config_flow.__file__).read_text(encoding="utf-8"))
    choices = [
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.Call) and getattr(node.func, "id", None) == "_choice"
    ]
    assert choices

    for call in choices:
        key, options = call.args
        names = options.elts if isinstance(options, ast.List) else [options]
        values = [getattr(config_flow, name.id) for name in names]
        if not isinstance(options, ast.List):
            values = values[0]
        assert set(ENGLISH["selector"][key.value]["options"]) == set(values), key.value

    assert config_flow._ALL_ALBUMS in ENGLISH["selector"]["albums"]["options"]
    assert config_flow._ALL_PEOPLE in ENGLISH["selector"]["people"]["options"]
    assert config_flow._ALL_PETS in ENGLISH["selector"]["pets"]["options"]
