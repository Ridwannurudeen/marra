import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import test from 'node:test';
import { digestVectors } from './digest-vectors.mjs';
import { generateUnicodePatterns } from './unicode-patterns.mjs';
import { saveResult } from './common.mjs';
import { accountTag, baseSeed, contracts, hashP, oldTime, readingKinds, readingWire, uidA, US } from './fixtures.mjs';

const rulesUrl = new URL('../firestore.rules', import.meta.url);
const specUrl = new URL('../../docs/SPEC-firestore.md', import.meta.url);
const sha = value => createHash('sha256').update(value).digest('hex').toUpperCase();
const punctuation = ['|', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('Android retirement contract requires separate withdrawals without build assignments', async () => {
  const handoff = await readFile(new URL('../../docs/RULES-REV6-ENGINE-REQUESTS.md', import.meta.url), 'utf8');
  assert.doesNotMatch(handoff, /Android lane must update/);
  const android = handoff.split('Android clients must update')[1];
  assert.ok(android);
  assert.match(android, /one withdrawal of ANY kind per batch/);
  assert.match(android, /sender-enrolment/);
});

function sourceAccessCounter(source) {
  const code=source.replace(/'(?:\\.|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,match=>' '.repeat(match.length));
  const close=(text,start)=>{
    const opening=text[start],closing={'(':')','[':']','{':'}'}[opening];let depth=1,end=start+1;
    while(depth&&end<text.length){if(text[end]===opening)depth++;if(text[end]===closing)depth--;end++;}
    assert.equal(depth,0,'Balanced Rules source');return end-1;
  };
  const definitions=new Map();
  for(const match of code.matchAll(/\bfunction\s+(\w+)\s*\([^)]*\)\s*\{/g)) {
    const start=match.index+match[0].length-1;
    assert.ok(!definitions.has(match[1]));definitions.set(match[1],code.slice(start+1,close(code,start)));
  }
  const topLevel=(text,operator)=>{
    const positions=[];
    for(let i=0;i<text.length;i++) {
      if('([{'.includes(text[i])){i=close(text,i);continue;}
      if(text.startsWith(operator,i)){positions.push(i);i+=operator.length-1;}
    }
    return positions;
  };
  const expression=(input,helper,choices,ancestors)=>{
    let text=input.trim();
    while(text[0]==='('&&close(text,0)===text.length-1)text=text.slice(1,-1).trim();
    const question=topLevel(text,'?')[0];
    if(question!==undefined) {
      let nested=0,colon;
      for(let i=question+1;i<text.length;i++) {
        if('([{'.includes(text[i])){i=close(text,i);continue;}
        if(text[i]==='?')nested++;
        if(text[i]===':'){if(!nested){colon=i;break;}nested--;}
      }
      assert.notEqual(colon,undefined,'Complete Rules ternary');
      const condition=text.slice(0,question),key=helper+':'+condition.replace(/\s+/g,' ').trim(),choice=choices[key];
      const branches=[text.slice(question+1,colon),text.slice(colon+1)];
      return expression(condition,helper,choices,ancestors)+(choice===undefined?Math.max(...branches.map(branch=>expression(branch,helper,choices,ancestors))):expression(branches[choice?0:1],helper,choices,ancestors));
    }
    for(const operator of ['||','&&']) {
      const positions=topLevel(text,operator);
      if(positions.length) {
        const parts=[];let start=0;
        for(const position of positions){parts.push(text.slice(start,position));start=position+operator.length;}parts.push(text.slice(start));
        const selected=choices[helper+':'+operator+':'+parts[0].replace(/\s+/g,' ').trim()];
        if(selected!==undefined){assert.ok(selected<parts.length);return expression(parts[selected],helper,choices,ancestors);}
        const costs=parts.map(part=>expression(part,helper,choices,ancestors));
        return operator==='||'?Math.max(...costs):costs.reduce((sum,cost)=>sum+cost,0);
      }
    }
    let accesses=0;
    for(let i=0;i<text.length;i++) if(text[i]==='(') {
      const end=close(text,i),prefix=text.slice(0,i),call=/(\w+)\s*$/.exec(prefix),name=call?.[1],method=call&&prefix[call.index-1]==='.';
      accesses+=expression(text.slice(i+1,end),helper,choices,ancestors);
      if(!method&&name) {
        if(['get','getAfter','exists','existsAfter'].includes(name))accesses++;
        else if(definitions.has(name))accesses+=expand(name,choices,ancestors);
      }
      i=end;
    }
    return accesses;
  };
  const expand=(name,choices,ancestors=[])=>{
    assert.ok(!ancestors.includes(name),'Rules helper recursion');
    return definitions.get(name).split(';').filter(statement=>statement.trim()).reduce((sum,statement)=>sum+expression(statement.replace(/^\s*(?:let\s+\w+\s*=|return\s+)/,''),name,choices,[...ancestors,name]),0);
  };
  return (marker,choices={})=>{
    const permission=[...source.matchAll(/allow\s+[^;]+?\s+if\s+([^;]*?)\/\* (PAD_[A-Z_]+) \*\//g)].find(match=>match[2]===marker);
    assert.ok(permission,`Existing permission ${marker}`);
    const offset=permission.index+permission[0].indexOf(permission[1]);
    return expression(code.slice(offset,offset+permission[1].length),'permission',choices,[]);
  };
}

test('R6.2 certified verification index pins the LF-normalised production Rules hash',async()=>{
  const [source,index]=await Promise.all([readFile(rulesUrl,'utf8'),readFile(new URL('../evidence/rev62-final-verification.json',import.meta.url),'utf8').then(JSON.parse)]);
  assert.match(index.sourceHash,/^[0-9A-F]{64}$/);
  assert.equal(sha(source.replace(/\r\n?/g,'\n')),index.sourceHash,'Rules changed after certification; re-run verification and update its index');
});

test('R6.2 mutant evidence and derived labels write directly to the superseded archive',async()=>{
  const value={scope:'Evidence routing regression; this artifact does not certify production Rules'};
  for(const suffix of ['', '-coverage', '-quota-classification']) {
    const label='evidence-routing-control'+suffix;
    await saveResult('mutant-'+label,value);
    assert.deepEqual(JSON.parse(await readFile(new URL('../evidence/superseded/mutants/'+label+'.json',import.meta.url),'utf8')),value);
    await assert.rejects(access(new URL('../evidence/'+label+'.json',import.meta.url)),{code:'ENOENT'});
    await assert.rejects(access(new URL('../evidence/mutant-'+label+'.json',import.meta.url)),{code:'ENOENT'});
  }
  await assert.rejects(saveResult('mutant-',value));
  await assert.rejects(saveResult('../evidence-routing-control',value));
});

test('R6.2 source-derived retirement and re-trust accesses retain the single-document and batch limits',async()=>{
  const source=(await readFile(rulesUrl,'utf8')).replace(/\r\n?/g,'\n'),count=sourceAccessCounter(source);
  const retirementChoices={'parentUpdate:count == p.teacherCount':false,'parentUpdate:count == p.teacherCount + 1':false,'trustTransition:after.trusted == true':false};
  const requorumChoices={'parentUpdate:count == p.teacherCount':false,'parentUpdate:count == p.teacherCount + 1':true,'trustTransition:after.trusted == true':true,'validUsage:||:d.action !=':0};
  const profiles={
    retirement:['PAD_PARENT_UPDATE','PAD_TEACHER_WITHDRAW','PAD_RETIRED_CREATE','PAD_RETIREMENT_REQUEST_WRITE'].map(marker=>({marker,accesses:count(marker,retirementChoices)})),
    requorum:['PAD_PARENT_UPDATE','PAD_TEACHER_CREATE','PAD_USAGE_UPDATE','PAD_RETIRED_DELETE'].map(marker=>({marker,accesses:count(marker,requorumChoices)})),
  };
  for(const evaluations of Object.values(profiles)) {
    for(const evaluation of evaluations)assert.ok(evaluation.accesses<=10,JSON.stringify(evaluation));
    assert.ok(evaluations.reduce((sum,evaluation)=>sum+evaluation.accesses,0)<=20,JSON.stringify(evaluations));
  }
  assert.deepEqual(profiles.retirement.map(evaluation=>evaluation.accesses),[4,2,4,2]);
  assert.deepEqual(profiles.requorum.map(evaluation=>evaluation.accesses),[6,6,0,2]);
  const mutant=source.replace('function parentWithdrawal(hash) {','function parentWithdrawal(hash) { let extra = get(/databases/$(database)/documents/settings/security);');
  assert.notEqual(mutant,source);
  assert.equal(sourceAccessCounter(mutant)('PAD_PARENT_UPDATE',retirementChoices),profiles.retirement[0].accesses+1,'An added source access must raise the computed count');
  const report={sourceHash:sha(source),method:'Expand actual permission/helper call graphs; sum conjunctions and eager lets, maximum alternatives, selected count/trust branches for these concrete transitions; no cache discounts',singleDocumentLimit:10,batchLimit:20,retirementsPerBatch:1,selectedBranches:{retirement:retirementChoices,requorum:requorumChoices},profiles:Object.fromEntries(Object.entries(profiles).map(([name,evaluations])=>[name,{evaluations,total:evaluations.reduce((sum,evaluation)=>sum+evaluation.accesses,0)}]))};
  await mkdir(new URL('../evidence/',import.meta.url),{recursive:true});
  await writeFile(new URL('../evidence/rev62-source-access-counts.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
  console.log('RULES_ACCESS_COUNTS',JSON.stringify(report));
});

test('R74 R77: all 397 literal spellings retain the contract UTF-8 bytes in their only definition', async () => {
  const [source, spec] = await Promise.all([readFile(rulesUrl, 'utf8'), readFile(specUrl, 'utf8')]);
  const table = spec.split('| Lowercase | Title-case | UPPER |')[1].split('These exceptions accept')[0];
  const rows = [...table.matchAll(/^\| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \|$/gm)];
  const words = [...new Set(rows.flatMap(row => row.slice(1)))];
  assert.equal(rows.length, 146);
  assert.equal(words.length, 397);
  const alternation = words.concat(punctuation.map(escapeRegex)).join('|');
  const literal = "'" + alternation.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'";
  const definition = source.match(/function closedLiteralAlternation\(names\)\s*\{\s*return ([\s\S]*?);\s*\}/);
  assert.ok(definition, 'One named helper must contain the spelling bytes');
  assert.ok(Buffer.from(definition[1]).subarray(0, Buffer.byteLength(literal)).equals(Buffer.from(literal)));
  assert.equal(source.split(literal).length, 2, 'Static alternation occurs exactly once');
  assert.equal([...source.matchAll(/closedLiteralAlternation\(/g)].length, 3, 'Definition and one call per fallback/practice document');
  assert.equal(words.every(word => word === word.normalize('NFC')), true, 'Normative spellings must also be NFC');
  const maximalNames = ['A', 'B', 'C', 'D'].map(letter => letter.repeat(128));
  const pattern = ' ?((' + alternation + '|' + maximalNames.join('|') + '|' + US + ') )* ?';
  assert.equal(pattern.length, 3255);
  assert.ok(pattern.length <= 4096);
});

test('R58 R61 R62 R83: privileged fixture contracts contain every exact version-A kind row and separator', () => {
  const config = contracts();
  assert.deepEqual(Object.keys(config).sort(), 'version canonicalVersion unicodeVersion lexiconVersion typingVersion promptVersion phrasebookVersion languages modelKey libraryRevision us rs verifiedSenderNames readingKinds'.split(' ').sort());
  assert.deepEqual([config.version, config.canonicalVersion, config.unicodeVersion, config.lexiconVersion, config.typingVersion, config.promptVersion, config.phrasebookVersion, config.libraryRevision], ['contracts-a', 'MARRA-A', 'UNICODE-FIFTEEN-ONE', 'LEXICON-A', 'TYPING-A', 'explain-a', 'PHRASEBOOK-A', 'library-a']);
  assert.deepEqual(config.languages, ['en', 'ha', 'sw', 'hi', 'fr']);
  assert.equal(Buffer.from(config.us).toString('hex'), '1f');
  assert.equal(Buffer.from(config.rs).toString('hex'), '1e');
  const primaries = { debit: ['money-left', 'amount'], credit: ['money-in', 'amount'], failed: ['failed', 'none'], reversal: ['reversal', 'amount'], fee: ['fee-charged', 'fee'], loan_due: ['loan-private', 'none'], token: ['token-private', 'none'] };
  assert.deepEqual(Object.keys(readingKinds).sort(), Object.keys(primaries).sort());
  for (const [kind, [phrase, slot]] of Object.entries(primaries)) {
    const row = readingKinds[kind];
    const privateKind = ['failed', 'loan_due', 'token'].includes(kind);
    const moneyKind = ['debit', 'credit', 'reversal'].includes(kind);
    assert.deepEqual(Object.keys(row).sort(), ['effects', 'feeModes', 'steps', 'wires', 'patterns'].sort());
    assert.deepEqual(row.effects, kind === 'reversal' ? ['none', 'debit', 'credit'] : [privateKind ? 'none' : kind === 'credit' ? 'credit' : 'debit']);
    assert.deepEqual(row.feeModes, { withFee: moneyKind ? ['additional', 'included', 'unknown'] : ['none'], withoutFee: kind === 'fee' ? [] : ['none'] });
    const pairs = [{ phrase, slot }, { phrase: 'party-private', slot: 'counterparty' }];
    if (moneyKind) pairs.push({ phrase: 'fee-charged', slot: 'fee' });
    if (!privateKind) pairs.push({ phrase: 'tariff-note', slot: 'none' }, { phrase: 'balance-private', slot: 'balance' }, { phrase: 'available-private', slot: 'availableBalance' });
    assert.deepEqual(row.steps, pairs);
    assert.deepEqual(row.wires, Object.fromEntries([['none', ''], ...pairs.map(pair => [pair.phrase, pair.phrase + '=' + pair.slot])]));
    assert.deepEqual(Object.keys(row.patterns).sort(), (moneyKind ? ['additional', 'included', 'unknown', 'none'] : ['none']).sort());
    for (const [mode, pattern] of Object.entries(row.patterns)) {
      let expected = phrase + '=' + slot + '(' + US + 'party-private=counterparty)?';
      if (mode === 'additional') expected += US + 'fee-charged=fee';
      if (!privateKind) expected += '(' + US + 'tariff-note=none)?(' + US + 'balance-private=balance)?(' + US + 'available-private=availableBalance)?';
      assert.equal(pattern, expected, kind + '/' + mode);
      assert.ok(pattern.length <= 4096);
    }
  }
  assert.deepEqual(baseSeed()['settings/contracts'].readingKinds, readingKinds);
  assert.deepEqual(baseSeed()['models/fixture-model'], { provider: 'google-ai', modelName: 'fixture-model', modelVersion: 'fixture-v-one', requestedTemperature: 0, temperatureZeroVerified: true, enabled: true, checkedAt: oldTime, gateDigest: sha('model-gate') });
});

test('R18 R19 R32 R63 R65 R73 R75 R83: all 13 exact preimages agree with both contracts', async () => {
  const preimages = Object.fromEntries(digestVectors().map(({id,preimage}) => [id,preimage]));
  assert.equal(Object.keys(preimages).length, 13);
  for (const file of ['SPEC-firestore.md', 'SPEC-template.md']) {
    const spec = await readFile(new URL('../../docs/' + file, import.meta.url), 'utf8');
    for (const [name, value] of Object.entries(preimages)) {
      const row = spec.split('\n').find(line => line.startsWith('| `' + name + '` |') && /^\| `[^`]+` \| \d+ \| `[0-9A-F]{64}` \|/.test(line));
      assert.ok(row, file + ' ' + name);
      const [, length, digest] = row.match(/\| (\d+) \| `([0-9A-F]{64})`/);
      assert.equal(Buffer.byteLength(value), Number(length), name);
      assert.equal(sha(value), digest, name);
      const hexRow = spec.split('\n').find(line => line.startsWith('| `' + name + '` | `') && /^[0-9A-F]+$/.test(line.split('`')[3]));
      assert.equal(Buffer.from(value).toString('hex').toUpperCase(), hexRow.split('`')[3], name + ' wire bytes');
    }
  }
  assert.equal(accountTag(hashP, uidA), sha(preimages['DIGEST-PROPOSER-P-A']));
});

test('R57 R80: client-reachable readings with conforming privileged seeds are bounded below 2048 bytes', () => {
  const maxima = {};
  for (const [kind, row] of Object.entries(readingKinds)) {
    const lengths = [];
    for (const effect of row.effects) for (const feeMode of new Set(Object.values(row.feeModes).flat())) {
      const steps = row.steps.filter((step, index) => index === 0 || step.phrase !== 'fee-charged' || feeMode === 'additional');
      const value = readingWire({ hash: 'A'.repeat(64), typingDigest: 'B'.repeat(64), promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A', modelKey: 'M'.repeat(128), modelVersion: 'V'.repeat(128), kind, effect, feeMode, tariffId: 'T'.repeat(64), tariffPage: '9223372036854775807', steps });
      lengths.push(Buffer.byteLength(value));
    }
    maxima[kind] = Math.max(...lengths);
  }
  assert.equal(Math.max(...Object.values(maxima)), 672);
  assert.ok(Object.values(maxima).every(length => length < 2048));
});

test('R80: production source fits source, helper-depth, argument and runtime-pattern limits', async () => {
  const source = (await readFile(rulesUrl, 'utf8')).replace(/\r\n?/g, '\n');
  const code = source.replace(/'(?:\\.|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  const definitions = [];
  for (const match of code.matchAll(/\bfunction\s+(\w+)\s*\(([^)]*)\)\s*\{/g)) {
    const start = match.index + match[0].length;
    let end = start, depth = 1;
    while (depth && end < code.length) { if (code[end] === '{') depth++; if (code[end] === '}') depth--; end++; }
    assert.equal(depth, 0, match[1]);
    definitions.push({ name: match[1], arguments: match[2].trim() ? match[2].split(',').length : 0, body: code.slice(start, end - 1) });
  }
  assert.ok(definitions.length > 0);
  const byName = new Map(definitions.map(definition => [definition.name, definition]));
  assert.equal(byName.size, definitions.length);
  const callDepth = (definition, ancestors = []) => {
    assert.ok(!ancestors.includes(definition.name), 'Rules helper recursion');
    const names = [...definition.body.matchAll(/\b(\w+)\s*\(/g)].map(match => match[1]).filter(name => byName.has(name));
    return 1 + Math.max(0, ...names.map(name => callDepth(byName.get(name), [...ancestors, definition.name])));
  };
  const metadata = { sourceHash: sha(source), sourceBytes: Buffer.byteLength(source), compiledBytes: null, compiledBytesReason: 'The emulator load/coverage APIs do not expose compiled ruleset byte size; compilation is checked by emulator tests.', helpers: definitions.length, maximumArguments: Math.max(...definitions.map(definition => definition.arguments)), maximumHelperDepth: Math.max(...definitions.map(definition => callDepth(definition))), maximumFallbackPatternUtf16Units: 3255, compiledLimitBytes: 250 * 1024 };
  assert.ok(metadata.sourceBytes <= 256 * 1024);
  assert.ok(metadata.maximumArguments <= 7);
  assert.ok(metadata.maximumHelperDepth <= 20);
  await mkdir(new URL('../evidence/', import.meta.url), { recursive: true });
  await writeFile(new URL('../evidence/source-metadata.json', import.meta.url), JSON.stringify(metadata, null, 2) + '\n');
  console.log('RULES_SOURCE', JSON.stringify(metadata));
});

test('Emulator configuration and dependency pins use only the isolated demo project', async () => {
  const [config, aliases, pkg, lock] = await Promise.all([readFile(new URL('../firebase.json', import.meta.url), 'utf8'), readFile(new URL('../.firebaserc', import.meta.url), 'utf8'), readFile(new URL('../../package.json', import.meta.url), 'utf8'), readFile(new URL('../../package-lock.json', import.meta.url), 'utf8')].map(promise => promise.then(JSON.parse)));
  assert.deepEqual(aliases, { projects: { default: 'demo-marra-rules' }, targets: { '<PROJECT_ID>': { hosting: { reader: ['<READER_SITE_ID>'], unknown: ['<COMPANION_SITE_ID>'] } } } });
  assert.equal(config.firestore.rules, 'firestore.rules');
  assert.deepEqual(config.hosting.map(site => [site.target, site.public]), [['reader', 'hosting-unprepared'], ['unknown', 'hosting-unprepared']]);
  assert.deepEqual(config.emulators.firestore, { host: '127.0.0.1', port: 8088, websocketPort: 9158 });
  assert.equal(pkg.devDependencies['@firebase/rules-unit-testing'], '6.0.0');
  assert.equal(pkg.devDependencies.firebase, '13.4.0');
  assert.equal(lock.packages['node_modules/@firebase/rules-unit-testing'].version, '6.0.0');
  assert.equal(lock.packages['node_modules/firebase'].version, '13.4.0');
  assert.match(pkg.scripts['test:rules'], /npx -y firebase-tools@15\.37\.0 emulators:exec --only firestore --project demo-marra-rules/);
});

test('C15: primary Unicode scalar guards reproduce the pinned 15.1 table without runtime category skew', async () => {
  const [source,generated] = await Promise.all([readFile(rulesUrl,'utf8'),generateUnicodePatterns()]);
  assert.equal(generated.unicodeVersion,'15.1.0');
  assert.equal(generated.forbiddenRangeCount,720);
  const body = source.split('function primaryScalars(value) {')[1].split('\n  }')[0];
  for (const pattern of generated.patterns) {
    assert.ok(pattern.length <= 4096);
    assert.ok(body.includes("!value.matches('"+pattern.replaceAll('\\','\\\\')+"')"));
  }
  assert.equal((body.match(/value\.matches\(/g)??[]).length,3);
});
