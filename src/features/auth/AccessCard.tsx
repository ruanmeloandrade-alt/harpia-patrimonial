import { type ReactNode } from "react";



export const accessInputClass = "h-10 bg-background";
export const accessLinkClass = "font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline";

export function AccessCard({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <main className="hp-agenda"><div className="fluxo-access">
      <section aria-label={title ?? "Login"} className="fluxo-access-form">
        <a href="https://harpiapatrimonial.com/" aria-label="Hárpia Patrimonial, voltar ao site"><img src="/harpia-logo-white.svg" alt="Hárpia Patrimonial" className="mx-auto mb-6 block h-auto w-52" /></a>
        {title && <h1>{title}</h1>}
        {children}
      </section>
    </div></main>
  );
}

export function AccessField({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-medium">{label}</label>
      {children}
    </div>
  );
}
