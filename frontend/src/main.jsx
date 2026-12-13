import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { AppConfigProvider } from "./contexts/AppConfigContext";
import { AuthProvider } from "./contexts/AuthContext";
import { RouterProvider } from "./contexts/RouterContext";

createRoot(document.getElementById("root")).render(
  <RouterProvider>
    <AppConfigProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AppConfigProvider>
  </RouterProvider>
);
