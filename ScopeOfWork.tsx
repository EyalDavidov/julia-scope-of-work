"use client";
import React from "react";
import { useRef, useEffect, useState, useSyncExternalStore, createContext, useContext, useMemo, useId, useCallback, type ReactNode, Fragment, type ComponentProps } from "react";
import { acquirePdfDocument, type SharedPdfDocument } from "@/lib/pdf/shared-document";
import { addendumsApi, type SavedAddendumStarter, type AddendumPayload, addendumLibraryApi, type AddendumLibrary, type AddendumResourceKind, type AddendumSavedResource, canSendPreparedAddendum, addendumPayload, freshAddendumState, type JobAddendum, type AddendumWizardState, type AddendumDefaults } from "@/lib/addendums";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useOrgRouter } from "@/hooks/useOrgRouter";
import { OutlineButton, SearchInput, TextField, Switch, PhotoCaptureTile, StudioDateField, StudioIcons, NativeRadio, Dialog, CheckboxChoice, PrimaryButton, Select, FileInput, ConfirmDialog, Textarea, Menu, MenuItem, IconButton, SegmentedControl, Checkbox, StudioRoot, Breadcrumb, StatusPill } from "@/components/studio";
import { transact } from "@/demo/store";
import projectTemplatesApi from "@/lib/project-templates";
import { type ProjectTemplate } from "@/lib/project-templates";
import { TbMoon, TbSun, TbArrowAutofitHeight, TbArrowAutofitWidth, TbExternalLink, TbTrash, TbArrowUpRight, TbFileDescription, TbCheck, TbAdjustments, TbCooker, TbBath, TbPaint, TbGridPattern, TbHome, TbBolt, TbDroplets, TbDoor, TbPicnicTable, TbTrees, TbAirConditioning, TbHammer, TbBorderTop, TbClipboardCheck, TbFrame, TbBorderBottom, TbStack2, TbTable, TbRoad, TbFence, TbBuildingPavilion, TbWindow, TbPool, TbWall, TbTrowel, TbDropletCheck, TbBiohazard, TbBug, TbSolarPanel, TbCarGarage } from "react-icons/tb";
import projectScopeLauncherStyles from "@/components/addendums/ProjectScopeLauncher.module.css";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { type ContractingEntity } from "@/lib/pre-job";
import paymentTermsTemplatesApi from "@/lib/payment-terms-templates";
import { type PaymentTermsTemplate } from "@/lib/payment-terms-templates";
import { CATALOG, CONTACTS, CONTRACT_TEMPLATES, DOC_TEMPLATES, MAIN_TEMPLATES, OPTIONAL_TEMPLATES, type CatalogItem, type ContractTemplate, type SampleContact, type Project } from "@/components/prejob-studio/data";
import { type Patch, type WizardState } from "@/components/prejob-studio/state";
import { issueMessage, type WizardValidationIssue } from "@/components/prejob-studio/wizard-validation";
import addendumAppearanceStyles from "@/components/addendums/AddendumAppearance.module.css";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { FileText, ImageIcon, Pencil, StickyNote, FileStack, Zap, Check as AddendumSavedSettingsCheck, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import signableDocumentsApi from "@/lib/signable-documents";
import { type ContractTemplate as AddendumTemplateGalleryContractTemplate } from "@/types";
import { useStudioCurrency } from "@/components/studio/StudioRoot";
import { addendumJobPrice, addendumTotal } from "@/lib/addendum-pricing";
import addendumPricingStyles from "@/components/addendums/AddendumPricing.module.css";
import paymentMethodChoicesStyles from "@/components/addendums/PaymentMethodChoices.module.css";
import addendumPaymentRedesignStyles from "@/components/addendums/AddendumPaymentRedesign.module.css";
import { type IconType } from "react-icons";
import { autoFillWork, workStandard, MANUAL_WORK_STANDARDS, type WorkStandards, type WorkStandard } from "@/components/addendums/standard-work";
import { scopePricingProject } from "@/components/addendums/scope-pricing";
import { SCOPE_WORK_TYPES } from "@/components/addendums/scope-packages";
import { normalizeWorkProjects, toggleWorkType, toggleWorkGroup, selectAllWorkGroups, type AddendumWorkProject, structuredDescription } from "@/components/addendums/structured-work";
import addendumScopeBuilderStyles from "@/components/addendums/AddendumScopeBuilder.module.css";
import { scopeId, type ScopeTextPart, type ScopeTemplateDefinition, type ScopeVariableDefinition, createScopeInstance, renderScopeInstances, validateScopeInstances, type ScopeInstance, scopeInstancesToProjects } from "@/lib/scope-of-work";
import scopeEditorStyles from "@/components/scope-of-work/ScopeEditor.module.css";
import { MAX_JOB_SCOPE_LENGTH } from "@/lib/job-text-limits";
import { addendumCompletion } from "@/components/addendums/completion";
import addendumPaymentsStyles from "@/components/addendums/AddendumPayments.module.css";
import { productsApi } from "@/lib/products";
import { contactsApi, type Contact } from "@/lib/contacts";
import { documentDefaults } from "@/components/addendums/document-defaults";
import { mergeServiceImport, previewServiceImport, readServiceWorkbook, serviceIdentity, suggestServiceMapping, type CompanyServiceDefinition, type ServiceImportMapping, type ServiceImportMode, type ServiceWorkbook } from "@/components/addendums/service-import";
import { createPortal } from "react-dom";
import { useFeatures } from "@/hooks/useFeatures";
import "@/components/addendums/addendum-gallery.css";
import "@/components/addendums/addendum-pdf-viewer.css";
import "@/components/addendums/addendum-gallery-polish.css";
import "@/styles/prejob-studio.css";
import "@/components/addendums/addendum-wizard.css";
import "@/components/addendums/addendums-landing.css";
import "@/components/addendums/company-defaults.css";
import "@/components/addendums/saved-asset-dialogs.css";
import "@/components/addendums/addendums.css";

// Scope of Work landing page and draft navigation
function AddendumsWorkspace(props:React.ComponentProps<typeof Workspace>) {
 const { activeCompanyId } = useCompanyContext();
 const { organization } = useAuth();
 // Catalogs, list requests and unsaved drafts belong to the same company.
 // Remount together so a company switch cannot save the previous company's work.
 return <AddendumLibraryProvider key={`${organization?.id ?? ''}:${activeCompanyId}`}><Workspace {...props}/></AddendumLibraryProvider>;
}
function Workspace({
  onCreateContract,
  customerPrefill,
  meetingHref,
}: {
  customerPrefill?: AddendumPayload;
  meetingHref?: string;
  onCreateContract?: (payload: AddendumPayload, sourceId?: string) => void;
}) {
  const theme = useTheme();
  const { hasPermission, canVerb, organization } = useAuth();
  const library=useAddendumLibrary();
  const { isEnabled } = useFeatures();
  const router = useRouter();
  const orgRouter = useOrgRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const viewId = params.get("addendum");
  const [opening, setOpening] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [confirmation, setConfirmation] = useState("");
  useEffect(() => {
    if (!confirmation) return;
    const timer = window.setTimeout(() => setConfirmation(""), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmation]);
  const [deleting, setDeleting] = useState<JobAddendum | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const afterDelete = (id: string) => {
    setRows((previous) => previous.filter((row) => row.id !== id));
    setConfirmation("Scope of work deleted");
    // The button that was pressed is gone, so keyboard focus continues from the list heading.
    requestAnimationFrame(() => document.getElementById("addendums-documents-heading")?.focus());
  };
  const activeId = useRef<string | null>(null);
  const navigate = (id: string | null, replace = false, scopeTemplateId?: string) => {
    const next = new URLSearchParams(params.toString());
    const source = next.get("template");
    next.delete("template");
    if (id === "new" && source) next.set("sourceTemplate", source);
    else if (id !== "new") next.delete("sourceTemplate");
    if (id) next.set("addendum", id);
    else next.delete("addendum");
    if (id === "new" && scopeTemplateId) next.set("scopeTemplate", scopeTemplateId);
    else next.delete("scopeTemplate");
    router[replace ? "replace" : "push"](
      `${pathname}${next.size ? `?${next}` : ""}`,
      { scroll: false },
    );
  };
  const [cursor, setCursor] = useState<string | null>(null);
  const [rows, setRows] = useState<JobAddendum[]>([]);
  const [selected, setSelected] = useState<JobAddendum | null | undefined>(
    undefined,
  );
  const [starter, setStarter] = useState<AddendumStarter | null>(null);
  const [startingTemplate, setStartingTemplate] = useState<string | null>(null);
  const [startingScope, setStartingScope] = useState<ScopeInstance[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const status = ["draft", "ready", "sent", "failed"].includes(
    params.get("status") ?? "",
  )
    ? params.get("status")!
    : "all";
  const serverQuery = params.get("q") ?? "";
  const requestVersion = useRef(0);
  const [actionMenu, setActionMenu] = useState<string | null>(null);
  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  };
  useEffect(() => {
    setQuery(serverQuery);
  }, [serverQuery]);
  useEffect(() => {
    if (query === serverQuery) return;
    const timer = window.setTimeout(() => updateFilter("q", query), 300);
    return () => window.clearTimeout(timer);
  }, [query, serverQuery, status]);
  const allowed = isEnabled("jobs") && hasPermission("jobs:view");
  const create = canVerb("jobs:manage", "create");
  const edit = canVerb("jobs:manage", "edit");
  const load = (more = false) => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    addendumsApi
      .list(more ? (cursor ?? undefined) : undefined, {
        q: serverQuery,
        status,
      })
      .then((page) => {
        if (version !== requestVersion.current) return;
        setRows((old) => (more ? [...old, ...page.items] : page.items));
        setCursor(page.hasMore ? page.nextCursor : null);
      })
      .catch(() => {
        if (version === requestVersion.current)
          setError("Scope of Work could not be loaded.");
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false);
      });
  };
  useEffect(() => {
    if (allowed) load();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted && allowed) load();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      requestVersion.current++;
      window.removeEventListener("pageshow", restore);
    };
  }, [allowed, serverQuery, status]);
  useEffect(() => {
    if (!allowed) return;
    if (viewId === activeId.current) return;
    let cancelled = false;
    setError("");
    if (!viewId) {
      activeId.current = null;
      setSelected(undefined);
      setOpening(false);
      return;
    }
    if (viewId === "new") {
      const scopeTemplateId = params.get("scopeTemplate");
      if (scopeTemplateId) {
        setOpening(true);
        projectTemplatesApi.list().then(templates => {
          if (cancelled) return;
          const template = templates.find(item => item.id === scopeTemplateId);
          if (!template) throw new Error("Project Template unavailable");
          setStarter(null);
          setStartingTemplate(null);
          setStartingScope([createScopeInstance(template)]);
          activeId.current = "new";
          setSelected(null);
          setEditorKey(key => key + 1);
        }).catch(() => {
          if (!cancelled) {
            activeId.current = null;
            setSelected(undefined);
            setError("This Project Template could not be loaded. Return to the template list and retry.");
          }
        }).finally(() => { if (!cancelled) setOpening(false); });
        return () => { cancelled = true; };
      }
      setStartingScope([]);
      const source = params.get("sourceTemplate");
      if (!starter && source?.startsWith("starter-"))
        setStarter(ADDENDUM_STARTERS[Number(source.slice(8)) - 1] ?? null);
      if (source?.startsWith("saved-") && !starter) {
        setOpening(true);
        addendumsApi
          .starterTemplates()
          .then((items) => {
            if (cancelled) return;
            const saved = items.find((item) => item.id === source.slice(6));
            if (!saved) throw new Error("Template unavailable");
            activeId.current = "new";
            setStarter(saved);
            setStartingTemplate(saved.templateId ?? null);
            setSelected(null);
            setEditorKey((k) => k + 1);
          })
          .catch(() => {
            if (!cancelled) {
              activeId.current = null;
              setError(
                "This organization template is unavailable. Choose another template.",
              );
              setSelected(undefined);
            }
          })
          .finally(() => {
            if (!cancelled) setOpening(false);
          });
        return () => {
          cancelled = true;
        };
      }
      if (
        !source?.startsWith("starter-") &&
        !source?.startsWith("saved-") &&
        source
      )
        setStartingTemplate(source);
      activeId.current = "new";
      setSelected(null);
      setEditorKey((k) => k + 1);
      setOpening(false);
      return;
    }
    setOpening(true);
    addendumsApi
      .get(viewId)
      .then((row) => {
        if (!cancelled) {
          activeId.current = viewId;
          setSelected(row);
          setEditorKey((k) => k + 1);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSelected(undefined);
          setError(
            "This scope of work could not be opened. Return to the list and try again.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setOpening(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewId, allowed]);
  if (!allowed) return <AccessDenied />;
  const visible = rows;
  return (
    <StudioRoot
      className="pjstudio addendums-studio"
      currency={organization?.currency || "USD"}
      theme={theme}
    >
      <div className="scope-topbar">
      <Breadcrumb
        items={[
          {
            label: meetingHref ? "Meeting" : "Jobs",
            href: meetingHref,
          },
          { label: "Scope of Work" },
        ]}
      />
      <ThemeSwitch theme={theme} />
      </div>
      {opening ? (
        <p role="status">Opening scope of work…</p>
      ) : selected !== undefined && selected?.status !== "sent" && ((!library.data && (library.loading || library.error)) || library.data?.defaults.companySelectionRequired) ? (
        <div><p role="status">{library.error || (library.data?.defaults.companySelectionRequired ? "Choose a company in the company switcher before creating a scope of work." : "Loading your company defaults…")}</p>{library.error && <OutlineButton onClick={()=>void library.reload()}>Retry saved settings</OutlineButton>}<OutlineButton onClick={()=>navigate(null)}>Back to scopes of work</OutlineButton></div>
      ) : selected !== undefined ? (
        <AddendumWizard
          key={editorKey}
          initial={selected ?? undefined}
          defaultPayload={selected ? undefined : {
            ...companyDocumentDefaults(library.data?.defaults.payload),
            // Legacy deep links keep their saved wording; new creation uses Project Templates.
            ...(!starter && !startingTemplate ? {
              scopeInstances: startingScope,
              description: renderScopeInstances(startingScope),
              projects: scopeInstancesToProjects(startingScope),
            } : {}),
          }}
          customerPrefill={customerPrefill}
          initialTemplateId={startingTemplate}
          starter={starter ?? undefined}
          canManage={selected ? edit : create}
          canEditExisting={edit}
          onClose={(savedDraft) => {
            if (savedDraft) setConfirmation("Saved to drafts");
            navigate(null);
          }}
          onDeleted={(id) => {
            afterDelete(id);
            navigate(null, true);
          }}
          onSaved={(row) => {
            setSelected(row);
            setRows((previous) => [
              row,
              ...previous.filter((r) => r.id !== row.id),
            ]);
            if (activeId.current === "new") {
              activeId.current = row.id;
              navigate(row.id, true);
            }
          }}
        />
      ) : (
        <main className="addendums-main addendums-landing">
          <header className="addendums-heading">
            <div>
              <h1>Scope of Work</h1>
              <p>
                Preliminary scope and payment details, ready to review and email
                with an optional customer signature.
              </p>
            </div>
            {create && (
              <PrimaryButton
                onClick={() => {
                  setStarter(null);
                  setStartingTemplate(null);
                  navigate("new");
                }}
              >
                New scope of work
              </PrimaryButton>
            )}
          </header>
          <WorkspaceSections />
          <section id="addendums-documents" className="addendums-documents" aria-labelledby="addendums-documents-heading">
            <header className="addendums-section-heading">
              <h2 id="addendums-documents-heading" tabIndex={-1} className="addendums-drafts-heading">Your scopes of work</h2>
            </header>
            <div className="addendums-tools">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search title or customer"
                ariaLabel="Search scopes of work"
              />
              <nav aria-label="Filter scopes of work">
                {["all", "draft", "ready", "sent", "failed"].map((value) => (
                  <OutlineButton
                    key={value}
                    aria-pressed={status === value}
                    onClick={() => updateFilter("status", value)}
                  >
                    {value[0].toUpperCase() + value.slice(1)}
                  </OutlineButton>
                ))}
              </nav>
            </div>
            {loading && <p role="status">Loading scopes of work…</p>}
            {error && (
              <p role="alert">
                {error}{" "}
                <OutlineButton onClick={() => load()}>Retry</OutlineButton>
              </p>
            )}
            {!loading && !error && visible.length === 0 && (
              <div className="addendums-empty">
                <h2>
                  {serverQuery || status !== "all"
                    ? "No matching scopes of work"
                    : "Your preliminary documents start here"}
                </h2>
                <p>
                  {serverQuery || status !== "all"
                    ? "Try another search or status."
                    : "Capture the details you know, save a draft, and return when you are ready."}
                </p>
              </div>
            )}
            <ul className="addendums-list">
              {visible.map((row) => (
                <li key={row.id}>
                  <div className="addendum-record-main">
                    <span className="addendum-record-icon" aria-hidden="true">
                      <FileText size={18} strokeWidth={1.5} />
                    </span>
                    <div>
                      <a
                        className="addendum-row-title"
                        href={`${pathname}?${new URLSearchParams({ ...Object.fromEntries(params), addendum: row.id })}`}
                        onClick={(event) => {
                          if (
                            !event.metaKey &&
                            !event.ctrlKey &&
                            !event.shiftKey &&
                            event.button === 0
                          ) {
                            event.preventDefault();
                            navigate(row.id);
                          }
                        }}
                      >
                        {row.title || "Untitled scope of work"}
                      </a>
                      <p>
                        {[row.payload?.firstName, row.payload?.lastName]
                          .filter(Boolean)
                          .join(" ") || "Customer not specified"}
                        {row.payload?.email ? ` · ${row.payload?.email}` : ""}
                      </p>
                      <small>
                        <time
                          dateTime={row.updatedAt}
                          title={new Date(row.updatedAt).toLocaleString()}
                        >
                          Updated {relativeUpdated(row.updatedAt)}
                        </time>
                      </small>
                    </div>
                  </div>
                  <div className="addendum-row-actions">
                    {create &&
                      onCreateContract &&
                      ["ready", "sent"].includes(row.status.toLowerCase()) && (
                        <Menu
                          open={actionMenu === row.id}
                          onClose={() => setActionMenu(null)}
                          ariaLabel="Scope of Work actions"
                          placement="bottom-end"
                          trigger={
                            <OutlineButton
                              aria-label={`Actions for ${row.title || "Scope of Work"}`}
                              aria-haspopup="menu"
                              aria-expanded={actionMenu === row.id}
                              onClick={() =>
                                setActionMenu(
                                  actionMenu === row.id ? null : row.id,
                                )
                              }
                            >
                              •••
                            </OutlineButton>
                          }
                        >
                          <MenuItem
                            onSelect={() => {
                              setLoading(true);
                              setError("");
                              addendumsApi
                                .capture(row.id, row.revision)
                                .then((saved) => onCreateContract({
                                  ...saved.payload,
                                  scopeInstances: saved.scopeInstances,
                                  scopeSnapshotId: saved.snapshotId,
                                  sourceScope: saved.sourceScope,
                                }, saved.sourceScope.id))
                                .catch(() =>
                                  setError(
                                    "The scope of work could not be loaded for contract creation. Please retry.",
                                  ),
                                )
                                .finally(() => setLoading(false));
                            }}
                          >
                            Create contract
                          </MenuItem>
                        </Menu>
                      )}
                    <ScopeStatus status={row.status} />
                    {edit && row.status.toLowerCase() !== "sent" && (
                      <OutlineButton
                        className="scope-delete"
                        aria-label={`Delete ${row.title || "untitled scope of work"}`}
                        onClick={() => setDeleting(row)}
                      >
                        <TbTrash size={20} aria-hidden="true" />
                      </OutlineButton>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {cursor && (
              <OutlineButton disabled={loading} onClick={() => load(true)}>
                Load more
              </OutlineButton>
            )}
          </section>
          <div id="addendums-templates" className="addendums-template-launcher">
            <ProjectScopeLauncher onChoose={template => navigate("new", false, template.id)} disabled={!create} />
            <LegacyScopeLibrary />
          </div>
          <AddendumSavedSettings/>
        </main>
      )}
      <DeleteScopeDialog
        title={deleting && (deleting.title || "Untitled scope of work")}
        loading={deleteBusy}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          setDeleteBusy(true);
          deleteScope(deleting.id, deleting.revision)
            .then(() => afterDelete(deleting.id))
            .catch((reason: Error) => setError(`The scope was not deleted. ${reason.message}`))
            .finally(() => {
              setDeleteBusy(false);
              setDeleting(null);
            });
        }}
      />
      <p role="status" className="scope-toast">{confirmation}</p>
    </StudioRoot>
  );
}

/**
 * The exercise API has no delete, so this removes the scope from the local store itself.
 * A real product needs a server endpoint here, with the same two checks.
 */
async function deleteScope(id: string, revision: number) {
  await transact((db) => {
    const row = db.scopes.find((scope) => scope.id === id);
    if (!row) return;
    if (row.status === "sent") throw new Error("A sent scope cannot be deleted.");
    if (row.revision !== revision) throw new Error("This scope was changed in another tab.");
    db.scopes = db.scopes.filter((scope) => scope !== row);
    db.requests = Object.fromEntries(Object.entries(db.requests).filter(([, scopeId]) => scopeId !== id));
  }, true);
}
function DeleteScopeDialog({ title, loading, onClose, onConfirm }: {
  /** The dialog is open while there is a title. */
  title: string | null;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={title !== null}
      onClose={onClose}
      onConfirm={onConfirm}
      loading={loading}
      title="Delete this scope of work?"
      message={`"${title}" will be deleted. This cannot be undone.`}
      confirmLabel="Delete scope"
      tone="destructive"
      trapFocus
    />
  );
}
const THEME_KEY = "scope-theme";
const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)");
function readTheme(): "light" | "dark" {
  const saved = window.localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return systemDark().matches ? "dark" : "light";
}
function watchTheme(onChange: () => void) {
  // "storage" fires in the other tabs; setTheme sends it to this one.
  const system = systemDark();
  window.addEventListener("storage", onChange);
  system.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    system.removeEventListener("change", onChange);
  };
}
function setTheme(theme: "light" | "dark") {
  window.localStorage.setItem(THEME_KEY, theme);
  window.dispatchEvent(new Event("storage"));
}
/** The saved choice, or the system's until there is one. The server cannot know either, so it renders light. */
const useTheme = () => useSyncExternalStore(watchTheme, readTheme, () => "light" as const);
function ThemeSwitch({ theme }: { theme: "light" | "dark" }) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="scope-theme"
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <span><TbSun size={18} aria-hidden="true" /></span>
      <span><TbMoon size={18} aria-hidden="true" /></span>
    </button>
  );
}
const WORKSPACE_SECTIONS = [
  { id: "addendums-documents", label: "Your scopes" },
  { id: "addendums-templates", label: "Templates" },
  { id: "addendums-settings", label: "Defaults & assets" },
];
/** Jumps between the workspace sections and marks the one being read. */
function WorkspaceSections() {
  const [current, setCurrent] = useState(WORKSPACE_SECTIONS[0].id);
  useEffect(() => {
    // The page scrolls inside a container, so window scroll events never fire. The observer works in any container.
    // The margins shrink the observed area to one line, 30% down the screen: the section on that line is current.
    const observer = new IntersectionObserver(
      (entries) => {
        const entered = entries.find((entry) => entry.isIntersecting);
        if (entered) setCurrent(entered.target.id);
      },
      { rootMargin: "-30% 0px -70% 0px" },
    );
    for (const { id } of WORKSPACE_SECTIONS) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);
  return (
    <nav className="scope-sections" aria-label="Scope of Work sections">
      <span aria-hidden="true">Jump to</span>
      {WORKSPACE_SECTIONS.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={id === current ? "location" : undefined} data-label={label}>
          {label}
        </a>
      ))}
    </nav>
  );
}
function relativeUpdated(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  if (minutes < 1) return "just now";
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (minutes < 60) return formatter.format(-minutes, "minute");
  if (minutes < 1440)
    return formatter.format(-Math.floor(minutes / 60), "hour");
  return formatter.format(-Math.floor(minutes / 1440), "day");
}

// Five-step Scope of Work wizard
/** The browser's own date field. A click anywhere opens the calendar, not only on its small icon. */
function DateInput({ onChange, ...props }: { label: string; "aria-label": string; value: string; onChange: (value: string) => void }) {
  return (
    <TextField
      {...props}
      type="date"
      onChange={(event) => onChange(event.currentTarget.value)}
      onClick={(event) => {
        try {
          event.currentTarget.showPicker();
        } catch {
          // Older browsers have no showPicker; the field still works by typing.
        }
      }}
    />
  );
}
function ScopeStatus({ status }: { status: string }) {
  const known = {
    draft: { label: "Draft", tone: "grey" },
    ready: { label: "Ready to send", tone: "accent" },
    sent: { label: "Sent", tone: "green" },
    failed: { label: "Delivery needs attention", tone: "red" },
  } as const;
  const { label, tone } = known[status.toLowerCase() as keyof typeof known] ?? { label: status, tone: "grey" };
  return <StatusPill tone={tone}>{label}</StatusPill>;
}
const AddendumWizardSteps = [
  {
    name: "Customer",
    title: "Start with a title and a customer",
    hint: "The title is how you will find this scope later.",
  },
  {
    name: "Work & dates",
    title: "What work are you proposing?",
    hint: "Choose the jobs, add their details, and set dates if you know them.",
  },
  {
    name: "Payments",
    title: "Outline the payment details",
    hint: "Add what has been discussed, or continue with payment undecided.",
  },
  {
    name: "Document",
    title: "Make it your document",
    hint: "Choose your branding, content, and signing options. Your preview updates as you go.",
  },
  {
    name: "Review",
    title: "Review your scope of work",
    hint: "Create the document when it looks right. Nothing is sent until you choose to send.",
  },
];
const emptyData: PreJobDataValue = {
  contacts: [],
  catalog: [],
  projectTemplates: [],
  salesAgents: [],
  salesAssignment: { canEditCommission: false },
  licenseOverride: { enabled: false, canOverride: false },
  contractingEntities: [],
  paymentPlans: [],
  contractTemplates: [],
  mainTemplates: [],
  optionalTemplates: [],
  creditTemplates: [],
  docTitleById: () => undefined,
  creditApp: { allowed: false },
};
/**
 * The scope as the PDF renderer needs it. Only the document uses this copy, the saved scope never changes.
 * The renderer turns line breaks into spaces and does not know the job site, but it draws every work item
 * on its own line. So each line of the work section, with the job site first, is passed as an item.
 */
function documentPayload(payload: AddendumPayload): AddendumPayload {
  const site = payload.workAddressSame === false
    ? [payload.workAddress, payload.workCity, payload.workState, payload.workZipCode].filter(Boolean).join(", ")
    : "";
  const lines = [
    site && `Job site: ${site}`,
    payload.workDisplay !== "items" && payload.description,
    ...(payload.workDisplay !== "description" ? payload.projects ?? [] : []).flatMap((project) => [
      project.name,
      ...project.items.map((item) => [item.name, item.description].filter(Boolean).join(" — ")),
    ]),
  ].flatMap((text) => (text || "").split(/\r?\n/)).filter((line) => line.trim());
  // The items below have no prices, so the total is worked out first and passed as one amount.
  const total = addendumTotal(payload);
  return {
    ...payload,
    workDisplay: "items",
    pricingMode: "single",
    overrideValue: total == null ? "" : String(total),
    projects: [{
      id: "document",
      name: "",
      items: lines.map((name, index) => ({ id: `line-${index}`, name, price: null })),
      pullSubJobs: false,
      subJobItemIds: [],
    }],
  };
}
const documentPdf = ({ id, title, payload }: { id?: string; title?: string; payload: AddendumPayload }) =>
  addendumsApi.draftPreview({ id, title, payload: documentPayload(payload) });

  function AddendumWizard({
  initial,
  customerPrefill,
  initialTemplateId = null,
  starter,
  defaultPayload,
  canManage: canCreate,
  canEditExisting,
  onClose,
  onDeleted,
  onSaved,
}: {
  defaultPayload?: AddendumPayload;
  initial?: JobAddendum;
  customerPrefill?: import("@/lib/addendums").AddendumPayload;
  initialTemplateId?: string | null;
  starter?: AddendumStarter;
  canManage: boolean;
  canEditExisting: boolean;
  /** `savedDraft` is true when this visit left a saved draft behind. */
  onClose: (savedDraft: boolean) => void;
  onDeleted: (id: string) => void;
  onSaved: (row: JobAddendum) => void;
}) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const library = useAddendumLibrary();
  const [selectedResources, setSelectedResources] = useState<Partial<Record<AddendumResourceKind,string>>>(()=>initial ? {} : {...library.data?.defaults.resourceIds});
  const [st, setState] = useState(() =>
    freshAddendumState(
      initial?.payload ?? {
        ...starter,
        ...defaultPayload,
        ...customerPrefill,
        templateId: initialTemplateId ?? starter?.templateId ?? defaultPayload?.templateId,
        description: starter?.description ?? defaultPayload?.description ?? "",
        scopeDescriptionEdited:Boolean(starter?.description),
      },
    ),
  );
  const [appearance, setAppearance] = useState(() => appearanceFromPayload(initial?.payload ?? { ...starter, ...defaultPayload }));
  const [logo, setLogo] = useState(
    initial ? initial.payload.logoDataUrl ?? null : defaultPayload?.logoDataUrl ?? starter?.logoDataUrl ?? null,
  );
  const [title, setTitle] = useState(initial?.title ?? starter?.title ?? "");
  const [record, setRecord] = useState(initial);
  const canManage = record ? canEditExisting : canCreate;
  const [data, setData] = useState(emptyData);
  const [tab, setTab] = useState(0);
  const [furthestStep, setFurthestStep] = useState(initial ? 4 : 0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const flowTop = useRef<HTMLElement>(null);
  const livePreview = useRef<HTMLElement>(null);
  const completion = addendumCompletion(st);
  const scopeErrors = [
    ...(st.scopeInstances === undefined ? [] : validateScopeInstances(st.scopeInstances, { final: true })),
    ...(st.description.length > MAX_JOB_SCOPE_LENGTH ? ["Shorten the combined scope to 20,000 characters before saving."] : []),
  ];
  const unlockedStep = !completion.customer
    ? 0
    : !completion.work
      ? 1
      : furthestStep;
  const [validation, setValidation] = useState("");
  const moveToStep = (next: number) => {
    if (next > 0 && !completion.customer) {
      setValidation(
        "Add a customer name before continuing. You can save an incomplete draft at any time.",
      );
      flowTop.current?.scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
    if (next > 1 && !completion.work) {
      setValidation(
        "Add your proposed scope below the template headings (at least 10 characters), or add a named work item.",
      );
      flowTop.current?.scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
    setValidation("");
    setTab(next);
    setFurthestStep((current) => Math.max(current, next));
  };
  const focusEmail = useRef(false);
  useEffect(() => {
    stepHeading.current?.focus({ preventScroll: true });
    flowTop.current?.scrollIntoView({ block: "start", behavior: "instant" });
    if (focusEmail.current) flowTop.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus();
    focusEmail.current = false;
  }, [tab]);
  const currency = useStudioCurrency();
  const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  const total = addendumTotal(st);
  const missingEmail = !st.email?.trim();
  const baseline = useRef(
    JSON.stringify({
      state: freshAddendumState(
        initial?.payload ?? {
          ...starter,
          ...defaultPayload,
          ...customerPrefill,
          templateId: initialTemplateId ?? starter?.templateId ?? defaultPayload?.templateId,
          description: starter?.description ?? defaultPayload?.description ?? "",
        scopeDescriptionEdited:Boolean(starter?.description),
        },
      ),
      logo: initial ? initial.payload.logoDataUrl ?? null : defaultPayload?.logoDataUrl ?? starter?.logoDataUrl ?? null,
      title: initial?.title ?? starter?.title ?? "",
      appearance,
    }),
  );
  const sent = record?.status.toLowerCase() === "sent";
  const dirty = () =>
    JSON.stringify({ state: st, logo, title, appearance }) !== baseline.current;
  const savedThisVisit = useRef(false);
  const navigationGuard = useUnsavedNavigationGuard(dirty);
  const [closeConfirm, setCloseConfirm] = useState(false);
  const [documentSection, setDocumentSection] = useState<AddendumDocumentSection>("brand");
  const [conflicted, setConflicted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [autoSaveError, setAutoSaveError] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [reviewPreview, setReviewPreview] = useState<string | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewRetry, setReviewRetry] = useState(0);
  const inFlight = useRef(false);
  const prepared = useRef<{
    id: string;
    revision: number;
    recipient: string;
  } | null>(null);
  const [deliveryUncertain, setDeliveryUncertain] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const searchId = useRef(0);
  const patch = useCallback((p: Partial<AddendumWizardState>) => {
    prepared.current = null;
    setState((s) => ({ ...s, ...p }));
    setPreview(null);
  }, []);
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      productsApi.getAll({ limit: 200 }),
      projectTemplatesApi.list(),
      paymentTermsTemplatesApi.list(),
    ]).then((results) => {
      if (!active) return;
      const [products, projects, plans] = results;
      setData((d) => ({
        ...d,
        catalog:
          products.status === "fulfilled"
            ? products.value.data.map((p) => ({
                id: p.id,
                name: p.name,
                kind:
                  p.type === "SERVICE"
                    ? ("service" as const)
                    : ("product" as const),
                price: p.salePrice ?? p.price ?? null,
              }))
            : [],
        projectTemplates: projects.status === "fulfilled" ? projects.value : [],
        paymentPlans: plans.status === "fulfilled" ? plans.value : [],
      }));
      if (results.some((r) => r.status === "rejected"))
        setError(
          "Some catalog, project presets or payment plans failed to load. You can enter details manually or reopen to retry.",
        );
    });
    return () => {
      active = false;
    };
  }, []);
  const onContactQuery = useCallback(async (query: string) => {
    const sequence = ++searchId.current;
    try {
      const response = await contactsApi.getAll({
        search: query,
        limit: 15,
        type: "LEAD,CUSTOMER",
      });
      if (sequence !== searchId.current) return;
      const rows: Contact[] = Array.isArray(response)
        ? response
        : response.data;
      setData((d) => ({
        ...d,
        contacts: rows
          .filter(
            (c) =>
              !c.identityRestricted &&
              (c.type === "LEAD" || c.type === "CUSTOMER"),
          )
          .map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email ?? "",
            phone: c.phone ?? "",
            address: c.address ?? "",
            city: c.city ?? "",
            stateProvince: c.state ?? "",
            zipCode: c.zipCode ?? "",
            idOnFile: false,
          })),
      }));
    } catch {
      if (sequence === searchId.current)
        setError(
          "Contact search failed. Retry your search or enter customer details manually.",
        );
    }
  }, []);
  useEffect(() => {
    void onContactQuery("");
  }, [onContactQuery]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const payload = () =>
    addendumPayload({ ...st, ...appearance, logoDataUrl: logo });
  const reviewRequest = JSON.stringify({
    id: record?.id,
    title,
    payload: payload(),
  });
  useEffect(() => {
    if ((tab !== 3 && tab !== 4) || sent || !canManage || preview) return;
    let active = true;
    setReviewBusy(true);
    setReviewError("");
    const timer = window.setTimeout(() => {
    void documentPdf(JSON.parse(reviewRequest))
      .then((blob) => {
        if (!active) return;
        setReviewPreview(URL.createObjectURL(blob));
      })
      .catch(async (error) => {
        let message =
          "The document preview could not be generated. Check your details and retry.";
        try {
          const response = error?.response?.data;
          const data =
            response instanceof Blob
              ? JSON.parse(await response.text())
              : response;
          if (typeof data?.message === "string") message = data.message;
        } catch {
          /* Keep the readable fallback. */
        }
        if (active) setReviewError(message);
      })
      .finally(() => {
        if (active) setReviewBusy(false);
      });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [tab, sent, canManage, preview, reviewRequest, reviewRetry]);
  useEffect(
    () => () => {
      if (reviewPreview) URL.revokeObjectURL(reviewPreview);
    },
    [reviewPreview],
  );
  const save = async () => {
    if (conflicted) throw new Error("Reopen the latest draft before saving.");
    if (
      record &&
      !dirty() &&
      ["draft", "ready", "sent"].includes(record.status)
    )
      return record;
    prepared.current = null;
    setPreview(null);
    const next = record
      ? await addendumsApi.save(record.id, {
          revision: record.revision,
          title,
          payload: payload(),
        })
      : await addendumsApi.create({
          clientRequestId: requestId.current,
          title,
          payload: payload(),
        });
    if (!mounted.current) return next;
    savedThisVisit.current = true;
    setRecord(next);
    setAutoSaveError(false);
    baseline.current = JSON.stringify({ state: st, logo, title, appearance });
    onSaved(next);
    return next;
  };
  const run = async (action: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      const conflict =
        (e as { response?: { status: number } }).response?.status === 409;
      if (conflict) setConflicted(true);
      setError(
        conflict
          ? "This draft changed elsewhere. Your input is preserved. Reopen the latest draft in another view before reconciling your changes."
          : ((e as { response?: { data?: { message?: string } } }).response
              ?.data?.message ??
              "The operation failed. Your input is preserved; please retry."),
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const snapshot = JSON.stringify({ state: st, logo, title, appearance });
  useEffect(() => {
    if (
      !canManage ||
      sent ||
      conflicted ||
      deliveryUncertain ||
      busy ||
      autoSaving ||
      snapshot === baseline.current ||
      autoSaveError
    )
      return;
    const timer = window.setTimeout(() => {
      if (inFlight.current) return;
      inFlight.current = true;
      setAutoSaving(true);
      void save()
        .catch((error) => {
          setAutoSaveError(true);
          if (error?.response?.status === 409) setConflicted(true);
        })
        .finally(() => {
          inFlight.current = false;
          setAutoSaving(false);
        });
    }, 1800);
    return () => window.clearTimeout(timer);
    // Save captures exactly this snapshot; later edits remain dirty and save next.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    snapshot,
    canManage,
    sent,
    conflicted,
    deliveryUncertain,
    busy,
    autoSaving,
    autoSaveError,
  ]);
  const saveAndClose = async () => {
    if (!dirty()) {
      onClose(savedThisVisit.current && record?.status.toLowerCase() === "draft");
      return;
    }
    // While a delivery is unresolved, saving could change the version that was sent.
    if (!canManage || sent || deliveryUncertain) {
      setCloseConfirm(true);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await save();
      onClose(true);
    } catch (error) {
      if ((error as { response?: { status: number } }).response?.status === 409) setConflicted(true);
      setAutoSaveError(true);
      setCloseConfirm(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteRequested, setDeleteRequested] = useState(false);
  useEffect(() => {
    if (!deleteRequested || autoSaving || busy || !record) return;
    inFlight.current = true;
    setBusy(true);
    deleteScope(record.id, record.revision)
      .then(() => {
        // Nothing is left to save, so leaving must not warn about unsaved changes.
        baseline.current = JSON.stringify({ state: st, logo, title, appearance });
        onDeleted(record.id);
      })
      .catch((reason: Error) => setError(`The scope was not deleted. ${reason.message}`))
      .finally(() => {
        inFlight.current = false;
        setBusy(false);
        setDeleteRequested(false);
        setDeleteOpen(false);
      });
    // Runs once autosave has finished, with the revision that it saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteRequested, autoSaving, busy, record]);
  // Like Create below, a press during autosave waits for it instead of being lost.
  const [closeRequested, setCloseRequested] = useState(false);
  useEffect(() => {
    if (!closeRequested || autoSaving || busy) return;
    setCloseRequested(false);
    void saveAndClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeRequested, autoSaving, busy]);
  const createDocument = () =>
    run(async () => {
      const saved = await save();
      const ready = await addendumsApi.prepare(saved.id, saved.revision);
      prepared.current = {
        id: ready.id,
        revision: ready.revision,
        recipient: ready.payload.email ?? "",
      };
      setRecord(ready);
      onSaved(ready);
      setNotice(ready.payload.email?.trim() ? "Scope of Work created. Ready to send when you are." : "Scope of Work created.");
      setPreview(URL.createObjectURL(await documentPdf(ready)));
    });
  // Reasons the manager must act on. Autosave and preview work only delay the request.
  const createBlocked =
    !completion.customer ||
    !completion.work ||
    scopeErrors.length > 0 ||
    conflicted ||
    deliveryUncertain ||
    (!preview && Boolean(reviewError));
  const createWaiting = autoSaving || (!preview && (reviewBusy || !reviewPreview));
  const [createRequested, setCreateRequested] = useState(false);
  useEffect(() => {
    if (!createRequested) return;
    if (tab !== 4 || createBlocked) setCreateRequested(false);
    else if (!createWaiting && !busy) {
      setCreateRequested(false);
      void createDocument();
    }
    // createDocument is read from the render in which waiting ended, so it saves the current revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createRequested, createWaiting, createBlocked, busy, tab]);
  return (
    <PreJobDataProvider value={{ ...data, onContactQuery }}>
      {navigationGuard.dialog}
      <section
        ref={flowTop}
        className="pjw addendum-wizard"
      >
        <header className="addendum-wizard-header">
          <div className="scope-identity">
            <h1>{title.trim() || (record ? "Untitled scope of work" : "New scope of work")}</h1>
            <div className="scope-identity-meta">
              <ScopeStatus status={record?.status ?? "draft"} />
              <span className="scope-identity-customer">
                {[st.firstName, st.lastName].filter(Boolean).join(" ") || "No customer yet"}
              </span>
            {canManage && !sent && (
              <p role="status" className="addendum-save-status">
                {autoSaving
                  ? "Saving draft…"
                  : autoSaveError
                    ? "Changes not saved"
                    : dirty()
                      ? "Unsaved changes"
                      : record
                        ? "All changes saved"
                        : "Draft saves automatically when you add details"}
              </p>
            )}
            {autoSaveError && !conflicted && (
              <OutlineButton className="scope-retry" disabled={busy || autoSaving} onClick={() => void run(async () => { await save(); })}>
                Retry
              </OutlineButton>
            )}
            </div>
          </div>
          <div className="scope-header-actions">
            {record && canManage && !sent && !deliveryUncertain && (
              <OutlineButton className="scope-delete" aria-label="Delete scope of work" onClick={() => setDeleteOpen(true)} disabled={busy}>
                <TbTrash size={20} aria-hidden="true" />
              </OutlineButton>
            )}
            <OutlineButton onClick={() => setCloseRequested(true)} disabled={busy || closeRequested}>
              {canManage && !sent ? "Save & close" : "Close"}
            </OutlineButton>
          </div>
          <DeleteScopeDialog
            title={deleteOpen ? title.trim() || "Untitled scope of work" : null}
            loading={deleteRequested}
            onClose={() => {
              // Cancelling also withdraws a delete that is still waiting for autosave.
              setDeleteRequested(false);
              setDeleteOpen(false);
            }}
            onConfirm={() => setDeleteRequested(true)}
          />
        </header>
        {sent && (
          <p role="status">
            This scope of work was sent. Its document and details are preserved.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}

        {validation && <p role="alert">{validation}</p>}
        {canManage && !sent && (
          <>
            <nav aria-label="Scope of Work steps" className="addendum-stepper">
              <p className="scope-step-count" aria-hidden="true">
                Step {tab + 1} of {AddendumWizardSteps.length} · <strong>{AddendumWizardSteps[tab].name}</strong>
              </p>
              <ol>
                {AddendumWizardSteps.map((step, index) => (
                  <li key={step.name} data-complete={index < unlockedStep}>
                    <button
                      type="button"
                      disabled={busy || index > unlockedStep}
                      aria-current={tab === index ? "step" : undefined}
                      aria-label={`Step ${index + 1}: ${step.name}${index > unlockedStep ? ", upcoming" : ""}`}
                      onClick={() => moveToStep(index)}
                    >
                      <span className="addendum-step-number" aria-hidden="true">
                        {index < unlockedStep ? "✓" : index + 1}
                      </span>
                      <span className="scope-step-name">{step.name}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="addendum-step-intro">
              <h2 ref={stepHeading} tabIndex={-1}>
                {AddendumWizardSteps[tab].title}
              </h2>
              <p>{AddendumWizardSteps[tab].hint}</p>
            </div>
          </>
        )}
        {(!canManage || sent) && (
          <div className="pjw-card">
            <h2>Scope of Work details</h2>
            <p>
              {[st.firstName, st.lastName].filter(Boolean).join(" ") ||
                "Customer not specified"}{" "}
              · {st.email || "Email not specified"}
            </p>
            <p>
              {[st.address, st.city, st.stateProvince, st.zipCode]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p>{st.phone || "Phone not specified"}</p>
            <p>
              Proposed dates: {st.scheduledStart || "Not specified"} —{" "}
              {st.scheduledEnd || "Not specified"}
            </p>
            {!st.workAddressSame && (
              <p>
                Work site:{" "}
                {[st.workAddress, st.workCity, st.workState, st.workZipCode]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
            <p>Payment type: {st.payment || "Not decided"}</p>
            <p>Total price: {addendumTotal(st) ?? "Not specified"}</p>
            {st.takeDownPayment && (
              <p>Proposed deposit: {st.downPaymentAmount || "Not specified"}</p>
            )}
            {st.milestones.map((m) => (
              <p key={m.id}>
                {m.label || "Payment"}:{" "}
                {m.mode === "PERCENT"
                  ? `${m.percentage || "Not specified"}%`
                  : m.amount || "Not specified"}{" "}
                · {m.dueDate || "Due date not specified"}
              </p>
            ))}
            <p>{st.description || "Scope not specified"}</p>
            {st.projects.map((p) => (
              <div key={p.id}>
                <strong>{p.name}</strong>
                {p.items.map((i) => (
                  <p key={i.id}>
                    {i.name}{" "}
                    {i.price == null ? "Price not specified" : `$${i.price}`}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
        <fieldset
          disabled={
            busy || !canManage || sent || conflicted || deliveryUncertain
          }
          style={{ border: 0, padding: 0, minWidth: 0 }}
        >
          {canManage && !sent && tab === 0 && (
            <div className="addendum-customer-layout">
            <div className="addendum-customer-editor">
            <TextField
              label="Scope of Work title · optional"
              value={title}
              onChange={(e) => {
                prepared.current = null;
                setTitle(e.target.value);
                setPreview(null);
              }}
            />
            <StepCustomer st={st} set={patch} mode="addendum" />
            </div>
            <aside className="addendum-customer-aside" aria-label="Customer guidance">
              <span className="addendum-eyebrow">START WITH THE CUSTOMER</span>
              <h3>A clear agreement starts here.</h3>
              <p>Link an existing customer or add their details. The customer and work address will appear on your document.</p>
              <p>You can review and edit everything before creating the PDF.</p>
              <div className="addendum-customer-aside-note">Nothing is sent until you choose Send to customer.</div>
            </aside>
            </div>
          )}
          {canManage && !sent && tab === 1 && (
            <AddendumWork st={st} set={patch} />
          )}
          {canManage && !sent && tab === 2 && (
            <AddendumPayments st={st} set={patch} />
          )}
          {canManage && !sent && tab === 3 && (
            <div className="addendum-document-editor">
              <div className="addendum-document-controls">
              <OutlineButton className="addendum-mobile-preview-link" onClick={()=>livePreview.current?.scrollIntoView({block:"start",behavior:"smooth"})}>View live preview ↓</OutlineButton>
              <div className="addendum-document-tabs" role="tablist" aria-label="Document options">
                {(["brand", "content", "signature", "agreement", "style"] as const).map(section => (
                  <button type="button" role="tab" tabIndex={documentSection === section ? 0 : -1} onKeyDown={(event) => {
                    const sections: AddendumDocumentSection[] = ["brand", "content", "signature", "agreement", "style"];
                    const index = sections.indexOf(section);
                    const next = event.key === "ArrowRight" ? sections[(index + 1) % sections.length] : event.key === "ArrowLeft" ? sections[(index + sections.length - 1) % sections.length] : event.key === "Home" ? sections[0] : event.key === "End" ? sections[sections.length - 1] : null;
                    if (next) { event.preventDefault(); setDocumentSection(next); document.getElementById(`addendum-tab-${next}`)?.focus(); }
                  }} key={section} id={`addendum-tab-${section}`} aria-selected={documentSection === section} aria-controls="addendum-document-panel" onClick={() => setDocumentSection(section)}>
                    {section.charAt(0).toUpperCase() + section.slice(1)}
                  </button>
                ))}
              </div>
              <div className="addendum-document-section" id="addendum-document-panel" role="tabpanel" aria-labelledby={`addendum-tab-${documentSection}`}>
              <AddendumDocumentControls section={documentSection} separateStyle value={payload()} resourceIds={selectedResources} onResourceSelected={(kind, resource)=>setSelectedResources(previous=>({...previous,[kind]:resource.id}))} disabled={busy || conflicted || deliveryUncertain} onChange={value=>{
                setSelectedResources(previous=>{
                  const next={...previous};
                  if('logoDataUrl' in value) delete next.logo;
                  if('signingStatement' in value) delete next.statement;
                  if('footerText' in value) delete next.footer;
                  if('additionalPdfDataUrl' in value || 'templateId' in value) delete next.pdf;
                  return next;
                });
                patch(value as Partial<AddendumWizardState>);
                if('logoDataUrl' in value)setLogo(value.logoDataUrl??null);
                setAppearance(previous=>appearanceFromPayload({...previous,...value}));
              }}/>
              </div>
              </div>
              <aside ref={livePreview} className="addendum-live-preview" aria-label="Live document preview">
                <h3>Live preview</h3><OutlineButton className="addendum-mobile-preview-link" onClick={()=>flowTop.current?.scrollIntoView({block:"start",behavior:"smooth"})}>Back to document options ↑</OutlineButton>
                <p>Your document updates as you change the options.</p>
                {reviewBusy && !reviewPreview && <p role="status">Preparing your preview…</p>}
                {reviewError && <p role="alert">{reviewError} <OutlineButton onClick={() => setReviewRetry(n => n + 1)}>Retry preview</OutlineButton></p>}
                {(preview || reviewPreview) && <AddendumPdfViewer src={preview || reviewPreview!} title="Live scope of work preview" updating={!preview && reviewBusy} />}
              </aside>
            </div>
          )}
          {canManage && !sent && tab === 4 && (
            <div className="addendum-review-layout">
              {scopeErrors.length > 0 && <div role="alert"><p>Complete these scope details before creating the document. Your draft can still be saved.</p><ul>{scopeErrors.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}</ul><OutlineButton onClick={() => moveToStep(1)}>Edit scope details</OutlineButton></div>}
              <section
                className="addendum-final-document"
                aria-label="Your scope of work preview"
              >
                <div className="addendum-final-document-heading">
                  <span className="addendum-document-status">
                    {preview ? "Created · not sent" : "Document preview"}
                  </span>

                </div>
                {!preview && !reviewPreview && reviewBusy && (
                  <div className="addendum-preview-placeholder" role="status">
                    Preparing your document…
                  </div>
                )}
                {!preview && reviewError && (
                  <p role="alert">
                    {reviewError}{" "}
                    <OutlineButton onClick={() => setReviewRetry((n) => n + 1)}>
                      Retry preview
                    </OutlineButton>
                  </p>
                )}
                {(preview || reviewPreview) && (
                  <AddendumPdfViewer
                    src={preview || reviewPreview!}
                    title="Your scope of work"
                    updating={!preview && reviewBusy}
                  />
                )}
              </section>
              <aside className="addendum-review-aside" aria-label="Scope of Work summary">
                <h3>Ready for your review</h3>
                <p>Check the document and details before creating your PDF.</p>
                <div className="addendum-review-summary">
                  {[
                    {
                      label: "Customer",
                      value:
                        [st.firstName, st.lastName].filter(Boolean).join(" ") ||
                        "Not specified",
                      detail: st.email || "Add an email before sending",
                      step: 0,
                    },
                    {
                      label: "Work",
                      value:
                        st.description ||
                        (st.projects.length
                          ? `${st.projects.length} project${st.projects.length === 1 ? "" : "s"}`
                          : "Scope not specified"),
                      detail:
                        st.scheduledStart || st.scheduledEnd
                          ? `Proposed dates: ${st.scheduledStart || "Not specified"} — ${st.scheduledEnd || "Not specified"}`
                          : "Dates have not been specified.",
                      step: 1,
                    },
                    {
                      label: "Payment",
                      value: total == null ? "Price not decided" : money(total),
                      detail: [
                        `Payment method: ${paymentMethodLabel(st.payment)}`,
                        st.takeDownPayment && `Deposit: ${st.downPaymentAmount ? money(Number(st.downPaymentAmount)) : "Not decided"}`,
                      ].filter(Boolean).join(" · "),
                      step: 2,
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <div>
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                        <p>{item.detail}</p>
                      </div>
                      <OutlineButton
                        onClick={() => {
                          moveToStep(item.step);
                        }}
                      >
                        Edit {item.label.toLowerCase()}
                      </OutlineButton>
                    </div>
                  ))}
                </div>
                <div className="addendum-review-recipient">
                  <span>Delivery recipient</span>
                  <strong>{prepared.current?.recipient || st.email || "No email added"}</strong>
                  <p>{missingEmail ? "You can create the PDF without an email, but not send it." : preview ? "Your PDF is created. Send it when you’re ready." : "Create the PDF first. You can send it when you’re ready."}</p>
                  <OutlineButton onClick={() => moveToStep(0)}>Edit customer</OutlineButton>
                </div>
                <OutlineButton onClick={() => moveToStep(3)}>Edit document options</OutlineButton>
              </aside>
            </div>
          )}
        </fieldset>
        {record && ["sent", "ready"].includes(record.status.toLowerCase()) && (
          <OutlineButton
            disabled={busy || autoSaving || dirty() || deliveryUncertain}
            onClick={() =>
              void run(async () => {
                if (!record || dirty() || deliveryUncertain) return;
                setPreview(
                  URL.createObjectURL(await documentPdf(record)),
                );
                if (sent || !canManage) return;
                // This is the exact saved revision, so it can be sent until the next edit.
                prepared.current = {
                  id: record.id,
                  revision: record.revision,
                  recipient: record.payload.email ?? "",
                };
                moveToStep(4);
              })
            }
          >
            View saved PDF
          </OutlineButton>
        )}
        {(!canManage || sent) && preview && (
          <AddendumPdfViewer title="Sent scope of work" src={preview} />
        )}
        {deliveryUncertain && (
          <div role="alert">
            <p>
              Delivery failed or could not be confirmed. Check whether the email
              arrived before preparing another delivery. Reload the server
              status to continue.
            </p>
            <OutlineButton
              disabled={busy || dirty()}
              onClick={() =>
                void run(async () => {
                  if (!record || dirty()) return;
                  const latest = await addendumsApi.get(record.id);
                  const state = freshAddendumState(latest.payload);
                  setState(state);
                  setLogo(latest.payload.logoDataUrl ?? null);
                  setTitle(latest.title);
                  setRecord(latest);
                  baseline.current = JSON.stringify({
                    state,
                    logo: latest.payload.logoDataUrl ?? null,
                    title: latest.title,
                    appearance: appearanceFromPayload(latest.payload),
                  });
                  setAppearance(appearanceFromPayload(latest.payload));
                  onSaved(latest);
                  setDeliveryUncertain(false);
                  setConflicted(false);
                  prepared.current = null;
                  setPreview(null);
                })
              }
            >
              Reload delivery status
            </OutlineButton>
          </div>
        )}
        <footer className="addendum-flow-footer">
          {canManage && !sent && tab === 4 && (missingEmail || preview) && (
            <span className="addendum-send-recipient">
              {missingEmail
                ? "Add a customer email to send this scope."
                : `Send to ${prepared.current?.recipient || st.email}`}
            </span>
          )}
          <div className="addendum-flow-actions">
            {canManage && !sent && tab > 0 && (
              <OutlineButton
                disabled={busy}
                onClick={() => moveToStep(tab - 1)}
              >
                Back
              </OutlineButton>
            )}
            {canManage && !sent && tab < 4 && (
              <PrimaryButton
                disabled={busy || conflicted || deliveryUncertain}
                onClick={() => moveToStep(tab + 1)}
              >
                <span className="addendum-label-wide">
                  Continue to {AddendumWizardSteps[tab + 1].name.toLowerCase()} →
                </span>
                <span className="addendum-label-phone">Continue →</span>
              </PrimaryButton>
            )}
            {canManage && !sent && tab === 4 && (
              <>
                {(!preview || !prepared.current) && (
                  <PrimaryButton
                    disabled={
                      busy || createRequested || createBlocked
                    }
                    onClick={() => setCreateRequested(true)}
                  >
                    {busy || createRequested
                      ? "Creating scope of work…"
                      : preview
                        ? "Update scope of work PDF"
                        : "Create scope of work"}
                  </PrimaryButton>
                )}
                {preview && prepared.current && missingEmail && (
                  <PrimaryButton
                    disabled={busy || conflicted || deliveryUncertain}
                    onClick={() => {
                      focusEmail.current = true;
                      moveToStep(0);
                    }}
                  >
                    Add customer email
                  </PrimaryButton>
                )}
                {preview && prepared.current && !missingEmail && (
                  <>
                    <PrimaryButton
                      disabled={
                        busy ||
                        conflicted ||
                        deliveryUncertain ||
                        !canSendPreparedAddendum(
                          record,
                          prepared.current,
                          dirty(),
                          deliveryUncertain,
                        )
                      }
                      onClick={() =>
                        void run(async () => {
                          const snapshot = prepared.current;
                          if (
                            !snapshot ||
                            !canSendPreparedAddendum(
                              record,
                              snapshot,
                              dirty(),
                              deliveryUncertain,
                            )
                          )
                            return;
                          prepared.current = null;
                          setPreview(null);
                          let sent: JobAddendum;
                          try {
                            sent = await addendumsApi.send(
                              snapshot.id,
                              snapshot.revision,
                            );
                          } catch (error) {
                            setDeliveryUncertain(true);
                            throw error;
                          }
                          setRecord(sent);
                          onSaved(sent);
                          setPreview(null);
                          if (sent.status.toUpperCase() === "SENT")
                            setNotice(
                              `Scope of Work sent to ${snapshot.recipient}.`,
                            );
                          else
                            setError(
                              "Email delivery failed. The prepared document is preserved. Check whether the email arrived before editing and preparing a new delivery attempt.",
                            );
                        })
                      }
                    >
                      {busy ? "Sending…" : "Send to customer"}
                    </PrimaryButton>
                  </>
                )}
              </>
            )}
          </div>
        </footer>
        <ConfirmDialog
          open={closeConfirm}
          onClose={() => setCloseConfirm(false)}
          onConfirm={() => {
            baseline.current = JSON.stringify({
              state: st,
              logo,
              title,
              appearance,
            });
            onClose(false);
          }}
          title="Close without saving?"
          message={conflicted
            ? "This draft was changed in another tab, so your latest changes could not be saved. The other version is kept."
            : "Your latest changes could not be saved. Keep editing and use Retry, or close and lose them."}
          cancelLabel="Keep editing"
          confirmLabel="Close without saving"
          tone="destructive"
          trapFocus
        />
      </section>
    </PreJobDataProvider>
  );
}

// AccessDenied
function AccessDenied() { return <p>Access denied.</p>; }

// PdfPageCanvas
/**
 * Ceiling on either side of the canvas backing store, in device pixels.
 *
 * Conservative — every browser this app supports allows at least this — and it
 * only ever binds at high zoom on a high-DPI screen.
 */
const MAX_CANVAS_EDGE = 4096;

/** Delay before a silent retry of a failed open/draw — long enough for a
 * cellular blip to pass, short enough that the signer just sees a slightly
 * longer load. */
const SILENT_RETRY_DELAY_MS = 1500;

const clearRetryTimer = (timerRef: React.MutableRefObject<number | null>) => {
  if (timerRef.current !== null) {
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }
};

// Consumes the stage's retry if one is available and schedules it; false
// means the caller must surface the error.
const scheduleSilentRetry = (
  usedRef: React.MutableRefObject<boolean>,
  timerRef: React.MutableRefObject<number | null>,
  bump: () => void,
) => {
  if (usedRef.current) return false;
  usedRef.current = true;
  timerRef.current = window.setTimeout(bump, SILENT_RETRY_DELAY_MS);
  return true;
};

interface PdfPageCanvasProps {
  pdfUrl: string;
  pageNumber: number;
  width: number;
  height: number;
  /**
   * Optional — fired when the PDF fails to render (corrupted file, password-
   * protected, network failure). Lets the parent show a full-screen error
   * + recovery UI instead of letting field overlays float on a blank canvas.
   *
   * `phase` says which of the two failure surfaces fired: 'load' means pdfjs
   * could not OPEN the document (worker fetch, version mismatch, corrupt
   * bytes); 'render' means the document opened but drawing a page threw
   * (OOM, malformed page content). Optional second arg — existing handlers
   * that only take the error keep compiling.
   */
  onRenderError?: (err: Error, phase: 'load' | 'render') => void;
  /**
   * Fired after every successful render — the positive counterpart to
   * `onRenderError`, and it exists because both callers LATCH that error.
   *
   * Without a success signal a single transient failure swaps the real document
   * for the placeholder mockup permanently, for the rest of the session: the
   * reported "after a while the document turns into a preview". A failure that
   * a later render disproves must be allowed to expire.
   *
   * The editor also uses it to hold its overlays back until there is a document
   * under them — auto-detected boxes drawn on white read as a lost document.
   */
  onRendered?: () => void;
}

/**
 * Renders a single PDF page to a <canvas> element using pdfjs-dist.
 * No browser PDF viewer chrome — pixel-perfect positioning for field overlays.
 *
 * The document is opened ONCE per URL and shared with the rest of the screen
 * (see `@/lib/pdf/shared-document`), and opening it is deliberately a separate
 * effect from drawing it. Resizing this canvas is common — every side panel
 * that mounts changes its width — and re-opening the file on each resize meant
 * a full re-download and re-parse before a single pixel could be drawn. That
 * was the "everything jumps when I click a field" report: selecting a field
 * mounts the properties panel, which narrows this canvas, which threw the whole
 * document away and fetched it again.
 */
  function PdfPageCanvas({
  pdfUrl,
  pageNumber,
  width,
  height,
  onRenderError,
  onRendered,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<SharedPdfDocument | null>(null);
  const [error, setError] = useState(false);

  /**
   * Callbacks live in refs so an inline arrow from the parent cannot re-trigger
   * the work below. As a dependency, `onRenderError={(e) => …}` re-ran the
   * render on EVERY parent render — which, before the document was shared, also
   * meant re-fetching the file.
   */
  const onRenderErrorRef = useRef(onRenderError);
  onRenderErrorRef.current = onRenderError;
  const onRenderedRef = useRef(onRendered);
  onRenderedRef.current = onRendered;

  /**
   * The in-flight render, at component scope so BOTH effects can cancel it.
   *
   * A resize cancels it so pdfjs is never asked to draw twice onto one canvas;
   * closing the document cancels it because the release below destroys the very
   * document that render is reading from.
   */
  const taskRef = useRef<{ cancel: () => void } | null>(null);
  const cancelRender = () => {
    try { taskRef.current?.cancel(); } catch { /* already finished */ }
    taskRef.current = null;
  };

  /**
   * One silent retry PER STAGE before a failure is surfaced.
   *
   * Both callbacks below latch a full-screen error in the public signing page,
   * and the failures they catch are dominated by transients — the 2026-08-19
   * incident: an external signer on weak cellular hit the terminal error
   * screen while every backend request was a 200, and the same bytes rendered
   * fine a minute later.
   *
   * Open and draw carry SEPARATE budgets and nonces (review catches on
   * PR #6084). A shared budget meant an open blip spent the draw's retry too —
   * two independent transients latched the terminal screen, exactly the
   * compound flakiness weak cellular produces. And a shared nonce re-ran the
   * OPEN effect for a draw failure, releasing the lease on a perfectly valid
   * document — the pool destroys it at refs=0, so a "just redraw one page"
   * retry became a full re-fetch + re-parse.
   *
   * So: an open retry re-acquires (the pool evicts a failed open — the retry
   * is a genuine fresh attempt: new worker fetch, new parse); a draw retry
   * only redraws from the document already in hand. Each budget re-arms only
   * on its own stage's success, so a persistent failure surfaces on its
   * second consecutive strike — never an unbounded loop. (The draw budget
   * cannot re-arm through the open effect: a draw-retry bump never re-runs
   * the open effect at all.)
   */
  const [openRetryNonce, setOpenRetryNonce] = useState(0);
  const [drawRetryNonce, setDrawRetryNonce] = useState(0);
  const openRetryUsedRef = useRef(false);
  const drawRetryUsedRef = useRef(false);
  const openRetryTimerRef = useRef<number | null>(null);
  const drawRetryTimerRef = useRef<number | null>(null);
  const lastUrlRef = useRef(pdfUrl);
  const lastDrawKeyRef = useRef(`${pageNumber}:${width}x${height}`);

  // Open the document. Keyed on the URL alone: page navigation and resizing
  // both draw from the document already in hand.
  useEffect(() => {
    if (!pdfUrl) return;
    // A new document gets fresh retries; a nonce bump (same URL) must not,
    // or a persistent failure would retry forever.
    if (lastUrlRef.current !== pdfUrl) {
      lastUrlRef.current = pdfUrl;
      openRetryUsedRef.current = false;
      drawRetryUsedRef.current = false;
    }
    let cancelled = false;
    setError(false);

    const lease = acquirePdfDocument(pdfUrl);
    lease.document
      .then((opened) => {
        if (cancelled) return;
        // Re-arm the open budget: the stage succeeded, so a retry it consumed
        // must not count against some later open of the same URL. Safe from
        // loops — a successful open schedules nothing and never re-runs itself.
        openRetryUsedRef.current = false;
        setDoc(opened);
      })
      .catch((err) => {
        if (cancelled) return;
        if (scheduleSilentRetry(openRetryUsedRef, openRetryTimerRef, () => setOpenRetryNonce((n) => n + 1))) return;
        // eslint-disable-next-line no-console
        console.error('PDF load error:', err);
        setError(true);
        onRenderErrorRef.current?.(err instanceof Error ? err : new Error(String(err)), 'load');
      });

    return () => {
      cancelled = true;
      clearRetryTimer(openRetryTimerRef);
      cancelRender();
      setDoc(null);
      lease.release();
    };
  }, [pdfUrl, openRetryNonce]);

  // Draw. No I/O on this path — a resize is a re-draw, not a re-load.
  useEffect(() => {
    // A different page (or a resize) is a NEW draw episode with a fresh
    // retry — the analogue of the open effect's lastUrlRef reset. Without
    // this, a retry armed on page 1 and then cancelled by navigating to
    // page 2 left the budget spent, so page 2's first transient failure
    // surfaced with zero retries (review catch on PR #6084). A nonce bump
    // keeps the same key, so a persistent failure on ONE page still
    // surfaces on its second strike.
    const drawKey = `${pageNumber}:${width}x${height}`;
    if (lastDrawKeyRef.current !== drawKey) {
      lastDrawKeyRef.current = drawKey;
      drawRetryUsedRef.current = false;
    }
    if (!doc || width <= 0 || height <= 0) return;

    let cancelled = false;

    (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        // Scale to fill the container exactly — match the container dimensions
        // so field overlays (positioned as % of container) align with the PDF content.
        // Container aspect ratio is taken from pdfjs (pageWidth/pageHeight) per page.
        const viewport = page.getViewport({ scale: 1 });
        const scale = width / viewport.width;
        const scaledViewport = page.getViewport({ scale });

        // Use devicePixelRatio for crisp rendering, but never past what a
        // canvas can hold: a zoomed page is now RENDERED at its display size
        // rather than magnified, so 200% on a retina screen would otherwise ask
        // for a backing store four times the page's own pixels. Falling below 1
        // is the right degradation at that extreme — slightly soft beats a
        // canvas the browser refuses to allocate.
        const dpr = Math.min(
          window.devicePixelRatio || 1,
          MAX_CANVAS_EDGE / Math.max(width, height, 1),
        );
        // Force canvas to match container exactly (not the scaled viewport which may differ slightly)
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const task = page.render({ canvas, canvasContext: ctx, viewport: scaledViewport } as any);
        taskRef.current = task;
        await task.promise;
        if (cancelled) return;
        taskRef.current = null;
        setError(false);
        // Re-arm the silent retry: each failure EPISODE gets one, and a
        // success is what closes an episode. Without this, a draw failure an
        // hour into the session would find the retry spent by a blip at
        // mount and surface immediately. A retry still pending when success
        // arrives another way (e.g. a resize re-draw beat the timer) is
        // cancelled — firing it would redraw for nothing.
        drawRetryUsedRef.current = false;
        clearRetryTimer(drawRetryTimerRef);
        onRenderedRef.current?.();
      } catch (err) {
        // A cancelled render is the expected outcome of a resize, not a failure
        // of the document — reporting it would put "Failed to render PDF page"
        // on screen every time a panel opens.
        if (cancelled) return;
        if (scheduleSilentRetry(drawRetryUsedRef, drawRetryTimerRef, () => setDrawRetryNonce((n) => n + 1))) return;
        // eslint-disable-next-line no-console
        console.error('PDF render error:', err);
        setError(true);
        onRenderErrorRef.current?.(err instanceof Error ? err : new Error(String(err)), 'render');
      }
    })();

    return () => {
      cancelled = true;
      // A retry armed by THIS draw's failure is obsolete the moment a dep
      // change replaces the draw — the replacement IS the fresh attempt.
      // Letting the stale timer live meant it could fire mid-render of the
      // replacement and kill a healthy in-flight draw for nothing.
      clearRetryTimer(drawRetryTimerRef);
      cancelRender();
    };
  }, [doc, pageNumber, width, height, drawRetryNonce]);

  // The canvas stays MOUNTED through a failure, with the message layered over
  // it. Replacing it with the message threw the ref away, so the effect above
  // had nothing to draw on and the failure could never be disproved — one bad
  // render and the page was stuck on the error for the rest of the session.
  return (
    <>
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 rounded-xl"
        style={{ pointerEvents: 'none' }}
      />
      {error && (
        // Theme-aware tokens, not hardcoded greys: this canvas renders on the
        // dark dashboard AND on the light-pinned public signing page, so a fixed
        // gray-50 fill flashed bright on one of the two.
        <div className="absolute inset-0 flex items-center justify-center bg-k-bg-overlay rounded-xl text-k-text-muted text-sm">
          Failed to render PDF page
        </div>
      )}
    </>
  );
}

// AddendumStarters
type AddendumStarter = import("@/lib/addendums").AddendumPayload & {
  name?: string;
  title: string;
  description: string;
  templateId?: string | null;
};
 const ADDENDUM_STARTERS = [
  {
    title: "Preliminary scope",
    summary: "Proposed work, details to confirm and exclusions.",
    documentAccent: "blue" as const,
    description:
      "Proposed work\n\nDetails to confirm\n\nItems outside the proposed scope",
  },
  {
    title: "Site visit summary",
    summary: "Observations, preparation and next steps.",
    documentAccent: "green" as const,
    description:
      "Site observations\n\nRecommended next steps\n\nAccess and preparation\n\nOpen questions",
  },
  {
    title: "Materials & selections",
    summary: "Products, finishes and choices still to confirm.",
    documentAccent: "slate" as const,
    description:
      "Materials and finishes\n\nCustomer selections\n\nAlternatives under consideration\n\nSelections still to confirm",
  },
  {
    title: "Timeline update",
    summary: "Proposed timing, dependencies and open dates.",
    documentAccent: "blue" as const,
    description:
      "Proposed sequence of work\n\nDependencies and lead times\n\nCustomer preparation\n\nDates still to confirm",
  },
];
 function StarterThumbnail({ starter }: { starter: AddendumStarter }) {
  const [pdf, setPdf] = useState<string>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let url: string | undefined;
    addendumsApi
      .templatePreview(starter)
      .then((blob) => {
        if (active) {
          url = URL.createObjectURL(blob);
          setPdf(url);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [starter]);
  return (
    <div className="addendum-starter-pdf" aria-hidden="true">
      {pdf ? (
        <PdfPageCanvas pdfUrl={pdf} pageNumber={1} width={190} height={246} />
      ) : (
        <p>{error ? "Preview unavailable" : "Loading preview…"}</p>
      )}
    </div>
  );
}
  function AddendumStarters({
  onPreview,
  disabled,
}: {
  onPreview: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <>
      {ADDENDUM_STARTERS.map((starter, index) => (
        <article
          className="addendum-template-card addendum-starter"
          key={starter.title}
        >
          <button
            type="button"
            disabled={disabled}
            className="addendum-template-select"
            onClick={() => onPreview(`starter-${index + 1}`)}
          >
            <StarterThumbnail starter={starter} />
            <span className="addendum-template-name">{starter.title}</span>
            <span className="addendum-template-description">
              {starter.summary}
            </span>
            <span className="addendum-template-cta">Preview & customize →</span>
          </button>
          <div className="addendum-template-tools">
            <span className="addendum-starter-badge">Included</span>
          </div>
        </article>
      ))}
    </>
  );
}

// ProjectScopeLauncher
/** Every new scope starts from the same permission-filtered Project Templates library. */
  function ProjectScopeLauncher({
  onChoose,
  disabled,
}: {
  onChoose: (template: ProjectTemplate) => void;
  disabled?: boolean;
}) {
  const { canVerb } = useAuth();
  const router = useOrgRouter();
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    projectTemplatesApi
      .list()
      .then((rows) => {
        if (active) setTemplates(rows.filter(template => !template.archived));
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const visible = templates.filter((template) =>
    `${template.name} ${template.description ?? ""}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <section className="addendum-gallery" aria-label="Project templates">
      <div className="addendum-gallery-heading">
        <div>
          <h2>Start with the right scope</h2>
          <p>
            Choose a job template, then make the wording and details your own.
          </p>
        </div>
        {canVerb("jobs:manage", "create") && (
          <Link
            className="addendum-create-template"
            href={router.prefixPath("/project-templates")}
          >
            Manage Project Templates
          </Link>
        )}
      </div>
      <div className={projectScopeLauncherStyles.toolbar}>
      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Find a project template"
        ariaLabel="Find a project template"
      />
      <span className={projectScopeLauncherStyles.count} role="status">{!loading && !error ? `${visible.length} template${visible.length === 1 ? "" : "s"}` : ""}</span>
      </div>
      {loading ? (
        <p role="status">Loading Project Templates…</p>
      ) : error ? (
        <p role="alert">
          Project Templates could not be loaded.{" "}
          <OutlineButton onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </OutlineButton>
        </p>
      ) : !templates.length ? (
        <p>
          {canVerb("jobs:manage", "create")
            ? "Create a Project Template to start your first scope."
            : "Ask a template manager to make a Project Template available."}
        </p>
      ) : !visible.length ? (
        <p>No templates match your search.</p>
      ) : (
        <div className={projectScopeLauncherStyles.grid}>
          {visible.map((template) => {
            const sections = template.scopeDefinition?.sections;
            const highlights = (sections?.length ? sections.map(section => section.title) : template.items.map(item => item.name)).filter(title => title && title !== template.name);
            const variables = template.scopeDefinition?.variables ?? [];
            return <button
              key={template.id}
              type="button"
              className={`${projectScopeLauncherStyles.card} scope-template-card`}
              disabled={disabled}
              onClick={() => onChoose(template)}
              aria-label={`Use ${template.name} template`}
            >
              <span className={`${projectScopeLauncherStyles.cardTop} scope-template-top`}>
                <span className={projectScopeLauncherStyles.icon}><TbFileDescription size={24} aria-hidden="true" /></span>
                <span className={projectScopeLauncherStyles.badge}>{template.scope === "PERSONAL" ? "Personal template" : "Company template"}</span>
              </span>
              <span className={projectScopeLauncherStyles.name}>{template.name}</span>
              <span className={`${projectScopeLauncherStyles.description} scope-template-description`}>{template.description || "A starting scope you can tailor to this job."}</span>
              {highlights.length > 0 && <span className={projectScopeLauncherStyles.highlights}>
                {highlights.slice(0, 3).map((label, index) => <span key={index}><TbCheck size={14} aria-hidden="true" /><span>{label}</span></span>)}
                {highlights.length > 3 && <span className={projectScopeLauncherStyles.more}>+{highlights.length - 3} more included</span>}
              </span>}
              <span className={projectScopeLauncherStyles.footer}>
                <span className={projectScopeLauncherStyles.meta}><TbAdjustments size={15} aria-hidden="true" />{variables.length ? `${variables.length} detail${variables.length === 1 ? "" : "s"} to customize` : "Editable scope"}</span>
                <span className={projectScopeLauncherStyles.action}>Use template <TbArrowUpRight size={16} aria-hidden="true" /></span>
              </span>
            </button>;
          })}
        </div>
      )}
    </section>
  );
}

// LegacyScopeLibrary
/** Unresolved legacy wording stays visible without silently becoming a canonical template. */
  function LegacyScopeLibrary() {
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [starters, setStarters] = useState<SavedAddendumStarter[]>([]);
  const [packages, setPackages] = useState<
    Array<{ id: string; name: string; description: string }>
  >([]);
  const router = useOrgRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(false);
    Promise.all([
      addendumsApi.starterTemplates(),
      api.get("/job-addendums/scope-packages"),
    ])
      .then(([saved, response]) => {
        if (!active) return;
        setStarters(saved);
        setPackages(response.data.items ?? []);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, attempt]);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Preserved legacy templates and work</summary>
      <p>
        These definitions remain separate until their content is reviewed. New
        scopes use Project Templates. Existing documents keep their saved
        content.
      </p>
      {loading ? (
        <p role="status">Loading preserved definitions…</p>
      ) : error ? (
        <p role="alert">
          Preserved definitions could not be loaded.{" "}
          <OutlineButton onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </OutlineButton>
        </p>
      ) : (
        <>
          {!starters.length && !packages.length && (
            <p>No saved legacy templates or work packages are available.</p>
          )}
          {starters.map((row) => (
            <details key={`starter-${row.id}`}>
              <summary>{row.name || row.title} · document template</summary>
              <p style={{ whiteSpace: "pre-wrap" }}>{row.description}</p>
              <Link
                href={router.prefixPath(
                  `${pathname.includes("/field/") ? "/field" : ""}/jobs/addendums/templates?edit=${encodeURIComponent(row.id)}`,
                )}
              >
                Open preserved template
              </Link>
            </details>
          ))}
          {packages.map((row) => (
            <details key={`package-${row.id}`}>
              <summary>{row.name} · saved work</summary>
              <p style={{ whiteSpace: "pre-wrap" }}>{row.description}</p>
            </details>
          ))}
          <p>
            Company service wording and work defaults remain available under
            Defaults &amp; assets.
          </p>
        </>
      )}
    </details>
  );
}

// dataContext
/*
 * /prejob-studio — data context that lets the presentational wizard steps read
 * their catalog / contacts / templates / gating from a PROVIDER instead of the
 * hardcoded sample constants in ./data.
 *
 * Why this exists: the wizard steps (steps-core / steps-close) are shared by
 *   (a) the isolated `/prejob-studio` preview route (PreJobStudio → WizardFlow),
 *       which has NO provider and therefore gets the DEFAULT value below — the
 *       exact same sample data as before, so that route is unchanged; and
 *   (b) the wired `PreJobWizardV2` (components/jobs/prejob), which wraps the same
 *       WizardFlow in a <PreJobDataProvider> carrying REAL data (products,
 *       contacts, signable-document templates, pre-job settings, credit-app
 *       gating, GCS ID-photo capture).
 *
 * The step components call `usePreJobData()`; nothing here fetches — the wired
 * value is assembled by PreJobWizardV2 and passed in.
 */

/** Minimal document-template option — a signable-document template reduced to
 * what the Documents step renders (id + title). Both the sample DocTemplate
 * (id/title/kind) and a real ContractTemplate map cleanly onto this. */
 interface PjDocOption {
  id: string;
  title: string;
}

 interface PreJobDataValue {
  /* ---- Customer step ---- */
  /** Candidate contacts. Sample: the static list (filtered client-side in the
   * step). Wired: the current server search results (already filtered). */
  contacts: SampleContact[];
  /** Wired only — debounced server search trigger. Absent ⇒ sample mode, and the
   * step filters `contacts` client-side. */
  onContactQuery?: (query: string) => void;
  /** Wired only — real ID-photo capture (GCS upload). Absent ⇒ the step falls
   * back to its local simulated capture. The captured/uploading STATUS still
   * lives in WizardState (idFront/idBack); this only owns the file plumbing and
   * the preview URLs. */
  idCapture?: {
    preview: (side: "idFront" | "idBack") => string | null;
    onPick: (side: "idFront" | "idBack") => void;
    onRemove: (side: "idFront" | "idBack") => void;
  };

  /* ---- Work step ---- */
  catalog: CatalogItem[];
  /** Money-free single-project presets used by Add project. */
  projectTemplates: ProjectTemplate[];
  /** Wired only — "Clean up" (Julia polish) for the typed work description.
   * Absent ⇒ the Clean-up chip is inert (sample mode). Dictation polish is
   * handled by the Textarea's own mic regardless. */
  onCleanUpText?: (text: string) => Promise<string>;
  /** Existing provider directory, reduced for the contract's sales split. */
  salesAgents: Array<{
    id: string;
    name: string;
    stateRegistrationNumber?: string | null;
  }>;
  /** The Field App attributes the sale to the logged-in rep and leaves every
   * commission decision to the office review. Other mounts keep the existing
   * office picker/split editor. */
  salesAssignment: {
    canEditCommission: boolean;
    currentAgentName?: string;
    currentAgentId?: string;
    currentAgentLicenseNumber?: string | null;
  };
  /** Organization policy for the profile-prefilled contract license. */
  licenseOverride: {
    /** false (default) means the People & Access value is enforced. */
    enabled: boolean;
    /** Mirrors enabled for contract users; only admins control the setting itself. */
    canOverride: boolean;
  };
  contractingEntities: ContractingEntity[];
  /** Reusable organization payment plans. Selecting one copies its rows into
   * this contract; the salesperson edits only the contract-local copy. */
  paymentPlans: PaymentTermsTemplate[];

  /* ---- Start step ---- */
  /** Whole-"contract" presets. Sample: CONTRACT_TEMPLATES. Wired: the org's
   * saved product bundles mapped to single-project presets (empty ⇒ the Start
   * screen offers only "Start blank"). */
  contractTemplates: ContractTemplate[];

  /* ---- Documents step ---- */
  mainTemplates: PjDocOption[];
  /** Explains a location-derived default while keeping the selector editable. */
  mainTemplateHint?: string;
  optionalTemplates: PjDocOption[];
  /** Templates offered for the optional Credit Application. */
  creditTemplates: PjDocOption[];
  docTitleById: (id: string) => string | undefined;
  /** Credit-application gating. Wired: featureLoans + loans permission. Sample:
   * always allowed. When `allowed` is false the Documents step hides the
   * credit-app row entirely. */
  creditApp: { allowed: boolean };

  /* ---- Sign step ---- */
  /** Name used for the "Add me (company)" co-signer row. Sample: a placeholder. */
  companyRepName?: string;
  /** Delivery address for the logged-in company representative's signing link. */
  companyRepEmail?: string;
}

/** Default = the sample data, so the un-provided `/prejob-studio` preview route
 * renders exactly as before. */
const DEFAULT_VALUE: PreJobDataValue = {
  contacts: CONTACTS,
  catalog: CATALOG,
  projectTemplates: [],
  salesAgents: [],
  salesAssignment: { canEditCommission: true },
  licenseOverride: { enabled: false, canOverride: false },
  contractingEntities: [],
  paymentPlans: [],
  contractTemplates: CONTRACT_TEMPLATES,
  mainTemplates: MAIN_TEMPLATES.map((d) => ({ id: d.id, title: d.title })),
  optionalTemplates: OPTIONAL_TEMPLATES.map((d) => ({
    id: d.id,
    title: d.title,
  })),
  creditTemplates: DOC_TEMPLATES.map((d) => ({ id: d.id, title: d.title })),
  docTitleById: (id) => DOC_TEMPLATES.find((d) => d.id === id)?.title,
  creditApp: { allowed: true },
  companyRepName: "Guy Herzog",
  companyRepEmail: "guy@example.com",
};

const PreJobDataContext = createContext<PreJobDataValue>(DEFAULT_VALUE);

 function PreJobDataProvider({
  value,
  children,
}: {
  value: PreJobDataValue;
  children: React.ReactNode;
}) {
  return (
    <PreJobDataContext.Provider value={value}>
      {children}
    </PreJobDataContext.Provider>
  );
}

 function usePreJobData(): PreJobDataValue {
  return useContext(PreJobDataContext);
}

// stepsCore
const { Check } = StudioIcons;
type Address = { addressLine: string; city: string; state: string; zip: string };
function PlacesField({label, value, onChange}: {label: string; value: string; onChange: (value: string) => void; onPlaceSelect: (place: Address) => void}) {
  return <TextField label={label} value={value} onChange={event => onChange(event.target.value)} />;
}
 function StepCustomer({ st, set, issues = [], mode = "contract" }: { st: WizardState; set: Patch; issues?: WizardValidationIssue[]; mode?: "contract" | "addendum" }) {
  const { contacts, onContactQuery, idCapture } = usePreJobData();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const firstField = useRef<HTMLDivElement>(null);

  /* Dropdown opens on focus. Sample mode filters the static list client-side;
   * wired mode trusts the server-filtered `contacts`. Hidden once linked. */
  const results = useMemo(() => {
    if (!focused || st.linkedContactId) return [];
    if (onContactQuery) return contacts.slice(0, 5);
    const q = query.trim().toLowerCase();
    return contacts
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.email.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [contacts, onContactQuery, query, focused, st.linkedContactId]);

  const linkedName = `${st.firstName} ${st.lastName}`.trim();
  const linkedContactType = contacts.find(
    (contact) => contact.id === st.linkedContactId,
  )?.type;
  const linkedContactLabel =
    linkedContactType === 'LEAD'
      ? 'lead'
      : linkedContactType === 'CUSTOMER'
        ? 'customer'
        : 'contact';

  // Sample fallback: simulated capture. Wired mode routes to idCapture (GCS).
  const simulateCapture = (side: 'idFront' | 'idBack') => {
    // A mixed pair is valid: one side may be reused while this missing side is
    // captured now. Keep the pair-level marker and label each tile from whether
    // it has a newly captured preview.
    set({ [side]: 'uploading' } as Partial<WizardState>);
    window.setTimeout(() => set({ [side]: 'captured' } as Partial<WizardState>), 700);
  };
  const pickId = (side: 'idFront' | 'idBack') =>
    idCapture ? idCapture.onPick(side) : simulateCapture(side);
  const removeId = (side: 'idFront' | 'idBack') =>
    idCapture ? idCapture.onRemove(side) : set({ [side]: 'empty' } as Partial<WizardState>);

  const onSearchChange = (v: string) => {
    setQuery(v);
    onContactQuery?.(v);
  };

  return (
    <>
      <div className="pjw-card">
        {mode === "addendum" && <h3 className="scope-card-title">Who is this scope of work for?</h3>}
        {/* The search and its results are one focus area, so Tab can move into the list. */}
        <div
          style={{ display: 'contents' }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !results.length) return;
            event.currentTarget.querySelector('input')?.focus();
            setFocused(false);
          }}
        >
        <div
          onFocus={() => {
            setFocused(true);
            // Wired mode: prime the dropdown with top contacts on focus.
            if (onContactQuery && !query) onContactQuery('');
          }}
        >
          <SearchInput
            value={query}
            onChange={(value) => {
              setFocused(true);
              onSearchChange(value);
            }}
            placeholder="Find a lead or customer — name, phone, or email"
            ariaLabel="Find a lead or customer"
          />
        </div>
        {results.length > 0 && (
          <div className="pjw-results">
            {results.map((c) => (
              <button
                key={c.id}
                type="button"
                className="pjw-result"
                onMouseDown={(e) => {
                  // Keep the input from blurring before the native click fires.
                  e.preventDefault();
                }}
                onClick={() => {
                  const [first, ...rest] = c.name.split(' ');
                  set({
                    linkedContactId: c.id,
                    firstName: first,
                    lastName: rest.join(' '),
                    email: c.email,
                    phone: c.phone,
                    dateOfBirth: mode === 'contract' ? c.dateOfBirth ?? '' : '',
                    address: c.address,
                    // Pre-fill the structured address so the rep sees the real CRM
                    // values (not blank fields that invite a wrong retype).
                    city: c.city ?? '',
                    stateProvince: c.stateProvince ?? '',
                    zipCode: c.zipCode ?? '',
                    ...(mode === 'contract' && c.idOnFile ? { idFront: 'captured', idBack: 'captured', idReused: true } : {}),
                  });
                  setQuery('');
                  setFocused(false);
                  // The chosen row disappears; continue from the fields it filled.
                  firstField.current?.querySelector('input')?.focus();
                }}
              >
                <span className="pjw-result-name">{c.name}</span>
                <span className="pjw-result-meta">
                  {c.type === 'LEAD'
                    ? 'Lead · '
                    : c.type === 'CUSTOMER'
                      ? 'Customer · '
                      : null}
                  {c.phone}
                </span>
              </button>
            ))}
          </div>
        )}
        </div>
        {st.linkedContactId && (
          <div className="pjw-linked">
            <Check className="pjw-linked-ic" />
            {linkedName || 'Contact'} — {linkedContactLabel} · linked
            <button
              type="button"
              className="pjw-linked-unlink"
              // Also clear the ID status: it belongs to the customer being
              // unlinked (incl. an auto-reused "on file" ID), so it must NOT
              // survive to the next contact and silently satisfy the capture gate.
              onClick={() =>
                set({
                  linkedContactId: null,
                  idReused: false,
                  idFront: 'empty',
                  idBack: 'empty',
                })
              }
            >
              unlink
            </button>
          </div>
        )}

        <div className="pjw-grid2">
          <div ref={firstField} data-pjw-validation-key="customer.firstName">
            <TextField label="First name" required={mode === "contract"} value={st.firstName} error={issueMessage(issues, 'customer.firstName')} onChange={(e) => set({ firstName: e.target.value })} />
          </div>
          <div data-pjw-validation-key="customer.lastName">
            <TextField label="Last name" required={mode === "contract"} value={st.lastName} error={issueMessage(issues, 'customer.lastName')} onChange={(e) => set({ lastName: e.target.value })} />
          </div>
          <TextField label="Email" type="email" inputMode="email" autoCapitalize="none" value={st.email} onChange={(e) => set({ email: e.target.value })} />
          <TextField label="Phone" type="tel" inputMode="tel" value={st.phone} onChange={(e) => set({ phone: e.target.value })} />
          {mode === "contract" && <div data-pjw-validation-key="customer.dateOfBirth">
            <StudioDateField
              label="Date of birth"
              required
              value={st.dateOfBirth}
              error={issueMessage(issues, 'customer.dateOfBirth')}
              onChange={(value) => set({ dateOfBirth: value })}
              hint="Used only to select the legally required 3-day or 5-day cancellation notice."
            />
          </div>}
          <div className="pjw-span2">
            <PlacesField
              label="Address"
              value={st.address}
              onChange={(next) => set({ address: next })}
              onPlaceSelect={(place) =>
                set({
                  address: place.addressLine,
                  city: place.city,
                  stateProvince: place.state,
                  zipCode: place.zip,
                })
              }
            />
          </div>
          <TextField label="City" value={st.city} onChange={(e) => set({ city: e.target.value })} />
          <TextField label="State / Province" value={st.stateProvince} onChange={(e) => set({ stateProvince: e.target.value })} />
          <div className="pjw-span2">
            <TextField label="Zip Code" value={st.zipCode} onChange={(e) => set({ zipCode: e.target.value })} />
          </div>
          {mode === "contract" && <div className="pjw-span2">
            <TextField
              label="National ID"
              value={st.nationalId}
              onChange={(e) => set({ nationalId: e.target.value })}
              hint="SSN-style personal ID. Optional — saved on the contact for later contracts."
            />
          </div>}
        </div>

        <Switch
          checked={st.workAddressSame}
          onChange={(v) => set({ workAddressSame: v })}
          label="Job site is the customer's address"
        />
        {!st.workAddressSame && (
          /* City / state / zip are separate fields, not one line: the job stores
             the site structured and the sales-tax rate is resolved from the
             site's city and zip. */
          <div className="pjw-grid2">
            <div className="pjw-span2">
              <PlacesField
                label="Job site address"
                value={st.workAddress}
                onChange={(next) => set({ workAddress: next })}
                onPlaceSelect={(place) =>
                  set({
                    workAddress: place.addressLine,
                    workCity: place.city,
                    workState: place.state,
                    workZipCode: place.zip,
                  })
                }
              />
            </div>
            <TextField
              label="City"
              value={st.workCity}
              onChange={(e) => set({ workCity: e.target.value })}
            />
            <TextField
              label="State / Province"
              value={st.workState}
              onChange={(e) => set({ workState: e.target.value })}
            />
            <div className="pjw-span2">
              <TextField
                label="Zip Code"
                value={st.workZipCode}
                onChange={(e) => set({ workZipCode: e.target.value })}
              />
            </div>
          </div>
        )}
      </div>

      {mode === "contract" && <div className="pjw-card">
        <div className="pjw-sec" style={{ marginTop: 0 }}>Customer ID</div>
        <div className="pjw-idrow">
          {(['idFront', 'idBack'] as const).map((side) => {
            const field = `customer.${side}`;
            const error = issueMessage(issues, field);
            return (
              <div key={side} data-pjw-validation-key={field} className={`pjw-validation-target${error ? ' is-invalid' : ''}`}>
                <PhotoCaptureTile
                  label={side === 'idFront' ? 'ID — front' : 'ID — back'}
                  status={st[side]}
                  previewUrl={idCapture?.preview(side) ?? undefined}
                  capturedNote={st.idReused && !idCapture?.preview(side) ? 'On file — reused' : 'Captured'}
                  onCapture={() => pickId(side)}
                  onRetake={() => pickId(side)}
                  onRemove={() => removeId(side)}
                />
                {error && <div className="pjw-validation-error">{error}</div>}
              </div>
            );
          })}
        </div>
        <div className="pjw-idnote">
          Optional — required only for a credit application. Photos already on file are reused automatically.
        </div>
      </div>}
    </>
  );
}

// AddendumAppearance
type AddendumAppearanceValue = {
  documentAccent: NonNullable<AddendumPayload['documentAccent']>;
  documentLayout: NonNullable<AddendumPayload['documentLayout']>;
  documentTextSize?: 'small' | 'regular' | 'large';
  sectionStyle?: 'soft' | 'outline' | 'plain';
  logoSize?: 'small' | 'medium' | 'large';
  logoPlacement?: 'left' | 'center' | 'right';
  workDisplay?: "description" | "items" | "both";
  showDates?: boolean;
  showPayment?: boolean;
};
 const defaultAddendumAppearance: AddendumAppearanceValue = {
  documentAccent: 'blue', documentLayout: 'standard', documentTextSize: 'regular', sectionStyle: 'soft', logoSize: 'medium', logoPlacement: 'left', showDates: true, showPayment: true, workDisplay: 'both',
};
 function appearanceFromPayload(p: AddendumPayload = {}): AddendumAppearanceValue {
  return Object.fromEntries(Object.entries(defaultAddendumAppearance).map(([key, fallback]) => [key, p[key as keyof AddendumPayload] ?? fallback])) as AddendumAppearanceValue;
}
const colors = [
  { id: 'blue', name: 'Blue', hex: '#2563eb' }, { id: 'navy', name: 'Navy', hex: '#1e3a5f' },
  { id: 'green', name: 'Green', hex: '#15803d' }, { id: 'teal', name: 'Teal', hex: '#0f766e' },
  { id: 'slate', name: 'Slate', hex: '#475569' }, { id: 'purple', name: 'Purple', hex: '#6d28d9' },
  { id: 'burgundy', name: 'Burgundy', hex: '#9f1239' }, { id: 'amber', name: 'Amber', hex: '#b45309' },
] as const;
  function AddendumAppearance(props: AddendumAppearanceValue & {
  onChange: (value: AddendumAppearanceValue) => void;
  disabled?: boolean;
  mode?: "all" | "style" | "logo" | "content";
}) {
  const id = useId();
  const mode = props.mode ?? "all";
  const value = appearanceFromPayload(props);
  const update = (patch: Partial<AddendumAppearanceValue>) => props.onChange({
    ...appearanceFromPayload(value), ...patch,
  });
  const choices = <T extends string,>(name: string, current: T | undefined, options: readonly { id: T; name: string; hint?: string }[], change: (option: T) => void) => <div className={`${addendumAppearanceStyles.choices} addendum-appearance-choices`}>
    {options.map(option => <label key={option.id} data-selected={current === option.id}>
      <NativeRadio withinLabel name={`${id}-${name}`} value={option.id} checked={current === option.id} onChange={() => change(option.id)} />
      <span><strong>{option.name}</strong>{option.hint && <small>{option.hint}</small>}</span>
    </label>)}
  </div>;
  return <section className={addendumAppearanceStyles.root} aria-label="Document appearance">
    {(mode === "all" || mode === "style") && <>
    <div className={`${addendumAppearanceStyles.heading} addendum-appearance-heading`}><div><h3>Make it your own</h3><p>Style your scope of work. These choices also carry into the saved PDF.</p></div><OutlineButton disabled={props.disabled} onClick={() => props.onChange({ ...value, documentAccent: "blue", documentLayout: "standard", documentTextSize: "regular", sectionStyle: "soft" })}>Reset style</OutlineButton></div>
    <fieldset disabled={props.disabled}><legend>Accent color</legend><p>Used for section headings, lines, and totals.</p><div className={`${addendumAppearanceStyles.colors} addendum-appearance-colors`}>
      {colors.map(color => <label key={color.id} data-selected={value.documentAccent === color.id}>
        <NativeRadio withinLabel name={`${id}-accent`} value={color.id} checked={value.documentAccent === color.id} onChange={() => update({ documentAccent: color.id })} />
        <span className={`${addendumAppearanceStyles.swatch} addendum-appearance-swatch`} style={{ backgroundColor: color.hex }} aria-hidden="true">{value.documentAccent === color.id ? '✓' : ''}</span><span>{color.name}</span>
      </label>)}
    </div></fieldset>
    <fieldset disabled={props.disabled}><legend>Document spacing</legend>{choices('spacing', value.documentLayout, [{id:'compact',name:'Compact',hint:'Fit more on each page'},{id:'standard',name:'Balanced',hint:'Comfortable everyday layout'},{id:'spacious',name:'Spacious',hint:'More room between sections'}] as const, documentLayout => update({documentLayout}))}</fieldset>
    <fieldset disabled={props.disabled}><legend>Text size</legend>{choices('text', value.documentTextSize, [{id:'small',name:'Small'},{id:'regular',name:'Standard'},{id:'large',name:'Large'}] as const, documentTextSize => update({documentTextSize}))}</fieldset>
    <fieldset disabled={props.disabled}><legend>Section style</legend>{choices('sections', value.sectionStyle, [{id:'soft',name:'Soft panels',hint:'Light backgrounds and accent lines'},{id:'outline',name:'Outlined',hint:'Simple borders on white'},{id:'plain',name:'Minimal',hint:'Clean text with fewer boxes'}] as const, sectionStyle => update({sectionStyle}))}</fieldset>
    </>}
    {(mode === "all" || mode === "logo") && <div className={`${addendumAppearanceStyles.two} addendum-appearance-two`}>
      <fieldset disabled={props.disabled}><legend>Logo size</legend>{choices('logo-size', value.logoSize, [{id:'small',name:'Small'},{id:'medium',name:'Medium'},{id:'large',name:'Large'}] as const, logoSize => update({logoSize}))}<p>Applies to the selected logo.</p></fieldset>
      <fieldset disabled={props.disabled}><legend>Logo position</legend>{choices('logo-position', value.logoPlacement, [{id:'left',name:'Left'},{id:'center',name:'Center'},{id:'right',name:'Right'}] as const, logoPlacement => update({logoPlacement}))}</fieldset>
    </div>}
    {(mode === "all" || mode === "content") && <>
    <fieldset disabled={props.disabled}><legend>Work information</legend>{choices("work-display", value.workDisplay, [{id:"description",name:"Description only",hint:"Show the written scope"},{id:"items",name:"Selected items only",hint:"Show each included change"},{id:"both",name:"Both",hint:"Show the description and selected changes"}] as const, workDisplay=>update({workDisplay}))}<p>Prices stay under Payment details when they are included.</p></fieldset>
    <fieldset disabled={props.disabled}><legend>What to include</legend>
      <div className={addendumAppearanceStyles.visibilityRow}><div><strong>Proposed dates</strong><p>Show the dates entered in Work.</p></div><Switch checked={value.showDates !== false} onChange={showDates => update({showDates})} ariaLabel="Show proposed dates" /></div>
      <div className={addendumAppearanceStyles.visibilityRow}><div><strong>Payment details</strong><p>Show prices, the deposit, and the payment schedule.</p></div><Switch checked={value.showPayment !== false} onChange={showPayment => update({showPayment})} ariaLabel="Show payment details" /></div>
    </fieldset>
    </>}
    {(mode === "all" || mode === "style") && <p className={addendumAppearanceStyles.note}>Larger text and wider spacing may add pages. Uploaded PDF pages keep their original appearance.</p>}
  </section>;
}

// AddendumLibraryContext
const Context = createContext<{
  data: AddendumLibrary | null;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
}>({ data: null, loading: false, error: "", reload: async () => {} });
 function AddendumLibraryProvider({ children }: { children: ReactNode }) {
  const { organization, hasPermission } = useAuth();
  const { activeCompanyId } = useCompanyContext();
  const [data, setData] = useState<AddendumLibrary | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const request = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++request.current;
    setLoading(true);
    setError("");
    try {
      const next = await addendumLibraryApi.list();
      if (request.current === ticket) setData(next);
    } catch {
      if (request.current === ticket)
        setError(
          "Saved settings could not load. Retry before creating a scope of work so your company defaults can be applied.",
        );
    } finally {
      if (request.current === ticket) setLoading(false);
    }
  }, [organization?.id, activeCompanyId]);
  const allowed = hasPermission("jobs:view");
  useEffect(() => {
    setData(null);
    if (allowed) void reload();
    else setLoading(false);
    return () => {
      request.current++;
    };
  }, [reload, allowed]);
  return (
    <Context.Provider value={{ data, loading, error, reload }}>
      {children}
    </Context.Provider>
  );
}
 const useAddendumLibrary = () => useContext(Context);
// Export the same context for composed library surfaces and integration harnesses.

// AddendumResourcePicker
/** Everything a saved asset may hold. Anything else, such as customer details or prices, belongs to one scope. */
const assetFields: Record<AddendumResourceKind, (keyof AddendumPayload)[]> = {
  logo: ["logoDataUrl", "logoSize", "logoPlacement"],
  statement: ["signingStatement"],
  footer: ["footerText"],
  pdf: ["additionalPdfDataUrl", "additionalPdfName", "templateId"],
};
function pickPayload(payload: AddendumPayload | undefined, keys: string[]): AddendumPayload {
  return Object.fromEntries(Object.entries(payload ?? {}).filter(([key]) => keys.includes(key))) as AddendumPayload;
}
const assetPayload = (kind: AddendumResourceKind, payload?: AddendumPayload) => pickPayload(payload, assetFields[kind]);
/** Company defaults saved before assets were filtered can still hold a customer's details, so filter on read too. */
const companyDocumentDefaults = (payload?: AddendumPayload) =>
  documentDefaults(pickPayload(payload, Object.keys(documentDefaults())));

function ResourcePicker({
  kind,
  onSelect,
  value,
  onClear,
  hasCurrentValue,
}: {
  kind: AddendumResourceKind;
  onSelect: (resource: AddendumSavedResource) => void;
  value?: string;
  onClear?: () => void;
  hasCurrentValue?: boolean;
}) {
  const { data, loading } = useAddendumLibrary();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const request = useRef(0);
  const names = {
    logo: "logo",
    statement: "statement",
    footer: "footer note",
    pdf: "agreement PDF",
  };
  return (
    <div>
      <Select
        portal
        label={`Select a saved ${names[kind]}`}
        value={value ?? null}
        placeholder={
          loading ? "Loading saved choices…" : hasCurrentValue ? `Current ${names[kind]} included — choose to replace` : `Choose a saved ${names[kind]}`
        }
        disabled={loading || busy}
        options={[
          ...(onClear ? [{ value: "__none__", label: "No saved choice" }] : []),
          ...(data?.resources ?? [])
            .filter((r) => r.kind === kind)
            .map((r) => ({ value: r.id, label: r.name })),
        ]}
        onChange={async (id) => {
          if (id === "__none__") {
            request.current++;
            setBusy(false);
            setError("");
            onClear?.();
            return;
          }
          const ticket = ++request.current;
          setBusy(true);
          setError("");
          try {
            const resource = await addendumLibraryApi.resource(id);
            if (ticket === request.current) onSelect(resource);
          } catch {
            setError(
              "This saved choice is unavailable. Reload saved settings or choose another.",
            );
          } finally {
            if (ticket === request.current) setBusy(false);
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
 function SaveResourceButton({
  kind,
  payload,
  disabled,
}: {
  kind: AddendumResourceKind;
  payload: AddendumPayload;
  disabled?: boolean;
}) {
  const { canVerb } = useAuth();
  const { reload, data } = useAddendumLibrary();
  const [useByDefault, setUseByDefault] = useState(true);
  const [savedResource, setSavedResource] = useState<AddendumSavedResource | null>(null);
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const label = {
    logo: "logo",
    statement: "statement",
    footer: "footer note",
    pdf: "agreement PDF",
  }[kind];
  if (!canVerb("jobs:manage", "create")) return null;
  return (
    <>
      <OutlineButton
        disabled={disabled}
        onClick={() => {
          setError("");
          setSavedResource(null);
          setUseByDefault(true);
          setOpen(true);
        }}
      >
        Save {label} for future scopes of work
      </OutlineButton>
      {notice && <p role="status">{notice}</p>}
      <Dialog
        className="addendum-resource-dialog"
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title={`Save ${label}`}
        size="md"
      >
        <TextField
          label="Name your saved choice"
          value={name}
          maxLength={120}
          disabled={busy || Boolean(savedResource)}
          onChange={(e) => setName(e.target.value)}
          placeholder={`e.g. Our usual ${label}`}
        />
        <p>
          Shared with your team in this company. The current scope of work keeps its
          own copy.
        </p>
        {data?.canManageDefaults && <CheckboxChoice checked={useByDefault} disabled={busy} onClick={()=>setUseByDefault(v=>!v)}>Use automatically in new scopes of work</CheckboxChoice>}
        {error && <p role="alert">{error}</p>}
        <PrimaryButton
          disabled={busy || !name.trim()}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const saved = savedResource ?? await addendumLibraryApi.save({ kind, name: name.trim(), payload: assetPayload(kind, payload) });
              setSavedResource(saved);
              if(useByDefault && data?.canManageDefaults) await addendumLibraryApi.makeDefault(saved);
              else if(data?.canManageDefaults && data.defaults.revision === 0) await addendumLibraryApi.saveDefaults(data.defaults);
              await reload();
              setOpen(false);
              setName("");
              setNotice(
                useByDefault && data?.canManageDefaults ? `Saved ${label}. It will appear automatically in new addendums.` : `Saved ${label} for future selections.`,
              );
            } catch (e) {
              setError(
                (e as any)?.response?.data?.message ??
                  (savedResource ? "Your choice is saved, but the company default could not be updated. Try again." : "Could not save. Try again."),
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Save for future scopes of work"}
        </PrimaryButton>
      </Dialog>
    </>
  );
}

// AddendumLogoEditor
function AddendumLogoEditor({
  value,
  onChange,
  onResourceSelected,
  allowSave = true,
  resourceId,
  compact = false,
  savedAsset = false,
}: {
  value: AddendumPayload;
  onChange: (patch: AddendumPayload) => void;
  onResourceSelected?: (resource: AddendumSavedResource) => void;
  allowSave?: boolean;
  resourceId?: string;
  compact?: boolean;
  savedAsset?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null),
    request = useRef(0);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const pick = async (file?: File) => {
    if (!file) return;
    const ticket = ++request.current;
    setError("");
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError("Choose a PNG or JPEG up to 2 MB.");
      return;
    }
    setBusy(true);
    try {
      const image = await createImageBitmap(file);
      const valid =
        image.width > 0 &&
        image.height > 0 &&
        image.width <= 10000 &&
        image.height <= 10000 &&
        image.width * image.height <= 25000000;
      image.close();
      if (!valid) throw new Error();
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      if (ticket === request.current) onChange({ logoDataUrl: url });
    } catch {
      if (ticket === request.current)
        setError("This image could not be read. Choose another PNG or JPEG.");
    } finally {
      if (ticket === request.current) setBusy(false);
    }
  };
  return (
    <section className="pjw-card addendum-logo-editor">
      {!savedAsset && <h3>Company logo</h3>}
      <ResourcePicker
        hasCurrentValue={Boolean(value.logoDataUrl)}
        onClear={() => onChange({ logoDataUrl: null })}
        value={resourceId}
        kind="logo"
        onSelect={(resource) => {
          request.current++;
          setBusy(false);
          onChange(resource.payload ?? {});
          onResourceSelected?.(resource);
        }}
      />
      <FileInput
        hidden
        ref={input}
        aria-label="Upload scope of work logo"
        accept="image/png,image/jpeg"
        disabled={busy}
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {compact && <div className="addendum-logo-editor-summary">
        <div className="addendum-logo-editor-preview">{value.logoDataUrl ? <img src={value.logoDataUrl} alt="Selected scope of work logo" /> : <span>No logo selected</span>}</div>
        <div className="addendum-logo-editor-details"><p>PNG or JPEG · up to 2 MB</p><div className="addendum-logo-editor-actions">
          <OutlineButton disabled={busy} onClick={() => input.current?.click()}>{busy ? "Reading logo…" : value.logoDataUrl ? "Upload different logo" : "Upload logo"}</OutlineButton>
          {value.logoDataUrl && <><OutlineButton onClick={() => {request.current++; onChange({logoDataUrl: null});}}>Remove</OutlineButton>{allowSave && <SaveResourceButton kind="logo" payload={value} />}</>}
        </div></div>
      </div>}
      {!compact && <><OutlineButton disabled={busy} onClick={() => input.current?.click()}>
        {busy
          ? "Reading logo…"
          : value.logoDataUrl
            ? "Upload a different logo"
            : "Upload logo for this scope of work"}
      </OutlineButton>
      <p>PNG or JPEG · up to 2 MB</p></>}
      {error && <p role="alert">{error}</p>}
      {value.logoDataUrl && (
        <>
          {!compact && <><img
            src={value.logoDataUrl}
            alt="Selected scope of work logo"
            style={{
              maxWidth: 180,
              maxHeight: 80,
              objectFit: "contain",
              alignSelf: "start",
            }}
          />
          <OutlineButton
            onClick={() => {
              request.current++;
              onChange({ logoDataUrl: null });
            }}
          >
            Remove logo from this scope of work
          </OutlineButton>
          </>}
          <AddendumAppearance
            {...appearanceFromPayload(value)}
            mode="logo"
            onChange={(style) =>
              onChange({
                logoSize: style.logoSize,
                logoPlacement: style.logoPlacement,
              })
            }
          />
          {!compact && allowSave && <SaveResourceButton kind="logo" payload={value} />}
        </>
      )}
    </section>
  );
}

// AddendumPdfViewer
interface AddendumPdfViewerProps {
  /** Caller-owned authenticated PDF blob URL; this viewer never revokes it. */
  src: string;
  title?: string;
  updating?: boolean;
  compact?: boolean;
}

interface PageSize {
  width: number;
  height: number;
}

  function AddendumPdfViewer({
  src,
  title = "Scope of Work PDF",
  updating = false,
  compact = false,
}: AddendumPdfViewerProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const pageElements = useRef<Array<HTMLElement | null>>([]);
  const [displayed, setDisplayed] = useState<ViewerDocument | null>(null);
  const [candidate, setCandidate] = useState<ViewerDocument | null>(null);
  const pages = displayed?.pages ?? [];
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState<"page" | "width" | null>("width");
  const [height, setHeight] = useState(500);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => {
      setWidth(Math.max(0, element.clientWidth - 32));
      setHeight(
        Math.max(
          200,
          parseFloat(getComputedStyle(element).maxHeight) - 32 || 500,
        ),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setCandidate(null);
    if (!src) {
      setLoading(false);
      setError("No PDF is available to preview.");
      return;
    }
    const lease = acquirePdfDocument(src);
    void (async () => {
      try {
        const document = await lease.document;
        const sizes: PageSize[] = [];
        // Read each page's actual viewport: appended PDFs can mix page sizes
        // and rotation. The document stays shared with every page canvas.
        for (let number = 1; number <= document.numPages; number += 1) {
          if (!active) return;
          const page = await document.getPage(number);
          const size = page.getViewport({ scale: 1 });
          sizes.push({ width: size.width, height: size.height });
        }
        if (active) {
          if (displayed?.key === `${src}:${retry}`) {
            setCandidate(null);
            setLoading(false);
          } else setCandidate({ src, key: `${src}:${retry}`, pages: sizes });
        }
      } catch {
        if (active) {
          setLoading(false);
          setError(
            "The PDF could not be loaded. Retry the preview or open the PDF in a new tab.",
          );
        }
      }
    })();
    return () => {
      active = false;
      lease.release();
    };
  }, [src, retry]);

  const navigate = (number: number) => {
    const target = Math.max(1, Math.min(pages.length, number));
    const element = pageElements.current[target - 1];
    if (!element || !viewport.current) return;
    viewport.current.scrollTo({
      top: element.offsetTop - 16,
      behavior: "auto",
    });
    setCurrentPage(target);
  };
  const onScroll = () => {
    const scroll = viewport.current;
    if (!scroll || !pages.length) return;
    let nearest = 0;
    let distance = Infinity;
    pageElements.current.forEach((element, index) => {
      if (!element) return;
      const nextDistance = Math.abs(element.offsetTop - scroll.scrollTop - 16);
      if (nextDistance < distance) {
        nearest = index;
        distance = nextDistance;
      }
    });
    setCurrentPage(nearest + 1);
  };

  return (
    <section
      className={`addendum-pdf-viewer${compact ? " is-compact" : ""}`}
      aria-label={title}
      aria-busy={loading || updating}
    >
      <div className="addendum-pdf-toolbar">
        <div className="addendum-pdf-pagination" aria-label="PDF pages">
          {pages.length > 1 && (
            <OutlineButton
              aria-label="Previous PDF page"
              disabled={loading || currentPage <= 1}
              onClick={() => navigate(currentPage - 1)}
            >
              ←
            </OutlineButton>
          )}
          <span role="status" aria-live="polite">
            {pages.length
              ? pages.length === 1
                ? "1 page"
                : `${currentPage} / ${pages.length}`
              : "PDF preview"}
          </span>
          {pages.length > 1 && (
            <OutlineButton
              aria-label="Next PDF page"
              disabled={loading || currentPage >= pages.length}
              onClick={() => navigate(currentPage + 1)}
            >
              →
            </OutlineButton>
          )}
        </div>
        <div className="addendum-pdf-zoom" aria-label="PDF zoom">
          <OutlineButton
            aria-label="Zoom out"
            disabled={loading || (!fit && zoom <= 0.5)}
            onClick={() => {
              setFit(null);
              setZoom((value) => Math.max(0.5, value - 0.25));
            }}
          >
            −
          </OutlineButton>
          <OutlineButton
            aria-label="Fit PDF to width"
            title="Fit width"
            disabled={loading}
            aria-pressed={fit === "width"}
            onClick={() => {
              setFit("width");
              setZoom(1);
            }}
          >
            <TbArrowAutofitWidth aria-hidden="true" />
            <span>Fit width</span>
          </OutlineButton>
          <OutlineButton
            aria-label="Fit PDF to page"
            title="Fit page"
            aria-pressed={fit === "page"}
            disabled={loading}
            onClick={() => {
              setFit("page");
              setZoom(1);
            }}
          >
            <TbArrowAutofitHeight aria-hidden="true" />
            <span>Fit page</span>
          </OutlineButton>
          <OutlineButton
            aria-label="Zoom in"
            disabled={loading || zoom >= 2}
            onClick={() => {
              setFit(null);
              setZoom((value) => Math.min(2, value + 0.25));
            }}
          >
            +
          </OutlineButton>
        </div>
        {src && (
          <a
            className="addendum-pdf-open"
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${title} in a new tab`}
          >
            <span>Open PDF</span>
            <TbExternalLink size={18} aria-hidden="true" />
          </a>
        )}
      </div>
      {(updating || (loading && displayed)) && (
        <p className="addendum-pdf-message" role="status">
          Updating PDF preview…
        </p>
      )}
      <div
        ref={viewport}
        className="addendum-pdf-viewport"
        onScroll={onScroll}
        tabIndex={0}
        aria-label={`${title} pages`}
      >
        {loading && !displayed && (
          <div className="addendum-pdf-placeholder" role="status">
            Loading PDF preview…
          </div>
        )}
        {error && (
          <div
            className={
              displayed ? "addendum-pdf-message" : "addendum-pdf-placeholder"
            }
            role="alert"
          >
            <p>{error}</p>
            {src && (
              <OutlineButton onClick={() => setRetry((value) => value + 1)}>
                Retry preview
              </OutlineButton>
            )}
          </div>
        )}
        {[
          ...(displayed ? [displayed] : []),
          ...(candidate && candidate.key !== displayed?.key ? [candidate] : []),
        ].map((document) => (
          <PdfDocumentPages
            key={document.key}
            document={document}
            width={width}
            zoom={zoom}
            fitHeight={fit === "page" ? height : undefined}
            staging={document.key !== displayed?.key}
            pageElements={pageElements}
            onReady={() => {
              if (candidate?.key !== document.key) return;
              setDisplayed(document);
              setCandidate(null);
              setLoading(false);
              setCurrentPage(1);
              viewport.current?.scrollTo({ top: 0, left: 0 });
            }}
          />
        ))}
      </div>
    </section>
  );
}

interface ViewerDocument {
  src: string;
  key: string;
  pages: PageSize[];
}
function PdfDocumentPages({
  document,
  width,
  zoom,
  fitHeight,
  staging,
  pageElements,
  onReady,
}: {
  document: ViewerDocument;
  width: number;
  zoom: number;
  fitHeight?: number;
  staging: boolean;
  pageElements: React.MutableRefObject<Array<HTMLElement | null>>;
  onReady: () => void;
}) {
  const rendered = useRef(new Set<number>());
  const announced = useRef(false);
  const [errors, setErrors] = useState<Record<number, boolean>>({});
  return (
    <div
      aria-hidden={staging || undefined}
      style={
        staging
          ? {
              position: "absolute",
              top: 16,
              left: 16,
              right: 16,
              visibility: "hidden",
              pointerEvents: "none",
            }
          : undefined
      }
    >
      {document.pages.map((page, index) => {
        const pageWidth = Math.max(
          1,
          Math.round(
            Math.min(
              width,
              900,
              fitHeight ? (fitHeight * page.width) / page.height : Infinity,
            ) * zoom,
          ),
        );
        const pageHeight = Math.round((pageWidth * page.height) / page.width);
        return (
          <figure
            key={index}
            ref={(element) => {
              if (!staging) pageElements.current[index] = element;
            }}
            className="addendum-pdf-page"
            aria-label={`Page ${index + 1} of ${document.pages.length}`}
            style={{ width: pageWidth, height: pageHeight }}
          >
            <PdfPageCanvas
              key={`${document.key}:${staging ? "staging" : "visible"}`}
              pdfUrl={document.src}
              pageNumber={index + 1}
              width={pageWidth}
              height={pageHeight}
              onRenderError={() => {
                setErrors((previous) => ({ ...previous, [index]: true }));
                rendered.current.add(index);
                if (
                  rendered.current.size === document.pages.length &&
                  !announced.current
                ) {
                  announced.current = true;
                  onReady();
                }
              }}
              onRendered={() => {
                setErrors((previous) =>
                  previous[index] ? { ...previous, [index]: false } : previous,
                );
                rendered.current.add(index);
                if (
                  rendered.current.size === document.pages.length &&
                  !announced.current
                ) {
                  announced.current = true;
                  onReady();
                }
              }}
            />
            {errors[index] && (
              <figcaption className="addendum-pdf-page-error" role="alert">
                Page {index + 1} could not be rendered.{" "}
                <a
                  href={document.src}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open PDF
                </a>{" "}
                to review it.
              </figcaption>
            )}
          </figure>
        );
      })}
    </div>
  );
}

// AddendumPdfUpload
interface UploadedAddendumPdf { name: string; dataUrl: string }
  function AddendumPdfUpload({ value, onChange, disabled, resetKey, presentation = 'wizard' }: {
  value?: UploadedAddendumPdf | null;
  onChange: (file: UploadedAddendumPdf | null) => void;
  disabled?: boolean;
  resetKey?: number;
  presentation?: 'wizard' | 'asset';
}) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  useEffect(() => () => { request.current++; }, []);
  useEffect(() => { request.current++; setBusy(false); setError(''); }, [resetKey]);
  const pick = async (file?: File) => {
    if (!file) return;
    const ticket = ++request.current;
    setError('');
    if ((file.type !== 'application/pdf' && !(file.type === '' && /\.pdf$/i.test(file.name))) || file.size > 5 * 1024 * 1024 || !file.size) {
      setBusy(false);
      setError('Choose a PDF up to 5 MB.');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(`data:application/pdf;base64,${String(reader.result).split(',')[1]}`);
        reader.onerror = () => reject(new Error('The file could not be read.'));
        reader.readAsDataURL(file);
      });
      await addendumsApi.validatePdfUpload({ additionalPdfDataUrl: dataUrl, additionalPdfName: file.name });
      if (request.current === ticket) onChange({ name: file.name, dataUrl });
    } catch (failure) {
      if (request.current === ticket) setError((failure as { response?: { data?: { message?: string } } }).response?.data?.message || 'This PDF could not be read. Choose a finished PDF without a password or fillable fields.');
    } finally { if (request.current === ticket) setBusy(false); }
  };
  return <div className="addendum-pdf-upload">
    {presentation === 'asset' ? <><h4 className="saved-asset-pdf-heading">Agreement PDF pages</h4><p className="saved-asset-hint">Uploaded pages are included after your generated scope of work.</p></> : <><h4>Upload PDF pages</h4><p>Choose a file from your computer to add after the scope of work. You can also choose a PDF from Documents below.</p></>}
    <FileInput hidden ref={input} aria-label={value ? 'Replace additional PDF' : 'Upload additional PDF'} accept="application/pdf,.pdf" disabled={disabled || busy} onChange={event => { void pick(event.target.files?.[0]); event.target.value = ''; }} />
    <div className={presentation === 'asset' ? value ? 'saved-asset-file-card' : 'saved-asset-upload-empty' : undefined}>
    {presentation === 'asset' && value && <span className="saved-asset-pdf-icon" aria-hidden="true"><FileText size={25} /><span>PDF</span></span>}
    <div className={presentation === 'asset' ? 'saved-asset-file-details' : undefined}>
    {presentation === 'asset' && value && <strong>{value.name}</strong>}
    <div className="addendum-gallery-actions">
      <OutlineButton disabled={disabled || busy} onClick={() => input.current?.click()}>{busy ? 'Checking PDF…' : value ? 'Replace PDF' : 'Upload PDF'}</OutlineButton>
      {value && <>
        <OutlineButton disabled={disabled || busy} onClick={() => setPreview(true)}>{presentation === 'asset' ? 'Preview PDF' : 'Preview uploaded PDF'}</OutlineButton>
        <OutlineButton disabled={disabled} onClick={() => { request.current++; setBusy(false); setError(''); setPreview(false); onChange(null); }}>Remove PDF</OutlineButton>
      </>}
    </div>
    {presentation === 'asset' && !value && <p className="saved-asset-hint">Choose a finished PDF from your computer.</p>}
    </div></div>
    {presentation !== 'asset' && value && <p role="status"><strong>{value.name}</strong> · Uploaded pages will be included after your scope of work.</p>}
    {busy && <p role="status">Checking the file before adding it…</p>}
    <p>PDF · up to 5 MB · up to 50 pages · no password or fillable fields</p>
    {error && <p role="alert">{error}</p>}
    <Dialog open={preview && Boolean(value)} onClose={() => setPreview(false)} title={value?.name || 'Uploaded PDF'} size="lg">
      {value && <AddendumPdfViewer src={value.dataUrl} title={value.name} />}
    </Dialog>
  </div>;
}

// useUnsavedNavigationGuard
type NavigationEvent = Event & {
  destination: { url: string; key?: string };
  navigationType?: string;
  downloadRequest?: string | null;
};
type NavigationApi = EventTarget & {
  navigate: (url: string, options?: { history: "push" | "replace" }) => unknown;
  traverseTo: (key: string) => unknown;
};

/** Server autosave owns recovery; this dialog protects changes still in flight. */
 function useUnsavedNavigationGuard(dirty: () => boolean) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const allowLeave = useRef(false);
  const pending = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const navigation = (window as Window & { navigation?: NavigationApi })
      .navigation;
    const unload = (event: BeforeUnloadEvent) => {
      if (allowLeave.current || !dirtyRef.current()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const navigate = (event: Event) => {
      const next = event as NavigationEvent;
      if (allowLeave.current) return;
      if (
        !dirtyRef.current() ||
        !event.cancelable ||
        next.downloadRequest != null ||
        next.destination?.url === window.location.href
      )
        return;
      const from = new URL(window.location.href);
      const to = new URL(next.destination.url);
      // Persisting a new draft updates its address without leaving the editor.
      if (
        next.navigationType === "replace" &&
        from.origin === to.origin &&
        from.pathname === to.pathname &&
        from.searchParams.get("addendum") === "new" &&
        to.searchParams.get("addendum") &&
        to.searchParams.get("addendum") !== "new"
      )
        return;
      event.preventDefault();
      pending.current = () => {
        allowLeave.current = true;
        if (next.navigationType === "traverse" && next.destination.key)
          navigation?.traverseTo(next.destination.key);
        else
          navigation?.navigate(next.destination.url, {
            history: next.navigationType === "replace" ? "replace" : "push",
          });
      };
      setOpen(true);
    };
    const link = (event: MouseEvent) => {
      if (
        !dirtyRef.current() ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (
        event.target as Element | null
      )?.closest<HTMLAnchorElement>("a[href]");
      if (
        !anchor ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.href === window.location.href
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      const href = anchor.href;
      pending.current = () => {
        allowLeave.current = true;
        window.location.assign(href);
      };
      setOpen(true);
    };
    window.addEventListener("beforeunload", unload);
    if (navigation) navigation.addEventListener("navigate", navigate);
    else document.addEventListener("click", link, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      navigation?.removeEventListener("navigate", navigate);
      document.removeEventListener("click", link, true);
    };
  }, []);
  // Portalled above the settings dialog, which can be open when the manager leaves.
  const dialog = open && createPortal(
    <ConfirmDialog
      open={open}
      overlayZIndex={1100}
      onClose={() => {
        pending.current = null;
        setOpen(false);
      }}
      onConfirm={() => {
        const leave = pending.current;
        pending.current = null;
        setOpen(false);
        leave?.();
      }}
      title="Leave with unsaved changes?"
      message="Your last saved draft is kept. Changes that have not saved yet will be discarded."
      confirmLabel="Leave without saving"
      tone="destructive"
      trapFocus
    />,
    document.body,
  );
  return {
    dialog,
    allowNavigation: (action: () => void) => {
      allowLeave.current = true;
      action();
    },
  };
}

// AddendumTemplatePreview
function AddendumTemplatePreview(props:React.ComponentProps<typeof TemplatePreview>) {
 return <AddendumLibraryProvider><TemplatePreview {...props}/></AddendumLibraryProvider>;
}
function TemplatePreview({
  initial,
  onClose,
  onUse,
  disabled,
  onSaved,
  templatePage = false,
  templateId,
}: {
  initial: AddendumStarter;
  onClose: () => void;
  onUse: (value: AddendumStarter) => void;
  disabled?: boolean;
  onSaved?: () => void;
  templatePage?: boolean;
  templateId?: string;
}) {
  const [value, setValue] = useState<AddendumStarter>({
    documentAccent: "blue",
    documentLayout: "standard",
    ...initial,
  });
  const { canVerb } = useAuth();
  const initialSnapshot = useRef(
    JSON.stringify({
      documentAccent: "blue",
      documentLayout: "standard",
      ...initial,
    }),
  );
  const dirty = JSON.stringify(value) !== initialSnapshot.current;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const leave = () => {
    if (dirty) setConfirmLeave(true);
    else onClose();
  };
  const navigationGuard = useUnsavedNavigationGuard(
    () => JSON.stringify(value) !== initialSnapshot.current,
  );
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const currentUrl = useRef<string | null>(null);
  const [pdf, setPdf] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let url: string | undefined;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(() => {
      addendumsApi
        .templatePreview(value)
        .then((blob) => {
          if (!active) return;
          url = URL.createObjectURL(blob);
          if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
          currentUrl.current = url;
          setPdf(url);
        })
        .catch(() => {
          if (active)
            setError("The sample PDF could not be generated. Please retry.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 450);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [value, retry]);
  useEffect(
    () => () => {
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
    },
    [],
  );
  const saveTemplate = async () => {
    setSaving(true);
    setSaveStatus("");
    try {
      const input = {
        ...value,
        name: value.name?.trim() || value.title,
        documentAccent: value.documentAccent ?? "blue",
        documentLayout: value.documentLayout ?? "standard",
      };
      if (templateId)
        await addendumsApi.updateStarterTemplate(templateId, input);
      else await addendumsApi.saveStarterTemplate(input);
      initialSnapshot.current = JSON.stringify(value);
      setSaveStatus("Saved to organization templates.");
      onSaved?.();
    } catch {
      setSaveStatus("Could not save the template. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  const [brandingOpen, setBrandingOpen] = useState(false);
  const footer = (
    <div className="addendum-preview-footer">
      <OutlineButton disabled={saving} onClick={leave}>
        {templatePage ? "Back to scopes of work" : "Back to templates"}
      </OutlineButton>
      {templatePage ? (
        <PrimaryButton
          disabled={
            disabled ||
            saving ||
            !value.title.trim() ||
            loading ||
            Boolean(error)
          }
          onClick={saveTemplate}
        >
          {saving ? "Saving template…" : "Save template"}
        </PrimaryButton>
      ) : (
        <PrimaryButton
          disabled={
            disabled || !value.title.trim() || loading || Boolean(error)
          }
          onClick={() => {
            initialSnapshot.current = JSON.stringify(value);
            onUse(value);
          }}
        >
          Use for a scope of work →
        </PrimaryButton>
      )}
    </div>
  );
  const content = (
    <>
      {navigationGuard.dialog}
      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => {
          initialSnapshot.current = JSON.stringify(value);
          setConfirmLeave(false);
          navigationGuard.allowNavigation(onClose);
        }}
        title="Discard template changes?"
        message="Your unsaved changes will be lost."
        confirmLabel="Discard changes"
        trapFocus
      />
      <div className="addendum-preview-editor">
        <div className="addendum-preview-controls">
          {templatePage && (
            <TextField
              label="Template name (only your team sees this)"
              value={value.name || ""}
              onChange={(e) => setValue({ ...value, name: e.target.value })}
            />
          )}
          <TextField
            label="Document title"
            value={value.title}
            onChange={(e) => setValue({ ...value, title: e.target.value })}
          />
          <Textarea
            label="Scope headings & notes"
            value={value.description}
            onChange={(e) =>
              setValue({ ...value, description: e.target.value })
            }
          />
          <AddendumDocumentControls value={value} disabled={disabled || saving} onChange={patch=>setValue(v=>({...v,...patch}))}/>
          {!templatePage && canVerb("jobs:manage", "create") && (
            <div className="addendum-save-template">
              <OutlineButton
                disabled={disabled || saving || !value.title.trim()}
                onClick={saveTemplate}
              >
                {saving ? "Saving…" : "Save as organization template"}
              </OutlineButton>
              <span role="status">{saveStatus}</span>
            </div>
          )}

          <p>
            Wording, branding and appearance carry into your copy. Customer
            details are added in the guided steps.
          </p>
        </div>
        <div className="addendum-sample-pdf">
          {loading && <p role="status">Updating preview…</p>}
          {error && (
            <p role="alert">
              {error}{" "}
              <OutlineButton onClick={() => setRetry((x) => x + 1)}>
                Retry
              </OutlineButton>
            </p>
          )}
          {pdf && (
            <AddendumPdfViewer
              src={pdf}
              title="Sample scope of work with fictional details"
              updating={loading}
              compact
            />
          )}
        </div>
      </div>
      {templatePage && footer}
      {templatePage && saveStatus && <p role="status">{saveStatus}</p>}
    </>
  );
  if (templatePage)
    return (
      <section className="addendum-template-page">
        <h1>
          {templateId ? "Edit scope of work template" : "Create scope of work template"}
        </h1>
        <p>
          Choose the wording and appearance your team can reuse. The preview
          uses fictional customer details.
        </p>
        {content}
      </section>
    );
  return (
    <Dialog
      open
      onClose={leave}
      title="Preview your scope of work"
      subtitle="Fictional sample details show the finished PDF. They will not be copied into your scope of work."
      size="lg"
      className="addendum-template-preview-dialog"
      footer={footer}
    >
      {content}
    </Dialog>
  );
}

// AddendumTemplateGallery
interface Props {
  uploadedPdf?: UploadedAddendumPdf | null;
  onUploadedPdfChange?: (file: UploadedAddendumPdf | null) => void;
  templateId: string | null;
  onTemplateChange: (id: string | null) => void;
  logoDataUrl: string | null;
  onLogoChange: (url: string | null) => void;
  disabled?: boolean;
  hideLogo?: boolean;
  launcher?: boolean;
  onUseStarter?: (starter: AddendumStarter) => void;
}

  function AddendumTemplateGallery({
  templateId,
  onTemplateChange,
  uploadedPdf,
  onUploadedPdfChange,
  logoDataUrl,
  onLogoChange,
  disabled,
  hideLogo = false,
  launcher = false,
  onUseStarter,
}: Props) {
  const { hasPermission, canVerb } = useAuth();
  const router = useOrgRouter();
  const navigation = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const previewId = launcher ? params.get("template") : null;
  const [savedStarters, setSavedStarters] = useState<SavedAddendumStarter[]>(
    [],
  );
  const [starterRevision, setStarterRevision] = useState(0);
  useEffect(() => {
    let active = true;
    addendumsApi
      .starterTemplates()
      .then((items) => {
        if (active) setSavedStarters(items);
      })
      .catch(() => {
        if (active)
          setTemplateActionError(
            "Organization templates could not be loaded. Try again.",
          );
      });
    return () => {
      active = false;
    };
  }, [starterRevision]);
  const savedStarter = savedStarters.find(
    (item) => `saved-${item.id}` === previewId,
  );
  const previewStarter = previewId?.startsWith("starter-")
    ? ADDENDUM_STARTERS[Number(previewId.slice(8)) - 1]
    : null;
  const openSample = (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("template", id);
    navigation.push(`${pathname}?${next}`, { scroll: false });
  };
  const closeSample = () => {
    const next = new URLSearchParams(params.toString());
    next.delete("template");
    navigation.push(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  };
  const [templates, setTemplates] = useState<AddendumTemplateGalleryContractTemplate[]>([]);
  const previewUpload = templates.find((t) => t.id === previewId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logoError, setLogoError] = useState("");
  const [preview, setPreview] = useState<AddendumTemplateGalleryContractTemplate | null>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const request = useRef(0);
  const logoRequest = useRef(0);
  const selectionRequest = useRef(0);
  const [uploadReset, setUploadReset] = useState(0);
  const logoInput = useRef<HTMLInputElement>(null);
  const [archiveTarget, setArchiveTarget] = useState<SavedAddendumStarter>();
  const [archived, setArchived] = useState<SavedAddendumStarter>();
  const [viewAll, setViewAll] = useState(false);
  const [templateActionError, setTemplateActionError] = useState("");
  const carousel = useRef<HTMLDivElement>(null);
  const [templateMenu, setTemplateMenu] = useState<string | null>(null);
  const canRead = hasPermission("documents:view");
  const load = useCallback(
    async (nextPage = 1) => {
      if (!canRead) return;
      const ticket = ++request.current;
      setLoading(true);
      setError("");
      try {
        const rows = await signableDocumentsApi.getTemplates({
          page: nextPage,
          limit: 100,
          archived: "false",
        });
        if (ticket !== request.current) return;
        const eligible = rows.filter(
          (t) => !t.archived && /^addendums?$/i.test(t.category?.trim() || ""),
        );
        setTemplates((prev) =>
          nextPage === 1
            ? eligible
            : [
                ...prev,
                ...eligible.filter((t) => !prev.some((p) => p.id === t.id)),
              ],
        );
        setPage(nextPage);
        setMore(rows.length === 100);
      } catch {
        if (ticket === request.current)
          setError(
            "Templates could not be loaded. Your selected template has been kept.",
          );
      } finally {
        if (ticket === request.current) setLoading(false);
      }
    },
    [canRead],
  );
  useEffect(() => {
    void load();
    return () => {
      request.current++;
      logoRequest.current++;
      selectionRequest.current++;
    };
  }, [load]);
  useEffect(() => {
    const requestedId =
      templateId ||
      (previewId && !previewId.startsWith("starter-") ? previewId : null);
    if (!requestedId || requestedId.startsWith("saved-") || !canRead) return;
    let cancelled = false;
    void signableDocumentsApi
      .getTemplate(requestedId)
      .then((t) => {
        if (!cancelled)
          setTemplates((prev) =>
            prev.some((p) => p.id === t.id) ? prev : [...prev, t],
          );
      })
      .catch(() => {
        if (!cancelled)
          setError(
            "The selected template is unavailable. Choose another template before preparing the document.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [templateId, previewId, canRead]);

  const choose = async (template: AddendumTemplateGalleryContractTemplate) => {
    const selection = ++selectionRequest.current;
    setUploadReset(value => value + 1);
    setError("");
    try {
      const full = await signableDocumentsApi.getTemplate(template.id);
      if (selection !== selectionRequest.current) return;
      if (
        full.archived ||
        !/^addendums?$/i.test(full.category?.trim() || "") ||
        (full.fields ?? []).length > 0
      ) {
        setError(
          "Choose a finished Scope of Work PDF without fillable fields or signature placements. The customer details are added on separate pages.",
        );
        return;
      }
      if (launcher) openSample(full.id);
      else onTemplateChange(full.id);
    } catch {
      setError("This template could not be checked. Please try again.");
    }
  };
  const pickLogo = async (file?: File) => {
    if (!file) return;
    const ticket = ++logoRequest.current;
    setLogoError("");
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setLogoError("Choose a PNG or JPEG smaller than 2 MB.");
      return;
    }
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const bitmap = await createImageBitmap(file);
      const valid =
        bitmap.width > 0 &&
        bitmap.height > 0 &&
        bitmap.width <= 10000 &&
        bitmap.height <= 10000;
      bitmap.close();
      if (!valid) throw new Error("Invalid image dimensions");
      if (ticket === logoRequest.current) onLogoChange(url);
    } catch {
      if (ticket === logoRequest.current)
        setLogoError(
          "This image could not be read. Choose another PNG or JPEG.",
        );
    }
  };

  return (
    <section
      className="addendum-gallery"
      aria-label="Scope of Work templates and branding"
    >
      <div className="addendum-gallery-heading">
        <div>
          {launcher ? <h2>Start with a template</h2> : <h3>Additional PDF pages</h3>}
          <p>
            {launcher
              ? "Choose a starting point for your scope. Company document defaults apply automatically and can be edited for each scope of work."
              : "Optionally append finished PDF pages after your scope of work."}
          </p>
        </div>
        <div className="addendum-gallery-actions">
          {launcher && !viewAll && (
            <>
              <OutlineButton
                className="addendum-carousel-arrow"
                aria-label="Previous templates"
                onClick={(event) =>
                  carousel.current?.scrollBy({
                    left: -300,
                    behavior: event.detail === 0 || window.matchMedia(
                      "(prefers-reduced-motion: reduce)",
                    ).matches
                      ? "instant"
                      : "smooth",
                  })
                }
              >
                ←
              </OutlineButton>
              <OutlineButton
                className="addendum-carousel-arrow"
                aria-label="Next templates"
                onClick={(event) =>
                  carousel.current?.scrollBy({
                    left: 300,
                    behavior: event.detail === 0 || window.matchMedia(
                      "(prefers-reduced-motion: reduce)",
                    ).matches
                      ? "instant"
                      : "smooth",
                  })
                }
              >
                →
              </OutlineButton>
            </>
          )}
          {canRead && !launcher && (
            <OutlineButton
              type="button"
              disabled={loading || disabled}
              className="addendum-quiet-refresh"
              onClick={() => {
                void load();
                setStarterRevision((x) => x + 1);
              }}
            >
              Refresh
            </OutlineButton>
          )}
          {launcher && (
            <OutlineButton onClick={() => setViewAll((v) => !v)}>
              {viewAll ? "Show carousel" : "View all templates"}
            </OutlineButton>
          )}
          {launcher && canVerb("jobs:manage", "create") && (
            <Link
              className="addendum-create-template"
              href={router.prefixPath("/jobs/addendums/templates")}
            >
              <span aria-hidden="true">＋</span> Create template
            </Link>
          )}
        </div>
      </div>
      {archived && (
        <div role="status">
          Template archived.{" "}
          <OutlineButton
            onClick={async () => {
              try {
                await addendumsApi.restoreStarterTemplate(archived.id);
                setArchived(undefined);
                setStarterRevision((x) => x + 1);
              } catch {
                setTemplateActionError(
                  "Could not restore template. Try again.",
                );
              }
            }}
          >
            Undo archive
          </OutlineButton>
        </div>
      )}
      {templateActionError && (
        <p role="alert">
          {templateActionError}{" "}
          <OutlineButton
            onClick={() => {
              setTemplateActionError("");
              setStarterRevision((x) => x + 1);
              void load();
            }}
          >
            Reload templates
          </OutlineButton>
        </p>
      )}
      {!launcher && (
        <p className="addendum-gallery-help">
          Upload a PDF from your computer or choose existing pages from Documents.
          Only one source of additional pages is selected at a time.
        </p>
      )}
      {!launcher && onUploadedPdfChange && <AddendumPdfUpload value={uploadedPdf} resetKey={uploadReset} onChange={(file) => { selectionRequest.current++; onUploadedPdfChange(file); }} disabled={disabled} />}
      {error && (
        <p role="alert" className="addendum-gallery-error">
          {error}
        </p>
      )}
      {!canRead && !launcher && (
        <p>
          You can upload your own PDF. Browsing the template library requires Documents permission.
        </p>
      )}
      <div
        ref={carousel}
        className={
          launcher && !viewAll
            ? "addendum-template-carousel"
            : "addendum-template-grid"
        }
        aria-label="Choose a template"
        tabIndex={launcher ? 0 : undefined}
      >
        {launcher && onUseStarter ? (
          <AddendumStarters onPreview={openSample} disabled={disabled} />
        ) : (
          <article
            className={`addendum-template-card ${!launcher && templateId === null && !uploadedPdf ? "is-selected" : ""}`}
          >
            <button
              type="button"
              disabled={disabled}
              aria-pressed={launcher ? undefined : templateId === null && !uploadedPdf}
              onClick={() => { selectionRequest.current++; setUploadReset(value => value + 1); onTemplateChange(null); }}
              className="addendum-template-select"
            >
              <span className="addendum-template-name">
                No additional pages
              </span>
              <span className="addendum-template-description">
                Use the document built from your customer, scope and payment
                details.
              </span>
              {launcher && (
                <span className="addendum-template-cta">
                  Preview & customize →
                </span>
              )}
            </button>
          </article>
        )}
        {launcher &&
          savedStarters.map((starter) => (
            <article key={starter.id} className="addendum-template-card">
              <button
                className="addendum-template-select"
                disabled={disabled}
                type="button"
                onClick={() => openSample(`saved-${starter.id}`)}
              >
                <StarterThumbnail starter={starter} />
                <span className="addendum-template-name">
                  {starter.name || starter.title}
                </span>
                <span className="addendum-template-description">
                  Organization template
                </span>
                <span className="addendum-template-cta">
                  Preview & customize →
                </span>
              </button>
              <div className="addendum-template-tools">
                <span className="addendum-starter-badge">
                  Your organization
                </span>
                {(canVerb("jobs:manage", "edit") ||
                  canVerb("jobs:manage", "create")) && (
                  <Menu
                    open={templateMenu === starter.id}
                    onClose={() => setTemplateMenu(null)}
                    portal
                    placement="bottom-end"
                    ariaLabel="Template actions"
                    trigger={
                      <IconButton
                        size="sm"
                        ariaLabel={`Actions for ${starter.name || starter.title}`}
                        aria-haspopup="menu"
                        aria-expanded={templateMenu === starter.id}
                        onClick={() =>
                          setTemplateMenu(
                            templateMenu === starter.id ? null : starter.id,
                          )
                        }
                      >
                        •••
                      </IconButton>
                    }
                  >
                    {canVerb("jobs:manage", "edit") && (
                      <MenuItem
                        onSelect={() =>
                          navigation.push(
                            router.prefixPath(
                              `/jobs/addendums/templates?edit=${starter.id}`,
                            ),
                          )
                        }
                      >
                        Edit / rename
                      </MenuItem>
                    )}
                    {canVerb("jobs:manage", "create") && (
                      <MenuItem
                        onSelect={async () => {
                          try {
                            await addendumsApi.saveStarterTemplate({
                              ...starter,
                              name: `${starter.name || starter.title} copy`,
                            });
                            setStarterRevision((x) => x + 1);
                          } catch {
                            setTemplateActionError(
                              "Could not duplicate template. Try again.",
                            );
                          }
                        }}
                      >
                        Duplicate
                      </MenuItem>
                    )}
                    {canVerb("jobs:manage", "edit") && (
                      <MenuItem onSelect={() => setArchiveTarget(starter)}>
                        Archive
                      </MenuItem>
                    )}
                  </Menu>
                )}
              </div>
            </article>
          ))}
        {templates.map((template) => (
          <article
            key={template.id}
            className={`addendum-template-card ${!launcher && templateId === template.id ? "is-selected" : ""}`}
          >
            <button
              type="button"
              disabled={disabled || template.archived}
              className="addendum-template-select"
              aria-pressed={launcher ? undefined : templateId === template.id}
              onClick={() => void choose(template)}
            >
              <div className="addendum-template-thumb" aria-hidden="true">
                {template.fileUrl ? (
                  <PdfPageCanvas
                    pdfUrl={template.fileUrl}
                    pageNumber={1}
                    width={180}
                    height={233}
                  />
                ) : (
                  <span>Preview unavailable</span>
                )}
              </div>
              <span className="addendum-template-name">{template.title}</span>
              <span className="addendum-template-description">
                {template.description?.trim() ||
                  "Adds this reusable document after your customer, scope and payment summary."}
              </span>
              <span className="addendum-template-description">
                {template.pageCount} additional{" "}
                {template.pageCount === 1 ? "page" : "pages"} · No signing
              </span>
              {launcher && (
                <span className="addendum-template-cta">
                  Preview & customize →
                </span>
              )}
            </button>
            <div className="addendum-template-tools">
              <button type="button" onClick={() => setPreview(template)}>
                Preview
              </button>
              {canVerb("documents:manage", "edit") && (
                <a
                  href={router.prefixPath(
                    `/documents/templates/${encodeURIComponent(template.id)}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Edit ↗
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
      {loading && <p role="status">Loading templates…</p>}
      {more && (
        <OutlineButton
          type="button"
          disabled={loading}
          onClick={() => void load(page + 1)}
        >
          Load more templates
        </OutlineButton>
      )}
      {!launcher && !hideLogo && (
        <div className="addendum-logo-settings">
          <div>
            <h4>Your logo</h4>
            <p>
              Used on this scope of work’s details pages. Your organization logo
              stays as it is.
            </p>
            <FileInput
              hidden
              ref={logoInput}
              aria-label={logoDataUrl ? "Replace logo" : "Upload logo"}
              accept="image/png,image/jpeg"
              disabled={disabled}
              onChange={(event) => {
                void pickLogo(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <OutlineButton
              type="button"
              disabled={disabled}
              onClick={() => logoInput.current?.click()}
            >
              {logoDataUrl ? "Replace logo" : "Upload logo"}
            </OutlineButton>
            <p style={{ marginTop: 8 }}>PNG or JPEG · up to 2 MB</p>
            {logoError && (
              <p role="alert" className="addendum-gallery-error">
                {logoError}
              </p>
            )}
          </div>
          {logoDataUrl && (
            <div className="addendum-logo-preview">
              <img src={logoDataUrl} alt="Scope of Work logo" />
              <OutlineButton
                type="button"
                disabled={disabled}
                onClick={() => {
                  logoRequest.current++;
                  onLogoChange(null);
                }}
              >
                Remove logo
              </OutlineButton>
            </div>
          )}
        </div>
      )}
      {launcher &&
        previewId &&
        (previewStarter || savedStarter || previewUpload) &&
        onUseStarter && (
          <AddendumTemplatePreview
            key={previewId}
            onSaved={() => setStarterRevision((x) => x + 1)}
            initial={
              savedStarter ??
              (previewStarter
                ? { ...previewStarter }
                : {
                    title: previewUpload!.title,
                    description: "",
                    templateId: previewUpload!.id,
                  })
            }
            onClose={closeSample}
            onUse={onUseStarter}
            disabled={disabled}
          />
        )}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive template?"
        message="Existing scopes of work keep their contents. You can undo this after archiving."
        confirmLabel="Archive template"
        onClose={() => setArchiveTarget(undefined)}
        onConfirm={async () => {
          if (!archiveTarget) return;
          try {
            await addendumsApi.archiveStarterTemplate(archiveTarget.id);
            setArchived(archiveTarget);
            setArchiveTarget(undefined);
            setStarterRevision((x) => x + 1);
          } catch {
            setTemplateActionError("Could not archive template. Try again.");
          }
        }}
        trapFocus
      />
      <Dialog
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.title}
        subtitle="Template pages appear after your scope of work details."
        size="lg"
      >
        {preview?.fileUrl && (
          <div className="addendum-template-full-preview">
            {Array.from(
              { length: Math.min(preview.pageCount || 1, 50) },
              (_, i) => (
                <div
                  key={i}
                  style={{
                    position: "relative",
                    width: 540,
                    aspectRatio: "540 / 699",
                  }}
                >
                  <PdfPageCanvas
                    pdfUrl={preview.fileUrl}
                    pageNumber={i + 1}
                    width={540}
                    height={699}
                  />
                </div>
              ),
            )}
            {preview.pageCount > 50 && (
              <a
                href={preview.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open all pages
              </a>
            )}
          </div>
        )}
      </Dialog>
    </section>
  );
}

// AddendumDocumentControls
type AddendumDocumentSection = "brand" | "content" | "signature" | "agreement" | "style";

  function AddendumDocumentControls({
  value,
  onChange,
  onResourceSelected,
  resourceIds,
  disabled,
  section,
  separateStyle = false,
}: {
  value: AddendumPayload;
  onChange: (patch: AddendumPayload) => void;
  onResourceSelected?: (
    kind: AddendumResourceKind,
    resource: AddendumSavedResource,
  ) => void;
  resourceIds?: Partial<Record<AddendumResourceKind, string>>;
  disabled?: boolean;
  /** When provided, keep all controls mounted and show only this defaults section. */
  section?: AddendumDocumentSection;
  /** Keep brand and style separate in the wizard; defaults retain their combined brand section. */
  separateStyle?: boolean;
}) {
  const apply = (
    kind: AddendumResourceKind,
    resource: AddendumSavedResource,
  ) => {
    onChange({
      ...assetPayload(kind, resource.payload),
      ...(kind === "pdf" ? { templateId: null } : {}),
    });
    onResourceSelected?.(kind, resource);
  };
  return (
    <fieldset
      className="addendum-document-settings"
      disabled={disabled}
      style={{ border: 0, padding: 0, minWidth: 0, display: "grid", gap: 20 }}
    >
      <section className="pjw-card" hidden={Boolean(section && section !== "signature")}>
        <h3>Customer signature</h3>
        <SegmentedControl<"none" | "signature">
          items={[
            { id: "none", label: "No signature" },
            { id: "signature", label: "Include signature line" },
          ]}
          value={value.customerSignature ? "signature" : "none"}
          onChange={(v) => onChange({ customerSignature: v === "signature" })}
          ariaLabel="Customer signature"
        />
        <p>Include an optional customer signature and date line in the PDF.</p>
      </section>
      <section className="pjw-card" hidden={Boolean(section && section !== "signature")}>
        <h3>Statement before signing</h3>
        <p>
          Write the acknowledgement you want the customer to read. Leave blank
          to omit it.
        </p>
        <ResourcePicker
          onClear={() => onChange({ signingStatement: "" })}
          value={resourceIds?.statement}
          hasCurrentValue={Boolean(value.signingStatement?.trim())}
          kind="statement"
          onSelect={(r) => apply("statement", r)}
        />
        <Textarea
          label="Your statement"
          rows={4}
          maxLength={10000}
          value={value.signingStatement ?? ""}
          onChange={(e) => onChange({ signingStatement: e.target.value })}
        />
        {!value.customerSignature && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            <span>
              Keep this statement as an acknowledgement when no signature is
              included
            </span>
            <Switch
              checked={Boolean(value.keepStatementWithoutSignature)}
              onChange={(keepStatementWithoutSignature) =>
                onChange({ keepStatementWithoutSignature })
              }
              ariaLabel="Keep statement without signature"
            />
          </div>
        )}
        {value.signingStatement?.trim() && (
          <>
            <OutlineButton onClick={() => onChange({ signingStatement: "" })}>
              Remove statement from this scope of work
            </OutlineButton>
            <SaveResourceButton kind="statement" payload={value} />
          </>
        )}
      </section>
      <div hidden={Boolean(section && section !== "brand")}>
      <AddendumLogoEditor
        compact={Boolean(section)}
        resourceId={resourceIds?.logo}
        value={value}
        onChange={onChange}
        onResourceSelected={(r) => onResourceSelected?.("logo", r)}
      />
      </div>
      <section className="pjw-card" hidden={Boolean(section && section !== "content")}>
        <h3>Document content</h3>
        <AddendumAppearance
          {...appearanceFromPayload(value)}
          mode="content"
          onChange={(v) =>
            onChange({
              showDates: v.showDates,
              showPayment: v.showPayment,
              workDisplay: v.workDisplay,
            })
          }
        />
        <div>
          <h4>Business information</h4>
          <p>Your business name, address, contact details, and license are automatically taken from Business Profile and included in the preview.</p>
        </div>
        <ResourcePicker
          onClear={() => onChange({ footerText: "" })}
          value={resourceIds?.footer}
          hasCurrentValue={Boolean(value.footerText?.trim())}
          kind="footer"
          onSelect={(r) => apply("footer", r)}
        />
        <Textarea
          className="addendum-footer-editor"
          label="Agreement or footer note · optional"
          rows={3}
          maxLength={1000}
          value={value.footerText ?? ""}
          onChange={(e) => onChange({ footerText: e.target.value })}
        />
        {value.footerText?.trim() && (
          <SaveResourceButton kind="footer" payload={value} />
        )}
      </section>
      <section className="pjw-card" hidden={Boolean(section && section !== "agreement")}>
        <ResourcePicker
          onClear={() =>
            onChange({
              additionalPdfDataUrl: null,
              additionalPdfName: "",
              templateId: null,
            })
          }
          value={resourceIds?.pdf}
          hasCurrentValue={Boolean(value.additionalPdfDataUrl || value.templateId)}
          kind="pdf"
          onSelect={(r) => apply("pdf", r)}
        />
        <AddendumTemplateGallery
          hideLogo
          templateId={value.templateId ?? null}
          onTemplateChange={(templateId) =>
            onChange({
              templateId,
              additionalPdfDataUrl: null,
              additionalPdfName: "",
            })
          }
          uploadedPdf={
            value.additionalPdfDataUrl
              ? {
                  dataUrl: value.additionalPdfDataUrl,
                  name: value.additionalPdfName || "Uploaded PDF",
                }
              : null
          }
          onUploadedPdfChange={(file) =>
            onChange({
              templateId: null,
              additionalPdfDataUrl: file?.dataUrl ?? null,
              additionalPdfName: file?.name ?? "",
            })
          }
          logoDataUrl={null}
          onLogoChange={() => {}}
          disabled={disabled}
        />
        {value.additionalPdfDataUrl && (
          <SaveResourceButton kind="pdf" payload={value} />
        )}
      </section>
      <div hidden={Boolean(section && section !== (separateStyle ? "style" : "brand"))}>
      <AddendumAppearance
        {...appearanceFromPayload(value)}
        mode="style"
        disabled={disabled}
        onChange={(v) =>
          onChange({
            documentAccent: v.documentAccent,
            documentLayout: v.documentLayout,
            documentTextSize: v.documentTextSize,
            sectionStyle: v.sectionStyle,
          })
        }
      />
      </div>
    </fieldset>
  );
}

// AddendumPricing
type AddendumPricingState = WizardState & { pricingMode?: 'single' | 'itemized' | 'jobs' };

  function AddendumPricing({ st, set }: {
  st: AddendumPricingState;
  set: (patch: Partial<AddendumPricingState>) => void;
}) {
  const currency = useStudioCurrency();
  const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  const total = addendumTotal(st);
  // One total applies until a job has its own price. This matches addendumTotal.
  const usesOneTotal = st.pricingMode !== 'jobs' && st.pricingMode !== 'itemized' && !st.projects.some(project => project.price !== undefined);
  const showTotalField = !st.projects.length || (usesOneTotal && (st.pricingMode === 'single' || st.overrideValue !== ''));
  return <section className={`scope-card ${addendumPricingStyles.root}`} aria-label="Pricing">
    <h3>What is the total price?</h3>
    {showTotalField && <TextField
      label={`Total price (${currency})`}
      type="number"
      min="0"
      step="0.01"
      placeholder="Not decided"
      value={st.projects.length || usesOneTotal ? st.overrideValue : ''}
      onChange={event => {
        if (validAmount(event.target.value)) set({ pricingMode: 'single', overrideValue: event.target.value });
      }}
    />}
    {st.projects.length > 0 && <p>{showTotalField
      ? 'Or set a price for each job. Job prices replace the total above.'
      : 'Set a price for each job. Leave it empty if it is undecided, or enter 0 for included work.'}</p>}
    {st.projects.map(project => {
      const price = addendumJobPrice(project);
      return <div key={project.id} className={addendumPricingStyles.row}>
        <div><h4>{project.name || 'Untitled job'}</h4><p>{project.items.filter(item => item.name.trim()).length} selected work items</p></div>
        <TextField label={`Job price (${currency})`} aria-label={`Price for ${project.name || 'untitled job'}`} type="number" min="0" step="0.01" placeholder="Not decided" value={price == null ? '' : String(price)}
          onChange={event => {
            const value = event.target.value;
            const price = value === '' ? null : Number(value);
            if (price != null && (!Number.isFinite(price) || price < 0 || price > 1e10)) return;
            set({ pricingMode: 'jobs', overrideValue: '', projects: st.projects.map(p => p.id === project.id ? { ...p, price } : p) });
          }} />
        <strong className={addendumPricingStyles.amount}>{price == null ? 'To be confirmed' : money(price)}</strong>
      </div>;
    })}
    {!showTotalField && <p className={addendumPricingStyles.total}>Total: <strong>{total == null ? 'To be confirmed' : money(total)}</strong></p>}
  </section>;
}

// AddendumPaymentTerms
const validAmount = (value: string, max = 1e10) =>
  value === "" ||
  (/^\d+(?:\.\d{0,2})?$/.test(value) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0 &&
    Number(value) <= max);
type AddendumPaymentTermsProps = {
  st: AddendumPricingState;
  set: (patch: Partial<AddendumPricingState>) => void;
  currency: string;
};
const PAYMENT_METHODS = [
  { id: "cash", label: "Customer pays", hint: "The customer pays you directly." },
  { id: "loan", label: "Financing", hint: "The full price will be financed." },
  { id: "split", label: "Part customer, part financing", hint: "Some paid directly, the rest financed." },
  { id: "", label: "Decide later", hint: "Leave the method undecided and continue." },
] as const;
const paymentMethodLabel = (payment: string) =>
  PAYMENT_METHODS.find((method) => method.id && method.id === payment)?.label ?? "Not decided";
 function AddendumPaymentMethod({
  st,
  set,
  currency,
}: AddendumPaymentTermsProps) {
  return (
    <>
      <div
        className={`${paymentMethodChoicesStyles.choices} ${addendumPaymentRedesignStyles.methodChoices}`}
        role="group"
        aria-label="Payment method"
      >
        {PAYMENT_METHODS.map((option) => (
          <button
            type="button"
            key={option.id}
            aria-pressed={st.payment === option.id}
            onClick={() => set({ payment: option.id as AddendumPricingState["payment"] })}
          >
            <span className={paymentMethodChoicesStyles.title}>
              <span className={paymentMethodChoicesStyles.indicator} aria-hidden="true">
                {st.payment === option.id ? "✓" : ""}
              </span>
              {option.label}
            </span>
            <span className={paymentMethodChoicesStyles.description}>{option.hint}</span>
          </button>
        ))}
      </div>
      {st.payment === "split" && (
        <TextField
          label={`Amount paid directly (${currency})`}
          type="number"
          min="0"
          step="0.01"
          value={st.splitCash}
          placeholder="Leave blank if undecided"
          onChange={(e) => {
            if (validAmount(e.target.value)) set({ splitCash: e.target.value });
          }}
          hint="The rest of the total will be financed. This is separate from the deposit."
        />
      )}
    </>
  );
}
 function AddendumDepositSchedule({
  st,
  set,
  currency,
  total,
}: AddendumPaymentTermsProps & { total: number | null }) {
  const { paymentPlans } = usePreJobData();
  const money = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
      value,
    );
  const remaining =
    total == null || (st.takeDownPayment && st.downPaymentAmount === "")
      ? null
      : total - (st.takeDownPayment ? Number(st.downPaymentAmount) : 0);
  const resolvedAmount = (payment: AddendumPricingState["milestones"][number]) =>
    payment.mode === "PERCENT"
      ? remaining == null || payment.percentage === ""
        ? null
        : (remaining * Number(payment.percentage)) / 100
      : payment.amount === ""
        ? null
        : Number(payment.amount);
  const amounts = st.milestones.map(resolvedAmount);
  const scheduled = amounts.length && amounts.every((amount) => amount != null)
    ? amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0)
    : null;
  const row = () => ({
    id: crypto.randomUUID(),
    label: "",
    mode: "AMOUNT" as const,
    amount: "",
    percentage: "",
    dueDate: "",
  });
  const apply = (kind: "one" | "two" | "custom") =>
    set({
      paymentPlanId: "__custom__",
      milestones:
        kind === "custom"
          ? [row()]
          : (kind === "one" ? ["100"] : ["50", "50"]).map(
              (percentage, index) => ({
                ...row(),
                label:
                  kind === "one"
                    ? "Balance"
                    : index === 0
                      ? "First payment"
                      : "Final payment",
                mode: "PERCENT" as const,
                percentage,
              }),
            ),
    });
  return (
    <>
      <section className="scope-card">
        <h3>Deposit</h3>
        <p>Will the customer pay anything upfront?</p>
        <SegmentedControl<"none" | "deposit">
          ariaLabel="Deposit choice"
          items={[
            { id: "none", label: "No deposit" },
            { id: "deposit", label: "Add a deposit" },
          ]}
          value={st.takeDownPayment ? "deposit" : "none"}
          onChange={(v) => set({ takeDownPayment: v === "deposit" })}
        />
        {st.takeDownPayment && (
          <TextField
            label={`Deposit amount (${currency})`}
            aria-label="Deposit amount"
            type="number"
            min="0"
            step="0.01"
            value={st.downPaymentAmount}
            placeholder="Leave blank if undecided"
            onChange={(e) => {
              if (validAmount(e.target.value))
                set({ downPaymentAmount: e.target.value });
            }}
          />
        )}
        {st.takeDownPayment && remaining != null && (remaining < 0
          ? <p role="alert">The deposit is higher than the total price. Check these amounts before continuing.</p>
          : <p>Remaining after the deposit: <strong>{money(remaining)}</strong></p>)}
      </section>
      <section className="scope-card">
        <div className={addendumPaymentRedesignStyles.termHeading}>
          <h3>Remaining payments</h3>
          {Boolean(st.milestones.length) && (
            <OutlineButton
              onClick={() => set({ milestones: [], paymentPlanId: "__none__" })}
            >
              Remove schedule
            </OutlineButton>
          )}
        </div>
        <p>
          {st.milestones.length
            ? "Name each payment, enter its amount and add a date if you know it."
            : "Add a schedule if you have agreed one. Otherwise leave it undecided."}
        </p>
        {!st.milestones.length && (
          <div className={addendumPaymentRedesignStyles.scheduleActions}>
            <OutlineButton onClick={() => apply("one")}>
              One payment
            </OutlineButton>
            <OutlineButton onClick={() => apply("two")}>
              Two equal payments
            </OutlineButton>
            <OutlineButton onClick={() => apply("custom")}>
              Custom schedule
            </OutlineButton>
          </div>
        )}
        {st.milestones.map((payment, index) => {
          const patch = (value: Partial<typeof payment>) =>
            set({
              paymentPlanId: "__custom__",
              milestones: st.milestones.map((m) =>
                m.id === payment.id ? { ...m, ...value } : m,
              ),
            });
          const resolved = resolvedAmount(payment);
          return (
            <section
              className={addendumPaymentRedesignStyles.scheduleCard}
              key={payment.id}
              aria-label={`Payment ${index + 1}`}
            >
              <div className={addendumPaymentRedesignStyles.termHeading}>
                <h4>Payment {index + 1}</h4>
                <OutlineButton
                  aria-label={`Remove payment ${index + 1}`}
                  onClick={() =>
                    set({
                      paymentPlanId: "__custom__",
                      milestones: st.milestones.filter(
                        (m) => m.id !== payment.id,
                      ),
                    })
                  }
                >
                  Remove
                </OutlineButton>
              </div>
              <TextField
                label="Payment name"
                value={payment.label}
                placeholder="e.g. Materials delivered"
                maxLength={1000}
                onChange={(e) => patch({ label: e.target.value })}
              />
              <div className={addendumPaymentRedesignStyles.paymentRow}>
                <div>
                  <SegmentedControl<"AMOUNT" | "PERCENT">
                    ariaLabel={`Payment ${index + 1} amount type`}
                    items={[
                      { id: "AMOUNT", label: `Amount (${currency})` },
                      { id: "PERCENT", label: "Percentage" },
                    ]}
                    value={payment.mode ?? "AMOUNT"}
                    onChange={(mode) => patch({ mode })}
                  />
                  <TextField
                    label={
                      payment.mode === "PERCENT"
                        ? "Percentage of remaining balance"
                        : `Payment amount (${currency})`
                    }
                    type="number"
                    min="0"
                    max={payment.mode === "PERCENT" ? 100 : undefined}
                    step="0.01"
                    value={
                      payment.mode === "PERCENT"
                        ? payment.percentage
                        : payment.amount
                    }
                    placeholder="Undecided"
                    onChange={(e) => {
                      if (
                        validAmount(
                          e.target.value,
                          payment.mode === "PERCENT" ? 100 : 1e10,
                        )
                      )
                        patch(
                          payment.mode === "PERCENT"
                            ? { percentage: e.target.value }
                            : { amount: e.target.value },
                        );
                    }}
                  />
                </div>
                <DateInput
                  label="Due date · optional"
                  aria-label={`Due date for payment ${index + 1}`}
                  value={payment.dueDate}
                  onChange={(dueDate) => patch({ dueDate })}
                />
              </div>
              {payment.mode === "PERCENT" && (
                <p className={addendumPaymentRedesignStyles.resolvedAmount}>
                  {resolved == null
                    ? "Amount will be confirmed when the price and deposit are known."
                    : `This payment: ${money(resolved)}`}
                </p>
              )}
            </section>
          );
        })}
        {Boolean(st.milestones.length) && (
          <OutlineButton
            disabled={st.milestones.length >= 100}
            onClick={() =>
              set({
                paymentPlanId: "__custom__",
                milestones: [...st.milestones, row()],
              })
            }
          >
            Add payment
          </OutlineButton>
        )}
        {scheduled != null && remaining != null && remaining >= 0 && Math.abs(scheduled - remaining) >= 0.01 && (
          <p role="status" className="scope-note">
            The payments add up to {money(scheduled)}, but {money(remaining)} remains after the deposit.
          </p>
        )}
        {paymentPlans.length > 0 && (
          <details>
            <summary>Use a saved payment plan</summary>
            <p>
              This replaces the payments above. Your deposit stays the same.
            </p>
            <Select
              label="Saved payment plan"
              value={
                st.paymentPlanId &&
                paymentPlans.some((p) => p.id === st.paymentPlanId)
                  ? st.paymentPlanId
                  : null
              }
              options={paymentPlans.map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              onChange={(id) => {
                const plan = paymentPlans.find((p) => p.id === id);
                if (plan)
                  set({
                    paymentPlanId: id,
                    milestones: plan.rows.map((p) => ({
                      ...row(),
                      label: p.name,
                      mode: p.percentage != null ? "PERCENT" : "AMOUNT",
                      amount: p.amount != null ? String(p.amount) : "",
                      percentage:
                        p.percentage != null ? String(p.percentage) : "",
                    })),
                  });
              }}
            />
          </details>
        )}
      </section>
    </>
  );
}

// AddendumPayments
  function AddendumPayments({
  st,
  set,
}: {
  st: AddendumPricingState;
  set: (patch: Partial<AddendumPricingState>) => void;
}) {
  const currency = useStudioCurrency();
  const money = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
      value,
    );
  const total = addendumTotal(st);
  const deposit =
    st.takeDownPayment && st.downPaymentAmount !== ""
      ? Number(st.downPaymentAmount)
      : null;
  return (
    <div className={`${addendumPaymentRedesignStyles.flow} addendum-payment-redesign`}>
      <div className="scope-payments">
        <div className="scope-payments-form">
          <AddendumPricing st={st} set={set} />
          <section className="scope-card">
            <h3>How will the customer pay?</h3>
            <AddendumPaymentMethod st={st} set={set} currency={currency} />
          </section>
          <AddendumDepositSchedule st={st} set={set} currency={currency} total={total} />
        </div>
        <aside className={`${addendumPaymentRedesignStyles.overview} scope-payments-overview`} aria-label="Payment overview">
          <h3>Payment overview</h3>
          <dl>
            <div><dt>Total price</dt><dd className={addendumPaymentRedesignStyles.overviewTotal}>{total == null ? "To be confirmed" : money(total)}</dd></div>
            <div><dt>Deposit</dt><dd>{st.takeDownPayment ? deposit == null ? "To be confirmed" : money(deposit) : "None"}</dd></div>
            <div><dt>Remaining</dt><dd>{total == null || (st.takeDownPayment && deposit == null) ? "To be confirmed" : money(total - (deposit ?? 0))}</dd></div>
            <div className="scope-wide-only"><dt>Payment method</dt><dd>{paymentMethodLabel(st.payment)}</dd></div>
            <div className="scope-wide-only"><dt>Payment schedule</dt><dd>{st.milestones.length ? `${st.milestones.length} payment${st.milestones.length === 1 ? "" : "s"}` : "None"}</dd></div>
          </dl>
          <p className="scope-wide-only">These are proposed terms. Nothing is sent or collected in this step.</p>
        </aside>
      </div>
    </div>
  );
}

// scopeWorkTypeIcons
// One distinct outline glyph per trade. Keep these local to the scope picker.
 const SCOPE_WORK_TYPE_ICONS: Record<string, IconType> = {
  kitchen: TbCooker,
  bathroom: TbBath,
  painting: TbPaint,
  flooring: TbGridPattern,
  roofing: TbHome,
  electrical: TbBolt,
  plumbing: TbDroplets,
  "windows-doors": TbDoor,
  deck: TbPicnicTable,
  landscaping: TbTrees,
  hvac: TbAirConditioning,
  general: TbHammer,
  ceilings: TbBorderTop,
  "plans-permits": TbClipboardCheck,
  structural: TbFrame,
  foundation: TbBorderBottom,
  insulation: TbStack2,
  countertops: TbTable,
  driveways: TbRoad,
  fences: TbFence,
  "patio-covers": TbBuildingPavilion,
  "patio-enclosures": TbWindow,
  pools: TbPool,
  "retaining-walls": TbWall,
  stucco: TbTrowel,
  waterproofing: TbDropletCheck,
  "mold-asbestos": TbBiohazard,
  termites: TbBug,
  solar: TbSolarPanel,
  "garage-additions": TbCarGarage,
};

 function ScopeWorkTypeLabel({ id, name }: { id: string; name: string }) {
  const Icon = SCOPE_WORK_TYPE_ICONS[id];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        minWidth: 0,
      }}
    >
      {Icon && (
        <Icon
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          focusable="false"
          style={{ flexShrink: 0 }}
        />
      )}
      <span>{name}</span>
    </span>
  );
}

/**
 * Chosen jobs, one open at a time: a list beside the details on a wide screen, an accordion on a phone.
 * Both layouts are the same elements, so focus and typed text survive a resize.
 */
function JobDetails({ jobs, onMove, children }: {
  jobs: { id: string; name: string; label?: ReactNode; note: string }[];
  onMove: (index: number, direction: number) => void;
  children: (id: string) => ReactNode;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const panelId = useId();
  const open = jobs.some((job) => job.id === chosen) ? chosen : jobs[0]?.id;
  const moveButton = (job: { id: string; name: string }, index: number, direction: number) => (
    <button
      type="button"
      aria-label={`Move ${job.name} ${direction < 0 ? "up" : "down"}`}
      disabled={index + direction < 0 || index + direction >= jobs.length}
      onClick={(event) => {
        const button = event.currentTarget;
        const other = (direction < 0 ? button.nextElementSibling : button.previousElementSibling) as HTMLElement | null;
        setChosen(open ?? null);
        onMove(index, direction);
        // Reordering drops focus. Keep it on this job, so the arrow can be pressed again.
        requestAnimationFrame(() => (button.disabled ? other : button)?.focus());
      }}
    >
      {direction < 0 ? "↑" : "↓"}
    </button>
  );
  return (
    <div
      role="region"
      aria-label="Job details"
      className="scope-jobs"
      style={{ gridTemplateRows: `repeat(${jobs.length}, auto) 1fr` }}
    >
      {jobs.map((job, index) => (
        <Fragment key={job.id}>
          <div className="scope-job-row" data-open={job.id === open}>
            <button
              type="button"
              className="scope-job-tab"
              aria-expanded={job.id === open}
              aria-controls={job.id === open ? panelId : undefined}
              onClick={(event) => {
                const tab = event.currentTarget;
                setChosen(job.id);
                // On a phone the job above closes, which can push this one off the screen.
                requestAnimationFrame(() => tab.scrollIntoView({ block: "nearest" }));
              }}
            >
              <span className="scope-job-number">{index + 1}</span>{" "}
              <span className="scope-job-name">
                {job.label ?? <span>{job.name}</span>}{" "}
                <small>{job.note}</small>
              </span>
            </button>
            {jobs.length > 1 && (
              <div className="scope-job-move">
                {moveButton(job, index, -1)}
                {moveButton(job, index, 1)}
              </div>
            )}
          </div>
          {job.id === open && (
            // Working in a job keeps it open when the order of the jobs changes.
            <div id={panelId} className="scope-job-body" onFocusCapture={() => setChosen(job.id)}>
              {children(job.id)}
            </div>
          )}
        </Fragment>
      ))}
    </div>
  );
}
function RemovedJobNotice({ name, onUndo }: { name: string; onUndo: () => void }) {
  return (
    <div className={`${addendumScopeBuilderStyles.removalNotice} scope-job-removed`} role="status">
      <span>{name} removed, including its details and price.</span>
      <OutlineButton onClick={onUndo}>Undo</OutlineButton>
    </div>
  );
}

// AddendumMultiWorkPicker
const COMMON_WORK_TYPES = 12;
function AddendumMultiWorkPicker({
  projects,
  onChange,
}: {
  projects: Project[];
  onChange: (projects: AddendumWorkProject[]) => void;
}) {
  const work = normalizeWorkProjects(projects);
  const library = useAddendumLibrary();
  const [notice, setNotice] = useState("");
  const [workTypeQuery, setWorkTypeQuery] = useState("");
  const query = workTypeQuery.trim().toLocaleLowerCase();
  const [showAll, setShowAll] = useState(false);
  // The order never changes, so a press cannot move the next job away from the finger.
  const visibleTypes = SCOPE_WORK_TYPES.filter((type, index) => query
    ? type.name.toLocaleLowerCase().includes(query)
    : showAll || index < COMMON_WORK_TYPES || work.some(p => !p.serviceId && p.workTypeId === type.id));
  const services = library.data?.defaults.services ?? [];
  const visibleServices = services.filter(service => `${service.name} ${service.category}`.toLocaleLowerCase().includes(query));
  const [saving, setSaving] = useState(false);
  const [packages, setPackages] = useState<
    { id: string; name: string; description: string }[]
  >([]);
  const visiblePackages = packages.filter((saved) => saved.name.toLocaleLowerCase().includes(query));
  // The id remembers which saved work a job came from, so the button stays marked after a refresh.
  const savedWorkId = (id: string) => `saved-work-${id}-`;
  const [packageError, setPackageError] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .get("/job-addendums/scope-packages")
      .then(({ data }) => {
        if (active) setPackages(data.items ?? []);
      })
      .catch(() => {
        if (active) setPackageError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const [removed, setRemoved] = useState<{
    project: AddendumWorkProject;
    index: number;
  } | null>(null);
  return (
    <div className={`${addendumScopeBuilderStyles.panel} ${addendumScopeBuilderStyles.multiPicker} scope-picker`}>
      <section className="scope-card">
      <h3>Choose the work</h3>
      <p className={addendumScopeBuilderStyles.hint}>
        Choose all the jobs first, then add the details of each one below. Press a job again to remove it.
      </p>
      {work.length >= 50 && <p role="status">A scope of work can include up to 50 services or jobs. Remove one before selecting another.</p>}
      {visiblePackages.length > 0 && <section>
        <h4>Saved work</h4>
        <div className={addendumScopeBuilderStyles.jobTypes} role="group" aria-label="Saved work">
          {visiblePackages.map((saved) => {
            const chosen = work.find((project) => project.id.startsWith(savedWorkId(saved.id)));
            return <button key={saved.id} type="button" disabled={!chosen && work.length >= 50} aria-pressed={Boolean(chosen)} onClick={() => {
              setRemoved(chosen ? { project: chosen, index: work.indexOf(chosen) } : null);
              if (chosen) {
                onChange(work.filter((project) => project.id !== chosen.id));
                return;
              }
              const id = `${savedWorkId(saved.id)}${crypto.randomUUID()}`;
              // Bulleted wording becomes separate items. Plain wording has none, so it is kept as the description.
              const parsed = scopePricingProject(saved.description, id);
              onChange([...work, parsed
                ? { ...parsed, name: saved.name }
                : { id, name: saved.name, description: saved.description, items: [], pullSubJobs: false, subJobItemIds: [] }]);
            }}><span>{saved.name}</span>{chosen && <TbCheck size={20} aria-hidden="true" />}</button>;
          })}
        </div>
      </section>}
      {packageError && (
        <p role="status">
          Saved work could not load. You can still choose jobs below.
        </p>
      )}
      {services.length > 0 && <section aria-label="Company services">
        <h4>Company services</h4>
        <p className={addendumScopeBuilderStyles.hint}>Imported service wording stays editable for this customer.</p>
        <div className={addendumScopeBuilderStyles.jobTypes}>
          {visibleServices.map(service => {
            const chosen = work.find(project => project.serviceId === service.id);
            return <button key={service.id} type="button" disabled={!chosen && work.length >= 50} aria-pressed={Boolean(chosen)} onClick={() => {
              if (chosen) {
                setRemoved({project: chosen, index: work.indexOf(chosen)});
                onChange(work.filter(project => project.id !== chosen.id));
              } else {
                setRemoved(null);
                onChange([...work, {
                  id: `service-${crypto.randomUUID()}`, serviceId: service.id,
                  serviceRevision: service.revision, serviceCategory: service.category,
                  ...(service.baseWorkTypeId ? {workTypeId: service.baseWorkTypeId} : {}),
                  name: service.name, description: service.description,
                  items: [], pullSubJobs: false, subJobItemIds: [],
                }]);
              }
            }}><span>{service.name}</span><small>{service.category}</small>{chosen && <span className={addendumScopeBuilderStyles.selectedBadge}>Selected</span>}</button>;
          })}
        </div>
      </section>}
      <TextField
        label="Filter work types"
        placeholder="Search by name…"
        value={workTypeQuery}
        onChange={(event) => setWorkTypeQuery(event.target.value)}
      />
      {query && <p role="status" className={addendumScopeBuilderStyles.hint}>{visibleTypes.length ? `${visibleTypes.length} work type${visibleTypes.length === 1 ? "" : "s"} found.` : "No work types match your search."} <OutlineButton onClick={() => setWorkTypeQuery("")}>Clear filter</OutlineButton></p>}
      <div
        className={addendumScopeBuilderStyles.jobTypes}
        role="group"
        aria-label="Choose job types"
      >
        {visibleTypes.map((t) => {
          const chosen = work.find((p) => !p.serviceId && p.workTypeId === t.id);
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={Boolean(chosen)}
              disabled={!chosen && work.length >= 50}
              onClick={() => {
                setRemoved(chosen ? { project: chosen, index: work.indexOf(chosen) } : null);
                onChange(toggleWorkType(work, t.id, `work-${t.id}-${crypto.randomUUID()}`));
              }}
            >
              <ScopeWorkTypeLabel id={t.id} name={t.name} />
              {chosen && <TbCheck size={20} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      {!query && (
        <OutlineButton className="scope-show-all" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Show fewer work types" : `Show all ${SCOPE_WORK_TYPES.length} work types`}
        </OutlineButton>
      )}
      </section>
      {work.length > 0 && (
        <section className="scope-card">
          <div className={addendumScopeBuilderStyles.selectedJobsHeading}>
            <h3>Add the details</h3>
            <OutlineButton disabled={library.loading} onClick={() => {
              const filled = autoFillWork(work, library.data?.defaults.workDefaults);
              onChange(filled.projects);
              setNotice(filled.unavailable.length ? `No standard wording is available for: ${filled.unavailable.join(", ")}. Write it in the job's description.` : "Standard work filled. Existing edits and prices kept.");
            }}>Auto fill standard wording</OutlineButton>
          </div>
          {notice && <p role="status">{notice}</p>}
          <JobDetails
            jobs={work.map((project) => ({
              id: project.id,
              name: project.name,
              label: <ScopeWorkTypeLabel id={project.workTypeId ?? ""} name={project.name} />,
              note: project.items.map((item) => item.name.trim()).filter(Boolean).join(", ")
                || project.description?.trim().split("\n")[0]
                || "No details yet",
            }))}
            onMove={(index, direction) => onChange(move(work, index, direction))}
          >
            {(id) => {
              const current = work.find((p) => p.id === id);
              if (!current) return null;
              const type = current.serviceId ? undefined : SCOPE_WORK_TYPES.find((t) => t.id === current.workTypeId);
              const patchItem = (itemId: string, patch: Record<string, unknown>) =>
                onChange(work.map((p) => p.id === current.id
                  ? { ...p, items: p.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }
                  : p));
              return (
                <div className="scope-job-form">
                  <Textarea label={`${current.name} description`} value={current.description?.trim() ? current.description : current.items.map(i => `• ${i.description && i.description !== "To be confirmed" ? i.description : i.name}`).join("\n")} rows={5} maxLength={10000} onChange={e => onChange(work.map(p => p.id === current.id ? { ...p, description: e.target.value, descriptionEdited: true } : p))}/>
                  <div className={addendumScopeBuilderStyles.bulkActions}>
                    {library.data?.canManageDefaults && current.workTypeId && !current.serviceId && <OutlineButton disabled={saving || (!current.description?.trim() && !current.items.length)} onClick={async () => {
                      setSaving(true);
                      try {
                        const defaults = library.data!.defaults;
                        await addendumLibraryApi.saveDefaults({ ...defaults, workDefaults: { ...defaults.workDefaults, [current.workTypeId!]: workStandard(current) } });
                        await library.reload(); setNotice("Saved as company default for future Auto fill selections.");
                      } catch { setNotice("Could not save the company default. Reload settings and try again."); }
                      finally { setSaving(false); }
                    }}>Save as company default</OutlineButton>}
                  </div>
                  <details open className={addendumScopeBuilderStyles.inlineChanges}><summary>Included changes and add-ons ({current.items.length})</summary>
                  {type && (
                    <div className={addendumScopeBuilderStyles.bulkActions}>
                      <p>
                        Choose the changes included in {current.name}. Details
                        can be filled in afterwards.
                      </p>
                      <div>
                        <OutlineButton
                          disabled={type.groups.every((g) =>
                            current.items.some((i) => i.scopeGroupId === g.id),
                          )}
                          onClick={() =>
                            onChange(selectAllWorkGroups(work, current.id))
                          }
                        >
                          Select all
                        </OutlineButton>
                        <OutlineButton
                          disabled={!current.items.length}
                          onClick={() =>
                            onChange(
                              work.map((p) =>
                                p.id === current.id ? { ...p, items: [] } : p,
                              ),
                            )
                          }
                        >
                          Deselect all
                        </OutlineButton>
                      </div>
                    </div>
                  )}
                  {type && (
                    <div className={addendumScopeBuilderStyles.groups}>
                      {type.groups.map((group) => {
                        const standard = current.serviceId ? undefined : library.data?.defaults.workDefaults?.[current.workTypeId ?? ""] ?? MANUAL_WORK_STANDARDS[current.workTypeId ?? ""];
                        const standardDescription = standard?.items.find(i => i.scopeGroupId === group.id)?.description;
                        const item = current.items.find(
                          (i) => i.scopeGroupId === group.id,
                        );
                        return (
                          <div
                            key={group.id}
                            className={`${addendumScopeBuilderStyles.group} ${item ? addendumScopeBuilderStyles.selected : ""}`}
                          >
                            <CheckboxChoice
                        className={addendumScopeBuilderStyles.checkbox}
                              checked={Boolean(item)}
                              onClick={() =>
                                onChange(
                                  toggleWorkGroup(work, current.id, group.id),
                                )
                              }
                            >
                              {group.label}
                            </CheckboxChoice>
                            {item && (
                              <>
                                <Select
                                  ariaLabel={`${group.label} details`}
                                  value={standardDescription && item.description === standardDescription ? "__standard__" : item.scopeOption === "__standard__" ? "__custom__" : item.scopeOption ?? "__custom__"}
                                  options={[
                                    ...(standardDescription ? [{value:"__standard__",label:library.data?.defaults.workDefaults?.[current.workTypeId ?? ""] ? "Company specification" : "Manual specification"}] : []),
                                    ...group.options.map((option) => ({
                                      value: option,
                                      label: option,
                                    })),
                                    {
                                      value: "__custom__",
                                      label: "Write my own details",
                                    },
                                  ]}
                                  onChange={(option) =>
                                    patchItem(item.id, {
                                      scopeOption: option,
                                      descriptionEdited: true,
                                      description:
                                        option === "__custom__" ? "" : option === "__standard__" ? standardDescription ?? "" : option,
                                    })
                                  }
                                />
                                <Textarea
                                  label={`Details for ${group.label}`}
                                  placeholder="Add quantities, sizes, material, color, location or other agreed details"
                                  value={item.description ?? ""}
                                  rows={2}
                                  maxLength={3000}
                                  onChange={(e) =>
                                    patchItem(item.id, {
                                      description: e.target.value,
                                      descriptionEdited: true,
                                      scopeOption: "__custom__",
                                    })
                                  }
                                />
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {current.items
                    .filter((i) => !type?.groups.some(g => g.id === i.scopeGroupId))
                    .map((item) => (
                      <div key={item.id} className={addendumScopeBuilderStyles.customField}>
                        <TextField
                          label="Custom change"
                          value={item.name}
                          maxLength={200}
                          onChange={(e) =>
                            patchItem(item.id, { name: e.target.value })
                          }
                        />
                        <Textarea
                          label="Change details"
                          value={item.description ?? ""}
                          maxLength={3000}
                          onChange={(e) =>
                            patchItem(item.id, { description: e.target.value, descriptionEdited: true })
                          }
                        />
                        <OutlineButton
                          onClick={() =>
                            onChange(
                              work.map((p) =>
                                p.id === current.id
                                  ? {
                                      ...p,
                                      items: p.items.filter(
                                        (i) => i.id !== item.id,
                                      ),
                                    }
                                  : p,
                              ),
                            )
                          }
                        >
                          Remove change
                        </OutlineButton>
                      </div>
                    ))}
                  <OutlineButton
                    disabled={current.items.length >= 100}
                    onClick={() =>
                      onChange(
                        work.map((p) =>
                          p.id === current.id
                            ? {
                                ...p,
                                items: [
                                  ...p.items,
                                  {
                                    id: crypto.randomUUID(),
                                    name: "",
                                    description: "",
                                    price: null,
                                  },
                                ],
                              }
                            : p,
                        ),
                      )
                    }
                  >
                    Add a custom change
                  </OutlineButton>
                  </details>
                  <OutlineButton
                    className="scope-remove"
                    onClick={() => {
                      setRemoved({ project: current, index: work.indexOf(current) });
                      onChange(work.filter((p) => p.id !== current.id));
                    }}
                  >
                    Remove job
                  </OutlineButton>
                </div>
              );
            }}
          </JobDetails>
        </section>
      )}
      {removed && (
        <RemovedJobNotice
          name={removed.project.name}
          onUndo={() => {
            const restored = [...work];
            restored.splice(Math.min(removed.index, restored.length), 0, removed.project);
            onChange(restored);
            setRemoved(null);
          }}
        />
      )}
    </div>
  );
}

// ScopeDefinitionEditor
function move<T>(rows: T[], index: number, direction: number): T[] {
  const next = [...rows];
  [next[index], next[index + direction]] = [
    next[index + direction],
    next[index],
  ];
  return next;
}
 function OrderControls({
  index,
  count,
  onMove,
  onRemove,
  disabled,
}: {
  index: number;
  count: number;
  onMove: (direction: number) => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  return (
    <div className={scopeEditorStyles.row}>
      <OutlineButton
        disabled={disabled || index === 0}
        onClick={() => onMove(-1)}
        aria-label="Move up"
      >
        ↑
      </OutlineButton>
      <OutlineButton
        disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}
        aria-label="Move down"
      >
        ↓
      </OutlineButton>
      <OutlineButton disabled={disabled} onClick={onRemove}>
        Remove
      </OutlineButton>
    </div>
  );
}
function PartsEditor({
  value,
  onChange,
  variables,
  disabled,
}: {
  value: ScopeTextPart[];
  onChange: (value: ScopeTextPart[]) => void;
  variables: ScopeVariableDefinition[];
  disabled?: boolean;
}) {
  return (
    <div className={scopeEditorStyles.parts}>
      {value.map((part, index) => (
        <div className={scopeEditorStyles.part} key={index}>
          {part.kind === "text" ? (
            <Textarea
              label="Scope text"
              disabled={disabled}
              rows={2}
              value={part.text}
              onChange={(e) =>
                onChange(
                  value.map((p, i) =>
                    i === index ? { kind: "text", text: e.target.value } : p,
                  ),
                )
              }
            />
          ) : (
            <div className={scopeEditorStyles.chip}>
              Variable:{" "}
              {variables.find((v) => v.key === part.key)?.label ||
                `Missing: ${part.key}`}
            </div>
          )}
          <OrderControls
            index={index}
            count={value.length}
            disabled={disabled}
            onMove={(d) => onChange(move(value, index, d))}
            onRemove={() => onChange(value.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      <div className={scopeEditorStyles.row}>
        <OutlineButton
          disabled={disabled}
          onClick={() => onChange([...value, { kind: "text", text: "" }])}
        >
          Add text
        </OutlineButton>
        {variables.length > 0 && (
          <Select
            ariaLabel="Insert variable"
            placeholder="Insert variable…"
            value={null}
            disabled={disabled}
            options={variables.map((v) => ({
              value: v.key,
              label: v.label || v.key,
            }))}
            onChange={(key) => onChange([...value, { kind: "variable", key }])}
          />
        )}
      </div>
    </div>
  );
}
  function ScopeDefinitionEditor({
  value,
  onChange,
  authorVariables = false,
  disabled = false,
}: {
  value: ScopeTemplateDefinition;
  onChange: (value: ScopeTemplateDefinition) => void;
  authorVariables?: boolean;
  disabled?: boolean;
}) {
  const updateVariable = (
    index: number,
    patch: Partial<ScopeVariableDefinition>,
  ) =>
    onChange({
      ...value,
      variables: value.variables.map((v, i) =>
        i === index ? { ...v, ...patch } : v,
      ),
    });
  const sectionUpdate = (
    index: number,
    patch: Partial<ScopeTemplateDefinition["sections"][number]>,
  ) =>
    onChange({
      ...value,
      sections: value.sections.map((s, i) =>
        i === index ? { ...s, ...patch } : s,
      ),
    });
  return (
    <div className={scopeEditorStyles.root}>
      {authorVariables && (
        <section className={scopeEditorStyles.card}>
          <h3>Variables</h3>
          <p className={scopeEditorStyles.hint}>
            Add fields once, then insert them into scope text. Keys stay stable
            when labels change.
          </p>
          {value.variables.map((v, index) => (
            <div className={scopeEditorStyles.card} key={v.key}>
              <div className={scopeEditorStyles.row}>
                <strong>{v.label || "New variable"}</strong>
                <OrderControls
                  index={index}
                  count={value.variables.length}
                  disabled={disabled}
                  onMove={(d) =>
                    onChange({
                      ...value,
                      variables: move(value.variables, index, d),
                    })
                  }
                  onRemove={() =>
                    onChange({
                      ...value,
                      variables: value.variables.filter((_, i) => i !== index),
                    })
                  }
                />
              </div>
              <small>Key: {v.key}</small>
              <div className={scopeEditorStyles.fields}>
                <TextField
                  label="Label"
                  value={v.label}
                  disabled={disabled}
                  onChange={(e) =>
                    updateVariable(index, { label: e.target.value })
                  }
                />
                <TextField
                  label="Help text"
                  value={v.helpText || ""}
                  disabled={disabled}
                  onChange={(e) =>
                    updateVariable(index, { helpText: e.target.value })
                  }
                />
                <Select
                  label="Type"
                  value={v.type}
                  disabled={disabled}
                  options={["text", "number", "select"].map((type) => ({
                    value: type,
                    label: type,
                  }))}
                  onChange={(type) =>
                    updateVariable(index, {
                      type: type as ScopeVariableDefinition["type"],
                      defaultValue: undefined,
                      options: type === "select" ? ["Option 1"] : undefined,
                      min: undefined,
                      max: undefined,
                      step: undefined,
                      unit: undefined,
                    })
                  }
                />
                <TextField
                  label="Default value"
                  type={v.type === "number" ? "number" : "text"}
                  value={v.defaultValue ?? ""}
                  disabled={disabled}
                  onChange={(e) =>
                    updateVariable(index, {
                      defaultValue:
                        e.target.value === ""
                          ? undefined
                          : v.type === "number"
                            ? Number(e.target.value)
                            : e.target.value,
                    })
                  }
                />
                {v.type === "number" && (
                  <>
                    <TextField
                      label="Unit"
                      value={v.unit || ""}
                      disabled={disabled}
                      onChange={(e) =>
                        updateVariable(index, { unit: e.target.value })
                      }
                    />
                    {(["min", "max", "step"] as const).map((field) => (
                      <TextField
                        key={field}
                        label={
                          field === "min"
                            ? "Minimum"
                            : field === "max"
                              ? "Maximum"
                              : "Step"
                        }
                        type="number"
                        value={v[field] ?? ""}
                        disabled={disabled}
                        onChange={(e) =>
                          updateVariable(index, {
                            [field]:
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                          })
                        }
                      />
                    ))}
                  </>
                )}
                {v.type === "select" && (
                  <Textarea
                    label="Options (one per line)"
                    value={(v.options || []).join("\n")}
                    disabled={disabled}
                    onChange={(e) =>
                      updateVariable(index, {
                        options: e.target.value.split("\n"),
                      })
                    }
                  />
                )}
              </div>
              <Checkbox
                label="Required"
                checked={v.required}
                disabled={disabled}
                onChange={(e) =>
                  updateVariable(index, { required: e.target.checked })
                }
              />
            </div>
          ))}
          <OutlineButton
            disabled={disabled}
            onClick={() =>
              onChange({
                ...value,
                variables: [
                  ...value.variables,
                  {
                    key: `field_${scopeId().replaceAll("-", "_")}`,
                    label: "New field",
                    type: "text",
                    required: false,
                  },
                ],
              })
            }
          >
            Add variable
          </OutlineButton>
        </section>
      )}
      <section className={scopeEditorStyles.card}>
        <h3>Scope content</h3>
        {value.sections.map((section, index) => (
          <div key={section.id} className={scopeEditorStyles.card}>
            <TextField
              label="Section title"
              value={section.title}
              disabled={disabled}
              onChange={(e) => sectionUpdate(index, { title: e.target.value })}
            />
            <OrderControls
              index={index}
              count={value.sections.length}
              disabled={disabled}
              onMove={(d) =>
                onChange({ ...value, sections: move(value.sections, index, d) })
              }
              onRemove={() =>
                onChange({
                  ...value,
                  sections: value.sections.filter((_, i) => i !== index),
                })
              }
            />
            <PartsEditor
              value={section.content}
              variables={value.variables}
              disabled={disabled}
              onChange={(content) => sectionUpdate(index, { content })}
            />
            {section.items.map((item, itemIndex) => (
              <div key={item.id} className={scopeEditorStyles.card}>
                <TextField
                  label="Item name"
                  value={item.name}
                  disabled={disabled}
                  onChange={(e) =>
                    sectionUpdate(index, {
                      items: section.items.map((row, i) =>
                        i === itemIndex
                          ? { ...row, name: e.target.value }
                          : row,
                      ),
                    })
                  }
                />
                <OrderControls
                  index={itemIndex}
                  count={section.items.length}
                  disabled={disabled}
                  onMove={(d) =>
                    sectionUpdate(index, {
                      items: move(section.items, itemIndex, d),
                    })
                  }
                  onRemove={() =>
                    sectionUpdate(index, {
                      items: section.items.filter((_, i) => i !== itemIndex),
                    })
                  }
                />
                <PartsEditor
                  value={item.content}
                  variables={value.variables}
                  disabled={disabled}
                  onChange={(content) =>
                    sectionUpdate(index, {
                      items: section.items.map((row, i) =>
                        i === itemIndex ? { ...row, content } : row,
                      ),
                    })
                  }
                />
              </div>
            ))}
            <OutlineButton
              disabled={disabled}
              onClick={() =>
                sectionUpdate(index, {
                  items: [
                    ...section.items,
                    { id: scopeId(), name: "New item", content: [] },
                  ],
                })
              }
            >
              Add item
            </OutlineButton>
          </div>
        ))}
        <OutlineButton
          disabled={disabled}
          onClick={() =>
            onChange({
              ...value,
              sections: [
                ...value.sections,
                { id: scopeId(), title: "New section", content: [], items: [] },
              ],
            })
          }
        >
          Add section
        </OutlineButton>
      </section>
    </div>
  );
}

// ScopeVariableForm
function ScopeVariableForm({
  variables,
  values,
  onChange,
  disabled = false,
}: {
  variables: ScopeVariableDefinition[];
  values: Record<string, string | number | null>;
  onChange: (values: Record<string, string | number | null>) => void;
  disabled?: boolean;
}) {
  const groups = [
    { type: "number", title: "Measurements and quantities" },
    { type: "select", title: "Options" },
    { type: "text", title: "Specifications" },
  ] as const;
  return (
    <div className={scopeEditorStyles.variableGroups}>
      {groups.map((group) => {
        const fields = variables.filter(variable => variable.type === group.type);
        if (!fields.length) return null;
        return <fieldset className={scopeEditorStyles.variableGroup} key={group.type}>
          <legend>{group.title} ({fields.length})</legend>
          <div className={scopeEditorStyles.fields}>
            {fields.map((variable) => {
              const raw = values[variable.key];
              const missing =
                raw === null || raw === undefined || String(raw).trim() === "";
              const label = `${variable.label}${variable.unit && variable.type === "number" ? ` (${variable.unit})` : ""}${variable.required ? " — Required" : " — Optional"}`;
              return (
                <div key={variable.key}>
                  {variable.type === "select" ? (
                    <Select
                      label={label}
                      value={raw == null ? null : String(raw)}
                      options={[
                        { value: "", label: "Not specified" },
                        ...(variable.options || []).map((option) => ({
                          value: option,
                          label: option,
                        })),
                      ]}
                      onChange={(value) =>
                        onChange({ ...values, [variable.key]: value || null })
                      }
                      disabled={disabled}
                    />
                  ) : (
                    <TextField
                      label={label}
                      type={variable.type === "number" ? "number" : "text"}
                      value={raw ?? ""}
                      min={variable.min}
                      max={variable.max}
                      step={variable.step ?? "any"}
                      disabled={disabled}
                      onChange={(e) =>
                        onChange({
                          ...values,
                          [variable.key]:
                            e.target.value === ""
                              ? null
                              : variable.type === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                        })
                      }
                    />
                  )}
                  <p className={scopeEditorStyles.hint}>
                    {variable.helpText}
                    {missing
                      ? ` ${variable.required ? "Missing required value" : "Not specified"} (${variable.label})`
                      : ""}
                  </p>
                </div>
              );
            })}
          </div>
        </fieldset>;
      })}
    </div>
  );
}

// WorkTypeJob
const WORK_TYPE_SOURCE = "work-type-";
const MAX_JOBS = 50;
type ScopeJobItem = ScopeTemplateDefinition["sections"][number]["items"][number];
/**
 * A job that does not come from a Project Template. It is stored in the same format as one,
 * so wording, prices, validation and the PDF have a single source.
 */
function createJob(source: string, name: string, text = ""): ScopeInstance {
  return {
    id: scopeId(),
    sourceTemplateId: source,
    sourceTemplateName: name,
    createdAt: new Date().toISOString(),
    definition: {
      schemaVersion: 1,
      variables: [{ key: "area", label: "Work area", type: "text", required: true }],
      sections: [{
        id: "work",
        title: name,
        content: [
          { kind: "text", text: "Work area: " },
          { kind: "variable", key: "area" },
          ...(text.trim() ? [{ kind: "text" as const, text: `\n${text.trim()}` }] : []),
        ],
        items: [],
      }],
    },
    values: { area: null },
  };
}
const jobWorkType = (instance: ScopeInstance) =>
  SCOPE_WORK_TYPES.find((type) => instance.sourceTemplateId === `${WORK_TYPE_SOURCE}${type.id}`);
const itemText = (item: ScopeJobItem) => item.content.map((part) => (part.kind === "text" ? part.text : "")).join("");
const withText = (item: ScopeJobItem, text: string): ScopeJobItem => ({ ...item, content: text ? [{ kind: "text", text }] : [] });
const UNDECIDED = "To be confirmed";

/** The changes included in a job that was chosen from the work types. */
function WorkTypeJob({ instance, type, onChange }: {
  instance: ScopeInstance;
  type: (typeof SCOPE_WORK_TYPES)[number];
  onChange: (definition: ScopeTemplateDefinition) => void;
}) {
  const library = useAddendumLibrary();
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const section = instance.definition.sections[0];
  const company = library.data?.defaults.workDefaults?.[type.id];
  const standard = company ?? MANUAL_WORK_STANDARDS[type.id];
  const setSection = (patch: Partial<typeof section>) =>
    onChange({ ...instance.definition, sections: [{ ...section, ...patch }] });
  // The document follows the order of the list, whatever order the changes were chosen in.
  const setItems = (items: ScopeJobItem[], patch: Partial<typeof section> = {}) => setSection({
    ...patch,
    items: [
      ...type.groups.flatMap((group) => items.filter((item) => item.id === group.id)),
      ...items.filter((item) => !type.groups.some((group) => group.id === item.id)),
    ],
  });
  const patchItem = (id: string, change: (item: ScopeJobItem) => ScopeJobItem) =>
    setSection({ items: section.items.map((item) => (item.id === id ? change(item) : item)) });
  const autoFill = () => {
    if (!standard) return;
    const items = [...section.items];
    standard.items.forEach((entry, index) => {
      const id = entry.scopeGroupId ?? `standard-${index}`;
      const found = items.findIndex((item) => item.id === id);
      const filled = withText({ id, name: type.groups.find((group) => group.id === id)?.label ?? entry.name, content: [] }, entry.description);
      if (found < 0) items.push(filled);
      else if (["", UNDECIDED].includes(itemText(items[found]).trim())) items[found] = filled;
    });
    // The first two parts are the work area.
    const content = standard.description.trim() && section.content.length <= 2
      ? [...section.content, { kind: "text" as const, text: `\n${standard.description.trim()}` }]
      : section.content;
    setItems(items, { content });
    setNotice("Standard work filled. Your own details were kept.");
  };
  const saveAsDefault = async () => {
    const defaults = library.data?.defaults;
    if (!defaults) return;
    setSaving(true);
    try {
      await addendumLibraryApi.saveDefaults({
        ...defaults,
        workDefaults: {
          ...defaults.workDefaults,
          [type.id]: {
            description: section.content.slice(2).map((part) => (part.kind === "text" ? part.text : "")).join("").trim(),
            items: section.items.map((item) => ({
              name: item.name,
              description: itemText(item),
              ...(type.groups.some((group) => group.id === item.id) ? { scopeGroupId: item.id } : {}),
            })),
          },
        },
      });
      await library.reload();
      setNotice("Saved as the company default for future scopes.");
    } catch {
      setNotice("Could not save the company default. Reload the page and try again.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="scope-changes" aria-label={`Included changes for ${type.name}`}>
      <h4>Included changes ({section.items.length})</h4>
      <div className="scope-changes-actions">
        {standard && <OutlineButton disabled={library.loading} onClick={autoFill}>Auto fill standard wording</OutlineButton>}
        {library.data?.canManageDefaults && (
          <OutlineButton disabled={saving || !section.items.length} onClick={() => void saveAsDefault()}>Save as company default</OutlineButton>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      <div className={addendumScopeBuilderStyles.groups}>
        {type.groups.map((group) => {
          const item = section.items.find((row) => row.id === group.id);
          const text = item ? itemText(item) : "";
          const specification = standard?.items.find((row) => row.scopeGroupId === group.id)?.description;
          return (
            <div key={group.id} className={`${addendumScopeBuilderStyles.group} ${item ? addendumScopeBuilderStyles.selected : ""}`}>
              <CheckboxChoice
                className={addendumScopeBuilderStyles.checkbox}
                checked={Boolean(item)}
                onClick={() => setItems(item
                  ? section.items.filter((row) => row.id !== group.id)
                  : [...section.items, withText({ id: group.id, name: group.label, content: [] }, UNDECIDED)])}
              >
                {group.label}
              </CheckboxChoice>
              {item && (
                <>
                  <Select
                    ariaLabel={`${group.label} details`}
                    value={specification && text === specification ? "__standard__" : group.options.includes(text) ? text : "__custom__"}
                    options={[
                      ...(specification ? [{ value: "__standard__", label: company ? "Company specification" : "Manual specification" }] : []),
                      ...group.options.map((option) => ({ value: option, label: option })),
                      { value: "__custom__", label: "Write my own details" },
                    ]}
                    onChange={(option) => patchItem(item.id, (row) => withText(row,
                      option === "__custom__" ? "" : option === "__standard__" ? specification ?? "" : option ?? ""))}
                  />
                  <Textarea
                    label={`${group.label} specification`}
                    placeholder="Quantities, sizes, material, color or other agreed details"
                    value={text}
                    rows={2}
                    maxLength={3000}
                    onChange={(event) => patchItem(item.id, (row) => withText(row, event.target.value))}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
      {section.items.filter((item) => !type.groups.some((group) => group.id === item.id)).map((item) => (
        <div key={item.id} className={addendumScopeBuilderStyles.customField}>
          <TextField label="Custom change" value={item.name} maxLength={200} onChange={(event) => patchItem(item.id, (row) => ({ ...row, name: event.target.value }))} />
          <Textarea label="Change details" value={itemText(item)} rows={2} maxLength={3000} onChange={(event) => patchItem(item.id, (row) => withText(row, event.target.value))} />
          <OutlineButton onClick={() => setItems(section.items.filter((row) => row.id !== item.id))}>Remove change</OutlineButton>
        </div>
      ))}
      <OutlineButton disabled={section.items.length >= 100} onClick={() => setItems([...section.items, { id: scopeId(), name: "", content: [] }])}>
        Add a custom change
      </OutlineButton>
    </section>
  );
}

// ScopeOfWorkBuilder
function ScopeOfWorkBuilder({
  value,
  onChange,
  disabled = false,
}: {
  value: ScopeInstance[];
  onChange: (instances: ScopeInstance[]) => void;
  disabled?: boolean;
}) {
  const { canVerb } = useAuth();
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<{ instance: ScopeInstance; index: number } | null>(null);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setTemplates(
        (await projectTemplatesApi.list()).filter((t) => !t.archived),
      );
    } catch {
      setError(
        "Could not load Project Templates. Your saved scope remains available below.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const [showAll, setShowAll] = useState(false);
  const library = useAddendumLibrary();
  const [packages, setPackages] = useState<{ id: string; name: string; description: string }[]>([]);
  const [packageError, setPackageError] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .get("/job-addendums/scope-packages")
      .then(({ data }) => active && setPackages(data.items ?? []))
      .catch(() => active && setPackageError(true));
    return () => {
      active = false;
    };
  }, []);
  const search = query.trim().toLocaleLowerCase();
  const matches = (name: string) => name.toLocaleLowerCase().includes(search);
  const visible = templates.filter((t) => matches(t.name));
  const services = (library.data?.defaults.services ?? []).filter((service) => matches(`${service.name} ${service.category}`));
  const savedWork = packages.filter((saved) => matches(saved.name));
  // The order never changes, so a press cannot move the next job away from the finger.
  const workTypes = SCOPE_WORK_TYPES.filter((type, index) => (search ? matches(type.name) : showAll || index < COMMON_WORK_TYPES));
  const full = value.length >= MAX_JOBS;
  const addButton = (source: string, name: string, label: ReactNode, create: () => ScopeInstance) => {
    const count = value.filter((row) => row.sourceTemplateId === source).length;
    return (
      <button
        key={source}
        type="button"
        disabled={disabled || full}
        aria-label={`Add ${name}${count ? `, added ${count === 1 ? "once" : `${count} times`}` : ""}`}
        onClick={() => {
          setRemoved(null);
          onChange([...value, create()]);
        }}
      >
        {label}
        {count > 0 && <small>✓{count > 1 && ` ${count}`}</small>}
      </button>
    );
  };
  const update = (id: string, patch: Partial<ScopeInstance>) =>
    onChange(value.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const errors = validateScopeInstances(value, { final: true });
  return (
    <div className={`${scopeEditorStyles.root} scope-picker`}>
      <section className="scope-card">
        <h3>Choose the work</h3>
        <p className={scopeEditorStyles.hint}>
          Add all the jobs first, then fill in each one below. Changes here apply only to this scope.
        </p>
        {full && <p role="status">A scope of work can include up to {MAX_JOBS} jobs. Remove one before adding another.</p>}
        {packageError && <p role="status">Saved work could not load. You can still add the jobs below.</p>}
        <SearchInput value={query} onChange={setQuery} placeholder="Find a job" ariaLabel="Find a job" />
        <h4>Your templates</h4>
        {loading ? (
          <p role="status">Loading Project Templates…</p>
        ) : error ? (
          <div role="alert">
            <p>{error}</p>
            <OutlineButton onClick={() => void load()}>
              Retry templates
            </OutlineButton>
          </div>
        ) : templates.length === 0 ? (
          <p className={scopeEditorStyles.hint}>
            {canVerb("jobs:manage", "create")
              ? "No Project Templates yet. Create one in Jobs → Project Templates, then retry."
              : "No Project Templates available. Ask an administrator to publish a template for your team."}{" "}
            <OutlineButton onClick={() => void load()}>
              Retry templates
            </OutlineButton>
          </p>
        ) : (
          <>
            {visible.length === 0 && <p className={scopeEditorStyles.hint}>No template matches your search.</p>}
            <div className="scope-add-jobs">
              {visible.map((template) => addButton(template.id, template.name, <span>+ {template.name}</span>, () => createScopeInstance(template)))}
            </div>
          </>
        )}
        {savedWork.length > 0 && (
          <>
            <h4>Saved work</h4>
            <div className="scope-add-jobs">
              {savedWork.map((saved) => addButton(`saved-work-${saved.id}`, saved.name, <span>+ {saved.name}</span>,
                () => createJob(`saved-work-${saved.id}`, saved.name, saved.description)))}
            </div>
          </>
        )}
        {services.length > 0 && (
          <>
            <h4>Company services</h4>
            <div className="scope-add-jobs">
              {services.map((service) => addButton(`service-${service.id}`, service.name, <span>+ {service.name}</span>,
                () => createJob(`service-${service.id}`, service.name, service.description)))}
            </div>
          </>
        )}
        <h4>Work types</h4>
        {workTypes.length === 0 && <p className={scopeEditorStyles.hint}>No work type matches your search.</p>}
        <div className="scope-add-jobs">
          {workTypes.map((type) => addButton(`${WORK_TYPE_SOURCE}${type.id}`, type.name, <ScopeWorkTypeLabel id={type.id} name={type.name} />,
            () => createJob(`${WORK_TYPE_SOURCE}${type.id}`, type.name)))}
        </div>
        {!search && (
          <OutlineButton className="scope-show-all" aria-expanded={showAll} onClick={() => setShowAll((shown) => !shown)}>
            {showAll ? "Show fewer work types" : `Show all ${SCOPE_WORK_TYPES.length} work types`}
          </OutlineButton>
        )}
      </section>
      {value.length > 0 && (
        <section className="scope-card">
          <h3>Add the details</h3>
          <JobDetails
            jobs={value.map((instance) => {
              // The first written detail is the work area in the current templates.
              const area = instance.definition.variables
                .filter((variable) => variable.type === "text")
                .map((variable) => String(instance.values[variable.key] ?? "").trim())
                .find(Boolean);
              const missing = validateScopeInstances([instance], { final: true }).length > 0;
              return {
                id: instance.id,
                name: instance.sourceTemplateName,
                note: [area, missing && "Details missing"].filter(Boolean).join(" · ") || "Ready",
              };
            })}
            onMove={(index, direction) => onChange(move(value, index, direction))}
          >
            {(id) => {
              const index = value.findIndex((row) => row.id === id);
              const instance = value[index];
              if (!instance) return null;
              const type = jobWorkType(instance);
              return (
                <div className="scope-job-form">
                  <ScopeVariableForm
                    variables={instance.definition.variables}
                    values={instance.values}
                    disabled={disabled}
                    onChange={(values) => update(instance.id, { values })}
                  />
                  {type && <WorkTypeJob key={instance.id} instance={instance} type={type} onChange={(definition) => update(instance.id, { definition })} />}
                  <Textarea
                    label={`Scope wording · ${instance.sourceTemplateName}`}
                    value={renderScopeInstances([instance])}
                    onChange={(event) => update(instance.id, { textOverride: event.target.value })}
                    rows={8}
                    maxLength={MAX_JOB_SCOPE_LENGTH}
                    disabled={disabled}
                  />
                  <p className={scopeEditorStyles.hint}>
                    {instance.textOverride === undefined
                      ? "This is what the customer will read. Wording you edit here stays when you change the details above."
                      : "You edited this wording, so changes to the details above do not update it."}
                  </p>
                  <div className={scopeEditorStyles.row}>
                    {instance.textOverride !== undefined && (
                      <OutlineButton disabled={disabled} onClick={() => update(instance.id, { textOverride: undefined })}>
                        Use wording from current values
                      </OutlineButton>
                    )}
                    <OutlineButton
                      className="scope-remove"
                      disabled={disabled}
                      onClick={() => {
                        setRemoved({ instance, index });
                        onChange(value.filter((row) => row.id !== instance.id));
                      }}
                    >
                      Remove job
                    </OutlineButton>
                  </div>
                </div>
              );
            }}
          </JobDetails>
      {errors.length > 0 && (
        <div className={scopeEditorStyles.error} role="status">
          <p>You can save this draft now. Complete these details before creating the document.</p>
          {errors.map((error, i) => (
            <p key={i}>{error}</p>
          ))}
        </div>
      )}
        </section>
      )}
      {removed && (
        <RemovedJobNotice
          name={removed.instance.sourceTemplateName}
          onUndo={() => {
            const restored = [...value];
            restored.splice(Math.min(removed.index, restored.length), 0, removed.instance);
            onChange(restored);
            setRemoved(null);
          }}
        />
      )}
    </div>
  );
}

// AddendumWork
function AddendumWork({ st, set }: { st: WizardState & {scopeDescriptionEdited?:boolean}; set: (patch: Partial<WizardState> & {scopeDescriptionEdited?:boolean}) => void }) {
  const [replaceWording, setReplaceWording] = useState(false);
  const [askFinish, setAskFinish] = useState(false);
  const hasFinish = askFinish || Boolean(st.scheduledEnd);
  // Prices live on the projects, so keep removed ones: Undo then restores a job with its price.
  const knownProjects = useRef(new Map<string, WizardState["projects"][number]>());
  st.projects.forEach((project) => knownProjects.current.set(project.id, project));
  // Older drafts that already have jobs keep the editor they were written in, so no detail or price is lost.
  // Decided when the step opens: removing the last job must not swap the editor and lose Undo.
  const [hadOlderJobs] = useState(st.projects.length > 0);
  const structuredScope = st.scopeInstances !== undefined || !(hadOlderJobs || st.projects.length > 0);
  const jobsWording = structuredDescription(st.projects);
  // A saved description that the selected jobs did not generate was written by a person.
  const ownDescription = Boolean(st.scopeDescriptionEdited)
    || (Boolean(st.description.trim()) && st.description !== jobsWording);
  const previousScopeText = structuredScope ? renderScopeInstances(st.scopeInstances ?? []) : '';
  const savedScopeNotes = !structuredScope || st.description === previousScopeText ? ''
    : previousScopeText && st.description.startsWith(`${previousScopeText}\n\n`)
      ? st.description.slice(previousScopeText.length + 2) : st.description;
  return <div className={`${addendumPaymentsStyles.flow} scope-work`}>
    {structuredScope ? <ScopeOfWorkBuilder value={st.scopeInstances ?? []} onChange={scopeInstances => set({
      scopeInstances,
      description: [renderScopeInstances(scopeInstances), savedScopeNotes].filter(Boolean).join('\n\n'),
      scopeDescriptionEdited: false,
      projects: [
        ...st.projects.filter(project => !project.id.startsWith('sow-')),
        ...scopeInstancesToProjects(scopeInstances, [...knownProjects.current.values()]),
      ],
    })} /> : <AddendumMultiWorkPicker projects={st.projects} onChange={projects=>set({projects,...(!ownDescription?{description:structuredDescription(projects),scopeDescriptionEdited:false}:{})})}/>}
    <section className="scope-card">
      <h3>{previousScopeText ? 'Anything to add?' : 'Wording for the customer'}</h3>
      {structuredScope ? <Textarea
        label={previousScopeText ? 'Additional wording · optional' : 'Describe the work'}
        value={savedScopeNotes}
        rows={4}
        maxLength={MAX_JOB_SCOPE_LENGTH}
        onChange={event => set({ description: [previousScopeText, event.target.value].filter(Boolean).join('\n\n'), scopeDescriptionEdited: true })}
      /> : <>
        <p className={scopeEditorStyles.hint}>{ownDescription
          ? 'This is your own wording. Choosing jobs does not change it.'
          : 'Written from the jobs above. Edit it to use your own wording.'}</p>
        <Textarea
          label="Scope wording"
          value={st.description}
          rows={6}
          maxLength={MAX_JOB_SCOPE_LENGTH}
          // Clearing the field hands the wording back to the jobs.
          onChange={event => set({ description: event.target.value, scopeDescriptionEdited: Boolean(event.target.value.trim()) })}
        />
        {ownDescription && jobsWording && <OutlineButton onClick={() => setReplaceWording(true)}>Use wording from the jobs</OutlineButton>}
      </>}
      {st.description.length > MAX_JOB_SCOPE_LENGTH && <p role="alert">The combined scope is {st.description.length.toLocaleString()} characters. Shorten it to 20,000 characters before saving; your current wording is preserved here.</p>}
    </section>
    <section className="scope-card">
      <h3>When will the work happen?</h3>
      <p className={scopeEditorStyles.hint}>Leave a date empty if it still needs to be confirmed.</p>
      <div className="scope-dates">
        <DateInput
          label="Expected start date · optional"
          aria-label="Expected start date"
          value={st.scheduledStart}
          onChange={scheduledStart => set({ scheduledStart, scheduledStartEdited: true })}
        />
        {hasFinish && <DateInput
          label="Expected finish date"
          aria-label="Expected finish date"
          value={st.scheduledEnd}
          onChange={scheduledEnd => {
            setAskFinish(true);
            set({ scheduledEnd, scheduledEndEdited: true });
          }}
        />}
      </div>
      <CheckboxChoice
        checked={hasFinish}
        onClick={() => {
          setAskFinish(!hasFinish);
          if (hasFinish) set({ scheduledEnd: '', scheduledEndEdited: true });
        }}
      >
        Set a finish date
      </CheckboxChoice>
      {st.scheduledStart && st.scheduledEnd && st.scheduledEnd < st.scheduledStart && <p role="alert">The finish date is before the start date. Check the dates.</p>}
    </section>
    <ConfirmDialog
      open={replaceWording}
      onClose={() => setReplaceWording(false)}
      onConfirm={() => {
        set({ description: jobsWording, scopeDescriptionEdited: false });
        setReplaceWording(false);
      }}
      title="Replace your wording?"
      message="Your own wording will be replaced by the wording of the selected jobs."
      cancelLabel="Keep my wording"
      confirmLabel="Replace wording"
      tone="destructive"
      trapFocus
    />
  </div>;
}

// SavedAssetPreview
const icons = { logo: ImageIcon, statement: Pencil, footer: StickyNote, pdf: FileText };

 function previewPayload(resource: AddendumSavedResource, defaults?: AddendumDefaults): AddendumPayload | undefined {
  return resource.payload ?? (defaults?.resourceIds[resource.kind] === resource.id ? defaults.payload : undefined);
}

/** Uses only content already supplied by the library; never retrieves asset bodies. */
  function SavedAssetPreview({ kind, name, payload, compact = false }: {
  kind: AddendumResourceKind;
  name: string;
  payload?: AddendumPayload;
  compact?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const Icon = icons[kind];
  // Saved logos are uploaded images. Never turn an arbitrary URL into a request.
  const logo = typeof payload?.logoDataUrl === "string" && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(payload.logoDataUrl)
    ? payload.logoDataUrl : null;
  const text = kind === "statement" ? payload?.signingStatement : kind === "footer" ? payload?.footerText : undefined;
  return <div className={`addendums-assets-preview${compact ? " addendums-assets-preview-compact" : ""}`} data-kind={kind}>
    {kind === "logo" && logo && failedImage !== logo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="addendums-assets-preview-image" src={logo} alt={`${name} logo`} onError={() => setFailedImage(logo)} />
    ) : !compact && typeof text === "string" && text.trim() ? (
      <p className="addendums-assets-preview-text">{text.slice(0, 320)}{text.length > 320 ? "…" : ""}</p>
    ) : kind === "pdf" && !compact ? (
      <><span className="addendums-assets-pdf-file" aria-hidden="true"><FileText size={36} /></span><div className="addendums-assets-pdf-copy"><strong>{payload?.additionalPdfName || name}</strong><span>PDF · Attached after your scope of work</span></div></>
    ) : (
      <span className="addendums-assets-preview-fallback"><Icon size={24} aria-hidden="true" />{!compact && <span>{kind === "logo" ? "Saved logo" : kind === "statement" ? "Customer acceptance wording" : "Agreement and footer text"}</span>}</span>
    )}
  </div>;
}

// AddendumWorkDefaultsEditor
function AddendumWorkDefaultsEditor({value, onChange, disabled}: {value: WorkStandards; onChange: (next:WorkStandards)=>void; disabled?:boolean}) {
  const [typeId,setTypeId] = useState("kitchen");
  const type = SCOPE_WORK_TYPES.find(t => t.id === typeId)!;
  const standard = value[typeId] ?? MANUAL_WORK_STANDARDS[typeId] ?? {description:"",items:[]};
  const choices = [...(MANUAL_WORK_STANDARDS[typeId]?.items ?? []), ...standard.items.filter(i => !(MANUAL_WORK_STANDARDS[typeId]?.items ?? []).some(m => m.scopeGroupId ? m.scopeGroupId === i.scopeGroupId : m.name === i.name))];
  const patch = (next:Partial<WorkStandard>) => onChange({...value,[typeId]:{...standard,...next}});
  return <section className="addendum-work-defaults" aria-label="Company work descriptions">
    <h3>Standard work descriptions</h3>
    <p>Auto fill uses your company wording first. Changes here apply to future selections; existing drafts keep their own descriptions.</p>
    <Select label="Job type" value={typeId} options={SCOPE_WORK_TYPES.map(t=>({value:t.id,label:t.name}))} onChange={setTypeId} disabled={disabled}/>
    <p>{value[typeId] ? "Using company wording" : standard.sourceTitle ? `Manual: ${standard.sourceTitle}` : "No matching manual section. Add your company wording below."}</p>
    <Textarea label={`${type.name} standard description`} value={standard.description} maxLength={10000} rows={3} disabled={disabled} onChange={e=>patch({description:e.target.value})}/>
    {choices.map((item,index)=>{
      const included=standard.items.find(i=>item.scopeGroupId ? i.scopeGroupId===item.scopeGroupId : i.name===item.name);
      return <div key={`${item.scopeGroupId}-${index}`} className="addendum-standard-line">
        <CheckboxChoice checked={Boolean(included)} disabled={disabled} onClick={()=>patch({items:included ? standard.items.filter(i=>i!==included) : [...standard.items,{...item}]})}>{item.name}</CheckboxChoice>
        {included && <><TextField label={`Change title ${index+1}`} value={included.name} maxLength={200} disabled={disabled} onChange={e=>patch({items:standard.items.map(i=>i===included?{...i,name:e.target.value}:i)})}/><Textarea label={`Standard wording ${index+1}`} value={included.description} maxLength={3000} rows={2} disabled={disabled} onChange={e=>patch({items:standard.items.map(i=>i===included?{...i,description:e.target.value}:i)})}/></>}
      </div>;
    })}
    <OutlineButton disabled={disabled} onClick={()=>patch({items:[...standard.items,{name:"Custom change",description:"",scopeGroupId:`company-${crypto.randomUUID()}`} ]})}>Add company change</OutlineButton>
    {value[typeId] && <OutlineButton disabled={disabled} onClick={()=>{const next={...value};delete next[typeId];onChange(next);}}>Use manual wording for this job</OutlineButton>}
  </section>;
}

// AddendumServiceImport
function AddendumServiceImport({existingServices = [], onImport, disabled}: {
  existingServices?: CompanyServiceDefinition[];
  onImport: (services: CompanyServiceDefinition[], mode: ServiceImportMode) => void;
  disabled?: boolean;
}) {
  const [workbook,setWorkbook] = useState<ServiceWorkbook>();
  const [sheetName,setSheetName] = useState('');
  const [mapping,setMapping] = useState<ServiceImportMapping>({headerRow:1,nameColumn:1,descriptionColumn:2});
  const [mode,setMode] = useState<ServiceImportMode>('preserve');
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [staged,setStaged] = useState(false);
  const request = useRef(0);
  useEffect(() => () => {request.current++;}, []);
  const pick = async (file?: File) => {
    const ticket = ++request.current;
    setWorkbook(undefined); setStaged(false); setError('');
    if (!file) {setBusy(false);return;}
    if (file.size > 5 * 1024 * 1024 || !file.size || !/\.(xlsx|xls|csv|tsv)$/i.test(file.name)) {setError('Choose an XLSX, XLS, CSV or TSV file up to 5 MB.');setBusy(false);return;}
    setBusy(true);
    try {
      const next = await readServiceWorkbook(await file.arrayBuffer(), file.name);
      if (ticket !== request.current) return;
      const sheet = next.sheets.find(s => /services|scope/i.test(s.name)) || next.sheets[0];
      if (!sheet) throw new Error('This workbook has no worksheets.');
      setWorkbook(next); setSheetName(sheet.name); setMapping(suggestServiceMapping(sheet)); setMode('preserve');
    } catch (e) {if (ticket === request.current) setError(e instanceof Error ? e.message : 'This spreadsheet could not be read.');}
    finally {if (ticket === request.current) setBusy(false);}
  };
  const preview = useMemo(() => {
    if (!workbook) return undefined;
    try { return {value:previewServiceImport(workbook,sheetName,mapping),error:''}; }
    catch(e) { return {value:undefined,error:e instanceof Error ? e.message : 'Invalid mapping.'}; }
  },[workbook,sheetName,mapping]);
  const sheet = workbook?.sheets.find(s=>s.name===sheetName);
  const columns = Array.from({length:sheet?.columnCount || 0},(_,i)=>({value:String(i+1),label:`Column ${i+1}: ${sheet?.rows[Math.max(mapping.headerRow-1,0)]?.[i]?.value.slice(0,60) || '(blank)'}`}));
  const conflicts = preview?.value?.services.filter(s=>existingServices.some(e=>serviceIdentity(e)===serviceIdentity(s))).length || 0;
  const merged = mergeServiceImport(existingServices,preview?.value?.services || [],mode);
  const catalogError = merged.length > 1000 ? 'The merged service catalog exceeds 1,000 records.' : new TextEncoder().encode(JSON.stringify(merged)).length > 2 * 1024 * 1024 ? 'The merged service catalog exceeds 2 MB.' : '';
  const patch = (next: Partial<ServiceImportMapping>) => {setMapping(old=>({...old,...next}));setStaged(false);};
  return <section aria-label="Import company services">
    <h3>Import services from Excel</h3>
    <p>Select one worksheet, map its columns and review before staging. Title-only rows become category headings when no category column is selected. Other worksheets are excluded.</p>
    <FileInput aria-label="Service spreadsheet" accept=".xlsx,.xls,.csv,.tsv" disabled={disabled} onChange={e=>{void pick(e.target.files?.[0]);e.target.value='';}} />
    <p>XLSX, XLS, CSV or TSV · up to 5 MB · 2,000 rows · 100 columns</p>
    {busy && <p role="status">Reading spreadsheet…</p>}
    {error && <p role="alert">{error}</p>}
    {workbook && <>
      <Select label="Worksheet" value={sheetName} disabled={disabled} options={workbook.sheets.map(s=>({value:s.name,label:s.name}))} onChange={name=>{setSheetName(name);setMapping(suggestServiceMapping(workbook.sheets.find(s=>s.name===name)!));setStaged(false);}}/>
      <TextField label="Header row (0 for no header)" type="number" min={0} max={sheet?.rows.length} value={mapping.headerRow} disabled={disabled} onChange={e=>patch({headerRow:Number(e.target.value)})}/>
      <Select label="Service name column" value={String(mapping.nameColumn)} options={columns} disabled={disabled} onChange={value=>patch({nameColumn:Number(value)})}/>
      <Select label="Description column" value={String(mapping.descriptionColumn)} options={columns} disabled={disabled} onChange={value=>patch({descriptionColumn:Number(value)})}/>
      <Select label="Category column" value={String(mapping.categoryColumn || 0)} options={[{value:'0',label:'Use title-only category headings'},...columns]} disabled={disabled} onChange={value=>patch({categoryColumn:Number(value)||undefined})}/>
      {preview?.error && <p role="alert">{preview.error}</p>}
      {preview?.value && <>
        <p>{preview.value.services.length} valid services · {preview.value.issues.length} rows with issues · {conflicts} existing matches. Descriptions below preserve source wording.</p>
        <Select label="Existing service matches" value={mode} disabled={disabled} options={[{value:'preserve',label:'Preserve existing service wording (default)'},{value:'replace',label:'Replace matching service wording with imported wording'}]} onChange={value=>{setMode(value as ServiceImportMode);setStaged(false);}}/>
        <div style={{maxHeight:400,overflow:'auto'}}><table><caption>Selected worksheet service preview</caption><thead><tr><th>Row</th><th>Category</th><th>Service</th><th>Description</th><th>Review</th></tr></thead><tbody>
          {preview.value.rows.filter(r=>r.kind!=='blank').map(row=><tr key={row.row}><td>{row.row}</td><td>{row.category}</td><td>{row.name}</td><td style={{whiteSpace:'pre-wrap'}}>{row.description}</td><td>{row.issues.join(' ') || (row.kind==='heading' ? 'Category heading — excluded' : existingServices.some(e=>serviceIdentity(e)===serviceIdentity(row)) ? `Existing match — ${mode==='preserve'?'preserved':'wording replaced'}` : 'New service; generic editor')}</td></tr>)}
        </tbody></table></div>
        <OutlineButton disabled={disabled || !preview.value.services.length || preview.value.issues.length > 0 || Boolean(catalogError) || staged} onClick={()=>{onImport(preview.value!.services,mode);setStaged(true);}}>Stage {preview.value.services.length} services</OutlineButton>
        {catalogError && <p role="alert">{catalogError}</p>}
        {preview.value.issues.length > 0 && <p role="alert">Correct the flagged rows in the spreadsheet before staging.</p>}
        {staged && <p role="status">Services staged. Save company settings to apply them.</p>}
      </>}
    </>}
  </section>;
}

// AddendumCompanyDefaultsBody
const sections = [
  { id: "brand", label: "Brand & appearance", description: "Set the visual starting point for your company’s scopes of work.", Icon: ImageIcon },
  { id: "content", label: "Document content", description: "Choose the information included in your generated document.", Icon: FileText },
  { id: "signature", label: "Signature", description: "Set how customers acknowledge and approve new scopes of work.", Icon: Pencil },
  { id: "agreement", label: "Agreement pages", description: "Attach supporting PDF pages after your generated scope of work.", Icon: FileStack },
  { id: "work", label: "Work Auto fill", description: "Give your team a consistent scope of work, in your company’s words.", Icon: Zap },
] as const;
type Section = (typeof sections)[number]["id"];

  function AddendumCompanyDefaultsBody({ document: documentControls, work, services }: {
  document: ComponentProps<typeof AddendumDocumentControls>;
  work: ComponentProps<typeof AddendumWorkDefaultsEditor>;
  services?: ComponentProps<typeof AddendumServiceImport>;
}) {
  const [active, setActive] = useState<Section>("brand");
  const id = useId();
  const [horizontalNavigation, setHorizontalNavigation] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 700px)");
    const update = () => setHorizontalNavigation(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const contentRef = useRef<HTMLDivElement>(null);
  const selected = sections.find((section) => section.id === active)!;
  const activate = (section: Section) => {
    setActive(section);
    contentRef.current?.scrollTo({ top: 0 });
  };
  return <div className="company-defaults-layout">
    <div className="company-defaults-nav" role="tablist" aria-label="Company default sections" aria-orientation={horizontalNavigation ? "horizontal" : "vertical"}>
      <span className="company-defaults-nav-label">Company setup</span>
      {sections.map(({ id: section, label, Icon }, index) => <button
        key={section}
        type="button"
        role="tab"
        id={`${id}-tab-${section}`}
        aria-controls={`${id}-panel`}
        aria-selected={active === section}
        tabIndex={active === section ? 0 : -1}
        className="company-defaults-nav-item"
        onClick={() => activate(section)}
        onKeyDown={(event) => {
          const direction = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
          if (!direction && event.key !== "Home" && event.key !== "End") return;
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? sections.length - 1 : (index + direction + sections.length) % sections.length;
          activate(sections[next].id);
          globalThis.document.getElementById(`${id}-tab-${sections[next].id}`)?.focus();
        }}
      ><Icon size={16} aria-hidden="true" />{label}</button>)}
      <p className="company-defaults-nav-note">Your company’s starting setup.<br />Selected assets become defaults.<br />Save to library keeps a reusable copy.</p>
    </div>
    <div ref={contentRef} className="company-defaults-content" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`} tabIndex={0}>
      <header className="company-defaults-panel-heading"><h2>{selected.label}</h2><p>{selected.description}</p></header>
      {/* Keep every editor mounted so changing sections preserves local edits and uploads. */}
      <div hidden={active === "work"}>
        <AddendumDocumentControls {...documentControls} section={active === "work" ? "brand" : active} />
      </div>
      <div hidden={active !== "work"}>{services && <AddendumServiceImport {...services} />}<AddendumWorkDefaultsEditor {...work} /></div>
    </div>
  </div>;
}

// AddendumSavedSettings
const fields: Record<AddendumResourceKind, string[]> = {
  logo: ["logoDataUrl"],
  statement: ["signingStatement"],
  footer: ["footerText"],
  pdf: ["additionalPdfDataUrl", "additionalPdfName", "templateId"],
};
const labels: Record<AddendumResourceKind, string> = {
  logo: "Logos",
  statement: "Signing statements",
  footer: "Agreement & footer notes",
  pdf: "Agreement PDF pages",
};
const assetNames: Record<AddendumResourceKind, string> = { logo: "logo", statement: "signing statement", footer: "footer note", pdf: "agreement PDF" };
const assetSubtitles: Record<AddendumResourceKind, string> = {
  logo: "A reusable brand identity for your documents.",
  statement: "Reusable wording your customer reads before signing.",
  footer: "Reusable terms and notes for the end of your document.",
  pdf: "Reusable agreement pages to attach after your scope of work.",
};
const categoryIcons = { logo: ImageIcon, statement: Pencil, footer: StickyNote, pdf: FileText };
const descriptions: Record<AddendumResourceKind, string> = {
  logo: "Brand identities ready to use in your documents.",
  statement: "Reusable customer acceptance wording.",
  footer: "Terms and notes for the end of your document.",
  pdf: "Agreement pages to attach to a scope of work.",
};
  function AddendumSavedSettings() {
  const library = useAddendumLibrary(),
    { canVerb } = useAuth();
  const [workDefaults, setWorkDefaults] = useState<WorkStandards>({});
  const [services, setServices] = useState<CompanyServiceDefinition[]>([]);
  const { activeCompanyId, multiCompanyEnabled } = useCompanyContext();
  const canManageServices = !multiCompanyEnabled || Boolean(library.data?.defaults.companyId);
  const [open, setOpen] = useState(false),
    [value, setValue] = useState<AddendumPayload>({}),
    [ids, setIds] = useState<Partial<Record<AddendumResourceKind, string>>>({}),
    [revision, setRevision] = useState(0);
  const [resourceUseDefault, setResourceUseDefault] = useState(true);
  const [resourceSaved, setResourceSaved] = useState<AddendumSavedResource | null>(null);
  const [resource, setResource] = useState<AddendumSavedResource | null>(null),
    [name, setName] = useState(""),
    [resourceValue, setResourceValue] = useState<AddendumPayload>({});
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [archive, setArchive] = useState<AddendumSavedResource | null>(null);
  const [dirty, setDirty] = useState(false),
    [leave, setLeave] = useState(false);
  const navigationGuard = useUnsavedNavigationGuard(()=>dirty && (open || Boolean(resource)));
  const close = () => {
    if (busy) return;
    if (dirty) setLeave(true);
    else {
      setOpen(false);
      setResource(null);
    }
  };
  useEffect(() => {
    if (!open && !resource) setDirty(false);
  }, [open, resource]);
  useEffect(() => {
    // Never carry a staged catalog into a different company's save request.
    setOpen(false);
    setResource(null);
    setServices([]);
    setDirty(false);
  }, [activeCompanyId]);
  const patch = (next: AddendumPayload) => {
    setDirty(true);
    setValue((v) => ({ ...v, ...next }));
    setIds((previous) => {
      const updated = { ...previous };
      for (const kind of Object.keys(fields) as AddendumResourceKind[])
        if (fields[kind].some((field) => field in next)) delete updated[kind];
      return updated;
    });
  };
  const create = (kind: AddendumResourceKind) => {
    setError("");
    setName("");
    setResourceValue({});
    setResourceUseDefault(true);
    setResourceSaved(null);
    setResource({ id: "", kind, name: "", revision: 0 });
  };
  return (
    <section
      id="addendums-settings"
      className="pjw-card addendum-saved-settings"
      aria-labelledby="addendums-settings-title"
    >
      {navigationGuard.dialog}
      <p className="addendums-assets-eyebrow">Scope of Work settings</p>
      <div className="addendums-defaults-summary">
        <span className="addendums-defaults-icon" aria-hidden="true"><SlidersHorizontal size={18} /></span>
        <div>
          <h3>Company defaults</h3>
          <p>Your starting setup for new scopes of work — logo, appearance, signatures, payment visibility and work Auto fill.</p>
        </div>
        {library.data?.canManageDefaults && (
          <PrimaryButton
            onClick={() => {
              setValue(companyDocumentDefaults(library.data!.defaults.payload));
              setIds(library.data!.defaults.resourceIds);
              setWorkDefaults(library.data!.defaults.workDefaults ?? {});
              setServices(library.data!.defaults.services ?? []);
              setRevision(library.data!.defaults.revision);
              setDirty(false);
              setError("");
              setOpen(true);
            }}
          >
            Edit company defaults
          </PrimaryButton>
        )}
      </div>
      <p className="addendums-settings-note">
        Company defaults apply to new scopes of work only.
        Existing drafts and sent documents keep their own settings.
      </p>
      {library.loading && <p role="status">Loading saved settings…</p>}
      {library.error && (
        <p role="alert">
          {library.error}{" "}
          <OutlineButton onClick={() => void library.reload()}>
            Retry
          </OutlineButton>
        </p>
      )}
      {library.data?.defaults.companySelectionRequired && (
        <p>Choose a company in the company switcher to manage its defaults.</p>
      )}
      {library.data?.defaults.unavailable.length ? (
        <p role="status">
          Some default assets were removed. Choose replacements in company
          defaults.
        </p>
      ) : null}
      <div className="addendums-assets-heading">
        <div><h2 id="addendums-settings-title">Saved assets</h2>
        <p>Reusable choices for your documents. Set a default to include it in every new scope of work.</p></div>
        <span className="addendums-assets-count">4 categories · {library.data?.resources.length ?? 0} saved assets</span>
      </div>
      <div className="addendums-assets-grid">
        {(Object.keys(labels) as AddendumResourceKind[]).map((kind) => {
          const defaultId = library.data?.defaults.resourceIds[kind];
          const resources = (library.data?.resources ?? []).filter((r) => r.kind === kind)
            .sort((a, b) => Number(b.id === defaultId) - Number(a.id === defaultId));
          const CategoryIcon = categoryIcons[kind];
          return <section key={kind} className="addendums-assets-panel" data-kind={kind}>
            <header className="addendums-assets-panel-head">
              <span className="addendums-assets-category-icon" aria-hidden="true"><CategoryIcon size={18} /></span>
              <div className="addendums-assets-panel-copy"><h3>{labels[kind]}</h3><p>{descriptions[kind]}</p></div>
              <span className="addendums-assets-panel-count" aria-label={`${resources.length} saved choices`}>{resources.length}</span>
            </header>
            <ul className="addendums-assets-list">
              {resources.map((r, index) => (
                  <li key={r.id} className="addendums-assets-asset" data-primary={index === 0}>
                    <SavedAssetPreview kind={kind} name={r.name} compact={index > 0} payload={previewPayload(r, library.data?.defaults)} />
                    <div className="addendums-assets-meta">
                    <span className="addendums-assets-name">{r.name}</span>
                      {defaultId === r.id && (
                        <small className="addendums-assets-badge"><AddendumSavedSettingsCheck size={10} aria-hidden="true" />Default</small>
                      )}
                    {library.data?.canManageDefaults && library.data.defaults.resourceIds[kind] !== r.id && <OutlineButton className="addendums-assets-default-action" disabled={busy} onClick={async()=>{
                      setBusy(true); setError("");
                      try { const full = await addendumLibraryApi.resource(r.id); await addendumLibraryApi.makeDefault({ ...full, payload: assetPayload(r.kind, full.payload) }); await library.reload(); setNotice(`${r.name} will appear automatically in new addendums.`); }
                      catch { setError("Could not update the company default. Reload saved settings and try again."); }
                      finally { setBusy(false); }
                    }}>Use by default</OutlineButton>}
                    {r.canEdit && (
                      <div className="addendums-assets-actions">
                        <OutlineButton
                          className="addendums-assets-icon-button"
                          aria-label={`Edit ${r.name}`}
                          title={`Edit ${r.name}`}
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setError("");
                            try {
                              const full = await addendumLibraryApi.resource(
                                r.id,
                              );
                              setResource({ ...full, canEdit: true });
                              setResourceSaved(null);
                              setResourceUseDefault(library.data?.defaults.resourceIds[kind] === r.id);
                              setResourceValue(full.payload ?? {});
                              setName(full.name);
                              setDirty(false);
                            } catch {
                              setError(
                                "This saved choice could not be opened.",
                              );
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </OutlineButton>
                        <OutlineButton
                          className="addendums-assets-icon-button addendums-assets-remove"
                          aria-label={`Remove ${r.name}`}
                          title={`Remove ${r.name}`}
                          disabled={busy}
                          onClick={() => setArchive(r)}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </OutlineButton>
                      </div>
                    )}
                    </div>
                  </li>
                ))}
            </ul>
            {!(library.data?.resources ?? []).some((r) => r.kind === kind) && (
              <p className="addendums-assets-empty">No saved choices yet.</p>
            )}
            {canVerb("jobs:manage", "create") && (
              <OutlineButton className="addendums-assets-add" onClick={() => create(kind)}>
                <Plus size={16} aria-hidden="true" />
                Add{" "}
                {kind === "pdf"
                  ? "PDF pages"
                  : kind === "footer"
                    ? "note"
                    : kind}
              </OutlineButton>
            )}
          </section>;
        })}
      </div>
      <p className="addendums-settings-note">
        Reusable scope of work templates are available in the template gallery above.
      </p>
      {notice && <p role="status">{notice}</p>}
      {error && !open && !resource && <p role="alert">{error}</p>}
      <Dialog
        className="addendum-settings-dialog company-defaults-dialog"
        open={open}
        onClose={close}
        title={<><span className="company-defaults-header-icon" aria-hidden="true"><SlidersHorizontal size={20} /></span>Edit company defaults</>}
        subtitle="A consistent starting point for every new scope of work."
        size="lg"
        footer={<><p className="company-defaults-footer-note"><AddendumSavedSettingsCheck size={14} aria-hidden="true" /> <span>Applies to new scopes of work only.<br />Existing drafts and created or sent PDFs keep their own settings.</span></p><OutlineButton disabled={busy} onClick={close}>Cancel</OutlineButton>
        <PrimaryButton
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await addendumLibraryApi.saveDefaults({
                payload: value,
                workDefaults,
                ...(canManageServices ? {services} : {}),
                resourceIds: ids,
                revision,
              });
              await library.reload();
              setDirty(false);
              setOpen(false);
              setNotice("Company defaults saved for future scopes of work.");
            } catch (e) {
              setError(
                (e as any)?.response?.data?.message ??
                  "Could not save defaults. Try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Save company defaults"}
        </PrimaryButton></>}
      >
        <AddendumCompanyDefaultsBody
          document={{value, resourceIds: ids, disabled: busy, onChange: patch,
            onResourceSelected: (kind, r) => setIds((previous) => ({ ...previous, [kind]: r.id }))}}
          work={{value: workDefaults, disabled: busy, onChange: next => {setWorkDefaults(next);setDirty(true);}}}
          services={canManageServices ? {existingServices: services, disabled: busy, onImport: (incoming, mode) => {
            setServices(mergeServiceImport(services, incoming, mode));
            setDirty(true);
          }} : undefined}
        />
        {error && <p className="company-defaults-error" role="alert">{error}</p>}
      </Dialog>
      <Dialog
        className="addendum-settings-dialog saved-asset-dialog"
        open={Boolean(resource)}
        onClose={close}
        title={resource && <><span className="saved-asset-header-icon" aria-hidden="true">{(() => { const Icon = categoryIcons[resource.kind]; return <Icon size={21} />; })()}</span>{resource.id ? "Edit saved " : "Add "}{assetNames[resource.kind]}</>}
        subtitle={resource ? assetSubtitles[resource.kind] : undefined}
        size="md"
        footer={<><p className="saved-asset-footer-note">Shared with your team in this company.<br />Changes affect future selections and defaults. Existing scopes of work keep their saved copies.</p><OutlineButton disabled={busy} onClick={close}>Cancel</OutlineButton>
        <PrimaryButton
          disabled={busy || !name.trim()}
          onClick={async () => {
            if (!resource) return;
            setBusy(true);
            setError("");
            try {
              const saved = resourceSaved ?? await addendumLibraryApi.save(
                {
                  kind: resource.kind,
                  name,
                  payload: assetPayload(resource.kind, resourceValue),
                  ...(resource.id ? { revision: resource.revision } : {}),
                },
                resource.id || undefined,
              );
              setResourceSaved(saved);
              if(resourceUseDefault && library.data?.canManageDefaults) await addendumLibraryApi.makeDefault(saved);
              else if(library.data?.canManageDefaults && library.data.defaults.revision === 0) await addendumLibraryApi.saveDefaults(library.data.defaults);
              await library.reload();
              setDirty(false);
              setResource(null);
              setNotice(resourceUseDefault && library.data?.canManageDefaults ? "Saved. It will appear automatically in new scopes of work." : "Saved for future selections.");
            } catch (e) {
              setError(
                (e as any)?.response?.data?.message ??
                  "Could not save. Try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : resource?.id ? "Save changes" : "Save asset"}
        </PrimaryButton></>}
      >
        <p className="saved-asset-eyebrow">Saved assets / {resource && labels[resource.kind]}</p>
        <fieldset className="saved-asset-form" disabled={busy || Boolean(resourceSaved)}><TextField
          className="saved-asset-field"
          label={<span className="saved-asset-field-heading">Asset name <span className="saved-asset-counter" aria-hidden="true">{name.length} / 120</span></span>}
          placeholder={resource ? `Name this ${assetNames[resource.kind]}` : undefined}
          maxLength={120}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setDirty(true);
          }}
        />
        {resource?.kind === "logo" && (
          <AddendumLogoEditor
            allowSave={false}
            compact
            savedAsset
            value={resourceValue}
            onChange={(p) => {
              setResourceValue((v) => ({ ...v, ...p }));
              setDirty(true);
            }}
          />
        )}
        {resource?.kind === "statement" && (
          <Textarea
            className="saved-asset-field"
            label={<span className="saved-asset-field-heading">Statement before signing <span className="saved-asset-counter" aria-hidden="true">{(resourceValue.signingStatement ?? "").length.toLocaleString()} / 10,000</span></span>}
            hint="Shown before the customer signature when included."
            placeholder="Enter the acknowledgement your customer reads before signing…"
            maxLength={10000}
            rows={6}
            value={resourceValue.signingStatement ?? ""}
            onChange={(e) => {
              setResourceValue((v) => ({
                ...v,
                signingStatement: e.target.value,
              }));
              setDirty(true);
            }}
          />
        )}
        {resource?.kind === "footer" && (
          <Textarea
            className="saved-asset-field"
            label={<span className="saved-asset-field-heading">Agreement or footer note <span className="saved-asset-counter" aria-hidden="true">{(resourceValue.footerText ?? "").length.toLocaleString()} / 1,000</span></span>}
            hint="Shown at the end of the generated scope of work."
            placeholder="Enter reusable agreement terms or a footer note…"
            maxLength={1000}
            rows={6}
            value={resourceValue.footerText ?? ""}
            onChange={(e) => {
              setResourceValue((v) => ({ ...v, footerText: e.target.value }));
              setDirty(true);
            }}
          />
        )}
        {resource?.kind === "pdf" && (
          <AddendumPdfUpload
            presentation="asset"
            value={
              resourceValue.additionalPdfDataUrl
                ? {
                    dataUrl: resourceValue.additionalPdfDataUrl,
                    name: resourceValue.additionalPdfName || "Agreement PDF",
                  }
                : null
            }
            onChange={(file) => {
              setResourceValue((v) => ({
                ...v,
                additionalPdfDataUrl: file?.dataUrl ?? null,
                additionalPdfName: file?.name ?? "",
              }));
              setDirty(true);
            }}
          />
        )}
        </fieldset>
        {library.data?.canManageDefaults && resource && <section className="saved-asset-default">
          {resource.id && library.data.defaults.resourceIds[resource.kind] === resource.id ? <>
            <span className="saved-asset-default-badge"><AddendumSavedSettingsCheck size={12} aria-hidden="true" />Company default</span>
            <p className="saved-asset-hint">This {assetNames[resource.kind]} is used automatically in new scopes of work. Your changes update the company default and its saved library copy.</p>
          </> : <>
            <CheckboxChoice className="saved-asset-default-choice" checked={resourceUseDefault} disabled={busy} onClick={()=>{setResourceUseDefault(v=>!v);setDirty(true);}}><span className="saved-asset-default-copy"><strong>Use automatically in new scopes of work</strong><span>Set this as your company's default {assetNames[resource.kind]}. There is one default per category; other saved choices stay in the library for individual scopes of work.</span></span></CheckboxChoice>
            <p className="saved-asset-hint">{resourceUseDefault ? (() => { const current = library.data?.resources.find(item => item.id === library.data?.defaults.resourceIds[resource.kind]); return current ? `Replaces “${current.name}” as the default. That asset stays in your library.` : "This asset will be included automatically in new scopes of work."; })() : "Saved as a library alternative. Your company default stays the same."}</p>
          </>}
        </section>}
        {error && <p className="saved-asset-error" role="alert">{error}</p>}

      </Dialog>
      <ConfirmDialog
        open={Boolean(archive)}
        title="Remove saved choice?"
        message="It will no longer be available for new selections or defaults. Existing scopes of work keep their own copies."
        confirmLabel="Remove saved choice"
        onClose={() => setArchive(null)}
        onConfirm={async () => {
          if (!archive) return;
          setBusy(true);
          try {
            await addendumLibraryApi.archive(archive.id, archive.revision);
            await library.reload();
            setArchive(null);
          } catch {
            setError(
              "The choice changed or could not be removed. Reload and try again.",
            );
            setArchive(null);
          } finally {
            setBusy(false);
          }
        }}
      />
      {leave && createPortal(<ConfirmDialog
        open={leave}
        overlayZIndex={1100}
        trapFocus
        title="Discard unsaved settings?"
        message="Your changes have not been saved."
        confirmLabel="Discard changes"
        onClose={() => setLeave(false)}
        onConfirm={() => {
          setLeave(false);
          setDirty(false);
          setOpen(false);
          setResource(null);
        }}
      />, document.body)}
    </section>
  );
}

export { AddendumsWorkspace as default, ScopeDefinitionEditor };
