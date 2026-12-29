// Adaptado da Slim 6e500d0 para os identificadores e contratos de entrega da Hárpia.
import type { InboxMessage, InboxConversation } from './domain';
export type ConversationAutomation = { botActive: boolean };
export type ConversationIndicator = { kind: 'unread' | 'unanswered' | 'bot'; color: string; label: string };
export function conversationIndicator(input: {
  lastMessageFrom?: string;
  unreadCount?: number;
  opened?: boolean;
  automation?: ConversationAutomation;
}): ConversationIndicator | null {
  if (input.automation?.botActive)
    return { kind: 'bot', color: '#000080', label: 'SalesBot ativo nesta conversa' };
  if (input.lastMessageFrom !== 'them') return null;
  if (!input.opened && (input.unreadCount ?? 0) > 0)
    return { kind: 'unread', color: '#f59e0b', label: 'Mensagem ainda não lida' };
  return { kind: 'unanswered', color: '#ef4444', label: 'Aguardando resposta' };
}
export const ACTIVE_INBOX_BOT_STATES = [
  'queued',
  'pending',
  'running',
  'waiting',
  'waiting_timer',
  'waiting_message',
] as const;
export function chooseRecordingMime(supported: (mime: string) => boolean): string {
  for (const mime of ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'])
    if (supported(mime)) return mime;
  return '';
}
export function recordingExtension(mime: string): string {
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  return 'webm';
}
export const INBOX_MEDIA_LIMIT = 25 * 1024 * 1024;
export function assertInboxAudio(size: number, mime: string): void {
  if (!Number.isSafeInteger(size) || size < 256) throw new Error('Gravação muito curta. Grave novamente.');
  if (size > INBOX_MEDIA_LIMIT) throw new Error('A gravação ultrapassou o limite de 25 MB deste envio.');
  if (!mime.toLowerCase().startsWith('audio/'))
    throw new Error('Formato de gravação não reconhecido pelo navegador.');
}
export function uniqueConversationRows<T extends { id: string; lastMessageAt: string }>(
  rows: readonly T[],
): T[] {
  const byId = new Map<string, T>();
  for (const row of rows) {
    const old = byId.get(row.id);
    if (!old || Date.parse(row.lastMessageAt) > Date.parse(old.lastMessageAt)) byId.set(row.id, row);
  }
  return [...byId.values()].sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
}

// Mensagens iguais em conversas diferentes nunca são fundidas. Não modificar o histórico persistido.
export function conversationIndex(conversations: InboxConversation[], messages: InboxMessage[]) {
  const threads = new Map<string, Map<string, InboxMessage>>();
  for (const message of messages) {
    const group = threads.get(message.conversationId) ?? new Map<string, InboxMessage>();
    const key =
      message.externalMessageId && message.type !== 'internal_note'
        ? JSON.stringify([message.direction, message.externalMessageId])
        : 'local:' + message.id;
    const old = group.get(key);
    if (!old) group.set(key, message);
    else
      group.set(key, {
        ...old,
        ...message,
        attachment: message.attachment ?? old.attachment,
        text: message.text || old.text,
      });
    threads.set(message.conversationId, group);
  }
  const byThread = new Map<string, InboxMessage[]>();
  for (const [id, rows] of threads)
    byThread.set(
      id,
      [...rows.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    );
  const ordered = uniqueConversationRows(
    conversations.map((c) => ({
      ...c,
      lastMessageAt: byThread.get(c.id)?.at(-1)?.createdAt ?? c.lastMessageAt ?? c.updatedAt,
    })),
  );
  return { byThread, ordered };
}
