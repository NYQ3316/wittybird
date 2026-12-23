from tts_rules import check


def test_rules():
    cases = [
        ('R01','','<strong>甲</strong><strong>乙</strong>',False),
        ('R01','','<strong><strong>乙</strong></strong>',True),
        ('R01','','<strong></strong>',True),
        ('R02','','12[breath]34',True),
        ('R02','','甲[breath]12',False),
        ('R02','','[breath]甲',True),
        ('R03','“山”有几画？','<strong>山</strong>[breath]<strong>有几画</strong>？',False),
        ('R03','“山”有几画？','<strong>水</strong>[breath]<strong>有几画</strong>？',True),
        ('R04','','结果：★☆◆，请确认。',True),
        ('R04','△○□○△','两个圆圈中间是<strong>什么图形</strong>？',False),
        ('R05','','这里写着什么什么，请补充。',True),
        ('R05','','这里写着具体内容，请补充。',False),
        ('R06','国庆节升旗时，我们应该（）。','括号中应该<strong>填什么关联词</strong>？',True),
        ('R06','选关联词','填什么关联词？',False),
        ('R07','','甲'*40,True),
        ('R07','','甲'*20+'[breath]'+'乙'*20,False)]
    for code, stem, text, expected in cases:
        assert (code in check(stem,text)) == expected, (code,text)
    print(len(cases),'通过')


if __name__ == '__main__':
    test_rules()
