from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.serializers import ModelSerializer
from .models import Visit
from apps.tasks.models import Task
from apps.permissions.classes import VisitPermission
from apps.permissions.scoping import get_scoped_queryset
from apps.audit.services import log_activity
from apps.ai_service.mock import AIService
from django.utils import timezone

class VisitSerializer(ModelSerializer):
    class Meta:
        model = Visit
        fields = '__all__'
        read_only_fields = ['agent', 'started_at', 'completed_at', 'ai_summary', 'risk_score', 'risk_flag', 'suggested_action']

class VisitViewSet(viewsets.ModelViewSet):
    serializer_class = VisitSerializer
    permission_classes = [VisitPermission]

    def get_queryset(self):
        qs = get_scoped_queryset(self.request.user, Visit.objects.all(), 'Visit')
        task_id   = self.request.query_params.get('task_id')
        risk_flag = self.request.query_params.get('risk_flag')
        outcome   = self.request.query_params.get('outcome')
        if task_id:
            qs = qs.filter(task_id=task_id)
        if risk_flag:
            qs = qs.filter(risk_flag=risk_flag.upper())
        if outcome:
            qs = qs.filter(outcome=outcome.upper())
        return qs.select_related('agent', 'task', 'task__region')

    @action(detail=False, methods=['post'])
    def start(self, request):
        task_id = request.data.get('task_id')
        gps = request.data.get('gps_checkin', '0.0, 0.0')
        
        try:
            task = Task.objects.get(id=task_id, agent_assigned=request.user)
        except Task.DoesNotExist:
            return Response({"detail": "Task not found or not assigned to you."}, status=status.HTTP_404_NOT_FOUND)

        if task.status not in ['ASSIGNED', 'IN_PROGRESS']:
            return Response({"detail": "Task must be assigned to start a visit."}, status=status.HTTP_400_BAD_REQUEST)

        visit, created = Visit.objects.get_or_create(
            task=task,
            defaults={'agent': request.user, 'started_at': timezone.now(), 'gps_checkin': gps}
        )
        if not created and not visit.started_at:
            visit.started_at = timezone.now()
            visit.gps_checkin = gps
            visit.save()

        task.status = 'IN_PROGRESS'
        task.save()
        log_activity(request.user, None, "VISIT_STARTED", f"GPS: {gps}")
        
        return Response(VisitSerializer(visit).data)

    @action(detail=True, methods=['post'])
    def complete(self, request, pk=None):
        visit = self.get_object()
        notes = request.data.get('notes', '')
        outcome = request.data.get('outcome', 'SUCCESS')
        
        if not visit.started_at:
            return Response({"detail": "Visit must be started before completing."}, status=status.HTTP_400_BAD_REQUEST)

        visit.notes = notes
        visit.outcome = outcome
        visit.completed_at = timezone.now()
        
        if notes:
            ai_data = AIService.analyze_notes(notes)
            visit.ai_summary = ai_data['ai_summary']
            visit.risk_score = ai_data['risk_score']
            visit.risk_flag = ai_data['risk_flag']
            visit.suggested_action = ai_data['suggested_action']
            
            if ai_data['risk_flag'] == 'HIGH':
                Task.objects.create(
                    title=f"Follow-up required: {visit.task.title}",
                    description=f"High risk flagged. AI Note: {ai_data['suggested_action']}",
                    created_by=request.user,
                    region=visit.task.region,
                    status='PENDING'
                )

        visit.save()
        
        visit.task.status = 'COMPLETED'
        visit.task.save()
        
        log_activity(request.user, None, "VISIT_COMPLETED", f"Outcome: {outcome} | Risk: {visit.risk_flag}")
        return Response(VisitSerializer(visit).data)

    @action(detail=True, methods=['patch'])
    def add_notes(self, request, pk=None):
        """Standalone endpoint to add/update visit notes and trigger AI analysis."""
        visit = self.get_object()
        notes = request.data.get('notes', '').strip()

        if not notes:
            return Response({"detail": "Notes cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)

        visit.notes = notes

        # Re-run AI analysis whenever notes are updated
        ai_data = AIService.analyze_notes(notes)
        visit.ai_summary = ai_data['ai_summary']
        visit.risk_score = ai_data['risk_score']
        visit.risk_flag = ai_data['risk_flag']
        visit.suggested_action = ai_data['suggested_action']
        visit.save()

        log_activity(request.user, None, "VISIT_NOTES_ADDED", f"Notes updated. Risk: {visit.risk_flag}")
        return Response(VisitSerializer(visit).data)
