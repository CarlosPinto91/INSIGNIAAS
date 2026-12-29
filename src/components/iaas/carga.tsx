import { Skeleton } from "@/components/ui/controles";

export function CargaResumen() {
  return Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />);
}

export function CargaHistorial() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function CargaIndicadores() {
  return (
    <div className="p-6 space-y-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}
