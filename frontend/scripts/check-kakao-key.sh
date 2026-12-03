#!/usr/bin/env bash
# 카카오맵 JavaScript 키 · 도메인 등록 점검
#
#   npm run check:kakao                      # 기본: http://localhost:5173, http://localhost:8080
#   npm run check:kakao -- https://my.app    # 확인할 도메인 직접 지정 (여러 개 가능)
#
# 키 값은 출력하지 않는다. 콘솔의 키와 맞춰 보도록 앞 4자리·뒤 4자리만 보여준다.
set -uo pipefail

cd "$(dirname "$0")/.."
ENV_FILE=".env.local"

red() { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[33m%s\033[0m\n' "$*"; }

# 1) 키 읽기
if [[ ! -f "$ENV_FILE" ]]; then
  red "✗ $ENV_FILE 이 없습니다. → cp .env.example .env.local 후 VITE_KAKAO_MAP_KEY 를 채우세요."
  exit 1
fi
KEY=$(sed -n 's/^[[:space:]]*VITE_KAKAO_MAP_KEY[[:space:]]*=[[:space:]]*//p' "$ENV_FILE" | tail -1 | tr -d '"'"'"' \r')
if [[ -z "$KEY" ]]; then
  red "✗ $ENV_FILE 에 VITE_KAKAO_MAP_KEY 값이 비어 있습니다."
  exit 1
fi

echo "키: ${KEY:0:4}…${KEY: -4} (${#KEY}자) — 콘솔 [앱 → 플랫폼 키 → JavaScript 키] 값과 같은지 확인"
if [[ ${#KEY} -ne 32 || ! "$KEY" =~ ^[0-9a-f]+$ ]]; then
  yellow "  ⚠ 보통 JavaScript 키는 32자리 16진수입니다. REST API·Admin·Native 키를 넣지 않았는지 확인하세요."
fi
echo

# 2) 키 자체 유효성 (Referer 없이 → 키가 존재하면 SDK 본문이 내려옴)
URL="https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KEY}&autoload=false"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL")
if [[ "$code" == "000" ]]; then
  red "✗ dapi.kakao.com 에 연결하지 못했습니다 (네트워크·프록시 확인)."
  exit 1
elif [[ "$code" != "200" ]]; then
  red "✗ 키 자체가 거부됩니다 (HTTP $code). 키 값이 틀렸거나 삭제·비활성화된 키일 수 있습니다."
  exit 1
fi
green "✓ 키 유효 (SDK 응답 OK)"
echo

# 3) 도메인별 확인 (브라우저처럼 Referer 를 붙여 요청)
DOMAINS=("$@")
[[ ${#DOMAINS[@]} -eq 0 ]] && DOMAINS=("http://localhost:5173" "http://localhost:8080")

fail=0
for d in "${DOMAINS[@]}"; do
  d="${d%/}"
  body=$(curl -s --max-time 10 -w $'\n%{http_code}' -H "Referer: ${d}/" "$URL")
  code="${body##*$'\n'}"
  body="${body%$'\n'*}"
  if [[ "$code" == "200" ]]; then
    green "✓ $d  허용됨"
  else
    fail=1
    msg=$(printf '%s' "$body" | sed -n 's/.*"message":"\([^"]*\)".*/\1/p')
    red "✗ $d  HTTP $code ${msg:+— $msg}"
  fi
done

if [[ $fail -ne 0 ]]; then
  echo
  yellow "도메인이 거부되면 확인할 것:"
  echo "  1. 앱 → 플랫폼 키 → JavaScript 키 → 수정 → 'JavaScript SDK 도메인' 에 위 도메인 등록 후 저장"
  echo "  2. 형식: http://localhost:5173 (https 아님, 끝 '/'·경로 없음)"
  echo "  3. 위에 표시된 키(앞·뒤 4자리)가 도메인을 등록한 그 앱·그 키인지"
  echo "  4. 저장 직후면 몇 분 뒤 다시 실행"
  echo "  5. 지도가 안 그려지면: 앱 → 제품 설정 → 카카오맵 사용 설정 ON"
  exit 1
fi

echo
green "모두 통과. 개발 서버를 재시작(키를 바꿨다면)하고 /map 을 열어 보세요."
