"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Link01Icon } from "@hugeicons/core-free-icons";
import { $createLinkNode, $isLinkNode, $toggleLink } from "@lexical/link";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { createDOMRange } from "@lexical/selection";
import {
  $createTextNode,
  $findMatchingParent,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  CLICK_COMMAND,
  COMMAND_PRIORITY_BEFORE_EDITOR,
  COMMAND_PRIORITY_EDITOR,
  isDOMNode,
  mergeRegister,
  type NodeKey,
} from "lexical";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { FormProvider, useForm } from "react-hook-form";
import * as z from "zod";

import { TextField } from "@/components/form/TextField";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { webAddressSchema } from "@/lib/validation/postBody";
import { text } from "@/lib/validation/text";

import { $unwrapLink, openLinkCommand } from "../_utils/postTextExtension";

import { ToolbarButton } from "./ToolbarButton";

const linkSchema = z.object({
  text: text.regex(/\S/, { error: "Escriba el texto del enlace." }),
  url: webAddressSchema,
});

type LinkValues = z.infer<typeof linkSchema>;

type Target = {
  linkKey: NodeKey | null;
  text: string;
  anchor: Element | Range | null;
};

// The Enlace button and the window it opens, which Ctrl+K and a click on a link open too.
export function LinkWindow({ disabled }: { disabled: boolean }) {
  const [editor] = useLexicalComposerContext();
  const form = useForm<LinkValues>({
    defaultValues: { text: "", url: "" },
    resolver: zodResolver(linkSchema),
    // Its own focus comes back on a timer, and takes it from someone already typing.
    shouldFocusError: false,
  });
  const { reset } = form;
  const formRef = useRef<HTMLFormElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  // What the window was opened on: the link that holds the selection, or the selection a new one goes in.
  const [target, setTarget] = useState<Target | null>(null);

  // Next hides a page instead of unmounting it, so without this Back brings the window back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  const $open = useCallback(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) return;
    const { anchor, focus } = selection;
    const [link, otherLink] = [anchor, focus].map((point) =>
      $findMatchingParent(point.getNode(), $isLinkNode),
    );
    // One line, as the field shows it, to tell later whether it was changed.
    const inOneLine = (text: string) => text.replace(/\n+/g, " ");

    if (link?.is(otherLink)) {
      const text = inOneLine(link.getTextContent());
      setTarget({
        linkKey: link.getKey(),
        text,
        anchor: editor.getElementByKey(link.getKey()),
      });
      reset({ text, url: link.getURL() });
    } else {
      const text = inOneLine(selection.getTextContent());
      const range = createDOMRange(
        editor,
        anchor.getNode(),
        anchor.offset,
        focus.getNode(),
        focus.offset,
      );
      setTarget({
        linkKey: null,
        text,
        // A cursor in an empty paragraph has no place of its own on screen.
        anchor: range?.getClientRects().length
          ? range
          : editor.getElementByKey(anchor.key),
      });
      reset({ text, url: "" });
    }
    setIsOpen(true);
  }, [editor, reset]);

  useEffect(
    () =>
      mergeRegister(
        editor.registerCommand(
          openLinkCommand,
          (event) => {
            event.preventDefault();
            $open();
            return true;
          },
          COMMAND_PRIORITY_EDITOR,
        ),
        editor.registerCommand(
          CLICK_COMMAND,
          ({ target: clicked }) => {
            const selection = $getSelection();
            const node = isDOMNode(clicked)
              ? $getNearestNodeFromDOMNode(clicked)
              : null;
            // Selecting part of a link with the mouse ends in a click too.
            if (
              !node ||
              !$findMatchingParent(node, $isLinkNode) ||
              !selection?.isCollapsed()
            ) {
              return false;
            }
            $open();
            return true;
          },
          COMMAND_PRIORITY_BEFORE_EDITOR,
        ),
      ),
    [editor, $open],
  );

  // Not after a click outside, which has its own place for the focus.
  function close() {
    setIsOpen(false);
    editor.focus();
  }

  function save({ text, url }: LinkValues) {
    editor.update(() => {
      const selection = $getSelection();
      if (target?.linkKey) {
        const link = $getNodeByKey(target.linkKey);
        if (!$isLinkNode(link)) return;
        link.setURL(url);
        if (text === target.text) return;
        const first = link.getFirstDescendant();
        const format = $isTextNode(first) ? first.getFormat() : 0;
        const newText = $createTextNode(text).setFormat(format);
        link.splice(0, link.getChildrenSize(), [newText]);
        newText.selectEnd();
      } else if ($isRangeSelection(selection)) {
        if (!selection.isCollapsed() && text === target?.text) {
          $toggleLink(url);
          // With the words still selected, a click on the new link would not open it.
          $getSelection()?.getNodes().at(-1)?.selectEnd();
          return;
        }
        const newText = $createTextNode(text).setFormat(selection.format);
        selection.insertNodes([$createLinkNode(url).append(newText)]);
      }
    });
    close();
  }

  function remove() {
    editor.update(() => {
      const link = target?.linkKey ? $getNodeByKey(target.linkKey) : null;
      if ($isLinkNode(link)) $unwrapLink(link);
    });
    close();
  }

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open, { reason }) => {
        if (open) editor.focus(() => editor.read($open));
        else if (reason === "escape-key" || reason === "trigger-press") close();
        else setIsOpen(false);
      }}
    >
      <PopoverTrigger
        disabled={disabled}
        render={<ToolbarButton label="Enlace (Ctrl+K)" icon={Link01Icon} />}
      />
      <PopoverContent
        anchor={target?.anchor}
        align="start"
        sideOffset={8}
        aria-label="Enlace"
        className="w-80 rounded-lg p-3"
        initialFocus={() => {
          const field = formRef.current?.elements.namedItem(
            target?.text ? "url" : "text",
          );
          return field instanceof HTMLElement ? field : true;
        }}
        finalFocus={false}
      >
        <FormProvider {...form}>
          <form
            ref={formRef}
            noValidate
            className="flex flex-col gap-3"
            onSubmit={form.handleSubmit(save, () =>
              form.trigger(undefined, { shouldFocus: true }),
            )}
          >
            <TextField<LinkValues>
              name="text"
              label="Texto"
              autoComplete="off"
            />
            <TextField<LinkValues>
              name="url"
              label="Dirección web"
              type="url"
              autoComplete="off"
            />
            <div className="flex justify-end gap-2 pt-1">
              {target?.linkKey ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="me-auto text-destructive"
                  onClick={remove}
                >
                  Quitar enlace
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onClick={close}>
                Cancelar
              </Button>
              <Button type="submit" size="sm">
                Guardar
              </Button>
            </div>
          </form>
        </FormProvider>
      </PopoverContent>
    </Popover>
  );
}
