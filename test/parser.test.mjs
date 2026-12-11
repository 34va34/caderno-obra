// Testes das regras de captura, com as linhas reais do README/caderno.
import assert from 'node:assert/strict';
import { parseLinha, normalizar, canonicalizarNome } from '../parser.js';

let n = 0;
function ok(cond, msg) { assert.ok(cond, msg); n++; }
function eq(a, b, msg) { assert.equal(a, b, msg); n++; }

// falta curva Ø40 300 -> Preciso, Curva Ø40, 300 un
let r = parseLinha('falta curva Ø40 300');
eq(r.tipo, 'preciso', 'falta = preciso');
eq(r.nome, 'Curva Ø40');
eq(r.qtd, 300);
eq(r.unidade, 'un');
eq(r.estado, 'preciso');

// // herda o nome da linha anterior
r = parseLinha('// Ø32 — 200', { tipo: 'preciso', ultimoNome: 'Curva Ø40' });
eq(r.nome, 'Curva Ø32', '// herda Curva');
eq(r.qtd, 200);
ok(r.repeticao && r.herdado, 'marca repeticao/herdado');

// te com reducoes (modo Preciso forcado pela interface)
r = parseLinha('tê Ø40x32x40 — 100', { tipo: 'preciso' });
eq(r.nome, 'Tê Ø40x32x40');
eq(r.qtd, 100);

// caixas e familia
r = parseLinha('12 caixas abraçadeiras Ø40', { tipo: 'preciso' });
eq(r.familia, 'Abraçadeiras');
eq(r.nome, 'Abraçadeira Ø40');
eq(r.qtd, 12);
eq(r.unidade, 'caixa');

// gasto em metros, familia PPR
r = parseLinha('usei 30 m tubo ppr 25');
eq(r.tipo, 'gasto');
eq(r.familia, 'PPR');
eq(r.qtd, 30);
eq(r.unidade, 'm');

// ferramenta emprestada
r = parseLinha('polifusora emprestada ao Diogo');
eq(r.tipo, 'ferramenta');
eq(r.nome, 'Polifusora');

// tarefa com local inline
r = parseLinha('iniciar tetos piso 1 bloco B');
eq(r.tipo, 'tarefa');
eq(r.local.piso, '1');
eq(r.local.bloco, 'B');
eq(r.estado, 'pendente');

// nota com cotas: do pronto = chao acabado
r = parseLinha('esgoto da cozinha: 45 cm do pronto, 1,90 m da parede da direita');
eq(r.tipo, 'nota');
eq(r.cotas.length, 2, 'duas cotas');
eq(r.cotas[0].valor, 45);
ok(r.cotas[0].referencia.includes('pronto'), 'referencia pronto');
eq(r.cotas[1].valor, 1.9);

// aliases tecnicos -> nome canonico
eq(canonicalizarNome('casq Ø40'), 'Casquilho Ø40');
eq(canonicalizarNome('holefusora'), 'Polifusora');
eq(normalizar('Abraçadeira Ø40'), 'abracadeira ø40');

// linha vazia nao cria registo
eq(parseLinha('   '), null);

console.log(`parser.test.mjs: ${n} verificacoes OK`);
