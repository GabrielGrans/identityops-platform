import unittest
from unittest.mock import patch
import risk

class RiskTest(unittest.TestCase):
    def test_counts(self):
        data=dict(users=[dict(id="user_private",enabled=False),dict(id="u2",enabled=None),
                         dict(id="u3",enabled=True)],pairs=[("user_private","g1"),("user_private","g2")],
                  skipped=1,added=[],removed=[],comparable=False)
        self.assertEqual(risk.indicators(data),[1,1,1,None,None,1])
        data.update(skipped=0,comparable=True,added=[("u3","g1")])
        self.assertEqual(risk.indicators(data),[1,1,0,1,0,1])

    @patch("risk.subprocess.run")
    def test_priority(self,run):
        run.return_value.stdout=b"5"
        self.assertIsNone(risk.suggest([1,0,0,None,None,3])["choice"])
        run.return_value.stdout=b"0"
        self.assertEqual(risk.suggest([1,0,0,None,None,3])["choice"],0)
        self.assertNotIn("user_private",str(run.call_args))
        self.assertNotIn("None",str(run.call_args))

    @patch("risk.subprocess.run")
    def test_empty(self,run):
        self.assertEqual(risk.suggest([0,0,0,None,None,0])["mode"],"empty")
        run.assert_not_called()

if __name__=="__main__":
    unittest.main()
