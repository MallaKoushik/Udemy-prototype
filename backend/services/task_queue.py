"""
Clean Background Task Queue Abstraction Layer.
Executes synchronously in prototype; ready for Celery + Redis workers.
"""
from abc import ABC, abstractmethod
from typing import Callable, Any
from django.conf import settings


class BaseTaskQueue(ABC):
    @abstractmethod
    def enqueue(self, fn: Callable[..., Any], *args, **kwargs) -> Any:
        raise NotImplementedError


class LocalSyncTaskQueue(BaseTaskQueue):
    def enqueue(self, fn: Callable[..., Any], *args, **kwargs) -> Any:
        return fn(*args, **kwargs)


class CeleryRedisTaskQueue(BaseTaskQueue):
    def enqueue(self, fn: Callable[..., Any], *args, **kwargs) -> Any:
        raise NotImplementedError("Configure CELERY_BROKER_URL (Redis) for async workers.")


def get_task_queue() -> BaseTaskQueue:
    provider = getattr(settings, "TASK_QUEUE_PROVIDER", "local_sync")
    if provider == "celery":
        return CeleryRedisTaskQueue()
    return LocalSyncTaskQueue()
