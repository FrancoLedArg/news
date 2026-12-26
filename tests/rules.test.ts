import { globSync } from "node:fs";

import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

async function lint(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages ?? [];
}

const sitePage = "src/app/(site)/probe/page.tsx";

function importOf(module: string) {
  return `import thing from "${module}";\nexport const used = thing;\n`;
}

describe("imports of the stack's alternatives", () => {
  it.each([
    ["lucide-react", "Hugeicons"],
    ["@radix-ui/react-dialog", "Base UI"],
    ["sonner", "toast"],
    ["formik", "React Hook Form"],
    ["@prisma/client", "Drizzle"],
    ["framer-motion", "motion/react"],
    ["yup", "zod"],
    ["next-auth/react", "Better Auth"],
    ["@tiptap/react", "Lexical"],
    ["nodemailer", "resend"],
  ])("%s is refused, naming %s", async (module, rightTool) => {
    const messages = await lint(importOf(module), sitePage);
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-imports",
        message: expect.stringContaining(rightTool),
      }),
    );
  });

  it("allows a folder of ours with the same name", async () => {
    expect(await lint(importOf("@/data/postgres"), sitePage)).toEqual([]);
  });
});

describe("React 19's forms of refs and context", () => {
  it.each([
    [
      "forwardRef imported",
      `import { forwardRef } from "react";\nexport const used = forwardRef;\n`,
      "no-restricted-syntax",
      "ref prop",
    ],
    [
      "useContext imported",
      `import { useContext } from "react";\nexport const used = useContext;\n`,
      "no-restricted-syntax",
      "use(Context)",
    ],
    [
      "React.forwardRef",
      `import * as React from "react";\nexport const used = React.forwardRef;\n`,
      "no-restricted-properties",
      "ref prop",
    ],
    [
      "React.useContext",
      `import * as React from "react";\nexport const used = React.useContext;\n`,
      "no-restricted-properties",
      "use(Context)",
    ],
  ])("%s is refused", async (_case, code, ruleId, rightWay) => {
    const messages = await lint(code, sitePage);
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId,
        message: expect.stringContaining(rightWay),
      }),
    );
  });

  it("allows the namespace import that shadcn's components use", async () => {
    const code = `import * as React from "react";\nexport const used = React.useState;\n`;
    expect(await lint(code, sitePage)).toEqual([]);
  });
});

describe("Next's internal headers stay out of the code", () => {
  it.each([
    ["src/proxy.ts", `request.headers.has("x-action-forwarded");\n`],
    [
      "src/app/(admin)/admin/probe/page.tsx",
      `request.headers.has("Next-Action");\n`,
    ],
    [
      "src/lib/validation/probe.ts",
      `request.headers.has("next-router-state-tree");\n`,
    ],
  ])("refuses in %s: %s", async (filePath, code) => {
    expect(await lint(code, filePath)).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-syntax",
        message: expect.stringContaining("documented"),
      }),
    );
  });

  it("allows the headers every request has", async () => {
    const code = `request.headers.has("host");\n`;
    expect(await lint(code, "src/proxy.ts")).toEqual([]);
  });
});

describe("settings read through the checked env", () => {
  const readsSetting = `export const address = process.env.SITE_URL;\n`;

  it("refuses process.env in app code", async () => {
    const messages = await lint(readsSetting, "src/lib/probe.ts");
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-properties",
        message: expect.stringContaining("@/env"),
      }),
    );
  });

  it.each(["src/env.ts", "tests/helpers/probe.ts", "scripts/probe.ts"])(
    "allows it in %s",
    async (filePath) => {
      expect(await lint(readsSetting, filePath)).toEqual([]);
    },
  );
});

describe("React Bits Pro stays out of the admin", () => {
  const adminPage = "src/app/(admin)/admin/probe/page.tsx";

  it.each([
    "@/components/react-bits/Aurora",
    "../../../../components/react-bits/Aurora",
  ])("refuses %s in the admin", async (module) => {
    const messages = await lint(importOf(module), adminPage);
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-imports",
        message: expect.stringContaining("shadcn/ui"),
      }),
    );
  });

  it("allows it on the site", async () => {
    expect(
      await lint(importOf("@/components/react-bits/Aurora"), sitePage),
    ).toEqual([]);
  });

  it("still refuses the stack's alternatives in the admin", async () => {
    const messages = await lint(importOf("lucide-react"), adminPage);
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-imports",
        message: expect.stringContaining("Hugeicons"),
      }),
    );
  });
});

describe("pages read the database through src/data", () => {
  it.each([
    ["@/lib/db", sitePage],
    ["@/lib/db/schema", "src/app/(admin)/admin/probe/page.tsx"],
    ["../../../../lib/db", "src/app/(admin)/admin/probe/page.tsx"],
  ])("refuses %s in %s", async (module, filePath) => {
    expect(await lint(importOf(module), filePath)).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-imports",
        message: expect.stringContaining("src/data"),
      }),
    );
  });

  it.each([
    "src/data/probe.ts",
    "src/actions/probe/probe.ts",
    "src/app/api/probe/route.ts",
  ])("allows it in %s", async (filePath) => {
    expect(await lint(importOf("@/lib/db"), filePath)).toEqual([]);
  });
});

describe("form fields are shared components", () => {
  it.each([
    ["@/components/ui/input", "src/app/(admin)/admin/probe/page.tsx"],
    ["@/components/ui/textarea", "src/app/(admin)/admin/probe/page.tsx"],
    ["@/components/ui/input-group", sitePage],
    ["../../../components/ui/input", sitePage],
  ])("refuses %s in %s", async (module, filePath) => {
    expect(await lint(importOf(module), filePath)).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-imports",
        message: expect.stringContaining("useFormContext"),
      }),
    );
  });

  it("allows them in a shared component", async () => {
    expect(
      await lint(
        importOf("@/components/ui/input"),
        "src/components/ProbeField.tsx",
      ),
    ).toEqual([]);
  });

  it("allows a control with a single use, such as the login code", async () => {
    expect(await lint(importOf("@/components/ui/input-otp"), sitePage)).toEqual(
      [],
    );
  });
});

describe("admin forms reset when their page is left", () => {
  const adminForm = "src/app/(admin)/admin/probe/_components/ProbeForm.tsx";
  const formWith = (effect: string) => `"use client";

import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { useLayoutEffect } from "react";

export function useProbe(...args: Parameters<typeof useHookFormAction>) {
  const { form, resetFormAndAction } = useHookFormAction(...args);
  ${effect}
  return form;
}
`;

  it.each([
    ["no reset", "useLayoutEffect(() => {}, [resetFormAndAction]);"],
    [
      "a reset outside the cleanup's effect",
      "useLayoutEffect(() => {}, []);\n  resetFormAndAction();",
    ],
  ])("refuses a form with %s", async (_case, effect) => {
    expect(await lint(formWith(effect), adminForm)).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-syntax",
        message: expect.stringContaining("resetFormAndAction()"),
      }),
    );
  });

  it("allows a form that resets in a useLayoutEffect cleanup", async () => {
    const effect =
      "useLayoutEffect(() => () => resetFormAndAction(), [resetFormAndAction]);";
    expect(await lint(formWith(effect), adminForm)).toEqual([]);
  });

  it("still refuses forwardRef there", async () => {
    const code = `import { forwardRef } from "react";\nexport const used = forwardRef;\n`;
    expect(await lint(code, adminForm)).toContainEqual(
      expect.objectContaining({ ruleId: "no-restricted-syntax" }),
    );
  });
});

describe("texts that staff send have a longest length", () => {
  const schemaFile = "src/lib/validation/probe.ts";
  const schemaOf = (text: string) =>
    `import * as z from "zod";\n\nexport const probe = z.object({ name: ${text} });\n`;

  it.each([
    "z.string()",
    "z.string().trim().min(1)",
    "z.string().optional()",
    "text",
    "text.trim()",
  ])("refuses %s", async (text) => {
    expect(await lint(schemaOf(text), schemaFile)).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-syntax",
        message: expect.stringContaining(".max("),
      }),
    );
  });

  it.each([
    "z.string().trim().max(60)",
    "z.string().length(6)",
    "text.trim().max(60)",
    "z.number()",
  ])("allows %s", async (text) => {
    expect(await lint(schemaOf(text), schemaFile)).toEqual([]);
  });

  it("still refuses forwardRef there", async () => {
    const code = `import { forwardRef } from "react";\nexport const used = forwardRef;\n`;
    expect(await lint(code, schemaFile)).toContainEqual(
      expect.objectContaining({ ruleId: "no-restricted-syntax" }),
    );
  });
});

describe("files the lint skips", () => {
  it.each([
    "src/components/react-bits/Aurora/index.tsx",
    "src/lib/db/migrations/probe/probe.ts",
    ".next/server/probe.js",
  ])("skips %s", async (filePath) => {
    expect(await eslint.isPathIgnored(filePath)).toBe(true);
  });
});

describe("Playwright tests find elements as a person does", () => {
  const spec = "tests/e2e/site/probe.spec.ts";
  const inTest = (body: string) =>
    `import { test } from "@playwright/test";\n\ntest("probe", async ({ page }) => {\n  ${body}\n});\n`;

  it.each([
    ["a CSS locator", `await page.locator(".save").click();`, "getByRole"],
    [
      "a wait for a CSS selector",
      `await page.waitForSelector(".save");`,
      "getByRole",
    ],
    [
      "an address without a scheme",
      `await page.goto("//example.com/");`,
      "relative",
    ],
    [
      "an absolute URL",
      `await page.goto("http://localhost:3000/");`,
      "relative",
    ],
    [
      "an absolute URL in a template",
      "await page.goto(`http://admin.localhost:${3000}/`);",
      "relative",
    ],
  ])("refuses %s", async (_case, body, rightWay) => {
    const messages = await lint(inTest(body), spec);
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "no-restricted-syntax",
        message: expect.stringContaining(rightWay),
      }),
    );
  });

  it("allows roles, text and relative URLs", async () => {
    const body = `await page.goto("/");\n  await page.getByRole("link", { name: "Inicio" }).click();`;
    expect(await lint(inTest(body), spec)).toEqual([]);
  });
});

describe("effects that copy a value", () => {
  it("refuses derived state kept by an effect", async () => {
    const code = `"use client";

import { useEffect, useState } from "react";

export function FullName({ first, last }: { first: string; last: string }) {
  const [fullName, setFullName] = useState("");
  useEffect(() => {
    setFullName(first + " " + last);
  }, [first, last]);
  return <p>{fullName}</p>;
}
`;
    const messages = await lint(code, "src/components/FullName/index.tsx");
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "react-you-might-not-need-an-effect/no-derived-state",
      }),
    );
  });
});

describe("skipped rules name the rule and give a reason", () => {
  const appFile = "src/lib/probe.ts";
  const readsSetting = "export const address = process.env.SITE_URL;";

  it("refuses a bare eslint-disable", async () => {
    const messages = await lint(
      `/* eslint-disable */\n${readsSetting}\n`,
      appFile,
    );
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "@eslint-community/eslint-comments/no-unlimited-disable",
      }),
    );
  });

  it("refuses a skipped rule without a reason", async () => {
    const messages = await lint(
      `// eslint-disable-next-line no-restricted-properties\n${readsSetting}\n`,
      appFile,
    );
    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: "@eslint-community/eslint-comments/require-description",
      }),
    );
  });

  it("allows a skipped rule with its reason", async () => {
    const messages = await lint(
      `// eslint-disable-next-line no-restricted-properties -- Next's own runtime value, not a setting\n${readsSetting}\n`,
      appFile,
    );
    expect(messages).toEqual([]);
  });
});

describe("comments name no tickets or ADRs", () => {
  it.each([
    [
      "a ticket in a line comment",
      "src/lib/probe.ts",
      "// Built for #123\nexport const a = 1;\n",
    ],
    [
      "an ADR in a block comment",
      "src/lib/probe.ts",
      "/* See ADR 0015 */\nexport const a = 1;\n",
    ],
    [
      "a ticket in a JSX comment",
      sitePage,
      "export const a = <p>{/* #45 */}</p>;\n",
    ],
    [
      "a ticket in a test",
      "tests/helpers/probe.ts",
      "// Covers #12\nexport const a = 1;\n",
    ],
    [
      "a ticket in a script",
      "scripts/probe.ts",
      "// For #12\nexport const a = 1;\n",
    ],
  ])("refuses %s", async (_case, filePath, code) => {
    expect(await lint(code, filePath)).toContainEqual(
      expect.objectContaining({ ruleId: "local/no-comment-references" }),
    );
  });

  it.each([
    [
      "a colour in a class name",
      'export const a = <p className="text-[#111]">a</p>;\n',
    ],
    ["an address in a string", 'export const a = "https://example.com/#1";\n'],
    ["a colour in a comment", "// The ink is #1f2937.\nexport const a = 1;\n"],
  ])("passes %s", async (_case, code) => {
    expect(await lint(code, sitePage)).toEqual([]);
  });
});

describe("components are one file each", () => {
  it("has no index.tsx outside the installers' folders", () => {
    const installed = /^src\/components\/(ui|react-bits)\//;
    const indexFiles = globSync("src/**/index.tsx").filter(
      (path) => !installed.test(path),
    );

    expect(indexFiles).toEqual([]);
  });
});
