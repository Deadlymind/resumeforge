"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";
import { Direction } from "radix-ui";
import { useLocale } from "@/use-locale";

export function ThemeProvider(props: ComponentProps<typeof NextThemesProvider>) {
  const lang = useLocale();
  // Radix uses context for keyboard navigation and portalled menus.
  return (
    <Direction.Provider dir={lang === "ar" || lang === "ur" ? "rtl" : "ltr"}>
      <NextThemesProvider {...props} />
    </Direction.Provider>
  );
}
