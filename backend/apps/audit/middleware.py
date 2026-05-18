from django.utils.deprecation import MiddlewareMixin

class AuditMiddleware(MiddlewareMixin):
    pass # Centralized logging handled in views/services to capture exact business logic Context.
