import { toast } from "@/components/ui/toast";

export function showErrorToast(title: string) {
  toast.add({ type: "error", title, priority: "high" });
}
