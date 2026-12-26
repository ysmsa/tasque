import React from "react";
import ReactDOM from "react-dom/client";
import "./i18n";
import "./styles/theme.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/pages.css";
import "./styles/tasks.css";
import "./styles/phase3.css";
import "./styles/schedule.css";
import { App } from "./App";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
