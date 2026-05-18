import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.accounts.models import User, Role, Region, ModuleAccess
from apps.tasks.models import Task


def run():
    print("Seeding database...")

    # --- Roles ---
    roles_data = [
        ('Admin', 0),
        ('Regional Manager', 1),
        ('Team Leader', 2),
        ('Field Agent', 3),
        ('Auditor', 4),
    ]
    roles = {}
    for name, level in roles_data:
        role, _ = Role.objects.get_or_create(name=name, defaults={'level': level})
        roles[name] = role
    print("  [OK] Roles created")

    # --- Module Access Permissions (the full permission matrix) ---
    modules = ['Tasks', 'Visits', 'Reports', 'Logs']
    for m in modules:
        ModuleAccess.objects.get_or_create(
            role=roles['Admin'], module_name=m,
            defaults={'can_create': True, 'can_read': True, 'can_update': True, 'can_delete': True}
        )
        ModuleAccess.objects.get_or_create(
            role=roles['Auditor'], module_name=m,
            defaults={'can_create': False, 'can_read': True, 'can_update': False, 'can_delete': False}
        )
        ModuleAccess.objects.get_or_create(
            role=roles['Regional Manager'], module_name=m,
            defaults={'can_create': True, 'can_read': True, 'can_update': True, 'can_delete': False}
        )
        ModuleAccess.objects.get_or_create(
            role=roles['Team Leader'], module_name=m,
            defaults={'can_create': True, 'can_read': True, 'can_update': True, 'can_delete': False}
        )
        agent_create = m in ['Visits']
        agent_update = m in ['Tasks', 'Visits']
        ModuleAccess.objects.get_or_create(
            role=roles['Field Agent'], module_name=m,
            defaults={'can_create': agent_create, 'can_read': True, 'can_update': agent_update, 'can_delete': False}
        )
    print("  [OK] Module access permissions seeded")

    # --- Regions ---
    r1, _ = Region.objects.get_or_create(name="North Region")
    r2, _ = Region.objects.get_or_create(name="South Region")
    print("  [OK] Regions: North Region, South Region")

    # --- Users ---
    admin, _ = User.objects.get_or_create(
        username='admin',
        defaults={'email': 'admin@example.com', 'role': roles['Admin'], 'is_superuser': True, 'is_staff': True}
    )
    admin.set_password('password')
    admin.save()

    manager, _ = User.objects.get_or_create(
        username='manager',
        defaults={'email': 'manager@example.com', 'role': roles['Regional Manager'], 'region': r1,
                  'first_name': 'Regional', 'last_name': 'Manager'}
    )
    manager.set_password('password')
    manager.save()

    lead, _ = User.objects.get_or_create(
        username='lead',
        defaults={'email': 'lead@example.com', 'role': roles['Team Leader'], 'region': r1,
                  'first_name': 'Team', 'last_name': 'Leader'}
    )
    lead.set_password('password')
    lead.save()

    agent, _ = User.objects.get_or_create(
        username='agent',
        defaults={'email': 'agent@example.com', 'role': roles['Field Agent'], 'region': r1,
                  'first_name': 'Field', 'last_name': 'Agent'}
    )
    agent.set_password('password')
    agent.save()

    auditor, _ = User.objects.get_or_create(
        username='auditor',
        defaults={'email': 'auditor@example.com', 'role': roles['Auditor'], 'region': r1,
                  'first_name': 'System', 'last_name': 'Auditor'}
    )
    auditor.set_password('password')
    auditor.save()
    print("  [OK] 5 users created (admin / manager / lead / agent / auditor)")

    # --- Sample Tasks ---
    if Task.objects.count() == 0:
        for i in range(3):
            Task.objects.create(
                title=f"North Region Inspection #{i + 1}",
                description=f"Perform field inspection #{i + 1}. Document findings and update status.",
                created_by=manager,
                rm_assigned=manager,
                tl_assigned=lead,
                agent_assigned=agent,
                region=r1,
                status='ASSIGNED'
            )
        Task.objects.create(
            title="Client Site Survey -- North",
            description="Conduct survey at client site. Verify installations and collect sign-off.",
            created_by=admin,
            region=r1,
            status='PENDING'
        )
        print("  [OK] Sample tasks created")
    else:
        print("  [SKIP] Tasks already exist")

    print("")
    print("Seed complete! All passwords are: password")
    print("   Admin:            admin")
    print("   Regional Manager: manager")
    print("   Team Leader:      lead")
    print("   Field Agent:      agent")
    print("   Auditor:          auditor")


if __name__ == '__main__':
    run()
