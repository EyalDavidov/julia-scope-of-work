import { jsx as _jsx } from "react/jsx-runtime";
import "@/styles/studio.css";
import "@/styles/studio-forms.css";
import "@/styles/studio-overlays.css";
import "../styles.css";
export const metadata = { title: "Scope of Work · Julia AI" };
export default function Layout({ children }) {
    return _jsx("html", { lang: "en", children: _jsx("body", { style: { margin: 0 }, children: children }) });
}
