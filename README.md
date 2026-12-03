# 낚시 로그북 (Fishing Logbook)

내 조행을 기록하는 로그북. 이후 공개 조행이 커뮤니티/포인트 지도로 확장됩니다.

## 스택
- 백엔드: Kotlin + Spring Boot 3.3, Spring Data JPA, Spring Security + JWT, H2(기본) / PostgreSQL(프로필 전환)
- 프론트: React 19 + TypeScript + Vite (PWA)

## 구조
```
fishing-logbook/
├─ settings.gradle.kts / build.gradle.kts   # Gradle 멀티모듈 루트 (공통 설정)
├─ backend/
│  ├─ logbook-api/       # Spring Boot 실행 모듈: 컨트롤러·서비스·보안(JWT)·application.yml
│  ├─ logbook-domain/    # JPA 엔티티·리포지토리
│  ├─ logbook-external/  # 외부 연동: Open-Meteo(날씨·바람·파고), 국립해양조사원 조석(물때)
│  └─ logbook-common/    # 순수 Kotlin 유틸 (GeoUtil)
└─ frontend/             # React PWA (npm, Gradle 밖)
```
의존 방향: `logbook-api → domain · external · common`, `logbook-external → common`.
비밀 설정은 `backend/logbook-api/src/main/resources/application-local.yml`(gitignore)에 둡니다.

## 실행
```bash
./gradlew :logbook-api:bootRun   # 작업 디렉터리는 레포 루트 (./data, ./uploads 위치 유지)
# → http://localhost:8080
# H2 콘솔: http://localhost:8080/h2-console (JDBC URL: jdbc:h2:file:./data/logbook)
# 데이터는 ./data/logbook.mv.db 에 유지됩니다.
```

PostgreSQL로 실행:
```bash
SPRING_PROFILES_ACTIVE=postgres ./gradlew :logbook-api:bootRun
```

## API 요약

### 인증 (토큰 불필요)
| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/api/auth/signup` | 회원가입 → JWT 발급 |
| POST | `/api/auth/login` | 로그인 → JWT 발급 |

### 조행 (헤더 `Authorization: Bearer <token>` 필요)
| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/api/trips` | 조행 등록(조과 포함) |
| GET | `/api/trips` | 내 조행 목록 |
| GET | `/api/trips/{id}` | 조행 상세 (내 것 또는 공개 조행, 상세에만 `social`: 좋아요·댓글 수) |
| PUT | `/api/trips/{id}` | 조행 수정 |
| DELETE | `/api/trips/{id}` | 조행 삭제 |
| GET | `/api/stats/me` | 내 통계(총 출조수, 어종별 마릿수) |
| POST | `/api/uploads` | 사진 업로드(multipart `file`) → `{ url }` |
| GET | `/api/map/nearby` | 내 주변 공개 조행(포인트) 검색 `?lat=&lng=&radiusKm=20&limit=50` |

### Phase 2 자동화
- **환경 자동 채움**: 조행 등록 시 `latitude`/`longitude`가 있으면 `EnvironmentDataProvider`가
  날씨·수온·바람·파고를 자동으로 채웁니다.
  - 기본 구현: **`OpenMeteoProvider`**(`@Primary`, 한국 연안 대상, API 키 불필요)
    - 날씨/바람: `api.open-meteo.com/v1/forecast` (GFS·ICON 등 다중 모델 블렌드)
    - 해양(파고·표층수온): `marine-api.open-meteo.com/v1/marine`
    - `timezone=auto` + 조행 시각에 가장 가까운 시간대 값 선택
    - 응답 필드: `windSpeedMs`, `windDirectionDeg`, `windDirectionText`(16방위 한글), `windGustMs`, `waveHeightM`, `waterTemp`(SST)
  - 외부 호출 실패 시 조용히 null (조행 등록은 항상 성공)
  - 물때/조석: **`KhoaTideProvider`** — 국립해양조사원(바다누리) 조석예보
    - data.go.kr `tideFcstHghLw` API, 좌표 → 가장 가까운 조위관측소(62개소) 자동 선택
    - 고조/저조 시각으로 들물/날물 판정 → `tideInfo` 예) `"들물 · 다음 고조 18:50 (통영 기준)"`
    - **공공데이터포털 서비스키 필요**: 환경변수 `KHOA_SERVICE_KEY` (미설정 시 물때만 생략, 나머지는 정상)
    - 관측소 목록: `backend/logbook-external/src/main/resources/khoa-tide-stations.json` (공식 "조위관측소 운영현황"으로 갱신 가능)
  - `OpenMeteoProvider` + `KhoaTideProvider`를 **`CompositeEnvironmentDataProvider`(@Primary)**가 병합
  - 테스트용 `StubEnvironmentDataProvider`(외부 호출 없음)도 유지

#### KHOA 조석 활성화
```bash
export KHOA_SERVICE_KEY="공공데이터포털에서 발급받은 키"
./gradlew :logbook-api:bootRun
# → 좌표가 있는 조행 등록 시 tideInfo 자동 채움
```
- **지도 검색**: `/api/map/nearby`는 바운딩 박스로 1차 조회 후 Haversine으로 반경을 정밀 필터링하고 거리순 정렬.

### Phase 3 커뮤니티 (토큰 필요)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/feed` | 전체 최신 공개 조행 피드 `?page=0&size=20` |
| GET | `/api/feed/following` | 내가 팔로우하는 사용자들의 공개 조행 피드 |
| GET | `/api/spots` | 포인트별 조황 집계 `?minTripCount=1` |
| GET | `/api/users/{id}` | 사용자 프로필(조행/팔로워/팔로잉 수, 남의 프로필은 공개 조행 수만) |
| GET | `/api/users/{id}/trips` | 사용자의 공개 조행 `?page=0&size=20` |
| POST/DELETE | `/api/users/{id}/follow` | 팔로우 / 언팔로우 |
| POST/DELETE | `/api/trips/{id}/like` | 좋아요 / 취소 (내 것 또는 공개 조행만, 아니면 404) |
| GET/POST | `/api/trips/{id}/comments` | 댓글 목록 / 작성 (내 것 또는 공개 조행만, 아니면 404) |
| DELETE | `/api/comments/{id}` | 댓글 삭제(본인만) |

- **피드**: 공개(PUBLIC) 조행만 노출. 좋아요/댓글 수·작성자·내가 좋아요했는지를 배치 조회(N+1 방지)로 함께 내려줌.
- **포인트 집계**: 공개 조행을 약 1km 격자(좌표 소수점 2자리)로 묶어 어종별 조황을 합산 → "이 포인트에서 뭐가 잡히나" 요약.

## 빠른 테스트 (curl)
```bash
# 1) 회원가입
TOKEN=$(curl -s -X POST localhost:8080/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"me@test.com","password":"password1","nickname":"조사"}' \
  | sed -E 's/.*"token":"([^"]+)".*/\1/')

# 2) 조행 등록
curl -s -X POST localhost:8080/api/trips \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{
    "title":"방파제 광어 조행",
    "fishedAt":"2026-11-27T06:00:00",
    "placeName":"대부도 방아머리",
    "latitude":37.25,"longitude":126.58,
    "weather":"맑음","waterTemp":14.5,"tideInfo":"들물",
    "visibility":"PUBLIC",
    "gears":["원투대","2000번릴"],
    "catches":[{"species":"광어","count":2,"lengthCm":45.0}]
  }'

# 3) 통계
curl -s localhost:8080/api/stats/me -H "Authorization: Bearer $TOKEN"
```

## 프론트엔드 (`frontend/`)
모바일 우선 PWA — React 19 + TypeScript + Vite, TanStack Query, React Router, Tailwind v4.

### 개발
```bash
./gradlew :logbook-api:bootRun      # 백엔드 :8080
cd frontend && npm install && npm run dev   # 프론트 :5173 (/api·/uploads 는 8080 으로 프록시 → CORS 불필요)
```
- 폰에서 확인: 같은 Wi-Fi에서 `http://<PC IP>:5173`. 단, **현재 위치는 https 또는 localhost 에서만 동작**하므로
  폰에서 위치까지 보려면 터널(ngrok 등)이나 https 개발 서버가 필요.

### 배포 (서버 하나로)
```bash
cd frontend && npm run build      # → frontend/dist
cd .. && ./gradlew :logbook-api:bootJar   # dist 를 static/ 으로 포함 → backend/logbook-api/build/libs/
```
- `SpaController`가 `/`, `/login`, `/trips/**` 를 `index.html` 로 넘김. 인증은 `/api/**` 에서만.

### 화면 (1차)
| 경로 | 화면 |
|---|---|
| `/login` | 로그인 / 회원가입 |
| `/` | 내 조행 목록 + 통계 |
| `/trips/new` | 조행 등록 — 현재 위치, 조과별 사진(업로드 전 1600px로 축소), 공개 범위 |
| `/trips/:id` | 상세 — 서버가 자동으로 채운 날씨·수온·바람·파고·물때 표시, 삭제 |

## 다음 단계
- 프론트: 주변 포인트 지도(카카오맵) → 피드·프로필·팔로우·좋아요·댓글 → 조행 수정
- 인증: refresh token (현재 JWT 24h 만료 시 다시 로그인)
- 위치: geohash 또는 PostGIS로 "내 주변 포인트" 검색
- 사진 저장: 로컬 → S3 + CDN
- 테스트 보강 (현재 조석만 있음)
