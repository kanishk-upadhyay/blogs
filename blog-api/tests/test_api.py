"""Unit tests for the Flask Blog API."""

import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import app as app_module  # noqa: E402
from database import db  # noqa: E402


class BlogApiTests(unittest.TestCase):
    def setUp(self):
        self.db_fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.environ["DATABASE_URL"] = f"sqlite:///{self.db_path}"
        os.environ["SECRET_KEY"] = "test-secret-key"
        self.app = app_module.create_app()
        self.app.config["TESTING"] = True
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.engine.dispose()
        os.close(self.db_fd)
        if os.path.exists(self.db_path):
            os.unlink(self.db_path)

    def test_health_and_cors(self):
        res = self.client.get("/api/health", headers={"Origin": "http://localhost:5173"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json(), {"status": "ok"})
        self.assertEqual(res.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173")
        self.assertEqual(res.headers.get("Access-Control-Allow-Credentials"), "true")

    def test_auth_and_post_crud_flow(self):
        # Register
        reg = self.client.post(
            "/api/auth/register",
            json={"username": "tester", "password": "securepassword123"},
        )
        self.assertEqual(reg.status_code, 201)

        # Create published post
        created = self.client.post(
            "/api/posts",
            json={
                "title": "Test Post",
                "slug": "test-post",
                "content": "# Hello",
                "excerpt": "Summary",
                "published": True,
            },
        )
        self.assertEqual(created.status_code, 201)
        post_id = created.get_json()["id"]

        # List posts
        listed = self.client.get("/api/posts")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.get_json()), 1)
        self.assertEqual(listed.get_json()[0]["slug"], "test-post")

        # Update post
        updated = self.client.put(f"/api/posts/{post_id}", json={"title": "Updated Post"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["title"], "Updated Post")

        # Delete post
        deleted = self.client.delete(f"/api/posts/{post_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(deleted.get_json(), {"deleted": True})


if __name__ == "__main__":
    unittest.main()
