"use client";

import { useLayoutEffect, useState } from "react";

import { Tabs } from "@/components/ui/tabs";

export function CategoryTabs({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState("summary");

  // Next hides a page instead of unmounting it, so without this it opens again on the last tab.
  useLayoutEffect(() => () => setTab("summary"), []);

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex-1 gap-6">
      {children}
    </Tabs>
  );
}
