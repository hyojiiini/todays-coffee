// 커피콩 캐릭터 "콩이" SVG. happy=true면 쌩쌩, false면 시든 상태.
export function beanSVG(happy = true, size = 120) {
  if (happy) {
    return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-label="쌩쌩한 콩이">
  <ellipse cx="60" cy="108" rx="26" ry="4" fill="#000" opacity=".08"/>
  <path d="M60 34 C60 26 60 22 60 18" stroke="#5E9E4F" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <path d="M60 22 C50 12 38 14 36 20 C44 26 54 26 60 22Z" fill="#7BC06A"/>
  <path d="M60 20 C68 9 81 10 83 16 C76 23 66 24 60 20Z" fill="#8FD07C"/>
  <path d="M30 66 C20 62 17 54 20 49" stroke="#7A4A2E" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M90 66 C100 62 103 54 100 49" stroke="#7A4A2E" stroke-width="6" fill="none" stroke-linecap="round"/>
  <ellipse cx="60" cy="70" rx="31" ry="37" fill="#8B5A3C"/>
  <ellipse cx="49" cy="50" rx="7" ry="11" fill="#fff" opacity=".18" transform="rotate(-20 49 50)"/>
  <circle cx="49" cy="70" r="5.6" fill="#2B1A12"/><circle cx="71" cy="70" r="5.6" fill="#2B1A12"/>
  <circle cx="51" cy="68" r="2" fill="#fff"/><circle cx="73" cy="68" r="2" fill="#fff"/>
  <ellipse cx="41" cy="79" rx="6" ry="3.6" fill="#F49A9A" opacity=".9"/>
  <ellipse cx="79" cy="79" rx="6" ry="3.6" fill="#F49A9A" opacity=".9"/>
  <path d="M54 80 Q60 87 66 80 Z" fill="#C0392B" stroke="#2B1A12" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M96 30 c-3 -5 -10 -3 -8 3 c1 3 5 6 8 8 c3 -2 7 -5 8 -8 c2 -6 -5 -8 -8 -3z" fill="#EF7C86"/>
</svg>`;
  }
  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-label="시든 콩이">
  <ellipse cx="60" cy="108" rx="26" ry="4" fill="#000" opacity=".08"/>
  <path d="M60 35 C61 26 64 20 70 18 C76 16 80 20 78 26" stroke="#9C8A55" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <path d="M78 26 C84 30 84 38 78 40 C73 36 73 30 78 26Z" fill="#C9B25E"/>
  <path d="M32 74 C26 78 27 86 31 90" stroke="#8A6E5C" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M88 74 C94 78 93 86 89 90" stroke="#8A6E5C" stroke-width="6" fill="none" stroke-linecap="round"/>
  <ellipse cx="60" cy="72" rx="30" ry="35" fill="#A3826C"/>
  <path d="M42 65 L54 60" stroke="#2B1A12" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M78 65 L66 60" stroke="#2B1A12" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="49" cy="72" r="5" fill="#2B1A12"/><circle cx="71" cy="72" r="5" fill="#2B1A12"/>
  <circle cx="50.5" cy="70.5" r="1.6" fill="#fff"/><circle cx="72.5" cy="70.5" r="1.6" fill="#fff"/>
  <path d="M43 78 C40 84 41 88 44 88 C47 88 47 84 43 78Z" fill="#7EC8E3"/>
  <ellipse cx="79" cy="81" rx="5.5" ry="3.2" fill="#F49A9A" opacity=".7"/>
  <path d="M53 88 Q56 84 60 87 Q64 84 67 88" stroke="#2B1A12" stroke-width="2.2" fill="none" stroke-linecap="round"/>
</svg>`;
}
