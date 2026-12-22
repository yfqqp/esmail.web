import Image from "next/image";
import type { MouseEvent, ReactNode } from "react";
import type { EditorNode, VisualPageDocument } from "./page-document.mjs";
import { validatePageDocument } from "./page-document.mjs";

type Locale = "ar" | "en" | "ru";
type StyleKey = "color" | "backgroundColor" | "fontSize" | "fontWeight" | "lineHeight" | "textAlign" | "padding" | "margin" | "gap" | "width" | "maxWidth" | "borderRadius" | "aspectRatio";
const STYLE_KEYS: readonly StyleKey[] = ["color", "backgroundColor", "fontSize", "fontWeight", "lineHeight", "textAlign", "padding", "margin", "gap", "width", "maxWidth", "borderRadius", "aspectRatio"];
const BREAKPOINTS = { tablet: "(max-width: 1024px)", mobile: "(max-width: 640px)" } as const;

function localizedText(node: EditorNode, locale: Locale): string {
  const values = node.content ?? {};
  return values[locale] ?? values.en ?? values.ar ?? values.ru ?? "";
}

function safeStyleEntries(styles: Record<string, string> | undefined): string {
  if (!styles) return "";
  return Object.entries(styles)
    .filter(([key, value]) => STYLE_KEYS.includes(key as StyleKey) && typeof value === "string")
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`)
    .join(";");
}

function styleClass(node: EditorNode, index: number, rules: string[]): string {
  const className = `qam-node-${index}`;
  const base = safeStyleEntries(node.styles?.base);
  if (base) rules.push(`.${className}{${base}}`);
  for (const breakpoint of ["tablet", "mobile"] as const) {
    const declarations = safeStyleEntries(node.styles?.[breakpoint]);
    if (declarations) rules.push(`@media ${BREAKPOINTS[breakpoint]}{.${className}{${declarations}}}`);
  }
  return className;
}

function renderNode(node: EditorNode, locale: Locale, rules: string[], counter: { value: number }, selectedId: string | null, onSelect?: (id: string) => void): ReactNode {
  const index = counter.value++;
  const className = styleClass(node, index, rules);
  const children = (node.children ?? []).map((child) => renderNode(child, locale, rules, counter, selectedId, onSelect));
  const selectNode = (event: MouseEvent<HTMLElement>) => { event.preventDefault(); event.stopPropagation(); onSelect?.(node.id); };
  const selectedAttribute = selectedId === node.id ? { "data-editor-selected": "true" } : {};
  const copy = localizedText(node, locale);
  const props = node.props;

  switch (node.type) {
    case "section":
      return <section key={node.id} className={className} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode} style={{ padding: props.padding === "small" ? "1rem" : props.padding === "large" ? "4rem 1.5rem" : "2rem 1.5rem", background: props.tone === "dark" ? "#0e1117" : props.tone === "accent" ? "#e8eef6" : undefined }}>{children}</section>;
    case "container":
      return <div key={node.id} className={`qam-editor-container ${className}`} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode} style={{ maxWidth: props.width === "narrow" ? "760px" : props.width === "full" ? "none" : "1200px", gap: props.gap === "small" ? ".5rem" : props.gap === "large" ? "2rem" : "1rem" }}>{children}</div>;
    case "grid":
      const columns = Math.max(1, Math.min(4, Number(props.columns) || 2));
      const gridGap = props.gap === "small" ? ".6rem" : props.gap === "large" ? "2rem" : "1.5rem";
      rules.push(`.${className}{grid-template-columns:repeat(${columns},minmax(0,1fr));gap:${gridGap}}`);
      rules.push(`@media(max-width:640px){.${className}{grid-template-columns:1fr}}`);
      return <div key={node.id} className={`qam-editor-grid ${className}`} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode}>{children}</div>;
    case "stack":
      return <div key={node.id} className={`qam-editor-stack ${className}`} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode} style={{ gap: props.gap === "small" ? ".5rem" : props.gap === "large" ? "2rem" : "1rem", alignItems: props.align === "center" ? "center" : props.align === "end" ? "flex-end" : "flex-start" }}>{children}</div>;
    case "heading": {
      const level = Number(props.level);
      const Tag = ([1, 2, 3, 4].includes(level) ? `h${level}` : "h2") as "h1" | "h2" | "h3" | "h4";
      return <Tag key={node.id} className={className} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode}>{copy}</Tag>;
    }
    case "paragraph":
      return <p key={node.id} className={className} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode}>{copy}</p>;
    case "image":
      return <figure key={node.id} className={`qam-editor-image ${className}`} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode} style={{ aspectRatio: props.ratio && props.ratio !== "auto" ? String(props.ratio) : undefined }}>
        <Image src={String(props.src)} alt={String(props.alt)} width={1200} height={800} unoptimized style={{ width: "100%", height: props.ratio && props.ratio !== "auto" ? "100%" : "auto", objectFit: props.fit === "contain" ? "contain" : "cover" }} />
      </figure>;
    case "button": {
      const href = String(props.href);
      const external = /^https?:\/\//i.test(href);
      return <div key={node.id} className={className} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode}>
        <a className={`qam-editor-button qam-editor-button-${String(props.variant ?? "primary")}`} href={href} onClick={(event) => { event.preventDefault(); selectNode(event); }} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{String(props.label)}</a>
      </div>;
    }
    case "spacer":
      return <div key={node.id} className={`qam-editor-spacer qam-editor-spacer-${String(props.size ?? "medium")} ${className}`} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode} aria-hidden="true" />;
    case "divider":
      return <hr key={node.id} className={className} data-editor-node={node.id} {...selectedAttribute} onClick={selectNode} />;
    default:
      return null;
  }
}

export function VisualPageRenderer({ document, locale, selectedId = null, onSelect }: { document: VisualPageDocument; locale: Locale; selectedId?: string | null; onSelect?: (id: string) => void }) {
  const issues = validatePageDocument(document);
  if (issues.length) {
    throw new Error(`Refusing to render an invalid visual page document: ${issues.map((issue) => issue.code).join(", ")}`);
  }
  const rules: string[] = [];
  const counter = { value: 0 };
  const nodes = document.nodes.map((node) => renderNode(node, locale, rules, counter, selectedId, onSelect));
  const direction = locale === "ar" ? "rtl" : "ltr";
  const css = `
    .qam-editor-container{width:min(100% - 2.5rem,1200px);margin-inline:auto}
    .qam-editor-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.5rem}
    .qam-editor-stack{display:flex;flex-direction:column;gap:1rem}
    .qam-editor-image{margin:0;overflow:hidden}
    .qam-editor-button{display:inline-flex;min-height:44px;align-items:center;justify-content:center;padding:.75rem 1.2rem;border-radius:999px;background:var(--qam-cobalt,#002D62);color:white;font:500 .9rem var(--font-body,Arial,sans-serif);text-decoration:none}
    .qam-editor-button-secondary{background:#097969}
    .qam-editor-button-outline{background:transparent;color:var(--qam-cobalt,#002D62);border:1px solid currentColor}
    .qam-editor-spacer{min-height:2rem}
    .qam-editor-spacer-small{min-height:1rem}
    .qam-editor-spacer-large{min-height:4rem}
    .qam-visual-page [data-editor-selected="true"]{outline:2px solid #b00020;outline-offset:3px;cursor:pointer}
    .qam-visual-page [data-editor-node]{cursor:pointer}
    @media(max-width:640px){.qam-editor-grid{grid-template-columns:1fr}}
    ${rules.join("\n")}
  `;
  return <div className="qam-visual-page" lang={locale} dir={direction}>
    <style>{css}</style>
    {nodes}
  </div>;
}
