import { createRoot } from "react-dom/client";
import { App } from "./App";
import { PALETTES, applyTheme, savedPalette, theme } from "./theme";
import "./styles.css";

applyTheme(theme(PALETTES[savedPalette()]));

createRoot(document.getElementById("root")!).render(<App />);
