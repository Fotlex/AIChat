from aiogram import Router

from .payment import router as payment_router
from .start import router as start_router

parent_router = Router()
parent_router.include_router(start_router)
parent_router.include_router(payment_router)