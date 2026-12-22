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
import { TrashToastProvider } from "./_components/TrashToastProvider";

const staffMenuFallback = <Skeleton className="h-8 w-full" />;

export default function FrameLayout({
  children,
  trail,
}: LayoutProps<"/admin">) {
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
        <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 bg-background px-2">
          <SidebarTrigger aria-label="Menú" />
          {trail}
        </header>
        <TrashToastProvider>{children}</TrashToastProvider>
      </SidebarInset>
    </SidebarProvider>
  );
}
