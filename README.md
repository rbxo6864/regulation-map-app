# 전국 규제지도

지자체 228곳의 규제 수준을 57개 평가항목으로 매겨 지도와 순위로 보여 주는 웹앱. 지도 화면은 `/`, 관리 화면은 `/admin`.

## 실행

Node 24 이상이 필요하다.

1. `npm ci` (다시 설치할 때는 서버를 먼저 끈다. 켜 둔 채로 하면 설치가 깨진다)
2. `.env.example` 을 `.env` 로 복사하고 값을 채운다
   - `ADMIN_PASSWORD`: 관리 화면 비밀번호, 12자 이상
   - `LAW_OC`: 법제처 Open API 인증키. 서버 IP 를 법제처에 등록해야 한다. 자동 갱신에 필요
   - `ANTHROPIC_API_KEY`: Claude API 키. 자동 갱신과 챗봇에 필요
3. `npm run build` 로 화면을 만든다. 코드를 고칠 때마다 다시 한다
4. `npm start` 를 실행하고 http://127.0.0.1:4310 을 연다. 고치면서 볼 때는 `npm run dev`

키가 없어도 지도·순위·근거 보기·직접 수정은 된다. 챗봇은 저장된 자료를 그대로 보여 준다.

## 구조

- `app/`: 화면 주소별 페이지 (Next.js App Router). 관리 동작은 `app/admin/actions.ts`, 챗봇은 `app/api/chat`
- `components/`: 공용 화면 조각. 색·간격·글자 크기는 `app/globals.css` 한곳에서 바꾼다
- `server/`: 조회(`queries.ts`), 저장(`admin.ts`), 점수, 자동 갱신, 챗봇
- `legacy/`, `server/index.js`: 첫 판 화면. `npm run start:old` 로 볼 수 있고 새 화면과 상관없다
- 지도 모양을 바꾸면 `npm run map`

## 점수

- 항목 등급: 평가기준표(`server/rules.js`)를 값에 그대로 적용. S 100, A 75, B 50, C 25, D 0점
- 분야 점수: 항목 가중치로 합산해 그 분야에서 받을 수 있는 최고점 대비 100점으로 환산
- 종합 점수: 분야 가중치 합이 87.5 이므로 87.5점 만점. 2025년 발표본과 같은 산식
- 종합·분야·업종 등급: 228곳 상대평가 (상위 5% S, 30% A, 70% B, 95% C, 나머지 D)
- 업종 묶음은 `server/score.js` 의 `PRESETS` 에서 바꾼다

기업체감도와 민원사례는 점수에 들어가지 않는다.

## 자동 갱신

매일 `UPDATE_HOUR` 시(한국 시각)에 새로 공포된 조례를 확인한다. `UPDATE_HOUR=off` 면 돌지 않는다. `npm run update` 로 바로 돌릴 수도 있다.

- 시행일이 된 조례만, 한 번에 `UPDATE_MAX_LAWS` 건까지 처리한다
- AI 가 뽑은 근거 문장이 조례 원문에 그대로 있고 기준표로 등급이 정해지면 바로 공개하고 이력에 남긴다
- 그렇지 않으면 이전 값을 유지하고 관리 화면의 '확인 대기'에 올린다

## 자료

- `data/regmap.db`: 운영 자료 전부. 이 파일만 백업하면 된다 (서버를 끄고 복사하거나 `sqlite3 .backup`)
- `data/private/`: 이관용 자료. 서버에 올릴 필요가 없다
- 민원사례 원문에는 이름·연락처·회사명이 있다. `data/` 는 저장소나 공개 폴더에 올리지 않는다
- 처음부터 다시 만들기: `scripts/extract_corpus.py` 다음 `scripts/import_data.py`. DB 가 이미 있으면 덮어쓰지 않고 멈춘다

## Vercel (보기 전용)

Vercel 에서는 저절로 보기 전용이 된다. 관리 화면·직접 수정·자동 갱신은 없고 `db-public/regmap.db` 만 읽는다.

1. 이 컴퓨터에서 값을 고치거나 민원을 공개한 뒤 `npm run build:public`. 공개해도 되는 열만 골라 담으므로 민원 원문은 들어가지 않는다
2. `db-public/regmap.db` 를 커밋하고 올리면 다시 배포된다
3. 챗봇을 AI 로 쓰려면 Vercel 환경 변수에 `ANTHROPIC_API_KEY` 만 넣는다. 이용 한도가 서버마다 따로 세어지므로 Claude Console 에서 월 사용 한도를 꼭 건다

이 컴퓨터에서 미리 보기: `PUBLIC_ONLY=1` 로 `npm start`

## 인터넷 공개 (전체 기능)

앱은 기본으로 이 컴퓨터에서만 열린다. 공개할 때는 HTTPS 를 처리하는 프록시(nginx, Caddy 등) 뒤에 두고 `TRUST_PROXY=1` 로 둔다. 이 값이 없으면 모든 이용자가 한 사람으로 세어져 챗봇 한도가 금방 찬다.

## 시험과 비용

- `npm test`: DB 복사본으로 시험하므로 운영 자료는 바뀌지 않는다
- `node scripts/cost.js`: 실제로 보낼 글 길이로 AI 사용료를 추산한다. 실제 사용료는 관리 화면에 쌓인다
