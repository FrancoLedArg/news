"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

import {
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function MenuLink({
  segment,
  href,
  children,
}: {
  segment: string | null;
  href: string;
  children: ReactNode;
}) {
  const activeSegment = useSelectedLayoutSegment();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        render={<Link href={href} />}
        isActive={activeSegment === segment}
        onClick={() => setOpenMobile(false)}
      >
        {children}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
