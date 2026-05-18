from rest_framework import viewsets, status, permissions
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.filters import SearchFilter, OrderingFilter
from .models import Task, TaskMedia, TaskHistory
from .serializers import TaskSerializer, TaskMediaSerializer
from apps.accounts.models import User
from apps.audit.models import ActivityLog
from apps.audit.services import log_activity

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'status', 'updated_at']
    ordering = ['-created_at']

    def get_queryset(self):
        user = self.request.user
        qs = Task.objects.all().order_by('-created_at')
        if user.is_admin():
            pass  # full queryset
        elif user.is_auditor():
            qs = qs.filter(region=user.region)
        elif user.is_rm():
            qs = qs.filter(region=user.region)
        elif user.is_tl():
            qs = qs.filter(tl_assigned=user) | qs.filter(region=user.region, tl_assigned__isnull=True)
        elif user.is_agent():
            qs = qs.filter(agent_assigned=user)
        else:
            return qs.none()

        # Apply optional query param filters
        status_param = self.request.query_params.get('status')
        region_param = self.request.query_params.get('region')
        if status_param:
            qs = qs.filter(status=status_param.upper())
        if region_param:
            qs = qs.filter(region_id=region_param)
        return qs

    def perform_create(self, serializer):
        u = self.request.user
        reg = u.region if not u.is_admin() else serializer.validated_data.get('region')
        t = serializer.save(created_by=u, region=reg)
        
        assignee_id = self.request.data.get('assignee_id')

        if u.is_admin():
            t.status = 'PENDING'
            ActivityLog.objects.create(actor=u, action='Created task for region')
            
        elif u.is_rm():
            t.status = 'ASSIGNED'
            t.rm_assigned = u
            if assignee_id:
                try:
                    t.tl_assigned_id = int(assignee_id)
                    ActivityLog.objects.create(actor=u, action='RM created and assigned task directly to TL')
                except Exception: pass
            else:
                ActivityLog.objects.create(actor=u, action='RM created task (unassigned)')
                
        elif u.is_tl():
            t.status = 'ASSIGNED'
            t.rm_assigned = getattr(u, 'manager', None) # Or just leave blank
            t.tl_assigned = u
            if assignee_id:
                try:
                    t.agent_assigned_id = int(assignee_id)
                    ActivityLog.objects.create(actor=u, action='TL created and assigned task directly to Agent')
                except Exception: pass
            else:
                ActivityLog.objects.create(actor=u, action='TL created task (unassigned)')
        t.save()
        
        # Handle media
        files = self.request.FILES.getlist('media')
        for f in files:
            TaskMedia.objects.create(task=t, file=f, uploaded_by=u)
            ActivityLog.objects.create(actor=u, action='Uploaded media during creation')

    def add_history(self, task, actor, action, comments, prev_status, new_status):
        TaskHistory.objects.create(
            task=task, actor=actor, action=action, comments=comments,
            previous_status=prev_status, new_status=new_status
        )
        log_activity(actor, None, action, f"Task {task.id} - {comments}", prev_status, new_status)

    @action(detail=True, methods=['post'])
    def assign(self, request, pk=None):
        task = self.get_object()
        user = request.user
        assignee_id = request.data.get('assignee_id')
        comments = request.data.get('comments', '')
        
        try: assignee = User.objects.get(id=assignee_id)
        except User.DoesNotExist: return Response({"error": "User not found"}, status=400)

        prev_status = task.status

        if user.is_admin():
            if not assignee.is_rm(): return Response({"error": "Admin can only assign to RM"}, status=400)
            task.rm_assigned = assignee
            task.status = 'ASSIGNED'
            
        elif user.is_rm():
            if not assignee.is_tl(): return Response({"error": "RM can only assign to TL"}, status=400)
            task.tl_assigned = assignee
            task.status = 'ASSIGNED'
            
        elif user.is_tl():
            if not assignee.is_agent(): return Response({"error": "TL can only assign to Field Agent"}, status=400)
            task.agent_assigned = assignee
            task.status = 'ASSIGNED'
            
        else: return Response({"error": "Not authorized to assign"}, status=403)

        task.save()
        self.add_history(task, user, "TASK_ASSIGNED", comments or f"Assigned to {assignee.username}", prev_status, task.status)
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        task = self.get_object()
        user = request.user
        new_status = request.data.get('status')
        comments = request.data.get('comments', '')
        
        prev_status = task.status
        if new_status:
            task.status = new_status
        task.save()
        
        files = request.FILES.getlist('media')
        for f in files:
            TaskMedia.objects.create(task=task, file=f, uploaded_by=user)
            
        self.add_history(task, user, "STATUS_CHANGED" if new_status else "WORK_UPDATE", comments or "Update attached", prev_status, task.status)
        return Response(TaskSerializer(task).data)
