import { GoogleGenAI } from '@google/genai';

const CLINICAL_DISCLAIMER =
  'AI-assisted documentation summary only. This output is generated from clinician-entered notes for administrative clarity and does not independently diagnose patients, prescribe treatment, or replace licensed medical judgment.';

export interface ClinicalNoteSummaryResult {
  summary: string;
  keyPoints: string[];
  followUpItems: string[];
  disclaimer: string;
  generatedAt: string;
}

export async function summarizeClinicalNote(input: {
  chiefComplaint?: string;
  clinicalNotes: string;
  assessment?: string;
  treatmentPlan?: string;
}): Promise<ClinicalNoteSummaryResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Secrets. Configure it to use clinical note summarization.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const prompt = [
    'Summarize the following clinician-entered hospital encounter note into structured documentation bullet points.',
    'Do NOT invent clinical findings, diagnoses, or medications not explicitly present in the clinician text.',
    '',
    `Chief Complaint: ${input.chiefComplaint || 'Not specified'}`,
    `Clinical Notes: ${input.clinicalNotes}`,
    `Clinician Assessment: ${input.assessment || 'Not specified'}`,
    `Treatment Plan: ${input.treatmentPlan || 'Not specified'}`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are a clinical documentation assistant inside a hospital EHR. Condense only what the physician explicitly wrote into concise, objective medical chart summaries. Never provide independent medical advice, diagnoses, or new prescriptions.',
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: {
            type: 'string',
            description: 'A concise 2-3 sentence objective summary of the clinician note.',
          },
          keyPoints: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 5 factual key observations or findings explicitly stated by the clinician.',
          },
          followUpItems: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 4 documented follow-up actions, labs, or monitoring instructions.',
          },
        },
        required: ['summary', 'keyPoints', 'followUpItems'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty summary response.');
  }

  const parsed = JSON.parse(rawText) as {
    summary: string;
    keyPoints: string[];
    followUpItems: string[];
  };

  return {
    summary: parsed.summary || 'Summary unavailable.',
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.slice(0, 5) : [],
    followUpItems: Array.isArray(parsed.followUpItems) ? parsed.followUpItems.slice(0, 4) : [],
    disclaimer: CLINICAL_DISCLAIMER,
    generatedAt: new Date().toISOString(),
  };
}
