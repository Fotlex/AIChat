from aiogram import Router, types
from aiogram.enums import ParseMode
from aiogram.filters import CommandObject, CommandStart

from apps.bot.config_cache import BotConfigCache
from apps.bot.keyboards.start import get_start_keyboard
from apps.bot.handlers.login import send_web_login_code

router = Router()


@router.message(CommandStart())
async def cmd_start(message: types.Message, command: CommandObject):
    args = (command.args or "").strip()

    if args == "login" or args.startswith("login_"):
        await send_web_login_code(message)
        return

    config = await BotConfigCache.get_config()
    keyboard = get_start_keyboard(
        webapp_url=config["bot_webapp_url"], channel_url=config["bot_channel_url"]
    )
    await message.answer(
        text=config["bot_welcome_text"],
        reply_markup=keyboard,
        parse_mode=ParseMode.HTML,
    )
