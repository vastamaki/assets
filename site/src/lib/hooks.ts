import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const listen = (heard: () => void) => {
  window.addEventListener("hashchange", heard);
  return () => window.removeEventListener("hashchange", heard);
};

export function useRoute(): string {
  return useSyncExternalStore(
    listen,
    () => window.location.hash.replace(/^#/, ""),
    () => "",
  );
}

export function useDark(): [boolean, () => void] {
  const [dark, setDark] = useState(() => {
    const kept = localStorage.getItem("dark");
    return kept ? kept === "1" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  useEffect(() => {
    document.documentElement.toggleAttribute("data-dark", dark);
  }, [dark]);
  const toggle = useCallback(() => {
    setDark((was) => {
      localStorage.setItem("dark", was ? "0" : "1");
      return !was;
    });
  }, []);
  return [dark, toggle];
}

export function useDone(): [string | null, (what: string) => void] {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 1600);
    return () => clearTimeout(timer);
  }, [done]);
  return [done, setDone];
}

export function useEvent<Args extends unknown[], Result>(fn: (...args: Args) => Result): (...args: Args) => Result {
  const latest = useRef(fn);
  latest.current = fn;
  return useCallback((...args: Args) => latest.current(...args), []);
}
