from datetime import datetime, timedelta, timezone
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import jwt
import pymupdf
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app import main as app_module
from app.database import Base, get_db
from app.models import User
from app.routers import documents as documents_router
from app.security import create_access_token


class DashboardStatsApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        os.environ["JWT_SECRET_KEY"] = "dashboard-stats-tests-secret-key-32-bytes"
        cls.temp_directory = tempfile.TemporaryDirectory(prefix="hyundai-dashboard-tests-")
        cls.temp_root = Path(cls.temp_directory.name)
        cls.database_path = cls.temp_root / "dashboard-test.sqlite3"
        cls.engine = create_engine(
            f"sqlite:///{cls.database_path}",
            connect_args={"check_same_thread": False},
        )
        cls.session_factory = sessionmaker(
            bind=cls.engine,
            autoflush=False,
            autocommit=False,
        )
        cls.original_engine = app_module.engine
        cls.original_upload_directory = documents_router.UPLOAD_DIRECTORY
        app_module.engine = cls.engine
        cls.app = app_module.app
        cls.original_overrides = cls.app.dependency_overrides.copy()

        def override_get_db():
            db = cls.session_factory()
            try:
                yield db
            finally:
                db.close()

        cls.app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(cls.app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client.__exit__(None, None, None)
        cls.app.dependency_overrides.clear()
        cls.app.dependency_overrides.update(cls.original_overrides)
        app_module.engine = cls.original_engine
        documents_router.UPLOAD_DIRECTORY = cls.original_upload_directory
        cls.engine.dispose()
        cls.temp_directory.cleanup()

    def setUp(self) -> None:
        Base.metadata.drop_all(bind=self.engine)
        Base.metadata.create_all(bind=self.engine)
        documents_router.UPLOAD_DIRECTORY = self.temp_root / self._testMethodName / "uploads"

    def create_user(self, email: str) -> str:
        with self.session_factory() as db:
            user = User(name="Test Driver", email=email, hashed_password="unused-test-hash")
            db.add(user)
            db.commit()
            user_id = user.id
        return create_access_token(user_id)

    @staticmethod
    def auth_headers(token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {token}"}

    @staticmethod
    def make_pdf(word_count: int = 0) -> bytes:
        pdf = pymupdf.open()
        words = ["Hyundai", "Creta", *(f"word{index}" for index in range(word_count))]
        if word_count == 0:
            pdf.new_page()
        else:
            for start in range(0, len(words), 40):
                page = pdf.new_page()
                page.insert_textbox(
                    pymupdf.Rect(45, 45, 550, 750),
                    " ".join(words[start : start + 40]),
                    fontsize=11,
                )
        content = pdf.tobytes()
        pdf.close()
        return content

    def upload_pdf(self, token: str, filename: str, word_count: int):
        return self.client.post(
            "/api/documents/upload",
            headers=self.auth_headers(token),
            files={
                "file": (
                    filename,
                    self.make_pdf(word_count),
                    "application/pdf",
                )
            },
        )

    def get_stats(self, token: str) -> dict[str, int]:
        response = self.client.get(
            "/api/dashboard/stats",
            headers=self.auth_headers(token),
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_empty_user_stats_authentication_and_swagger_schema(self) -> None:
        unauthenticated = self.client.get("/api/dashboard/stats")
        self.assertEqual(unauthenticated.status_code, 401)

        token = self.create_user("empty@example.test")
        self.assertEqual(
            self.get_stats(token),
            {
                "uploaded_brochures": 0,
                "processed_documents": 0,
                "extracted_chunks": 0,
            },
        )

        operation = self.client.get("/openapi.json").json()["paths"][
            "/api/dashboard/stats"
        ]["get"]
        self.assertTrue(operation["security"])

    def test_invalid_and_expired_tokens_return_unauthorized(self) -> None:
        token = self.create_user("token-check@example.com")
        user_id = jwt.decode(
            token,
            os.environ["JWT_SECRET_KEY"],
            algorithms=["HS256"],
        )["sub"]
        expired_token = jwt.encode(
            {
                "sub": user_id,
                "iat": datetime.now(timezone.utc) - timedelta(minutes=2),
                "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
            },
            os.environ["JWT_SECRET_KEY"],
            algorithm="HS256",
        )

        for invalid_token in ("not-a-jwt", expired_token):
            with self.subTest(token=invalid_token[:12]):
                response = self.client.get(
                    "/api/dashboard/stats",
                    headers=self.auth_headers(invalid_token),
                )
                self.assertEqual(response.status_code, 401)

    def test_database_failure_returns_safe_server_error(self) -> None:
        token = self.create_user("db-error@example.com")
        failure = OperationalError("SELECT count(*)", {}, RuntimeError("database unavailable"))

        with patch("app.routers.dashboard.Session.scalar", side_effect=failure):
            response = self.client.get(
                "/api/dashboard/stats",
                headers=self.auth_headers(token),
            )

        self.assertEqual(response.status_code, 500)
        self.assertEqual(
            response.json()["detail"],
            "Could not retrieve dashboard statistics.",
        )

    def test_real_pdf_upload_counts_and_delete_refresh(self) -> None:
        token = self.create_user("uploads@example.test")
        first = self.upload_pdf(token, "first.pdf", 8)
        self.assertEqual(first.status_code, 201, first.text)
        self.assertEqual(first.json()["processing_status"], "completed")
        self.assertEqual(first.json()["total_chunks"], 1)
        self.assertEqual(
            self.get_stats(token),
            {
                "uploaded_brochures": 1,
                "processed_documents": 1,
                "extracted_chunks": first.json()["total_chunks"],
            },
        )

        second = self.upload_pdf(token, "second.pdf", 700)
        third = self.upload_pdf(token, "third.pdf", 1200)
        self.assertEqual(second.status_code, 201, second.text)
        self.assertEqual(third.status_code, 201, third.text)
        self.assertEqual(second.json()["processing_status"], "completed")
        self.assertEqual(third.json()["processing_status"], "completed")
        self.assertEqual(second.json()["total_chunks"], 2)
        self.assertEqual(third.json()["total_chunks"], 3)

        expected_chunks = sum(
            response.json()["total_chunks"] for response in (first, second, third)
        )
        self.assertEqual(
            self.get_stats(token),
            {
                "uploaded_brochures": 3,
                "processed_documents": 3,
                "extracted_chunks": expected_chunks,
            },
        )

        deleted = self.client.delete(
            f"/api/documents/{second.json()['id']}",
            headers=self.auth_headers(token),
        )
        self.assertEqual(deleted.status_code, 204, deleted.text)
        self.assertEqual(
            self.get_stats(token),
            {
                "uploaded_brochures": 2,
                "processed_documents": 2,
                "extracted_chunks": first.json()["total_chunks"]
                + third.json()["total_chunks"],
            },
        )

    def test_document_without_extracted_text_is_not_processed(self) -> None:
        token = self.create_user("no-text@example.test")
        response = self.upload_pdf(token, "blank.pdf", 0)
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(response.json()["processing_status"], "no_text")
        self.assertEqual(
            self.get_stats(token),
            {
                "uploaded_brochures": 1,
                "processed_documents": 0,
                "extracted_chunks": 0,
            },
        )

    def test_statistics_are_isolated_between_users(self) -> None:
        first_user_token = self.create_user("first-user@example.test")
        second_user_token = self.create_user("second-user@example.test")
        upload = self.upload_pdf(first_user_token, "private.pdf", 20)
        self.assertEqual(upload.status_code, 201, upload.text)

        self.assertEqual(
            self.get_stats(first_user_token),
            {
                "uploaded_brochures": 1,
                "processed_documents": 1,
                "extracted_chunks": upload.json()["total_chunks"],
            },
        )
        self.assertEqual(
            self.get_stats(second_user_token),
            {
                "uploaded_brochures": 0,
                "processed_documents": 0,
                "extracted_chunks": 0,
            },
        )


if __name__ == "__main__":
    unittest.main()
