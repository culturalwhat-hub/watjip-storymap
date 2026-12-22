/* 강명숙 — 오름 오름 + 마을 마을 (원고: 제주건축가 원고양식_강명숙.docx + 삽화.zip, 261222)
   no: 원고 번호가 겹쳐(1,1,2…) 위에서부터 1~13으로 다시 매김
   sub = 삽화.zip 폴더 이름(오름+마을) / 사진: 직접 촬영 / ⟦⟧ = 원고에서 고친 곳(검토용 빨간 글씨)
   lat/lng: 주소 기준 대략 위치 → approx: true. 고내리는 단순화한 해안선 안에 들도록 남쪽으로 약 500m 내림 */
window.PLACES = window.PLACES || {};
window.PLACES.kangmyeongsuk = [
  { no: 1, name: "비양도 마을집 1", sub: "비양봉 + 비양리", address: "제주시 한림읍 비양도길 32-13", lat: 33.4052, lng: 126.2318, approx: true, outside: "added",
    desc: "비양봉이 감싸주는 집", tip: "맑은 날 주황색 지붕과 대비되는 초록의 비양봉", photos: ["01_1"], source: "강명숙" },
  { no: 2, name: "비양도 마을집 2", sub: "비양봉 + 비양리", address: "제주시 한림읍 비양도길 14-6", lat: 33.4044, lng: 126.2331, approx: true, outside: "added",
    desc: "돌담에 대문 낮춘집", tip: "돌담높이에 맞춘 대문 프레임으로 고개를 숙이면 비양봉이 한눈에 들어옴", photos: ["02_1"], source: "강명숙" },
  { no: 3, name: "비양도마을집3", sub: "비양봉 + 비양리", address: "제주시 한림읍 비양도길 274-6", lat: 33.4070, lng: 126.2300, approx: true, outside: "added",
    desc: "올레가 긴집 그리고 마당에 비양봉을 담은 집", tip: "비양분교 옆 할망당 가는길에 올레가 긴 집이 있고 그 올레를 따라가다⟦ 보면⟧", photos: ["03_1"], source: "강명숙" },
  { no: 4, name: "비양바깥포구에서", sub: "비양봉 + 비양리", address: "⟦제주시 한림읍 비양리⟧", lat: 33.4062, lng: 126.2328, approx: true,
    desc: "비양바깥포구에서 바라본 비양봉과 비양리", tip: "섬에서의 1박을 추천함.", photos: ["04_1", "04_2", "04_3"], source: "강명숙" },
  { no: 5, name: "고내리포구끝에서", sub: "고내봉 + 고내리", address: "⟦제주시 애월읍 고내포구⟧", lat: 33.4636, lng: 126.3352, approx: true,
    desc: "고내포구 끝에서 바라본 고내봉과 고내리", tip: "⟦해 질 무렵⟧ 간조시간때 고내포구 끝에서 바라보길 추천함.", photos: ["05_1", "05_2"], source: "강명숙" },
  { no: 6, name: "고내리마을집-1", sub: "고내봉 + 고내리", address: "제주시 애월읍 애월해안로 226", lat: 33.4630, lng: 126.3388, approx: true,
    desc: "바다를 향한 작은 창들의 모임 (솔트스테이)", tip: "객실에 불이 들어오면 객실마다 세개의 창들이 모임이 시작된다.", photos: ["06_1"], source: "강명숙" },
  { no: 7, name: "고내리마을집-2", sub: "고내봉 + 고내리", address: "제주시 애월읍 고내로7길 28", lat: 33.4618, lng: 126.3370, approx: true,
    desc: "고내시오.& 고양이 전망대", tip: "고내마을 한복판 작은 집 뒷편에 큰 팽나무 두그루가 작은 집의 배경이 되어준다.", photos: ["07_1"], source: "강명숙" },
  { no: 8, name: "고내리마을집-3", sub: "고내봉 + 고내리", address: "제주시 애월읍 고내로7길 10-2", lat: 33.4612, lng: 126.3384, approx: true, outside: "added",
    desc: "신구의 조화(돌집과 박공집)", tip: "고내봉 언덕자락 밑 옛날 돌집과 하얀색의 박공집이 능선을 따라 흐른다.", photos: ["08_1"], source: "강명숙" },
  { no: 9, name: "고내리마을집-4", sub: "고내봉 + 고내리", address: "제주시 애월읍 고내로9-15", lat: 33.4606, lng: 126.3356, approx: true, outside: "added",
    desc: "정지동산위 하얀색 2층 창고", tip: "살짝 오르막길에 대문을 겸해 1층과 2층이 살짝 틀어진 작고 하얀 창고가 눈에 들어온다.", photos: ["09_1"], source: "강명숙" },
  { no: 10, name: "종달리 마을집-1", sub: "지미봉 + 종달리", address: "제주시 구좌읍 종달로3길 33-6", lat: 33.4957, lng: 126.9046, approx: true, outside: "added",
    desc: "포도송이집-1", tip: "포도송이⟦집 중에⟧ 오른쪽 끝집은 전면에 잎사귀모양의 작은 텃밭이 있다.", photos: ["10_1"], source: "강명숙" },
  { no: 11, name: "종달리 마을집-2", sub: "지미봉 + 종달리", address: "제주시 구좌읍 종달로3길 17-2", lat: 33.4950, lng: 126.9040, approx: true, outside: "added",
    desc: "지미봉을 향한 화살집", tip: "지미봉을 ⟦배경으로 하는⟧ 이집은 전면에 삼각형집으로 인해 지미봉으로 시선을 이끈다.", photos: ["11_1"], source: "강명숙" },
  { no: 12, name: "종달리 마을집-3", sub: "지미봉 + 종달리", address: "제주시 구좌읍 종달로3길 33-15", lat: 33.4960, lng: 126.9051, approx: true, outside: "added",
    desc: "포도송이집-2", tip: "이 집앞을 중심으로 포도송이 처럼 연결된 길에 끝에는 지미봉과 어울리는 제주의 집들이 보인다.", photos: ["12_1"], source: "강명숙" },
  { no: 13, name: "종달리 마을집-4", sub: "지미봉 + 종달리", address: "제주시 구좌읍 종달로3길 9", lat: 33.4945, lng: 126.9035, approx: true, outside: "added",
    desc: "지미봉아래 주황색지붕집", tip: "주황색 모임지붕의 라인과 지미봉의 능선을 닮은 집", photos: ["13_1"], source: "강명숙" }
];
