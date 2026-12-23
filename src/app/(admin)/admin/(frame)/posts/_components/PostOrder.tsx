"use client";

import { OrderMenu } from "@/components/OrderMenu";
import { listSearchParams } from "@/utils/listSearchParams";

export function PostOrder() {
  return (
    <OrderMenu
      param={listSearchParams.order}
      orders={[
        { value: "newest", label: "Más recientes" },
        { value: "oldest", label: "Más antiguas" },
      ]}
    />
  );
}
