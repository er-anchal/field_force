from django.urls import path
from rest_framework import serializers, viewsets
from .models import ActivityLog

class LogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.username', read_only=True)
    target_user_name = serializers.CharField(source='target_user.username', read_only=True)
    class Meta: model = ActivityLog; fields = '__all__'

class LogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LogSerializer
    def get_queryset(self):
        u = self.request.user
        if u.is_admin(): return ActivityLog.objects.all().order_by('-timestamp')
        if getattr(u, 'region', None): 
            return ActivityLog.objects.filter(actor__region=u.region).order_by('-timestamp')
        return ActivityLog.objects.filter(actor=u).order_by('-timestamp')

from rest_framework.routers import DefaultRouter
router = DefaultRouter()
router.register('logs', LogViewSet, basename='logs')
urlpatterns = router.urls
