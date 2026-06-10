from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr


class OrgCreate(BaseModel):
    name: str
    type: str
    region: str | None = None
    org_form: str | None = None


class OrgUpdate(BaseModel):
    name: str | None = None
    region: str | None = None
    org_form: str | None = None


class OrgOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    name: str
    type: str
    region: str | None
    org_form: str | None


class InviteRequest(BaseModel):
    email: EmailStr
    role: Literal["admin", "editor", "viewer", "student", "teacher"]


class MemberOut(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str
    joined_at: str
