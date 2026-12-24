import "dotenv/config";

import { env } from "@/env";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, categoryOldSlugs } from "@/lib/db/schema";
import type { PostBody } from "@/lib/validation/postBody";

import { saveImage } from "../tests/helpers/images";
import { savePost, textBody } from "../tests/helpers/posts";
import { findTablesWithRows, migrateDatabase } from "./database";

if (env.NODE_ENV === "production") {
  console.error(
    "pnpm seed only runs in development: it would add fake data to the real site.",
  );
  process.exit(1);
}

await migrateDatabase(env.DATABASE_URL);

const tablesWithRows = await findTablesWithRows(env.DATABASE_URL);
if (tablesWithRows.length > 0) {
  console.error(
    `The database already has data in: ${tablesWithRows.join(", ")}.`,
  );
  console.error("To start over, drop it first:");
  console.error(
    "  docker compose exec postgres dropdb -U news --force <database name>",
  );
  process.exit(1);
}

const [admin, guest, otherGuest] = await db
  .insert(user)
  .values([
    {
      name: "Lucía Paz",
      email: "admin@botica.test",
      emailVerified: true,
      role: "admin",
    },
    {
      name: "Martín Ibarra",
      email: "invitado@botica.test",
      emailVerified: true,
      role: "guest",
    },
    {
      name: "Sofía Juárez",
      email: "invitada@botica.test",
      emailVerified: true,
      role: "guest",
    },
  ])
  .returning({ id: user.id });

const [politica, deportes, interior, cultura, economia] = await db
  .insert(categories)
  .values([
    {
      name: "Política",
      slug: "politica",
      description:
        "El gobierno, la Legislatura y los partidos de la provincia.",
    },
    {
      name: "Deportes",
      slug: "deportes",
      description:
        "Fútbol, básquet y todo el deporte de Santiago: resultados, entrevistas y la agenda de cada fin de semana, del torneo local a la primera división.",
    },
    { name: "Interior", slug: "interior" },
    {
      name: "Cultura",
      slug: "cultura",
      description: "Música, teatro, libros y fiestas populares.",
    },
    {
      name: "Economía",
      slug: "economia",
      description: "Precios, trabajo, campo y comercio.",
    },
    { name: "Turismo", slug: "turismo" },
  ])
  .returning({ id: categories.id });

const [policiales] = await db
  .insert(categories)
  .values({ name: "Policiales", slug: "policiales" })
  .returning({ id: categories.id });
await db
  .insert(categoryOldSlugs)
  .values({ slug: "seguridad", categoryId: policiales!.id });

const words = (text: string, format = 0) => ({
  type: "text" as const,
  text,
  format,
});

const cisterna = await saveImage({
  alt: "Un camión cisterna reparte agua en una calle de tierra",
  background: "#b08968",
});

// One of each thing a text can hold.
const longBody: PostBody = {
  root: {
    type: "root",
    children: [
      {
        type: "paragraph",
        children: [
          words(
            "Los vecinos de seis barrios de La Banda siguen sin agua desde el lunes por la mañana, cuando se rompió un caño maestro sobre la avenida Besares. La empresa calcula que ",
          ),
          words("el servicio volverá de a poco a partir del jueves", 1),
          words("."),
        ],
      },
      {
        type: "quote-card",
        text: "El caño tiene más de cuarenta años y la rotura es grande.",
        author: "Jefe de obra de Aguas de Santiago",
      },
      {
        type: "paragraph",
        children: [
          words(
            "Las cuadrillas trabajan de día y de noche en una zanja de casi tres metros de profundidad. El reemplazo completo saldrá a ",
          ),
          {
            type: "link",
            url: "https://example.com/licitaciones",
            children: [words("licitación")],
          },
          words(" el año que viene."),
        ],
      },
      {
        type: "photo",
        imageId: cisterna.id,
        caption:
          "Uno de los camiones cisterna, el martes en el barrio Juramento.",
      },
      {
        type: "heading",
        tag: "h2",
        children: [words("Qué barrios están afectados")],
      },
      {
        type: "list",
        listType: "bullet",
        start: 1,
        children: [
          {
            type: "listitem",
            value: 1,
            children: [words("Juramento y Villa Nueva, sin servicio.")],
          },
          {
            type: "listitem",
            value: 2,
            children: [
              words("El Centenario, con poca presión "),
              words("a la noche", 2),
              words("."),
            ],
          },
        ],
      },
      {
        type: "question",
        text: "¿Cuándo vuelve el agua?",
      },
      {
        type: "heading",
        tag: "h2",
        children: [words("Cómo sigue la obra")],
      },
      {
        type: "list",
        listType: "number",
        start: 1,
        children: [
          {
            type: "listitem",
            value: 1,
            children: [words("Cambiar el tramo roto.")],
          },
          {
            type: "listitem",
            value: 2,
            children: [words("Probar la presión en cada barrio.")],
          },
        ],
      },
      { type: "embed", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" },
      {
        type: "paragraph",
        children: [
          words(
            "Este diario seguirá la obra y actualizará esta nota cuando el servicio vuelva en cada barrio.",
          ),
        ],
      },
    ],
  },
};

// Enough posts for two pages, by three authors, in every state, a different number in each category; some more in the Papelera. A few covers are upright photos.
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
const seededPosts = [
  {
    title: "Corte de agua en La Banda: el servicio vuelve el jueves",
    author: admin,
    categories: [interior],
    state: "changes",
  },
  {
    title: "El Concejo aprobó el nuevo recorrido de los colectivos urbanos",
    author: guest,
    categories: [politica],
    state: "published",
  },
  {
    title: "Cómo tramitar el boleto estudiantil 2027, paso a paso",
    author: otherGuest,
    categories: [],
    state: "draft",
  },
  {
    title: "Ganó en el último segundo y sigue invicto en la Liga",
    author: guest,
    categories: [deportes],
    state: "published",
  },
  {
    title: "Productores de algodón piden precios de referencia",
    author: otherGuest,
    categories: [economia, interior],
    state: "draft",
  },
  {
    title: "Ola de calor: qué recomiendan los médicos para estos días",
    author: admin,
    categories: [interior],
    state: "published",
  },
  {
    title: "Detuvieron a dos personas por robos en el barrio Centenario",
    author: admin,
    categories: [policiales],
    state: "published",
  },
  {
    title: "La Feria del Libro abre con más de 80 expositores",
    author: otherGuest,
    categories: [cultura],
    state: "published",
  },
  { title: "", author: guest, categories: [], state: "draft" },
  {
    title: "Arrancan las obras de la costanera sur",
    author: admin,
    categories: [politica, interior, economia],
    state: "published",
  },
  {
    title: "La inflación de noviembre fue la más baja del año",
    author: admin,
    categories: [economia, politica],
    state: "changes",
  },
  {
    title: "Chacarera en la plaza: el festival vuelve en enero",
    author: otherGuest,
    categories: [cultura, interior],
    state: "published",
  },
  {
    title: "El club Mitre presentó a su nuevo entrenador",
    author: guest,
    categories: [deportes],
    state: "draft",
  },
  {
    title: "Las clases terminan el 18 de diciembre",
    author: admin,
    categories: [politica],
    state: "published",
  },
  {
    title: "Nuevo semáforo en Belgrano y Rivadavia",
    author: guest,
    categories: [],
    state: "draft",
  },
  {
    title: "Los precios de la carne subieron un 4 % en un mes",
    author: otherGuest,
    categories: [economia],
    state: "published",
  },
  {
    title: "Termas de Río Hondo espera una temporada récord",
    author: admin,
    categories: [interior, economia],
    state: "published",
  },
  {
    title: "El teatro 25 de Mayo anunció su programación de verano",
    author: otherGuest,
    categories: [cultura],
    state: "changes",
  },
  {
    title: "Un vecino recuperó la bicicleta que le habían robado",
    author: guest,
    categories: [interior],
    state: "published",
  },
  {
    title: "Quimilí celebra sus 90 años con un desfile",
    author: admin,
    categories: [interior],
    state: "draft",
  },
  {
    title: "Los Gauchos de Güemes vuelven a la cancha",
    author: guest,
    categories: [deportes],
    state: "published",
  },
  {
    title: "Se inauguró la nueva sala del hospital de niños",
    author: admin,
    categories: [politica],
    state: "published",
  },
] as const;
const colours = ["#7f9c96", "#b08968", "#6b7fa3", "#a3b18a", "#9a8c98"];
for (const [index, post] of seededPosts.entries()) {
  const cover =
    post.state === "draft"
      ? undefined
      : await saveImage({
          alt: `Foto de prueba: ${post.title}`,
          background: colours[index % colours.length],
          ...(index % 5 === 0 && { width: 900, height: 1200 }),
        });
  await savePost({
    authorId: post.author!.id,
    title: post.title,
    summary: post.categories.length > 0 ? "Lo que se sabe hasta ahora." : "",
    coverImageId: cover?.id,
    caption: cover ? "Foto de prueba." : "",
    body:
      index === 0
        ? longBody
        : textBody(
            "Esto es lo que se sabe hasta ahora.",
            "Esta nota se actualizará cuando haya novedades.",
          ),
    published:
      post.state === "changes" ? { summary: "Las primeras noticias." } : {},
    categoryIds: post.categories.map((category) => category!.id),
    state: post.state,
    firstPublishedAt: daysAgo(index + 3),
    createdAt: daysAgo(index + 4),
    updatedAt: daysAgo(index / 2),
  });
}
const trashedPosts = [
  {
    title: "Nota vieja que ya no sirve",
    author: admin,
    categories: [cultura],
    state: "published",
  },
  {
    title: "Encuesta: qué obra pide cada barrio",
    author: guest,
    categories: [politica, interior],
    state: "draft",
  },
  {
    title: "Nota duplicada: corte de agua",
    author: otherGuest,
    categories: [],
    state: "draft",
  },
] as const;
for (const [index, post] of trashedPosts.entries()) {
  const cover =
    post.state === "draft"
      ? undefined
      : await saveImage({ alt: `Foto de prueba: ${post.title}` });
  await savePost({
    authorId: post.author!.id,
    title: post.title,
    coverImageId: cover?.id,
    categoryIds: post.categories.map((category) => category!.id),
    state: post.state,
    trashedAt: daysAgo(index * 2),
  });
}

console.info(
  "The database is ready: log in at /login as admin@botica.test, invitado@botica.test or invitada@botica.test.",
);
await db.$client.end();
