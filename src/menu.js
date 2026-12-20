// 메뉴별 S 사이즈 기준 대략적인 카페인(mg)과 칼로리(kcal).
// AI 키가 없거나 AI 분석이 실패했을 때 쓰는 내장 추정표예요.
const MENU = [
  { keys: ["디카페인", "decaf"], mg: 5, kcal: 10, name: "디카페인 커피" },
  { keys: ["에스프레소", "espresso"], mg: 75, kcal: 5, name: "에스프레소", fixed: true },
  { keys: ["콜드브루", "cold brew", "더치"], mg: 130, kcal: 10, name: "콜드브루" },
  { keys: ["플랫화이트", "flat white"], mg: 130, kcal: 110, name: "플랫화이트" },
  { keys: ["아인슈페너"], mg: 100, kcal: 180, name: "아인슈페너" },
  { keys: ["모카", "mocha"], mg: 95, kcal: 250, name: "카페모카" },
  { keys: ["카라멜", "마키아토", "caramel"], mg: 75, kcal: 200, name: "카라멜 마키아토" },
  { keys: ["바닐라", "vanilla"], mg: 75, kcal: 190, name: "바닐라 라떼" },
  { keys: ["돌체", "연유"], mg: 75, kcal: 230, name: "돌체 라떼" },
  { keys: ["카푸치노", "cappuccino"], mg: 75, kcal: 110, name: "카푸치노" },
  { keys: ["프라푸치노", "frappuccino", "프라페"], mg: 65, kcal: 250, name: "프라푸치노" },
  { keys: ["녹차", "말차", "matcha"], mg: 40, kcal: 200, name: "녹차 라떼" },
  { keys: ["밀크티", "홍차", "얼그레이", "tea"], mg: 45, kcal: 150, name: "밀크티" },
  { keys: ["라떼", "latte"], mg: 75, kcal: 130, name: "카페라떼" },
  { keys: ["아메리카노", "americano", "아아", "커피", "coffee"], mg: 100, kcal: 10, name: "아메리카노" },
];
export const SIZE_MULT = { XS: 0.7, S: 1, M: 1.5, L: 2 };

export function estimateLocal(name, size) {
  const n = (name || "").toLowerCase().replace(/\s/g, "");
  const hit = MENU.find((m) => m.keys.some((k) => n.includes(k.replace(/\s/g, ""))));
  const base = hit || { mg: 100, kcal: 50 };
  const mult = hit?.fixed ? 1 : SIZE_MULT[size] || 1;
  return {
    caffeine_mg: Math.round(base.mg * mult),
    calories_kcal: Math.round(base.kcal * mult),
    menu_name: name?.trim() || hit?.name || "커피",
    note: hit ? "내장 메뉴표로 추정했어요" : "비슷한 메뉴가 없어 보통 커피로 추정했어요",
    source: "local",
  };
}
