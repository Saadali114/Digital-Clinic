export const DISEASE_SEED_DATA = [
  {
    slug: 'allergic-rhinitis',
    name: 'Allergic Rhinitis',
    scientificName: 'Allergic rhinoconjunctivitis',
    category: 'Respiratory',
    summary:
      'An immune-mediated inflammation of the nasal airways triggered by airborne allergens such as pollen, dust mites, or pet dander.',
    symptoms: [
      'Repeated sneezing',
      'Clear, watery nasal discharge',
      'Nasal congestion',
      'Itchy eyes, nose, or throat',
    ],
    causes: [
      'IgE-mediated immune response to seasonal tree/grass pollen',
      'Perennial indoor allergens including dust mites, mold spores, and pet dander',
    ],
    riskFactors: [
      'Family history of allergies or asthma',
      'Atopic dermatitis (eczema)',
      'Frequent exposure to indoor dust or tobacco smoke',
    ],
    prevention: [
      'Use HEPA air filters and allergen-proof mattress covers',
      'Keep windows closed during high-pollen mornings',
      'Rinse nasal passages with sterile saline after outdoor exposure',
    ],
    whenToSeeDoctor:
      'Consult a clinician if symptoms disrupt sleep, fail to improve with over-the-counter antihistamines, or are accompanied by wheezing or sinus pain.',
    recommendedSpecialty: 'General Medicine',
  },
  {
    slug: 'asthma',
    name: 'Asthma',
    scientificName: 'Bronchial asthma',
    category: 'Respiratory',
    summary:
      'A chronic inflammatory condition of the airways causing episodic narrowing, mucus production, and reversible breathing difficulty.',
    symptoms: [
      'Wheezing or whistling sound when exhaling',
      'Shortness of breath, especially during exertion or at night',
      'Chest tightness',
      'Persistent dry or productive cough',
    ],
    causes: [
      'Chronic airway inflammation and bronchial hyperresponsiveness',
      'Triggers such as respiratory viruses, cold air, exercise, and allergens',
    ],
    riskFactors: [
      'Genetic predisposition to allergies (atopy)',
      'Childhood respiratory infections',
      'Occupational exposure to chemical fumes or dust',
    ],
    prevention: [
      'Follow a prescribed controller inhaler plan consistently',
      'Avoid known triggers such as smoke and strong chemical odors',
      'Stay current on annual influenza and respiratory vaccinations',
    ],
    whenToSeeDoctor:
      'Seek urgent medical care immediately if rescue inhalers do not relieve breathlessness, lips turn bluish, or speaking in full sentences becomes difficult.',
    recommendedSpecialty: 'General Medicine',
  },
  {
    slug: 'atopic-dermatitis',
    name: 'Eczema (Atopic Dermatitis)',
    scientificName: 'Atopic dermatitis',
    category: 'Dermatology',
    summary:
      'A chronic, non-contagious skin condition characterized by dry, itchy, inflamed patches caused by a compromised skin barrier.',
    symptoms: [
      'Intense itching, often worse at night',
      'Dry, scaly, or thickened skin patches',
      'Red to brownish-gray rash on hands, neck, elbows, or behind knees',
      'Small fluid-filled bumps that may ooze if scratched',
    ],
    causes: [
      'Genetic variations weakening skin barrier proteins (such as filaggrin)',
      'Overactive skin immune response to environmental irritants',
    ],
    riskFactors: [
      'Personal or family history of eczema, asthma, or hay fever',
      'Exposure to harsh soaps, dry winter air, or wool fabrics',
    ],
    prevention: [
      'Apply fragrance-free thick emollients within 3 minutes after bathing',
      'Use lukewarm rather than hot water for short showers',
      'Wear breathable cotton clothing and mild, dye-free detergents',
    ],
    whenToSeeDoctor:
      'Schedule a dermatology visit if itching interferes with daily sleep, home moisturizers fail, or skin develops yellow crusting or pus indicating infection.',
    recommendedSpecialty: 'Dermatology',
  },
  {
    slug: 'gerd',
    name: 'Gastroesophageal Reflux Disease (GERD)',
    scientificName: 'Gastroesophageal reflux disease',
    category: 'Gastroenterology',
    summary:
      'A digestive disorder occurring when stomach acid repeatedly flows backward into the esophagus, irritating its lining.',
    symptoms: [
      'Burning sensation in the chest (heartburn), especially after meals',
      'Sour or bitter acid regurgitation into the throat',
      'Difficulty swallowing or sensation of a lump in the throat',
      'Chronic cough or morning hoarseness',
    ],
    causes: [
      'Frequent relaxation or weakening of the lower esophageal sphincter',
      'Hiatal hernia or delayed stomach emptying',
    ],
    riskFactors: [
      'Obesity or pregnancy',
      'Large, late-evening meals',
      'Smoking, caffeine, alcohol, and spicy or high-fat foods',
    ],
    prevention: [
      'Wait at least 2 to 3 hours after eating before lying down',
      'Elevate the head of your bed by 6 inches if nighttime reflux occurs',
      'Eat smaller, balanced meals and maintain a healthy weight',
    ],
    whenToSeeDoctor:
      'Seek immediate evaluation if chest discomfort radiates to the arm or jaw, or consult a doctor promptly for trouble swallowing, unintentional weight loss, or persistent reflux.',
    recommendedSpecialty: 'General Medicine',
  },
  {
    slug: 'hypertension',
    name: 'Hypertension (High Blood Pressure)',
    scientificName: 'Essential arterial hypertension',
    category: 'Cardiovascular',
    summary:
      'A long-term cardiovascular condition in which blood pushes against artery walls with persistently elevated force, straining the heart and vessels.',
    symptoms: [
      'Often asymptomatic ("silent condition") for years',
      'Severe elevations may cause morning headaches',
      'Dizziness, blurred vision, or shortness of breath in hypertensive crises',
    ],
    causes: [
      'Primary hypertension driven by genetics, arterial stiffness, and lifestyle',
      'Secondary causes such as kidney disease, sleep apnea, or endocrine disorders',
    ],
    riskFactors: [
      'High dietary sodium intake and low potassium consumption',
      'Sedentary lifestyle and chronic stress',
      'Family history, advancing age, and tobacco use',
    ],
    prevention: [
      'Follow a DASH-style diet rich in vegetables, fruits, and whole grains',
      'Limit sodium intake and engage in 150 minutes of weekly aerobic activity',
      'Monitor blood pressure regularly with a validated cuff',
    ],
    whenToSeeDoctor:
      'Seek emergency care for readings above 180/120 mmHg with chest pain, vision changes, or numbness. Consult a cardiologist or primary physician for consistently elevated readings.',
    recommendedSpecialty: 'Cardiology',
  },
  {
    slug: 'iron-deficiency-anemia',
    name: 'Iron-Deficiency Anemia',
    scientificName: 'Sideropenic anemia',
    category: 'Hematology',
    summary:
      'A common nutritional blood disorder in which insufficient iron limits hemoglobin production, reducing oxygen delivery to tissues.',
    symptoms: [
      'Persistent fatigue and generalized weakness',
      'Pale skin or inner lower eyelids',
      'Shortness of breath during mild activity',
      'Cold hands and feet or brittle nails',
    ],
    causes: [
      'Inadequate dietary iron intake or poor intestinal absorption',
      'Chronic blood loss (heavy menstruation or gastrointestinal bleeding)',
      'Increased demand during pregnancy or rapid growth',
    ],
    riskFactors: [
      'Heavy menstrual bleeding',
      'Celiac disease or inflammatory bowel conditions',
      'Strict vegetarian or vegan diets without iron planning',
    ],
    prevention: [
      'Include iron-rich foods (lean meats, lentils, spinach, fortified grains)',
      'Pair plant-based iron with vitamin C to enhance absorption',
      'Seek targeted lab testing before starting high-dose iron supplements',
    ],
    whenToSeeDoctor:
      'Consult a physician for persistent unexplained fatigue, palpitations, or black/tarry stools so underlying blood loss can be properly investigated.',
    recommendedSpecialty: 'General Medicine',
  },
  {
    slug: 'migraine',
    name: 'Migraine',
    scientificName: 'Migraine headache disorder',
    category: 'Neurological',
    summary:
      'A recurrent neurological disorder causing moderate-to-severe throbbing head pain, often accompanied by sensory sensitivity and nausea.',
    symptoms: [
      'Pulsating pain, commonly on one side of the head',
      'Sensitivity to bright light, loud sounds, and strong smells',
      'Nausea or vomiting',
      'Visual aura (flashing lights or zigzag lines) prior to headache onset',
    ],
    causes: [
      'Abnormal trigeminal nerve signaling and transient neurovascular changes',
      'Genetic susceptibility combined with triggers like sleep shifts, dehydration, or stress',
    ],
    riskFactors: [
      'Family history of migraines',
      'Hormonal fluctuations',
      'Irregular sleep or skipped meals',
    ],
    prevention: [
      'Maintain consistent sleep, hydration, and meal schedules',
      'Keep a headache trigger diary to identify dietary or environmental patterns',
      'Discuss preventive medications with a neurologist if attacks exceed 4 days/month',
    ],
    whenToSeeDoctor:
      'Seek emergency care for a sudden "thunderclap" headache, fever with stiff neck, confusion, or new weakness. See a neurologist for frequent or worsening headaches.',
    recommendedSpecialty: 'Neurology',
  },
  {
    slug: 'osteoarthritis',
    name: 'Osteoarthritis',
    scientificName: 'Degenerative joint disease',
    category: 'Orthopedics',
    summary:
      'A progressive joint condition involving gradual breakdown of protective articular cartilage, leading to stiffness and movement discomfort.',
    symptoms: [
      'Joint aching during or after weight-bearing movement',
      'Morning joint stiffness lasting less than 30 minutes',
      'Reduced flexibility and mild joint swelling',
      'Grating sensation (crepitus) during motion',
    ],
    causes: [
      'Age-related wear and tear of joint cartilage',
      'Prior joint injuries or repetitive mechanical stress',
    ],
    riskFactors: [
      'Advancing age and previous sports injuries',
      'Excess body weight increasing load on knees and hips',
      'Genetic predisposition',
    ],
    prevention: [
      'Perform low-impact strengthening exercises (swimming, cycling, physical therapy)',
      'Maintain a healthy weight to reduce joint stress',
      'Use supportive footwear and proper lifting ergonomics',
    ],
    whenToSeeDoctor:
      'Consult an orthopedic specialist if joint pain limits daily walking, wakes you at night, or causes sudden locking or severe swelling.',
    recommendedSpecialty: 'Orthopedics',
  },
  {
    slug: 'type-2-diabetes',
    name: 'Type 2 Diabetes',
    scientificName: 'Diabetes mellitus type 2',
    category: 'Endocrine',
    summary:
      'A chronic metabolic condition characterized by insulin resistance and elevated blood glucose levels requiring ongoing lifestyle and medical management.',
    symptoms: [
      'Increased thirst and frequent urination',
      'Unexplained fatigue and blurred vision',
      'Slow-healing cuts or frequent minor infections',
      'Tingling or numbness in hands and feet over time',
    ],
    causes: [
      'Peripheral insulin resistance in muscle, liver, and fat cells',
      'Gradual decline in pancreatic beta-cell insulin secretion',
    ],
    riskFactors: [
      'Elevated visceral weight and physical inactivity',
      'Family history of type 2 diabetes',
      'History of gestational diabetes or polycystic ovary syndrome',
    ],
    prevention: [
      'Prioritize fiber-rich whole foods and limit refined sugars',
      'Engage in regular brisk walking and resistance exercise',
      'Complete routine HbA1c and fasting glucose screenings',
    ],
    whenToSeeDoctor:
      'Consult a doctor promptly for persistent thirst, blurry vision, or elevated home glucose readings; seek urgent care for extreme drowsiness, vomiting, or confusion.',
    recommendedSpecialty: 'General Medicine',
  },
  {
    slug: 'urinary-tract-infection',
    name: 'Urinary Tract Infection (UTI)',
    scientificName: 'Acute bacterial cystitis',
    category: 'Infectious',
    summary:
      'A bacterial infection affecting the bladder or urethra that causes urinary discomfort and requires targeted clinical evaluation.',
    symptoms: [
      'Burning or stinging sensation during urination',
      'Frequent, urgent need to urinate small amounts',
      'Cloudy or strong-smelling urine',
      'Lower pelvic pressure or mild cramping',
    ],
    causes: [
      'Ascent of bacteria (most commonly Escherichia coli) into the urinary tract',
    ],
    riskFactors: [
      'Female anatomy, dehydration, or holding urine for prolonged periods',
      'Use of certain spermicides or urinary catheters',
    ],
    prevention: [
      'Stay well hydrated throughout the day',
      'Urinate promptly when needed and after sexual activity',
      'Avoid irritating scented hygiene products',
    ],
    whenToSeeDoctor:
      'Seek prompt medical care for fever, chills, flank/back pain, nausea, or blood in urine, as these may indicate kidney involvement requiring urgent antibiotics.',
    recommendedSpecialty: 'General Medicine',
  },
];

export const MEDICINE_SEED_DATA = [
  {
    slug: 'acetaminophen',
    genericName: 'Acetaminophen (Paracetamol)',
    brandNames: ['Tylenol', 'Panadol', 'Calpol'],
    drugClass: 'Analgesic & Antipyretic',
    summary:
      'A widely used over-the-counter pain reliever and fever reducer that acts centrally without significant anti-inflammatory effect.',
    indications: [
      'Mild to moderate headache, muscle aches, and toothache',
      'Fever reduction in viral or bacterial illnesses',
      'Osteoarthritis discomfort',
    ],
    dosageGuidance:
      'Adults typically take 500 mg to 1,000 mg every 4 to 6 hours as needed, never exceeding 3,000–4,000 mg in 24 hours unless directed by a physician. Pediatric doses are strictly weight-based.',
    contraindications: [
      'Severe active liver disease or acute hepatic failure',
      'Known hypersensitivity to acetaminophen',
    ],
    sideEffects: [
      'Generally well tolerated at recommended doses',
      'Rare allergic skin rash',
      'Severe liver toxicity if maximum daily dose is exceeded',
    ],
    interactions: [
      'Alcohol (chronic intake increases hepatotoxicity risk)',
      'Other combination cold/flu products containing acetaminophen',
      'Warfarin (high prolonged doses may increase INR)',
    ],
    warnings: [
      'Check all multi-symptom cold and pain labels to avoid accidental double-dosing.',
      'Seek immediate medical attention in case of suspected overdose, even if symptoms are absent initially.',
    ],
    requiresPrescription: false,
  },
  {
    slug: 'albuterol',
    genericName: 'Albuterol (Salbutamol)',
    brandNames: ['Ventolin HFA', 'ProAir', 'Proventil'],
    drugClass: 'Short-Acting Beta-2 Agonist (Bronchodilator)',
    summary:
      'A fast-acting rescue inhaler medication that relaxes airway smooth muscles within minutes to relieve acute bronchospasm.',
    indications: [
      'Acute asthma symptoms (wheezing, shortness of breath)',
      'Prevention of exercise-induced bronchospasm',
    ],
    dosageGuidance:
      'Typically 1 to 2 inhalations every 4 to 6 hours as needed for acute symptoms, or 15 minutes before exercise as prescribed. Do not exceed prescribed frequency.',
    contraindications: ['Hypersensitivity to albuterol or inhaler excipients'],
    sideEffects: [
      'Mild hand tremor or nervousness',
      'Temporary rapid heartbeat (tachycardia)',
      'Throat irritation',
    ],
    interactions: [
      'Non-selective beta-blockers (may blunt bronchodilation)',
      'Loop/thiazide diuretics (additive potassium lowering)',
      'MAO inhibitors or tricyclic antidepressants (cardiovascular stimulation)',
    ],
    warnings: [
      'Needing a rescue inhaler more than 2 days per week for symptoms indicates poorly controlled asthma—consult your physician.',
      'Seek emergency help if breathing worsens rapidly after inhalation.',
    ],
    requiresPrescription: true,
  },
  {
    slug: 'amoxicillin',
    genericName: 'Amoxicillin',
    brandNames: ['Amoxil', 'Moxatag'],
    drugClass: 'Penicillin Antibiotic',
    summary:
      'A broad-spectrum aminopenicillin antibiotic prescribed to treat confirmed bacterial infections of the respiratory tract, ear, and urinary tract.',
    indications: [
      'Bacterial sinusitis, strep throat, and acute otitis media',
      'Community-acquired pneumonia and susceptible urinary infections',
    ],
    dosageGuidance:
      'Adults are commonly prescribed 500 mg every 8 hours or 875 mg every 12 hours depending on infection severity. Complete the full prescribed course even if you feel better early.',
    contraindications: [
      'History of severe allergic reaction (anaphylaxis) to penicillins or beta-lactam antibiotics',
    ],
    sideEffects: [
      'Mild nausea, loose stools, or abdominal upset',
      'Non-allergic rash (especially if viral mononucleosis is present)',
      'Oral or vaginal yeast overgrowth',
    ],
    interactions: [
      'Warfarin (may potentiate anticoagulation)',
      'Methotrexate (reduced renal clearance)',
      'Allopurinol (higher incidence of skin rash)',
    ],
    warnings: [
      'Never use leftover antibiotics or take them for viral colds/flu.',
      'Stop immediately and seek emergency care if hives, facial swelling, or breathing difficulty occurs.',
    ],
    requiresPrescription: true,
  },
  {
    slug: 'atorvastatin',
    genericName: 'Atorvastatin',
    brandNames: ['Lipitor'],
    drugClass: 'HMG-CoA Reductase Inhibitor (Statin)',
    summary:
      'A prescription lipid-lowering medication that reduces LDL cholesterol and lowers long-term risk of heart attack and stroke.',
    indications: [
      'Hypercholesterolemia and mixed dyslipidemia',
      'Primary and secondary prevention of cardiovascular events',
    ],
    dosageGuidance:
      'Taken once daily (commonly 10 mg to 80 mg) with or without food, as determined by cardiovascular risk assessment and lipid panels.',
    contraindications: [
      'Active liver disease or unexplained persistent elevations in liver transaminases',
      'Pregnancy and breastfeeding',
    ],
    sideEffects: [
      'Mild muscle aches or joint discomfort',
      'Digestive upset or mild fatigue',
      'Mild elevations in liver enzymes or blood glucose',
    ],
    interactions: [
      'Strong CYP3A4 inhibitors (clarithromycin, itraconazole)',
      'Excessive grapefruit juice (>1.2 liters daily)',
      'Cyclosporine and certain antivirals',
    ],
    warnings: [
      'Report unexplained muscle pain, tenderness, or dark urine promptly to your doctor.',
      'Do not discontinue prescribed statin therapy without discussing alternatives with your cardiologist.',
    ],
    requiresPrescription: true,
  },
  {
    slug: 'cetirizine',
    genericName: 'Cetirizine',
    brandNames: ['Zyrtec', 'Reactine'],
    drugClass: 'Second-Generation Antihistamine',
    summary:
      'A once-daily antihistamine that blocks peripheral H1 receptors to relieve allergy symptoms with minimal drowsiness compared to older antihistamines.',
    indications: [
      'Seasonal and perennial allergic rhinitis',
      'Chronic idiopathic urticaria (hives)',
    ],
    dosageGuidance:
      'Adults and children 6 years and older typically take 5 mg to 10 mg once daily. Dose adjustment may be required in significant kidney impairment.',
    contraindications: [
      'Hypersensitivity to cetirizine or hydroxyzine',
      'End-stage renal disease without physician supervision',
    ],
    sideEffects: [
      'Mild drowsiness in sensitive individuals',
      'Dry mouth or mild fatigue',
    ],
    interactions: [
      'Alcohol or sedating medications (may increase drowsiness)',
      'Theophylline (slightly reduced cetirizine clearance)',
    ],
    warnings: [
      'Assess personal alertness before driving or operating machinery after your first dose.',
    ],
    requiresPrescription: false,
  },
  {
    slug: 'ibuprofen',
    genericName: 'Ibuprofen',
    brandNames: ['Advil', 'Motrin', 'Nurofen'],
    drugClass: 'Nonsteroidal Anti-Inflammatory Drug (NSAID)',
    summary:
      'An anti-inflammatory analgesic that inhibits prostaglandin synthesis to reduce pain, swelling, and fever.',
    indications: [
      'Musculoskeletal sprains, osteoarthritis pain, and dental pain',
      'Menstrual cramps and fever reduction',
    ],
    dosageGuidance:
      'Adults typically take 200 mg to 400 mg every 4 to 6 hours with food or milk (maximum 1,200 mg/day OTC unless supervised by a doctor). Use the lowest effective dose for the shortest duration.',
    contraindications: [
      'Active peptic ulcer disease or history of GI bleeding',
      'Severe kidney impairment, severe heart failure, or third trimester of pregnancy',
      'NSAID-induced asthma or aspirin allergy',
    ],
    sideEffects: [
      'Stomach upset, heartburn, or nausea',
      'Increased risk of stomach ulcers with prolonged use',
      'Fluid retention or elevated blood pressure',
    ],
    interactions: [
      'Anticoagulants (warfarin, apixaban) and SSRIs (increased bleeding risk)',
      'ACE inhibitors, ARBs, and diuretics (reduced kidney perfusion)',
      'Lithium and methotrexate (elevated drug levels)',
    ],
    warnings: [
      'Long-term daily NSAID use increases cardiovascular and gastrointestinal bleeding risks.',
      'Seek care promptly for black stools, vomiting blood, or reduced urination.',
    ],
    requiresPrescription: false,
  },
  {
    slug: 'levothyroxine',
    genericName: 'Levothyroxine',
    brandNames: ['Synthroid', 'Euthyrox', 'Levoxyl'],
    drugClass: 'Thyroid Hormone Replacement',
    summary:
      'A synthetic form of thyroxine (T4) prescribed to restore normal thyroid hormone levels in patients with hypothyroidism.',
    indications: [
      'Primary, secondary, or post-surgical hypothyroidism',
      'Thyroid-stimulating hormone (TSH) suppression when clinically indicated',
    ],
    dosageGuidance:
      'Taken once daily on an empty stomach with plain water, 30 to 60 minutes before breakfast. Dosage is individualized based on periodic TSH blood tests.',
    contraindications: [
      'Uncorrected adrenal insufficiency',
      'Acute myocardial infarction or untreated thyrotoxicosis',
    ],
    sideEffects: [
      'Usually minimal when properly dosed',
      'Over-replacement symptoms: palpitations, anxiety, heat intolerance, or insomnia',
    ],
    interactions: [
      'Calcium, iron supplements, and antacids (separate by at least 4 hours)',
      'Proton pump inhibitors (may reduce absorption)',
      'Warfarin (may alter anticoagulant requirements)',
    ],
    warnings: [
      'Keep brand consistency when possible and never adjust your dose without lab monitoring.',
      'Report chest pain or rapid irregular heartbeat to your physician.',
    ],
    requiresPrescription: true,
  },
  {
    slug: 'lisinopril',
    genericName: 'Lisinopril',
    brandNames: ['Prinivil', 'Zestril'],
    drugClass: 'ACE Inhibitor',
    summary:
      'An angiotensin-converting enzyme (ACE) inhibitor that relaxes blood vessels to lower blood pressure and protect cardiac and kidney function.',
    indications: [
      'Hypertension (high blood pressure)',
      'Heart failure with reduced ejection fraction and post-MI protection',
    ],
    dosageGuidance:
      'Typically started at 5 mg to 10 mg once daily and titrated based on blood pressure, kidney function, and serum potassium.',
    contraindications: [
      'Pregnancy (risk of fetal toxicity)',
      'History of angioedema associated with ACE inhibitors',
      'Concurrent use with sacubitril/valsartan (within 36 hours)',
    ],
    sideEffects: [
      'Persistent dry, tickling cough',
      'Dizziness upon standing quickly',
      'Elevated serum potassium (hyperkalemia)',
    ],
    interactions: [
      'Potassium supplements or potassium-sparing diuretics',
      'NSAIDs (may blunt blood pressure lowering and strain kidneys)',
      'Lithium (increased lithium toxicity risk)',
    ],
    warnings: [
      'Seek emergency care immediately if swelling of the lips, tongue, or throat (angioedema) develops.',
      'Discontinue immediately and contact your doctor if pregnancy occurs.',
    ],
    requiresPrescription: true,
  },
  {
    slug: 'metformin',
    genericName: 'Metformin',
    brandNames: ['Glucophage', 'Fortamet'],
    drugClass: 'Biguanide Antidiabetic',
    summary:
      'First-line oral medication for type 2 diabetes that decreases hepatic glucose production and improves insulin sensitivity without causing weight gain.',
    indications: [
      'Management of type 2 diabetes mellitus',
      'Selected cases of prediabetes or PCOS under specialist care',
    ],
    dosageGuidance:
      'Typically initiated at 500 mg once or twice daily with meals to minimize stomach upset; extended-release formulations are taken once daily with dinner.',
    contraindications: [
      'Severe renal impairment (eGFR < 30 mL/min/1.73m²)',
      'Acute or chronic metabolic acidosis',
    ],
    sideEffects: [
      'Mild nausea, abdominal cramping, or loose stools during first 2 weeks',
      'Reduced vitamin B12 levels with long-term therapy',
      'Very rare lactic acidosis in severe kidney/hypoxic illness',
    ],
    interactions: [
      'Iodinated contrast dyes (may require temporary hold around imaging procedures)',
      'Excessive alcohol (raises lactic acidosis risk)',
    ],
    warnings: [
      'Inform your care team you take metformin before undergoing contrast imaging or surgery.',
      'Seek urgent medical care for severe unusual fatigue, rapid breathing, or persistent vomiting.',
    ],
    requiresPrescription: true,
  },
  {
    slug: 'omeprazole',
    genericName: 'Omeprazole',
    brandNames: ['Prilosec', 'Losec'],
    drugClass: 'Proton Pump Inhibitor (PPI)',
    summary:
      'A gastric acid-suppressing medication that blocks proton pumps in stomach parietal cells to heal acid-related irritation.',
    indications: [
      'Gastroesophageal reflux disease (GERD) and erosive esophagitis',
      'Peptic ulcer disease and H. pylori combination regimens',
    ],
    dosageGuidance:
      'Commonly 20 mg once daily taken 30 to 60 minutes before the first meal of the day. Short OTC courses are typically 14 days unless extended by a clinician.',
    contraindications: [
      'Hypersensitivity to proton pump inhibitors',
      'Concurrent use with rilpivirine-containing HIV regimens',
    ],
    sideEffects: [
      'Mild headache or abdominal bloating',
      'Long-term use associated with low magnesium, vitamin B12, or altered gut flora',
    ],
    interactions: [
      'Clopidogrel (may reduce antiplatelet activation)',
      'Methotrexate and digoxin (altered levels)',
      'Iron or levothyroxine (altered absorption)',
    ],
    warnings: [
      'Persistent heartburn lasting more than 3 months or difficulty swallowing warrants medical evaluation rather than continuous self-treatment.',
    ],
    requiresPrescription: false,
  },
];
