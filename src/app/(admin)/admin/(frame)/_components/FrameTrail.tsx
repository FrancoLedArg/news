import Link from "next/link";
import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

// The last step is the page itself; the ones before it link back.
export function FrameTrail({
  steps,
}: {
  steps: { label: string; href?: string }[];
}) {
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {steps.map((step, index) => (
          <Fragment key={step.href ?? step.label}>
            {index > 0 ? <BreadcrumbSeparator /> : null}
            {/* Only a second step can be a name staff typed: the others are short words. */}
            <BreadcrumbItem
              className={
                index === 1 ? "max-w-96 min-w-0 max-sm:max-w-44" : "shrink-0"
              }
            >
              {step.href ? (
                <BreadcrumbLink
                  render={<Link href={step.href} />}
                  className="truncate"
                >
                  {step.label}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage className="truncate">
                  {step.label}
                </BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
