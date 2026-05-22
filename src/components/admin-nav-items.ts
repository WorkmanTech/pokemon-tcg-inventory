export const ADMIN_NAV_ITEMS: { label: string; href: string }[] = [
  { label: "Dashboard", href: "/admin" },
  { label: "Upload", href: "/admin/upload" },
  { label: "Inventory", href: "/admin/inventory" },
  { label: "Sales", href: "/admin/sales" },
];

export function isAdminNavActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}
