import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { LanguageProvider } from "./context/LanguageContext.jsx";

// Register Service Worker for offline PWA capabilities
if ("serviceWorker" in navigator && import.meta.env.MODE !== "test") {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => console.log("JanSync Service Worker active:", reg.scope))
      .catch((err) => console.warn("Service Worker registration notice:", err));
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>
);
