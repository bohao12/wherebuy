/**
 * Vision AI Agent
 *
 * Analyzes page screenshots using Vision-Language Models to:
 * 1. Detect and locate advertisement close buttons (X, 跳过, 关闭)
 * 2. Identify voucher/coupon claim buttons (立即领取, 抢券, 领红包)
 * 3. Read coupon values and descriptions from the page
 *
 * Supports multiple VLM providers: Gemini, OpenAI, Anthropic.
 */

export interface DetectedElement {
  type: 'ad_close' | 'coupon_claim' | 'tab_button' | 'popup_close';
  label: string;
  confidence: number;
  /** Bounding box as [x, y, width, height] in pixel coordinates */
  bbox: [number, number, number, number];
  /** Center point for clicking */
  center: { x: number; y: number };
}

export interface CouponInfo {
  description: string;
  value: string;
  code?: string;
  expiresAt?: string;
  minSpend?: string;
}

export interface AnalysisResult {
  elements: DetectedElement[];
  coupons: CouponInfo[];
  pageDescription: string;
  suggestedActions: string[];
}

export class VisionAgent {
  private provider: string;
  private apiKey: string;

  constructor() {
    this.provider = process.env.VISION_AI_PROVIDER || 'gemini';
    this.apiKey = this.getApiKey();
  }

  private getApiKey(): string {
    switch (this.provider) {
      case 'gemini':
        return process.env.GEMINI_API_KEY || '';
      case 'openai':
        return process.env.OPENAI_API_KEY || '';
      case 'anthropic':
        return process.env.ANTHROPIC_API_KEY || '';
      default:
        return '';
    }
  }

  /**
   * Analyze a page screenshot to detect interactive elements.
   * Returns bounding boxes for ad close buttons, coupon claims, and tabs.
   */
  async analyzeScreenshot(
    screenshotBase64: string,
    context: string = 'general'
  ): Promise<AnalysisResult> {
    if (!this.apiKey) {
      console.warn('[VisionAgent] No API key configured, using fallback analysis');
      return this.fallbackAnalysis();
    }

    const prompt = this.buildPrompt(context);

    try {
      switch (this.provider) {
        case 'gemini':
          return await this.analyzeWithGemini(screenshotBase64, prompt);
        case 'openai':
          return await this.analyzeWithOpenAI(screenshotBase64, prompt);
        case 'anthropic':
          return await this.analyzeWithAnthropic(screenshotBase64, prompt);
        default:
          return this.fallbackAnalysis();
      }
    } catch (error: any) {
      console.error(`[VisionAgent] Analysis error: ${error.message}`);
      return this.fallbackAnalysis();
    }
  }

  /**
   * Build the VLM prompt tailored for Chinese e-commerce UI analysis.
   */
  private buildPrompt(context: string): string {
    return `You are an expert UI analysis agent for Chinese e-commerce platforms (淘宝, 京东, 拼多多).

Analyze this screenshot and identify ALL interactive elements in the following categories:

1. **Advertisement Close Buttons** (type: "ad_close"):
   - Look for X buttons, "关闭", "跳过", "不感兴趣", close icons on overlays/popups/modals
   - These are typically in corners of popup overlays or banner ads

2. **Coupon/Voucher Claim Buttons** (type: "coupon_claim"):
   - Look for "立即领取", "领取", "抢券", "领红包", "一键领取", "马上领取"
   - Coupon cards with claim buttons
   - Red envelope / 红包 claim buttons

3. **Tab/Navigation Buttons** (type: "tab_button"):
   - Category tabs, coupon section tabs, store tabs
   - "优惠券", "领券中心", "店铺券", "满减"

4. **Popup Close Buttons** (type: "popup_close"):
   - Any modal/dialog close buttons, dismiss buttons
   - "我知道了", "确定", "取消"

Context: ${context}

For EACH detected element, respond in this exact JSON format:
{
  "elements": [
    {
      "type": "ad_close|coupon_claim|tab_button|popup_close",
      "label": "the text or description of the element",
      "confidence": 0.0-1.0,
      "bbox": [x, y, width, height],
      "center": { "x": center_x, "y": center_y }
    }
  ],
  "coupons": [
    {
      "description": "coupon description",
      "value": "¥XX or X折",
      "code": "coupon code if visible",
      "expiresAt": "expiry date if visible",
      "minSpend": "minimum spend if visible"
    }
  ],
  "pageDescription": "brief description of the page state",
  "suggestedActions": ["list of recommended next actions"]
}

IMPORTANT: Coordinates must be in pixel values relative to the screenshot dimensions. Be precise with bounding boxes.
Return ONLY valid JSON, no markdown formatting.`;
  }

  /**
   * Analyze screenshot using Google Gemini API.
   */
  private async analyzeWithGemini(screenshotBase64: string, prompt: string): Promise<AnalysisResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${this.apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: screenshotBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 4096,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    return this.parseResponse(text);
  }

  /**
   * Analyze screenshot using OpenAI GPT-4 Vision API.
   */
  private async analyzeWithOpenAI(screenshotBase64: string, prompt: string): Promise<AnalysisResult> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${screenshotBase64}`,
                },
              },
            ],
          },
        ],
        max_tokens: 4096,
        temperature: 0.1,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;

    if (!text) throw new Error('Empty response from OpenAI');
    return this.parseResponse(text);
  }

  /**
   * Analyze screenshot using Anthropic Claude API.
   */
  private async analyzeWithAnthropic(screenshotBase64: string, prompt: string): Promise<AnalysisResult> {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/jpeg',
                  data: screenshotBase64,
                },
              },
              { type: 'text', text: prompt },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const text = data.content?.[0]?.text;

    if (!text) throw new Error('Empty response from Anthropic');
    return this.parseResponse(text);
  }

  /**
   * Parse the VLM JSON response into a structured AnalysisResult.
   */
  private parseResponse(text: string): AnalysisResult {
    try {
      // Strip markdown code fences if present
      const cleaned = text
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);

      return {
        elements: (parsed.elements || []).map((el: any) => ({
          type: el.type || 'coupon_claim',
          label: el.label || '',
          confidence: el.confidence || 0.5,
          bbox: el.bbox || [0, 0, 0, 0],
          center: el.center || { x: 0, y: 0 },
        })),
        coupons: parsed.coupons || [],
        pageDescription: parsed.pageDescription || '',
        suggestedActions: parsed.suggestedActions || [],
      };
    } catch (error) {
      console.error('[VisionAgent] Failed to parse response:', text.substring(0, 200));
      return this.fallbackAnalysis();
    }
  }

  /**
   * Fallback analysis when no API key is configured or API call fails.
   * Returns an empty result with guidance.
   */
  private fallbackAnalysis(): AnalysisResult {
    return {
      elements: [],
      coupons: [],
      pageDescription: 'Vision AI unavailable - using heuristic mode only',
      suggestedActions: [
        'Configure a Vision AI API key in .env for full functionality',
        'Falling back to CSS selector-based detection',
      ],
    };
  }
}
