from tts_voices import allocate, plan


def test_registry():
    assert allocate({}, ['b','a']) == {'a':'V000001','b':'V000002'}
    assert allocate({'old':'V000004'},['new']) == {'old':'V000004','new':'V000005'}
    assert allocate({'gone':'V000001'},[]) == {'gone':'V000001'}
    for old in ({'a':'bad'}, {'a':'V000000'}, {'a':'V000001','b':'V000001'}):
        try:
            allocate(old,[])
        except ValueError:
            continue
        raise AssertionError('应拒绝非法编号')
    try:
        allocate({'a':'V999999'},['b'])
    except OverflowError:
        return
    raise AssertionError('编号溢出')


def test_plan():
    assert plan({3:('a',),1:('a',),2:('b',)}, {('a',):{10,11}}) == [
        dict(ids=[1,3],config=('a',),candidates=[10,11],action='review'),
        dict(ids=[2],config=('b',),candidates=[],action='create')]


if __name__ == '__main__':
    test_registry()
    test_plan()
