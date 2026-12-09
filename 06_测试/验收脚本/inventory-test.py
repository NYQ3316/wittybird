#!/usr/bin/env python3
"""资源盘点变更判定回归测试。"""
import importlib.util
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / '08_工具脚本' / 'generate-inventory.py'
SPEC = importlib.util.spec_from_file_location('inventory', SCRIPT)
INV = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(INV)


def show(revision):
    return subprocess.check_output(['git', 'show', f'{revision}:{INV.GAME_INDEX}'], cwd=ROOT).decode('utf-8')


class InventoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.old = show('a3925b5')
        cls.new = show('bcf482a')

    def test_real_metadata_change(self):
        self.assertTrue(INV.metadata_only_change(self.old, self.new))

    def test_code_and_other_style_changes_are_not_ignored(self):
        variants = [
            self.new.replace('this.tone(523, .18', 'this.tone(524, .18', 1),
            self.new.replace('Sfx.right();', 'Sfx.wrong();', 1),
            self.new.replace('#qStem{', '#qStem{opacity:0;', 1),
            self.new.replace('<style>', '<style>\n<style>', 1),
            self.new.replace("VERSION: '1.39',", "VERSION: getVersion(),", 1),
            self.new.replace("width:409.5px", "width:calc(var(--audio) * 1px)", 1),
        ]
        for variant in variants:
            with self.subTest(variant=variants.index(variant)):
                self.assertNotEqual(variant, self.new)
                self.assertFalse(INV.metadata_only_change(self.old, variant))

    def test_history_and_resource_scope(self):
        items = {
            'AUD-SFX-CORRECT': {'id': 'AUD-SFX-CORRECT', 'category': 'audio', 'path': '../index.html', 'status': '程序表现待抽离'},
            'ANIM-QUESTION-REVEAL': {'id': 'ANIM-QUESTION-REVEAL', 'category': 'motion', 'path': '../index.html', 'status': '程序表现待抽离'},
        }
        def fake_git(*args):
            if args[0] == 'diff':
                return (INV.GAME_INDEX + '\0').encode()
            return (self.old if args[1].startswith('parent:') else self.new).encode()
        with patch.object(INV, 'git', side_effect=fake_git):
            _, legacy = INV.node_changes('commit', 'parent', items, items, {k: v['status'] for k, v in items.items()})
            _, current = INV.node_changes('commit', 'parent', items, items, {k: v['status'] for k, v in items.items()}, granular=True)
        self.assertEqual(legacy['AUD-SFX-CORRECT'], '待确认')
        self.assertEqual(current['AUD-SFX-CORRECT'], '程序表现待抽离')
        self.assertEqual(current['ANIM-QUESTION-REVEAL'], '待确认')

    def test_resource_file_and_lake_code_changes(self):
        item = {'id': 'ICON-SUBJECT-CHINESE', 'category': 'icon', 'path': '../assets/ui/page-01/setup/subject-chinese.png', 'status': '已接入'}
        for path in ['03_代码/src/ui/lake-lobby.js', '03_代码/src/ui/lake-lobby.css', '03_代码/src/assets/ui/page-01/setup/subject-chinese.png']:
            with self.subTest(path=path), patch.object(INV, 'git', return_value=(path + '\0').encode()):
                _, status = INV.node_changes('commit', 'parent', {item['id']: item}, {item['id']: item}, {item['id']: '已接入'}, granular=True)
                self.assertEqual(status[item['id']], '待确认')

    def test_sfx_method_specific_and_shared_fallback(self):
        original = self.new
        right = original.replace("this.tone(523, .18, 0, 'triangle')", "this.tone(524, .18, 0, 'triangle')", 1)
        self.assertNotEqual(original, right)
        self.assertEqual(INV.sfx_method_changes(original, right), {'AUD-SFX-CORRECT'})
        wrong = right.replace("this.tone(125, .16, 0, 'triangle'", "this.tone(126, .16, 0, 'triangle'", 1)
        self.assertEqual(INV.sfx_method_changes(original, wrong), {'AUD-SFX-CORRECT', 'AUD-SFX-WRONG'})
        for changed in [original.replace('linearRampToValueAtTime(vol', 'linearRampToValueAtTime(vol * 2', 1),
                        original.replace('Sfx.right();', 'Sfx.wrong();', 1),
                        original.replace('  right() {', '  rightRemoved() {', 1),
                        right.replace('Sfx.right();', 'Sfx.wrong();', 1)]:
            self.assertIsNone(INV.sfx_method_changes(original, changed))

    def test_sfx_changes_only_target_its_node(self):
        items = {name: {'id': name, 'category': 'audio', 'path': '../index.html', 'status': '程序表现待抽离'}
                 for name in ('AUD-SFX-CORRECT', 'AUD-SFX-WRONG')}
        right = self.new.replace("this.tone(523, .18, 0, 'triangle')", "this.tone(524, .18, 0, 'triangle')", 1)
        def fake_git(*args):
            if args[0] == 'diff':
                return (INV.GAME_INDEX + '\0').encode()
            return (self.new if args[1].startswith('parent:') else right).encode()
        with patch.object(INV, 'git', side_effect=fake_git):
            _, states = INV.node_changes('commit', 'parent', items, items,
                                         {key: value['status'] for key, value in items.items()}, granular=True)
        self.assertEqual(states['AUD-SFX-CORRECT'], '待确认')
        self.assertEqual(states['AUD-SFX-WRONG'], '程序表现待抽离')

    def test_bird_sequence_and_frame_changes_are_tracked(self):
        item = {'id': 'ANIM-YELLOW-IDLE', 'category': 'animation', 'role': 'yellow', 'actionCode': 'G1',
                'path': '../assets/characters/naonao-sequences/idle-12/', 'status': '已接入'}
        for path in ['03_代码/src/ui/bird-sequences.js', '03_代码/src/assets/characters/naonao-sequences/idle-12/frame_0007.png']:
            with self.subTest(path=path), patch.object(INV, 'git', return_value=(path + '\0').encode()):
                _, status = INV.node_changes('commit', 'parent', {item['id']: item}, {item['id']: item}, {item['id']: '已接入'}, granular=True)
                self.assertEqual(status[item['id']], '待确认')

    def test_review_requires_parent_and_unchanged_definition(self):
        old = {'id': 'AUD-SFX-CORRECT', 'category': 'audio', 'path': '../index.html', 'status': '程序表现待抽离'}
        updated = {**old, 'reviewBase': 'parent'}
        with patch.object(INV, 'git', return_value=b''):
            _, effective = INV.node_changes('commit', 'parent', {old['id']: old}, {old['id']: updated}, {old['id']: '待确认'}, granular=True)
            self.assertEqual(effective[old['id']], '程序表现待抽离')
            updated['name'] = 'changed'
            _, effective = INV.node_changes('commit', 'parent', {old['id']: old}, {old['id']: updated}, {old['id']: '待确认'}, granular=True)
            self.assertEqual(effective[old['id']], '待确认')


if __name__ == '__main__':
    unittest.main()
