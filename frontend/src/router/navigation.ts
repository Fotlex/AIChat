import type { FunctionalComponent, SVGAttributes } from "vue";

import ILocalHome from "virtual:icons/local/home";
import ILocalChat from "virtual:icons/local/chat";
import ILocalStore from "virtual:icons/local/store";
import ILocalSettings from "virtual:icons/local/settings";

interface NavLink {
  to: string;
  name: string;
  icon: FunctionalComponent<SVGAttributes>;
}

export const navLinks: NavLink[] = [
  { to: "/", name: "Главная", icon: ILocalHome },
  { to: "/chats", name: "Чаты", icon: ILocalChat },
  { to: "/store", name: "Маркет", icon: ILocalStore },
  { to: "/settings", name: "Профиль", icon: ILocalSettings },
];
