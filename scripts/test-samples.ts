import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parsePdfData } from '../services/parserService';

type ExpectedValues = {
  cnpj: string;
  receitaResumo: number;
  receitaDetalheTotal: number;
  dasResumo: number;
  dasDetalheTotal: number;
};

const expectedByFile: Record<string, ExpectedValues> = {
  'DECLARACAO-PGDAS-15409255000180 (10-2025).pdf': {
    cnpj: '15409255000180',
    receitaResumo: 175916.28,
    receitaDetalheTotal: 175916.28,
    dasResumo: 21830.0,
    dasDetalheTotal: 21830.0
  },
  'DECLARACAO-PGDAS-26306573000131 (10-2025).pdf': {
    cnpj: '26306573000131',
    receitaResumo: 166874.14,
    receitaDetalheTotal: 166874.14,
    dasResumo: 21436.21,
    dasDetalheTotal: 21436.21
  },
  'DECLARACAO-PGDAS-28682143000140 (10-2025).pdf': {
    cnpj: '28682143000140',
    receitaResumo: 225057.36,
    receitaDetalheTotal: 225057.36,
    dasResumo: 23357.89,
    dasDetalheTotal: 23357.89
  },
  'DECLARACAO-PGDAS-48708906000191 (10-2025).pdf': {
    cnpj: '48708906000191',
    receitaResumo: 410859.37,
    receitaDetalheTotal: 410859.37,
    dasResumo: 53768.37,
    dasDetalheTotal: 53768.37
  },
  'DECLARACAO-PGDAS-50447724000156 (10-2025).pdf': {
    cnpj: '50447724000156',
    receitaResumo: 0.0,
    receitaDetalheTotal: 0.0,
    dasResumo: 0.0,
    dasDetalheTotal: 0.0
  }
};

const stripNonDigits = (value: string) => value.replace(/\D/g, '');

const assertClose = (actual: number, expected: number, label: string) => {
  const diff = Math.abs(actual - expected);
  assert.ok(diff < 0.01, `${label} expected ${expected} got ${actual}`);
};

const sampleDir = process.env.PGDAS_SAMPLE_DIR ?? process.argv[2] ?? 'c:/Users/conta/Downloads/PGDAS 10-2025';

for (const [fileName, expected] of Object.entries(expectedByFile)) {
  const filePath = path.join(sampleDir, fileName);
  const data = new Uint8Array(await fs.readFile(filePath));
  const record = await parsePdfData(data, fileName);

  assert.equal(stripNonDigits(record.cnpj), expected.cnpj, `${fileName} cnpj`);
  assert.ok(record.periodo.includes('10/2025'), `${fileName} periodo ${record.periodo}`);
  assertClose(record.receitaResumo, expected.receitaResumo, `${fileName} receitaResumo`);
  assertClose(record.receitaDetalheTotal, expected.receitaDetalheTotal, `${fileName} receitaDetalheTotal`);
  assertClose(record.dasResumo, expected.dasResumo, `${fileName} dasResumo`);
  assertClose(record.dasDetalheTotal, expected.dasDetalheTotal, `${fileName} dasDetalheTotal`);
  assert.equal(record.statusAudit, 'OK', `${fileName} statusAudit ${record.statusAudit}`);

  console.log(`OK ${fileName}`);
}

console.log('All sample PDFs parsed OK.');
