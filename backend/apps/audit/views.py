from rest_framework import viewsets, permissions
from .models import ActivityLog
from rest_framework.serializers import ModelSerializer, CharField

class ActivityLogSerializer(ModelSerializer):
    actor_name = CharField(source='actor.username', read_only=True)

    class Meta:
        model = ActivityLog
        fields = '__all__'

class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ActivityLog.objects.all().order_by('-timestamp')
    serializer_class = ActivityLogSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        role_name = getattr(getattr(user, 'role', None), 'name', None)
        if role_name in ['Admin', 'Auditor']:
            return self.queryset
        if role_name in ['Regional Manager', 'Team Leader']:
            return self.queryset.filter(actor__region=user.region)
        return self.queryset.filter(actor=user)
