from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserManagementViewSet, RoleViewSet, RegionViewSet, RegisterView, CustomTokenObtainPairView, CurrentUserView
from rest_framework_simplejwt.views import TokenRefreshView

router = DefaultRouter()
router.register('users', UserManagementViewSet, basename='users')
router.register('roles', RoleViewSet, basename='roles')
router.register('regions', RegionViewSet, basename='regions')

urlpatterns = [
    path('auth/login/', CustomTokenObtainPairView.as_view()),
    path('auth/refresh/', TokenRefreshView.as_view()),
    path('auth/register/', RegisterView.as_view()),
    path('me/', CurrentUserView.as_view()),
    path('', include(router.urls)),
]
