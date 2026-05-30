# 멘탈 코치 — 운동선수용 AI 멘탈 트레이닝

`index.html` 한 페이지 프론트엔드 + Gemini API를 안전하게 중계하는 백엔드 함수(`/api/chat`)로 구성된 웹앱입니다.
링크 하나로 모바일에서 앱처럼 열 수 있고, **유료 Gemini 키는 서버에만 보관**되어 브라우저로 노출되지 않습니다.

## 구조
```
index.html          프론트엔드 (앱뷰 화면)
api/chat.js         서버리스 함수 — POST /api/chat (키를 숨긴 채 Gemini 중계)
api/_gemini.js      Gemini 호출 핵심 로직 (모델 폴백 + 재시도)
dev-server.js       로컬 테스트용 서버 (정적 + /api/chat)
icons/              앱 아이콘 (파비콘 / 홈화면 아이콘)
```

## 로컬에서 실행 (선택)
```powershell
Copy-Item .env.example .env      # .env 에 GEMINI_API_KEY=AIza... 입력
node dev-server.js               # http://localhost:8080
```
키가 없어도 화면은 뜨고, 우측 상단 🎭 시연 모드(기본 ON)로 준비된 답변을 볼 수 있습니다.
실제 AI를 쓰려면 시연 모드를 끄세요.

## Vercel 배포 (공개 URL 만들기)
1. https://aistudio.google.com/app/apikey 에서 Gemini API 키 발급
   (유료로 쓰려면 Google Cloud 결제 연결된 프로젝트의 키 사용)
2. 이 폴더를 GitHub 저장소에 올림
3. https://vercel.com 에 GitHub로 로그인 → **Add New… → Project** → 저장소 선택
4. **Environment Variables** 에 추가:
   - Name: `GEMINI_API_KEY`
   - Value: 발급받은 키(AIza…)
5. **Deploy** → `https://<프로젝트명>.vercel.app` 주소 생성 완료

> 별도 빌드 설정 불필요(Framework Preset: Other). 정적 파일은 그대로 서빙되고
> `api/` 폴더의 함수는 자동으로 서버리스 함수가 됩니다.

### CLI로 배포하려면
```powershell
npm i -g vercel
vercel              # 안내에 따라 연결
vercel env add GEMINI_API_KEY    # 키 입력
vercel --prod       # 운영 배포
```

## 비용 보호 팁
- `api/chat.js` 에서 `maxTokens` 를 2048로 상한 처리해 두었습니다.
- Google AI Studio / Cloud 콘솔에서 **예산 알림·할당량(quota)** 을 설정해 두는 것을 권장합니다.
- 공개 URL을 남용으로부터 보호하려면 추후 간단한 rate-limit(요청 횟수 제한)을 추가할 수 있습니다.
