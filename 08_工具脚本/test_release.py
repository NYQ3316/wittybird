import unittest
from unittest.mock import patch
import json
import release


def page(v, iframe=True, cache=None):
    frame = f'<iframe src="./ui/team-competition.html?v={cache or v}"></iframe>' if iframe else ''
    return f"VERSION: '{v}'," + frame


class ReleaseTests(unittest.TestCase):
    def test_version(self):
        old = page('1.165')
        for bad in [old,page('1.164'),page('1.166',False),page('1.166',True,'1.165')]:
            self.assertRaises(ValueError,release.check_version,old,bad,True)
        release.check_version(old,page('1.166'),True)
        release.check_version(old,old,False)

    def test_scope(self):
        release.scope({'a','b'},{'a','b'})
        for actual,allowed in [({'a','c'},{'a','b'}),(set(),{'a'}),({'a'},set()),(set(),set())]:
            self.assertRaises(ValueError,release.scope,actual,allowed)

    @patch('release.time.sleep')
    @patch('release.get')
    @patch('builtins.print')
    def test_verify(self,output,get,wait):
        sha='a'*40
        run=dict(head_sha=sha,head_branch='main',event='push',status='completed',conclusion='success',html_url='test')
        data=json.dumps({'workflow_runs':[run]})
        # 站点旧提交或旧版本都不能提前判成功。
        get.side_effect=[data,'b'*40,data,sha,page('1.164'),data,sha,page('1.165')]
        release.verify(sha,'1.165');self.assertEqual(wait.call_count,2)
        run['conclusion']='failure';get.side_effect=[json.dumps({'workflow_runs':[run]})]
        self.assertRaises(RuntimeError,release.verify,sha,'1.165')


if __name__=='__main__':
    unittest.main()
