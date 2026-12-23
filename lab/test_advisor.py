import unittest
from advisor import recommend


class ReviewTests(unittest.TestCase):
    def test_policy(self):
        for days in (0, 90, 365):
            self.assertEqual(recommend(False, [], days)["action"], "Revogar")
            self.assertEqual(recommend(True, ["SOD-01"], days)["action"], "Revogar")

    def test_inactivity_overrides_prediction(self):
        result = recommend(True, [], 180)
        self.assertEqual(result["prediction"], "Revogar")
        self.assertEqual(result["action"], "Revisar")
        self.assertEqual(recommend(True, [], 90)["action"], "Revisar")

    def test_recent(self):
        result = recommend(True, [], 3)
        self.assertEqual(result["action"], "Manter")
        self.assertEqual(sum(result["votes"].values()), 3)
