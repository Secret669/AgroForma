from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.api_keys import router as api_keys_router
from app.api.v1.auth import router as auth_router
from app.api.v1.calc import router as calc_router
from app.api.v1.farms import router as farms_router
from app.api.v1.forms import router as forms_router
from app.api.v1.health import router as health_router
from app.api.v1.my_forms import router as my_forms_router
from app.api.v1.orgs import router as orgs_router
from app.api.v1.users import router as users_router

router = APIRouter()
router.include_router(health_router)
router.include_router(auth_router)
router.include_router(users_router)
router.include_router(orgs_router)
router.include_router(forms_router)
router.include_router(calc_router)
router.include_router(admin_router)
router.include_router(farms_router)
router.include_router(my_forms_router)
router.include_router(api_keys_router)
