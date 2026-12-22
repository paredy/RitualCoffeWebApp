import { useEffect, useState } from "react";
import { fetchPublicMenu } from "../api/publicMenuApi";
import type { PublicMenu } from "../types/publicMenu";
import { DEFAULT_MENU_GROUPS } from "../types/menu";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: PublicMenu };

export function usePublicMenu({ enabled = true }: { enabled?: boolean } = {}) {
  const [state, setState] = useState<State>(enabled
    ? { status: "loading" }
    : { status: "ready", data: { categories: [], products: [], groups: DEFAULT_MENU_GROUPS } });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void fetchPublicMenu(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      },
      () => {
        if (!controller.signal.aborted) {
          controller.abort();
          setState({
            status: "error",
            message:
              "No pudimos cargar el menú. Comprueba tu conexión e inténtalo de nuevo.",
          });
        }
      },
    );
    return () => controller.abort();
  }, [attempt, enabled]);
  function reload() {
    if (!enabled) return;
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }
  return { state, reload };
}
