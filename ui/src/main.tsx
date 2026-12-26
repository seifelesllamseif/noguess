import { createRoot } from "react-dom/client"
import App from "@/app"
import "./page.css"

// A key an input method takes, to write a word in Japanese or Chinese, is its own: Enter there sends nothing yet. Safari says so by the number alone.
addEventListener("keydown", (e) => { if (e.isComposing || e.keyCode === 229) e.stopImmediatePropagation() }, true)

createRoot(document.getElementById("root")!).render(<App />)
