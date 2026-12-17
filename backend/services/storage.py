"""
Storage Service Abstraction Layer.
Supports:
- LocalMediaStorageService (local disk development fallback / Render Persistent Disk)
- SupabaseStorageService (primary cloud persistence via Supabase Storage REST API)
- S3CloudFrontStorageService (retained for future AWS S3 / CloudFront integration)
"""
import json
import mimetypes
import os
import uuid
from abc import ABC, abstractmethod
from pathlib import Path
from urllib.parse import quote, urlparse

import urllib3
from django.conf import settings


class StorageValidationError(ValueError):
    """Raised when an uploaded file violates allowed extension, MIME, or size limits."""


class StorageBackendError(RuntimeError):
    """Raised when an upstream cloud storage API operation fails."""


ALLOWED_EXTENSIONS_BY_FOLDER = {
    "thumbnails": {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"},
    "platform": {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".ico"},
    "avatars": {".jpg", ".jpeg", ".png", ".webp"},
    "previews": {".mp4", ".webm", ".mov", ".m4v"},
    "videos": {".mp4", ".webm", ".mov", ".m4v"},
    "resources": {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".zip", ".ppt", ".pptx"},
    "assignments": {".pdf", ".doc", ".docx", ".txt", ".zip", ".png", ".jpg", ".jpeg"},
    "certificates": {".pdf"},
    "uploads": {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".zip", ".jpg", ".jpeg", ".png", ".webp", ".svg", ".mp4", ".webm", ".mov"},
}

PUBLIC_BUCKETS = {
    "course-thumbnails",
    "course-previews",
    "platform-assets",
}


def validate_media_payload(filename: str, content_type: str = "", file_size: int = 0, folder: str = "uploads") -> str:
    ext = os.path.splitext(filename or "")[1].lower()
    allowed = ALLOWED_EXTENSIONS_BY_FOLDER.get(folder, ALLOWED_EXTENSIONS_BY_FOLDER["uploads"])
    if not ext or ext not in allowed:
        raise StorageValidationError(
            f"Unsupported file type '{ext or 'unknown'}' for {folder}. Allowed: {', '.join(sorted(allowed))}."
        )

    max_mb = int(getattr(settings, "SUPABASE_MAX_UPLOAD_MB", 50))
    max_bytes = max_mb * 1024 * 1024
    if file_size and file_size > max_bytes:
        raise StorageValidationError(
            f"File size ({file_size / (1024 * 1024):.1f} MB) exceeds the {max_mb} MB upload limit."
        )

    guessed = content_type or mimetypes.guess_type(filename)[0] or "application/octet-stream"
    return guessed


class BaseStorageService(ABC):
    @abstractmethod
    def save_file(self, file_obj, folder: str = "uploads") -> dict:
        raise NotImplementedError

    def save_bytes(self, data: bytes, filename: str, folder: str = "uploads", content_type: str = "") -> dict:
        raise NotImplementedError

    @abstractmethod
    def delete_file(self, file_url: str) -> bool:
        raise NotImplementedError

    def resolve_access_url(self, file_url: str, expires_in: int | None = None) -> str:
        """Return a client-accessible URL (signed when stored in private cloud buckets)."""
        return file_url

    def create_signed_upload_url(self, filename: str, folder: str = "uploads", content_type: str = "", file_size: int = 0) -> dict:
        """Return direct upload details when supported, or signal backend fallback."""
        validate_media_payload(filename, content_type, file_size, folder)
        return {"is_direct": False}

    def check_health(self) -> dict:
        return {"status": "ok", "provider": getattr(settings, "STORAGE_PROVIDER", "local")}


class LocalMediaStorageService(BaseStorageService):
    def save_file(self, file_obj, folder: str = "uploads") -> dict:
        file_size = getattr(file_obj, "size", 0) or 0
        validate_media_payload(file_obj.name, getattr(file_obj, "content_type", ""), file_size, folder)
        target_dir = Path(settings.MEDIA_ROOT) / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        ext = os.path.splitext(file_obj.name)[1].lower()
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        dest = target_dir / safe_name
        with open(dest, "wb+") as out:
            for chunk in file_obj.chunks():
                out.write(chunk)
        rel_url = f"/media/{folder}/{safe_name}"
        return {
            "file_url": rel_url,
            "file_size": dest.stat().st_size,
            "filename": safe_name,
        }

    def save_bytes(self, data: bytes, filename: str, folder: str = "uploads", content_type: str = "") -> dict:
        validate_media_payload(filename, content_type, len(data), folder)
        target_dir = Path(settings.MEDIA_ROOT) / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        ext = os.path.splitext(filename)[1].lower()
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        dest = target_dir / safe_name
        dest.write_bytes(data)
        return {
            "file_url": f"/media/{folder}/{safe_name}",
            "file_size": len(data),
            "filename": safe_name,
        }

    def delete_file(self, file_url: str) -> bool:
        if not file_url or not file_url.startswith("/media/"):
            return False
        rel = file_url.replace("/media/", "", 1).lstrip("/")
        path = Path(settings.MEDIA_ROOT) / rel
        if path.exists() and path.is_file():
            path.unlink()
            return True
        return False

    def check_health(self) -> dict:
        try:
            root = Path(settings.MEDIA_ROOT)
            root.mkdir(parents=True, exist_ok=True)
            return {"status": "ok", "provider": "local"}
        except Exception:
            return {"status": "error", "provider": "local"}


class SupabaseStorageService(BaseStorageService):
    """Persistent cloud media storage via Supabase Storage REST API."""

    _http = urllib3.PoolManager(timeout=urllib3.Timeout(connect=5.0, read=60.0))

    def _config(self) -> tuple[str, str]:
        url = (getattr(settings, "SUPABASE_URL", "") or "").strip().rstrip("/")
        key = (getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "") or "").strip()
        if not url or not key:
            raise StorageBackendError(
                "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured when STORAGE_PROVIDER=supabase."
            )
        return url, key

    def _headers(self, key: str, extra: dict | None = None) -> dict:
        hdrs = {
            "Authorization": f"Bearer {key}",
            "apikey": key,
        }
        if extra:
            hdrs.update(extra)
        return hdrs

    def bucket_for_folder(self, folder: str) -> tuple[str, bool]:
        buckets = getattr(settings, "SUPABASE_BUCKETS", {})
        clean = (folder or "uploads").strip("/").lower()
        mapping = {
            "thumbnails": (buckets.get("thumbnails", "course-thumbnails"), True),
            "previews": (buckets.get("previews", "course-previews"), True),
            "platform": (buckets.get("platform", "platform-assets"), True),
            "videos": (buckets.get("videos", "course-videos"), False),
            "resources": (buckets.get("resources", "course-resources"), False),
            "uploads": (buckets.get("resources", "course-resources"), False),
            "assignments": (buckets.get("assignments", "assignment-submissions"), False),
            "avatars": (buckets.get("avatars", "profile-images"), False),
            "certificates": (buckets.get("certificates", "certificates"), False),
        }
        return mapping.get(clean, (buckets.get("resources", "course-resources"), False))

    def canonical_url(self, base_url: str, bucket: str, object_key: str, is_public: bool) -> str:
        if is_public:
            return f"{base_url}/storage/v1/object/public/{bucket}/{quote(object_key, safe='/')}"
        return f"supabase://{bucket}/{object_key}"

    def parse_reference(self, file_url: str) -> tuple[str, str, bool] | None:
        if not file_url:
            return None
        if file_url.startswith("supabase://"):
            rest = file_url[len("supabase://") :]
            parts = rest.split("/", 1)
            if len(parts) == 2 and parts[0] and parts[1]:
                bucket = parts[0]
                return bucket, parts[1], bucket in PUBLIC_BUCKETS
            return None
        if "/storage/v1/object/public/" in file_url:
            tail = file_url.split("/storage/v1/object/public/", 1)[1]
            parts = tail.split("/", 1)
            if len(parts) == 2:
                return parts[0], parts[1].split("?")[0], True
        if "/storage/v1/object/sign/" in file_url:
            tail = file_url.split("/storage/v1/object/sign/", 1)[1]
            parts = tail.split("/", 1)
            if len(parts) == 2:
                return parts[0], parts[1].split("?")[0], False
        return None

    def ensure_buckets(self) -> dict:
        base_url, key = self._config()
        resp = self._http.request("GET", f"{base_url}/storage/v1/bucket", headers=self._headers(key))
        if resp.status >= 400:
            raise StorageBackendError(f"Unable to list Supabase buckets (HTTP {resp.status}).")
        existing = {b.get("name") or b.get("id") for b in json.loads(resp.data.decode("utf-8"))}

        buckets = getattr(settings, "SUPABASE_BUCKETS", {})
        desired = [
            (buckets.get("thumbnails", "course-thumbnails"), True),
            (buckets.get("previews", "course-previews"), True),
            (buckets.get("platform", "platform-assets"), True),
            (buckets.get("videos", "course-videos"), False),
            (buckets.get("resources", "course-resources"), False),
            (buckets.get("assignments", "assignment-submissions"), False),
            (buckets.get("avatars", "profile-images"), False),
            (buckets.get("certificates", "certificates"), False),
        ]
        created = []
        for bname, is_pub in desired:
            if bname not in existing:
                r = self._http.request(
                    "POST",
                    f"{base_url}/storage/v1/bucket",
                    headers=self._headers(key, {"Content-Type": "application/json"}),
                    body=json.dumps({"id": bname, "name": bname, "public": is_pub}).encode("utf-8"),
                )
                if r.status >= 400:
                    raise StorageBackendError(f"Failed creating bucket '{bname}' (HTTP {r.status}).")
                created.append(bname)
        return {"existing": sorted(existing), "created": created}

    def save_bytes(
        self,
        data: bytes,
        filename: str,
        folder: str = "uploads",
        content_type: str = "",
        object_key_override: str = "",
    ) -> dict:
        mime = validate_media_payload(filename, content_type, len(data), folder)
        base_url, key = self._config()
        bucket, is_public = self.bucket_for_folder(folder)
        ext = os.path.splitext(filename)[1].lower()
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        object_key = object_key_override or f"{folder.strip('/')}/{safe_name}"

        upload_endpoint = f"{base_url}/storage/v1/object/{bucket}/{quote(object_key, safe='/')}"
        resp = self._http.request(
            "POST",
            upload_endpoint,
            headers=self._headers(key, {"Content-Type": mime, "x-upsert": "true"}),
            body=data,
        )
        if resp.status >= 400:
            raise StorageBackendError(f"Supabase upload failed (HTTP {resp.status}).")

        return {
            "file_url": self.canonical_url(base_url, bucket, object_key, is_public),
            "file_size": len(data),
            "filename": safe_name,
            "bucket": bucket,
            "object_key": object_key,
            "is_public": is_public,
        }

    def save_file(self, file_obj, folder: str = "uploads") -> dict:
        file_obj.seek(0)
        data = file_obj.read()
        return self.save_bytes(
            data=data,
            filename=file_obj.name,
            folder=folder,
            content_type=getattr(file_obj, "content_type", ""),
        )

    def create_signed_upload_url(self, filename: str, folder: str = "uploads", content_type: str = "", file_size: int = 0) -> dict:
        mime = validate_media_payload(filename, content_type, file_size, folder)
        base_url, key = self._config()
        bucket, is_public = self.bucket_for_folder(folder)
        ext = os.path.splitext(filename)[1].lower()
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        object_key = f"{folder.strip('/')}/{safe_name}"

        resp = self._http.request(
            "POST",
            f"{base_url}/storage/v1/object/upload/sign/{bucket}/{quote(object_key, safe='/')}",
            headers=self._headers(key, {"Content-Type": "application/json", "x-upsert": "true"}),
            body=b"{}",
        )
        if resp.status >= 400:
            raise StorageBackendError(f"Failed creating signed upload URL (HTTP {resp.status}).")
        payload = json.loads(resp.data.decode("utf-8"))
        signed_path = payload.get("url") or ""
        if signed_path.startswith("http"):
            upload_url = signed_path
        else:
            upload_url = f"{base_url}/storage/v1{signed_path}" if signed_path.startswith("/") else f"{base_url}/storage/v1/{signed_path}"

        return {
            "is_direct": True,
            "upload_url": upload_url,
            "token": payload.get("token", ""),
            "method": "PUT",
            "content_type": mime,
            "bucket": bucket,
            "object_key": object_key,
            "filename": safe_name,
            "file_url": self.canonical_url(base_url, bucket, object_key, is_public),
            "is_public": is_public,
        }

    def resolve_access_url(self, file_url: str, expires_in: int | None = None) -> str:
        parsed = self.parse_reference(file_url)
        if not parsed:
            return file_url
        bucket, object_key, is_public = parsed
        try:
            base_url, key = self._config()
        except StorageBackendError:
            return file_url

        if is_public:
            return f"{base_url}/storage/v1/object/public/{bucket}/{quote(object_key, safe='/')}"

        ttl = int(expires_in or getattr(settings, "SUPABASE_SIGNED_URL_EXPIRY", 3600))
        try:
            resp = self._http.request(
                "POST",
                f"{base_url}/storage/v1/object/sign/{bucket}/{quote(object_key, safe='/')}",
                headers=self._headers(key, {"Content-Type": "application/json"}),
                body=json.dumps({"expiresIn": ttl}).encode("utf-8"),
            )
            if resp.status >= 400:
                return file_url
            data = json.loads(resp.data.decode("utf-8"))
            signed = data.get("signedURL") or data.get("signedUrl") or ""
            if not signed:
                return file_url
            if signed.startswith("http"):
                return signed
            prefix = "/storage/v1" if not signed.startswith("/storage/v1") else ""
            return f"{base_url}{prefix}{signed}"
        except Exception:
            return file_url

    def delete_file(self, file_url: str) -> bool:
        parsed = self.parse_reference(file_url)
        if not parsed:
            return False
        bucket, object_key, _ = parsed
        base_url, key = self._config()
        resp = self._http.request(
            "DELETE",
            f"{base_url}/storage/v1/object/{bucket}",
            headers=self._headers(key, {"Content-Type": "application/json"}),
            body=json.dumps({"prefixes": [object_key]}).encode("utf-8"),
        )
        return resp.status < 400

    def check_health(self) -> dict:
        try:
            base_url, key = self._config()
        except StorageBackendError:
            return {"status": "unconfigured", "provider": "supabase"}
        try:
            resp = self._http.request(
                "GET",
                f"{base_url}/storage/v1/bucket",
                headers=self._headers(key),
                timeout=3.0,
            )
            if resp.status < 400:
                buckets = json.loads(resp.data.decode("utf-8"))
                return {"status": "ok", "provider": "supabase", "buckets": len(buckets)}
            return {"status": "error", "provider": "supabase"}
        except Exception:
            return {"status": "error", "provider": "supabase"}


class S3CloudFrontStorageService(BaseStorageService):
    """Retained AWS S3 / S3-compatible / CloudFront storage adapter."""

    def _client(self):
        import boto3

        bucket = getattr(settings, "AWS_STORAGE_BUCKET_NAME", "")
        if not bucket:
            raise StorageBackendError("AWS_STORAGE_BUCKET_NAME must be configured when STORAGE_PROVIDER=s3.")
        kwargs = {
            "region_name": getattr(settings, "AWS_S3_REGION_NAME", "us-east-1") or "us-east-1",
        }
        endpoint = getattr(settings, "AWS_S3_ENDPOINT_URL", "")
        if endpoint:
            kwargs["endpoint_url"] = endpoint
        if getattr(settings, "AWS_ACCESS_KEY_ID", "") and getattr(settings, "AWS_SECRET_ACCESS_KEY", ""):
            kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
            kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
        return boto3.client("s3", **kwargs), bucket

    def _extract_object_key(self, url_or_key: str) -> str | None:
        if not url_or_key:
            return None
        if url_or_key.startswith("media/"):
            return url_or_key
        if url_or_key.startswith("/media/"):
            return url_or_key.lstrip("/")
        parsed = urlparse(url_or_key)
        bucket = getattr(settings, "AWS_STORAGE_BUCKET_NAME", "")
        cdn = getattr(settings, "CLOUDFRONT_DOMAIN", "").replace("https://", "").replace("http://", "")
        endpoint_host = urlparse(getattr(settings, "AWS_S3_ENDPOINT_URL", "") or "").netloc
        host = parsed.netloc
        if bucket and (bucket in host or (cdn and cdn in host) or (endpoint_host and endpoint_host == host)):
            path = parsed.path.lstrip("/")
            if endpoint_host and endpoint_host == host and path.startswith(f"{bucket}/"):
                path = path[len(bucket) + 1 :]
            return path
        return None

    def save_file(self, file_obj, folder: str = "uploads") -> dict:
        mime = validate_media_payload(file_obj.name, getattr(file_obj, "content_type", ""), getattr(file_obj, "size", 0) or 0, folder)
        client, bucket = self._client()
        ext = os.path.splitext(file_obj.name)[1].lower()
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        object_key = f"media/{folder.strip('/')}/{safe_name}"

        file_obj.seek(0, os.SEEK_END)
        file_size = file_obj.tell()
        file_obj.seek(0)

        client.upload_fileobj(file_obj, bucket, object_key, ExtraArgs={"ContentType": mime})

        cdn_domain = getattr(settings, "CLOUDFRONT_DOMAIN", "")
        endpoint = getattr(settings, "AWS_S3_ENDPOINT_URL", "").strip().rstrip("/")
        if cdn_domain:
            prefix = cdn_domain if cdn_domain.startswith("http") else f"https://{cdn_domain}"
            file_url = f"{prefix.rstrip('/')}/{object_key}"
        elif endpoint:
            file_url = f"{endpoint}/{bucket}/{object_key}"
        else:
            region = getattr(settings, "AWS_S3_REGION_NAME", "us-east-1") or "us-east-1"
            file_url = f"https://{bucket}.s3.{region}.amazonaws.com/{object_key}"

        return {"file_url": file_url, "file_size": file_size, "filename": safe_name}

    def save_bytes(self, data: bytes, filename: str, folder: str = "uploads", content_type: str = "") -> dict:
        import io
        buf = io.BytesIO(data)
        buf.name = filename
        buf.content_type = content_type
        buf.size = len(data)
        return self.save_file(buf, folder=folder)

    def resolve_access_url(self, file_url: str, expires_in: int | None = None) -> str:
        if not file_url or not getattr(settings, "AWS_S3_PRESIGN_URLS", True):
            return file_url
        key = self._extract_object_key(file_url)
        if not key:
            return file_url
        try:
            client, bucket = self._client()
            ttl = expires_in or getattr(settings, "AWS_S3_PRESIGN_EXPIRY", 3600)
            return client.generate_presigned_url("get_object", Params={"Bucket": bucket, "Key": key}, ExpiresIn=ttl)
        except Exception:
            return file_url

    def delete_file(self, file_url: str) -> bool:
        if not file_url:
            return False
        client, bucket = self._client()
        key = self._extract_object_key(file_url) or urlparse(file_url).path.lstrip("/")
        if not key:
            return False
        client.delete_object(Bucket=bucket, Key=key)
        return True


def get_storage_service() -> BaseStorageService:
    provider = getattr(settings, "STORAGE_PROVIDER", "local").lower()
    if provider == "supabase":
        return SupabaseStorageService()
    if provider == "s3":
        return S3CloudFrontStorageService()
    return LocalMediaStorageService()
