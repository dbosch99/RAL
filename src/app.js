import { DEFAULTS, PARAMETERS, calculateProfile, monthlyPayroll, profileFields, validate } from './calculator.js?v=periodi-1';

const $ = id => document.getElementById(id);
const euros = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numbers = new Intl.NumberFormat('it-IT', { useGrouping: 'always', maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 2 });
const money = n => Number.isFinite(n) ? euros.format(Math.abs(n) < .000001 ? 0 : n) : '—';
const storageKey = 'ral-simulation-v1';
const form=$('calculator');
const tabs=[...document.querySelectorAll('[data-tab]')];
const employeeTab=()=>profile==='employee';
let profile='employee', lastSimulation;
const preferences={...DEFAULTS};
const compact=window.matchMedia('(max-width: 760px)');

// I campi monetari usano la notazione italiana con punto migliaia, virgola decimale.
export function parseItalian(value, optional = false) {
  const raw = value.trim();
  if (!raw) return optional ? null : NaN;
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(raw)) return NaN;
  return Number(raw.replaceAll('.', '').replace(',', '.'));
}

const numericKeys = ['gross','employeeRate','costs','deductible','employeePensionRate','integrativeCreditRate','fiscalCosts','employerRate','employerFixed','policy'];
const checkKeys = ['employeeCapped','youngRelief','renewalRelief','extraInPayroll','laborfonds'];
const choices = ['period','reduction','months','ageGroup','registration','steadySteps','fundRate'];
const numericChoices = ['months','steadySteps','fundRate'];
const periodNames = {'2027':'2027','2028':'2028',steady:'A regime'};
const monthNames = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
for(let i=0;i<=10;i++) $('steadySteps').add(new Option(String(i),String(i)));

function readInput() {
  const values={};
  if(!$('scenario-field').disabled)values.scenario=form.elements.scenario.value;
  for(const key of ['gross',...profileFields[profile]]) {
    const field=$(key);
    if(field.disabled)values[key]=DEFAULTS[key];
    else if(checkKeys.includes(key))values[key]=field.checked;
    else if(numericChoices.includes(key))values[key]=Number(field.value);
    else if(choices.includes(key))values[key]=field.value;
    else values[key]=parseItalian(field.value,key==='deductible'||key==='fiscalCosts');
  }
  return values;
}

function setInputs(values,keys) {
  for(const key of keys) {
    const value=values[key],field=$(key);
    if(checkKeys.includes(key))field.checked=value;
    else if(numericKeys.includes(key))field.value=value===null?'':numbers.format(value);
    else {
      // Mantiene eventuali percentuali personalizzate salvate nella versione precedente.
      if(key==='fundRate' && ![...field.options].some(o=>Number(o.value)===value))
        field.add(new Option(numbers.format(value)+'%',String(value)));
      field.value=String(value);
    }
  }
}

function restorePreferences() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(!saved)return;
    if(['2027','steady'].includes(saved.freelanceScenario))preferences.freelanceScenario=saved.freelanceScenario;
    if(saved.youngEligible===false && !saved.ageGroup)saved.ageGroup='35plus';
    if(saved.period==='ordinary' && saved.reduction!=='reduced' && !saved.registration)saved.registration='later';
    // Valida anche le opzioni nascoste prima di ripristinarle, senza riprendere il lordo.
    const errors=validate({...saved,gross:110000,laborfonds:true});
    for(const key of Object.keys(DEFAULTS)){
      if(key==='gross'||!Object.hasOwn(saved,key)||errors[key])continue;
      if(key==='laborfonds' && typeof saved[key]!=='boolean')continue;
      preferences[key]=saved[key];
    }
  } catch { /* In assenza di preferenze valide restano i valori iniziali. */ }
}

function persist(values) {
  if(values.scenario)preferences[employeeTab()?'scenario':'freelanceScenario']=values.scenario;
  for(const key of profileFields[profile]){
    if(!$(key).disabled)preferences[key]=values[key];
  }
  try {
    const {gross,...settings}=preferences;
    localStorage.setItem(storageKey,JSON.stringify(settings));
  } catch { $('save-status').textContent='Salvataggio locale non disponibile. I calcoli restano utilizzabili.'; }
}

function syncControls() {
  const employee=employeeTab(),scenario=form.elements.scenario.value;
  const gross=parseItalian($('gross').value);
  const fund=employee && $('laborfonds').checked;
  $('special-year').hidden=scenario==='steady';
  $('fund-options').hidden=!fund;
  for(const key of ['fundRate','employerRate','employerFixed','steadySteps'])$(key).disabled=!fund;
  $('steps-field').hidden=scenario!=='steady';
  $('current-steps').hidden=scenario==='steady';
  $('current-steps').textContent=scenario==='2028'?'Uno scatto BSS di 20,23 € per 14 mensilità.':'Primo scatto BSS previsto da gennaio 2028.';
  $('tfr-status').textContent=fund?'100% del TFR a Laborfonds':'TFR accantonato fuori dal fondo';
  const costs=!employee && gross>PARAMETERS.vatLimit;
  const ordinary=!employee && gross>PARAMETERS.forfaitLimit;
  $('costs-field').hidden=$('costs').disabled=!costs;
  $('fiscal-costs-field').hidden=$('fiscalCosts').disabled=!ordinary;
  $('period').disabled=ordinary;
  $('period').closest('.field').hidden=ordinary;

  const showPeriod=employee||ordinary;
  $('scenario-field').hidden=$('scenario-field').disabled=!showPeriod;
  $('scenario-2028').disabled=$('scenario-2028').closest('label').hidden=!employee;
  $('period-heading').hidden=!showPeriod;
  $('period-heading').textContent=showPeriod?periodNames[scenario]:'';
  $('scenario-description').textContent=employee?({
    '2027':$('youngRelief').checked?'Ipotesi under 30 attiva. Nessun saldo provinciale dal 2026.':'Nessun saldo provinciale dal 2026.',
    '2028':'Il saldo provinciale dipende dalle opzioni scelte per il 2027.',
    steady:'Saldo su un anno precedente senza agevolazioni temporanee.'
  })[scenario]:ordinary?
    'IRPEF ordinaria. Il secondo scaglione termina a '+(scenario==='2027'?'55.000':'50.000')+' €.':
    '';
}

function selectProfile(next) {
  profile=next;
  const employee=employeeTab();
  // Al primo passaggio, il 2028 del dipendente corrisponde agli scaglioni a regime.
  const initialOrdinary=preferences.scenario==='2028'?'steady':preferences.scenario;
  form.elements.scenario.value=employee?preferences.scenario:(preferences.freelanceScenario??initialOrdinary);
  document.body.dataset.profile=profile;
  for(const tab of tabs) {
    const active=tab.dataset.tab===profile;
    tab.setAttribute('aria-selected',String(active));
    tab.tabIndex=active?0:-1;
    if(active)$('workspace').setAttribute('aria-labelledby',tab.id);
  }
  for(const node of document.querySelectorAll('[data-for]')) {
    node.hidden=node.dataset.for!==profile;
    if(node.tagName==='FIELDSET')node.disabled=node.hidden;
  }
  document.title=employee?'RAL · STIPENDIO':'RAL · PARTITA IVA';
  $('page-title').textContent=employee?'STIPENDIO':'PARTITA IVA';
  $('subtitle').textContent=employee?'CCNL Elettrico · Livello BSS · 14 mensilità':'Libera professione · Inarcassa';
  $('gross-label').textContent=employee?'RAL':'Compensi annui';
  $('gross-help').textContent=employee?'Retribuzione annua lorda':'Prima del 4% integrativo e dell\'eventuale IVA';
  $('gross-range').setAttribute('aria-label',employee?'Regola la RAL':'Regola i compensi annui');
  $('settings-title').textContent=employee?'Parametri del dipendente':'Parametri della partita IVA';
  $('model-note').textContent=(employee?
    'Stime senza premi o altri redditi.':'Anno intero di iscrizione a Inarcassa con parametri contributivi 2026.')+
    ' Le misure fiscali del 2027 si basano sul disegno di legge al 25 dicembre 2026.';
  document.querySelector('.calculation-panel').open=false;
  update();
}

function renderComposition(id, values) {
  const container = $(id); container.replaceChildren();
  const total = values.reduce((sum, [,value]) => sum + Math.max(0, value), 0);
  if (!total) return;
  for (const [key, value] of values) {
    if(value<=0)continue;
    const part = document.createElement('span');
    part.className = key; part.style.width = `${Math.max(0, value) / total * 100}%`;
    container.append(part);
  }
}

function detailRows(target, rows) {
  target.replaceChildren();
  for (const [label, value] of rows) {
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; dd.textContent = typeof value === 'number' ? money(value) : value;
    row.append(dt, dd); target.append(row);
  }
}

function renderCalculation(groups) {
  const box=$('calculation');
  box.replaceChildren();
  for(const [heading,rows] of groups){
    const group=document.createElement('section');
    const h=document.createElement('h3'),list=document.createElement('dl');
    h.textContent=heading;
    detailRows(list,rows);
    group.append(h,list);
    box.append(group);
  }
}

function taxRows(tax){
  const limit=numbers.format(tax.secondLimit);
  return [
    ['IRPEF al 23% fino a 28.000 €',tax.bracket1],
    [`IRPEF al 33% da 28.000 a ${limit} €`,tax.bracket2],
    [`IRPEF al 43% oltre ${limit} €`,tax.bracket3],
    ['IRPEF lorda',tax.grossTax],['Detrazione per lavoro',tax.workDeduction],
  ];
}

function employeeGroups(input,e){
  return [
    ['Retribuzione e trattenute',[
      ['RAL',e.gross],['Lordo mensile e tredicesima',e.monthlyGross],['Quattordicesima lorda',e.juneGross],
      ['Polizze figurative imponibili',e.policyAnnual],['INPS a tuo carico',e.ivs],['Contributo aggiuntivo 1%',e.extraContributions],
      ['Fondo di integrazione salariale',e.fis],...(input.laborfonds?[['Laborfonds a tuo carico',e.fundEmployee]]:[]),
      ['Totale contributi a tuo carico',e.contributions],
    ]],
    ['Previdenza',[
      ['Imponibile pensionabile',e.pensionBase],['Aliquota pensionistica complessiva',percent.format(e.pensionRate)],
      ['INPS complessivo',e.inpsAnnual],
      ...(input.laborfonds?[['Laborfonds personale',e.fundEmployee],['Laborfonds azienda con scatti',e.fundEmployer],
        ['TFR conferito',e.fundTfr],['Totale Laborfonds',e.fundAnnual]]:[['TFR accantonato a parte',e.tfrOutside]]),
      ['Totale previdenza',e.pensionAnnual],
    ]],
    ['Reddito e imposte',[
      ...(e.fundExcess?[['Eccedenza fondo non deducibile',e.fundExcess]]:[]),
      ['Reddito prima delle agevolazioni',e.fullIncome],
      ...(e.renewalBase?[['Imponibile rinnovi al 5%',e.renewalBase],['Imposta sui rinnovi',e.renewalTax]]:[]),
      ['Reddito per le detrazioni',e.referenceIncome],['Quota esente under 30',e.exemptIncome],
      ['Imponibile IRPEF',e.taxable],...taxRows(e),
      ['Ulteriore detrazione in busta',e.extraDeduction],
      ...(!input.extraInPayroll?[['Detrazione teorica non applicata',e.extraEntitlement]]:[]),
      ['IRPEF netta',e.netIrpef],['Saldo provinciale trattenuto',e.provinceTax],
      ['Addizionale comunale',e.municipalityTax],['Totale imposte',e.taxes],
    ]],
    ['Netto disponibile',[
      ['Somma esente fino a 20.000 €',e.exemptBenefit],['Trattamento integrativo',e.integrativeBenefit],
      [`Media su ${input.months} mensilità`,e.monthly],['Netto annuo',e.net],
    ]],
  ];
}

function invoiceRows(f) {
  return [
    ['Compensi',f.gross],['Integrativo al 4%',f.integrative],
    ...(f.vatApplies?[['IVA al 22%',f.vat]]:[]),
    ['Totale in fattura',f.invoiceWithVat],
  ];
}

function freelanceGroups(f) {
  const ordinary=f.regime==='ordinary';
  return [
    ['Contributi Inarcassa',[
      ['Regime contributivo',f.reduced?'Ridotto':'Intero'],['Aliquota del soggettivo',percent.format(f.pensionRate)],
      ['Imponibile soggettivo con massimale',f.pensionBase],['Minimo soggettivo',f.pensionMinimum],['Soggettivo dovuto',f.pension],
      ['Minimo integrativo',f.integrativeMinimum],['Integrativo da riversare',f.integrativeDue],
      ['Integrativo rimasto a tuo carico',f.integrativeOwn],['Maternità e paternità, quota provvisoria',f.maternity],
      ['Totale contributi a tuo carico',f.contributions],
    ]],
    ['Reddito e imposte',[
      ['Regime fiscale',ordinary?'Ordinario':'Forfettario'],
      ...(ordinary?[['Costi fiscalmente dedotti',f.fiscalCosts]]:[]),
      [ordinary?'Reddito prima dei contributi':'Reddito forfettario al 78%',f.income],
      ['Contributi dedotti',f.deducted],['Imponibile fiscale',f.taxable],
      ...(ordinary?[...taxRows(f),['IRPEF netta',f.netIrpef],['Addizionale provinciale',f.provinceTax],
        ['Addizionale comunale',f.municipalityTax]]:[['Aliquota imposta sostitutiva',percent.format(f.taxRate)]]),
      [ordinary?'Totale imposte':'Imposta sostitutiva',f.taxes],
    ]],
    ['Netto disponibile',[
      ...(f.vatApplies?[['Costi professionali effettivi',f.costs]]:[]),
      ['Media mensile su 12 mesi',f.monthly],['Netto annuo',f.net],
    ]],
    ['Previdenza',[
      ['Quota integrativa accreditata',f.integrativeCredited],['Totale Inarcassa',f.pensionAnnual],
    ]],
  ];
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

function renderEmployee(input,e,warnings) {
  $('tax-tag').textContent=input.scenario==='2027' && input.youngRelief?'Under 30':'IRPEF';
  $('pension-caption').textContent=input.laborfonds?'Versamenti annui stimati, TFR incluso':'Versamenti annui stimati, TFR escluso';
  $('pension-inps').textContent=money(e.inpsAnnual);
  $('pension-fund').textContent=money(e.fundAnnual);
  $('fund-result').hidden=$('fund-detail').hidden=!input.laborfonds;
  $('tfr-label').textContent=input.laborfonds?'di cui TFR':'TFR accantonato a parte';
  $('tfr-row').classList.toggle('subitem',input.laborfonds);
  $('tfr-value').textContent=money(e.tfrAnnual);
  detailRows($('fund-breakdown'),[
    ['A tuo carico',e.fundEmployee],['Quota aziendale percentuale',e.fundMatch],
    ['Quota fissa aziendale',e.fundFixed],['Scatti BSS ('+e.steps+')',e.fundSteps],['TFR conferito',e.fundTfr],
  ]);
  renderPayroll(input,e);
  if(input.employeeCapped && input.gross>PARAMETERS.employeeCeiling)
    warnings.push('Il massimale INPS limita la base IVS e pensionabile a 122.295 €. Il FIS è calcolato a parte.');
  return employeeGroups(input,e);
}

function renderFreelance(input,f,warnings) {
  const ordinary=f.regime==='ordinary';
  $('period-help').textContent=f.vatApplies?
    "Oltre 85.000 € e fino a 100.000 € si simulano IVA in fattura e imposta sostitutiva sul reddito.":
    "Il 5% richiede i requisiti di nuova attività.";
  $('tax-tag').textContent=ordinary?'Ordinario · IRPEF':`Forfettario ${percent.format(f.taxRate)}${f.vatApplies?' + IVA':''}`;
  $('pension-caption').textContent='Versamenti annui accreditati a Inarcassa';
  detailRows($('inarcassa-breakdown'),[
    ['Contributo soggettivo',f.pension],['Integrativo accreditato',f.integrativeCredited],
  ]);
  $('pension-note').textContent=(f.reduced?'Contribuzione ridotta':'Contribuzione intera')+
    ' · '+percent.format(f.pensionRate)+' di contributo soggettivo';
  detailRows($('invoice-amounts'),invoiceRows(f));
  $('invoice-note').textContent=f.vatApplies?
    "Il totale include il 4% integrativo e l'IVA. Entrambi sono esclusi dal netto.":
    "Il 4% integrativo viene addebitato al cliente e versato a Inarcassa.";
  if(f.net<0)warnings.push(input.gross===0?
    'Anche con compensi pari a zero il modello include i contributi minimi Inarcassa e la quota maternità e paternità.':
    'Contributi, imposte e costi superano i compensi. Trovi le singole voci nel calcolo completo.');
  if(input.reduction==='reduced'&&!f.reduced)
    warnings.push('La riduzione Inarcassa richiede meno di 35 anni, i primi cinque anni di iscrizione e un reddito professionale entro 49.907 €.');
  else if(f.youngEligible&&input.reduction!=='full'&&!f.reduced)
    warnings.push('La contribuzione Inarcassa è intera perché il reddito professionale supera 49.907 €.');
  if(input.deductible!==null&&input.deductible>Math.max(0,f.income))
    warnings.push("I contributi dedotti superano il reddito professionale. L'imponibile fiscale è azzerato.");
  return freelanceGroups(f);
}

function render(input,result) {
  const employee=employeeTab();
  const warnings=[];
  const groups=employee?renderEmployee(input,result,warnings):renderFreelance(input,result,warnings);
  const benefits=result.benefits||0;
  $('net').textContent=money(result.net);
  $('net').classList.toggle('negative',result.net<0);
  $('monthly').textContent=money(result.monthly);
  $('monthly-description').textContent=employee?'di media su '+input.months+' mensilità':'di media su 12 mesi';
  $('pension').textContent=money(result.pensionAnnual);
  $('total-label').textContent=employee?'Lordo annuo':'Compensi annui';
  $('total-gross').textContent=money(result.gross);
  $('contributions').textContent=money(-result.contributions);
  $('taxes').textContent=money(-result.taxes);
  $('tax-label').textContent=employee?'Imposte nette':result.regime==='ordinary'?'IRPEF e addizionali':'Imposta sostitutiva';
  $('benefits-result').hidden=!employee||!benefits;
  $('benefits').textContent='+'+money(benefits);
  $('costs-result').hidden=employee||!result.vatApplies;
  $('freelance-costs').textContent=money(-result.costs);
  renderComposition('composition',[['net',result.net],['contributions',result.contributions],
    ['taxes',result.taxes],['costs',result.costs]]);
  renderCalculation(groups);
  $('warnings').replaceChildren(...warnings.map(message=>{
    const node=document.createElement('p');
    node.className='notice';
    node.textContent=message;
    return node;
  }));
  lastSimulation={profile,input,result,groups};
}

function update() {
  syncControls();
  const values=readInput();
  const {valid,errors={},result}=calculateProfile(profile,values);
  for (const key of [...numericKeys,'fundRate']) {
    const message=errors[key],field=$(key);
    field.setAttribute('aria-invalid',String(Boolean(message)));
    $('error-'+key).hidden=!message;
    $('error-'+key).textContent=message||'';
    if(message) {
      for(let node=field.parentElement;node!==form;node=node.parentElement)
        if(node.tagName==='DETAILS')node.open=true;
    }
  }
  $('invalid-notice').hidden=valid;
  $('results').hidden=!valid;
  $('export').disabled=!valid;
  if(!valid){lastSimulation=null;return;}
  $('gross-range').value=String(values.gross);
  render(values,result);
  persist(values);
}

function exportSummary() {
  if(!lastSimulation)return;
  const {input:i,result:r,groups,profile}=lastSimulation;
  const employee=profile==='employee', period=periodNames[i.scenario];
  const rows=[
    ['RAL',employee?'Dipendente':'Partita IVA',period??'Forfettario'],
    ['Importi in euro'],['Netto annuo',r.net],['Media mensile',r.monthly],['Versamenti previdenziali annui',r.pensionAnnual],
  ];
  if(!employee)rows.push([],['Fatturazione annua'],...invoiceRows(r));
  for(const [heading,lines] of groups)rows.push([],[heading],...lines);
  if(employee) {
    rows.push([],['Mese','Stipendio netto','Extra netto','Totale netto','Addizionale inclusa'],
      ...monthlyPayroll(i,r).map(row=>[monthNames[row.month-1],row.ordinary,row.extra,row.net,-row.local]));
  }
  rows.push([],['Ipotesi'],['Domicilio fiscale','Riva del Garda, Trentino']);
  if(period)rows.push(['Periodo simulato',period]);
  const yes=flag=>flag?'Sì':'No';
  const pct=n=>numbers.format(n)+'%';
  if(employee) {
    rows.push(['Contratto','CCNL Elettrico, livello BSS'],['Mensilità per la media',i.months.toString()],
      ['Ulteriore detrazione in busta',yes(i.extraInPayroll)],['Polizza per mensilità',i.policy],
      ['Aliquota INPS personale',pct(i.employeeRate)],['Massimale INPS applicato',yes(i.employeeCapped)],
      ['Adesione Laborfonds',yes(i.laborfonds)],['Destinazione TFR',i.laborfonds?'100% a Laborfonds':'Accantonato a parte']);
    if(i.scenario!=='steady')rows.push(['Ipotesi under 30 nel 2027',yes(i.youngRelief)],['Ipotesi rinnovi al 5% nel 2027',yes(i.renewalRelief)]);
    if(i.laborfonds)rows.push(['Quota personale',pct(i.fundRate)],['Aliquota aziendale',pct(i.employerRate)],
      ['Quota aziendale percentuale annua',r.fundMatch],['Quota fissa per 14 mensilità',r.fundFixed],['Scatti BSS al fondo',r.fundSteps]);
  } else {
    rows.push(['Anno contributi Inarcassa','2026'],['Fascia di età',i.ageGroup==='under35'?'Meno di 35 anni':'35 anni o più'],
      ['Anzianità Inarcassa',i.registration==='first5'?'Primi 5 anni solari':'Oltre i primi 5 anni'],
      ['Integrativo accreditato',pct(i.integrativeCreditRate)],['Contributi in deduzione',i.deductible===null?'Annui stimati':'Importo inserito'],
      ['Modello','Anno intero a regime. IVA oltre 85.000 €. IRPEF ordinaria oltre 100.000 €.']);
  }
  rows.push(['Fonti','Simulazione sulle misure fiscali in discussione al 25/12/2026.']);
  const field=value=>typeof value==='number'?value.toFixed(2).replace('.',','):String(value).replaceAll('"','""');
  const csv='\ufeff'+rows.map(row=>row.map(value=>'"'+field(value)+'"').join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  const suffix=i.scenario==='steady'?'regime':(i.scenario??'forfettario');
  link.download='RAL-'+(employee?'dipendente':'partita-iva')+'-'+suffix+'.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

restorePreferences();
setInputs(preferences,['gross',...profileFields.employee,...profileFields.freelance]);
$('settings').open=!compact.matches;
compact.addEventListener('change',()=>{ $('settings').open=!compact.matches||!lastSimulation; });
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  if(event.target.id==='gross-range')$('gross').value=numbers.format(Number(event.target.value));
  update();
});
for (const key of numericKeys) $(key).addEventListener('blur',()=>{
  const value=parseItalian($(key).value,key==='deductible'||key==='fiscalCosts');
  if(value!==null && Number.isFinite(value)){
    $(key).value=numbers.format(value);
    update();
  }
});
$('reset').addEventListener('click',()=>{
  setInputs(DEFAULTS,['gross',...profileFields[profile]]);
  form.elements.scenario.value=DEFAULTS.scenario;
  if(!employeeTab())preferences.freelanceScenario=DEFAULTS.scenario;
  update();
});
$('export').addEventListener('click',exportSummary);
for(const [index,tab] of tabs.entries()){
  tab.addEventListener('click',()=>{
    if(profile===tab.dataset.tab)return;
    selectProfile(tab.dataset.tab);
    window.scrollTo(0,0);
  });
  tab.addEventListener('keydown',event=>{
    const next={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  });
}
const dialog = $('method-dialog');
for (const key of ['open-method','footer-method']) $(key).addEventListener('click',()=>{dialog.showModal();document.querySelector('.dialog-content').scrollTop=0;});
for (const key of ['close-method','done-method']) $(key).addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{ if (event.target===dialog) {
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close();
}});

selectProfile('employee');

// Scope relativo: l'installazione resta confinata alla PWA RAL.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js', { scope: './' })
      .catch(error => console.warn('Supporto offline non disponibile:', error));
  });
}
