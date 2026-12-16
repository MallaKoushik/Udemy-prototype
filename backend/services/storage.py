"""
Storage Service Abstraction Layer.
Supports LocalMediaStorageService (local disk or Render Persistent Disk)
and S3CloudFrontStorageService (AWS S3 / Cloudflare R2 + CloudFront CDN)
with presigned URL support for authorized course video and resource access.
"""
import mimetypes
import os
import uuid
from abc import ABC, abstractmethod
from pathlib import Path
from urllib.parse import urlparse
from django.conf import settings


class BaseStorageService(ABC):
    @abstractmethod
    def save_file(self, file_obj, folder: str = "uploads") -> dict:
        raise NotImplementedError

    @abstractmethod
    def delete_file(self, relative_url: str) -> bool:
        raise NotImplementedError

    def resolve_access_url(self, file_url: str, expires_in: int | None = None) -> str:
        """Return a client-accessible URL (presigned when using private cloud buckets)."""
        return file_url


class LocalMediaStorageService(BaseStorageService):
    def save_file(self, file_obj, folder: str = "uploads") -> dict:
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

    def delete_file(self, relative_url: str) -> bool:
        if not relative_url or not relative_url.startswith("/media/"):
            return False
        rel = relative_url.replace("/media/", "", 1).lstrip("/")
        path = Path(settings.MEDIA_ROOT) / rel
        if path.exists() and path.is_file():
            path.unlink()
            return True
        return False


class S3CloudFrontStorageService(BaseStorageService):
    """AWS S3 / S3-compatible / CloudFront persistent cloud media storage."""

    def _client(self):
        import boto3

        bucket = getattr(settings, "AWS_STORAGE_BUCKET_NAME", "")
        if not bucket:
            raise RuntimeError("AWS_STORAGE_BUCKET_NAME must be configured when STORAGE_PROVIDER=s3.")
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
        client, bucket = self._client()
        ext = os.path.splitext(file_obj.name)[1].lower()
        safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
        object_key = f"media/{folder.strip('/')}/{safe_name}"
        content_type = getattr(file_obj, "content_type", "") or mimetypes.guess_type(file_obj.name)[0] or "application/octet-stream"

        file_obj.seek(0, os.SEEK_END)
        file_size = file_obj.tell()
        file_obj.seek(0)

        client.upload_fileobj(
            file_obj,
            bucket,
            object_key,
            ExtraArgs={"ContentType": content_type},
        )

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

        return {
            "file_url": file_url,
            "file_size": file_size,
            "filename": safe_name,
        }

    def resolve_access_url(self, file_url: str, expires_in: int | None = None) -> str:
        if not file_url or not getattr(settings, "AWS_S3_PRESIGN_URLS", True):
            return file_url
        key = self._extract_object_key(file_url)
        if not key:
            return file_url
        try:
            client, bucket = self._client()
            ttl = expires_in or getattr(settings, "AWS_S3_PRESIGN_EXPIRY", 3600)
            return client.generate_presigned_url(
                "get_object",
                Params={"Bucket": bucket, "Key": key},
                ExpiresIn=ttl,
            )
        except Exception:
            return file_url

    def delete_file(self, relative_url: str) -> bool:
        if not relative_url:
            return False
        client, bucket = self._client()
        key = self._extract_object_key(relative_url) or urlparse(relative_url).path.lstrip("/")
        if not key:
            return False
        client.delete_object(Bucket=bucket, Key=key)
        return True


def get_storage_service() -> BaseStorageService:
    provider = getattr(settings, "STORAGE_PROVIDER", "local")
    if provider == "s3":
        return S3CloudFrontStorageService()
    return LocalMediaStorageService()
