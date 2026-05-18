from django.db import models
from django.contrib.auth.models import AbstractUser

class Role(models.Model):
    name = models.CharField(max_length=50, unique=True)
    level = models.IntegerField(default=0)  # 0:Admin, 1:RM, 2:TL, 3:Agent, 4:Auditor
    def __str__(self): return self.name
    class Meta:
        ordering = ['level']

class Region(models.Model):
    name = models.CharField(max_length=50, unique=True)
    def __str__(self): return self.name
    class Meta:
        ordering = ['name']

class ModuleAccess(models.Model):
    """Defines which CRUD actions each Role can perform per module."""
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name='module_permissions')
    module_name = models.CharField(max_length=50)  # e.g. 'Tasks', 'Visits', 'Reports'
    can_read = models.BooleanField(default=True)
    can_create = models.BooleanField(default=False)
    can_update = models.BooleanField(default=False)
    can_delete = models.BooleanField(default=False)

    class Meta:
        unique_together = ('role', 'module_name')

    def __str__(self):
        return f"{self.role.name} -> {self.module_name}"

class User(AbstractUser):
    role = models.ForeignKey(Role, on_delete=models.SET_NULL, null=True)
    region = models.ForeignKey(Region, on_delete=models.SET_NULL, null=True, blank=True)
    phone = models.CharField(max_length=20, blank=True, null=True)

    def is_admin(self): return self.role and self.role.name == 'Admin'
    def is_rm(self): return self.role and self.role.name == 'Regional Manager'
    def is_tl(self): return self.role and self.role.name == 'Team Leader'
    def is_agent(self): return self.role and self.role.name == 'Field Agent'
    def is_auditor(self): return self.role and self.role.name == 'Auditor'
