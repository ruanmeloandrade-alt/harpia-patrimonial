import { FormEvent, PropsWithChildren } from 'react';
import { AppLink } from '../../core/router/router';

type Props = PropsWithChildren<{
  eyebrow: string;
  title: string;
  description: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  busy?: boolean;
  disabled?: boolean;
  error?: string | null;
  message?: string | null;
  footerText: string;
  footerHref: string;
  footerLabel: string;
}>;

export function AuthCard({ eyebrow, title, description, onSubmit, submitLabel, busy, disabled, error, message, footerText, footerHref, footerLabel, children }: Props) {
  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div>
          <a className="auth-brand-home" href="https://harpiapatrimonial.com/" aria-label="Hárpia Patrimonial, voltar ao site">
            <img src="/assets/brand/harpia-original-white.png" alt="Hárpia Patrimonial" width="1638" height="2048" />
          </a>
          <h1>Patrimônio é decisão.</h1>
          <p className="lead">Uma experiência única para acompanhar oportunidades, serviços e decisões imobiliárias.</p>
        </div>
        <p className="tiny">Inteligência patrimonial desde 1986.</p>
      </section>
      <section className="auth-form-panel">
        <form className="auth-card" onSubmit={onSubmit}>
          <p className="eyebrow dark">{eyebrow}</p>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
          <div className="form-stack">{children}</div>
          {error ? <div role="alert" className="alert alert-error">{error}</div> : null}
          {message ? <div role="status" className="alert alert-success">{message}</div> : null}
          <button className="button button-primary button-block" type="submit" disabled={busy || disabled}>{busy ? 'Aguarde...' : submitLabel}</button>
          <p className="auth-footer">{footerText} <AppLink href={footerHref==='/'?'https://harpiapatrimonial.com/':footerHref}>{footerLabel}</AppLink></p>
        </form>
      </section>
    </main>
  );
}
