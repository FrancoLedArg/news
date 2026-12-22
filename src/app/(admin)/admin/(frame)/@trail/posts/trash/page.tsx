import { FrameTrail } from "../../../_components/FrameTrail";

export default function TrashTrail() {
  return (
    <FrameTrail
      steps={[{ label: "Notas", href: "/posts" }, { label: "Papelera" }]}
    />
  );
}
