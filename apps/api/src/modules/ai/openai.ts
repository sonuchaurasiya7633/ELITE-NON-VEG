import { env } from '../../config/env.js';
import { AiUsageLogModel } from '../../database/models/index.js';
import { getIstClock } from '../operations/seafoodPolicy.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface AskOptions {
  feature: 'CUSTOMER_ASSISTANT' | 'ADMIN_ASSISTANT' | 'CONTENT_WRITER';
  messages: ChatMessage[];
  /** JSON schema the answer must follow. Without it the answer is plain text. */
  schema?: object;
  userId?: string;
  /** For long texts. The default suits chat answers. */
  maxTokens?: number;
}

const TIMEOUT_MS = 20000;
const LONG_TEXT_TIMEOUT_MS = 90000;
const MAX_ANSWER_TOKENS = 700;

/** US dollars per million tokens. An unknown model counts as expensive, so the daily budget is never passed by much. */
function tokenPrice(model: string) {
  if (/^gpt-4o-mini/.test(model)) return { input: 0.15, output: 0.6 };
  return { input: 5, output: 25 };
}

async function spentTodayUsd(): Promise<number> {
  const since = new Date(`${getIstClock().todayIso}T00:00:00+05:30`);
  const [sum] = await AiUsageLogModel.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: null, usd: { $sum: '$estimatedCostUsd' } } },
  ]);
  return sum?.usd || 0;
}

/**
 * Asks OpenAI. Returns null when there is no key, the daily budget (AI_DAILY_BUDGET_USD) is used up or
 * OpenAI does not answer, so the caller can fall back to a ready-made reply.
 */
export async function askOpenAi({ feature, messages, schema, userId, maxTokens = MAX_ANSWER_TOKENS }: AskOptions): Promise<string | null> {
  if (!env.openaiApiKey) return null;
  if ((await spentTodayUsd()) >= env.aiDailyBudgetUsd) {
    console.warn('[AI] daily budget is used up');
    return null;
  }

  const model = env.openaiModel;
  let answer: string | null = null;
  let usage = { prompt_tokens: 0, completion_tokens: 0 };
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.openaiApiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(maxTokens > MAX_ANSWER_TOKENS ? LONG_TEXT_TIMEOUT_MS : TIMEOUT_MS),
      body: JSON.stringify({
        model,
        messages,
        max_completion_tokens: maxTokens,
        ...(schema
          ? { response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } } }
          : {}),
      }),
    });
    const json = (await response.json().catch(() => ({}))) as {
      choices?: Array<{ finish_reason?: string; message?: { content?: string | null } }>;
      usage?: typeof usage;
      error?: { code?: string; type?: string };
    };
    if (json.usage) usage = json.usage;
    const choice = json.choices?.[0];
    if (!response.ok) console.warn(`[AI] OpenAI answered ${response.status} ${json.error?.code || json.error?.type || ''}`);
    else if (choice?.finish_reason === 'stop') answer = choice.message?.content?.trim() || null;
  } catch (err) {
    console.warn('[AI] OpenAI could not be reached:', (err as Error).name);
  }

  const price = tokenPrice(model);
  await AiUsageLogModel.create({
    userId,
    feature,
    modelName: model,
    tokensUsed: usage.prompt_tokens + usage.completion_tokens,
    estimatedCostUsd: (usage.prompt_tokens * price.input + usage.completion_tokens * price.output) / 1e6,
    fallbackUsed: !answer,
  });
  return answer;
}
