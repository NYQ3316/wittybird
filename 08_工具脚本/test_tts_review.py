import os
import tempfile
import unittest
from tts_review import append, load, status


class AppendLoadTests(unittest.TestCase):
    def test_undo_restores_history_and_keeps_other_question(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, 'reviews.jsonl')
            qid, other, fp = '123456789', '987654321', 'a'*64
            append(path,qid,fp,'lock','锁定')
            append(path,other,'b'*64,'hold','暂缓')
            append(path,qid,'b'*64,'hold','暂缓')
            append(path,qid,'b'*64,'undo','撤销')
            self.assertEqual(status(load(path)[qid],fp),'lock')
            self.assertEqual(status(load(path)[qid],'b'*64),'stale')
            append(path,qid,fp,'undo','撤销')
            history = load(path)
            self.assertEqual([e['action'] for e in history[qid]],['lock','hold','undo','undo'])
            self.assertEqual(status(history[qid],fp),'open')
            self.assertEqual(len(history[other]),1)
            self.assertEqual(history[other][0]['action'],'hold')

    def test_undo_empty_history_raises(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):
                append(os.path.join(d,'reviews.jsonl'),'123456789','a'*64,'undo','撤销')

    def test_existing_lock_file_raises(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d,'reviews.jsonl')
            with open(path+'.lock','x'):
                pass
            with self.assertRaises(FileExistsError):
                append(path,'123456789','a'*64,'lock','锁定')


if __name__ == '__main__':
    unittest.main()
