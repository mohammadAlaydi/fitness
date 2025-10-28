/**
 * LLM orchestration router with multi-model support and fallback
 */

import OpenAI from 'openai';
import { AIResponse, AIResponseSchema, AIProvider } from '@ai-platform/shared';
import { logger } from '../lib/logger.js';
import { cacheGet, cacheSet } from '../lib/redis.js';
import crypto from 'crypto';

export interface LLMOptions {
  provider?: AIProvider;
  model?: string;
  maxUsd?: number;
  useCache?: boolean;
}

export interface LLMResult {
  json: AIResponse;
  tokensPrompt: number;
  tokensCompletion: number;
  costUsd: number;
  provider: string;
  model: string;
}

const DEFAULT_PROVIDER = (process.env.AI_DEFAULT_PROVIDER || 'openai') as AIProvider;
const MAX_USD_PER_REQUEST = parseFloat(process.env.AI_MAX_USD_PER_REQUEST || '0.02');

/**
 * Main entry point: run LLM analysis with provider selection and fallback
 */
export async function runLLMAnalysis(
  inputText: string,
  opts: LLMOptions = {}
): Promise<LLMResult> {
  const provider = opts.provider || DEFAULT_PROVIDER;
  const maxUsd = opts.maxUsd || MAX_USD_PER_REQUEST;
  const useCache = opts.useCache !== false;

  // Check cache
  if (useCache) {
    const cacheKey = buildCacheKey(inputText, provider, opts.model);
    const cached = await cacheGet<LLMResult>(cacheKey);
    if (cached) {
      logger.debug({ provider, model: opts.model }, 'LLM cache hit');
      return cached;
    }
  }

  // Try primary provider
  try {
    const result = await callProvider(provider, inputText, opts);
    
    // Check budget
    if (result.costUsd > maxUsd) {
      logger.warn({ cost: result.costUsd, maxUsd }, 'LLM cost exceeds budget');
      // Degrade to cheaper model or return error
      throw new Error('Budget exceeded');
    }

    // Cache result
    if (useCache) {
      const cacheKey = buildCacheKey(inputText, provider, opts.model);
      await cacheSet(cacheKey, result, 86400); // 24h TTL
    }

    return result;
  } catch (err) {
    logger.error({ err, provider }, 'LLM call failed, trying fallback');
    
    // Fallback chain
    const fallbacks: AIProvider[] = ['openai', 'anthropic', 'google'].filter(
      (p) => p !== provider
    ) as AIProvider[];

    for (const fallbackProvider of fallbacks) {
      try {
        const result = await callProvider(fallbackProvider, inputText, {});
        logger.info({ fallbackProvider }, 'Fallback succeeded');
        return result;
      } catch (fallbackErr) {
        logger.error({ fallbackErr, fallbackProvider }, 'Fallback failed');
      }
    }

    throw new Error('All LLM providers failed');
  }
}

/**
 * Call specific provider
 */
async function callProvider(
  provider: AIProvider,
  inputText: string,
  opts: LLMOptions
): Promise<LLMResult> {
  switch (provider) {
    case 'openai':
      return runOpenAI(inputText, opts);
    case 'anthropic':
      return runAnthropic(inputText, opts);
    case 'google':
      return runGoogle(inputText, opts);
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

/**
 * OpenAI implementation
 */
async function runOpenAI(inputText: string, opts: LLMOptions): Promise<LLMResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY');

  const client = new OpenAI({ apiKey });
  const model = opts.model || 'gpt-4o-mini';

  const prompt = buildPrompt(inputText, 'summary-action');

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'You are an expert analyst. Return strict JSON.' },
      { role: 'user', content: prompt },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3,
  });

  const message = response.choices[0]?.message?.content || '{}';
  const usage = response.usage || { prompt_tokens: 0, completion_tokens: 0 };

  const json = AIResponseSchema.parse(JSON.parse(message));
  const costUsd = estimateOpenAICost(model, usage.prompt_tokens, usage.completion_tokens);

  logger.info({ model, tokens: usage, costUsd }, 'OpenAI call completed');

  return {
    json,
    tokensPrompt: usage.prompt_tokens,
    tokensCompletion: usage.completion_tokens,
    costUsd,
    provider: 'openai',
    model,
  };
}

/**
 * Anthropic implementation (placeholder)
 */
async function runAnthropic(inputText: string, opts: LLMOptions): Promise<LLMResult> {
  // TODO: Implement with @anthropic-ai/sdk
  throw new Error('Anthropic not implemented yet');
}

/**
 * Google implementation (placeholder)
 */
async function runGoogle(inputText: string, opts: LLMOptions): Promise<LLMResult> {
  // TODO: Implement with @google/generative-ai
  throw new Error('Google not implemented yet');
}

/**
 * Build prompt from template
 */
function buildPrompt(inputText: string, template: 'summary-action' | 'rag-query'): string {
  if (template === 'summary-action') {
    return `Summarize the following content and decide next action.

Content:
${inputText}

Return JSON with fields: summary, action, confidence (0..1), tags (array), notes.
Example: {"summary":"...","action":"route|wait|notify","confidence":0.85,"tags":["meeting","urgent"],"notes":"..."}`;
  }

  throw new Error(`Unknown template: ${template}`);
}

/**
 * Estimate OpenAI cost in USD
 * Pricing as of 2025: gpt-4o-mini ($0.15/$0.60 per 1M tokens)
 */
function estimateOpenAICost(model: string, promptTokens: number, completionTokens: number): number {
  const prices: Record<string, { input: number; output: number }> = {
    'gpt-4o-mini': { input: 0.15, output: 0.60 },
    'gpt-4o': { input: 5.0, output: 15.0 },
    'gpt-4-turbo': { input: 10.0, output: 30.0 },
    'text-embedding-3-small': { input: 0.02, output: 0 },
  };

  const pricing = prices[model] || prices['gpt-4o-mini'];
  const inputCost = (promptTokens / 1_000_000) * pricing.input;
  const outputCost = (completionTokens / 1_000_000) * pricing.output;

  return inputCost + outputCost;
}

/**
 * Build cache key for LLM results
 */
function buildCacheKey(text: string, provider: string, model?: string): string {
  const hash = crypto.createHash('sha256').update(text + provider + (model || '')).digest('hex');
  return `llm:hash:${hash}`;
}

