"use client";
import { useSyncExternalStore } from "react";

const never = () => () => undefined;
/** False in the markup from the server and in the first moment, true once the browser has taken over. */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
