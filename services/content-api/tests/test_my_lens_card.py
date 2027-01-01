"""DB 연결 없이 관리자 저장 JSON과 공개용 응답을 대조한다."""
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    with patch.dict("sys.modules", {"db": MagicMock()}):
        spec.loader.exec_module(module)
    return module


class CardTest(unittest.TestCase):
    def test_saved_choice(self):
        admin = load(ROOT / "admin_posts_repo.py")
        repo = load(ROOT / "cms_posts_repo.py")
        readers = [load(ROOT / "cms_posts_shaping.py"),
                   load(ROOT.parent / "user-api/services/content/cms_posts_shaping.py")]
        for choice in ("fx-jpy", "basket-fruit", "none", "unknown", None):
            body = {"category": "국제"}
            if choice is not None:
                body["my_lens_card"] = choice
            row = {"id": 1, "admin_channel": "lens", "admin_post_id": "demo",
                   "slug": "demo", "status": "draft"}
            cursor = admin.get_cursor.return_value.__enter__.return_value
            cursor.fetchone.return_value = row
            with patch.object(admin, "_write_channel_content"), patch.object(admin, "get"):
                admin.update("demo", {"channels": ["lens"], "body_inline": body})
            args = cursor.execute.call_args_list[-2].args[1]
            row["admin_extra"] = json.loads(args[-2])
            self.assertEqual(admin._to_dict(row)["body_inline"], body)
            public = {"slug": "demo", "body_inline": {}}
            repo._apply_admin_extra(public, row["admin_extra"])
            for reader in readers:
                result = reader.shape_lens(public)
                if choice is None:
                    self.assertNotIn("my_lens_card", result)
                else:
                    self.assertEqual(result["my_lens_card"], "none" if choice == "unknown" else choice)
