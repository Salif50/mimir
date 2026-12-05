import { FormEvent, useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../types";

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const ROLE_LABEL: Record<ChatMessage["role"], string> = { user: "Vous", assistant: "Mimir", system: "Système", search: "Recherche" };

export function ConversationPanel({ open, messages, disabled, placeholder, onClose, onSend }: {
  open: boolean; messages: ChatMessage[]; disabled: boolean; placeholder: string; onClose(): void; onSend(text: string): void;
}) {
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  // Fait défiler uniquement la liste : scrollIntoView déplacerait toute la page.
  useEffect(() => { const node = list.current; if (node) node.scrollTop = node.scrollHeight; }, [messages, open]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value); setText("");
  };
  return <aside className={`conversation ${open ? "is-open" : ""}`} aria-hidden={!open} aria-label="Historique" inert={!open}>
    <header>
      <div><span className="eyebrow">Journal privé · non conservé</span><h2>Historique</h2></div>
      <button className="icon-button" onClick={onClose} aria-label="Fermer l’historique">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </header>
    <div className="messages" aria-live="polite" ref={list}>
      {messages.length === 0 && <div className="empty"><span className="empty-rune">M</span><p>Parle, écris, ou partage une fenêtre. Les échanges et les sources citées s’inscrivent ici.</p></div>}
      {messages.map((message) => <article key={message.id} className={`message ${message.role} ${message.pending ? "is-pending" : ""}`}>
        <span className="message-role">{ROLE_LABEL[message.role]}{message.interrupted && <em> · interrompu</em>}</span>
        {message.role === "search"
          ? <p className="search-query">« {message.text} »{message.pending && <span className="dots" aria-label="en cours"><i /><i /><i /></span>}</p>
          : <p>{message.text}</p>}
        {!!message.sources?.length && <ol className="sources">{message.sources.map((source, index) => <li key={source.url}>
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            <b>{index + 1}</b><span><strong>{source.title}</strong><small>{host(source.url)}</small></span>
          </a>
        </li>)}</ol>}
        {message.role === "search" && !message.pending && !message.sources?.length && <small className="no-source">Aucune source exploitable.</small>}
      </article>)}
    </div>
    <form onSubmit={submit} className="composer">
      <label className="sr-only" htmlFor="message">Message</label>
      <input id="message" value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} disabled={disabled} maxLength={1000} autoComplete="off" />
      <button type="submit" disabled={disabled || !text.trim()} aria-label="Envoyer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
      </button>
    </form>
  </aside>;
}
