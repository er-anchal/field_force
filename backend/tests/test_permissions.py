"""
Unit Tests — Role-Based Permission Logic
Tests the RoleBasedPermission class, scoped queryset, and AI service.
Run with: python manage.py test tests
"""
from django.test import TestCase
from django.contrib.auth import get_user_model
from unittest.mock import MagicMock
from apps.accounts.models import Role, Region, ModuleAccess
from apps.permissions.classes import TaskPermission, VisitPermission
from apps.permissions.scoping import get_scoped_queryset
from apps.tasks.models import Task
from apps.ai_service.mock import AIService

User = get_user_model()


def make_user(username, role_name, region=None):
    """Helper to create a test user with a given role and optional region."""
    role, _ = Role.objects.get_or_create(name=role_name, defaults={'level': 1})
    user = User.objects.create_user(username=username, password='testpass')
    user.role = role
    user.region = region
    user.save()
    return user


def make_request(user, method='GET'):
    """Helper to create a mock DRF request."""
    request = MagicMock()
    request.user = user
    request.method = method
    return request


class RoleBasedPermissionTest(TestCase):

    def setUp(self):
        self.region = Region.objects.create(name='Test Region')
        self.admin = make_user('admin_test', 'Admin')
        self.rm = make_user('rm_test', 'Regional Manager', self.region)
        self.tl = make_user('tl_test', 'Team Leader', self.region)
        self.agent = make_user('agent_test', 'Field Agent', self.region)
        self.auditor = make_user('auditor_test', 'Auditor', self.region)

        # Grant Task module access to RM and TL
        rm_role = Role.objects.get(name='Regional Manager')
        tl_role = Role.objects.get(name='Team Leader')
        auditor_role = Role.objects.get(name='Auditor')

        ModuleAccess.objects.create(role=rm_role, module_name='Tasks',
                                    can_read=True, can_create=True, can_update=True, can_delete=False)
        ModuleAccess.objects.create(role=tl_role, module_name='Tasks',
                                    can_read=True, can_create=True, can_update=True, can_delete=False)
        ModuleAccess.objects.create(role=auditor_role, module_name='Tasks',
                                    can_read=True, can_create=False, can_update=False, can_delete=False)

    def test_admin_always_has_permission(self):
        """Admin bypasses all module-level permission checks."""
        perm = TaskPermission()
        for method in ['GET', 'POST', 'PUT', 'DELETE']:
            request = make_request(self.admin, method)
            self.assertTrue(perm.has_permission(request, None),
                            f"Admin should have {method} permission")

    def test_rm_can_read_and_create_tasks(self):
        """Regional Manager should be able to read and create tasks."""
        perm = TaskPermission()
        self.assertTrue(perm.has_permission(make_request(self.rm, 'GET'), None))
        self.assertTrue(perm.has_permission(make_request(self.rm, 'POST'), None))

    def test_auditor_is_read_only(self):
        """Auditor should only have GET access to tasks."""
        perm = TaskPermission()
        self.assertTrue(perm.has_permission(make_request(self.auditor, 'GET'), None))
        self.assertFalse(perm.has_permission(make_request(self.auditor, 'POST'), None))
        self.assertFalse(perm.has_permission(make_request(self.auditor, 'DELETE'), None))

    def test_unauthenticated_user_denied(self):
        """Unauthenticated requests must always be denied."""
        perm = TaskPermission()
        request = make_request(MagicMock(is_authenticated=False, role=None), 'GET')
        request.user.is_authenticated = False
        self.assertFalse(perm.has_permission(request, None))


class ScopedQuerysetTest(TestCase):

    def setUp(self):
        self.region_a = Region.objects.create(name='Region A')
        self.region_b = Region.objects.create(name='Region B')
        self.admin = make_user('admin_scope', 'Admin')
        self.rm_a = make_user('rm_a', 'Regional Manager', self.region_a)
        self.agent_a = make_user('agent_a', 'Field Agent', self.region_a)

        # Create tasks in both regions
        self.task_a = Task.objects.create(
            title='Task A', description='desc', region=self.region_a,
            created_by=self.admin, status='PENDING'
        )
        self.task_b = Task.objects.create(
            title='Task B', description='desc', region=self.region_b,
            created_by=self.admin, status='PENDING'
        )

    def test_admin_sees_all_tasks(self):
        """Admin should see tasks from all regions."""
        qs = get_scoped_queryset(self.admin, Task.objects.all(), 'Task')
        self.assertEqual(qs.count(), 2)

    def test_rm_sees_only_own_region(self):
        """Regional Manager should only see tasks in their region."""
        qs = get_scoped_queryset(self.rm_a, Task.objects.all(), 'Task')
        self.assertEqual(qs.count(), 1)
        self.assertEqual(qs.first().region, self.region_a)


class AIServiceTest(TestCase):

    def test_high_risk_detection(self):
        """Notes with multiple negative keywords should trigger HIGH risk."""
        notes = "Client was angry and furious, demanded a refund and threatened to cancel."
        result = AIService.analyze_notes(notes)
        self.assertEqual(result['risk_flag'], 'HIGH')
        self.assertGreaterEqual(result['risk_score'], 7)

    def test_low_risk_detection(self):
        """Positive visit notes should result in LOW risk."""
        notes = "Visit was successful. Customer was satisfied and happy with the service."
        result = AIService.analyze_notes(notes)
        self.assertEqual(result['risk_flag'], 'LOW')

    def test_summary_contains_keywords(self):
        """AI summary should mention detected negative keywords."""
        notes = "Client raised a complaint about delay."
        result = AIService.analyze_notes(notes)
        self.assertIn('complaint', result['ai_summary'])
        self.assertIn('delay', result['ai_summary'])
