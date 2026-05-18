from rest_framework.views import APIView
from rest_framework.response import Response
from apps.tasks.models import Task
from apps.visits.models import Visit
from django.db.models import Count, Avg, F, ExpressionWrapper, DurationField
from django.utils import timezone
from datetime import timedelta
from apps.permissions.scoping import get_scoped_queryset
from rest_framework.permissions import IsAuthenticated


class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        tasks = get_scoped_queryset(user, Task.objects.all(), 'Task')
        visits = get_scoped_queryset(user, Visit.objects.all(), 'Visit')

        last_7_days = timezone.now() - timedelta(days=7)
        recent_visits = visits.filter(completed_at__gte=last_7_days).count()
        high_risk_visits = visits.filter(risk_flag='HIGH').count()

        # Scoped HIGH risk visits detail for actionable dashboard
        high_risk_detail = list(
            visits.filter(risk_flag='HIGH')
            .select_related('agent', 'task', 'task__region')
            .values(
                'id', 'risk_flag', 'risk_score', 'suggested_action',
                'outcome', 'completed_at',
                'agent__username', 'agent__first_name', 'agent__last_name',
                'task__id', 'task__title', 'task__region__name',
            )
            .order_by('-completed_at')[:10]
        )

        # Region analytics (for Admin/Auditor)
        region_analytics = list(
            tasks.values('region__name').annotate(total=Count('id')).order_by('region__name')
        )

        return Response({
            "total_tasks": tasks.count(),
            "pending_tasks": tasks.filter(status='PENDING').count(),
            "completed_tasks": tasks.filter(status='COMPLETED').count(),
            "redo_tasks": tasks.filter(status='REDO').count(),
            "closed_tasks": tasks.filter(status='CLOSED').count(),
            "recent_completed_visits": recent_visits,
            "high_risk_visits": high_risk_visits,
            "high_risk_visits_detail": high_risk_detail,
            "region_analytics": region_analytics,
        })


class ReportingView(APIView):
    """
    SQL Reporting Endpoint — 3 meaningful query use cases.
    Access is scoped by user role.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        tasks = get_scoped_queryset(user, Task.objects.all(), 'Task')
        visits = get_scoped_queryset(user, Visit.objects.all(), 'Visit')

        # --- SQL Query 1: Pending tasks grouped by region ---
        pending_by_region = (
            tasks.filter(status='PENDING')
            .values('region__name')
            .annotate(pending_count=Count('id'))
            .order_by('-pending_count')
        )

        # --- SQL Query 2: Average visit completion time per field agent ---
        # Computed as (completed_at - started_at) averaged per agent
        avg_completion_per_agent = (
            visits.filter(completed_at__isnull=False, started_at__isnull=False)
            .annotate(
                duration=ExpressionWrapper(
                    F('completed_at') - F('started_at'),
                    output_field=DurationField()
                )
            )
            .values('agent__username', 'agent__first_name', 'agent__last_name')
            .annotate(avg_duration_seconds=Avg('duration'))
            .order_by('agent__username')
        )
        # Convert timedelta to readable seconds
        avg_completion_list = [
            {
                'agent': row['agent__username'],
                'full_name': f"{row['agent__first_name']} {row['agent__last_name']}".strip(),
                'avg_completion_seconds': int(row['avg_duration_seconds'].total_seconds())
                    if row['avg_duration_seconds'] else None,
            }
            for row in avg_completion_per_agent
        ]

        # --- SQL Query 3: Task status distribution by manager/team ---
        status_by_rm = (
            tasks.filter(rm_assigned__isnull=False)
            .values('rm_assigned__username', 'status')
            .annotate(count=Count('id'))
            .order_by('rm_assigned__username', 'status')
        )

        # --- Bonus: Visits completed in last 7 days ---
        last_7_days = timezone.now() - timedelta(days=7)
        recent_visits_count = visits.filter(completed_at__gte=last_7_days).count()

        # --- AI Risk Distribution by Region ---
        ai_risk_by_region = (
            visits.filter(risk_flag__isnull=False)
            .exclude(risk_flag='')
            .values('task__region__name', 'risk_flag')
            .annotate(count=Count('id'))
            .order_by('task__region__name', 'risk_flag')
        )

        return Response({
            'pending_tasks_by_region': list(pending_by_region),
            'avg_completion_time_per_agent': avg_completion_list,
            'task_status_by_regional_manager': list(status_by_rm),
            'visits_completed_last_7_days': recent_visits_count,
            'ai_risk_distribution_by_region': list(ai_risk_by_region),
        })
