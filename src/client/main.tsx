import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Global styles first: CSS loads in import order, and component styles (e.g. sling/sling.css,
// imported by App's components) must come after ui/ui.css so their rules win at equal specificity.
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "./styles.css";
import "./ui/tokens.css";
import "./ui/ui.css";
import { App } from "./App";
import { ConfirmProvider } from "./ui/aria";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfirmProvider>
      <App />
    </ConfirmProvider>
  </StrictMode>,
);
