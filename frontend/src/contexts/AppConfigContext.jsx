import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../services/api";
import { DEFAULT_APP_CONFIG } from "../constants/events";

const AppConfigContext = createContext(DEFAULT_APP_CONFIG);

export function AppConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULT_APP_CONFIG);

  useEffect(() => {
    let active = true;
    api
      .get("/config")
      .then((serverCfg) => {
        if (active && serverCfg && typeof serverCfg === "object") {
          setConfig((prev) => ({ ...prev, ...serverCfg }));
        }
      })
      .catch(() => {
        // Keep frontend .env fallback values cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppConfigContext.Provider value={config}>
      {children}
    </AppConfigContext.Provider>
  );
}

export function useAppConfig() {
  return useContext(AppConfigContext);
}
