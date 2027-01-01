'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadLake() {
  const filename = path.join(process.cwd(), '03_代码', 'src', 'index.html');
  const html = fs.readFileSync(filename, 'utf8');
  const begin = html.indexOf('// LAKE_BEGIN');
  const end = html.indexOf('// LAKE_END', begin);

  assert.notEqual(begin, -1, 'missing // LAKE_BEGIN marker');
  assert.notEqual(end, -1, 'missing // LAKE_END marker');
  assert.ok(end > begin, 'LAKE_END must follow LAKE_BEGIN');

  let source = html.slice(begin + '// LAKE_BEGIN'.length, end);
  const flightStart = source.indexOf('function flight(ctx,p,dir,count){');
  assert.notEqual(flightStart, -1, 'missing flight(ctx,p,dir,count)');

  source = source.replace(
    'function flight(ctx,p,dir,count){',
    'function flight(ctx,p,dir,count){globalThis.__flights.push({p,dir,count});return;'
  );
  source += '\nglobalThis.__QuizLake = QuizLake;\n';

  const flights = [];
  class MockImage {
    constructor() {
      this.complete = true;
      this.naturalWidth = 1920;
      this._src = '';
    }
    set src(value) {
      this._src = String(value).split("?")[0]; this.onload?.();
    }
    get src() {
      return this._src;
    }
  }

  const sandbox = {
    Image: MockImage,
    matchMedia: () => ({ matches: false }),
    __flights: flights,
    console,
    Math,
    Date,
    setTimeout,
    clearTimeout,
  };
  sandbox.globalThis = sandbox;

  vm.runInNewContext(source, sandbox, { filename: 'QuizLake.inline.js' });
  assert.ok(sandbox.__QuizLake, 'inline source must expose QuizLake');
  return { lake: sandbox.__QuizLake, flights };
}

function makeContext() {
  const drawn = [];
  const ctx = {
    drawImage(image) {
      drawn.push(image && image.src);
    },
    save() {},
    restore() {},
  };
  return { ctx, drawn };
}

test('reset, preparation, and season levels use zero-based 12-question cycles', () => {
  const { lake } = loadLake();
  lake.reset();
  lake.prepare(48);

  for (const [index, season] of [1, 2, 3, 0].entries()) {
    assert.equal(lake.level(index * 12), season);
    assert.equal(lake.level(index * 12 + 11), season);
  }
  for (const count of [12, 24]) {
    lake.reset();
    lake.prepare(count);
    assert.equal(lake.level(0), 0);
    assert.equal(lake.level(count - 1), count === 12 ? 0 : 1);
    const {ctx, drawn} = makeContext();
    lake.draw(ctx, 0, 0);
    assert.ok(drawn.at(-1).endsWith('campus-h-0.webp'));
  }
});

test('draw uses one of the lake backgrounds and intro changes scene after 2650ms', () => {
  const { lake } = loadLake();
  lake.reset();
  lake.prepare(48);

  const { ctx, drawn } = makeContext();
  lake.draw(ctx, 0, 0);
  assert.ok(drawn.at(-1).endsWith('campus-h-1.webp'));
  assert.ok(
    drawn.some((src) => /campus-h-[0-3]\.webp$/.test(src)),
    'draw should paint a lake background'
  );
  assert.ok(
    drawn.every((src) => typeof src === 'string' && /campus-h-[0-3]\.webp$/.test(src)),
    'background paths should end in campus-h-0.webp through campus-h-3.webp'
  );

  drawn.length = 0;
  lake.intro(12, 1000);
  lake.draw(ctx, 12, 3649);
  const beforeEnd = drawn.slice();
  drawn.length = 0;
  lake.draw(ctx, 12, 3650);
  const afterEnd = drawn.slice();

  assert.ok(beforeEnd.length > 0, 'intro should still draw during its transition');
  assert.ok(afterEnd.length > 0, 'draw should paint after the transition ends');
  assert.notDeepEqual(afterEnd, beforeEnd, 'the scene should have changed at 2650ms');
});

test('seasonal reveal launches the expected flights; ordinary reveals keep flying', () => {
  const { lake, flights } = loadLake();
  lake.reset();
  lake.prepare(48);

  for (const round of [1, 25]) {
    lake.reveal(round, 1000);
    lake.draw(makeContext().ctx, round, 1000);
    assert.equal(flights.length, 0);
  }
  for (const round of [13, 37]) {
    flights.length = 0;
    lake.reveal(round, 1000);
    const { ctx } = makeContext();
    lake.draw(ctx, round, 1000);
    assert.equal(flights.length, 1, `round ${round} should launch one seasonal flight batch`);
    assert.equal(flights[0].dir,round===13?-1:1);
    assert.equal(Number(flights[0].count), round === 13 ? 4 : 3);
    assert.ok(
      /right|left|[+-]?1/i.test(String(flights[0].dir)),
      'flight direction should be specified'
    );
  }

  flights.length = 0;
  lake.reveal(38, 2000);
  const { ctx } = makeContext();
  lake.draw(ctx, 38, 2000);
  assert.ok(flights.length > 0, 'ordinary question changes should not stop flight');
});

test('each transition draws the old and new landscapes and resets to spring', () => {
  const {lake, flights}=loadLake();
  const {ctx,drawn}=makeContext();
  lake.prepare(48);
  for(const n of [12,24,36]){
    lake.intro(n,0);
    drawn.length=0;
    lake.draw(ctx,n,1525);
    assert.deepEqual(drawn.map(src=>src.split('/').pop()), [n/12, (n/12+1)%4].map(i=>'campus-h-'+i+'.webp'));
    lake.draw(ctx,n,2650);
    assert.ok(drawn.at(-1).endsWith('campus-h-'+((n/12+1)%4)+'.webp'));
  }
  lake.reveal(37,2000);
  lake.reset();
  lake.draw(ctx,0,2100);
  assert.ok(drawn.at(-1).endsWith('campus-h-0.webp'));
  assert.equal(flights.length,0);
});
