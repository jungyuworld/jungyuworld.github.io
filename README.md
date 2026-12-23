# 초원의 별 — 내 영혼에는 초원의 별이 흐릅니다

은하수와 보름달 아래 펼쳐지는 살아 움직이는 스크롤 웹툰 (정적 사이트, GitHub Pages).
`https://jungyuworld.github.io/`

## 『준규세트』 링크 연결

`config.js` 의 한 줄만 교체하면 아치·봉인·안내 모달이 모두 실제 상품 페이지로 연결됩니다.

```js
window.JUNGYU_CONFIG = {
  JUNGYU_SET_URL: '', // ← 스마트스토어 「준규세트」 상품 URL
  ...
};
```

- URL이 비어 있으면 클릭 시 구성 안내 모달이 열립니다.
- URL을 넣으면 `#jungyu-set-cta` 가 새 탭에서 해당 URL로 이동합니다.

## 파일 구성

- `index.html` — 스토리(9개 챕터 + 피날레)
- `css/style.css` — 르네상스 골드/인디고 테마, 반응형, reduced-motion
- `js/cosmos.js` — WebGL 은하수 배경 (2D 폴백)
- `js/fx.js` — 불씨·재·유성·황금 별가루 파티클
- `js/audio.js` — YouTube IFrame BGM 시도 + Web Audio SFX + 오리지널 앰비언트 대체
- `js/main.js` — 스크롤 리빌·패럴랙스·양피지 문지르기·고삐 드래그·준규세트 CTA/모달
- `assets/` — 웹툰 컷 이미지 (p01~p11, moon)
