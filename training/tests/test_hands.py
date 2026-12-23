import json
import zipfile

import numpy as np
import pytest

from hands import data, model
from hands.shape import LIMIT, curl, shape


@pytest.fixture
def some_hands() -> np.ndarray:
    return np.random.default_rng(3).random((40, 21, 2))


@pytest.mark.parametrize(
    "change",
    [
        np.array([[0.3, 0.0], [0.0, 0.3]]),  # smaller
        np.array([[-1.0, 0.0], [0.0, 1.0]]),  # the other hand
        np.array([[16 / 9, 0.0], [0.0, 1.0]]),  # a wider camera
        np.array([[0.6, -0.8], [0.8, 0.6]]),  # turned
    ],
)
def test_the_shape_does_not_depend_on_where_or_how_the_hand_is_seen(some_hands, change):
    np.testing.assert_allclose(shape(some_hands @ change + 5), shape(some_hands), atol=1e-6)


def test_a_hand_seen_from_its_edge_gives_numbers():
    edge = np.stack([np.linspace(0, 1, 21), np.full(21, 0.5)], axis=1)[None]
    assert np.isfinite(shape(edge)).all() and np.abs(shape(edge)).max() <= LIMIT


def test_the_usual_rule_puts_a_fist_above_an_open_hand():
    open_hand = np.zeros((1, 21, 2))
    open_hand[0, :, 1] = [0, *[1, 1.4, 1.7, 2] * 5]
    fist = open_hand.copy()
    fist[0, [8, 12, 16, 20], 1] = 0.7
    assert curl(fist)[0] > curl(open_hand)[0]


def test_what_is_saved_answers_the_same(some_hands, tmp_path):
    kind = np.arange(40) % 3
    small = model.train(np.tile(some_hands, (30, 1, 1)), np.tile(kind, 30))
    model.save(small, {"fist_at": 0.9}, tmp_path / "m.json")
    again = model.read(tmp_path / "m.json")
    np.testing.assert_allclose(
        model.predict(again, some_hands), model.predict(small, some_hands), atol=0.01
    )
    assert again["fist_at"] == 0.9


def test_only_points_gestures_and_an_anonymous_code_are_read(tmp_path):
    picture = {
        "user_id": "abcdef0123456789",
        "labels": ["fist", "no_gesture"],
        "hand_landmarks": [[[0.1, 0.2]] * 21, []],
        "meta": {"age": [30], "gender": ["x"], "race": ["y"]},
    }
    archive = tmp_path / "a.zip"
    with zipfile.ZipFile(archive, "w") as z:
        z.writestr("annotations/test/fist.json", json.dumps({"p": picture}))
        z.writestr("annotations/train/fist.json", json.dumps({"p": picture}))
    # The second hand has no points, so it does not count.
    assert data.extract(archive, "test", tmp_path / "hagrid_test.npz") == 1
    with np.load(tmp_path / "hagrid_test.npz") as z:
        assert set(z.files) == {"X", "y", "u"}
    _, kind, _, people = data.load(tmp_path, "test")
    assert kind.tolist() == [1] and people.tolist() == ["abcdef012345"]


def test_people_seen_in_training_are_taken_out(tmp_path):
    for split, people in (("train", ["a", "b"]), ("test", ["b", "c", "c"])):
        np.savez(tmp_path / f"hagrid_{split}.npz", u=np.array(people))
    test = np.array(["b", "c", "c"])
    assert data.strangers(tmp_path, test, "train").tolist() == [False, True, True]
