import { Suspense } from "react";

import { Logo } from "@/components/Logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { env } from "@/env";

import { AdminMenu } from "./_components/AdminMenu";
import { StaffMenu } from "./_components/StaffMenu";

const staffMenuFallback = <Skeleton className="h-8 w-full" />;

const frameHeader = (
  <header className="flex h-12 shrink-0 items-center px-2">
    <SidebarTrigger aria-label="Menú" />
  </header>
);

export default function FrameLayout({ children }: LayoutProps<"/admin">) {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <Logo />
        </SidebarHeader>
        <SidebarContent>
          <AdminMenu siteUrl={env.SITE_URL} />
        </SidebarContent>
        <SidebarFooter>
          <Suspense fallback={staffMenuFallback}>
            <StaffMenu />
          </Suspense>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        {frameHeader}
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
