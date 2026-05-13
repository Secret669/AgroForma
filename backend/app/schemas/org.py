from pydantic import BaseModel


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
    id: str
    slug: str
    name: str
    type: str
    region: str | None
    org_form: str | None

    class Config:
        from_attributes = True


class InviteRequest(BaseModel):
    email: str
    role: str


class MemberOut(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str
    joined_at: str
