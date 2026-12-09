import { prisma } from '../../config/db.js';
import { env } from '../../config/env.js';
import {
  detectEmergencyRedFlags,
  detectPrescriptionRequest,
  MEDICAL_SYSTEM_PROMPT,
  PERSISTENT_MEDICAL_DISCLAIMER,
  recommendSpecialtiesFromText,
  scrubPhiFromText,
  type EmergencyCheckResult,
  type SpecialtyMatch,
} from './ai.safety.js';
import type { AiChatRequestInput } from './ai.validation.js';

export interface TriageRelatedDisease {
  slug: string;
  name: string;
  category: string;
}

export interface TriageRelatedMedicine {
  slug: string;
  genericName: string;
  drugClass: string;
}

export interface TriageSpecialtyRecommendation extends SpecialtyMatch {
  verifiedDoctorCount: number;
}

export interface TriageEvaluation {
  isEmergency: boolean;
  emergency: EmergencyCheckResult;
  isPrescriptionBlocked: boolean;
  recommendedSpecialties: TriageSpecialtyRecommendation[];
  relatedDiseases: TriageRelatedDisease[];
  relatedMedicines: TriageRelatedMedicine[];
  disclaimer: string;
  reply: string;
  provider: 'emergency_guardrail' | 'external_llm' | 'clinical_triage_engine';
}

const STOP_WORDS = new Set([
  'have', 'having', 'with', 'this', 'that', 'from', 'been', 'feel', 'feeling',
  'about', 'what', 'when', 'where', 'which', 'could', 'would', 'should', 'there',
  'their', 'some', 'very', 'much', 'more', 'days', 'week', 'weeks', 'since',
  'pain', 'take', 'taking', 'please', 'help', 'doctor', 'symptoms', 'symptom',
]);

function extractSearchTerms(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 5);
}

async function fetchContextualMatches(
  text: string,
  specialties: SpecialtyMatch[]
): Promise<{
  recommendedSpecialties: TriageSpecialtyRecommendation[];
  relatedDiseases: TriageRelatedDisease[];
  relatedMedicines: TriageRelatedMedicine[];
}> {
  const terms = extractSearchTerms(text);

  const [diseases, medicines, specialtyCounts] = await Promise.all([
    terms.length > 0
      ? prisma.diseaseArticle.findMany({
          where: {
            reviewStatus: 'PUBLISHED',
            OR: terms.flatMap((t) => [
              { name: { contains: t, mode: 'insensitive' as const } },
              { summary: { contains: t, mode: 'insensitive' as const } },
              { category: { contains: t, mode: 'insensitive' as const } },
            ]),
          },
          take: 3,
          select: { slug: true, name: true, category: true },
        })
      : Promise.resolve([]),
    terms.length > 0
      ? prisma.medicineArticle.findMany({
          where: {
            reviewStatus: 'PUBLISHED',
            OR: terms.flatMap((t) => [
              { genericName: { contains: t, mode: 'insensitive' as const } },
              { summary: { contains: t, mode: 'insensitive' as const } },
            ]),
          },
          take: 2,
          select: { slug: true, genericName: true, drugClass: true },
        })
      : Promise.resolve([]),
    Promise.all(
      specialties.map(async (s) => {
        const count = await prisma.doctorProfile.count({
          where: {
            verificationStatus: 'VERIFIED',
            specialization: { equals: s.specialty, mode: 'insensitive' },
            user: { status: 'ACTIVE', role: 'DOCTOR' },
          },
        });
        return { ...s, verifiedDoctorCount: count };
      })
    ),
  ]);

  return {
    recommendedSpecialties: specialtyCounts,
    relatedDiseases: diseases,
    relatedMedicines: medicines,
  };
}

export function buildStructuredTriageReply(params: {
  message: string;
  isPrescriptionBlocked: boolean;
  recommendedSpecialties: TriageSpecialtyRecommendation[];
  relatedDiseases: TriageRelatedDisease[];
}): string {
  const sections: string[] = [];

  if (params.isPrescriptionBlocked) {
    sections.push(
      'I cannot prescribe medications, recommend specific prescription dosages, or advise you to start or stop a prescribed medicine. A licensed clinician or pharmacist needs to review your medical history and current medications before making any treatment decisions.'
    );
  } else {
    sections.push(
      'Thank you for sharing how you are feeling. While I cannot provide a medical diagnosis, here are helpful next steps and questions to consider before speaking with a clinician:'
    );
  }

  sections.push(
    [
      '**Helpful Details to Note for Your Doctor:**',
      '- **Onset & Duration:** When did these symptoms start, and are they constant or intermittent?',
      '- **Severity & Triggers:** What makes them better or worse (rest, food, exertion, environment)?',
      '- **Associated Signs:** Have you noticed a fever, rash, dizziness, or changes in appetite/sleep?',
    ].join('\n')
  );

  if (params.relatedDiseases.length > 0) {
    const articleLines = params.relatedDiseases.map(
      (d) => `- **${d.name}** (${d.category}) — available in our Disease Encyclopedia for educational reading`
    );
    sections.push(['**Related Educational Topics:**', ...articleLines].join('\n'));
  }

  const primarySpec = params.recommendedSpecialties[0];
  if (primarySpec) {
    sections.push(
      `**Suggested Specialist Consultation:** Consider booking a visit with **${primarySpec.specialty}** (${primarySpec.reason}).`
    );
  }

  sections.push(
    '**When to Seek Urgent Care:** Seek immediate in-person emergency care if you develop severe chest pain, trouble breathing, sudden weakness/slurred speech, high persistent fever, or rapidly worsening symptoms.'
  );

  return sections.join('\n\n');
}

export async function evaluateTriageContext(
  input: AiChatRequestInput,
  userIdentifiers: string[] = []
): Promise<{
  emergency: EmergencyCheckResult;
  isPrescriptionBlocked: boolean;
  recommendedSpecialties: TriageSpecialtyRecommendation[];
  relatedDiseases: TriageRelatedDisease[];
  relatedMedicines: TriageRelatedMedicine[];
  scrubbedMessage: string;
  scrubbedHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
}> {
  // Check both current message and recent user messages for red flags
  const combinedUserText = [
    ...input.history.filter((m) => m.role === 'user').slice(-2).map((m) => m.content),
    input.message,
  ].join(' ');

  const emergency = detectEmergencyRedFlags(input.message);
  if (emergency.isEmergency) {
    return {
      emergency,
      isPrescriptionBlocked: false,
      recommendedSpecialties: [],
      relatedDiseases: [],
      relatedMedicines: [],
      scrubbedMessage: scrubPhiFromText(input.message, userIdentifiers),
      scrubbedHistory: [],
    };
  }

  const isPrescriptionBlocked = detectPrescriptionRequest(input.message);
  const rawSpecialties = recommendSpecialtiesFromText(combinedUserText);

  const matches = await fetchContextualMatches(combinedUserText, rawSpecialties);

  return {
    emergency,
    isPrescriptionBlocked,
    ...matches,
    scrubbedMessage: scrubPhiFromText(input.message, userIdentifiers),
    scrubbedHistory: input.history.map((m) => ({
      role: m.role,
      content: scrubPhiFromText(m.content, userIdentifiers),
    })),
  };
}

export async function runTriageNonStreaming(
  input: AiChatRequestInput,
  userIdentifiers: string[] = []
): Promise<TriageEvaluation> {
  const ctx = await evaluateTriageContext(input, userIdentifiers);

  if (ctx.emergency.isEmergency) {
    return {
      isEmergency: true,
      emergency: ctx.emergency,
      isPrescriptionBlocked: false,
      recommendedSpecialties: [],
      relatedDiseases: [],
      relatedMedicines: [],
      disclaimer: PERSISTENT_MEDICAL_DISCLAIMER,
      reply: ctx.emergency.emergencyInstructions || 'Please call emergency services immediately.',
      provider: 'emergency_guardrail',
    };
  }

  // If external LLM key is configured, attempt completion with scrubbed PHI
  if (env.AI_PROVIDER_API_KEY) {
    try {
      const baseUrl = (env.AI_PROVIDER_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
      const llmRes = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.AI_PROVIDER_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          temperature: 0.3,
          max_tokens: 600,
          messages: [
            { role: 'system', content: MEDICAL_SYSTEM_PROMPT },
            ...ctx.scrubbedHistory,
            { role: 'user', content: ctx.scrubbedMessage },
          ],
        }),
      });

      if (llmRes.ok) {
        const json = (await llmRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const llmText = json.choices?.[0]?.message?.content?.trim();
        if (llmText) {
          return {
            isEmergency: false,
            emergency: ctx.emergency,
            isPrescriptionBlocked: ctx.isPrescriptionBlocked,
            recommendedSpecialties: ctx.recommendedSpecialties,
            relatedDiseases: ctx.relatedDiseases,
            relatedMedicines: ctx.relatedMedicines,
            disclaimer: PERSISTENT_MEDICAL_DISCLAIMER,
            reply: llmText,
            provider: 'external_llm',
          };
        }
      }
    } catch {
      // Fallback cleanly to built-in clinical triage engine
    }
  }

  const reply = buildStructuredTriageReply({
    message: input.message,
    isPrescriptionBlocked: ctx.isPrescriptionBlocked,
    recommendedSpecialties: ctx.recommendedSpecialties,
    relatedDiseases: ctx.relatedDiseases,
  });

  return {
    isEmergency: false,
    emergency: ctx.emergency,
    isPrescriptionBlocked: ctx.isPrescriptionBlocked,
    recommendedSpecialties: ctx.recommendedSpecialties,
    relatedDiseases: ctx.relatedDiseases,
    relatedMedicines: ctx.relatedMedicines,
    disclaimer: PERSISTENT_MEDICAL_DISCLAIMER,
    reply,
    provider: 'clinical_triage_engine',
  };
}

/**
 * Streams LLM chunks when AI_PROVIDER_API_KEY is available, or streams the structured
 * clinical triage engine response chunk-by-chunk over SSE.
 */
export async function streamTriageTokens(params: {
  input: AiChatRequestInput;
  userIdentifiers: string[];
  onMeta: (meta: {
    isEmergency: boolean;
    emergency: EmergencyCheckResult;
    isPrescriptionBlocked: boolean;
    recommendedSpecialties: TriageSpecialtyRecommendation[];
    relatedDiseases: TriageRelatedDisease[];
    relatedMedicines: TriageRelatedMedicine[];
    disclaimer: string;
  }) => void;
  onDelta: (chunk: string) => void;
}): Promise<void> {
  const ctx = await evaluateTriageContext(params.input, params.userIdentifiers);

  params.onMeta({
    isEmergency: ctx.emergency.isEmergency,
    emergency: ctx.emergency,
    isPrescriptionBlocked: ctx.isPrescriptionBlocked,
    recommendedSpecialties: ctx.recommendedSpecialties,
    relatedDiseases: ctx.relatedDiseases,
    relatedMedicines: ctx.relatedMedicines,
    disclaimer: PERSISTENT_MEDICAL_DISCLAIMER,
  });

  if (ctx.emergency.isEmergency) {
    params.onDelta(
      ctx.emergency.emergencyInstructions || 'Please call emergency services immediately.'
    );
    return;
  }

  if (env.AI_PROVIDER_API_KEY) {
    try {
      const baseUrl = (env.AI_PROVIDER_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
      const llmRes = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.AI_PROVIDER_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          temperature: 0.3,
          max_tokens: 600,
          stream: true,
          messages: [
            { role: 'system', content: MEDICAL_SYSTEM_PROMPT },
            ...ctx.scrubbedHistory,
            { role: 'user', content: ctx.scrubbedMessage },
          ],
        }),
      });

      if (llmRes.ok && llmRes.body) {
        const reader = llmRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (payload === '[DONE]') return;
            try {
              const parsed = JSON.parse(payload) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const deltaText = parsed.choices?.[0]?.delta?.content;
              if (deltaText) {
                params.onDelta(deltaText);
              }
            } catch {
              // Ignore partial SSE JSON lines
            }
          }
        }
        return;
      }
    } catch {
      // Fallback to structured triage response below
    }
  }

  const reply = buildStructuredTriageReply({
    message: params.input.message,
    isPrescriptionBlocked: ctx.isPrescriptionBlocked,
    recommendedSpecialties: ctx.recommendedSpecialties,
    relatedDiseases: ctx.relatedDiseases,
  });

  // Stream in natural word-group chunks for smooth progressive UI rendering
  const tokens = reply.split(/(?<=\s)/);
  const chunkSize = 4;
  for (let i = 0; i < tokens.length; i += chunkSize) {
    params.onDelta(tokens.slice(i, i + chunkSize).join(''));
    await new Promise((r) => setTimeout(r, 15));
  }
}
