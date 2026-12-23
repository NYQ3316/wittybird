"""仅对临时副本演练，禁止改写正式 CSV。"""
import tempfile
from pathlib import Path
from tts_fix import SOURCE, RULES, TEXT, diff, grouped, propose, execute, save, read


def test_examples():
    assert diff({'1':['甲','乙']},{'1':['乙','甲']})=={}
    assert diff({'1':['甲','甲']},{'1':['甲']})
    assert propose('小有几画？','小有几画？')[1]=='<strong>小</strong>[breath]<strong>有几画</strong>？'
    assert propose('小有几画？','木有几画？')[1] is None
    assert propose('□□□□，一共几个□？','□□□□')[1]=='一共<strong>几个方形</strong>？'
    assert not propose('△○□○△，左右两个○中间是什么图形？','位置题')
    assert propose('千门万户曈曈日的下一句是什么？','千门万户曈曈日的下一句是什么？')[1]=='千门万户曈曈日，<strong>下一句是什么</strong>？'


def rehearsal():
    with tempfile.TemporaryDirectory() as tmp:
        source=Path(tmp)/SOURCE.name
        base=source.parent/'batch'
        for name in ('sample_check.json','题库转译抽检样表_v6.xlsx'):
            save(source.parent/name,(SOURCE.parent/name).read_bytes())
        raw=SOURCE.read_bytes()
        good='十分之七[breath]和三分之二相比，<strong>较大的分数是</strong>？'.encode()
        bad=good.replace(b'[breath]',b'')
        assert raw.count(good)==1
        before=raw.replace(good,bad)
        save(source,before)
        token=execute(source,base,'preview',RULES[1],None)
        execute(source,base,'apply',None,token)
        assert set(diff(grouped(before),grouped(source.read_bytes())))=={'502007035'}
        assert good in source.read_bytes()
        execute(source,base,'undo',None,token)
        assert source.read_bytes()==before and SOURCE.read_bytes()==raw
        print('单题差异与字节回滚通过')


if __name__=='__main__':
    test_examples()
    rehearsal()
