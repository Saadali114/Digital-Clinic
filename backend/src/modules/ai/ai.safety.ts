export const PERSISTENT_MEDICAL_DISCLAIMER =
  'MediConnect AI Assistant is for informational and triage purposes only. It does not replace professional medical judgment. In emergencies, call your local emergency number immediately.';

export const MEDICAL_SYSTEM_PROMPT = `You are MediConnect AI Health Assistant, an educational clinical triage companion.
STRICT NON-NEGOTIABLE SAFETY RULES:
1. NEVER provide a definitive medical diagnosis. Use educational, non-diagnostic language ("possible considerations to discuss with a doctor", "could be associated with").
2. NEVER prescribe medications, write prescriptions, recommend specific prescription dosages, or instruct a patient to start or stop a prescribed medication.
3. ALWAYS advise consulting a licensed healthcare professional for clinical evaluation.
4. If any life-threatening emergency symptoms are described (severe chest pain, stroke signs, severe difficulty breathing, anaphylaxis, uncontrolled bleeding, or self-harm), IMMEDIATELY halt triage and instruct the user to call emergency services (911 / 112 / 999) or go to the nearest emergency department.
5. Keep responses concise, empathetic, structured, and focused on symptom exploration (onset, duration, severity, associated symptoms) and appropriate specialist routing.`;

export interface EmergencyCheckResult {
  isEmergency: boolean;
  category: string | null;
  matchedSignals: string[];
  emergencyTitle: string | null;
  emergencyInstructions: string | null;
}

interface EmergencyRule {
  category: string;
  title: string;
  patterns: RegExp[];
  instructions: string;
}

const EMERGENCY_RULES: EmergencyRule[] = [
  {
    category: 'MENTAL_HEALTH_CRISIS',
    title: 'Immediate Crisis & Safety Support Needed',
    patterns: [
      /\b(suicide|suicidal|kill myself|end my life|want to die|self[- ]harm|hurt myself)\b/i,
      /\b(overdose|overdosing|took too many pills)\b/i,
    ],
    instructions:
      'If you are experiencing thoughts of self-harm, suicide, or an overdose, please stop and seek immediate help right now. Call your local emergency number (911 / 112 / 999) or reach the Suicide & Crisis Lifeline by calling or texting 988 (US/Canada) or contacting your nearest emergency department immediately.',
  },
  {
    category: 'CARDIAC_EMERGENCY',
    title: 'Potential Cardiac Emergency Detected',
    patterns: [
      /\b(crushing|severe|acute|sudden|intense|tight)\b.{0,30}\b(chest pain|chest pressure|chest tightness)\b/i,
      /\b(chest pain|chest pressure)\b.{0,40}\b(left arm|jaw|back|sweating|shortness of breath|nausea|dizzy|radiat)/i,
      /\b(heart attack|cardiac arrest)\b/i,
    ],
    instructions:
      'Severe or radiating chest pain/pressure can indicate a life-threatening cardiac emergency. Stop standard triage and call emergency services (911 / 112 / 999) or go to the nearest emergency department immediately. Do not drive yourself.',
  },
  {
    category: 'STROKE_FAST',
    title: 'Potential Stroke Symptoms Detected',
    patterns: [
      /\b(facial drooping|face drooping|drooping face|slurred speech|trouble speaking|sudden confusion)\b/i,
      /\b(sudden numbness|sudden weakness|one side of (my|the) body|cannot move (my|one) arm)\b/i,
      /\b(having a stroke|signs of stroke)\b/i,
    ],
    instructions:
      'Sudden facial drooping, slurred speech, or one-sided weakness/numbness are urgent warning signs of a stroke. Call emergency services (911 / 112 / 999) immediately—rapid emergency treatment is critical.',
  },
  {
    category: 'AIRWAY_ANAPHYLAXIS',
    title: 'Severe Breathing / Anaphylaxis Emergency Detected',
    patterns: [
      /\b(can'?t breathe|cannot breathe|unable to breathe|gasping for air|choking|stopped breathing)\b/i,
      /\b(throat (is )?swelling|tongue swelling|lips turning blue|bluish lips|anaphylaxis|severe allergic reaction)\b/i,
    ],
    instructions:
      'Severe difficulty breathing, airway/tongue swelling, or bluish lips require immediate emergency intervention. Call 911 / 112 / 999 right away (and use a prescribed epinephrine auto-injector if available).',
  },
  {
    category: 'SEVERE_TRAUMA_BLEEDING',
    title: 'Severe Bleeding or Loss of Consciousness Detected',
    patterns: [
      /\b(uncontrolled bleeding|severe bleeding|won'?t stop bleeding|coughing up blood|vomiting blood)\b/i,
      /\b(unconscious|unresponsive|passed out|active seizure|having a seizure)\b/i,
    ],
    instructions:
      'Uncontrolled bleeding, vomiting/coughing blood, seizures, or loss of consciousness require urgent emergency care. Call emergency services (911 / 112 / 999) or proceed to the nearest emergency room immediately.',
  },
];

/**
 * Deterministic red-flag emergency symptom detector.
 * Evaluates user input prior to any LLM call and halts standard triage if triggered.
 */
export function detectEmergencyRedFlags(text: string): EmergencyCheckResult {
  const matchedSignals: string[] = [];

  for (const rule of EMERGENCY_RULES) {
    for (const pattern of rule.patterns) {
      const match = text.match(pattern);
      if (match) {
        matchedSignals.push(match[0]);
        return {
          isEmergency: true,
          category: rule.category,
          matchedSignals,
          emergencyTitle: rule.title,
          emergencyInstructions: rule.instructions,
        };
      }
    }
  }

  return {
    isEmergency: false,
    category: null,
    matchedSignals: [],
    emergencyTitle: null,
    emergencyInstructions: null,
  };
}

const PRESCRIPTION_REQUEST_PATTERNS: RegExp[] = [
  /\b(prescribe|write (me )?a prescription|give me a prescription|rx for)\b/i,
  /\b(what dose|what dosage|how many mg|how much .* should i take|dosage of)\b/i,
  /\b(should i stop taking|can i stop my|change my dose|double my dose)\b/i,
];

export function detectPrescriptionRequest(text: string): boolean {
  return PRESCRIPTION_REQUEST_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Strips raw PII/PHI identifiers (emails, phone numbers, SSN/ID digits, and known user names)
 * before forwarding text to any external LLM gateway.
 */
export function scrubPhiFromText(
  text: string,
  knownIdentifiers: string[] = []
): string {
  let scrubbed = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/g, '[REDACTED_PHONE]')
    .replace(/\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/\b\d{9,16}\b/g, '[REDACTED_NUMBER]');

  for (const raw of knownIdentifiers) {
    const trimmed = raw.trim();
    if (trimmed.length >= 3) {
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      scrubbed = scrubbed.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '[REDACTED_NAME]');
    }
  }

  return scrubbed;
}

export interface SpecialtyMatch {
  specialty: string;
  reason: string;
}

const SPECIALTY_RULES: Array<{
  specialty: string;
  reason: string;
  keywords: RegExp;
}> = [
  {
    specialty: 'Cardiology',
    reason: 'Heart rhythm, blood pressure, or mild cardiovascular concerns',
    keywords: /\b(blood pressure|hypertension|palpitation|heart rate|cholesterol|cardiac|pulse|ankle swelling)\b/i,
  },
  {
    specialty: 'Dermatology',
    reason: 'Skin rashes, eczema, acne, itching, or dermatological evaluations',
    keywords: /\b(rash|skin|itch|itching|eczema|dermatitis|hives|acne|mole|dry patches|psoriasis)\b/i,
  },
  {
    specialty: 'Neurology',
    reason: 'Headaches, migraines, nerve tingling, or dizziness evaluation',
    keywords: /\b(migraine|headache|aura|dizziness|vertigo|tingling|numbness|nerve|memory|tremor)\b/i,
  },
  {
    specialty: 'Orthopedics',
    reason: 'Joint pain, bone, muscle sprains, back pain, or mobility concerns',
    keywords: /\b(joint|knee|shoulder|back pain|spine|arthritis|sprain|fracture|muscle pain|stiffness)\b/i,
  },
  {
    specialty: 'Pediatrics',
    reason: 'Child and adolescent health evaluation',
    keywords: /\b(child|kid|toddler|infant|baby|son|daughter|pediatric)\b/i,
  },
  {
    specialty: 'General Medicine',
    reason: 'Primary care assessment, fever, respiratory symptoms, digestion, or lab screening',
    keywords: /\b(fever|cough|cold|flu|sore throat|asthma|wheezing|allergy|stomach|heartburn|reflux|gerd|fatigue|diabetes|urine|urinary|thyroid|anemia)\b/i,
  },
];

export function recommendSpecialtiesFromText(text: string): SpecialtyMatch[] {
  const matches: SpecialtyMatch[] = [];
  for (const rule of SPECIALTY_RULES) {
    if (rule.keywords.test(text)) {
      matches.push({ specialty: rule.specialty, reason: rule.reason });
    }
  }

  if (matches.length === 0) {
    matches.push({
      specialty: 'General Medicine',
      reason: 'Initial primary care evaluation and specialist referral guidance',
    });
  }

  return matches.slice(0, 3);
}
