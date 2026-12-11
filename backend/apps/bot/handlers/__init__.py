from aiogram import Router

from .login import router as login_router
from .payment import router as payment_router
from .start import router as start_router

parent_router = Router()
parent_router.include_router(start_router)
parent_router.include_router(login_router)
parent_router.include_router(payment_router)