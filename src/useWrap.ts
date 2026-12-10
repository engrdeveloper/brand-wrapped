import { useEffect, useState } from "react";
import { api, type WrapPayload } from "./api";

export type WrapState =
  | { status: "loading"; progress?: string }
  | { status: "error"; error: string }
  | { status: "ready"; data: WrapPayload };

export function useWrap(source: string | undefined, id: string | undefined): WrapState {
  const [state, setState] = useState<WrapState>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setState({ status: "loading" });
    if (!id) return;
    if (source === "demo") {
      api
        .demo(id)
        .then((data) => alive && setState({ status: "ready", data }))
        .catch((e: Error) => alive && setState({ status: "error", error: e.message }));
    } else {
      const poll = () =>
        api
          .wrap(id)
          .then((w) => {
            if (!alive) return;
            if (w.status === "ready" && w.digest && w.recap) setState({ status: "ready", data: { digest: w.digest, recap: w.recap } });
            else if (w.status === "error") setState({ status: "error", error: w.error ?? "Sync failed" });
            else {
              setState({ status: "loading", progress: w.progress ?? "Syncing with Meta" });
              timer = setTimeout(poll, 2000);
            }
          })
          .catch((e: Error) => alive && setState({ status: "error", error: e.message }));
      poll();
    }
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [source, id]);
  return state;
}
