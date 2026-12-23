"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ScopeDefinitionEditor } from "@/ScopeOfWork";
import { StudioRoot, OutlineButton, Select } from "@/components/studio";
import { transact } from "@/demo/store";
import { scopeDefinitionFromTemplate } from "@/lib/scope-of-work";
export default function Templates() {
    const [rows, setRows] = useState([]);
    const [selected, setSelected] = useState();
    const [message, setMessage] = useState("");
    useEffect(() => {
        void transact((db) => db.templates).then((list) => {
            setRows(list);
            setSelected(list[0]);
        });
    }, []);
    return (_jsx(StudioRoot, { children: _jsxs("main", { style: { maxWidth: 880, margin: "0 auto", padding: 24 }, children: [_jsx(Link, { href: "/harborline-demo/jobs/addendums", children: "Back to Scope of Work" }), _jsx("h1", { children: "Project Templates" }), selected && (_jsxs(_Fragment, { children: [_jsx(Select, { label: "Project template", value: selected.id, options: rows.map((row) => ({ value: row.id, label: row.name })), onChange: (id) => {
                                setSelected(rows.find((row) => row.id === id));
                                setMessage("");
                            } }), _jsx(ScopeDefinitionEditor, { authorVariables: true, value: scopeDefinitionFromTemplate(selected), onChange: (scopeDefinition) => {
                                setSelected({ ...selected, scopeDefinition });
                                setMessage("");
                            } }), _jsx(OutlineButton, { onClick: async () => {
                                const list = await transact((db) => {
                                    db.templates = db.templates.map((t) => t.id === selected.id ? selected : t);
                                    return db.templates;
                                }, true);
                                setRows(list);
                                setMessage("Template saved.");
                            }, children: "Save template" }), _jsx("p", { role: "status", children: message })] }))] }) }));
}
