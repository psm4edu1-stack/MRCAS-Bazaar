"""Run with python -B docs/test_reconcile_catalogue.py. Uses only local files."""
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from reconcile_catalogue import DEMO, reconcile, stage


class TestCatalogue(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.work = Path(cls.temp.name)
        cls.rows, cls.overlay = reconcile(Path.home() / 'Downloads', cls.work)

    def test_sources(self):
        self.assertEqual(len(self.rows), 53)
        self.assertEqual(len(list(self.work.glob('originals-*/*'))), 57)
        self.assertEqual(sum(len(p['sourceImages']) for p in self.rows), 58)
        self.assertEqual(len(list(self.work.glob('webp/*.webp'))), 144)
        self.assertEqual(sum(len(p[1]) for p in json.loads((self.work / 'services.json').read_text())), 5)
        self.assertNotIn('[brand name]', json.dumps(self.rows).lower())
        for file in (self.work / 'webp').glob('*.webp'):
            with Image.open(file) as image:
                self.assertEqual(image.format, 'WEBP')
                self.assertFalse(image.getexif())
                image.load()

    def test_mapping_and_holds(self):
        base = json.loads((DEMO / 'catalogue.json').read_text(encoding='utf8'))
        self.assertEqual({p['id']: (p['price'], p['stockQty'], p['slug']) for p in base['products']},
                         {r['id']: (r['oldPrice'], r['stock'], r['slug']) for r in self.rows[:9]})
        self.assertEqual([r['documentPrice'] for r in self.rows[:9]], [100,110,80,300,220,None,None,150,250])
        self.assertEqual(sum(r['action'] == 'propose price change' for r in self.rows), 6)
        self.assertEqual([r['entry'] for r in self.rows if r['action']=='hold'],
                         ['2.7','2.11','2.12','2.13','2.14','2.15','2.16','2.29','2.33','2.43'])
        self.assertEqual(len(self.overlay['products']), 34)
        for product in self.overlay['products']:
            self.assertTrue(product['readOnly'])
            self.assertIsNone(product['stockQty'])
            self.assertGreater(product['price'], 0)
            self.assertIn(product['category'], {'Accessories', 'Home Decor', 'Others'})
            self.assertTrue(product['subcategory'])
            self.assertTrue(product['material'])
        first, second = self.rows[12:14]
        self.assertEqual(first['sourceImages'][0]['sha256'], second['sourceImages'][0]['sha256'])
        self.assertNotEqual(first['sourceImages'][0]['crop'], second['sourceImages'][0]['crop'])

    def test_transaction(self):
        self.assertEqual(stage(self.work, self.rows), 53)
        self.assertEqual(stage(self.work, self.rows, True), 53)
        self.assertEqual(stage(self.work, self.rows, True), 0)
        self.assertTrue(list(self.work.glob('before-*.sqlite')))
        invalid = [dict(r) for r in self.rows]
        invalid[0]['documentPrice'] = 999
        invalid[-1]['stock'] = 2
        with self.assertRaises(sqlite3.IntegrityError):
            stage(self.work, invalid, True)
        self.assertEqual(stage(self.work, self.rows), 0)
        invalid[-1].update(stock=None, slug=invalid[0]['slug'])
        with self.assertRaisesRegex(ValueError, 'conflicting candidate'):
            stage(self.work, invalid, True)
        self.assertEqual(stage(self.work, self.rows), 0)


if __name__ == '__main__':
    unittest.main()
