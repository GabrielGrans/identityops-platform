import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import lifecycle
import reviews


class LifecycleTests(unittest.TestCase):
    def test_snapshot_and_idempotency(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(reviews,'DB',Path(tmp)/'lab.db'):
            key=lifecycle.run('start',{'kind':'Leaver'})['selected']
            data=dict(id=key,choice='Aprovar',reason='Vínculo encerrado',access=['Admin'])
            with self.assertRaises(ValueError):
                lifecycle.run('decide',dict(data,reason=' '))
            decision=lifecycle.run('decide',data)['history'][0]['decision']
            self.assertEqual(decision['access'],[])
            self.assertEqual(decision['account'],'Desabilitada')
            with self.assertRaises(reviews.Conflict):
                lifecycle.run('decide',dict(data,choice='Recusar'))

    def test_deltas(self):
        for p in lifecycle.plans():
            self.assertEqual((set(p['before'])-set(p['remove']))|set(p['grant']),set(p['after']))
            self.assertEqual(set(p['keep']),set(p['before'])&set(p['after']))
            self.assertEqual(p['category'],p['agent']['expected'])
