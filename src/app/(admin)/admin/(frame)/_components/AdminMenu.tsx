import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUpRight01Icon,
  Home01Icon,
  News01Icon,
  Tag01Icon,
} from "@hugeicons/core-free-icons";
import { Suspense } from "react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

import { AdministradorOnly } from "./AdministradorOnly";
import { MenuLink } from "./MenuLink";

const linkFallback = (
  <SidebarMenuItem>
    <Skeleton className="h-8 w-full" />
  </SidebarMenuItem>
);

export function AdminMenu({ siteUrl }: { siteUrl: string }) {
  return (
    <nav aria-label="Menú">
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <Suspense fallback={linkFallback}>
              <MenuLink segment={null} href="/">
                <HugeiconsIcon icon={Home01Icon} strokeWidth={2} aria-hidden />
                <span>Inicio</span>
              </MenuLink>
            </Suspense>
            <Suspense fallback={linkFallback}>
              <MenuLink segment="posts" href="/posts">
                <HugeiconsIcon icon={News01Icon} strokeWidth={2} aria-hidden />
                <span>Notas</span>
              </MenuLink>
            </Suspense>
            <Suspense fallback={linkFallback}>
              <AdministradorOnly>
                <MenuLink segment="categories" href="/categories">
                  <HugeiconsIcon icon={Tag01Icon} strokeWidth={2} aria-hidden />
                  <span>Categorías</span>
                </MenuLink>
              </AdministradorOnly>
            </Suspense>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={
                  <a href={siteUrl} target="_blank" rel="noopener noreferrer" />
                }
              >
                <HugeiconsIcon
                  icon={ArrowUpRight01Icon}
                  strokeWidth={2}
                  aria-hidden
                />
                <span>Ver el sitio</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
}
