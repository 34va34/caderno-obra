// Smoke test sem DOM: fluxo de dados ponta a ponta
// (semear Lavandeira -> capturar -> preciso -> encomenda -> exportar/importar).
import assert from 'node:assert/strict';
// localStorage minimo para correr em Node (a app usa o do browser)
const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k)
};

import * as store from '../store.js';
import { parseLinha } from '../parser.js';
import { textoEncomenda, hojeISO } from '../format.js';

let n = 0;
function ok(cond, msg) { assert.ok(cond, msg); n++; }
function eq(a, b, msg) { assert.equal(a, b, msg); n++; }

// --- locais reais da Lavandeira: 24, sem combinacoes inexistentes
const db = store.semearLavandeira();
const obra = db.obras[0];
eq(obra.locais.length, 24, '24 locais (12 por lote)');
ok(!obra.locais.some((l) => l.bloco === 'B' && l.piso === '-1'), 'sem Bloco B no piso -1');
ok(!obra.locais.some((l) => l.bloco === 'A' && l.piso === '6'), 'sem Bloco A no piso 6');
ok(obra.locais.some((l) => l.lote === '1A' && l.bloco === 'A' && l.piso === '-1'), 'piso -1 Bloco A existe');
ok(obra.locais.some((l) => l.lote === '3A' && l.bloco === 'B' && l.piso === '6'), 'piso 6 Bloco B existe');
const { local } = store.ativo(db);
ok(local, 'local ativo definido');

// --- capturar uma linha de material em falta
const p = parseLinha('falta curva Ø40 300', { tipo: 'preciso', ...store.contextoCaptura(db, obra.id) });
const reg = store.addRegisto(db, {
  obraId: obra.id, localId: local.id, data: hojeISO(),
  tipo: p.tipo, familia: p.familia, nome: p.nome, qtd: p.qtd,
  unidade: p.unidade, estado: p.estado, texto: p.texto
});
ok(reg && reg.id, 'registo criado');
eq(store.registosPreciso(db, obra.id).length, 1, 'aparece no Preciso');
eq(store.registosDoDia(db, hojeISO(), obra.id).length, 1, 'aparece no dia');

// --- encomenda: texto para WhatsApp e marcacao de entrada
const texto = textoEncomenda({ obra: obra.nome, local, data: hojeISO(), itens: [reg] });
ok(texto.includes('Curva Ø40'), 'texto da encomenda tem o item');
ok(texto.includes('300'), 'texto da encomenda tem a quantidade');
const enc = store.criarEncomenda(db, { obraId: obra.id, localId: local.id, data: hojeISO(), itens: [reg], texto });
ok(enc && enc.id, 'encomenda criada');
store.marcarEntrada(db, enc.id);
const depois = store.registosPreciso(db, obra.id);
ok(!depois.some((r) => r.id === reg.id && r.estado === 'preciso'), 'item sai do Preciso apos entrada');

// --- backup: exportar e reimportar sem perder dados
const json = store.exportarJSON(db);
const db2 = store.importarJSON(json);
eq(db2.obras.length, 1, 'import mantem a obra');
eq(db2.obras[0].locais.length, 24, 'import mantem os locais');
ok(db2.registos.length >= 1, 'import mantem registos');

console.log(`app.smoke.mjs: ${n} verificacoes OK`);

// --- migracao de locais antigos: remove vazios, preserva os com dados
{
  const antigo = store.semearLavandeira();
  const obraAntiga = antigo.obras[0];
  // recria os locais inexistentes como nas instalacoes antigas
  const falsoVazio = { id: 'falso-vazio', lote: '1A', bloco: 'B', piso: '-1' };
  const falsoComDados = { id: 'falso-com-dados', lote: '1A', bloco: 'A', piso: '6' };
  obraAntiga.locais.push(falsoVazio, falsoComDados);
  antigo.registos.push({ id: 'reg-antigo', obraId: obraAntiga.id, localId: 'falso-com-dados', nome: 'Curva Ø40' });
  const totalAntes = antigo.registos.length;
  ok(store.migrarLocaisLavandeira(antigo), 'migracao mexeu');
  ok(!obraAntiga.locais.some((l) => l.id === 'falso-vazio'), 'local inexistente vazio removido');
  ok(obraAntiga.locais.some((l) => l.id === 'falso-com-dados'), 'local com registos preservado');
  eq(antigo.registos.length, totalAntes, 'nenhum registo perdido');
  ok(!store.migrarLocaisLavandeira(antigo), 'migracao idempotente');
}
console.log('migracao de locais: OK');
