import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, calculateProfile, DEFAULTS, incomeTax, monthlyPayroll, roundMoney } from '../src/calculator.js';

test('Vuoto e zero nei contributi deducibili restano distinti',()=>{
  const zero=calculate({...DEFAULTS,deductible:0});
  const blank=calculate({...DEFAULTS,deductible:null});
  assert.equal(zero.freelance.deducted,0);
  assert.equal(blank.freelance.deducted,blank.freelance.contributions);
  assert.equal(zero.freelance.contributions,blank.freelance.contributions);
  assert.ok(blank.freelance.net>zero.freelance.net);
});
test('Aliquota fiscale e riduzione Inarcassa indipendenti',()=>{
  assert.equal(calculate({...DEFAULTS,period:'ordinary',reduction:'reduced'}).freelance.reduced,true);
  assert.equal(calculate({...DEFAULTS,period:'startup',reduction:'full'}).freelance.reduced,false);
  assert.equal(calculate({...DEFAULTS,reduction:'reduced',ageGroup:'35plus'}).freelance.reduced,false);
  assert.equal(calculate({...DEFAULTS,registration:'later'}).freelance.reduced,false);
  assert.equal(calculate({...DEFAULTS,period:'ordinary',registration:'first5'}).freelance.reduced,true);
  assert.equal(calculate({...DEFAULTS,gross:65000,reduction:'reduced'}).freelance.reduced,false);
});
test('Costi e integrativo non vengono sottratti due volte',()=>{
  const a=calculate({gross:90000}),b=calculate({gross:90000,costs:1234});
  assert.equal(a.freelance.taxes,b.freelance.taxes);
  assert.ok(Math.abs(a.freelance.net-b.freelance.net-1234)<1e-7);
  assert.equal(a.freelance.integrative,3600);
  assert.equal(a.freelance.integrativeOwn,0);
  assert.equal(a.freelance.invoice,93600);
});
test('Dati mancanti, non finiti, negativi o fuori campo non producono un netto',()=>{
  for(const patch of [{gross:NaN},{gross:-1},{gross:Infinity},{gross:90000,costs:-1},{gross:90000,costs:NaN},{employeeRate:-1},{employeeRate:101},{deductible:-1},{deductible:NaN},{months:0},{months:11},{period:'altro'},{reduction:'altro'},{ageGroup:'altro'},{registration:'altro'},{employeePensionRate:NaN},{employeePensionRate:101},{integrativeCreditRate:-1},{integrativeCreditRate:Infinity},{employeeCapped:'true'},{gross:100001,fiscalCosts:-1},{gross:100001,fiscalCosts:NaN}])
    assert.equal(calculate({...DEFAULTS,...patch}).valid,false,JSON.stringify(patch));
});

test('Il montante comprende il totale pensionistico e la quota integrativa accreditata',()=>{
  const r=calculate({...DEFAULTS,gross:42000});
  assert.equal(r.employee.inpsAnnual,13884.09);
  assert.equal(r.employee.fundAnnual,4254.60);
  assert.equal(r.employee.pensionAnnual,18138.69);
  assert.equal(r.freelance.pension,2375.1);
  assert.equal(r.freelance.integrativeCredited,840);
  assert.equal(r.freelance.pensionAnnual,3215.1);
  assert.equal(r.pensionDifference,-14923.59);
  const changed=calculate({...DEFAULTS,gross:42000,costs:4000,deductible:null});
  assert.equal(changed.freelance.pensionAnnual,r.freelance.pensionAnnual);
  assert.equal(calculate({...DEFAULTS,gross:42000,reduction:'full'}).freelance.pensionAnnual,5590.2);
  assert.equal(calculate({...DEFAULTS,gross:0}).freelance.pensionAnnual,1070);
});

test('Le aliquote pensionistiche sono regolabili e separate dal netto',()=>{
  const base=calculate({...DEFAULTS,gross:42000});
  const changed=calculate({...DEFAULTS,gross:42000,employeePensionRate:30,integrativeCreditRate:43.75});
  assert.equal(changed.employee.inpsAnnual,12621.9);
  assert.equal(changed.employee.fundAnnual,base.employee.fundAnnual);
  assert.equal(changed.employee.pensionAnnual,16876.5);
  assert.equal(changed.freelance.pensionAnnual,3110.1);
  assert.equal(changed.employee.net,base.employee.net);
  assert.equal(changed.freelance.net,base.freelance.net);
});

test('La RAL iniziale riproduce i tre accrediti annui del profilo elettrico',()=>{
  assert.equal(DEFAULTS.gross,40007.83);
  assert.deepEqual(['2027','2028','steady'].map(scenario=>calculate({scenario}).employee.net),
    [31726.65,28167.47,28035.35]);
});

test('Gli scaglioni cambiano solo nel 2027 sia per il dipendente sia per il professionista ordinario',()=>{
  for(const scenario of ['2027','2028','steady']){
    assert.equal(incomeTax(28000,scenario).grossTax,6440);
    assert.equal(incomeTax(50000,scenario).grossTax,13700);
    assert.equal(incomeTax(55000,scenario).grossTax,scenario==='2027'?15350:15850);
    assert.equal(incomeTax(60000,scenario).grossTax,scenario==='2027'?17500:18000);
    const {employee,freelance}=calculate({scenario,gross:110000,youngRelief:false});
    for(const result of [employee,freelance]){
      assert.equal(result.secondLimit,scenario==='2027'?55000:50000);
      assert.equal(result.grossTax,incomeTax(result.taxable,scenario).grossTax);
    }
  }
});

test('Oltre 85.000 euro si attivano IVA e costi, oltre 100.000 euro anche il regime ordinario',()=>{
  for(const gross of [0,40007.83,85000,85000.01,90000,100000,100000.01]){
    const f=calculate({gross,costs:2000,fiscalCosts:1500}).freelance;
    assert.equal(f.vatApplies,gross>85000);
    assert.equal(f.vat,gross>85000?roundMoney(f.invoice*.22):0);
    assert.equal(f.regime,gross<=100000?'forfait':'ordinary');
    assert.equal(f.costs,gross>85000?2000:0);
    assert.equal(f.fiscalCosts,gross>100000?1500:0);
    if(gross<=100000){
      assert.equal(f.income,gross*.78);
      assert.equal(f.taxes,roundMoney(gross*.78*.05));
    }
  }
  assert.deepEqual(calculate({gross:85000,costs:NaN,fiscalCosts:-1}),calculate({gross:85000}));
  assert.deepEqual(calculate({gross:100000,fiscalCosts:NaN}),calculate({gross:100000}));
});

test('Il massimale IVS limita i contributi anche nel confronto con il regime ordinario',()=>{
  const high=calculate({...DEFAULTS,gross:200000});
  const cap=calculate({...DEFAULTS,gross:122295});
  assert.equal(high.valid,true);
  assert.equal(high.employee.inpsAnnual,40357.35);
  assert.equal(high.employee.ivs,cap.employee.ivs);
  assert.equal(high.employee.extraContributions,cap.employee.extraContributions);
  assert.ok(high.employee.fis>cap.employee.fis);
  assert.ok(high.employee.fundAnnual>cap.employee.fundAnnual);
  assert.equal(roundMoney(high.employee.taxable-cap.employee.taxable),
    roundMoney(200000-122295-(high.employee.contributions-cap.employee.contributions)
      + high.employee.fundExcess-cap.employee.fundExcess));
  assert.ok(Number.isFinite(high.employee.net));
  const uncapped=calculate({...DEFAULTS,gross:200000,employeeCapped:false});
  assert.equal(uncapped.employee.inpsAnnual,66021.12);
  assert.ok(uncapped.employee.contributions>high.employee.contributions);
});

test('Costi deducibili, contributi personali e IVA hanno ruoli distinti nell ordinario',()=>{
  const r=calculate({...DEFAULTS,scenario:'steady',gross:110000,costs:30000,fiscalCosts:18000,deductible:12000,ageGroup:'35plus'}).freelance;
  assert.equal(r.income,92000);
  assert.equal(r.pension,13340);
  assert.equal(r.taxable,80000);
  assert.equal(r.netIrpef,26600);
  assert.equal(r.provinceTax,1134);
  assert.equal(r.taxes,27734);
  assert.equal(r.net,38860.5);
  assert.equal(r.invoice,114400);
  assert.equal(r.vat,25168);
  assert.equal(r.invoiceWithVat,139568);
  const blank=calculate({...DEFAULTS,gross:110000,costs:30000,fiscalCosts:null,deductible:null}).freelance;
  assert.equal(blank.fiscalCosts,30000);
  assert.equal(blank.deducted,blank.contributions);
  const zero=calculate({...DEFAULTS,gross:110000,costs:30000,fiscalCosts:0}).freelance;
  assert.equal(zero.income,110000);
  assert.ok(zero.taxes>blank.taxes);
});

test('Età, prima iscrizione e reddito sono necessari anche con riduzione richiesta manualmente',()=>{
  for(const patch of [{ageGroup:'35plus'},{registration:'later'},{costs:60092.99}])
    assert.equal(calculate({...DEFAULTS,gross:110000,costs:60093,reduction:'reduced',...patch}).freelance.reduced,false);
  assert.equal(calculate({...DEFAULTS,gross:110000,costs:60093}).freelance.reduced,true);
  assert.equal(calculate({...DEFAULTS,gross:110000,costs:60093,period:'ordinary'}).freelance.reduced,true);
});

test('Gli importi elevati restano calcolabili e i massimali limitano soltanto i contributi',()=>{
  for(const gross of [200001,500000,1000000,10000000]){
    const r=calculate({...DEFAULTS,gross});
    assert.equal(r.valid,true);
    assert.equal(r.freelance.pension,21358.5);
    assert.equal(r.freelance.integrativeCredited,3872);
    assert.equal(r.freelance.pensionAnnual,25230.5);
    assert.equal(r.employee.inpsAnnual,40357.35);
    assert.ok(Number.isFinite(r.employee.net)&&Number.isFinite(r.freelance.net));
    assert.ok(Math.abs(r.freelance.net-(gross-r.freelance.contributions-r.freelance.taxes))<1e-6);
  }
});

test('Bilancio del lordo e media mensile su un esempio generico',()=>{
  for(const months of [12,13,14]) {
    const r=calculate({...DEFAULTS,gross:42000,months,costs:1800});
    assert.ok(Math.abs(r.employee.net-(42000-r.employee.contributions-r.employee.taxes+r.employee.benefits))<1e-7);
    assert.equal(r.freelance.costs,0);
    assert.ok(Math.abs(r.freelance.net-(42000-r.freelance.contributions-r.freelance.taxes))<1e-7);
    assert.ok(Math.abs(r.employee.monthly*months-r.employee.net)<1e-7);
    assert.ok(Math.abs(r.freelance.monthly*months-r.freelance.net)<1e-7);
  }
});

test('Tre periodi distinti con addizionale differita e nessun effetto su Inarcassa',()=>{
  const results=['2027','2028','steady'].map(scenario=>calculate({gross:40000,scenario}));
  const [a,b,c]=results.map(r=>r.employee);
  assert.equal(a.fullIncome,35796.48);
  assert.equal(a.exemptIncome,10738.94);
  assert.equal(a.taxable,25057.54);
  assert.equal(a.extraDeduction,525.44);
  assert.equal(a.net,31721.81);
  assert.equal(a.provinceTax,0);
  assert.equal(b.provinceTax,308.21);
  assert.equal(c.provinceTax,440.30);
  assert.equal(b.netIrpef,c.netIrpef);
  assert.equal(roundMoney(b.net-c.net),roundMoney(c.provinceTax-b.provinceTax));
  assert.equal(b.exemptIncome,0);
  assert.equal(c.exemptIncome,0);
  assert.equal(results[0].freelance.net,results[1].freelance.net);
  assert.equal(results[0].freelance.pensionAnnual,results[1].freelance.pensionAnnual);
  assert.deepEqual(results[1].freelance,results[2].freelance);
  assert.equal(calculate({scenario:'2028',gross:40000,youngRelief:false}).employee.net,c.net);
});

test('Il TFR e i contributi aziendali confluiscono nel fondo, solo la quota personale è trattenuta',()=>{
  const e=calculate({gross:40000}).employee;
  const off=calculate({gross:40000,laborfonds:false}).employee;
  assert.equal(e.fundEmployee,483.96);
  assert.equal(e.fundEmployer,819.96);
  assert.equal(e.fundTfr,2764);
  assert.equal(e.fundAnnual,4067.92);
  assert.equal(e.fundSteps,0);
  assert.equal(roundMoney(e.contributions-off.contributions),e.fundEmployee);
  assert.equal(off.fundAnnual,0);
  assert.equal(off.pensionAnnual,e.inpsAnnual);
  assert.equal(e.pensionAnnual,roundMoney(e.inpsAnnual+e.fundAnnual));
  assert.equal(calculate({gross:40000,scenario:'2028'}).employee.fundSteps,283.22);
  const c=calculate({gross:40000,scenario:'steady'}).employee;
  const d=calculate({gross:40000,scenario:'steady',steadySteps:10}).employee;
  assert.equal(c.fundSteps,566.44);
  assert.equal(d.fundSteps,2832.20);
  assert.equal(c.net,d.net);
  assert.equal(calculate({gross:0,scenario:'steady'}).employee.pensionAnnual,0);
  const high=calculate({gross:80000,fundRate:10}).employee;
  assert.equal(high.fundExcess,roundMoney(high.fundEmployee+high.fundEmployer-5300));
});

test('Opzioni fiscali indipendenti, riduzione limitata e imponibile di riferimento invariato',()=>{
  const ordinary=calculate({gross:40000,youngRelief:false}).employee;
  const e=calculate({gross:40000}).employee;
  const waiver=calculate({gross:40000,extraInPayroll:false}).employee;
  const renewal=calculate({gross:40000,renewalRelief:true}).employee;
  assert.equal(ordinary.exemptIncome,0);
  assert.equal(ordinary.workDeduction,e.workDeduction);
  assert.equal(ordinary.extraDeduction,e.extraDeduction);
  assert.equal(e.renewalTax,0);
  assert.equal(roundMoney(e.net-waiver.net),e.extraDeduction);
  assert.equal(waiver.extraDeduction,0);
  assert.equal(renewal.renewalTax,roundMoney(.05*renewal.renewalBase));
  assert.equal(renewal.fullIncome,e.fullIncome);
  assert.ok(renewal.net>e.net);
  assert.equal(calculate({gross:50000}).employee.exemptIncome,12000);
  assert.equal(calculate({gross:50000,scenario:'2028',renewalRelief:true}).employee.renewalTax,0);
  assert.equal(calculate({gross:25000,scenario:'2028'}).employee.provinceTax,0);
});

test('La somma dei dodici accrediti corrisponde al netto annuo senza duplicare 13ª, 14ª e addizionale',()=>{
  for(const scenario of ['2027','2028','steady'])for(const gross of [0,12000,27000,35000,41000.37,67000,150000]){
    for(const renewalRelief of [false,true]){
      const input={gross,scenario,renewalRelief};
      const e=calculate(input).employee, rows=monthlyPayroll(input);
      assert.equal(rows.length,12);
      assert.equal(roundMoney(rows.reduce((s,v)=>s+v.net,0)),e.net);
      assert.equal(roundMoney(rows.reduce((s,v)=>s+v.local,0)),e.provinceTax);
      assert.equal(rows[11].local,0);
      assert.deepEqual(rows.filter(v=>v.extra>0).map(v=>v.month),gross?[6,12]:[]);
      assert.deepEqual(monthlyPayroll({...input,months:14}),rows);
      for(const row of rows)assert.equal(roundMoney(row.ordinary+row.extra),row.net);
    }
  }
});

test('Validazione delle impostazioni dipendente',()=>{
  for(const patch of [{scenario:'2030'},{youngRelief:1},{renewalRelief:'yes'},{extraInPayroll:null},
    {steadySteps:-1},{steadySteps:1.2},{steadySteps:11},{laborfonds:1},{fundRate:1},{fundRate:11},
    {policy:-10},{fundRate:NaN},{policy:NaN}])assert.equal(calculate(patch).valid,false);
});

test('Ogni scheda calcola solo il profilo attivo anche con errori nei campi nascosti',()=>{
  const emp=calculateProfile('employee',{...DEFAULTS,deductible:NaN,ageGroup:'errata'});
  const free=calculateProfile('freelance',{...DEFAULTS,policy:NaN,employerFixed:-1,months:14});
  assert.equal(emp.valid,true);
  assert.equal(free.valid,true);
  assert.equal(emp.result.net,31726.65);
  assert.equal(emp.result.pensionAnnual,17292.46);
  assert.equal(roundMoney(free.result.net),36119.58);
  assert.equal(roundMoney(free.result.pensionAnnual),3062.60);
  assert.equal(free.result.monthly,free.result.net/12);
  assert.equal('fundAnnual' in free.result,false);
  assert.equal('invoice' in emp.result,false);
  assert.equal(calculateProfile('employee',{policy:NaN}).valid,false);
  assert.equal(calculateProfile('freelance',{deductible:NaN}).valid,false);
});

test('Il TFR è incluso una sola volta nella previdenza oppure indicato separatamente',()=>{
  for (const scenario of ['2027','2028','steady']) {
    const active=calculateProfile('employee',{scenario}).result;
    const off=calculateProfile('employee',{scenario,laborfonds:false}).result;
    assert.equal(active.tfrAnnual,2764.54);
    assert.equal(active.fundTfr,active.tfrAnnual);
    assert.equal(active.tfrOutside,0);
    assert.equal(off.tfrAnnual,active.tfrAnnual);
    assert.equal(off.tfrOutside,off.tfrAnnual);
    assert.equal(off.fundTfr,0);
    assert.equal(off.pensionAnnual,off.inpsAnnual);
    assert.equal(roundMoney(active.pensionAnnual-off.pensionAnnual),active.fundAnnual);
    assert.equal(roundMoney(active.contributions-off.contributions),active.fundEmployee);
    assert.equal(roundMoney(off.net+off.taxes+off.contributions-off.benefits),DEFAULTS.gross);
    assert.equal(roundMoney(active.net+active.taxes+active.contributions-active.benefits),DEFAULTS.gross);
  }
  assert.equal(calculateProfile('employee',{gross:0}).result.tfrAnnual,0);
});

test('Le quote aziendali sono parametrizzate senza alterare la trattenuta personale',()=>{
  const base=calculateProfile('employee',{}).result;
  const changed=calculateProfile('employee',{employerRate:2,employerFixed:30}).result;
  assert.equal(base.fundMatch,484.08);
  assert.equal(base.fundFixed,336);
  assert.equal(base.fundEmployee,484.08);
  assert.equal(base.fundAnnual,4068.70);
  assert.equal(changed.fundMatch,800.16);
  assert.equal(changed.fundFixed,420);
  assert.equal(changed.net,base.net);
  assert.equal(changed.fundEmployee,base.fundEmployee);
  assert.equal(roundMoney(changed.fundAnnual-base.fundAnnual),400.08);
  assert.equal(calculateProfile('employee',{employerFixed:500}).result.fundExcess,2668.16);
  for(const patch of [{employerRate:NaN},{employerRate:-1},{employerRate:101},{employerFixed:NaN},{employerFixed:-1},{fundRate:NaN}]){
    assert.equal(calculateProfile('employee',patch).valid,false);
    assert.equal(calculateProfile('employee',{...patch,laborfonds:false}).valid,true);
  }
});

test('La scheda Partita IVA mantiene i minimi a fatturato zero',()=>{
  const {result}=calculateProfile('freelance',{gross:0});
  assert.equal(result.net,-1277.16);
  assert.equal(result.pensionAnnual,1070);
  assert.equal(result.invoiceWithVat,0);
  assert.equal(result.taxes,0);
});

test('Entrambe le schede corrispondono al modello sulle soglie e su tutti i periodi',()=>{
  for(const gross of [0,40007.83,85000,85000.01,100000,100000.01,200000,240000]){
    for(const scenario of ['2027','2028','steady']){
      const input={gross,scenario,costs:1200,fiscalCosts:980,employerFixed:20};
      const pair=calculate(input);
      for(const profile of ['employee','freelance'])
        assert.deepEqual(calculateProfile(profile,input).result,pair[profile]);
    }
  }
});
