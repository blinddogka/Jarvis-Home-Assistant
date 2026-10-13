"""Offline regressions: synthetic HA I/O, no network or credentials."""
from pathlib import Path
import sys
import unittest
root=Path(__file__).resolve().parent
result=unittest.TextTestRunner(verbosity=2).run(
    unittest.defaultTestLoader.discover(str(root/"tests"),pattern="test_*.py"))
sys.exit(0 if result.wasSuccessful() else 1)
