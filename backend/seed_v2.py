"""
Rich Seed Data — Field Force Management System
Simulates a full realistic multi-region operational workflow:
  - 4 regions, full user hierarchy per region
  - Tasks across all statuses
  - Completed visits with realistic agent notes & AI analysis
Run: python seed_v2.py
"""
import os
import django
from datetime import timedelta

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.utils import timezone
from apps.accounts.models import User, Role, Region, ModuleAccess
from apps.tasks.models import Task, TaskHistory
from apps.visits.models import Visit
from apps.audit.models import ActivityLog
from apps.ai_service.mock import AIService


def get_or_create_user(username, email, role, region, first, last, password='password123'):
    user, created = User.objects.get_or_create(username=username, defaults={
        'email': email, 'role': role, 'region': region,
        'first_name': first, 'last_name': last,
    })
    user.set_password(password)
    user.save()
    return user


def run():
    print("\n🌱 Seeding rich demo data...\n")

    # ── ROLES ──────────────────────────────────────────────────────────────
    roles_data = [('Admin', 0), ('Regional Manager', 1), ('Team Leader', 2),
                  ('Field Agent', 3), ('Auditor', 4)]
    roles = {}
    for name, level in roles_data:
        role, _ = Role.objects.get_or_create(name=name, defaults={'level': level})
        roles[name] = role

    # ── MODULE ACCESS ──────────────────────────────────────────────────────
    modules = ['Tasks', 'Visits', 'Reports', 'Logs']
    perm_matrix = {
        'Admin':            dict(can_create=True,  can_read=True, can_update=True,  can_delete=True),
        'Regional Manager': dict(can_create=True,  can_read=True, can_update=True,  can_delete=False),
        'Team Leader':      dict(can_create=True,  can_read=True, can_update=True,  can_delete=False),
        'Field Agent':      dict(can_create=False, can_read=True, can_update=True,  can_delete=False),
        'Auditor':          dict(can_create=False, can_read=True, can_update=False, can_delete=False),
    }
    for role_name, perms in perm_matrix.items():
        for m in modules:
            p = perms.copy()
            if role_name == 'Field Agent':
                p['can_create'] = m == 'Visits'
            ModuleAccess.objects.get_or_create(
                role=roles[role_name], module_name=m, defaults=p
            )
    print("  ✅ Roles & permissions seeded")

    # ── REGIONS ────────────────────────────────────────────────────────────
    north, _ = Region.objects.get_or_create(name='North')
    south, _ = Region.objects.get_or_create(name='South')
    east, _  = Region.objects.get_or_create(name='East')
    west, _  = Region.objects.get_or_create(name='West')
    print("  ✅ 4 Regions: North, South, East, West")

    # ── ADMIN & AUDITOR ────────────────────────────────────────────────────
    admin, _ = User.objects.get_or_create(username='admin', defaults={
        'email': 'admin@fieldforce.io', 'role': roles['Admin'],
        'first_name': 'Super', 'last_name': 'Admin',
        'is_superuser': True, 'is_staff': True,
    })
    admin.set_password('password')
    admin.save()

    auditor = get_or_create_user('auditor', 'auditor@fieldforce.io', roles['Auditor'],
                                 north, 'Compliance', 'Auditor')
    auditor.set_password('password')
    auditor.save()

    # ── REGIONAL MANAGERS ─────────────────────────────────────────────────
    rm_north = get_or_create_user('rm_north', 'rm.north@fieldforce.io', roles['Regional Manager'],
                                  north, 'Arjun', 'Sharma')
    rm_south = get_or_create_user('rm_south', 'rm.south@fieldforce.io', roles['Regional Manager'],
                                  south, 'Priya', 'Menon')
    rm_east  = get_or_create_user('rm_east',  'rm.east@fieldforce.io',  roles['Regional Manager'],
                                  east,  'Rahul', 'Verma')

    # also keep simple 'manager' alias
    manager = get_or_create_user('manager', 'manager@fieldforce.io', roles['Regional Manager'],
                                 north, 'Regional', 'Manager')
    manager.set_password('password')
    manager.save()

    # ── TEAM LEADERS ──────────────────────────────────────────────────────
    tl_north = get_or_create_user('tl_north', 'tl.north@fieldforce.io', roles['Team Leader'],
                                  north, 'Sneha', 'Kapoor')
    tl_south = get_or_create_user('tl_south', 'tl.south@fieldforce.io', roles['Team Leader'],
                                  south, 'Karan', 'Mehta')
    tl_east  = get_or_create_user('tl_east',  'tl.east@fieldforce.io',  roles['Team Leader'],
                                  east,  'Divya', 'Nair')

    lead = get_or_create_user('lead', 'lead@fieldforce.io', roles['Team Leader'],
                              north, 'Team', 'Leader')
    lead.set_password('password')
    lead.save()

    # ── FIELD AGENTS ──────────────────────────────────────────────────────
    agent_a = get_or_create_user('agent_rahul', 'rahul@fieldforce.io', roles['Field Agent'],
                                 north, 'Rahul', 'Das')
    agent_b = get_or_create_user('agent_priya', 'priya@fieldforce.io', roles['Field Agent'],
                                 south, 'Priya', 'Singh')
    agent_c = get_or_create_user('agent_amit',  'amit@fieldforce.io',  roles['Field Agent'],
                                 east,  'Amit',  'Joshi')
    agent_d = get_or_create_user('agent_neha',  'neha@fieldforce.io',  roles['Field Agent'],
                                 north, 'Neha',  'Gupta')

    agent = get_or_create_user('agent', 'agent@fieldforce.io', roles['Field Agent'],
                               north, 'Field', 'Agent')
    agent.set_password('password')
    agent.save()

    print("  ✅ 15 users seeded across 4 regions")

    # ── TASKS ──────────────────────────────────────────────────────────────
    if Task.objects.count() > 10:
        print("  ⏭  Tasks already exist — skipping task seed")
        print("\n✅ Seed complete (partial — users/permissions only)\n")
        _print_credentials()
        return

    now = timezone.now()

    # ── 1. COMPLETED workflow (North) ─────────────────────────────────────
    t1 = Task.objects.create(
        title="Tower Equipment Installation — Sector 4",
        description=(
            "Install new telecom tower equipment at Sector 4, North Industrial Zone. "
            "Verify power supply, run cable checks, and obtain site engineer sign-off."
        ),
        region=north, created_by=admin,
        rm_assigned=rm_north, tl_assigned=tl_north, agent_assigned=agent_a,
        status='COMPLETED', created_at=now - timedelta(days=10),
    )
    t1.created_at = now - timedelta(days=10)
    t1.save()
    TaskHistory.objects.create(task=t1, actor=admin, action='TASK_CREATED',
        comments='Routed to North Region', previous_status='', new_status='PENDING',
        timestamp=now - timedelta(days=10))
    TaskHistory.objects.create(task=t1, actor=rm_north, action='TASK_ASSIGNED',
        comments='Assigned to Sneha (TL)', previous_status='PENDING', new_status='ASSIGNED',
        timestamp=now - timedelta(days=9))
    TaskHistory.objects.create(task=t1, actor=tl_north, action='TASK_ASSIGNED',
        comments='Assigned to Rahul Das for site visit', previous_status='ASSIGNED', new_status='ASSIGNED',
        timestamp=now - timedelta(days=8))
    TaskHistory.objects.create(task=t1, actor=agent_a, action='STATUS_CHANGED',
        comments='Visit started on site', previous_status='ASSIGNED', new_status='IN_PROGRESS',
        timestamp=now - timedelta(days=7))
    TaskHistory.objects.create(task=t1, actor=agent_a, action='STATUS_CHANGED',
        comments='All installations completed and signed off', previous_status='IN_PROGRESS', new_status='COMPLETED',
        timestamp=now - timedelta(days=6))

    notes_1 = (
        "Reached site at 9 AM. Site engineer Mr. Patil was present. "
        "Completed equipment rack installation in 3 hours. Power supply stable at 220V. "
        "Cable routing completed successfully. Customer was satisfied and signed the completion form. "
        "No issues encountered. Tower is operational."
    )
    ai_1 = AIService.analyze_notes(notes_1)
    Visit.objects.create(
        task=t1, agent=agent_a, gps_checkin='28.7041, 77.1025',
        started_at=now - timedelta(days=7, hours=3),
        completed_at=now - timedelta(days=7),
        notes=notes_1, outcome='SUCCESS',
        ai_summary=ai_1['ai_summary'], risk_score=ai_1['risk_score'],
        risk_flag=ai_1['risk_flag'], suggested_action=ai_1['suggested_action'],
    )

    # ── 2. HIGH RISK visit — REDO (South) ─────────────────────────────────
    t2 = Task.objects.create(
        title="Client Onboarding Visit — Kovalam Retail Hub",
        description=(
            "Visit Kovalam Retail Hub for new service onboarding. "
            "Demo the field management dashboard, collect KYC docs, and activate the account."
        ),
        region=south, created_by=rm_south,
        rm_assigned=rm_south, tl_assigned=tl_south, agent_assigned=agent_b,
        status='REDO', created_at=now - timedelta(days=5),
    )
    TaskHistory.objects.create(task=t2, actor=rm_south, action='TASK_CREATED',
        comments='High-value client. Must be completed this week.',
        previous_status='', new_status='ASSIGNED', timestamp=now - timedelta(days=5))
    TaskHistory.objects.create(task=t2, actor=agent_b, action='STATUS_CHANGED',
        comments='Visit completed — issues noted in report',
        previous_status='ASSIGNED', new_status='IN_PROGRESS', timestamp=now - timedelta(days=3))
    TaskHistory.objects.create(task=t2, actor=tl_south, action='STATUS_CHANGED',
        comments='AI flagged HIGH risk. Sending back for revisit. Client was angry about delays.',
        previous_status='IN_PROGRESS', new_status='REDO', timestamp=now - timedelta(days=2))

    notes_2 = (
        "Client was angry about the delay in activation. They had been waiting 5 days. "
        "The KYC documents were incomplete — they refused to submit the GST certificate. "
        "Client also raised a complaint about the previous agent's behavior. "
        "Requested a refund for the advance payment. Meeting ended on a bad note. "
        "Escalation may be required. Issue not resolved."
    )
    ai_2 = AIService.analyze_notes(notes_2)
    Visit.objects.create(
        task=t2, agent=agent_b, gps_checkin='8.5241, 76.9366',
        started_at=now - timedelta(days=3, hours=2),
        completed_at=now - timedelta(days=3),
        notes=notes_2, outcome='FAILED',
        ai_summary=ai_2['ai_summary'], risk_score=ai_2['risk_score'],
        risk_flag=ai_2['risk_flag'], suggested_action=ai_2['suggested_action'],
    )

    # ── 3. IN PROGRESS (East) ─────────────────────────────────────────────
    t3 = Task.objects.create(
        title="Infrastructure Audit — East Zone Warehouses",
        description=(
            "Conduct physical infrastructure audit at 3 warehouses in East Zone. "
            "Verify CCTV, fire suppression, and network connectivity at each site."
        ),
        region=east, created_by=rm_east,
        rm_assigned=rm_east, tl_assigned=tl_east, agent_assigned=agent_c,
        status='IN_PROGRESS',
    )
    TaskHistory.objects.create(task=t3, actor=rm_east, action='TASK_CREATED',
        comments='Must audit all 3 warehouses in one trip', previous_status='', new_status='ASSIGNED')
    TaskHistory.objects.create(task=t3, actor=agent_c, action='STATUS_CHANGED',
        comments='Started at Warehouse 1. Network connectivity issue found.',
        previous_status='ASSIGNED', new_status='IN_PROGRESS')
    Visit.objects.create(
        task=t3, agent=agent_c, gps_checkin='22.5726, 88.3639',
        started_at=now - timedelta(hours=2),
        notes='Warehouse 1 audit in progress. Network router is unresponsive. Raised ticket #4421.',
    )

    # ── 4. ASSIGNED — pending agent action (North) ────────────────────────
    t4 = Task.objects.create(
        title="Monthly KPI Field Survey — North District B",
        description=(
            "Conduct monthly KPI field survey for North District B. "
            "Collect sales data, verify product display compliance, and submit photographic evidence."
        ),
        region=north, created_by=admin,
        rm_assigned=rm_north, tl_assigned=tl_north, agent_assigned=agent_d,
        status='ASSIGNED',
    )
    TaskHistory.objects.create(task=t4, actor=admin, action='TASK_CREATED',
        comments='Monthly recurring task', previous_status='', new_status='PENDING')
    TaskHistory.objects.create(task=t4, actor=rm_north, action='TASK_ASSIGNED',
        comments='Assigned to Sneha TL for North B distribution', previous_status='PENDING', new_status='ASSIGNED')
    TaskHistory.objects.create(task=t4, actor=tl_north, action='TASK_ASSIGNED',
        comments='Assigned to Neha Gupta. Target: complete by Friday.',
        previous_status='ASSIGNED', new_status='ASSIGNED')

    # ── 5. PENDING — not yet assigned (Admin created) ─────────────────────
    t5 = Task.objects.create(
        title="Emergency Response — West Region Power Outage",
        description=(
            "Multiple customer sites in West Region reporting power-related service disruptions. "
            "Dispatch field agent for immediate assessment and temporary power restoration."
        ),
        region=west, created_by=admin, status='PENDING',
    )

    # ── 6. CLOSED successfully (South) ────────────────────────────────────
    t6 = Task.objects.create(
        title="New Distributor Activation — South Zone",
        description=(
            "Activate new distributor account for Horizon Traders, South Zone. "
            "Verify warehouse, train staff on app, and issue credentials."
        ),
        region=south, created_by=rm_south,
        rm_assigned=rm_south, tl_assigned=tl_south, agent_assigned=agent_b,
        status='CLOSED', created_at=now - timedelta(days=15),
    )
    TaskHistory.objects.create(task=t6, actor=rm_south, action='TASK_CREATED',
        previous_status='', new_status='ASSIGNED', comments='New distributor onboarding')
    TaskHistory.objects.create(task=t6, actor=agent_b, action='STATUS_CHANGED',
        previous_status='ASSIGNED', new_status='COMPLETED', comments='Activation successful. All docs submitted.')
    TaskHistory.objects.create(task=t6, actor=rm_south, action='STATUS_CHANGED',
        previous_status='COMPLETED', new_status='CLOSED', comments='Reviewed and closed. All good.')

    notes_6 = (
        "Arrived at Horizon Traders at 10 AM. Met with the owner Mr. Ramesh. "
        "Warehouse inspection completed — satisfactory. Staff trained on the mobile app (8 staff). "
        "All KYC documents verified and collected. Account credentials issued on the spot. "
        "Customer was happy and satisfied. Agreed to a follow-up call in 2 weeks. "
        "Visit resolved successfully with no issues."
    )
    ai_6 = AIService.analyze_notes(notes_6)
    Visit.objects.create(
        task=t6, agent=agent_b, gps_checkin='9.9312, 76.2673',
        started_at=now - timedelta(days=14, hours=4),
        completed_at=now - timedelta(days=14, hours=1),
        notes=notes_6, outcome='SUCCESS',
        ai_summary=ai_6['ai_summary'], risk_score=ai_6['risk_score'],
        risk_flag=ai_6['risk_flag'], suggested_action=ai_6['suggested_action'],
    )

    # ── 7. ASSIGNED simple (keep original 'agent' alias usable) ───────────
    t7 = Task.objects.create(
        title="Site Visit — North Commercial Complex",
        description="Verify installation completion at North Commercial Complex Unit 7B. Collect sign-off sheet.",
        region=north, created_by=manager,
        rm_assigned=manager, tl_assigned=lead, agent_assigned=agent,
        status='ASSIGNED',
    )
    TaskHistory.objects.create(task=t7, actor=manager, action='TASK_CREATED',
        previous_status='', new_status='ASSIGNED', comments='Routed and assigned directly.')

    # ── ACTIVITY LOGS ──────────────────────────────────────────────────────
    log_entries = [
        (admin,    'TASK_CREATED',    'Admin created task: Tower Equipment Installation'),
        (rm_north, 'TASK_ASSIGNED',   'RM assigned task to TL Sneha Kapoor'),
        (tl_north, 'TASK_ASSIGNED',   'TL assigned task to Agent Rahul Das'),
        (agent_a,  'VISIT_STARTED',   'Agent started visit at Sector 4. GPS: 28.7041, 77.1025'),
        (agent_a,  'VISIT_COMPLETED', 'Visit completed successfully. Risk: LOW'),
        (rm_south, 'TASK_CREATED',    'RM created onboarding task for Kovalam Retail Hub'),
        (agent_b,  'VISIT_COMPLETED', 'Visit completed. Risk: HIGH — client escalation required'),
        (tl_south, 'STATUS_CHANGED',  'Task sent back for redo — HIGH risk AI flag'),
        (rm_east,  'TASK_CREATED',    'Infrastructure audit task created for East Zone'),
        (agent_c,  'VISIT_STARTED',   'East Zone audit started. Network issue found at Warehouse 1'),
        (admin,    'TASK_CREATED',    'Emergency task created for West Region power outage'),
        (agent_b,  'VISIT_COMPLETED', 'Distributor activation completed. Risk: LOW'),
        (rm_south, 'STATUS_CHANGED',  'Task closed after successful distributor activation'),
    ]
    for actor, action, comments in log_entries:
        ActivityLog.objects.get_or_create(
            actor=actor, action=action, comments=comments,
            defaults={'timestamp': now - timedelta(hours=1)}
        )

    print("  ✅ 7 tasks seeded (COMPLETED, REDO, IN_PROGRESS, ASSIGNED x2, PENDING, CLOSED)")
    print("  ✅ 4 visits seeded with real notes & AI analysis")
    print("  ✅ Full TaskHistory workflow logs seeded")
    print("  ✅ ActivityLog entries seeded")
    print()
    _print_credentials()


def _print_credentials():
    print("=" * 55)
    print("  CREDENTIALS  (all passwords: password)")
    print("=" * 55)
    print("  Role               Username")
    print("  ─────────────────────────────────────────────")
    print("  Admin              admin")
    print("  Auditor            auditor")
    print("  Regional Manager   rm_north / rm_south / rm_east")
    print("  Regional Manager   manager  (North alias)")
    print("  Team Leader        tl_north / tl_south / tl_east")
    print("  Team Leader        lead     (North alias)")
    print("  Field Agent        agent_rahul / agent_priya")
    print("  Field Agent        agent_amit  / agent_neha")
    print("  Field Agent        agent    (North alias)")
    print("=" * 55)
    print()
    print("  WORKFLOW TO DEMO:")
    print("  1. Login as admin → see all tasks, assign t5 (PENDING)")
    print("  2. Login as rm_north → see North tasks, assign to TL")
    print("  3. Login as tl_north → assign to agent_neha")
    print("  4. Login as agent_neha → start visit on task, add notes")
    print("  5. Login as rm_south → see HIGH-risk REDO task (t2)")
    print("  6. Login as auditor  → full read-only dashboard + logs")
    print("=" * 55)


if __name__ == '__main__':
    run()
