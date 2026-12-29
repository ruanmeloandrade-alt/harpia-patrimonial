import { useState } from 'react';
import type { previewAudience } from './audience';
import type { Lead } from './domain';

// Adaptação local do audienceMessage e limites do SlimMassBroadcastPanel.
// A interpolação em uma passagem impede que o valor de um campo vire outra variável.
function renderMessage(template: string, lead: Lead) {
  return template
    .replace(/\{\{\s*(nome|name|email)\s*\}\}/gi, (_, field: string) =>
      field.toLowerCase() === 'email' ? (lead.email ?? '') : lead.name,
    )
    .trim();
}
export function BroadcastPreview({ rows }: { rows: ReturnType<typeof previewAudience> }) {
  const [template, setTemplate] = useState('');
  const [limit, setLimit] = useState(50);
  const [delay, setDelay] = useState(1500);
  const valid =
    Number.isInteger(limit) &&
    limit >= 1 &&
    limit <= 500 &&
    delay >= 500 &&
    delay <= 15000 &&
    delay % 500 === 0;
  const batch = valid ? rows.filter((r) => r.status === 'Número único').slice(0, limit) : [];
  const messages = batch.map(({ lead }) => ({
    id: lead.id,
    name: lead.name,
    text: renderMessage(template, lead),
  }));
  return (
    <details>
      <summary>Simular campanha</summary>
      <p>
        Rascunho temporário. A simulação considera apenas números únicos e não verifica as autorizações de
        contato. Nenhum disparo será agendado.
      </p>
      <label>
        Mensagem de teste
        <textarea rows={4} maxLength={4096} value={template} onChange={(e) => setTemplate(e.target.value)} />
      </label>
      <p>Variáveis disponíveis — {'{{nome}}, {{name}}, {{email}}'}</p>
      <fieldset>
        <legend>Lote</legend>
        <label>
          Limite de contatos
          <input
            type="number"
            min="1"
            max="500"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
          />
        </label>
        <label>
          Intervalo em milissegundos
          <input
            type="number"
            min="500"
            max="15000"
            step="500"
            value={delay}
            onChange={(e) => setDelay(Number(e.target.value))}
          />
        </label>
      </fieldset>
      {!valid ? (
        <p role="alert">Escolha de 1 a 500 contatos e de 500 a 15.000 milissegundos em passos de 500.</p>
      ) : !template.trim() ? null : messages.some((m) => !m.text || m.text.length > 4096) ? (
        <p role="alert">
          Há mensagens vazias ou acima de 4.096 caracteres após a substituição das variáveis.
        </p>
      ) : (
        <>
          <p>
            {batch.length} contatos na simulação · {(Math.max(0, batch.length - 1) * delay) / 1000} s entre o
            primeiro e o último. Amostra de até três contatos.
          </p>
          {messages.slice(0, 3).map((m) => (
            <blockquote key={m.id}>
              <strong>{m.name}</strong>
              <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.text}</p>
            </blockquote>
          ))}
        </>
      )}
    </details>
  );
}
