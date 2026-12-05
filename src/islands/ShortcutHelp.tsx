/** Keyboard shortcut reference: a native <dialog> opened by "?", the header button or "help:open". */
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { bindShortcuts } from "../lib/shortcuts";
import "./overlay.css";

export interface HelpLabels {
  title: string;
  close: string;
  palette: string;
  nav: string;
  open: string;
  live: string;
  code: string;
  toggle: string;
  help: string;
  esc: string;
}

const Key = ({ children }: { children: string }) => <kbd class="ov-kbd">{children}</kbd>;
const Or = () => (
  <span class="or" aria-hidden="true">
    /
  </span>
);

export default function ShortcutHelp({ labels }: { labels: HelpLabels }) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [mod, setMod] = useState("Ctrl");

  useLayoutEffect(() => {
    if (/mac|iphone|ipad/i.test(navigator.platform)) setMod("⌘");
    const open = (returnTo?: HTMLElement | null) => {
      const d = ref.current;
      if (!d || d.open) return;
      opener.current = returnTo ?? (document.activeElement as HTMLElement | null);
      d.showModal();
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest?.("[data-open-help]")) open();
    };
    const onOpen = (e: Event) => open((e as CustomEvent<{ returnTo?: HTMLElement | null }>).detail?.returnTo);
    document.addEventListener("click", onClick);
    addEventListener("help:open", onOpen);
    document.querySelectorAll<HTMLElement>("[data-open-help]").forEach((b) => (b.hidden = false));
    const off = bindShortcuts({ "?": () => !document.querySelector("dialog[open]") && open() });
    return () => {
      document.removeEventListener("click", onClick);
      removeEventListener("help:open", onOpen);
      off();
    };
  }, []);

  const rows: [preact.ComponentChildren, string][] = [
    [
      <>
        <Key>{mod}</Key>
        <Key>K</Key>
        <Or />
        <Key>/</Key>
      </>,
      labels.palette,
    ],
    [
      <>
        <Key>←</Key>
        <Key>↑</Key>
        <Key>→</Key>
        <Key>↓</Key>
      </>,
      labels.nav,
    ],
    [<Key>Enter</Key>, labels.open],
    [<Key>L</Key>, labels.live],
    [<Key>C</Key>, labels.code],
    [<Key>G</Key>, labels.toggle],
    [<Key>?</Key>, labels.help],
    [<Key>Esc</Key>, labels.esc],
  ];

  return (
    <dialog
      ref={ref}
      class="overlay"
      data-help
      aria-labelledby="help-title"
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      onClose={() => {
        const back = opener.current;
        opener.current = null;
        if (back?.isConnected) back.focus();
      }}
    >
      <div class="help-head">
        <h2 id="help-title" class="help-title">
          {labels.title}
        </h2>
        <button type="button" class="help-close" onClick={() => ref.current?.close()}>
          {labels.close}
        </button>
      </div>
      <table class="help-table">
        <tbody>
          {rows.map(([keys, what]) => (
            <tr>
              <th scope="row">{keys}</th>
              <td>{what}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </dialog>
  );
}
