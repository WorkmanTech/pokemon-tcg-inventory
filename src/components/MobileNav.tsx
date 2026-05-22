"use client";

import { Button, Drawer, useOverlayState } from "@heroui/react";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { logoutAction } from "@/app/admin/auth-actions";

import { ADMIN_NAV_ITEMS, isAdminNavActive } from "./admin-nav-items";

export function MobileNav() {
  const state = useOverlayState();
  const pathname = usePathname();
  const prevPath = useRef(pathname);

  useEffect(() => {
    if (prevPath.current !== pathname) {
      state.close();
      prevPath.current = pathname;
    }
  }, [pathname, state]);

  return (
    <Drawer state={state}>
      <Button variant="ghost" size="sm" isIconOnly aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </Button>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="flex h-full flex-col gap-4">
            <Drawer.Header className="flex flex-row items-center justify-between">
              <Drawer.Heading>Menu</Drawer.Heading>
              <Drawer.CloseTrigger aria-label="Close menu" />
            </Drawer.Header>
            <Drawer.Body className="flex flex-col gap-1">
              {ADMIN_NAV_ITEMS.map((item) => {
                const active = isAdminNavActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-surface-secondary text-foreground"
                        : "text-muted hover:bg-surface-secondary hover:text-foreground",
                    ].join(" ")}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </Drawer.Body>
            <Drawer.Footer className="border-separator justify-stretch border-t pt-4">
              <form action={logoutAction} className="w-full">
                <Button type="submit" variant="ghost" size="sm" fullWidth>
                  Logout
                </Button>
              </form>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
