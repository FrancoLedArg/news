import { Empty, EmptyDescription } from "@/components/ui/empty";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// The place of the statistics, with no numbers until the app counts them.
export function PostPerformance() {
  return (
    <section className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-heading-sm">Rendimiento</h2>
        <ToggleGroup
          aria-label="Período"
          variant="segmented"
          spacing={0.5}
          value={["month"]}
          disabled
        >
          <ToggleGroupItem value="week">Semana</ToggleGroupItem>
          <ToggleGroupItem value="month">Mes</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex flex-1 flex-col rounded-lg border bg-muted p-1">
        <div className="flex flex-1 flex-col divide-y divide-rule rounded-md border border-rule bg-background">
          <dl className="grid grid-cols-2 divide-x divide-rule">
            {["Visitas", "Compartida"].map((name) => (
              <div key={name} className="flex flex-col gap-2 px-4 py-3">
                <dt className="type-label text-foreground-soft">{name}</dt>
                <dd className="type-title text-muted-foreground">
                  <span aria-hidden>—</span>
                  <span className="sr-only">Sin datos</span>
                </dd>
              </div>
            ))}
          </dl>
          <Empty className="min-h-64">
            <EmptyDescription>
              Aquí se verán las estadísticas de la nota: las visitas y las veces
              que se compartió.
            </EmptyDescription>
          </Empty>
        </div>
      </div>
    </section>
  );
}
