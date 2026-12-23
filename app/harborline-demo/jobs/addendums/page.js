import { jsx as _jsx } from "react/jsx-runtime";
import { Suspense } from "react";
import AddendumsWorkspace from "@/ScopeOfWork";
export default function Page() {
    return _jsx(Suspense, { fallback: _jsx("p", { children: "Opening Scope of Work\u2026" }), children: _jsx(AddendumsWorkspace, {}) });
}
