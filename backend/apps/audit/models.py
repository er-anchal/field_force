from django.db import models
from django.conf import settings

class ActivityLog(models.Model):
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='actions')
    target_user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='targeted_actions')
    action = models.CharField(max_length=100)
    comments = models.TextField(blank=True, null=True)
    previous_status = models.CharField(max_length=50, blank=True, null=True)
    updated_status = models.CharField(max_length=50, blank=True, null=True)
    timestamp = models.DateTimeField(auto_now_add=True)
