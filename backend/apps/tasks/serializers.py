from rest_framework import serializers
from .models import Task, TaskMedia, TaskHistory
from apps.accounts.serializers import UserSerializer

class TaskMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskMedia
        fields = '__all__'

class TaskHistorySerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.username', read_only=True)
    actor_role = serializers.CharField(source='actor.role.name', read_only=True)
    class Meta:
        model = TaskHistory
        fields = '__all__'

class TaskSerializer(serializers.ModelSerializer):
    media = TaskMediaSerializer(many=True, read_only=True)
    history = TaskHistorySerializer(many=True, read_only=True)
    region_name = serializers.CharField(source='region.name', read_only=True)
    agent_assigned_name = serializers.CharField(source='agent_assigned.username', read_only=True)
    tl_assigned_name = serializers.CharField(source='tl_assigned.username', read_only=True)
    rm_assigned_name = serializers.CharField(source='rm_assigned.username', read_only=True)
    
    class Meta:
        model = Task
        fields = '__all__'
        read_only_fields = ['created_by', 'status', 'rm_assigned', 'tl_assigned', 'agent_assigned']
