import assert from 'node:assert/strict';
import test from 'node:test';
import { auditStory, buildAuditCoverage, validateAuditResult } from './story-audit.js';

const chapter = (id, body, status = 'Szkic') => ({ id, title: `Rozdział ${id}`, category: '', body, status });
const project = chapters => ({ name: 'Fabuła', synopsis: '', chapters, characters: [], relations: [] });
const rawFinding = evidence => ({
  title: 'Klucz nie powinien wrócić',
  severity: 'serious',
  reason: 'W dwóch rozdziałach zapisano sprzeczne stany klucza.',
  impact: 'Gracz nie rozumie, kiedy może otworzyć bramę.',
  fix: 'Pokaż odzyskanie klucza przed wejściem.',
  evidence,
});

test('coverage describes each chapter and quotes cannot cross omitted content', () => {
  const chapters = [chapter('a', 'Początek rozdziału. To zdanie jest tylko pośrodku. Zakończenie rozdziału.'), chapter('b', '   ')];
  const manifest = buildAuditCoverage(chapters, 'model', 40);
  assert.deepEqual(manifest.coverage.chapters.map(item => item.status), ['excerpt', 'empty']);
  const audit = validateAuditResult({
    summary: 'Raport testowy.',
    findings: [rawFinding([
      { chapterId: 'a', quote: 'Początek rozdziału.' },
      { chapterId: 'a', quote: 'To zdanie jest tylko pośrodku.' },
      { chapterId: 'a', quote: 'Początek rozdziału. Zakończenie rozdziału.' },
      { chapterId: 'invalid', quote: 'Zmyślony cytat.' },
    ])],
  }, manifest);
  assert.equal(audit.findings[0].confidence, 'possible');
  assert.equal(audit.findings[0].evidenceComplete, false);
  assert.deepEqual(audit.findings[0].evidence, [
    { chapterId: 'a', quote: 'Początek rozdziału.', verified: true },
    { chapterId: 'a', quote: '', verified: false },
    { chapterId: 'a', quote: '', verified: false },
  ]);
});

test('accepts distinct exact quotes from supplied full chapters as grounded', () => {
  const first = 'Gracz oddaje klucz na zawsze.';
  const second = 'Gracz wyciąga ten sam klucz z kieszeni.';
  const manifest = buildAuditCoverage([chapter('a', first), chapter('b', second)], 'model');
  const audit = validateAuditResult({
    summary: 'Sprawdzono dwa rozdziały.',
    findings: [rawFinding([{ chapterId: 'a', quote: first }, { chapterId: 'b', quote: second }])],
  }, manifest);

  assert.equal(audit.coverage.complete, true);
  assert.equal(audit.findings[0].confidence, 'grounded');
  assert.equal(audit.findings[0].evidenceComplete, true);
  assert.ok(audit.findings[0].evidence.every(item => item.verified));
});

test('repeating part of the same quote does not create independent evidence', () => {
  const quote = 'Gracz oddaje klucz na zawsze.';
  const manifest = buildAuditCoverage([chapter('a', quote)], 'model');
  const audit = validateAuditResult({
    summary: 'Raport.',
    findings: [rawFinding([
      { chapterId: 'a', quote },
      { chapterId: 'a', quote: 'oddaje klucz' },
      { chapterId: 'a', quote },
    ])],
  }, manifest);
  assert.equal(audit.findings[0].confidence, 'possible');
  assert.equal(audit.findings[0].evidence.length, 2);
});

test('offline audit catches concrete manuscript signals without contacting a model', async () => {
  const repeated = 'To bardzo długi akapit służący do sprawdzenia powtórzeń między rozdziałami. Bohater opisuje tę samą scenę przy bramie, a towarzysz odpowiada tymi samymi słowami.';
  const result = await auditStory({
    project: project([chapter('a', `[TODO: dopisać skutek.]\n\n${repeated}`), chapter('b', repeated), chapter('c', '', 'Gotowy')]),
    prompt: '',
    transport: () => assert.fail('Kontrola lokalna nie korzysta z sieci.'),
  });
  assert.equal(result.audit.coverage.mode, 'local');
  assert.equal(result.abbreviated, false);
  assert.equal(result.audit.findings.length, 3);
  assert.ok(result.audit.findings.every(finding => finding.severity === 'review'));
  const duplicate = result.audit.findings.find(finding => finding.evidence.length === 2);
  assert.ok(duplicate.evidence.every(item => item.verified));
});

test('uses Structured Outputs and verifies mocked upstream citations end to end', async () => {
  const first = 'Gracz oddaje klucz na zawsze.';
  const second = 'Gracz wyciąga ten sam klucz z kieszeni.';
  const result = await auditStory({
    project: project([chapter('a', first), chapter('b', second)]),
    prompt: 'Sprawdź klucz.',
    key: 'test',
    model: 'test-model',
    transport: async (_, options) => {
      const request = JSON.parse(options.body);
      assert.equal(request.store, false);
      assert.equal(request.text.format.type, 'json_schema');
      assert.equal(request.text.format.strict, true);
      assert.equal(request.text.format.name, 'story_audit');
      const payload = JSON.parse(request.input);
      assert.deepEqual(payload.kontekst.rozdziały.map(({ id, fragmenty }) => ({ id, fragmenty })), [
        { id: 'a', fragmenty: [first] }, { id: 'b', fragmenty: [second] },
      ]);
      return Response.json({ status: 'completed', output: [{ content: [{
        type: 'output_text',
        text: JSON.stringify({ summary: 'Jedna możliwa niespójność.', findings: [
          rawFinding([{ chapterId: 'a', quote: first }, { chapterId: 'b', quote: second }]),
        ] }),
      }] }] });
    },
  });
  assert.equal(result.audit.coverage.mode, 'model');
  assert.equal(result.audit.findings[0].confidence, 'grounded');
  assert.match(result.answer, /Gracz oddaje klucz na zawsze/u);
});

test('malformed structured output falls back to local checks and discloses the failure', async () => {
  const result = await auditStory({
    project: project([chapter('a', '[TODO: dopisać skutek.]')]),
    prompt: '',
    key: 'test',
    model: 'test-model',
    transport: async () => Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: '{niepoprawny' }] }],
    }),
  });
  assert.equal(result.audit.coverage.mode, 'local');
  assert.equal(result.incomplete, true);
  assert.match(result.audit.summary, /Model nie zwrócił/u);
  assert.equal(result.audit.findings[0].evidence[0].verified, true);
});
