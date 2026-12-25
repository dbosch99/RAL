// Contributi Inarcassa del foglio 2026 e soglie fiscali dello scenario simulato.
// Le proiezioni del dipendente usano le ultime soglie contributive disponibili.
export const PARAMETERS = Object.freeze({
  year: 2026, vatLimit: 85000, forfaitLimit: 100000, employeeCeiling: 122295,
  pensionCeiling: 147300, integrativePensionCeiling: 193600, vatRate: .22,
  profitability: .78, startupTax: .05, ordinaryTax: .15,
  pensionRate: .145, youngPensionRate: .0725, pensionMinimum: 2785,
  integrativeMinimum: 850, youngIncomeLimit: 49907, minimumDivisor: 3,
  integrativeRate: .04, maternity: 65.5, provinceRate: .0123,
  provinceExemption: 30000, provinceThreshold: 50000, provinceUpperRate: .0173,
  fisRate: .00267, edr: 10.33, employerRate: .0121, employerFixed: 24,
  stepBss: 20.23, tfrRate: .0691, fundDeductionCap: 5300,
  youngLimit: 40000, exemptRate: .30,
  municipalityRate: 0, extraContributionThreshold: 56224, extraContributionRate: .01,
});
export const DEFAULTS = Object.freeze({
  gross: 40007.83, period: 'startup', reduction: 'auto', ageGroup: 'under35', registration: 'first5',
  fiscalCosts: null,
  scenario: '2027', youngRelief: true, renewalRelief: false, extraInPayroll: true,
  laborfonds: true, fundRate: 1.21, employerRate: PARAMETERS.employerRate * 100,
  employerFixed: PARAMETERS.employerFixed, steadySteps: 2, policy: 5,
  employeeRate: 9.19, costs: 0, deductible: 0, months: 12,
  employeePensionRate: 33, integrativeCreditRate: 50, employeeCapped: true,
});
export const roundMoney = value => {
  // Precisione Excel e arrotondamento decimale dei mezzi centesimi.
  const normalized = Number(value.toPrecision(15));
  return Math.round((normalized + Number.EPSILON * Math.max(1, Math.abs(normalized))) * 100) / 100;
};

export function validate(input) {
  input = {...DEFAULTS, ...input};
  const errors = {};
  if (!Number.isFinite(input.gross) || input.gross < 0)
    errors.gross = 'Inserisci un lordo numerico pari o superiore a zero.';
  if (!Number.isFinite(input.employeeRate) || input.employeeRate < 0 || input.employeeRate > 100)
    errors.employeeRate = 'Inserisci un\'aliquota da 0 a 100%.';
  if (input.gross > PARAMETERS.vatLimit && (!Number.isFinite(input.costs) || input.costs < 0)) errors.costs = 'Inserisci costi annui pari o superiori a zero.';
  if (input.deductible !== null && (!Number.isFinite(input.deductible) || input.deductible < 0))
    errors.deductible = 'Inserisci un importo positivo, zero oppure lascia vuoto.';
  if (!['startup', 'ordinary'].includes(input.period)) errors.period = 'Seleziona il periodo di attività.';
  if (!['auto', 'reduced', 'full'].includes(input.reduction)) errors.reduction = 'Seleziona la contribuzione Inarcassa.';
  if (!['under35','35plus'].includes(input.ageGroup)) errors.ageGroup = 'Seleziona la fascia di età.';
  if (!['first5','later'].includes(input.registration)) errors.registration = 'Seleziona l\'anzianità di iscrizione.';
  if (input.gross > PARAMETERS.forfaitLimit && input.fiscalCosts !== null
      && (!Number.isFinite(input.fiscalCosts) || input.fiscalCosts < 0))
    errors.fiscalCosts = 'Inserisci costi deducibili pari o superiori a zero oppure lascia vuoto.';
  if (![12, 13, 14].includes(input.months)) errors.months = 'Seleziona 12, 13 o 14 mensilità.';
  for (const key of ['employeePensionRate','integrativeCreditRate'])
    if (!Number.isFinite(input[key]) || input[key] < 0 || input[key] > 100)
      errors[key] = 'Inserisci un\'aliquota da 0 a 100%.';
  if (!['2027','2028','steady'].includes(input.scenario)) errors.scenario = 'Seleziona un periodo.';
  for (const key of ['youngRelief','renewalRelief','extraInPayroll','laborfonds'])
    if (typeof input[key] !== 'boolean') errors[key] = 'Opzione non valida.';
  if (input.laborfonds) {
    if (!Number.isFinite(input.fundRate) || input.fundRate < 1.21 || input.fundRate > 10)
      errors.fundRate = "Inserisci una percentuale tra 1,21 e 10.";
    if (!Number.isFinite(input.employerRate) || input.employerRate<0 || input.employerRate>100)
      errors.employerRate = "Inserisci una percentuale tra 0 e 100.";
    if (!Number.isFinite(input.employerFixed) || input.employerFixed<0)
      errors.employerFixed = "Indica una quota fissa pari o superiore a zero.";
  }
  if (!Number.isInteger(input.steadySteps) || input.steadySteps < 0 || input.steadySteps > 10)
    errors.steadySteps = 'Indica da 0 a 10 scatti.';
  if (!Number.isFinite(input.policy) || input.policy < 0)
    errors.policy = 'Inserisci un importo pari o superiore a zero.';
  if (typeof input.employeeCapped !== 'boolean') errors.employeeCapped = 'Indica se si applica il massimale INPS.';
  return errors;
}

// 14 mensilità solari. Il fondo usa la retribuzione utile al TFR ripartita su 12 mesi.
const total = values => values.reduce((a,b) => a+b, 0);
const bssIncreases = [82.41,59.52,59.52,64.09];
const renewalAt = month => roundMoney(total(bssIncreases.slice(0,month < 4 ? 2 : month < 10 ? 3 : 4)));
const annualRenewal = roundMoney(3*renewalAt(1) + 7*renewalAt(4) + 4*renewalAt(10));

function employeePay(input, scenario) {
  const p = PARAMETERS, gross = input.gross;
  const monthlyGross = roundMoney((gross+Math.min(p.edr,gross/13))/14);
  const juneGross = Math.max(0,roundMoney(monthlyGross-p.edr));
  const policy = gross > 0 ? input.policy : 0;
  const normalBase = Math.round(monthlyGross+policy), juneBase = Math.round(juneGross+policy);
  const socialBase = 13*normalBase+juneBase;
  const pensionBase = input.employeeCapped ? Math.min(socialBase,p.employeeCeiling) : socialBase;
  const payContributions = rate => roundMoney(roundMoney(normalBase*rate)*13 + roundMoney(juneBase*rate));
  const ivsRate = input.employeeRate / 100;
  const ivs = pensionBase === socialBase ? payContributions(ivsRate) : roundMoney(pensionBase*ivsRate);
  const fis = payContributions(p.fisRate);
  const extraContributions = roundMoney(Math.max(0,pensionBase-p.extraContributionThreshold)*p.extraContributionRate);
  const pensionRate = input.employeePensionRate / 100;
  const inpsAnnual = roundMoney(pensionBase*pensionRate);

  const active = input.laborfonds && gross>0;
  const steps = active ? (scenario==='2027'?0:scenario==='2028'?1:input.steadySteps) : 0;
  const fundEmployee = active ? roundMoney(12*roundMoney(gross/12*input.fundRate/100)) : 0;
  const fundMatch = active ? roundMoney(12*roundMoney(gross/12*input.employerRate/100)) : 0;
  const fundFixed = active ? roundMoney(14*input.employerFixed) : 0;
  const fundSteps = roundMoney(steps*p.stepBss*14);
  const fundEmployer = roundMoney(fundMatch+fundFixed+fundSteps);
  // Il TFR matura in entrambi gli scenari. Solo quello conferito rientra nella previdenza.
  const tfrAnnual = roundMoney(gross*p.tfrRate);
  const fundTfr = active ? tfrAnnual : 0;
  const tfrOutside = active ? 0 : tfrAnnual;
  const fundAnnual = roundMoney(fundEmployee+fundEmployer+fundTfr);
  const pensionAnnual = roundMoney(inpsAnnual+fundAnnual);
  // Solo la quota personale riduce il netto. L'eccedenza non deducibile è imponibile.
  const fundExcess = roundMoney(Math.max(0,fundEmployee+fundEmployer-p.fundDeductionCap));
  const contributions = roundMoney(ivs+fis+extraContributions+fundEmployee);
  const policyAnnual = roundMoney(policy*14);
  const fullIncome = Math.max(0,roundMoney(gross+policyAnnual-contributions+fundExcess));
  return {gross,monthlyGross,juneGross,policyAnnual,ivs,fis,extraContributions,contributions,
    pensionBase,pensionRate,inpsAnnual,steps,fundEmployee,fundMatch,fundFixed,fundSteps,fundEmployer,
    tfrAnnual,tfrOutside,fundTfr,fundAnnual,fundExcess,pensionAnnual,fullIncome};
}

// DDL Bilancio 2027, art. 1 comma 29. L'estensione al 33% è prevista per il solo 2027.
export function incomeTax(taxable,scenario) {
  const secondLimit = scenario==='2027' ? 55000 : 50000;
  const bracket1 = Math.min(taxable,28000)*.23;
  const bracket2 = Math.max(0,Math.min(taxable,secondLimit)-28000)*.33;
  const bracket3 = Math.max(0,taxable-secondLimit)*.43;
  const grossTax = roundMoney(bracket1+bracket2+bracket3);
  return {secondLimit,bracket1,bracket2,bracket3,grossTax};
}

// Il reddito esente under 30 rimane nel riferimento per detrazioni e deduzioni.
// Le due simulazioni 2027 sono indipendenti e disattivabili.
function employeeTaxes(input, pay, scenario) {
  const p = PARAMETERS, specialYear = scenario==='2027';
  const renewalBase = specialYear && input.renewalRelief
    ? Math.min(pay.fullIncome,roundMoney(annualRenewal*Math.max(0,1-input.employeeRate/100-p.fisRate))) : 0;
  const renewalTax = roundMoney(renewalBase*.05);
  const referenceIncome = roundMoney(pay.fullIncome-renewalBase);
  const exemptIncome = specialYear && input.youngRelief
    ? roundMoney(Math.min(referenceIncome,p.youngLimit)*p.exemptRate) : 0;
  const taxable = roundMoney(referenceIncome-exemptIncome);
  const {secondLimit,bracket1,bracket2,bracket3,grossTax} = incomeTax(taxable,scenario);
  const r = referenceIncome;
  const workDeduction = roundMoney((r<=0 ? 0 : r<=15000 ? 1955 : r<=28000
    ? 1910+1190*(28000-r)/13000 : r<=50000 ? 1910*(50000-r)/22000 : 0)
    + (r>25000 && r<=35000 ? 65 : 0));
  const extraEntitlement = roundMoney(r>20000 && r<=32000 ? 1000 : r>32000 && r<=40000 ? (40000-r)/8 : 0);
  const extraDeduction = input.extraInPayroll ? extraEntitlement : 0;
  const netIrpef = roundMoney(Math.max(0,grossTax-workDeduction-extraDeduction));
  const exemptBenefit = r>0 && r<=20000 ? roundMoney(r*(r<=8500 ? .071 : r<=15000 ? .053 : .048)) : 0;
  const integrativeBenefit = r>0 && r<=15000 && grossTax>workDeduction-75 ? 1200 : 0;
  const benefits = roundMoney(exemptBenefit+integrativeBenefit);
  const provinceDue = netIrpef===0 || r<=p.provinceExemption ? 0 :
    roundMoney(Math.min(taxable,p.provinceThreshold)*p.provinceRate + Math.max(0,taxable-p.provinceThreshold)*p.provinceUpperRate);
  return {renewalBase,renewalTax,referenceIncome,exemptIncome,taxable,secondLimit,bracket1,bracket2,
    bracket3,grossTax,workDeduction,extraEntitlement,extraDeduction,netIrpef,exemptBenefit,
    integrativeBenefit,benefits,provinceDue};
}

export function calculateEmployee(input) {
  input = {...DEFAULTS,...input};
  const pay = employeePay(input,input.scenario);
  const tax = employeeTaxes(input,pay,input.scenario);
  // Gli accrediti riflettono il saldo dell'anno precedente, a RAL invariata.
  const previous = input.scenario==='2028'
    ? employeeTaxes(input,employeePay(input,'2027'),'2027') : tax;
  const provinceTax = input.scenario==='2027' ? 0 : previous.provinceDue;
  const municipalityTax = 0;
  const taxes = roundMoney(tax.netIrpef+tax.renewalTax+provinceTax+municipalityTax);
  const net = roundMoney(pay.gross-pay.contributions-taxes+tax.benefits);
  return {...pay,...tax,provinceTax,municipalityTax,taxes,costs:0,net,monthly:net/input.months};
}

// Ripartizione del netto in incassi. Le mensilità aggiuntive sono separate,
// senza duplicare le detrazioni. I centesimi residui si conguagliano a dicembre.
export function monthlyPayroll(input, e=calculateEmployee(input)) {
  input = {...DEFAULTS,...input};
  const days = [31,input.scenario==='2028'?29:28,31,30,31,30,31,31,30,31,30,31];
  const yearDays = total(days);
  const policy = e.policyAnnual/14;
  const marginal = e.taxable>e.secondLimit ? .43 : e.taxable>28000 ? .33 : .23;
  const taxableShare = e.referenceIncome ? e.taxable/e.referenceIncome : 0;
  const renewalShare = e.renewalBase/annualRenewal;
  function installment(gross, month) {
    const base = Math.round(gross+policy);
    const cash = gross-roundMoney(base*input.employeeRate/100)-roundMoney(base*PARAMETERS.fisRate);
    const renewal = renewalAt(month)*renewalShare;
    return {cash,renewal,taxable:Math.max(0,cash+policy-renewal)*taxableShare};
  }
  const june = installment(e.juneGross,6), december = installment(e.monthlyGross,12);
  const extrasTax = Math.min(e.netIrpef,(june.taxable+december.taxable)*marginal);
  const extraRate = extrasTax/((june.taxable+december.taxable)||1);
  const extraNet = item => roundMoney(item.cash-item.taxable*extraRate-item.renewal*.05);
  const monthlyBase = (e.gross-e.contributions-june.cash-december.cash)/12;
  const meanRenewal = (e.renewalBase-june.renewal-december.renewal)/12;
  const taxPerMonth = (e.grossTax-extrasTax)/12;
  const fiscalCredit = e.grossTax-e.netIrpef+e.benefits;
  let paid = 0, localPaid = 0;
  return days.map((d,i)=>{
    const month = i+1, item = installment(e.monthlyGross,month);
    const extra = month===6 ? extraNet(june) : month===12 ? extraNet(december) : 0;
    const local = month===12 ? 0 : roundMoney(e.provinceTax*month/11-localPaid);
    localPaid = roundMoney(localPaid+local);
    const adjustment = (meanRenewal-item.renewal)*taxableShare*marginal;
    const ordinary = month===12 ? roundMoney(e.net-paid-extra) :
      roundMoney(monthlyBase-taxPerMonth-adjustment+fiscalCredit*d/yearDays-item.renewal*.05-local);
    const net = roundMoney(ordinary+extra);
    paid = roundMoney(paid+net);
    return {month,ordinary,extra,local,net};
  });
}
export function calculateFreelance(input) {
  input = {...DEFAULTS, ...input};
  const p = PARAMETERS, gross = input.gross;
  const regime = gross <= p.forfaitLimit ? 'forfait' : 'ordinary';
  // Situazione stabile a parità di compensi anche nell'anno precedente.
  // La fascia intermedia mantiene l'imposta sostitutiva ma prevede IVA in fattura.
  const vatApplies = gross > p.vatLimit;
  const costs = vatApplies ? input.costs : 0;
  const fiscalCosts = regime === 'ordinary' ? (input.fiscalCosts ?? costs) : 0;
  const income = regime === 'forfait' ? gross * p.profitability : gross - fiscalCosts;
  const youngEligible = input.ageGroup === 'under35' && input.registration === 'first5';
  const reduced = youngEligible && income <= p.youngIncomeLimit && input.reduction !== 'full';
  const pensionRate = reduced ? p.youngPensionRate : p.pensionRate;
  const pensionMinimum = roundMoney(reduced ? p.pensionMinimum / p.minimumDivisor : p.pensionMinimum);
  const pensionBase = Math.min(Math.max(0,income),p.pensionCeiling);
  const pension = roundMoney(Math.max(pensionMinimum, pensionBase * pensionRate));
  const integrative = roundMoney(gross * p.integrativeRate);
  const integrativeMinimum = roundMoney(reduced ? p.integrativeMinimum / p.minimumDivisor : p.integrativeMinimum);
  const integrativeDue = Math.max(integrativeMinimum, integrative);
  const integrativeCredited = roundMoney(Math.min(integrativeDue,p.integrativePensionCeiling*p.integrativeRate) * input.integrativeCreditRate / 100);
  const pensionAnnual = roundMoney(pension + integrativeCredited);
  const integrativeOwn = Math.max(0, integrativeDue - integrative);
  const contributions = pension + integrativeOwn + p.maternity;
  const deducted = input.deductible === null ? contributions : input.deductible;
  const taxable = Math.max(0, income - deducted);
  const taxRate = regime === 'forfait' ? (input.period === 'startup' ? p.startupTax : p.ordinaryTax) : 0;
  const {secondLimit,bracket1,bracket2,bracket3,grossTax} = incomeTax(regime==='ordinary'?taxable:0,input.scenario);
  const referenceIncome = Math.max(0,income), trunc4 = value => Math.trunc(value*10000)/10000;
  const workDeduction = regime !== 'ordinary' || referenceIncome <= 0 ? 0
    : (referenceIncome <= 5500 ? 1265 : referenceIncome <= 28000
      ? 500 + 765*trunc4((28000-referenceIncome)/22500)
      : referenceIncome <= 50000 ? 500*trunc4((50000-referenceIncome)/22000) : 0)
      + (referenceIncome > 11000 && referenceIncome <= 17000 ? 50 : 0);
  const netIrpef = Math.max(0,grossTax-workDeduction);
  const provinceTax = regime !== 'ordinary' || netIrpef === 0 || taxable <= p.provinceExemption ? 0
    : Math.min(taxable,p.provinceThreshold)*p.provinceRate+Math.max(0,taxable-p.provinceThreshold)*p.provinceUpperRate;
  const municipalityTax = regime !== 'ordinary' || netIrpef === 0 ? 0 : taxable*p.municipalityRate;
  const substituteTax = regime === 'forfait' ? roundMoney(taxable*taxRate) : 0;
  const taxes = regime === 'forfait' ? substituteTax : netIrpef+provinceTax+municipalityTax;
  const invoice = gross + integrative;
  const vat = vatApplies ? roundMoney(invoice*p.vatRate) : 0;
  const net = gross - contributions - taxes - costs;
  return { gross, regime, vatApplies, secondLimit, fiscalCosts, income, youngEligible, reduced, pensionBase, pensionRate, pensionMinimum, pension, integrative,
    integrativeMinimum, integrativeDue, integrativeOwn, integrativeCredited, pensionAnnual,
    invoice, vat, invoiceWithVat: invoice+vat,
    maternity: p.maternity, contributions, deducted, taxable, taxRate, taxes,
    bracket1, bracket2, bracket3, grossTax, workDeduction, netIrpef, provinceTax, municipalityTax, substituteTax,
    costs, net, monthly: net / input.months };
}

// Il lordo resta comune. Ogni scheda passa il proprio periodo solo se applicabile.
// I dati del profilo inattivo non entrano nella validazione o nel calcolo.
export const profileFields = Object.freeze({
  employee: ['months','employeeRate','employeeCapped','employeePensionRate','policy','youngRelief',
    'renewalRelief','extraInPayroll','laborfonds','fundRate','employerRate','employerFixed','steadySteps'],
  freelance: ['ageGroup','period','costs','reduction','registration','fiscalCosts','integrativeCreditRate','deductible'],
});

export function calculateProfile(profile,values) {
  const keys=['gross','scenario',...profileFields[profile]];
  const input={...DEFAULTS};
  for(const key of keys)if(Object.hasOwn(values,key))input[key]=values[key];
  const errors=validate(input);
  if(Object.keys(errors).length)return {valid:false,errors};
  const result=profile==='employee' ? calculateEmployee(input) : calculateFreelance(input);
  if (![result.net,result.pensionAnnual,result.invoiceWithVat??result.tfrAnnual].every(Number.isFinite))
    return {valid:false,errors:{gross:'Importo troppo elevato. Verifica il valore inserito.'}};
  return {valid:true,result};
}

export function calculate(input) {
  input = {...DEFAULTS, ...input};
  const errors = validate(input);
  if (Object.keys(errors).length) return { valid: false, errors };
  const employee = calculateEmployee(input), freelance = calculateFreelance(input);
  if (![employee.net,employee.pensionAnnual,freelance.net,freelance.pensionAnnual,freelance.invoiceWithVat].every(Number.isFinite))
    return {valid:false,errors:{gross:'Importo non rappresentabile numericamente: verifica il valore inserito.'}};
  return { valid: true, employee, freelance,
    difference: freelance.net - employee.net,
    pensionDifference: roundMoney(freelance.pensionAnnual - employee.pensionAnnual) };
}
