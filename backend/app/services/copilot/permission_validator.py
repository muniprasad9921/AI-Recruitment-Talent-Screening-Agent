"""RBAC and multi-tenant authorization checks for Copilot reads & tool actions."""

from __future__ import annotations

from typing import Set

ROLE_PERMISSIONS: dict[str, Set[str]] = {
    "owner": {
        "read:jobs",
        "read:candidates",
        "read:analytics",
        "read:ai_logs",
        "write:notes",
        "write:screening",
        "write:stage",
        "write:interviews",
        "write:emails",
        "write:jobs",
    },
    "admin": {
        "read:jobs",
        "read:candidates",
        "read:analytics",
        "read:ai_logs",
        "write:notes",
        "write:screening",
        "write:stage",
        "write:interviews",
        "write:emails",
        "write:jobs",
    },
    "recruiter": {
        "read:jobs",
        "read:candidates",
        "read:analytics",
        "write:notes",
        "write:screening",
        "write:stage",
        "write:interviews",
        "write:emails",
        "write:jobs",
    },
    "hiring_manager": {
        "read:jobs",
        "read:candidates",
        "read:analytics",
        "write:notes",
        "write:screening",
        "write:stage",
    },
    "interviewer": {
        "read:jobs",
        "read:candidates",
        "write:notes",
    },
    "viewer": {
        "read:jobs",
        "read:candidates",
        "read:analytics",
    },
}

TOOL_PERMISSION_MAP: dict[str, str] = {
    "move_candidate_stage": "write:stage",
    "add_recruiter_note": "write:notes",
    "create_screening_questions": "write:screening",
    "schedule_interview": "write:interviews",
    "draft_candidate_email": "write:emails",
    "create_job": "write:jobs",
}

CONSEQUENTIAL_TOOLS: Set[str] = {
    "move_candidate_stage",
    "schedule_interview",
    "draft_candidate_email",
    "create_job",
}


class PermissionErrorCopilot(Exception):
    """Raised when a user lacks permission for a requested read or tool action."""

    def __init__(self, permission: str, role: str) -> None:
        super().__init__(
            f"Your role '{role}' does not have permission '{permission}' for this operation."
        )
        self.permission = permission
        self.role = role


class PermissionValidator:
    @staticmethod
    def has_permission(role: str, permission: str) -> bool:
        perms = ROLE_PERMISSIONS.get(role.lower(), set())
        return permission in perms

    @staticmethod
    def require_permission(role: str, permission: str) -> None:
        if not PermissionValidator.has_permission(role, permission):
            raise PermissionErrorCopilot(permission=permission, role=role)

    @staticmethod
    def require_tool_permission(role: str, tool_name: str) -> None:
        perm = TOOL_PERMISSION_MAP.get(tool_name)
        if not perm:
            raise PermissionErrorCopilot(permission=f"tool:{tool_name}", role=role)
        PermissionValidator.require_permission(role, perm)

    @staticmethod
    def requires_confirmation(tool_name: str) -> bool:
        return tool_name in CONSEQUENTIAL_TOOLS
