import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Security headers suitable for embedded preview & clean API behavior
app.disable('x-powered-by');
app.use(express.json({ limit: '24mb' }));

// Shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB decoded limit

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function normalizeIsoDate(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return fallback;
}

function addDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

const parseRequestSchema = z.object({
  filename: z.string().min(1).max(200),
  mimeType: z.literal('application/pdf'),
  base64Data: z.string().min(20).max(22 * 1024 * 1024),
  todayIso: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

const explainRequestSchema = z.object({
  itemType: z.enum(['requirement', 'rubric', 'task']),
  mode: z.enum(['simple', 'steps', 'example']),
  title: z.string().min(1).max(240),
  originalText: z.string().min(1).max(2000),
  assignmentContext: z.string().max(1500).optional().default(''),
});

const parsedAssignmentResponseSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Concise assignment title extracted from the PDF.',
    },
    courseCode: {
      type: 'string',
      description: 'Course code or subject identifier if present, else empty string.',
    },
    overviewSummary: {
      type: 'string',
      description:
        'A crystal-clear, plain-English 2-4 sentence summary explaining what students actually need to build or submit and why it matters.',
    },
    finalDeadline: {
      type: 'string',
      description: 'Final submission date in YYYY-MM-DD format if stated, else empty string.',
    },
    keyDeadlines: {
      type: 'array',
      description: 'Chronological milestones, checkpoints, drafts, presentations, and final submission dates.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          date: { type: 'string', description: 'YYYY-MM-DD format if stated or inferred relative to final deadline.' },
          type: {
            type: 'string',
            enum: ['checkpoint', 'draft', 'presentation', 'submission'],
          },
          description: { type: 'string' },
        },
        required: ['label', 'date', 'type', 'description'],
      },
    },
    requirements: {
      type: 'array',
      description: 'Every distinct assignment requirement translated into easy-to-understand language.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          originalText: { type: 'string', description: 'Faithful concise wording from the PDF.' },
          plainExplanation: {
            type: 'string',
            description: 'Everyday, jargon-free explanation of what this requirement actually means.',
          },
          actionTip: {
            type: 'string',
            description: 'Concrete tip for checking off this requirement with confidence.',
          },
        },
        required: ['title', 'originalText', 'plainExplanation', 'actionTip'],
      },
    },
    rubrics: {
      type: 'array',
      description: 'Grading rubric criteria with clear plain-English explanations and scoring tips.',
      items: {
        type: 'object',
        properties: {
          criterion: { type: 'string' },
          weightPercent: { type: 'number', description: 'Numeric percentage weight (e.g., 25 for 25%).' },
          originalDescription: { type: 'string' },
          plainExplanation: {
            type: 'string',
            description: 'Plain-English translation of what graders are truly evaluating.',
          },
          fullMarksGuide: {
            type: 'string',
            description: 'Specific concrete behaviors that earn the highest grade band.',
          },
          commonPitfall: {
            type: 'string',
            description: 'Common mistake students make that costs marks on this criterion.',
          },
        },
        required: [
          'criterion',
          'weightPercent',
          'originalDescription',
          'plainExplanation',
          'fullMarksGuide',
          'commonPitfall',
        ],
      },
    },
    tasks: {
      type: 'array',
      description: 'Actionable checklist tasks ordered logically from start to final submission (6 to 18 tasks).',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          phase: {
            type: 'string',
            description: 'Short phase label such as Planning, Research, Build, Writing, Review, or Submission.',
          },
          description: { type: 'string' },
          plainExplanation: {
            type: 'string',
            description: 'Clear student-friendly explanation of how to tackle this task.',
          },
          rubricCriterion: {
            type: 'string',
            description: 'Matching rubric criterion name, or empty string.',
          },
          deliverable: {
            type: 'string',
            description: 'Concrete tangible output produced when this task is complete.',
          },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          estimatedHours: { type: 'number' },
          startOffsetDays: {
            type: 'number',
            description: 'Days after today (0 or greater) when this task should start.',
          },
          durationDays: {
            type: 'number',
            description: 'Estimated calendar days span (at least 1).',
          },
          dueDate: {
            type: 'string',
            description: 'Specific ISO YYYY-MM-DD due date if explicitly stated in PDF, else empty string.',
          },
        },
        required: [
          'title',
          'phase',
          'description',
          'plainExplanation',
          'rubricCriterion',
          'deliverable',
          'priority',
          'estimatedHours',
          'startOffsetDays',
          'durationDays',
          'dueDate',
        ],
      },
    },
  },
  required: [
    'title',
    'courseCode',
    'overviewSummary',
    'finalDeadline',
    'keyDeadlines',
    'requirements',
    'rubrics',
    'tasks',
  ],
};

function sanitizeApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Please verify your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 502,
      message: 'The document analysis service returned a model lookup error.',
    };
  }
  return {
    status: 500,
    message: 'Could not process the assignment PDF right now. Please check the file and retry.',
  };
}

function getBaseTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

app.post('/api/parse-assignment', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Gemini API key is not configured. Check Settings > Secrets.',
    });
  }

  const parsedInput = parseRequestSchema.safeParse(req.body);
  if (!parsedInput.success) {
    return res.status(400).json({
      error: 'Please upload a valid PDF file under 15 MB.',
    });
  }

  const { filename, base64Data, todayIso } = parsedInput.data;
  const cleanBase64 = base64Data.replace(/^data:application\/pdf;base64,/, '').trim();

  let buffer: Buffer;
  try {
    buffer = Buffer.from(cleanBase64, 'base64');
  } catch {
    return res.status(400).json({ error: 'Invalid PDF encoding.' });
  }

  if (buffer.length === 0 || buffer.length > MAX_PDF_BYTES) {
    return res.status(400).json({
      error: 'PDF must be non-empty and under 15 MB.',
    });
  }

  // Verify PDF magic header (%PDF-)
  const header = buffer.subarray(0, 5).toString('ascii');
  if (!header.startsWith('%PDF-')) {
    return res.status(400).json({
      error: 'The uploaded file does not appear to be a valid PDF document.',
    });
  }

  const referenceToday = todayIso || getBaseTodayIso();

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an academic planning specialist who helps university and high school students understand assignment briefs clearly and manage group projects calmly. Read the entire PDF carefully. Translate academic jargon into plain, concrete, encouraging everyday English so anyone immediately knows what to do and how to earn full marks. Ensure rubric weights reflect the PDF (or estimate balanced weights summing to 100 if omitted) and schedule tasks realistically leading up to the final deadline.',
      input: [
        {
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanBase64,
        },
        {
          type: 'text',
          text: `Today's date is ${referenceToday}. Carefully read this assignment instruction PDF ("${filename}") and extract:
1. Assignment title, course code, plain-English overview summary, and final deadline (YYYY-MM-DD; if the PDF omits a year or deadline, choose a realistic date 21 days from ${referenceToday} and note it in the overview).
2. All key deadlines and milestones chronologically.
3. Every assignment requirement with both its concise original wording AND a crystal-clear plain-English explanation plus a practical action tip.
4. Every grading rubric criterion with weight %, original wording, plain-English explanation of what graders actually check, concrete advice to earn full marks, and the most common pitfall to avoid.
5. An actionable, logically ordered checklist of 8 to 16 tasks (grouped into concise phases like Planning, Research, Build, Writing, Review, Submission) with start offsets, durations, realistic estimated hours, deliverables, priority, and linked rubric criteria.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: parsedAssignmentResponseSchema,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({
        error: 'The PDF did not yield readable assignment instructions. Try a text-based PDF.',
      });
    }

    const rawData = JSON.parse(rawText) as Record<string, unknown>;
    const defaultFinal = addDays(referenceToday, 21);
    const finalDeadline = normalizeIsoDate(rawData.finalDeadline, defaultFinal);

    const rawDeadlines = Array.isArray(rawData.keyDeadlines) ? rawData.keyDeadlines : [];
    const keyDeadlines = rawDeadlines.slice(0, 20).map((d, idx) => {
      const item = (d ?? {}) as Record<string, unknown>;
      const typeVal = String(item.type || 'checkpoint');
      const allowedType = ['checkpoint', 'draft', 'presentation', 'submission'].includes(typeVal)
        ? typeVal
        : 'checkpoint';
      return {
        id: `dl-${idx + 1}`,
        label: clampString(item.label, 120) || `Milestone ${idx + 1}`,
        date: normalizeIsoDate(item.date, finalDeadline),
        type: allowedType,
        description: clampString(item.description, 400),
      };
    });

    const rawReqs = Array.isArray(rawData.requirements) ? rawData.requirements : [];
    const requirements = rawReqs.slice(0, 40).map((r, idx) => {
      const item = (r ?? {}) as Record<string, unknown>;
      return {
        id: `req-${idx + 1}`,
        title: clampString(item.title, 160) || `Requirement ${idx + 1}`,
        originalText: clampString(item.originalText, 700),
        plainExplanation: clampString(item.plainExplanation, 700),
        actionTip: clampString(item.actionTip, 400),
        checked: false,
      };
    });

    const rawRubrics = Array.isArray(rawData.rubrics) ? rawData.rubrics : [];
    const rubrics = rawRubrics.slice(0, 30).map((rb, idx) => {
      const item = (rb ?? {}) as Record<string, unknown>;
      const weight = Number(item.weightPercent);
      return {
        id: `rub-${idx + 1}`,
        criterion: clampString(item.criterion, 160) || `Criterion ${idx + 1}`,
        weightPercent: Number.isFinite(weight) && weight >= 0 && weight <= 100 ? Math.round(weight) : 0,
        originalDescription: clampString(item.originalDescription, 700),
        plainExplanation: clampString(item.plainExplanation, 700),
        fullMarksGuide: clampString(item.fullMarksGuide, 600),
        commonPitfall: clampString(item.commonPitfall, 500),
      };
    });

    const rawTasks = Array.isArray(rawData.tasks) ? rawData.tasks : [];
    const tasks = rawTasks.slice(0, 40).map((t, idx) => {
      const item = (t ?? {}) as Record<string, unknown>;
      const priorityVal = String(item.priority || 'medium');
      const priority = ['high', 'medium', 'low'].includes(priorityVal) ? priorityVal : 'medium';
      const est = Number(item.estimatedHours);
      const estimatedHours = Number.isFinite(est) && est >= 0 && est <= 500 ? Math.round(est * 10) / 10 : 2;
      const offsetRaw = Number(item.startOffsetDays);
      const offsetDays = Number.isFinite(offsetRaw) ? Math.max(0, Math.min(180, Math.round(offsetRaw))) : idx;
      const durRaw = Number(item.durationDays);
      const durationDays = Number.isFinite(durRaw) ? Math.max(1, Math.min(90, Math.round(durRaw))) : 3;

      const explicitDue = normalizeIsoDate(item.dueDate, '');
      const calculatedStart = addDays(referenceToday, offsetDays);
      const calculatedDue = explicitDue || addDays(calculatedStart, durationDays - 1);
      const clampedDue = calculatedDue > finalDeadline ? finalDeadline : calculatedDue;
      const clampedStart = calculatedStart > clampedDue ? clampedDue : calculatedStart;

      return {
        title: clampString(item.title, 200) || `Task ${idx + 1}`,
        phase: clampString(item.phase, 80) || 'Planning',
        description: clampString(item.description, 1400),
        plainExplanation: clampString(item.plainExplanation, 1400),
        rubricCriterion: clampString(item.rubricCriterion, 160),
        deliverable: clampString(item.deliverable, 280),
        priority,
        estimatedHours,
        startDate: clampedStart,
        dueDate: clampedDue,
        order: idx,
      };
    });

    return res.json({
      title: clampString(rawData.title, 200) || filename.replace(/\.pdf$/i, ''),
      courseCode: clampString(rawData.courseCode, 60),
      overviewSummary:
        clampString(rawData.overviewSummary, 2400) ||
        'Review the checklist, requirements, and grading rubric extracted from your assignment PDF.',
      sourceFileName: clampString(filename, 200),
      finalDeadline,
      keyDeadlines,
      requirements,
      rubrics,
      tasks,
    });
  } catch (err) {
    console.error('Error parsing assignment PDF:', err);
    const { status, message } = sanitizeApiError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/explain-item', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Gemini API key is not configured. Check Settings > Secrets.',
    });
  }

  const parsed = explainRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid explanation request.' });
  }

  const { itemType, mode, title, originalText, assignmentContext } = parsed.data;
  const modePrompt =
    mode === 'simple'
      ? 'Rewrite this in super clear, everyday plain English (2-4 short sentences) as if explaining it to a teammate who skimmed the brief. Zero academic jargon.'
      : mode === 'steps'
        ? 'Turn this into 3-5 crisp, numbered actionable steps a student team can follow right away.'
        : 'Give one short, concrete example showing what a strong submission looks like for this item versus a weak submission.';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a helpful academic mentor who turns dense assignment instructions into clear, plain-language advice. Keep answers concise, practical, and free of markdown heading bloat or buzzwords.',
      input: `Assignment context: ${assignmentContext || 'University group assignment'}\nItem type: ${itemType}\nTitle: ${title}\nOriginal wording: ${originalText}\n\nRequest: ${modePrompt}`,
      store: false,
    });

    const explanation = interaction.output_text?.trim();
    if (!explanation) {
      return res.status(502).json({ error: 'No explanation generated. Please try again.' });
    }

    return res.json({ explanation: clampString(explanation, 1500) });
  } catch (err) {
    console.error('Error explaining assignment item:', err);
    const { status, message } = sanitizeApiError(err);
    return res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefMap server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BriefMap server:', err);
  process.exit(1);
});
