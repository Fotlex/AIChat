export type NavIconName = "home" | "chats" | "store" | "profile";

export interface NavLink {
  to: string;
  name: string;
  icon: NavIconName;
}

export const navLinks: NavLink[] = [
  { to: "/", name: "Витрина", icon: "home" },
  { to: "/chats", name: "Диалоги", icon: "chats" },
  { to: "/store", name: "Маркет", icon: "store" },
  { to: "/settings", name: "Кабинет", icon: "profile" },
];
