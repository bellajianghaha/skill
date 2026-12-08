import type { ReactNode } from "react";

export type SelectOption = { value: string; label: string };

export function PageHeader(props: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        {props.eyebrow ? <p className="eyebrow">{props.eyebrow}</p> : null}
        <h1>{props.title}</h1>
        {props.description ? <p className="page-description">{props.description}</p> : null}
      </div>
      {props.actions ? <div className="page-actions">{props.actions}</div> : null}
    </header>
  );
}

export function Panel(props: { title: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={"panel " + (props.className || "")}>
      <div className="panel-heading">
        <div>
          <h2>{props.title}</h2>
          {props.description ? <p>{props.description}</p> : null}
        </div>
        {props.actions ? <div className="panel-actions">{props.actions}</div> : null}
      </div>
      {props.children}
    </section>
  );
}

export function StatCard(props: { label: string; value: string | number; hint?: string; icon?: string }) {
  return (
    <article className="stat-card">
      <div className="stat-top"><span>{props.label}</span><span className="stat-icon">{props.icon || "•"}</span></div>
      <strong>{props.value}</strong>
      {props.hint ? <small>{props.hint}</small> : null}
    </article>
  );
}

export function EmptyState(props: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-mark">＋</span>
      <strong>{props.title}</strong>
      <p>{props.description}</p>
      {props.action}
    </div>
  );
}

export function Field(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  min?: string;
  max?: string;
  step?: string;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span>{props.label}{props.required ? <em> *</em> : null}</span>
      <input
        type={props.type || "text"}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder || ""}
        required={props.required}
        min={props.min}
        step={props.step}
        max={props.max}
        disabled={props.disabled}
      />
    </label>
  );
}

export function SelectField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>{props.label}{props.required ? <em> *</em> : null}</span>
      <select value={props.value} onChange={(event) => props.onChange(event.target.value)} required={props.required}>
        {props.placeholder ? <option value="">{props.placeholder}</option> : null}
        {props.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function TextAreaField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <label className="field field-full">
      <span>{props.label}</span>
      <textarea
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder || ""}
        rows={props.rows || 3}
      />
    </label>
  );
}

export function ActionButton(props: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
}) {
  return (
    <button type={props.type || "button"} className={"btn " + (props.variant || "secondary")} onClick={props.onClick} disabled={props.disabled}>
      {props.children}
    </button>
  );
}

export function Tag(props: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" }) {
  return <span className={"tag tag-" + (props.tone || "neutral")}>{props.children}</span>;
}

export function TableFrame(props: { children: ReactNode }) {
  return <div className="table-frame"><table>{props.children}</table></div>;
}
