import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../api/generate-filming-requirements";

function createResponse() {
  const response = {
    statusCode: 200,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) { this.statusCode = code; return this; },
    json(body: unknown) { this.body = body; },
    setHeader(name: string, value: string) { this.headers[name] = value; },
  };
  return response;
}
afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
});

describe("INBIKE content brief API route", () => {
  it("returns a safe Chinese error when OPENAI_API_KEY is missing", async () => {
    const res = createResponse();
    await handler({ method: "POST", body: { productName: "初涧" } }, res);
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "AI 生成失败：未配置 OPENAI_API_KEY。" });
  });

  it("returns an evidence-based platform-neutral creator brief", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      choices: [{
        message: {
          content: JSON.stringify({
            productName: "初涧",
            requirements: ["达人真实分享使用体验"],
            priorities: ["展示真实骑行场景", "说明已确认的产品体验", "避免未经验证的功效描述"],
          }),
        },
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    const res = createResponse();

    await handler({
      method: "POST",
      body: { productName: "初涧", sellingPoints: "以产品资料为准", videoCount: "2 条内容", durationRequirement: "45 秒以上", targetAudienceOrScene: "女性新手骑行者" },
    }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      productName: "初涧",
      requirements: [
        "按约定完成 2 条内容 的内容交付",
        "内容时长按约定执行：45 秒以上",
        "按发布平台规则完成内容发布和必要的品牌标注（如适用）",
        "达人真实分享使用体验",
      ],
      priorities: ["展示真实骑行场景", "说明已确认的产品体验", "避免未经验证的功效描述"],
    });
  });
});
