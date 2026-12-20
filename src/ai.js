import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const Result = z.object({
  menu_name: z.string().describe("인식한 메뉴 이름 (한국어)"),
  caffeine_mg: z.number().int().describe("이 한 잔의 예상 카페인 mg"),
  calories_kcal: z.number().int().describe("이 한 잔의 예상 칼로리 kcal"),
  note: z.string().describe("추정 근거 한 문장 (한국어, 30자 이내)"),
});

const SYSTEM = `당신은 한국 카페 음료의 카페인과 칼로리를 추정하는 도우미예요.
사진(있으면)과 메뉴 이름, 사이즈로 한 잔의 카페인(mg)과 칼로리(kcal)를 추정하세요.
사이즈 기준: XS는 약 237ml(숏), S는 약 355ml(톨), M은 약 473ml(그란데), L은 약 591ml(벤티).
사진에 컵 로고나 브랜드가 보이면 그 브랜드의 공개된 값을 참고하세요.
확실하지 않으면 한국 프랜차이즈 평균값으로 추정하세요.`;

export async function analyzeWithAI({ apiKey, name, size, imageDataUrl }) {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const content = [];
  if (imageDataUrl) {
    const [meta, data] = imageDataUrl.split(",");
    const media_type = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
    content.push({ type: "image", source: { type: "base64", media_type, data } });
  }
  content.push({
    type: "text",
    text: `메뉴 이름: ${name || "(입력 안 함, 사진으로 판단)"}\n사이즈: ${size}`,
  });
  const res = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Result) },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("AI가 분석하지 못했어요");
  return { ...res.parsed_output, source: "ai" };
}

// 사진을 1024px 이하 JPEG로 줄여요 (전송량과 저장 공간 절약).
export function shrinkImage(file, max = 1024) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
