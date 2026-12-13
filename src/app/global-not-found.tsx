import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Página no encontrada",
};

export default function GlobalNotFound() {
  return (
    <html lang="es">
      <body>
        <main>
          <h1>Página no encontrada</h1>
          <p>La dirección no existe o cambió.</p>
        </main>
      </body>
    </html>
  );
}
