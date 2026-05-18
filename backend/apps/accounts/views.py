from rest_framework import viewsets, generics, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework_simplejwt.views import TokenObtainPairView
from django.db.models import Prefetch
from .models import User, Role, Region
from .serializers import UserSerializer, RoleSerializer, RegionSerializer, RegisterSerializer, CustomTokenObtainPairSerializer
from apps.audit.services import log_activity

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

class RoleViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Role.objects.all().order_by('level')
    serializer_class = RoleSerializer
    permission_classes = [permissions.AllowAny]

class RegionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Region.objects.all()
    serializer_class = RegionSerializer
    permission_classes = [permissions.AllowAny]

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

class UserManagementViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().select_related('role', 'region')
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_admin():
            return self.queryset
        if user.is_rm():
            return self.queryset.filter(region=user.region, role__level__gt=user.role.level)
        if user.is_tl():
            return self.queryset.filter(region=user.region, role__name='Field Agent')
        return self.queryset.filter(id=user.id)

    def perform_update(self, serializer):
        old_user = self.get_object()
        old_role = old_user.role.name if old_user.role else 'None'
        old_region = old_user.region.name if old_user.region else 'None'
        
        user = serializer.save()
        
        new_role = user.role.name if user.role else 'None'
        new_region = user.region.name if user.region else 'None'
        
        if old_role != new_role:
            log_activity(self.request.user, user, "ROLE_UPDATED", f"Changed from {old_role} to {new_role}")
        if old_region != new_region:
            log_activity(self.request.user, user, "REGION_UPDATED", f"Changed from {old_region} to {new_region}")

    @action(detail=False, methods=['get'])
    def grouped(self, request):
        if not request.user.is_admin():
            return Response({"detail": "Only Admin can view grouped users"}, status=403)
        
        regions = Region.objects.all()
        data = {}
        for region in regions:
            users_in_region = self.queryset.filter(region=region)
            data[region.name] = {
                'Regional Manager': UserSerializer(users_in_region.filter(role__name='Regional Manager'), many=True).data,
                'Team Leader': UserSerializer(users_in_region.filter(role__name='Team Leader'), many=True).data,
                'Field Agent': UserSerializer(users_in_region.filter(role__name='Field Agent'), many=True).data,
                'Auditor': UserSerializer(users_in_region.filter(role__name='Auditor'), many=True).data,
            }
        return Response(data)

class CurrentUserView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_object(self):
        return self.request.user
