import { RovingTabIndexExtension } from "@lexical/a11y";
import { ClipboardDOMImportExtension } from "@lexical/clipboard";
import {
  computed,
  EditorStateExtension,
  KeyboardShortcutsExtension,
} from "@lexical/extension";
import { HistoryExtension } from "@lexical/history";
import {
  BlockSchema,
  defineImportRule,
  DOMImportExtension,
  sel,
} from "@lexical/html";
import { $isLinkNode, LinkExtension, LinkNode } from "@lexical/link";
import {
  $isListItemNode,
  $isListNode,
  ListExtension,
  ListItemNode,
  ListNode,
} from "@lexical/list";
import {
  BOLD_STAR,
  HEADING,
  ITALIC_STAR,
  ORDERED_LIST,
  registerMarkdownShortcuts,
  UNORDERED_LIST,
} from "@lexical/markdown";
import {
  $createHeadingNode,
  $isHeadingNode,
  HeadingAnnounceExtension,
  HeadingNode,
  QuoteNode,
  RichTextExtension,
} from "@lexical/rich-text";
import {
  $createLineBreakNode,
  $createParagraphNode,
  $findMatchingParent,
  $getSelection,
  $isElementNode,
  $isNodeSelection,
  $isParagraphNode,
  $isRangeSelection,
  configExtension,
  CONTROL_OR_META,
  createCommand,
  defineExtension,
  IS_BOLD,
  IS_ITALIC,
  mergeRegister,
  ParagraphNode,
  TextNode,
  type ElementNode,
} from "lexical";

import { webAddressSchema } from "@/lib/validation/postBody";

import { CardNodesExtension } from "./cardNodes";

export const openLinkCommand = createCommand<KeyboardEvent>("OPEN_LINK");

export function $unwrapLink(link: LinkNode) {
  for (const child of link.getChildren()) link.insertBefore(child);
  link.remove();
}

// A paragraph, a subtitle or a list's item holds only words and links, on the left.
function $cleanBlock(block: ElementNode) {
  if (block.getFormatType() !== "") block.setFormat("");
  if (block.getIndent() !== 0) block.setIndent(0);

  for (const child of block.getChildren()) {
    // Lexical keeps a nested list in an item of its own, and clearing its indent takes it out.
    const isNestedList =
      $isListItemNode(block) && $isListNode(child) && !child.isEmpty();
    if (!$isElementNode(child) || child.isInline() || isNestedList) continue;
    // Another block in it, which only a paste can bring, becomes lines of it.
    if (!child.isEmpty()) {
      if (child.getPreviousSibling())
        child.insertBefore($createLineBreakNode());
      child.getNextSibling()?.insertBefore($createLineBreakNode());
    }
    for (const inner of child.getChildren()) child.insertBefore(inner);
    child.remove();
  }
}

// One rule for what is pasted, typed as a shortcut or asked for by a key: it becomes what the site shows.
const OnlyWhatTheSiteShowsExtension = defineExtension({
  name: "botica/only-what-the-site-shows",
  dependencies: [
    RichTextExtension,
    ListExtension,
    LinkExtension,
    ClipboardDOMImportExtension,
    configExtension(DOMImportExtension, {
      rules: [
        defineImportRule({
          name: "botica/blockquote",
          match: sel.tag("blockquote"),
          $import: (context, element) =>
            context.$importChildren(element, { schema: BlockSchema }),
        }),
        // A page can hold whole paragraphs, lists or tables in a title, and a subtitle only holds words.
        defineImportRule({
          name: "botica/heading",
          match: sel.tag("h1", "h2", "h3", "h4", "h5", "h6"),
          $import: (context, element) =>
            context
              .$importChildren(element, { schema: BlockSchema })
              .map((block) =>
                $isParagraphNode(block)
                  ? $createHeadingNode("h2").append(...block.getChildren())
                  : block,
              ),
        }),
      ],
    }),
  ],
  register: (editor) =>
    mergeRegister(
      editor.registerNodeTransform(TextNode, (text) => {
        const format = text.getFormat() & (IS_BOLD | IS_ITALIC);
        if (text.getFormat() !== format) text.setFormat(format);
        if (text.getStyle() !== "") text.setStyle("");
      }),
      editor.registerNodeTransform(ParagraphNode, $cleanBlock),
      editor.registerNodeTransform(HeadingNode, (heading) => {
        if (heading.getTag() !== "h2") heading.setTag("h2");
        $cleanBlock(heading);
      }),
      editor.registerNodeTransform(ListNode, (list) => {
        if (list.getListType() === "check") list.setListType("bullet");
      }),
      editor.registerNodeTransform(ListItemNode, $cleanBlock),
      editor.registerNodeTransform(QuoteNode, (quote) => {
        quote.replace($createParagraphNode(), true);
      }),
      editor.registerNodeTransform(LinkNode, (link) => {
        const { data: url } = webAddressSchema.safeParse(link.getURL());
        // Nor a link inside another one.
        if (!url || $isLinkNode(link.getParent())) $unwrapLink(link);
        else if (url !== link.getURL()) link.setURL(url);
      }),
    ),
});

const ShortcutsExtension = defineExtension({
  name: "botica/shortcuts",
  dependencies: [
    RichTextExtension,
    ListExtension,
    configExtension(KeyboardShortcutsExtension, {
      shortcuts: {
        link: {
          key: "k",
          modifiers: CONTROL_OR_META,
          command: openLinkCommand,
        },
      },
    }),
  ],
  register: (editor) =>
    registerMarkdownShortcuts(editor, [
      { ...HEADING, regExp: /^(##)\s/ },
      { ...UNORDERED_LIST, regExp: /^(\s*)-\s/ },
      { ...ORDERED_LIST, regExp: /^(\s*)(1)\.\s/ },
      BOLD_STAR,
      ITALIC_STAR,
    ]),
});

export const ToolbarStateExtension = defineExtension({
  name: "botica/toolbar-state",
  dependencies: [EditorStateExtension],
  build(editor, _config, state) {
    const editorState = state.getDependency(EditorStateExtension).output;
    const selection = computed(() =>
      editorState.value.read(
        () => {
          const selection = $getSelection();
          if (!$isRangeSelection(selection)) {
            return {
              block: "paragraph",
              isBold: false,
              isItalic: false,
              isCard: $isNodeSelection(selection),
            };
          }
          const block = $findMatchingParent(
            selection.anchor.getNode(),
            (node) => $isHeadingNode(node) || $isListNode(node),
          );
          return {
            block: $isHeadingNode(block)
              ? "subtitle"
              : $isListNode(block)
                ? block.getListType()
                : "paragraph",
            isBold: selection.hasFormat("bold"),
            isItalic: selection.hasFormat("italic"),
            isCard: false,
          };
        },
        { editor },
      ),
    );
    return {
      block: computed(() => selection.value.block),
      isBold: computed(() => selection.value.isBold),
      isItalic: computed(() => selection.value.isItalic),
      // A card selected, or someone in one of its fields.
      isCard: computed(() => selection.value.isCard),
    };
  },
});

export const PostTextExtension = defineExtension({
  name: "botica/post-text",
  namespace: "botica-post-text",
  theme: {
    paragraph: "mb-3",
    heading: {
      h2: "mt-6 mb-2 text-base font-medium first:mt-0 max-md:text-lg max-md:leading-6",
    },
    list: { ul: "mb-3 list-disc ps-5", ol: "mb-3 list-decimal ps-5" },
    link: "underline underline-offset-2",
    // The cursor's place before a first card or after a last one, where there is no line yet.
    blockCursor:
      "pointer-events-none -mb-px h-px w-5 animate-pulse bg-foreground",
  },
  dependencies: [
    RichTextExtension,
    HistoryExtension,
    OnlyWhatTheSiteShowsExtension,
    ShortcutsExtension,
    ToolbarStateExtension,
    CardNodesExtension,
    RovingTabIndexExtension,
    configExtension(HeadingAnnounceExtension, {
      created: "Subtítulo",
      destroyed: "Subtítulo quitado",
    }),
  ],
});
