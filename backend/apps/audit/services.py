from .models import ActivityLog

def log_activity(actor, target_user, action, comments=None, prev=None, new=None):
    ActivityLog.objects.create(
        actor=actor, target_user=target_user, action=action,
        comments=comments, previous_status=prev, updated_status=new
    )
