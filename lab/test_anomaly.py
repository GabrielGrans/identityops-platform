import unittest
import anomaly
import agent_iam


class DetectorTests(unittest.TestCase):
    def test_coverage(self):
        report=anomaly.report()
        self.assertEqual(set(report["results"]),{row["id"] for row in agent_iam.CASES})
        self.assertEqual({k for k,v in report["results"].items() if v["flagged"]},{"REQ-0104","REQ-0105"})

    def test_unseen(self):
        r=anomaly.report(windows={"typical":(1,1,0),"new":(1,1,9)})
        self.assertFalse(r["results"]["typical"]["flagged"])
        self.assertTrue(r["results"]["new"]["flagged"])
        self.assertEqual(r["threshold"],anomaly.report()["threshold"])
