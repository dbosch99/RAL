import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS} from '../src/calculator.js';
import {chartData,chartLimit} from '../src/chart.js';

test('Entrambi gli assi, i campioni e la tabella si fermano esattamente al lordo',()=>{
  for(const gross of [0,.01,.04,.5,1,30000,40007.83,85000,85000.01,100000,100000.01,500000,10000000]){
    const data=chartData({...DEFAULTS,gross});
    assert.equal(chartLimit(gross),gross);
    assert.equal(data.limit,gross);
    assert.equal(data.maxY,gross);
    for(const list of [data.ticks,data.tablePoints,data.points.map(p=>p.gross)]){
      assert.equal(list[0],0);
      assert.equal(list.at(-1),gross);
      assert.ok(list.every((n,i)=>!i || n>list[i-1]));
    }
    assert.ok(data.points.length<1000);
  }
});

test('Entrambi i lati delle due soglie sono campionati senza interpolazione fra i regimi',()=>{
  const data=chartData({...DEFAULTS,gross:115000,costs:2500});
  for(const gross of [85000,85000.01,100000,100000.01]){
    const point=data.points.find(p=>p.gross===gross);
    assert.equal(point.regime,gross<=100000?'forfait':'ordinary');
    assert.ok(Number.isFinite(point.freelance));
  }
  assert.ok(data.tablePoints.includes(85000)&&data.tablePoints.includes(100000));
});

test('I costi inattivi non cambiano la curva',()=>{
  const base={...DEFAULTS,gross:85000};
  assert.deepEqual(chartData({...base,costs:1234,fiscalCosts:456}),chartData(base));
});

test('I netti negativi restano nei dati mentre l asse verticale parte da zero',()=>{
  const data=chartData({...DEFAULTS,gross:0});
  assert.ok(data.points.some(p=>p.freelance<0));
  assert.equal(data.ticks[0],0);
});
