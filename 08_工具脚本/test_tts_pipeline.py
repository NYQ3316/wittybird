import unittest
from tts_pipeline import validate


class ValidateTests(unittest.TestCase):
    def test_coverage(self):
        a = dict(ids=['1'], action='create', candidates=[])
        validate({'1','2'}, {'2'}, [a], {'2'})
        for queue in ([], [a,a], [dict(a,action='bad')], [dict(a,action='review')],
                      [dict(a,candidates=['V000001'])], [a,dict(a,ids=['2'])]):
            with self.subTest(queue=queue), self.assertRaises(ValueError):
                validate({'1','2'}, {'2'}, queue, {})
    def test_incremental(self):
        import json, tempfile, csv
        from pathlib import Path
        from unittest.mock import patch
        import tts_pipeline as p, tts_review as r, tts_voices as v
        from tts_bank import ROOT
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            source, log = root/'sample.csv', root/'events.jsonl'
            trace = ROOT.parent/'output/题音对齐_飞书r4214_20261222/语音追溯.json'
            if not trace.exists():
                self.skipTest('本地追溯资料不可用')
            bank = json.loads((ROOT/p.BANK).read_bytes())['questions']
            mapped = {i for _,ids in json.loads(trace.read_bytes()).values() for i in ids}
            q = next(q for q in bank if str(q['id']) not in mapped)
            i = str(q['id'])
            def sample(text):
                with source.open('w',encoding='utf8',newline='') as f:
                    w = csv.writer(f)
                    w.writerow(['线上id','原题目','朗读转译文本','语气配置'])
                    w.writerow([i,q['stem'],text,'teacher_question'])
            log.touch()
            with patch.object(p,'LOG',log), patch.object(r,'LOG',log), patch.object(v,'LOG',log):
                def run():
                    return p.run(root,source,trace,offline=True)
                sample('测试甲？')
                self.assertEqual(run()['stats']['入队'],1)
                sample('测试乙？')
                result = run()
                self.assertEqual(result['recomputed'],1)
                fp = r.fingerprint(q,[(v.norm(q['stem']),'测试乙？','teacher_question')])
                r.append(log,i,fp,'hold','暂缓')
                held = run()
                self.assertEqual(held['stats']['入队'],0)
                self.assertEqual(json.loads((root/held['report']).read_bytes())['decisions'][i]['state'],'hold')
                r.append(log,i,fp,'undo','撤销')
                result = run()
                self.assertEqual(result['stats']['入队'],1)
                self.assertEqual(result['recomputed'],0)
                with self.assertRaises(FileNotFoundError):
                    p.run(root,source,root/'missing.json',offline=True)
                self.assertEqual(json.loads((root/'latest.json').read_bytes()),result)


if __name__ == '__main__':
    unittest.main()
