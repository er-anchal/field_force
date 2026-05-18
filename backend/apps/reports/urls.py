from django.urls import path
from .views import DashboardStatsView, ReportingView

urlpatterns = [
    path('dashboard/', DashboardStatsView.as_view()),
    path('analytics/', ReportingView.as_view()),
    path('sql-reports/', ReportingView.as_view()),  # alias for clarity
]
