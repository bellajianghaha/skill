type GenerateFilmingRequirementsRequest = {
  productName?: string;
  sellingPoints?: string;
  videoCount?: string;
  durationRequirement?: string;
  targetAudienceOrScene?: string;
  mustShowShots?: string;
  avoidShots?: string;
  referenceLinks?: string;
};

type GenerateFilmingRequirementsResponse = {
  productName: string;
  requirements: string[];
  priorities: string[];
};

type ServerlessRequest = { method?: string; body?: GenerateFilmingRequirementsRequest | string };
type ServerlessResponse = {
  status: (statusCode: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
};

const OPENAI_CHAT_COMPLETIONS_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL = "gpt-4o-mini";
const MISSING_API_KEY_ERROR = "AI 生成失败：未配置 OPENAI_API_KEY。";

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
function parseRequestBody(body: ServerlessRequest["body"]): GenerateFilmingRequirementsRequest {
  if (typeof body === "string") {
    try { return JSON.parse(body) as GenerateFilmingRequirementsRequest; } catch { return {}; }
  }
  return body ?? {};
}
function buildPrompt(input: Required<GenerateFilmingRequirementsRequest>): string {
  return `请基于以下 INBIKE 产品资料，为小红书或抖音达人生成一版内容合作 brief 草稿。
产品名称：${input.productName}
已确认卖点：${input.sellingPoints}
交付数量：${input.videoCount}
时长要求：${input.durationRequirement}
目标人群 / 使用场景：${input.targetAudienceOrScene}
建议展示画面：${input.mustShowShots}
需要避免的内容：${input.avoidShots}
参考链接：${input.referenceLinks}

输出要求：
- 只输出 JSON，不要 Markdown，不要额外解释。
- JSON 结构为 {"productName":"string","requirements":["string"],"priorities":["string"]}。
- 只使用输入中已提供的事实，不得虚构产品功能、材质、参数、功效、价格、库存或用户反馈。
- 如果交付数量、时长或场景没有提供，应写成“按双方确认的合作约定”，不要擅自设定条数或秒数。
- requirements 生成 3 到 8 条可执行的合作交付与发布要求；商品链接或品牌标注仅在适用时提出。
- priorities 生成 3 到 8 条内容重点，基于已确认卖点、目标人群、场景和建议画面。
- 全部使用简体中文，语气清晰、真实、适合品牌方与达人沟通。`;
}
function buildRequiredInput(body: GenerateFilmingRequirementsRequest): Required<GenerateFilmingRequirementsRequest> {
  return {
    productName: cleanText(body.productName) || "未命名产品",
    sellingPoints: cleanText(body.sellingPoints) || "待补充，不得自行推断",
    videoCount: cleanText(body.videoCount) || "按双方确认的合作约定",
    durationRequirement: cleanText(body.durationRequirement) || "按双方确认的合作约定",
    targetAudienceOrScene: cleanText(body.targetAudienceOrScene) || "待补充",
    mustShowShots: cleanText(body.mustShowShots) || "根据已确认产品资料和真实使用场景确定",
    avoidShots: cleanText(body.avoidShots) || "避免未经验证的功效描述、虚假对比和违规内容",
    referenceLinks: cleanText(body.referenceLinks) || "未提供",
  };
}
function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanText(item)).filter(Boolean).slice(0, 8);
}
function ensureCoreRequirements(requirements: string[], input: Required<GenerateFilmingRequirementsRequest>): string[] {
  const core: string[] = [];
  if (input.videoCount !== "按双方确认的合作约定") core.push("按约定完成 " + input.videoCount + " 的内容交付");
  if (input.durationRequirement !== "按双方确认的合作约定") core.push("内容时长按约定执行：" + input.durationRequirement);
  core.push("按发布平台规则完成内容发布和必要的品牌标注（如适用）");
  for (const requirement of requirements) {
    if (!core.includes(requirement)) core.push(requirement);
  }
  return core.slice(0, 8);
}
function validateGeneratedJson(value: unknown, input: Required<GenerateFilmingRequirementsRequest>): GenerateFilmingRequirementsResponse | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const requirements = ensureCoreRequirements(normalizeStringList(record.requirements), input);
  const priorities = normalizeStringList(record.priorities);
  if (requirements.length === 0 || priorities.length === 0) return null;
  return { productName: cleanText(record.productName) || input.productName, requirements, priorities };
}
async function requestOpenAiDraft(input: Required<GenerateFilmingRequirementsRequest>): Promise<GenerateFilmingRequirementsResponse> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error(MISSING_API_KEY_ERROR);
  const response = await fetch(OPENAI_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "你是 INBIKE 骑行服饰与骑行装备品牌的内容营销助手。只根据已提供事实生成简体中文 JSON，不得编造产品卖点。" },
        { role: "user", content: buildPrompt(input) },
      ],
    }),
  });
  if (!response.ok) throw new Error("AI 生成失败：OpenAI 请求失败，请稍后重试。");
  const completion = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const content = completion.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI 生成失败：未收到有效内容。");
  let parsed: unknown;
  try { parsed = JSON.parse(content); } catch { throw new Error("AI 生成失败：返回内容不是有效 JSON。"); }
  const draft = validateGeneratedJson(parsed, input);
  if (!draft) throw new Error("AI 生成失败：返回 JSON 缺少必要字段。");
  return draft;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method && req.method !== "POST") {
    res.setHeader?.("Allow", "POST");
    return res.status(405).json({ error: "仅支持 POST 请求。" });
  }
  try {
    const draft = await requestOpenAiDraft(buildRequiredInput(parseRequestBody(req.body)));
    return res.status(200).json(draft);
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI 生成失败：请稍后重试。";
    return res.status(message === MISSING_API_KEY_ERROR ? 500 : 502).json({ error: message });
  }
}

export const config = { runtime: "nodejs" };
