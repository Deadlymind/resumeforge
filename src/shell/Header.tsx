"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { LanguageMenu } from "@/app/language";
import { DesignSwitch } from "@/design/DesignSwitch";
import { LoadoutButton } from "@/kit";
import { PAGES } from "./pages";
import { ThemeButton } from "./ThemeButton";

const SHOWN = PAGES.filter((page) => page.href !== "/" && page.href !== "/privacy/");

function Links({ pages, onFollow }: { pages: readonly (typeof PAGES)[number][]; onFollow?: () => void }) {
  const here = usePathname();
  return pages.map(({ href, title }) => (
    <Link key={href} href={href} aria-current={here === href ? "page" : undefined} onClick={onFollow}>
      {title}
    </Link>
  ));
}

/** `tight` is for a page that fills the window. It is a class of its own: `:has()` would only see the page once it is there. */
export function Header({ tight }: { tight?: boolean }) {
  const menu = useRef<HTMLElement>(null);
  return (
    <header className={tight ? "site-head is-tight" : "site-head"}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="wrap">
        <Link href="/" className="brand" translate="no">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small drawing that needs no resizing */}
          <img src="/kit/icons/resumeforge.svg" alt="" width={36} height={36} />
          <span>ResumeForge</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          <Links pages={SHOWN} />
        </nav>
        <div className="site-tools">
          <DesignSwitch here="new" />
          <LanguageMenu />
          <ThemeButton />
          <button type="button" className="icon-button menu-button" aria-label="Menu" title="Menu" popoverTarget="page-menu">
            <MenuIcon size={21} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <LoadoutButton />
        </div>
        {/* Next to its button, so that the Tab key leads from one to the other. */}
        <nav ref={menu} id="page-menu" popover="auto" className="menu page-menu" aria-label="Menu">
          <Links pages={PAGES} onFollow={() => menu.current?.hidePopover()} />
          <hr />
          <DesignSwitch here="new" row />
        </nav>
      </div>
    </header>
  );
}
