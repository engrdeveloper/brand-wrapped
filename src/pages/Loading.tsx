import { Link } from "react-router-dom";
import type { WrapState } from "../useWrap";
import { Layout } from "../components/Layout";

export function Loading({ state }: { state: WrapState }) {
  return (
    <Layout>
      <div className="center-box" data-testid="loading">
        {state.status === "error" ? (
          <>
            <h2>That didn't work</h2>
            <p>{state.error}</p>
            <Link className="btn" to="/demo">
              Try a demo brand
            </Link>
          </>
        ) : (
          <>
            <div className="spinner" />
            <p>{state.status === "loading" && state.progress ? state.progress : "Wrapping your year…"}</p>
          </>
        )}
      </div>
    </Layout>
  );
}
