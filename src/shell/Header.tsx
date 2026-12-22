"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageMenu } from "@/app/language";
import { LoadoutButton } from "@/kit";
import { Menu, MenuLink } from "@/parts/Menu";
import { PAGES } from "./pages";
import { ThemeButton } from "./ThemeButton";

const SHOWN = PAGES.filter((page) => page.href !== "/" && page.href !== "/privacy/");

export function Header() {
  const here = usePathname();
  return (
    <header className="site-head">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="wrap">
        <Link href="/" className="brand" translate="no">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small drawing that needs no resizing */}
          <img src="/icon.svg" alt="" width={36} height={36} />
          ResumeForge
        </Link>
        <nav className="site-nav" aria-label="Main">
          {SHOWN.map((page) => (
            <Link key={page.href} href={page.href} aria-current={here === page.href ? "page" : undefined}>
              {page.title}
            </Link>
          ))}
        </nav>
        <div className="site-tools">
          <LanguageMenu />
          <ThemeButton />
          <Menu label="Open menu" className="icon-button site-menu" button={<MenuIcon size={21} strokeWidth={1.8} aria-hidden="true" />}>
            {PAGES.map((page) => (
              <MenuLink key={page.href} href={page.href} current={here === page.href}>
                {page.title}
              </MenuLink>
            ))}
          </Menu>
          <LoadoutButton />
        </div>
      </div>
    </header>
  );
}
