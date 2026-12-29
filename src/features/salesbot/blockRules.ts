import { matchPlainSalesbotRule } from '../../core/workspace/crm';
import type { SalesBotBlock, SalesBotBlockConfigValue } from './types';

export function validationMatches(type: string, value: string, block: SalesBotBlock): boolean {
  const literal=matchPlainSalesbotRule(type,String(block.config.value ?? ''),value);
  if (literal !== undefined) return literal;
  if (type === 'number') return value.trim() !== '' && Number.isFinite(Number(value));
  if (type === 'exact_number') return Number(value) === Number(block.config.value);
  if (type === 'range') {
    const number = Number(value);
    return Number.isFinite(number) && number >= Number(block.config.min) && number <= Number(block.config.max);
  }
  if (type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  if (type === 'phone') return value.replace(/\D/g, '').length >= 10;
  if (type === 'exact_text' || type === 'letter') return value.trim().toLocaleLowerCase('pt-BR') === String(block.config.value ?? '').trim().toLocaleLowerCase('pt-BR');
  if (type === 'regex') {
    try { return new RegExp(String(block.config.value ?? '')).test(value); } catch { return false; }
  }
  if (type === 'length') return value.length === Number(block.config.value);
  if (type === 'not_equals') return value.trim() !== String(block.config.value ?? '').trim();
  if (type === 'contains') return value.toLocaleLowerCase('pt-BR').includes(String(block.config.value ?? '').toLocaleLowerCase('pt-BR'));
  if (type === 'not_contains') return !value.toLocaleLowerCase('pt-BR').includes(String(block.config.value ?? '').toLocaleLowerCase('pt-BR'));
  return false;
}

export function conditionExpression(rule: Record<string, SalesBotBlockConfigValue>): string {
  const field = String(rule.field ?? 'message');
  const operator = String(rule.operator ?? 'contains');
  const value = String(rule.value ?? '');
  let path = field;
  if (field === 'leadSource') path = 'source';
  if (field === 'leadTag') path = 'tagIds';
  if (field === 'currentStage') path = 'stageId';
  if (field === 'customField') path = `customFields.${String(rule.customFieldId ?? '')}`;
  if (operator === 'exists') return `exists ${path}`;
  if (operator === 'not_contains') return `${path} contains ${JSON.stringify(value)}`;
  return `${path} ${operator} ${JSON.stringify(value)}`;
}
