import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import quote, unquote
import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

load_dotenv()


def _normalize_database_url(raw_url: str) -> str:
    """Percent-encode unencoded special characters in DB password so urlsplit/dj-database-url never fails."""
    if "://" not in raw_url:
        return raw_url
    scheme, rest = raw_url.split("://", 1)
    if "/" in rest:
        authority, tail = rest.split("/", 1)
        suffix = f"/{tail}"
    else:
        authority = rest
        suffix = ""
    if "@" not in authority:
        return raw_url
    creds, hostport = authority.rsplit("@", 1)
    if ":" in creds:
        user, password = creds.split(":", 1)
        encoded_user = quote(unquote(user), safe="")
        encoded_pw = quote(unquote(password), safe="")
        return f"{scheme}://{encoded_user}:{encoded_pw}@{hostport}{suffix}"
    return f"{scheme}://{quote(unquote(creds), safe='')}@{hostport}{suffix}"

BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = os.environ.get("DJANGO_DEBUG", "True").lower() in ("true", "1", "yes")
DEMO_MODE = os.environ.get("LMS_DEMO_MODE", "True").lower() in ("true", "1", "yes")

_DEV_SECRET_FALLBACK = "dev-only-enterprise-lms-prototype-secret-key-change-in-prod"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", _DEV_SECRET_FALLBACK if DEBUG else "")
if not DEBUG and (not SECRET_KEY or SECRET_KEY == _DEV_SECRET_FALLBACK):
    raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set to a strong secret when DJANGO_DEBUG is False.")

_raw_hosts = os.environ.get("DJANGO_ALLOWED_HOSTS", "")
ALLOWED_HOSTS = [h.strip() for h in _raw_hosts.split(",") if h.strip()]
_render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
if _render_host and _render_host not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_host)
if not ALLOWED_HOSTS:
    ALLOWED_HOSTS = ["*"] if DEBUG else ["localhost", "127.0.0.1"]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third party
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    "django_filters",
    # Local apps
    "users",
    "core",
    "courses",
    "assessments",
    "commerce",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "lms_backend.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "lms_backend.wsgi.application"

# Database: Supabase PostgreSQL via DATABASE_URL (required in production; explicit SQLite fallback in DEBUG only)
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
DB_CONNECT_TIMEOUT = int(os.environ.get("DB_CONNECT_TIMEOUT", "10"))
DB_CONN_MAX_AGE = int(os.environ.get("DB_CONN_MAX_AGE", "60"))

if DATABASE_URL:
    _normalized_db_url = _normalize_database_url(DATABASE_URL)
    _is_supabase_or_prod = (not DEBUG) or ("supabase" in DATABASE_URL.lower())
    _db_cfg = dj_database_url.parse(
        _normalized_db_url,
        conn_max_age=DB_CONN_MAX_AGE,
        conn_health_checks=True,
        ssl_require=_is_supabase_or_prod,
    )
    _db_options = dict(_db_cfg.get("OPTIONS") or {})
    _db_options.setdefault("connect_timeout", DB_CONNECT_TIMEOUT)
    if _is_supabase_or_prod:
        _db_options.setdefault("sslmode", "require")
    _db_cfg["OPTIONS"] = _db_options

    # Supavisor / PgBouncer compatibility (Session Pooler / Transaction Pooler)
    if (
        "pooler.supabase.com" in DATABASE_URL.lower()
        or ":6543/" in DATABASE_URL
        or os.environ.get("DB_DISABLE_SERVER_SIDE_CURSORS", "True").lower() in ("true", "1", "yes")
    ):
        _db_cfg["DISABLE_SERVER_SIDE_CURSORS"] = True
    if ":6543/" in DATABASE_URL:
        # Transaction mode does not support persistent connections across requests
        _db_cfg["CONN_MAX_AGE"] = 0

    DATABASES = {"default": _db_cfg}
elif os.environ.get("PG_DB"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("PG_DB", "postgres"),
            "USER": os.environ.get("PG_USER", "postgres"),
            "PASSWORD": os.environ.get("PG_PASSWORD", ""),
            "HOST": os.environ.get("PG_HOST", "127.0.0.1"),
            "PORT": os.environ.get("PG_PORT", "5432"),
            "CONN_MAX_AGE": DB_CONN_MAX_AGE,
            "CONN_HEALTH_CHECKS": True,
            "OPTIONS": {
                "connect_timeout": DB_CONNECT_TIMEOUT,
                **({"sslmode": "require"} if not DEBUG else {}),
            },
        }
    }
else:
    if not DEBUG:
        raise ImproperlyConfigured(
            "DATABASE_URL must be configured when DJANGO_DEBUG is False. SQLite fallback is prohibited in production."
        )
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_USER_MODEL = "users.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 6}},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.environ.get("LMS_MEDIA_ROOT", str(BASE_DIR / "media")))

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

_raw_cors = os.environ.get("DJANGO_CORS_ALLOWED_ORIGINS", "")
CORS_ALLOWED_ORIGINS = [o.strip().rstrip("/") for o in _raw_cors.split(",") if o.strip()]
_raw_csrf = os.environ.get("DJANGO_CSRF_TRUSTED_ORIGINS", "")
CSRF_TRUSTED_ORIGINS = [o.strip().rstrip("/") for o in _raw_csrf.split(",") if o.strip()]

if _render_host:
    _render_origin = f"https://{_render_host}"
    if _render_origin not in CORS_ALLOWED_ORIGINS:
        CORS_ALLOWED_ORIGINS.append(_render_origin)
    if _render_origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_render_origin)

_frontend_host = os.environ.get("RENDER_FRONTEND_HOST", "").strip()
if _frontend_host:
    _fe_origin = _frontend_host if _frontend_host.startswith("http") else f"https://{_frontend_host}"
    _fe_origin = _fe_origin.rstrip("/")
    if _fe_origin not in CORS_ALLOWED_ORIGINS:
        CORS_ALLOWED_ORIGINS.append(_fe_origin)
    if _fe_origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_fe_origin)

CORS_ALLOW_ALL_ORIGINS = DEBUG and not CORS_ALLOWED_ORIGINS
CORS_ALLOW_CREDENTIALS = True

# Proxy & HTTPS hardening on Render + Vercel cross-domain deployment
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_CONTENT_TYPE_NOSNIFF = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.AllowAny",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "core.pagination.StandardResultsSetPagination",
    "PAGE_SIZE": 12,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=12),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": False,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# Integration providers ("local" for dev, "supabase" for production Supabase Storage, "s3" for AWS S3/CloudFront)
PAYMENT_GATEWAY_PROVIDER = os.environ.get("PAYMENT_GATEWAY_PROVIDER", "simulated")
STORAGE_PROVIDER = os.environ.get("STORAGE_PROVIDER", "local")
TASK_QUEUE_PROVIDER = os.environ.get("TASK_QUEUE_PROVIDER", "local_sync")

# Supabase Storage settings (server-side only; never expose service-role key to frontend)
SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
SUPABASE_SIGNED_URL_EXPIRY = int(os.environ.get("SUPABASE_SIGNED_URL_EXPIRY", "3600"))
SUPABASE_MAX_UPLOAD_MB = int(os.environ.get("SUPABASE_MAX_UPLOAD_MB", "50"))

# Bucket mapping (public: thumbnails, previews, platform-assets; private: paid videos, resources, assignments, avatars, certs)
SUPABASE_BUCKETS = {
    "thumbnails": os.environ.get("SUPABASE_BUCKET_THUMBNAILS", "course-thumbnails"),
    "previews": os.environ.get("SUPABASE_BUCKET_PREVIEWS", "course-previews"),
    "videos": os.environ.get("SUPABASE_BUCKET_VIDEOS", "course-videos"),
    "resources": os.environ.get("SUPABASE_BUCKET_RESOURCES", "course-resources"),
    "assignments": os.environ.get("SUPABASE_BUCKET_ASSIGNMENTS", "assignment-submissions"),
    "avatars": os.environ.get("SUPABASE_BUCKET_AVATARS", "profile-images"),
    "certificates": os.environ.get("SUPABASE_BUCKET_CERTIFICATES", "certificates"),
    "platform": os.environ.get("SUPABASE_BUCKET_PLATFORM", "platform-assets"),
}

# Future AWS S3 / CloudFront adapter settings (retained for STORAGE_PROVIDER=s3)
AWS_STORAGE_BUCKET_NAME = os.environ.get("AWS_STORAGE_BUCKET_NAME", "")
AWS_S3_REGION_NAME = os.environ.get("AWS_S3_REGION_NAME", "us-east-1")
AWS_S3_ENDPOINT_URL = os.environ.get("AWS_S3_ENDPOINT_URL", "")
AWS_ACCESS_KEY_ID = os.environ.get("AWS_ACCESS_KEY_ID", "")
AWS_SECRET_ACCESS_KEY = os.environ.get("AWS_SECRET_ACCESS_KEY", "")
CLOUDFRONT_DOMAIN = os.environ.get("CLOUDFRONT_DOMAIN", "").strip().rstrip("/")
AWS_S3_PRESIGN_URLS = os.environ.get("AWS_S3_PRESIGN_URLS", "True").lower() in ("true", "1", "yes")
AWS_S3_PRESIGN_EXPIRY = int(os.environ.get("AWS_S3_PRESIGN_EXPIRY", "3600"))
