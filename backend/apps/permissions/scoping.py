def get_scoped_queryset(user, queryset, entity_type='Task'):
    if not user.role:
        return queryset.none()
    
    role_name = user.role.name
    if role_name == 'Admin' or role_name == 'Auditor':
        return queryset
    if role_name == 'Regional Manager':
        if hasattr(queryset.model, 'region'):
            return queryset.filter(region=user.region)
        return queryset.filter(agent__region=user.region)
    if role_name == 'Team Leader':
        if entity_type == 'Task':
            return queryset.filter(tl_assigned=user)
        elif entity_type == 'Visit':
            return queryset.filter(task__tl_assigned=user)
    if role_name == 'Field Agent':
        if entity_type == 'Task':
            return queryset.filter(agent_assigned=user)
        elif entity_type == 'Visit':
            return queryset.filter(agent=user)
    return queryset.none()
