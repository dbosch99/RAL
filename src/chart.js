import { PARAMETERS, calculateEmployee, calculateFreelance } from './calculator.js?v=confronto-2';

export const chartLimit = gross => Math.max(0,gross);

// Intervalli leggibili con ultima tacca sempre pari al lordo, centesimi compresi.
function axisTicks(limit) {
  if (!limit) return [0];
  const target=limit/5, unit=10**Math.floor(Math.log10(target));
  const step=Math.max(.01,unit*([1,2,2.5,5,10].find(n=>n*unit>=target) ?? 10));
  const ticks=[0];
  for(let i=1;i<=5 && i*step<=limit*.85;i++){
    const value=Number((i*step).toFixed(2));
    if(value>ticks.at(-1) && value<limit)ticks.push(value);
  }
  return [...ticks,limit];
}

// Il numero di campioni resta costante anche con importi molto grandi.
export function chartData(input) {
  input={...input,
    costs:input.gross>PARAMETERS.vatLimit && Number.isFinite(input.costs)?input.costs:0,
    fiscalCosts:input.gross>PARAMETERS.forfaitLimit && Number.isFinite(input.fiscalCosts)?input.fiscalCosts:null,
  };
  const limit=chartLimit(input.gross),samples=new Set(Array.from({length:401},(_,i)=>limit*(i/400)));
  const add=value=>{if(Number.isFinite(value)&&value>=0&&value<=limit)samples.add(value);};
  const around=value=>{add(value);add(value-.01);add(value+.01);};
  // L'imponibile cambia con il fondo, le polizze e l'eventuale riduzione.
  // Campioniamo il modello reale vicino ai salti senza invertire le sole aliquote IVS.
  const employeeAt=gross=>calculateEmployee({...input,gross});
  const employeeLimit=employeeAt(limit);
  const markThresholds=(key,thresholds)=>{
    for(const threshold of thresholds){
      if(employeeLimit[key]<=threshold)continue;
      let low=0,high=limit;
      for(let i=0;i<42 && high-low>.005;i++){
        const mid=low+(high-low)/2;
        if(employeeAt(mid)[key]<=threshold)low=mid;else high=mid;
      }
      add(low);add(high);
    }
  };
  markThresholds('referenceIncome',[8500,15000,20000,25000,30000,32000,35000,40000,50000]);
  markThresholds('taxable',[28000,employeeLimit.secondLimit]);
  if(input.scenario==='2028' && input.renewalRelief)
    markThresholds('referenceIncome',[PARAMETERS.provinceExemption+calculateEmployee({...input,gross:limit,scenario:'2027'}).renewalBase]);
  const fiscalCosts=input.fiscalCosts??input.costs;
  for(const threshold of [5500,11000,17000,28000,30000,49907,50000,PARAMETERS.pensionCeiling])around(fiscalCosts+threshold);
  for(const value of [input.gross,PARAMETERS.vatLimit,PARAMETERS.forfaitLimit,PARAMETERS.youngIncomeLimit/PARAMETERS.profitability,
    PARAMETERS.employeeCeiling,PARAMETERS.extraContributionThreshold,PARAMETERS.pensionCeiling,PARAMETERS.integrativePensionCeiling,
    input.costs,PARAMETERS.pensionMinimum/PARAMETERS.profitability/PARAMETERS.pensionRate,
    PARAMETERS.pensionMinimum/3/PARAMETERS.profitability/PARAMETERS.youngPensionRate])around(value);
  // Nel regime ordinario le soglie fiscali sono applicate al reddito dopo i contributi.
  const taxableAt=gross=>calculateFreelance({...input,gross}).taxable;
  if(limit>PARAMETERS.forfaitLimit)for(const threshold of [28000,30000,50000,employeeLimit.secondLimit]){
    let low=PARAMETERS.forfaitLimit+.01,high=limit;
    if(taxableAt(low)>threshold||taxableAt(high)<threshold)continue;
    for(let i=0;i<48;i++){const mid=low+(high-low)/2;if(taxableAt(mid)<threshold)low=mid;else high=mid;}
    around(high);
  }
  const points=[...samples].sort((a,b)=>a-b).map(gross=>({gross,
    employee:calculateEmployee({...input,gross}).net,freelance:calculateFreelance({...input,gross}).net,
    regime:gross<=PARAMETERS.forfaitLimit?'forfait':'ordinary'}));
  const ticks=axisTicks(limit);
  const tablePoints=[...new Set([...ticks,...[30000,PARAMETERS.vatLimit,PARAMETERS.forfaitLimit].filter(n=>n<=limit)])].sort((a,b)=>a-b);
  return {limit,maxY:limit,ticks,points,tablePoints};
}
