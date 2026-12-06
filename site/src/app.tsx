import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect } from "react";
import { Library } from "./components/library";
import { Logo } from "./components/logo";
import { IconButton } from "./components/ui";
import { Editor } from "./editor/editor";
import { useDark, useRoute } from "./lib/hooks";

const REPO = "https://github.com/vastamaki/assets";
const HOME = "https://vastamaki.dev";

export function App() {
  const route = useRoute();
  const [dark, toggleDark] = useDark();
  const editing = route.startsWith("/edit");
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll to the top when switching between library and editor
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [editing]);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-6 border-b border-line bg-bg/85 px-5 backdrop-blur-md sm:px-8">
        <a href="#/" className="group flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight">
          <Logo className="size-7 -rotate-6" />
          assets
        </a>
        <nav className="flex items-center gap-1 text-sm" aria-label="Main">
          <NavLink href="#/" current={!editing}>
            Library
          </NavLink>
          <NavLink href="#/edit" current={editing}>
            Editor
          </NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <a href={HOME} className="hidden rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink sm:block">
            vastamaki.dev
          </a>
          <a href={REPO} className="hidden rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink sm:block">
            GitHub
          </a>
          <IconButton label={dark ? "Switch to light" : "Switch to dark"} onClick={toggleDark}>
            {dark ? <HugeiconsIcon icon={Sun03Icon} /> : <HugeiconsIcon icon={Moon02Icon} />}
          </IconButton>
        </div>
      </header>
      {editing ? (
        <Editor start={route.slice("/edit".length).replace(/^\//, "")} />
      ) : (
        <Library route={route} dark={dark} />
      )}
    </div>
  );
}

function NavLink({ href, current, children }: { href: string; current: boolean; children: string }) {
  return (
    <a
      href={href}
      aria-current={current ? "page" : undefined}
      className="rounded-full px-3 py-1.5 text-muted transition-colors hover:text-ink aria-[current]:bg-sunk aria-[current]:text-ink"
    >
      {children}
    </a>
  );
}
