import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import type { ConstructionItem, ConstructionProject } from '../modules/estimates/pricing/category/constructii/construction-project';
import { CalculatorService } from './calculator.service';

function item(values: Partial<ConstructionItem>): ConstructionItem {
  return { id:'item', name:'', resourceType:'labor', unit:'pcs', quantity:0, reservePct:0, unitPriceMdl:0, description:'', acceptanceCriteria:'', quantitySource:'drawings', priceSource:'estimator', supplier:'', quoteDate:'', sourceCurrency:'MDL', sourceUnitPrice:0, sourceExchangeRate:1, ...values };
}

function project(): ConstructionProject {
  return {
    version:1, title:'Casă test', location:'Chișinău', objectType:'house', workType:'new', customerType:'private', grossAreaM2:120, floors:2, quoteValidDays:7, totalDurationDays:90,
    projectStatus:'verified', geotechnicalStatus:'available', topographicStatus:'available', urbanismCertificateStatus:'available', buildingPermitStatus:'available', landRightsConfirmed:true,
    technicalSupervisorAssigned:true, responsibleTechnicalExecutorAssigned:true, authorSupervisionIncluded:true, healthSafetyPlanIncluded:true, technicalBookIncluded:true, hiddenWorksRecordsIncluded:true, materialCertificatesIncluded:true, receptionAtCompletionIncluded:true, finalReceptionIncluded:true,
    phases:[
      { id:'phase-foundation', type:'foundations', name:'Fundații', notes:'', durationDays:20, items:[
        item({id:'concrete',name:'Beton C25/30',resourceType:'material',unit:'m3',quantity:10,reservePct:5,unitPriceMdl:2000,supplier:'Furnizor',quoteDate:'2026-10-01',priceSource:'supplier_offer',sourceUnitPrice:2000,acceptanceCriteria:'Clasa confirmată'}),
        item({id:'pour',name:'Turnare beton',resourceType:'labor',unit:'m3',quantity:10,reservePct:50,unitPriceMdl:500,acceptanceCriteria:'Proces verbal'}),
      ]},
      { id:'phase-equipment', type:'equipment', name:'Utilaje', notes:'', durationDays:3, items:[item({id:'pump',name:'Pompă beton',resourceType:'equipment',unit:'hours',quantity:5,unitPriceMdl:1000,acceptanceCriteria:'Fișă utilaj'})]},
      { id:'phase-quality', type:'quality_control', name:'Control', notes:'', durationDays:1, items:[item({id:'test',name:'Probe beton',resourceType:'subcontract',unit:'pcs',quantity:1,unitPriceMdl:0,acceptanceCriteria:'Raport laborator'})]},
    ],
    milestones:[{id:'payment',name:'Predare',paymentPct:100,durationDays:90,acceptance:'Proces verbal'}],
  };
}

describe('CalculatorService structured construction project', () => {
  it('prices explicit resources, material reserve and ignores stale legacy quantities', () => {
    const calculator=new CalculatorService(new EstimatePricingEngine()); const input=project();
    input.phases[2].items[0].unitPriceMdl=200;
    const result=calculator.calculate({categorySlug:'constructii',locale:'ru',diagnostic:{constructionProject:input,enabledWorkModules:['foundations'],foundationConcreteM3:999,customDurationDays:365,materialIncluded:false},unitPrices:{},accessDifficulty:'difficult',urgency:'emergency',marginPct:35,riskReservePct:0,vatRate:0});
    expect(result.assumptions.marginPct).toBe(0);
    expect(result.assumptions.laborMultiplier).toBe(1);
    expect(result.assumptions.materialMultiplier).toBe(1);
    expect(result.assumptions.includeMaterials).toBe(true);
    expect(result.durationDays).toBe(90);
    expect(result.projectSummary).toMatchObject({ type:'construction', title:'Casă test', grossAreaM2:120, floors:2, phaseCount:3 });
    expect(result.stages.find((stage)=>stage.code==='fundatii')?.durationDays).toBe(20);
    expect(result.totals.materialTotal).toBe(26000);
    expect(result.totals.laborTotal).toBe(5200);
    expect(result.totals.grandTotal).toBe(31200);
    expect(result.resourceTotals).toEqual({labor:5000,material:21000,equipment:5000,subcontract:200});
    expect(result.pricing.complete).toBe(true);
    expect(result.stages.flatMap((stage)=>stage.lines).some((line)=>line.qty===999)).toBe(false);
    expect(result.stages.flatMap((stage)=>stage.lines).length).toBe(4);
    expect(result.stages.flatMap((stage)=>stage.lines).map((line)=>line.description)).toEqual(expect.arrayContaining([expect.stringContaining('Beton C25/30'),expect.stringContaining('приёмка: Clasa confirmată')]));
  });

  it('reports missing prices, documents, supervision, quality control and payment balance', () => {
    const calculator=new CalculatorService(new EstimatePricingEngine()); const input=project();
    input.projectStatus='missing';input.geotechnicalStatus='unknown';input.topographicStatus='unknown';input.urbanismCertificateStatus='required_missing';input.buildingPermitStatus='required_missing';input.landRightsConfirmed=false;input.technicalSupervisorAssigned=false;input.responsibleTechnicalExecutorAssigned=false;input.healthSafetyPlanIncluded=false;input.technicalBookIncluded=false;input.hiddenWorksRecordsIncluded=false;input.materialCertificatesIncluded=false;input.receptionAtCompletionIncluded=false;input.finalReceptionIncluded=false;input.totalDurationDays=0;input.phases[0].items[0].unitPriceMdl=0;input.phases=input.phases.filter((phase)=>phase.type!=='quality_control');input.milestones[0].paymentPct=50;
    const result=calculator.calculate({categorySlug:'constructii',locale:'ru',diagnostic:{constructionProject:input},unitPrices:{}});
    expect(result.pricing.complete).toBe(false);
    expect(result.warnings.map((warning)=>warning.key)).toEqual(expect.arrayContaining(['constructionItemPriceMissing','constructionScheduleMissing','constructionMilestonePercentMismatch','constructionDesignNotVerified','constructionGeotechnicalMissing','constructionTopographyMissing','constructionAuthorizationIncomplete','constructionLandRightsMissing','constructionSupervisionMissing','constructionSafetyPlanMissing','constructionQualityDocumentsMissing','constructionReceptionMissing','constructionConcreteQualityMissing']));
  });

  it('validates the unified professional evidence, exchange rate and schedule', () => {
    const calculator=new CalculatorService(new EstimatePricingEngine()); const input=project();
    input.phases[0].items[0].sourceCurrency='EUR';input.phases[0].items[0].sourceUnitPrice=100;input.phases[0].items[0].sourceExchangeRate=20;input.phases[0].items[0].unitPriceMdl=1900;
    input.phases[0].items[1].quantitySource='unknown';input.phases[0].items[1].acceptanceCriteria='';input.phases[0].durationDays=0;input.milestones[0].durationDays=45;
    const result=calculator.calculate({categorySlug:'constructii',locale:'ru',diagnostic:{constructionProject:input},unitPrices:{}});
    expect(result.warnings.map((warning)=>warning.key)).toEqual(expect.arrayContaining(['constructionForeignPriceMismatch','constructionQuantitySourceMissing','constructionAcceptanceMissing','constructionPhaseDurationMissing','constructionMilestoneDurationMismatch']));
  });
});
