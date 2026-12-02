# 왓집 인터랙티브 스토리맵 — 사양 (V1 표선리)

## 구조
| 경로 | 내용 |
|---|---|
| `index.html` | 화면 틀(표지·HUD·도크·장면·시트). Three.js 0.160.0 / GSAP 3.12.5 CDN 고정 |
| `css/app.css` | 공용 스타일 (밝은 종이 바탕, #F5BE00 / #E8601A, Black Han Sans·Pretendard) |
| `js/engine.js` | 공용 엔진: 동네 불러오기(`?town=`), `#장소id` 바로 열기, 품질 자동 선택, 걷기·장면·채집·저장 |
| `js/fx/diorama.js` | 고·중 품질 2.5D 디오라마 (Three.js) |
| `js/fx/flatmap.js` | 저 품질 평면 지도 (DOM) |
| `js/fx/path.js` | 길 그래프(최단 경로), 걷는 사람, 따라오는 하마 |
| `js/fx/scenes.js` | 장소 장면: popup / parallax / paint + 대화·관찰 질문·제주어·채집 |
| `js/fx/reward.js` | 엄지척 알림, 스티커 포물선 비행, 숫자 굴리기, 종이 꽃가루, 하이파이브 |
| `js/fx/book.js` | 나만의 동네책 (이름·목록·관찰 기록·PNG 저장/공유·현장 탐험 안내) |
| `js/fx/sound.js` | Web Audio 합성 소리(파도·발소리·뽁), 진동 |
| `towns/pyoseon/town.js` | 표선리 데이터. places 는 MAP_DATA 형식(n·x·y·name·addr·text), 연출·대사는 story |
| `towns/pyoseon/assets/` | 지도 바탕·마스크, parts(부품), photo(WebP ≤1600px), video(≤720p·30초) |
| `tools/` | 개발 도구(로컬 서버, PSD 읽기, 부품 만들기, 캡처). 사이트 동작에는 불필요 |

## 새 동네 추가
`towns/<id>/town.js` 를 같은 형식으로 만들고 `?town=<id>` 로 연다. 좌표는 지도 그림 px 기준(view 영역 안).
- `ways`: 걷는 길 선(끝점 6px 이내면 자동 연결) · `illus`: 장소 그림과 지도 위 자리 `r=[x0,x1,y0,y1]`, 내용 영역 `box`
- `story[id]`: `stand`(도착 지점), `scene`('popup'|'parallax'|'paint'), `dialog`[['j'|'h', 대사]], `residents`, `question`, `jeju`, `photo`, `video`, `splat`(3D 스플랫 주소 — 비어 있으면 버튼 없음)

## 품질 단계
| 단계 | 내용 |
|---|---|
| 고 | 디오라마 + 바다 물결·햇빛 반짝임·해안 파도 셰이더 + 잎 정점 셰이더 + 파티클(불티·나뭇잎·먼지) |
| 중 | 디오라마(카드 세우기·걷기·발자국·구름 그림자·갈매기·클로버·음표), 셰이더·파티클 끔 |
| 저 | 평면 지도 + 정지 그림 장면 (애니메이션 없음) |
- 자동: 움직임 줄이기 설정 → 저 고정, WebGL 없음 → 저, 그 외 고로 시작해 지도 첫 2초 프레임 측정 → 42fps 미만 중, 24fps 미만 저. 메뉴에서 바꾸기(기기에 저장).

## 화면 흐름
표지 → 책 펼침(오른쪽 페이지가 넘어오며) → 장소 그림 0.15초 간격 탄성 '퐁퐁' → 장소 누르기 → 길 따라 걷기(건너뛰기 가능) → 도착 말풍선 → 카메라 기울며 확대 → 장면 → 대화 → 소개 → 주민 이야기 → (해수욕장: 기억할 이야기) → 관찰 질문(기록) → 제주어 → 이야기 채집하기 → 스티커가 수첩으로 → 6곳 모두면 지도로 돌아와 꽃가루 + 하이파이브 → 나만의 동네책.

## 저장
`localStorage['watjip-storymap:<town>']` : collected, notes, carrot, name, trail(걸은 길), pos, quality, sound. 메뉴 [처음부터 다시]로 지움.

## 점검용
`?q=high|mid|low` 품질 강제, `?shot=walk|collect|party` 캡처 모드(tools/shots.ps1).
