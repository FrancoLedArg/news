import eslintComments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import reactYouMightNotNeedAnEffect from "eslint-plugin-react-you-might-not-need-an-effect";

// A leading slash matches the package itself, never a folder of ours with that name.
const stackAlternatives = [
  {
    group: [
      "/lucide-react",
      "/react-icons",
      "react-icons/*",
      "@heroicons/*",
      "@tabler/icons-react",
      "@phosphor-icons/*",
    ],
    message: "Icons come from Hugeicons (@hugeicons/react).",
  },
  {
    group: [
      "@radix-ui/*",
      "/radix-ui",
      "@headlessui/*",
      "/react-aria-components",
    ],
    message:
      "Interactive parts are shadcn/ui components on Base UI (@base-ui/react).",
  },
  {
    group: ["/sonner", "/react-hot-toast", "/react-toastify"],
    message: "Toasts are shadcn's toast component, on Base UI (toast.add()).",
  },
  {
    group: [
      "/formik",
      "/react-final-form",
      "/final-form",
      "@tanstack/react-form",
    ],
    message:
      "Forms use React Hook Form, with useHookFormAction when they save through an action.",
  },
  {
    group: [
      "@prisma/client",
      "/prisma",
      "/kysely",
      "/typeorm",
      "/sequelize",
      "/knex",
      "/mongoose",
      "/postgres",
    ],
    message: "The database is reached through Drizzle (@/lib/db).",
  },
  {
    group: ["/framer-motion", "/react-spring", "@react-spring/*"],
    message: "Animation uses motion, imported from motion/react.",
  },
  {
    group: ["/yup", "/joi", "/valibot", "/superstruct"],
    message: "Outside data is parsed with zod.",
  },
  {
    group: ["/next-auth", "next-auth/*", "@auth/*", "/lucia", "@clerk/*"],
    message:
      "Login is Better Auth: authClient in the browser, auth on the server.",
  },
  {
    group: [
      "@tiptap/*",
      "/slate",
      "/slate-react",
      "/draft-js",
      "/quill",
      "/react-quill",
    ],
    message: "The editor is Lexical.",
  },
  {
    group: ["/nodemailer", "@sendgrid/*", "/mailgun.js"],
    message: "Email is sent with resend.",
  },
];

const fieldControls = {
  regex: "(^|/)components/ui/(input|textarea|input-group)$",
  message:
    "Controls are shared components: a form's fields, in @/components/form, read useFormContext (TextField); a list's controls, in @/components, their URL param (SearchField).",
};

const databaseInPages = {
  regex: "(^|/)lib/db(/|$)",
  message:
    "A page reads the database through a function in src/data, which checks who is asking.",
};

const refMessage = "In React 19 ref is a prop: pass it as the ref prop.";
const contextMessage = "Read context with use(Context), React 19's form.";

const preReact19Apis = {
  syntax: [
    {
      selector:
        "ImportDeclaration[source.value='react'] > ImportSpecifier[imported.name='forwardRef']",
      message: refMessage,
    },
    {
      selector:
        "ImportDeclaration[source.value='react'] > ImportSpecifier[imported.name='useContext']",
      message: contextMessage,
    },
  ],
  properties: [
    { object: "React", property: "forwardRef", message: refMessage },
    { object: "React", property: "useContext", message: contextMessage },
  ],
};

const syntaxEverywhere = [
  ...preReact19Apis.syntax,
  {
    selector:
      "Literal[value=/^(rsc$|next-(action|router|url|hmr)|x-(action|middleware|nextjs)-)/i]",
    message:
      "This header is internal to Next and can change in any version: use an approach Next has documented.",
  },
];

const relativeUrlMessage =
  "Use a relative URL: the project's baseURL sets the address.";

// Ticket and ADR numbers go stale while the code stays.
const noCommentReferences = {
  meta: {
    type: "suggestion",
    messages: {
      reference:
        "Comments name no tickets or ADRs: say the why in the comment itself.",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (/#\d+(?![\da-f])|\bADR[ -]?\d/i.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: "reference" });
          }
        }
      },
    };
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  reactYouMightNotNeedAnEffect.configs.strict,
  {
    plugins: eslintComments.recommended.plugins,
    rules: {
      "@eslint-community/eslint-comments/require-description": "error",
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
    },
  },
  {
    rules: {
      "no-restricted-imports": ["error", { patterns: stackAlternatives }],
      "no-restricted-syntax": ["error", ...syntaxEverywhere],
      "no-restricted-properties": ["error", ...preReact19Apis.properties],
    },
  },
  {
    files: ["src/**", "tests/**", "scripts/**"],
    plugins: {
      local: { rules: { "no-comment-references": noCommentReferences } },
    },
    rules: { "local/no-comment-references": "error" },
  },
  {
    files: ["src/**"],
    ignores: ["src/env.ts"],
    rules: {
      // A rule set again for some files replaces its options, so the React ones repeat.
      "no-restricted-properties": [
        "error",
        ...preReact19Apis.properties,
        {
          object: "process",
          property: "env",
          message:
            "Read settings through env from @/env, where src/env.ts checks them.",
        },
      ],
    },
  },
  {
    files: ["src/app/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...stackAlternatives, fieldControls, databaseInPages] },
      ],
    },
  },
  {
    // A route handler that saves does its own database work, as an action does.
    files: ["src/app/api/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: stackAlternatives }],
    },
  },
  {
    files: ["src/lib/validation/**"],
    // A post's text has its limit on the whole of it.
    ignores: ["src/lib/validation/postBody.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...syntaxEverywhere,
        ...[
          "Property > CallExpression.value:has(CallExpression[callee.object.name='z'][callee.property.name='string'], MemberExpression[object.name='text']):not(:has(MemberExpression[property.name=/^(max|length)$/]))",
          "ObjectExpression > Property > Identifier.value[name='text']",
        ].map((selector) => ({
          selector,
          message:
            "Every text has a longest length: add .max(n, { error, abort: true }). Franco decides the number.",
        })),
      ],
    },
  },
  {
    files: ["src/app/(admin)/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...syntaxEverywhere,
        {
          selector:
            "Program:not(:has(CallExpression[callee.name='useLayoutEffect'] CallExpression[callee.name='resetFormAndAction'])) CallExpression[callee.name='useHookFormAction']",
          message:
            "Next hides a page instead of unmounting it: call resetFormAndAction() in a useLayoutEffect cleanup, so the form opens with what is saved.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...stackAlternatives,
            fieldControls,
            databaseInPages,
            {
              regex: "(^|/)components/react-bits(/|$)",
              message:
                "The admin uses only the design system: shadcn/ui components on Base UI.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tests/e2e/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...syntaxEverywhere,
        {
          selector:
            "CallExpression[callee.property.name=/^(locator|waitForSelector|[$][$]?)$/]",
          message:
            "Find elements as a person does: getByRole, getByText or getByLabel.",
        },
        {
          selector:
            "CallExpression[callee.property.name='goto'][arguments.0.value=/^([a-z]+:|\\/\\/)/i]",
          message: relativeUrlMessage,
        },
        {
          selector:
            "CallExpression[callee.property.name='goto'][arguments.0.quasis.0.value.raw=/^([a-z]+:|\\/\\/)/i]",
          message: relativeUrlMessage,
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "test-results/**",
    "playwright-report/**",
    "src/lib/db/migrations/**",
    // Kept exactly as its installer writes it.
    "src/components/react-bits/**",
    // Installed agent skills and agent worktrees, not app code.
    ".agents/**",
    ".claude/**",
  ]),
]);

export default eslintConfig;
