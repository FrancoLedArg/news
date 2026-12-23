"use client";

import { OrderMenu } from "@/components/OrderMenu";

import { categoriesSearchParams } from "../_utils/searchParams";

export function CategoryOrder() {
  return (
    <OrderMenu
      param={categoriesSearchParams.order}
      orders={[
        { value: "newest", label: "Más recientes" },
        { value: "oldest", label: "Más antiguas" },
        { value: "most-posts", label: "Más notas" },
      ]}
    />
  );
}
