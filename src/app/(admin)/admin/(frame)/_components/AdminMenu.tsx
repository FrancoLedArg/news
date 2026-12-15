"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, Home01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const homeIcon = (
  <HugeiconsIcon icon={Home01Icon} strokeWidth={2} aria-hidden />
);

const siteIcon = (
  <HugeiconsIcon icon={ArrowUpRight01Icon} strokeWidth={2} aria-hidden />
);

export function AdminMenu({ siteUrl }: { siteUrl: string }) {
  const pathname = usePathname();
  // The admin host rewrites "/" to "/admin", so both paths are Inicio.
  const isHome = pathname === "/" || pathname === "/admin";

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link href="/" />} isActive={isHome}>
              {homeIcon}
              <span>Inicio</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={
                <a href={siteUrl} target="_blank" rel="noopener noreferrer" />
              }
            >
              {siteIcon}
              <span>Ver el sitio</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
