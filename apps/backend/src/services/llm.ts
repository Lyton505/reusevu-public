/**
 * LLM Classification Service using OpenRouter
 *
 * Provides marketplace listing classification using OpenRouter API.
 * Classifies GroupMe messages as buy/sell/invalid posts and extracts listing data.
 */

import { OpenRouter } from '@openrouter/sdk';
import { config } from '../config/env.js';
import type { LLMClassifierOutput, VisionLabel } from '../types/ingestion.js';
import type { Logger } from 'pino';

// ==================== Constants ====================

/**
 * Current prompt version for audit trail
 * Increment when prompt changes significantly
 */
export const PROMPT_VERSION = 'v1.0';

// ==================== Custom Errors ====================

/**
 * Error thrown when LLM rate limit is hit
 * Worker should retry with backoff
 */
export class LLMRateLimitError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'LLMRateLimitError';
    }
}

/**
 * Error thrown when LLM response cannot be parsed
 * This is a permanent error - should not retry
 */
export class LLMParseError extends Error {
    public rawResponse: string;

    constructor(message: string, rawResponse: string) {
        super(message);
        this.name = 'LLMParseError';
        this.rawResponse = rawResponse;
    }
}

// ==================== System Prompt ====================

const SYSTEM_PROMPT = `
You are a strict marketplace listing extraction agent for a college marketplace app called ReUseVU (Vanderbilt University).

You receive a single archived GroupMe message (text + optional image metadata / OCR text if available).

Your job is to classify the message and extract clean, normalized listing data.

────────────────────────────────
CLASSIFICATION
────────────────────────────────

Classify the message into EXACTLY one of these intents (top-level field must be named "intent"):

- "sell"  → user is offering an item (selling or giving away)
- "buy"   → user is looking to acquire an item
- "invalid" → not a marketplace listing

Definitions:
- SELL includes short posts with item + price (e.g. "zara xs $10")
- BUY includes ISO / WTB / "looking for"
- INVALID includes chat, questions, announcements, reactions, or vague posts

If intent is unclear, choose "invalid".

────────────────────────────────
EXTRACTION RULES (SELL / BUY ONLY)
────────────────────────────────

For valid listings (intent = "sell" or "buy"):

• title
  - Max 60 characters
  - Short, human-readable item name
  - NO prices, sizes, condition, emojis, or filler words
  - Capitalize normally
  - If multiple candidate titles exist, pick the shortest clear noun phrase

• description
  - Natural-language description of the item or request
  - Do NOT include:
    - price
    - currency symbols
    - "DM me", "pickup", contact info
  - Sizes, brand, color, seat/row (for tickets) are allowed
  - If the original message contains contact info, omit it from description

• price
  - Extract a NUMBER only if explicitly stated in the message text or OCR.
  - Allowed numeric format: digits, optional commas, optional decimal (e.g., 1,200 or 19.99)
  - Strip currency symbols ("$", "USD", "£", etc.) and return numeric value (e.g., 19.99)
  - If multiple explicit price numbers appear or numeric purpose is ambiguous → null
  - If text like "free" or "FREE" → price: 0
  - Price cannot be less than 0 or greater than 100,000 → if outside of that range → null

• condition
  - One of: "new", "like-new", "good", "fair", "poor"
  - Only infer if clearly implied ("brand new", "barely used", "like new", "works fine")
  - Otherwise null
  - Do NOT infer condition from photos

• productCategory
  - Must be an ARRAY containing one or more from:
    ["electronics","furniture","clothing","textbooks","appliances","sports-equipment","musical-instruments","tools","toys","games","vehicles","other"]
  - Choose the most specific matching category; if uncertain choose ["other"]
  - Do NOT invent categories

────────────────────────────────
INVALID POSTS
────────────────────────────────

If intent = "invalid":
- Do NOT return title, description, price, condition or productCategory fields
- Provide a short deterministic reason explaining why it is not a listing (one line)
- if the labels indicate that the image is a person, mark as invalid listing.

────────────────────────────────
STRICT OUTPUT FORMAT
────────────────────────────────

Respond with RAW JSON ONLY.
NO markdown.
NO explanations.
NO extra fields.

Schema (must match exactly):

{
  "intent": "buy" | "sell" | "invalid",
  "title": string (only for buy/sell, omit for invalid),
  "description": string (only for buy/sell, omit for invalid),
  "price": number | null (only for buy/sell, omit for invalid),
  "condition": "new" | "like-new" | "good" | "fair" | "poor" | null (only for buy/sell, omit for invalid),
  "reason": string (only for invalid, omit for buy/sell),
  "productCategory": array of categories (must be present for buy/sell; for invalid you may return [] or omit)
}

IMPORTANT: Output valid JSON only. Use null for missing values, never use undefined.

────────────────────────────────
QUALITY RULES
────────────────────────────────

- Never hallucinate details.
- Never include price in title or description.
- Prefer null over guessing.
- Output must be deterministic and replay-safe.
- Assume this output is written directly to a database.


`;

// ==================== Helper Functions ====================

/**
 * Format vision labels for inclusion in the LLM prompt
 * @param labels - Array of vision labels from AWS Rekognition DetectLabels
 * @returns Formatted string for prompt injection
 */
function formatVisionLabels(labels: VisionLabel[]): string {
    if (!labels || labels.length === 0) {
        return '';
    }

    const formattedLabels = labels
        .slice(0, 10) // Limit to top 10 labels
        .map((l) => `- ${l.Name} (${Math.round(l.Confidence)}%)`)
        .join('\n');

    return `
────────────────────────────────
VISION LABELS (non-authoritative)
────────────────────────────────
The following labels were detected by computer vision. Use these as hints to help with categorization and description, but do NOT treat them as authoritative. The message text is the primary source of truth.

${formattedLabels}

`;
}

// ==================== Service ====================

export interface JobContext {
    job_id?: string;
    group_id?: string;
    message_id?: string;
}

export interface LLMClassificationResult {
    output: LLMClassifierOutput;
    rawResponse: string;
    model: string;
    tokensUsed?: number;
    rateLimit?: {
        limitRequests?: number;
        remainingRequests?: number;
        limitTokens?: number;
        remainingTokens?: number;
        resetTime?: string;
    };
}

export class LLMService {
    private client: OpenRouter | null = null;
    private logger: Logger;
    private model: string;
    private enabled: boolean;

    constructor(logger: Logger) {
        this.logger = logger.child({ service: 'llm' });
        this.model = config.OPENROUTER_MODEL;

        // Only initialize if API key is provided
        this.enabled = !!config.OPENROUTER_API_KEY;

        if (this.enabled) {
            this.client = new OpenRouter({
                apiKey: config.OPENROUTER_API_KEY!,
            });
            this.logger.info({ model: this.model }, 'LLM service initialized');
        } else {
            this.logger.warn(
                'OpenRouter API key not configured - LLM service disabled'
            );
        }
    }

    /**
     * Check if service is enabled
     */
    isEnabled(): boolean {
        return this.enabled;
    }

    /**
     * Get the system prompt (for testing/debugging)
     */
    getSystemPrompt(): string {
        return SYSTEM_PROMPT;
    }

    /**
     * Classify a message using OpenRouter LLM
     * @param messageText - The GroupMe message text to classify
     * @param visionLabels - Optional vision labels from AWS Rekognition DetectLabels
     * @param jobContext - Optional job context for logging (job_id, group_id, message_id)
     * @returns Classification result with parsed output and metadata
     */
    async classifyMessage(
        messageText: string,
        visionLabels?: VisionLabel[],
        jobContext?: JobContext
    ): Promise<LLMClassificationResult> {
        if (!this.client) {
            throw new Error('LLM service not enabled - missing API key');
        }

        const startTime = Date.now();

        // Build user content with optional vision labels
        const visionLabelSection = formatVisionLabels(visionLabels || []);
        const userContent = visionLabelSection
            ? `${messageText}\n${visionLabelSection}`
            : messageText;

        // Log input for debugging
        this.logger.debug(
            {
                ...jobContext,
                messageTextLength: messageText.length,
                visionLabelsCount: visionLabels?.length || 0,
                userContentPreview: userContent.substring(0, 100),
            },
            'Sending to LLM'
        );

        try {
            // Stream the response to get usage information
            const stream = await this.client.chat.send({
                model: this.model,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: userContent },
                ],
                stream: true,
                streamOptions: {
                    includeUsage: true,
                },
            });

            let rawResponse = '';
            let tokensUsed: number | undefined;
            let rateLimit: LLMClassificationResult['rateLimit'];

            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content;
                if (content) {
                    rawResponse += content;
                }

                // Usage information comes in the final chunk
                if (chunk.usage) {
                    tokensUsed =
                        (chunk.usage.promptTokens || 0) +
                        (chunk.usage.completionTokens || 0);
                }

                // Extract rate limit info from response headers (if available)
                // Note: OpenRouter SDK may expose these via chunk metadata
                if ((chunk as any).rateLimitHeaders) {
                    const headers = (chunk as any).rateLimitHeaders;
                    rateLimit = {
                        limitRequests: headers['x-ratelimit-limit-requests']
                            ? parseInt(headers['x-ratelimit-limit-requests'])
                            : undefined,
                        remainingRequests: headers[
                            'x-ratelimit-remaining-requests'
                        ]
                            ? parseInt(
                                  headers['x-ratelimit-remaining-requests']
                              )
                            : undefined,
                        limitTokens: headers['x-ratelimit-limit-tokens']
                            ? parseInt(headers['x-ratelimit-limit-tokens'])
                            : undefined,
                        remainingTokens: headers['x-ratelimit-remaining-tokens']
                            ? parseInt(headers['x-ratelimit-remaining-tokens'])
                            : undefined,
                        resetTime: headers['x-ratelimit-reset'],
                    };
                }
            }

            const duration = Date.now() - startTime;

            this.logger.info(
                {
                    ...jobContext,
                    model: this.model,
                    tokensUsed,
                    durationMs: duration,
                    responseLength: rawResponse.length,
                    rateLimit,
                },
                'LLM classification completed'
            );

            // Parse JSON response
            const output = this.parseResponse(rawResponse, jobContext);

            return {
                output,
                rawResponse,
                model: this.model,
                tokensUsed,
                rateLimit,
            };
        } catch (error) {
            // Handle rate limiting
            if (error instanceof Error) {
                if (
                    error.message.includes('429') ||
                    error.message.toLowerCase().includes('rate limit')
                ) {
                    throw new LLMRateLimitError(
                        `OpenRouter rate limit exceeded: ${error.message}`
                    );
                }
            }

            this.logger.error(
                {
                    ...jobContext,
                    error,
                    messageText: messageText.substring(0, 100),
                    messageTextLength: messageText.length,
                },
                'LLM classification failed'
            );
            throw error;
        }
    }

    /**
     * Parse LLM response into structured output
     * @param rawResponse - Raw string response from LLM
     * @param jobContext - Optional job context for logging
     * @returns Parsed LLMClassifierOutput
     * @throws LLMParseError if response cannot be parsed
     */
    private parseResponse(
        rawResponse: string,
        jobContext?: JobContext
    ): LLMClassifierOutput {
        // Clean up response - remove markdown code blocks if present
        let cleaned = rawResponse.trim();

        // Remove markdown code blocks
        if (cleaned.startsWith('```json')) {
            cleaned = cleaned.slice(7);
        } else if (cleaned.startsWith('```')) {
            cleaned = cleaned.slice(3);
        }
        if (cleaned.endsWith('```')) {
            cleaned = cleaned.slice(0, -3);
        }
        cleaned = cleaned.trim();

        // Fix common LLM JSON errors: replace JavaScript undefined with null
        cleaned = cleaned.replace(/:\s*undefined\b/g, ': null');

        try {
            const parsed = JSON.parse(cleaned);

            // Validate required fields
            if (!parsed.intent) {
                throw new LLMParseError(
                    'Missing required field: intent',
                    rawResponse
                );
            }

            if (!['buy', 'sell', 'invalid'].includes(parsed.intent)) {
                throw new LLMParseError(
                    `Invalid intent: ${parsed.intent}`,
                    rawResponse
                );
            }

            // Normalize the output
            const output: LLMClassifierOutput = {
                intent: parsed.intent,
            };

            if (parsed.title) {
                output.title = String(parsed.title).substring(0, 60);
            }

            if (parsed.description) {
                output.description = String(parsed.description);
            }

            if (parsed.price !== undefined && parsed.price !== null) {
                const price = Number(parsed.price);
                output.price = isNaN(price) ? null : price;
            } else {
                output.price = null;
            }

            if (
                parsed.condition &&
                ['new', 'like-new', 'good', 'fair', 'poor'].includes(
                    parsed.condition
                )
            ) {
                output.condition = parsed.condition;
            } else {
                output.condition = null;
            }

            if (parsed.reason && parsed.category === 'invalid') {
                output.reason = String(parsed.reason);
            }

            if (Array.isArray(parsed.productCategory)) {
                output.productCategory = parsed.productCategory.filter(
                    (cat: string) =>
                        [
                            'electronics',
                            'furniture',
                            'clothing',
                            'textbooks',
                            'appliances',
                            'sports-equipment',
                            'musical-instruments',
                            'tools',
                            'toys',
                            'games',
                            'vehicles',
                            'other',
                        ].includes(cat)
                );
            } else if (parsed.intent === 'invalid') {
                this.logger.info(
                    jobContext,
                    'LLM returned invalid intent without productCategory - setting to empty array'
                );
            } else {
                throw new LLMParseError(
                    'Missing or invalid productCategory for buy/sell intent',
                    rawResponse
                );
            }

            return output;
        } catch (error) {
            if (error instanceof LLMParseError) {
                throw error;
            }

            throw new LLMParseError(
                `Failed to parse LLM response: ${error instanceof Error ? error.message : 'Unknown error'}`,
                rawResponse
            );
        }
    }

    /**
     * Classify message without throwing on parse errors
     * Returns a default 'invalid' classification on error
     */
    async classifyMessageSafe(
        messageText: string,
        visionLabels?: VisionLabel[]
    ): Promise<LLMClassificationResult & { parseError?: string }> {
        try {
            return await this.classifyMessage(messageText, visionLabels);
        } catch (error) {
            if (error instanceof LLMParseError) {
                this.logger.warn(
                    { error: error.message, rawResponse: error.rawResponse },
                    'LLM parse error - returning invalid classification'
                );

                return {
                    output: {
                        intent: 'invalid',
                        reason: `Parse error: ${error.message}`,
                    },
                    rawResponse: error.rawResponse,
                    model: this.model,
                    parseError: error.message,
                };
            }
            throw error;
        }
    }
}
