// kb.js — Ontology v0.1, lexicon, protocol profiles, reference standard
// Mechanism grades follow FDA "Examples of Drugs that Interact with CYP Enzymes and
// Transporter Systems" (content current as of 05/29/2026), checked row by row.
// heldOut:true  = ingredient is in the REFERENCE standard but deliberately absent from the
//                 operational lexicon/ontology (simulates knowledge-base incompleteness).
// heldBrand     = real brand name deliberately absent from the operational lexicon.
'use strict';

const M = (e, r, s) => ({ e, r, s });
const ING = [
  // ── CYP3A strong inhibitors
  { id:'clarithromycin', cls:'macrolide antibiotic', mech:[M('CYP3A','inhibitor','strong')], brand:['biaxin'], ko:['클래리트로마이신'], heldBrand:['klaricid'] },
  { id:'itraconazole',  cls:'azole antifungal', mech:[M('CYP3A','inhibitor','strong')], brand:['sporanox'], ko:['이트라코나졸'], heldBrand:['onmel'] },
  { id:'ketoconazole',  cls:'azole antifungal', mech:[M('CYP3A','inhibitor','strong')], brand:['nizoral'], ko:['케토코나졸'] },
  { id:'posaconazole',  cls:'azole antifungal', mech:[M('CYP3A','inhibitor','strong')], brand:['noxafil'], ko:['포사코나졸'] },
  { id:'voriconazole',  cls:'azole antifungal', mech:[M('CYP3A','inhibitor','strong')], brand:['vfend'], ko:['보리코나졸'] },
  { id:'ritonavir',     cls:'HIV protease inhibitor', mech:[M('CYP3A','inhibitor','strong')], brand:['norvir'], ko:['리토나비르'] },
  { id:'nelfinavir',    cls:'HIV protease inhibitor', mech:[M('CYP3A','inhibitor','strong')], brand:['viracept'], ko:['넬피나비르'] },
  { id:'telithromycin', cls:'ketolide antibiotic', mech:[M('CYP3A','inhibitor','strong')], brand:['ketek'], ko:['텔리트로마이신'] },
  { id:'cobicistat',    cls:'pharmacokinetic enhancer', mech:[M('CYP3A','inhibitor','strong'), M('CYP2D6','inhibitor','weak')], brand:['tybost'], ko:['코비시스타트'] },
  // ── CYP3A moderate inhibitors
  { id:'aprepitant',    cls:'NK1 antagonist', mech:[M('CYP3A','inhibitor','moderate')], brand:['emend'], ko:['아프레피탄트'] },
  { id:'ciprofloxacin', cls:'fluoroquinolone', mech:[M('CYP3A','inhibitor','moderate'), M('CYP1A2','inhibitor','moderate')], brand:['cipro'], ko:['시프로플록사신'], heldBrand:['ciproxin'] },
  { id:'diltiazem',     cls:'calcium channel blocker', mech:[M('CYP3A','inhibitor','moderate')], brand:['cardizem'], ko:['딜티아젬'], heldBrand:['tiazac'] },
  { id:'dronedarone',   cls:'antiarrhythmic', mech:[M('CYP3A','inhibitor','moderate')], brand:['multaq'], ko:['드로네다론'] },
  { id:'erythromycin',  cls:'macrolide antibiotic', mech:[M('CYP3A','inhibitor','moderate')], brand:['erythrocin'], ko:['에리트로마이신'] },
  { id:'fluconazole',   cls:'azole antifungal', mech:[M('CYP3A','inhibitor','moderate'), M('CYP2C9','inhibitor','moderate'), M('CYP2C19','inhibitor','strong')], brand:['diflucan'], ko:['플루코나졸'] },
  { id:'imatinib',      cls:'tyrosine kinase inhibitor', mech:[M('CYP3A','inhibitor','moderate')], brand:['gleevec'], ko:['이매티닙'], heldBrand:['glivec'] },
  { id:'verapamil',     cls:'calcium channel blocker', mech:[M('CYP3A','inhibitor','moderate')], brand:['calan'], ko:['베라파밀'], heldBrand:['isoptin'] },
  { id:'isavuconazole', cls:'azole antifungal', mech:[M('CYP3A','inhibitor','moderate')], brand:['cresemba'], ko:['이사부코나졸'] },
  // ── CYP3A strong inducers
  { id:'carbamazepine', cls:'antiepileptic', mech:[M('CYP3A','inducer','strong')], brand:['tegretol'], ko:['카르바마제핀'], heldBrand:['epitol'] },
  { id:'phenytoin',     cls:'antiepileptic', mech:[M('CYP3A','inducer','strong')], brand:['dilantin'], ko:['페니토인'], heldBrand:['phenytek'] },
  { id:'rifampin',      cls:'rifamycin antibiotic', mech:[M('CYP3A','inducer','strong')], brand:['rifadin'], syn:['rifampicin'], ko:['리팜피신','리팜핀'], heldBrand:['rimactane'] },
  { id:"st. john's wort", cls:'herbal product', mech:[M('CYP3A','inducer','strong')], brand:[], syn:['st johns wort','hypericum'], ko:['세인트존스워트'] },
  { id:'enzalutamide',  cls:'antiandrogen', mech:[M('CYP3A','inducer','strong')], brand:['xtandi'], ko:['엔잘루타마이드'] },
  // ── CYP3A moderate inducers
  { id:'efavirenz',     cls:'NNRTI', mech:[M('CYP3A','inducer','moderate')], brand:['sustiva'], ko:['에파비렌즈'], heldBrand:['stocrin'] },
  { id:'phenobarbital', cls:'antiepileptic', mech:[M('CYP3A','inducer','moderate')], brand:['luminal'], syn:['phenobarbitone'], ko:['페노바르비탈'] },
  { id:'bosentan',      cls:'endothelin receptor antagonist', mech:[M('CYP3A','inducer','moderate')], brand:['tracleer'], ko:['보센탄'] },
  { id:'primidone',     cls:'antiepileptic', mech:[M('CYP3A','inducer','moderate')], brand:['mysoline'], ko:['프리미돈'] },
  { id:'etravirine',    cls:'NNRTI', mech:[M('CYP3A','inducer','moderate')], brand:['intelence'], ko:['에트라비린'] },
  // ── CYP2D6 strong inhibitors
  { id:'bupropion',     cls:'antidepressant', mech:[M('CYP2D6','inhibitor','strong')], brand:['wellbutrin'], ko:['부프로피온'], heldBrand:['zyban'] },
  { id:'fluoxetine',    cls:'SSRI', mech:[M('CYP2D6','inhibitor','strong'), M('CYP2C19','inhibitor','strong')], brand:['prozac'], ko:['플루옥세틴'], heldBrand:['sarafem'] },
  { id:'paroxetine',    cls:'SSRI', mech:[M('CYP2D6','inhibitor','strong')], brand:['paxil'], ko:['파록세틴'], heldBrand:['pexeva'] },
  { id:'quinidine',     cls:'antiarrhythmic', mech:[M('CYP2D6','inhibitor','strong')], brand:[], ko:['퀴니딘'] },
  { id:'terbinafine',   cls:'allylamine antifungal', mech:[M('CYP2D6','inhibitor','strong')], brand:['lamisil'], ko:['테르비나핀'] },
  // ── CYP2D6 moderate inhibitors
  { id:'cinacalcet',    cls:'calcimimetic', mech:[M('CYP2D6','inhibitor','moderate')], brand:['sensipar'], ko:['시나칼세트'], heldBrand:['mimpara'] },
  { id:'duloxetine',    cls:'SNRI', mech:[M('CYP2D6','inhibitor','moderate')], brand:['cymbalta'], ko:['둘록세틴'] },
  { id:'mirabegron',    cls:'beta-3 agonist', mech:[M('CYP2D6','inhibitor','moderate')], brand:['myrbetriq'], ko:['미라베그론'], heldBrand:['betmiga'] },
  // ── Protocol-list classes (cell-therapy profile)
  { id:'dexamethasone',      cls:'systemic corticosteroid', mech:[], brand:['decadron'], ko:['덱사메타손'], heldBrand:['hemady'] },
  { id:'prednisolone',       cls:'systemic corticosteroid', mech:[], brand:['orapred'], ko:['프레드니솔론'], heldBrand:['pediapred'] },
  { id:'prednisone',         cls:'systemic corticosteroid', mech:[], brand:['deltasone'], ko:['프레드니손'], heldBrand:['rayos'] },
  { id:'methylprednisolone', cls:'systemic corticosteroid', mech:[], brand:['medrol'], ko:['메틸프레드니솔론'] },
  { id:'hydrocortisone',     cls:'systemic corticosteroid', mech:[], brand:['cortef'], ko:['히드로코르티손'] },
  { id:'cyclosporine',       cls:'calcineurin inhibitor', mech:[M('CYP3A','inhibitor','weak')], brand:['neoral'], syn:['ciclosporin'], ko:['사이클로스포린'], heldBrand:['gengraf'] },
  { id:'tacrolimus',         cls:'calcineurin inhibitor', mech:[], brand:['prograf'], ko:['타크로리무스'], heldBrand:['envarsus'] },
  { id:'mycophenolate',      cls:'antimetabolite immunosuppressant', mech:[], brand:['cellcept'], syn:['mycophenolate mofetil'], ko:['미코페놀레이트'], heldBrand:['myfortic'] },
  // ── Neutral under all three profiles (weak effects are not actionable under the protocols)
  { id:'metformin',     cls:'biguanide', mech:[], brand:['glucophage'], ko:['메트포르민'], neutral:true },
  { id:'amlodipine',    cls:'calcium channel blocker', mech:[], brand:['norvasc'], ko:['암로디핀'], neutral:true },
  { id:'rosuvastatin',  cls:'statin', mech:[], brand:['crestor'], ko:['로수바스타틴'], neutral:true },
  { id:'atorvastatin',  cls:'statin', mech:[], brand:['lipitor'], ko:['아토르바스타틴'], neutral:true },
  { id:'aspirin',       cls:'antiplatelet', mech:[], brand:[], syn:['acetylsalicylic acid'], ko:['아스피린'], neutral:true },
  { id:'losartan',      cls:'ARB', mech:[], brand:['cozaar'], ko:['로사르탄'], neutral:true },
  { id:'lisinopril',    cls:'ACE inhibitor', mech:[], brand:['zestril'], ko:['리시노프릴'], neutral:true },
  { id:'levothyroxine', cls:'thyroid hormone', mech:[], brand:['synthroid'], ko:['레보티록신'], neutral:true },
  { id:'pantoprazole',  cls:'proton pump inhibitor', mech:[], brand:['protonix'], ko:['판토프라졸'], neutral:true },
  { id:'levetiracetam', cls:'antiepileptic', mech:[], brand:['keppra'], ko:['레비티라세탐'], neutral:true },
  { id:'lamotrigine',   cls:'antiepileptic', mech:[], brand:['lamictal'], ko:['라모트리진'], neutral:true },
  { id:'acetaminophen', cls:'analgesic', mech:[], brand:['tylenol'], syn:['paracetamol'], ko:['아세트아미노펜'], neutral:true },
  { id:'furosemide',    cls:'loop diuretic', mech:[], brand:['lasix'], ko:['푸로세미드'], neutral:true },
  { id:'bisoprolol',    cls:'beta blocker', mech:[], brand:['concor'], ko:['비소프롤롤'], neutral:true },
  { id:'tamsulosin',    cls:'alpha blocker', mech:[], brand:['flomax'], ko:['탐스로신'], neutral:true },
  { id:'montelukast',   cls:'leukotriene antagonist', mech:[], brand:['singulair'], ko:['몬테루카스트'], neutral:true },
  { id:'cetirizine',    cls:'antihistamine', mech:[], brand:['zyrtec'], ko:['세티리진'], neutral:true },
  { id:'gabapentin',    cls:'gabapentinoid', mech:[], brand:['neurontin'], ko:['가바펜틴'], neutral:true },
  { id:'allopurinol',   cls:'xanthine oxidase inhibitor', mech:[], brand:['zyloprim'], ko:['알로푸리놀'], neutral:true },
  { id:'ondansetron',   cls:'5-HT3 antagonist', mech:[], brand:['zofran'], ko:['온단세트론'], neutral:true },
  { id:'loperamide',    cls:'antidiarrheal', mech:[], brand:['imodium'], ko:['로페라미드'], neutral:true },
  { id:'levofloxacin',  cls:'fluoroquinolone', mech:[], brand:['levaquin'], ko:['레보플록사신'], neutral:true },
  { id:'azithromycin',  cls:'macrolide antibiotic', mech:[], brand:['zithromax'], ko:['아지트로마이신'], neutral:true },
  { id:'sertraline',    cls:'SSRI', mech:[M('CYP2D6','inhibitor','weak')], brand:['zoloft'], ko:['설트랄린'], neutral:true },
  { id:'escitalopram',  cls:'SSRI', mech:[M('CYP2D6','inhibitor','weak')], brand:['lexapro'], ko:['에스시탈로프람'], neutral:true },
  { id:'omeprazole',    cls:'proton pump inhibitor', mech:[M('CYP2C19','inhibitor','weak')], brand:['prilosec'], ko:['오메프라졸'], neutral:true },

  // ── HELD-OUT ingredients: in the reference standard, NOT in the operational KB
  { id:'adagrasib',   cls:'KRAS inhibitor', mech:[M('CYP3A','inhibitor','strong')], heldOut:true },
  { id:'ceritinib',   cls:'tyrosine kinase inhibitor', mech:[M('CYP3A','inhibitor','strong')], heldOut:true },
  { id:'idelalisib',  cls:'PI3K inhibitor', mech:[M('CYP3A','inhibitor','strong')], heldOut:true },
  { id:'nefazodone',  cls:'antidepressant', mech:[M('CYP3A','inhibitor','strong')], heldOut:true },
  { id:'tucatinib',   cls:'tyrosine kinase inhibitor', mech:[M('CYP3A','inhibitor','strong')], heldOut:true },
  { id:'apalutamide', cls:'antiandrogen', mech:[M('CYP3A','inducer','strong')], heldOut:true },
  { id:'mitotane',    cls:'adrenolytic', mech:[M('CYP3A','inducer','strong')], heldOut:true },
  { id:'ivosidenib',  cls:'IDH1 inhibitor', mech:[M('CYP3A','inducer','strong')], heldOut:true },
  { id:'conivaptan',  cls:'vasopressin antagonist', mech:[M('CYP3A','inhibitor','moderate')], heldOut:true },
  { id:'crizotinib',  cls:'tyrosine kinase inhibitor', mech:[M('CYP3A','inhibitor','moderate')], heldOut:true },
  { id:'cenobamate',  cls:'antiepileptic', mech:[M('CYP3A','inducer','moderate')], heldOut:true },
  { id:'dabrafenib',  cls:'BRAF inhibitor', mech:[M('CYP3A','inducer','moderate')], heldOut:true },
  { id:'lorlatinib',  cls:'tyrosine kinase inhibitor', mech:[M('CYP3A','inducer','moderate')], heldOut:true },
  { id:'abiraterone', cls:'CYP17 inhibitor', mech:[M('CYP2D6','inhibitor','moderate')], heldOut:true },
  { id:'rolapitant',  cls:'NK1 antagonist', mech:[M('CYP2D6','inhibitor','moderate')], heldOut:true },
  { id:'lorcaserin',  cls:'serotonin agonist', mech:[M('CYP2D6','inhibitor','moderate')], heldOut:true },
  { id:'deflazacort', cls:'systemic corticosteroid', mech:[], heldOut:true },
  { id:'betamethasone', cls:'systemic corticosteroid', mech:[], heldOut:true },
  { id:'sirolimus',   cls:'mTOR inhibitor', mech:[], heldOut:true },
  { id:'azathioprine', cls:'antimetabolite immunosuppressant', mech:[], heldOut:true },
  // ── HELD-OUT neutral drugs (no relevant mechanism/class; unknown to the operational KB)
  ...['sitagliptin','empagliflozin','valsartan','clopidogrel','pregabalin','famotidine','donepezil','finasteride',
      'alendronate','rivaroxaban','tramadol','zolpidem','mosapride','rebamipide','ursodiol']
     .map(id => ({ id, cls:'other', mech:[], heldOut:true, neutral:true })),
];
for (const g of ING) { g.brand = g.brand || []; g.syn = g.syn || []; g.ko = g.ko || []; g.heldBrand = g.heldBrand || []; }

// ── Protocol profiles (hypothetical concept protocols; rule sources are label statements)
const PROFILES = {
  P1: { id:'P1', name:'CYP3A 기질형 (olaparib 병용 가상 과제)',
    rules: [
      { id:'P1-R1', level:'prohibited', mech:{ e:'CYP3A', r:'inhibitor', s:'strong' } },
      { id:'P1-R2', level:'prohibited', mech:{ e:'CYP3A', r:'inducer',   s:'strong' } },
      { id:'P1-R3', level:'caution',    mech:{ e:'CYP3A', r:'inhibitor', s:'moderate' } },
      { id:'P1-R4', level:'caution',    mech:{ e:'CYP3A', r:'inducer',   s:'moderate' } },
    ] },
  P2: { id:'P2', name:'CYP2D6 기질형 (가상 과제)',
    rules: [
      { id:'P2-R1', level:'prohibited', mech:{ e:'CYP2D6', r:'inhibitor', s:'strong' } },
      { id:'P2-R2', level:'caution',    mech:{ e:'CYP2D6', r:'inhibitor', s:'moderate' } },
    ] },
  P3: { id:'P3', name:'Protocol 목록형 (CAR-T 가상 과제)',
    rules: [
      { id:'P3-R1', level:'prohibited', cls:'systemic corticosteroid' },
      { id:'P3-R2', level:'prohibited', cls:'calcineurin inhibitor' },
      { id:'P3-R3', level:'prohibited', cls:'antimetabolite immunosuppressant' },
      { id:'P3-R4', level:'prohibited', cls:'mTOR inhibitor' },
    ] },
};

const RANK = { none:0, caution:1, prohibited:2 };
function applyRules(ing, profile) {
  let level = 'none'; const ruleIds = [];
  for (const r of profile.rules) {
    const hit = r.cls ? ing.cls === r.cls
                      : ing.mech.some(m => m.e === r.mech.e && m.r === r.mech.r && m.s === r.mech.s);
    if (hit) { ruleIds.push(r.id); if (RANK[r.level] > RANK[level]) level = r.level; }
  }
  return { level, ruleIds };
}
const BY_ID = Object.fromEntries(ING.map(g => [g.id, g]));
// Reference standard: uses the FULL table (including held-out ingredients)
const truthLevel = (ingId, profileId) => applyRules(BY_ID[ingId], PROFILES[profileId]).level;
// Operational KB: held-out ingredients and held-out brands removed
const OPERATIONAL = ING.filter(g => !g.heldOut);

module.exports = { ING, BY_ID, OPERATIONAL, PROFILES, applyRules, truthLevel, RANK };
