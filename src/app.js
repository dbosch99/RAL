import { DEFAULTS, PARAMETERS, calculate, monthlyPayroll, calculateEmployee, calculateFreelance } from './calculator.js?v=previdenza-1';

import { chartData, chartLimit } from './chart.js?v=previdenza-1';

const $ = id => document.getElementById(id);
const euros = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numbers = new Intl.NumberFormat('it-IT', { useGrouping: 'always', maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 2 });
const money = n => Number.isFinite(n) ? euros.format(Math.abs(n) < .000001 ? 0 : n) : '—';
const storageKey = 'ral-simulation-v1';
let lastResult, lastInput;

// I campi monetari usano la notazione italiana: punto migliaia, virgola decimale.
export function parseItalian(value, optional = false) {
  const raw = value.trim();
  if (!raw) return optional ? null : NaN;
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(raw)) return NaN;
  return Number(raw.replaceAll('.', '').replace(',', '.'));
}

const numericKeys = ['gross','employeeRate','costs','deductible','employeePensionRate','integrativeCreditRate','fiscalCosts','fundRate','policy'];
const checkKeys = ['employeeCapped','youngRelief','renewalRelief','extraInPayroll','laborfonds'];
const choices = ['period','reduction','months','ageGroup','registration','steadySteps'];
const periodNames = {'2027':'2027','2028':'2028',steady:'A regime'};
const monthNames = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
for(let i=0;i<=10;i++) $('steadySteps').add(new Option(String(i),String(i)));

function readInput() {
  const input={scenario:$('calculator').elements.scenario.value};
  for(const key of numericKeys) input[key]=parseItalian($(key).value,key==='deductible'||key==='fiscalCosts');
  for(const key of choices) input[key]=key==='months'||key==='steadySteps'?Number($(key).value):$(key).value;
  for(const key of checkKeys) input[key]=$(key).checked;
  return input;
}

function setInputs(input) {
  for (const key of numericKeys) $(key).value = input[key] === null ? '' : numbers.format(input[key]);
  for (const key of choices) $(key).value = String(input[key]);
  for (const key of checkKeys) $(key).checked = input[key];
  $('calculator').elements.scenario.value=input.scenario;
  syncGrossRange(input);
}

function showScenario(input) {
  const steady=input.scenario==='steady';
  $('special-year').hidden=steady;
  $('fund-options').hidden=!input.laborfonds;
  $('steps-field').hidden=!steady;
  $('scenario-description').textContent=({
    '2027':input.youngRelief?'Ipotesi under 30 sul reddito 2027. Nessun saldo provinciale dal 2026.':'IRPEF senza riduzione under 30. Nessun saldo provinciale dal 2026.',
    '2028':'IRPEF ordinaria. Il saldo provinciale dipende dalle opzioni scelte per il 2027.',
    steady:'IRPEF ordinaria e saldo su un anno precedente senza agevolazioni temporanee.'
  })[input.scenario];
  const period=periodNames[input.scenario];
  $('period-heading').textContent='REDDITI / DIPENDENTE · '+period.toUpperCase();
  $('employee-tag').textContent= input.scenario==='2027' && input.youngRelief ? '2027 · Under 30' : 'IRPEF · '+period;
  $('location-year').textContent='Dipendente · '+period+' / Inarcassa · 2026';
  $('payroll-period').textContent='DIPENDENTE / '+period.toUpperCase();
}

function renderComposition(id, values) {
  const container = $(id); container.replaceChildren();
  const total = values.reduce((sum, [,value]) => sum + Math.max(0, value), 0);
  if (!total) return;
  for (const [key, value] of values) {
    const part = document.createElement('span');
    part.className = key; part.style.width = `${Math.max(0, value) / total * 100}%`;
    container.append(part);
  }
}

function detailRows(id, rows) {
  const target = $(id); target.replaceChildren();
  for (const [label, value] of rows) {
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; dd.textContent = typeof value === 'number' ? money(value) : value;
    row.append(dt, dd); target.append(row);
  }
}

function tableRows(targetId, rows) {
  const target = $(targetId); target.replaceChildren();
  for (const { label, employee, freelance, className = '' } of rows) {
    const row = document.createElement('tr'); row.className = className;
    const heading = document.createElement('th'); heading.scope = 'row'; heading.textContent = label;
    row.append(heading);
    for (const value of [employee, freelance]) {
      const cell = document.createElement('td');
      cell.textContent = typeof value === 'number' ? money(value) : value;
      row.append(cell);
    }
    target.append(row);
  }
}

const axisNumber = value => Math.abs(value)>=1000000 ? `${numbers.format(value/1000000)} M` : Math.abs(value)>=1000 ? `${numbers.format(value/1000)}k` : numbers.format(value);

function drawChart(input,result) {
  const W=Math.min(800,Math.max(420,$('chart').clientWidth)),H=320,L=76,R=24,T=36,B=62;
  const data=chartData(input),{limit,maxY,points}=data;
  const x=n=>L+(n/limit)*(W-L-R),y=n=>T+(1-n/maxY)*(H-T-B);
  let markup=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="plot-title plot-desc"><title id="plot-title">Netto annuo in funzione del lordo annuo</title><desc id="plot-desc">Asse orizzontale: lordo annuo in euro, da zero a ${numbers.format(limit)}. Asse verticale: netto annuo in euro, da zero. Oltre 85.000 euro la partita IVA passa all'ordinario.</desc><defs><clipPath id="plot-clip"><rect x="${L}" y="${T}" width="${W-L-R}" height="${H-T-B}"/></clipPath></defs>`;
  for(let i=0;i<=5;i++){
    const value=maxY*(i/5);
    markup+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${y(value)}" y2="${y(value)}"/><text class="grid-label" text-anchor="end" x="${L-9}" y="${y(value)+3}">${axisNumber(value)}</text>`;
  }
  markup+=`<line class="axis" x1="${L}" x2="${W-R}" y1="${y(0)}" y2="${y(0)}"/>`;
  for(const value of data.ticks)markup+=`<text class="grid-label" text-anchor="middle" x="${x(value)}" y="${H-B+20}">${axisNumber(value)}</text>`;
  markup+=`<text class="axis-title" text-anchor="middle" x="${(L+W-R)/2}" y="${H-12}">Lordo annuo (€)</text><text class="axis-title" text-anchor="middle" transform="translate(15 ${(T+H-B)/2}) rotate(-90)">Netto annuo (€)</text>`;
  markup+='<g clip-path="url(#plot-clip)">';
  const path=(key,group)=>{
    let drawing='',started=false;
    for(const point of group){
      if(!Number.isFinite(point[key])){started=false;continue;}
      drawing+=`${started?'L':'M'}${x(point.gross).toFixed(2)},${y(point[key]).toFixed(2)} `;started=true;
    }
    return `<path class="${key}-line" d="${drawing}"/>`;
  };
  markup+=path('employee',points);
  // Le due curve fiscali restano separate al cambio di regime, senza interpolare il salto.
  markup+=path('freelance',points.filter(p=>p.regime==='forfait'))+path('freelance',points.filter(p=>p.regime==='ordinary'));
  markup+='</g>';
  if(PARAMETERS.forfaitLimit<limit){
    const boundary=x(PARAMETERS.forfaitLimit);
    markup+=`<line class="regime-boundary" x1="${boundary}" x2="${boundary}" y1="${T}" y2="${H-B}"/><text class="regime-label" text-anchor="middle" x="${Math.max(L+50,Math.min(W-R-50,boundary))}" y="${T-12}">85k · ordinario</text>`;
  }
  const sx=x(input.gross),lx=Math.max(L+61,Math.min(W-R-61,sx));
  markup+=`<line class="selection" x1="${sx}" x2="${sx}" y1="${T}" y2="${H-B}"/><text class="selection-label" text-anchor="middle" x="${lx}" y="${T-24}">${axisNumber(input.gross)} € lordi</text>`;
  for(const [key,color] of [['employee','#597da3'],['freelance','#21765b']]){
    const value=result[key].net;
    if(Number.isFinite(value)&&value>=0)markup+=`<circle cx="${sx}" cy="${y(value)}" r="4" fill="${color}" stroke="#fff" stroke-width="2"/>`;
  }
  $('chart').innerHTML=markup+'</svg>';
  $('chart-subtitle').textContent=`Da 0 a ${money(limit)}: ${input.gross>0?'cinque volte il lordo inserito':'intervallo iniziale con lordo zero'}.`;
  tableRows('chart-table-body',data.tablePoints.map(gross=>({label:money(gross),employee:calculateEmployee({...input,gross}).net,
    freelance:calculateFreelance({...input,fiscalCosts:Number.isFinite(input.fiscalCosts)?input.fiscalCosts:null,gross}).net,className:gross===input.gross?'total':''})));
}

function renderPayroll(input,e) {
  const rows=monthlyPayroll(input,e);
  const max=Math.max(1,...rows.map(row=>row.net));
  const bars=$('payroll-bars');
  const wholeEuros=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0,useGrouping:'always'});
  bars.replaceChildren();
  $('payroll-rows').replaceChildren();
  $('payroll-total').replaceChildren();
  function addRow(target,labels){
    const row=document.createElement('tr');
    labels.forEach((value,i)=>{
      const cell=document.createElement(i?'td':'th');
      if(!i)cell.scope='row';
      cell.textContent=value;
      row.append(cell);
    });
    $(target).append(row);
    return row;
  }
  for(const {month,ordinary,extra,local,net} of rows){
    const name=monthNames[month-1];
    const label=month===6?'14ª':month===12?'13ª':'';
    const item=document.createElement('div');
    item.className='pay-column';
    item.title=name+' · '+money(net);
    const top=document.createElement('strong'),track=document.createElement('div'),caption=document.createElement('span');
    top.textContent=wholeEuros.format(net);
    track.className='pay-track';
    for (const amount of [ordinary,extra]){
      const fill=document.createElement('i');
      fill.style.height=Math.max(0,100*amount/max)+'%';
      track.append(fill);
    }
    caption.textContent=name.slice(0,3)+(label?' · '+label:'');
    item.append(top,track,caption);
    bars.append(item);
    const row=addRow('payroll-rows',[name,local?money(-local):'—',money(ordinary),label?label+' · '+money(extra):'—',money(net)]);
    if(label)row.className='pay-extra';
  }
  const totalExtra=rows.reduce((sum,row)=>sum+row.extra,0);
  addRow('payroll-total',['Anno',money(-e.provinceTax),money(e.net-totalExtra),money(totalExtra),money(e.net)]);
  const balance=input.scenario==='2027'?'Nessun saldo provinciale dal 2026.':
    'Saldo provinciale '+(input.scenario==='2028'?'del 2027':"dell'anno precedente")+' di '+money(e.provinceTax)+' già incluso da gennaio a novembre.';
  $('payroll-note').textContent='Importi in euro arrotondati nel grafico. '+balance+' Gli accrediti possono variare con il conguaglio.';
}

function render(input,result) {
  const e=result.employee,f=result.freelance,ordinary=f.regime==='ordinary';
  for(const [key,value] of Object.entries({
    'pension-inps':e.inpsAnnual,'pension-fund':e.fundAnnual,'pension-inarcassa':f.pensionAnnual,
    'employee-net':e.net,'employee-monthly':e.monthly,'employee-contributions':e.contributions,
    'employee-taxes':e.taxes,'employee-benefits':e.benefits,'employee-pension':e.pensionAnnual,
    'freelance-net':f.net,'freelance-monthly':f.monthly,'freelance-contributions':f.contributions,
    'freelance-taxes':f.taxes,'freelance-costs':f.costs,'freelance-pension':f.pensionAnnual,
  }))$(key).textContent=money(value);
  $('fund-detail').hidden=!input.laborfonds;
  detailRows('fund-breakdown',[
    ['A tuo carico',e.fundEmployee],['Quota aziendale percentuale',e.fundMatch],
    ['Quota fissa aziendale',e.fundFixed],['Scatti BSS ('+e.steps+')',e.fundSteps],['TFR conferito',e.fundTfr],
  ]);
  detailRows('inarcassa-breakdown',[['Soggettivo',f.pension],['Integrativo accreditato',f.integrativeCredited]]);
  renderPayroll(input,e);
  $('employee-net').classList.toggle('negative',e.net<0);
  $('freelance-net').classList.toggle('negative',f.net<0);
  $('fiscal-costs-field').hidden=!ordinary;
  $('period').disabled=ordinary;
  $('period-help').textContent=ordinary?'Nel regime ordinario si applica l\'IRPEF, indipendentemente dagli anni di attività.':'Il 5% richiede i requisiti di nuova attività. Oltre 85.000 € si applica il regime ordinario.';
  $('tax-tag').textContent=ordinary?'Ordinario · IRPEF':`Forfettario ${percent.format(f.taxRate)}`;
  $('freelance-tax-label').textContent=ordinary?'IRPEF e addizionali':'Imposta sostitutiva';
  document.querySelectorAll('.monthly-description').forEach(node=>node.textContent=`/ mese su ${input.months} mensilità`);
  const description=(value,equal)=>Math.abs(value)<.005?equal:value>0?'In più con la partita IVA':'In più da dipendente';
  $('difference').textContent=money(Math.abs(result.difference));
  $('difference-description').textContent=description(result.difference,'Netti annui equivalenti');
  $('monthly-difference').textContent=money(Math.abs(result.difference)/input.months);
  $('pension-difference').textContent=money(Math.abs(result.pensionDifference));
  $('pension-difference-description').textContent=description(result.pensionDifference,'Contributi pensionistici equivalenti');
  $('active-reduction').textContent=`Inarcassa ${f.reduced?'ridotta':'intera'} · soggettivo ${percent.format(f.pensionRate)}`;
  $('active-deduction').textContent=`Contributi dedotti: ${money(f.deducted)}${ordinary?` · costi dedotti: ${money(f.fiscalCosts)}`:''}`;
  $('active-invoice').textContent=ordinary?`Totale fatture con 4% e IVA: ${money(f.invoiceWithVat)}`:`Totale fatturato con il 4%: ${money(f.invoice)}`;
  renderComposition('employee-composition',[['net',e.net],['contributions',e.contributions],['taxes',e.taxes]]);
  renderComposition('freelance-composition',[['net',f.net],['contributions',f.contributions],['taxes',f.taxes],['costs',f.costs]]);
  tableRows('breakdown-body',[
    {label:'RAL / compensi professionali',employee:e.gross,freelance:input.gross},
    {label:'Integrativo aggiunto in fattura',employee:'—',freelance:f.integrative,className:'secondary-row'},
    {label:'Contributi a tuo carico',employee:-e.contributions,freelance:-f.contributions},
    {label:'Imposte nette',employee:-e.taxes,freelance:-f.taxes},
    {label:'Benefici fiscali aggiunti',employee:e.benefits,freelance:'—'},
    {label:'Costi professionali effettivi',employee:'—',freelance:-f.costs},
    {label:'Netto annuo',employee:e.net,freelance:f.net,className:'total'},
    {label:`Netto medio su ${input.months} mensilità`,employee:e.monthly,freelance:f.monthly},
    {label:'INPS / Inarcassa',employee:e.inpsAnnual,freelance:f.pensionAnnual,className:'secondary-row'},
    {label:'Laborfonds con TFR',employee:e.fundAnnual,freelance:'—',className:'secondary-row'},
    {label:'Versamenti previdenziali annui',employee:e.pensionAnnual,freelance:f.pensionAnnual,className:'pension-total'},
  ]);
  detailRows('employee-detail',[
    ['Lordo mensile e tredicesima',e.monthlyGross],['Quattordicesima lorda',e.juneGross],
    ['Polizze figurative imponibili',e.policyAnnual],['INPS a tuo carico',e.ivs],['Contributo aggiuntivo 1%',e.extraContributions],
    ['Fondo di integrazione salariale',e.fis],['Laborfonds a tuo carico',e.fundEmployee],
    ['Totale contributi a tuo carico',e.contributions],['Eccedenza fondo non deducibile',e.fundExcess],
    ['Reddito prima delle agevolazioni',e.fullIncome],['Imponibile rinnovi al 5%',e.renewalBase],
    ['Imposta sui rinnovi',e.renewalTax],['Reddito per le detrazioni',e.referenceIncome],['Quota esente under 30',e.exemptIncome],
    ['Imponibile fiscale',e.taxable],['IRPEF: primo scaglione 23%',e.bracket1],['IRPEF: secondo scaglione 33%',e.bracket2],
    ['IRPEF: terzo scaglione 43%',e.bracket3],['IRPEF lorda',e.grossTax],['Detrazione lavoro dipendente',e.workDeduction],
    ['Ulteriore detrazione in busta',e.extraDeduction],
    ...(!input.extraInPayroll?[['Detrazione teorica non applicata',e.extraEntitlement]]:[]),['IRPEF netta',e.netIrpef],['Somma esente fino a 20.000 €',e.exemptBenefit],
    ['Trattamento integrativo',e.integrativeBenefit],['Saldo provinciale trattenuto',e.provinceTax],['Addizionale comunale',e.municipalityTax],
    ['Totale imposte',e.taxes],['Imponibile pensionabile stimato',e.pensionBase],['Aliquota pensionistica complessiva',percent.format(e.pensionRate)],
    ['INPS complessivo',e.inpsAnnual],['Laborfonds personale',e.fundEmployee],
    ['Laborfonds azienda con scatti',e.fundEmployer],['TFR conferito',e.fundTfr],['Totale Laborfonds',e.fundAnnual],
    ['Totale previdenza',e.pensionAnnual],
  ]);
  detailRows('freelance-detail',[
    ['Regime fiscale',ordinary?'Ordinario':'Forfettario'],['Costi fiscalmente dedotti',f.fiscalCosts],
    [ordinary?'Reddito professionale prima dei contributi':'Reddito forfettario, 78% dei compensi',f.income],
    ['Regime contributivo',f.reduced?'Ridotto':'Intero'],['Aliquota soggettivo',percent.format(f.pensionRate)],
    ['Imponibile soggettivo, con massimale',f.pensionBase],['Minimo soggettivo',f.pensionMinimum],['Soggettivo dovuto',f.pension],
    ['Integrativo addebitato, 4%',f.integrative],['Minimo integrativo',f.integrativeMinimum],['Integrativo totale da riversare',f.integrativeDue],
    ['Integrativo rimasto a tuo carico',f.integrativeOwn],['Maternità/paternità, provvisoria',f.maternity],
    ['Contributi complessivi a tuo carico',f.contributions],['Contributi dedotti fiscalmente',f.deducted],['Imponibile fiscale',f.taxable],
    ...(ordinary?[
      ['IRPEF: primo scaglione 23%',f.bracket1],['IRPEF: secondo scaglione 33%',f.bracket2],['IRPEF: terzo scaglione 43%',f.bracket3],
      ['IRPEF lorda',f.grossTax],['Detrazione lavoro autonomo',f.workDeduction],['IRPEF netta',f.netIrpef],
      ['Addizionale provinciale',f.provinceTax],['Addizionale comunale',f.municipalityTax],['IVA in fattura, esclusa dal netto',f.vat],
    ]:[['Aliquota imposta sostitutiva',percent.format(f.taxRate)],['Imposta sostitutiva',f.substituteTax]]),
    ['Totale imposte sul reddito',f.taxes],['Costi effettivi',f.costs],['Quota integrativo destinata al montante',f.integrativeCredited],
    ['Contributi pensionistici annui stimati',f.pensionAnnual],
  ]);
  const warnings=[];
  if(input.costs===0)warnings.push('Costi professionali a zero: il netto della partita IVA è prima delle spese della professione.');
  if(f.net<0)warnings.push('Il netto della partita IVA è negativo: contributi minimi, imposte e costi superano i compensi. Il valore resta indicato anche se il grafico parte da zero.');
  if(input.reduction==='reduced'&&!f.reduced)warnings.push('Riduzione Inarcassa non applicata: servono meno di 35 anni, primi cinque anni solari di iscrizione e reddito professionale entro 49.907 €.');
  if(f.youngEligible&&input.reduction!=='full'&&!f.reduced)warnings.push('Inarcassa intera: il reddito professionale supera il limite di 49.907 € per la riduzione giovani.');
  if(input.deductible!==null&&input.deductible>Math.max(0,f.income))warnings.push('I contributi dedotti superano il reddito professionale: l\'imponibile fiscale è azzerato. Verifica i versamenti inseriti.');
  if(input.employeeCapped&&input.gross>PARAMETERS.employeeCeiling)warnings.push('Massimale INPS applicato: base IVS e pensionabile limitata a 122.295 €. Il FIS è calcolato a parte.');
  $('warnings').replaceChildren(...warnings.map(message=>{const node=document.createElement('p');node.className='notice';node.textContent=message;return node;}));
  drawChart(input,result);
}

function syncGrossRange(input) {
  const range=$('gross-range');
  range.max='200000';
  range.value=String(input.gross);
  $('range-maximum').textContent=money(Number(range.max));
}

function update() {
  const input = readInput();
  showScenario(input);
  if(!input.laborfonds && !(input.fundRate>=1.21 && input.fundRate<=10)){
    input.fundRate=DEFAULTS.fundRate;
    $('fundRate').value=numbers.format(input.fundRate);
  }
  const result = calculate(input);
  for (const key of numericKeys) {
    const message = result.valid ? undefined : result.errors[key];
    $(key).setAttribute('aria-invalid',String(Boolean(message)));
    $(`error-${key}`).hidden = !message;
    $(`error-${key}`).textContent = message || '';
  }
  $('invalid-notice').hidden = result.valid;
  $('results').hidden = !result.valid;
  $('export').disabled = !result.valid;
  if (!result.valid) { lastResult = null; return; }
  syncGrossRange(input);
  lastInput = input; lastResult = result;
  render(input,result);
  try { localStorage.setItem(storageKey,JSON.stringify(input)); }
  catch { $('save-status').textContent = 'Salvataggio locale non disponibile. I calcoli restano utilizzabili.'; }
}

function exportSummary() {
  if(!lastResult)return;
  const i=lastInput,e=lastResult.employee,f=lastResult.freelance,ordinary=f.regime==='ordinary';
  const numeric=n=>Number.isFinite(n)?n.toFixed(2).replace('.',','):'';
  const rows=[
    ['RAL - confronto annuo','Dipendente · '+periodNames[i.scenario],'Partita IVA Inarcassa · 2026'],
    ['Regime fiscale','IRPEF',ordinary?'Ordinario IRPEF':`Forfettario ${percent.format(f.taxRate)}`],
    ['RAL / compensi prima del 4%',numeric(e.gross),numeric(i.gross)],
    ['Integrativo in fattura','0,00',numeric(f.integrative)],['IVA in fattura, esclusa dal netto','0,00',numeric(f.vat)],
    ['Contributi a tuo carico',numeric(e.contributions),numeric(f.contributions)],['Imposte nette',numeric(e.taxes),numeric(f.taxes)],
    ['Benefici fiscali aggiunti',numeric(e.benefits),'0,00'],['Costi effettivi','0,00',numeric(f.costs)],
    ['Costi fiscalmente dedotti','0,00',numeric(f.fiscalCosts)],['Netto annuo',numeric(e.net),numeric(f.net)],
    [`Media su ${i.months} mensilità`,numeric(e.monthly),numeric(f.monthly)],
    ['Versamenti previdenziali totali',numeric(e.pensionAnnual),numeric(f.pensionAnnual)],
    ['INPS / Inarcassa',numeric(e.inpsAnnual),numeric(f.pensionAnnual)],
    ['Laborfonds',numeric(e.fundAnnual)],['Quota personale',numeric(e.fundEmployee)],
    ['Azienda senza scatti',numeric(e.fundMatch+e.fundFixed)],['Scatti BSS',numeric(e.fundSteps)],['TFR al fondo',numeric(e.fundTfr)],
    ['IVS con contributo aggiuntivo',numeric(e.ivs+e.extraContributions)],['FIS',numeric(e.fis)],
    ['Quota esente under 30',numeric(e.exemptIncome)],['Imponibile IRPEF',numeric(e.taxable)],
    ['IRPEF netta',numeric(e.netIrpef)],['Imposta sui rinnovi',numeric(e.renewalTax)],['Saldo provinciale trattenuto',numeric(e.provinceTax)],
    ['Differenza netto partita IVA meno dipendente','',numeric(lastResult.difference)],
    ['Differenza pensione partita IVA meno dipendente','',numeric(lastResult.pensionDifference)],
    [],['DIPENDENTE','Stipendio netto','Extra netto','Totale netto','Addizionale già inclusa'],
    ...monthlyPayroll(i,e).map(r=>[monthNames[r.month-1],numeric(r.ordinary),numeric(r.extra),numeric(r.net),numeric(-r.local)]),
    [],['IPOTESI'],['Domicilio fiscale','Riva del Garda - Trentino'],['Periodo dipendente',periodNames[i.scenario]],
    ['Ipotesi under 30 nel 2027',i.youngRelief?'Sì':'No'],['Ipotesi rinnovi al 5% nel 2027',i.renewalRelief?'Sì':'No'],
    ['Ulteriore detrazione in busta',i.extraInPayroll?'Sì':'No'],['Adesione Laborfonds',i.laborfonds?'Sì':'No'],
    ['Polizza per mensilità',numeric(i.policy)],['Scatti al fondo',e.steps],['Anno modello Inarcassa','2026'],
    ['Fascia di età',i.ageGroup==='under35'?'Meno di 35 anni':'35 anni o più'],
    ['Anzianità Inarcassa',i.registration==='first5'?'Primi 5 anni solari':'Oltre i primi 5 anni'],
    ['Aliquota contributi dipendente',`${numbers.format(i.employeeRate)}%`],
    ['Aliquota pensionistica dipendente',`${numbers.format(i.employeePensionRate)}%`],['Massimale dipendente applicato',i.employeeCapped?'Sì: 122.295 €':'No'],
    ['Contribuzione Inarcassa',f.reduced?'Ridotta':'Intera'],['Quota integrativo per la pensione',`${numbers.format(i.integrativeCreditRate)}%`],
    ['Contributi dedotti fiscalmente',numeric(f.deducted),i.deductible===null?'Annui stimati':'Versati inseriti'],
    ['Quota maternità/paternità provvisoria',numeric(f.maternity)],
    ['Pensione','Incremento stimato del montante nell\'anno; prima di rivalutazioni e integrazioni figurative; non è l\'assegno pensionistico futuro.'],
    ['Ipotesi','Nessun massimo applicativo; forfettario fino a 85.000 € inclusi, ordinario oltre; anno intero a regime; nessun altro reddito; TFR conferito solo nella previdenza.'],
    ['Modello','Proiezione CCNL Elettrico. Misure fiscali 2027 in iter al 25/12/2026. Partita IVA su parametri 2026.'],
  ];
  const csv='\ufeff'+rows.map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='RAL-confronto-'+(i.scenario==='steady'?'regime':i.scenario)+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

let initial = {...DEFAULTS};
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if(saved){
    const migrated={...DEFAULTS,...saved,ageGroup:saved.ageGroup??(saved.youngEligible===false?'35plus':'under35'),
      registration:saved.registration??(saved.period==='ordinary'&&saved.reduction!=='reduced'?'later':'first5')};
    if(calculate(migrated).valid)initial=migrated;
  }
} catch { /* Un salvataggio non disponibile o incompatibile usa l'esempio iniziale. */ }
setInputs(initial);
$('calculator').addEventListener('submit',event=>event.preventDefault());
$('calculator').addEventListener('input',event=>{if(event.target.id!=='gross-range')update();});
$('calculator').addEventListener('change',update);
$('gross-range').addEventListener('input',()=>{ $('gross').value=numbers.format(Number($('gross-range').value)); update(); });
for (const key of numericKeys) $(key).addEventListener('blur',()=>{
  const value = parseItalian($(key).value,key==='deductible'||key==='fiscalCosts');
  if (value!==null && Number.isFinite(value)) {
    $(key).value=numbers.format(value);
    if(key==='gross')syncGrossRange(readInput());
    update();
  }
});
$('reset').addEventListener('click',()=>{ setInputs(DEFAULTS); update(); });
$('export').addEventListener('click',exportSummary);
const dialog = $('method-dialog');
for (const key of ['open-method','footer-method']) $(key).addEventListener('click',()=>dialog.showModal());
for (const key of ['close-method','done-method']) $(key).addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{ if (event.target===dialog) {
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close();
}});
update();
window.addEventListener('resize',()=>{if(lastResult)drawChart(lastInput,lastResult);});

// Scope relativo: l'installazione resta confinata alla PWA RAL.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js', { scope: './' })
      .catch(error => console.warn('Supporto offline non disponibile:', error));
  });
}
