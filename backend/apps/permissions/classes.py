from rest_framework.permissions import BasePermission
from apps.accounts.models import ModuleAccess

class RoleBasedPermission(BasePermission):
    module_name = None

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if not request.user.role:
            return False
        if request.user.role.name == 'Admin':
            return True
            
        try:
            access = ModuleAccess.objects.get(role=request.user.role, module_name=self.module_name)
            if request.method == 'GET':
                return access.can_read
            elif request.method == 'POST':
                return access.can_create
            elif request.method in ['PUT', 'PATCH']:
                return access.can_update
            elif request.method == 'DELETE':
                return access.can_delete
        except ModuleAccess.DoesNotExist:
            return False
        return False

class TaskPermission(RoleBasedPermission):
    module_name = 'Tasks'

class VisitPermission(RoleBasedPermission):
    module_name = 'Visits'

class ReportPermission(RoleBasedPermission):
    module_name = 'Reports'
