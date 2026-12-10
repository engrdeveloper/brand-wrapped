import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/fraunces/600.css";
import "@fontsource/fraunces/800.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ConnectPage } from "./pages/Connect";
import { DashboardPage } from "./pages/Dashboard";
import { DemoPage, Home } from "./pages/Home";
import { DataDeletionPage, PrivacyPage, TermsPage } from "./pages/Legal";
import { SharePage } from "./pages/SharePage";
import { StoryPage } from "./pages/Story";
import { Layout } from "./components/Layout";
import { Link } from "react-router-dom";

function NotFound() {
  return (
    <Layout>
      <div className="center-box">
        <h2>Page not found</h2>
        <Link className="btn" to="/">
          Home
        </Link>
      </div>
    </Layout>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/wrap/:source/:id" element={<StoryPage />} />
        <Route path="/dashboard/:source/:id" element={<DashboardPage />} />
        <Route path="/connect" element={<ConnectPage />} />
        <Route path="/s/:slug" element={<SharePage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/data-deletion" element={<DataDeletionPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
