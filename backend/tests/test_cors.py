import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from app import main as app_module


class CorsMiddlewareTests(unittest.TestCase):
    allowed_origins = (
        "https://hyundai-ai-assistant-two.vercel.app",
        "https://hyundai-ai-assistant-2o814c3ty-assignment-2457.vercel.app",
    )

    @classmethod
    def setUpClass(cls) -> None:
        cls.original_engine = app_module.engine
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
        )
        app_module.engine = cls.engine
        cls.client = TestClient(app_module.app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client.__exit__(None, None, None)
        app_module.engine = cls.original_engine
        cls.engine.dispose()

    def test_allowed_origins_receive_credentials_and_preflight_headers(self) -> None:
        for origin in self.allowed_origins:
            with self.subTest(origin=origin):
                response = self.client.options(
                    "/api/auth/register",
                    headers={
                        "Origin": origin,
                        "Access-Control-Request-Method": "POST",
                        "Access-Control-Request-Headers": "content-type,authorization",
                    },
                )

                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers["access-control-allow-origin"], origin)
                self.assertEqual(response.headers["access-control-allow-credentials"], "true")
                self.assertIn("POST", response.headers["access-control-allow-methods"])
                allowed_headers = response.headers["access-control-allow-headers"].lower()
                self.assertIn("authorization", allowed_headers)
                self.assertIn("content-type", allowed_headers)

                health = self.client.get("/health", headers={"Origin": origin})
                self.assertEqual(health.status_code, 200)
                self.assertEqual(health.headers["access-control-allow-origin"], origin)

    def test_unlisted_origin_is_not_allowed(self) -> None:
        response = self.client.options(
            "/api/auth/register",
            headers={
                "Origin": "https://not-allowed.example",
                "Access-Control-Request-Method": "POST",
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertNotIn("access-control-allow-origin", response.headers)
