from django.db import models
from django.conf import settings
from apps.tasks.models import Task

class Visit(models.Model):
    OUTCOME_CHOICES = [
        ('SUCCESS', 'Success'),
        ('RESCHEDULED', 'Rescheduled'),
        ('FAILED', 'Failed')
    ]
    task = models.OneToOneField(Task, on_delete=models.CASCADE, related_name='visit')
    agent = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    outcome = models.CharField(max_length=20, choices=OUTCOME_CHOICES, null=True, blank=True)
    gps_checkin = models.CharField(max_length=100, blank=True)
    
    ai_summary = models.TextField(blank=True)
    risk_score = models.IntegerField(default=0)
    risk_flag = models.CharField(max_length=20, blank=True)
    suggested_action = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
