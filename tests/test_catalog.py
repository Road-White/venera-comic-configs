import datetime as dt
import pathlib
import unittest
from validate import render

TODAY = dt.date(2026, 12, 29)
FIXTURE = dict(key="fixture",name="Test fixture",version="1.0.0",
    fileName="fixture.js",url="https://example.org/fixture.js",
    rightsUrl="https://example.org/rights",status="active",lastReviewed=str(TODAY))


class CatalogTests(unittest.TestCase):
    def test_venera_array(self):
        result = render({"schemaVersion":1,"sources":[FIXTURE]},pathlib.Path("."),TODAY)
        self.assertEqual(set(result[0]), {"key","name","version","fileName","url"})

    def test_optional_description(self):
        source = dict(FIXTURE, description="输入编号 / exact number 123")
        self.assertEqual(render({"schemaVersion":1,"sources":[source]},pathlib.Path("."),TODAY)[0]["description"], source["description"])
        for bad in ("", "a"*301, "line\nline", 1):
            with self.assertRaises(ValueError):
                render({"schemaVersion":1,"sources":[dict(source,description=bad)]},pathlib.Path("."),TODAY)

    def test_duplicate_and_unsafe_path(self):
        for items in ([FIXTURE,FIXTURE],[dict(FIXTURE,fileName="../fixture.js")]):
            with self.assertRaises(ValueError):
                render({"schemaVersion":1,"sources":items},pathlib.Path("."),TODAY)

    def test_stale_and_disabled(self):
        old = dict(FIXTURE,lastReviewed="2025-01-01")
        with self.assertRaises(ValueError):
            render({"schemaVersion":1,"sources":[old]},pathlib.Path("."),TODAY)
        self.assertEqual(render({"schemaVersion":1,"sources":[dict(old,status="disabled")]},pathlib.Path("."),TODAY),[])
