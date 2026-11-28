import html, sys
OUT='/home/user/jarvis/tools/docs-src/'
CSS='''
@page{size:A4;margin:14mm 13mm}
*{box-sizing:border-box}
body{font-family:"Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif;color:#13232d;font-size:11.5pt;line-height:1.6;margin:0}
.cover{background:#04121c;color:#d6f6ff;border-radius:12px;padding:22px 26px;margin-bottom:18px;position:relative;overflow:hidden}
.cover .k{color:#00d9f5;letter-spacing:.35em;font-weight:700;font-size:10pt}
.cover h1{margin:6px 0 6px;font-size:22pt;color:#fff}
.cover p{margin:0;color:#9fc7d6}
.cover .ring{position:absolute;right:-30px;top:-30px;width:170px;height:170px;border-radius:50%;border:10px solid rgba(0,217,245,.25);box-shadow:0 0 0 18px rgba(0,217,245,.08)}
.prep{border:1.5px solid #9fdcea;background:#f1fbfe;border-radius:10px;padding:12px 16px;margin-bottom:16px}
.prep b{color:#007a91}
.prep ul{margin:6px 0 0;padding-left:20px}
.step{display:flex;gap:14px;border:1px solid #d5e3ea;border-radius:10px;padding:13px 16px;margin:0 0 11px;break-inside:avoid}
.num{flex:none;width:34px;height:34px;border-radius:50%;background:#00b8d4;color:#fff;font-weight:700;font-size:15pt;display:flex;align-items:center;justify-content:center}
.step h3{margin:2px 0 4px;font-size:13pt}
.step ol,.step ul{margin:4px 0;padding-left:20px}
.step li{margin:2px 0}
code,.cmd{font-family:Consolas,"D2Coding",monospace;background:#0b1f2b;color:#7ff3ff;border-radius:5px;padding:1px 6px;font-size:10.5pt}
.cmd{display:block;padding:8px 12px;margin:6px 0;font-size:11pt}
.btn{display:inline-block;border:1px solid #889;border-radius:4px;padding:0 6px;font-size:10pt;background:#f4f6f8}
.ok{color:#08824a;font-weight:700}
.warn{background:#fff6e5;border-left:4px solid #f0a020;padding:7px 12px;margin:6px 0;border-radius:4px;font-size:10.5pt}
.tip{background:#eef9f1;border-left:4px solid #2fb36b;padding:7px 12px;margin:6px 0;border-radius:4px;font-size:10.5pt}
h2{font-size:14pt;margin:20px 0 8px;color:#005f72;border-bottom:2px solid #c9eef5;padding-bottom:3px;break-after:avoid}
table{width:100%;border-collapse:collapse;font-size:10.5pt;break-inside:avoid}
th,td{border:1px solid #d5e3ea;padding:6px 9px;text-align:left;vertical-align:top}
th{background:#eaf6fa}
.check li{list-style:none;margin-left:-18px}
.check li::before{content:"☐ ";font-size:12pt}
.small{font-size:9.5pt;color:#567}
'''
def page(title, kicker, sub, body):
    return f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>{title}</title><style>{CSS}</style></head><body><div class="cover"><div class="ring"></div><div class="k">J.A.R.V.I.S. · {kicker}</div><h1>{title}</h1><p>{sub}</p></div>{body}</body></html>'
def step(n,t,b): return f'<div class="step"><div class="num">{n}</div><div><h3>{t}</h3>{b}</div></div>'

pc = page('PC 설치 방법','1 / 3 · WINDOWS','자비스의 본체입니다. 태블릿·아이폰보다 반드시 먼저 설치하세요. (약 30분)',
'<div class="prep"><b>준비물</b><ul><li>Windows PC (인터넷 연결)</li><li><b>Claude 유료 계정</b> (Pro 또는 Max 요금제) — 자비스의 두뇌로 사용</li><li>받은 파일: <b>JARVIS-설치파일.zip</b></li></ul></div>'
+step(1,'자비스 파일 풀기','<ol><li><b>JARVIS-설치파일.zip</b>을 마우스 오른쪽 클릭 → <b>모두 압축 풀기</b></li><li>위치를 <code>C:\\JARVIS-app</code> 으로 입력 → <b>압축 풀기</b></li></ol>')
+step(2,'Node.js 설치 (자비스 실행 프로그램)','<ol><li>인터넷 주소창에 <b>nodejs.org</b> 입력</li><li>초록색 <b>LTS</b> 버튼을 눌러 다운로드</li><li>받은 파일 실행 → 계속 <span class="btn">Next</span> → <span class="btn">Install</span> → <span class="btn">Finish</span></li></ol>')
+step(3,'Claude Code 설치 (내 Claude 계정 연결 프로그램)','<ol><li>키보드 <b>윈도우 키</b> → <b>cmd</b> 입력 → <b>명령 프롬프트</b> 클릭 (검은 창이 열림)</li><li>아래를 그대로 입력하고 <b>Enter</b>:<span class="cmd">npm install -g @anthropic-ai/claude-code</span></li><li>1~2분 기다려 다시 입력 줄(<code>C:\\Users\\...&gt;</code>)이 나오면 완료</li></ol><div class="warn">\'npm\'은(는) 내부 또는 외부 명령이 아닙니다 → 명령 프롬프트를 닫고 <b>새로 연 뒤</b> 다시 입력하세요. 그래도 안 되면 2단계를 다시 하세요.</div>')
+step(4,'내 Claude 계정으로 로그인 (처음 한 번만)','<ol><li>같은 검은 창에 입력하고 Enter:<span class="cmd">claude</span></li><li>화면 색상 선택 등 질문은 <b>Enter</b>로 넘어갑니다</li><li>로그인 방법은 <b>Claude account with subscription</b> (구독 계정) 선택</li><li>인터넷 창이 열리면 Claude 계정으로 로그인 → <b>승인(Authorize)</b></li><li>검은 창으로 돌아와 입력하고 Enter:<span class="cmd">/exit</span></li></ol>')
+step(5,'자비스를 PC 앱으로 설치 (처음 한 번만)','<ol><li><code>C:\\JARVIS-app\\jarvis</code> 폴더의 <b>PC앱-설치.bat</b> 더블클릭</li><li>파란 창 <b>"Windows의 PC 보호"</b>가 뜨면 → <b>추가 정보</b> → <b>실행</b></li><li>"윈도우를 켤 때 자동으로 시작할까요?" → <b>예</b> 추천 (태블릿·아이폰·Siri가 항상 연결됨)</li><li>"설치가 끝났습니다" → <b>확인</b> → 자비스 창이 열리면 <span class="ok">성공!</span></li></ol><div class="tip">이제부터는 <b>바탕화면의 JARVIS 아이콘</b>(또는 시작 메뉴)으로 실행합니다. 검은 창 없이 자비스 창만 열리고, 창을 닫아도 자비스는 뒤에서 계속 켜져 있습니다(태블릿·Siri용). 완전히 끄려면 자비스 <b>설정 → 자비스 끄기</b>.</div><div class="warn">자비스 창이 열리지 않으면 <b>start-windows.bat</b>을 실행해 보세요. 검은 창에 원인이 표시됩니다.</div>')
+step(6,'첫 테스트','<ul class="check"><li>입력창에 <b>안녕</b> 입력 → Enter → 자비스가 답하고 목소리로 읽어줌</li><li>🎙 버튼 → <b>마이크 허용</b> → "오늘 자동차 업계 뉴스 알려줘"라고 말하기</li><li>"내 이름은 ○○야, 기억해줘" → <code>C:\\Users\\내이름\\JARVIS\\메모</code> 폴더에 파일이 생겼는지 확인</li></ul><div class="small">음성은 <b>Chrome</b> 또는 <b>Edge</b>에서 됩니다. 📎 버튼(또는 끌어다 놓기·붙여넣기)으로 사진과 PDF를 보낼 수 있습니다.</div>')
+'<h2>태블릿·아이폰도 쓸 경우 (PC에 한 번만 설정)</h2>'
+step(7,'Tailscale 설치 — 밖에서도, 음성까지 되는 안전한 연결','<ol><li><b>tailscale.com/download</b> → <b>Windows</b> 다운로드 → 설치</li><li>작업 표시줄 오른쪽 아래 Tailscale 아이콘 → <b>Log in</b> → 구글 계정 등으로 로그인<br><span class="small">※ 태블릿·아이폰에서도 <b>같은 계정</b>으로 로그인해야 합니다. 어떤 계정인지 메모해 두세요.</span></li><li>자비스가 실행된 상태에서 <b>명령 프롬프트를 하나 더</b> 열고 입력:<span class="cmd">tailscale serve --bg 7777</span></li><li>처음에는 <b>HTTPS를 켜라는 링크</b>가 나올 수 있습니다 → 링크를 열어 허용 → 위 명령을 한 번 더 입력</li><li>화면에 나온 주소를 메모합니다 (태블릿·아이폰에서 사용):<span class="cmd">https://내PC이름.xxxx.ts.net</span></li></ol><div class="tip">이 설정은 한 번만 하면 PC를 껐다 켜도 유지됩니다. 매번 할 일은 <b>start-windows.bat 실행</b>뿐입니다.</div>')
+'<h2>업데이트 (다시 설치할 필요 없음)</h2>'
+step('↻','새 버전이 나오면','<ol><li>자비스 화면 위쪽에 <b>"새 버전 ○○이(가) 있습니다"</b> 알림이 뜹니다 (PC·태블릿·아이폰 어디서든)</li><li><b>업데이트</b> 버튼 → 바뀐 내용 확인 → <b>확인</b></li><li>30초쯤 뒤 자비스가 새 버전으로 다시 열리면 끝</li></ol><div class="tip">기록·메모·받은 파일은 그대로 유지됩니다. 직접 확인하려면 <b>설정 → 업데이트 확인</b>. 혹시 문제가 생겨도 이전 파일이 <code>.backup</code> 폴더에 보관됩니다.</div>')
+'<h2>문제가 생기면</h2><table><tr><th>화면에 나온 내용</th><th>해결 방법</th></tr>'
+'<tr><td>[오류] Node.js가 설치되어 있지 않습니다</td><td>2단계를 다시 하고, 컴퓨터를 재시작한 뒤 다시 실행</td></tr>'
+'<tr><td>[오류] Claude Code가 설치되어 있지 않습니다</td><td>3단계를 다시 하세요</td></tr>'
+'<tr><td>JARVIS 아이콘을 눌러도 창이 안 열림</td><td><b>start-windows.bat</b>을 실행해서 검은 창의 오류를 확인하세요. 또는 Edge 주소창에 <code>http://localhost:7777</code> 직접 입력</td></tr>'
+'<tr><td>자비스가 "시스템 오류"라고 답함</td><td>명령 프롬프트에서 <code>claude</code> 입력 → 로그인 상태 확인 (4단계). 오류 문구를 캡처해서 보내 주세요</td></tr>'
+'<tr><td>🎙 버튼이 안 됨</td><td>주소창 왼쪽 자물쇠(또는 ⓘ) 아이콘 → <b>마이크: 허용</b></td></tr>'
+'</table><p class="small">자료와 기록은 모두 <code>C:\\Users\\내이름\\JARVIS</code> 폴더에 저장됩니다. 자비스의 성격·방향성은 이 폴더의 <b>CLAUDE.md</b> 파일을 메모장으로 열어 수정합니다.</p>')

android = page('안드로이드 태블릿 설치 방법','2 / 3 · ANDROID','갤럭시탭 등 안드로이드 태블릿·휴대폰에서 자비스를 앱처럼 쓰는 방법 (약 10분)',
'<div class="prep"><b>시작 전 확인</b><ul class="check"><li>PC 설치 방법 <b>1~7단계 완료</b> (7단계에서 메모한 <code>https://…ts.net</code> 주소 필요)</li><li>PC에서 자비스가 <b>켜져 있음</b> (PC 앱 설치 때 자동 시작을 &#39;예&#39;로 했다면 PC만 켜져 있으면 됨)</li></ul><div class="small">별도 다운로드 파일은 없습니다. 태블릿은 PC 자비스에 접속하는 화면 역할을 하고, 모든 기록은 PC에 저장됩니다.</div></div>'
+step(1,'Tailscale 앱 설치','<ol><li><b>Play 스토어</b>에서 <b>Tailscale</b> 검색 → 설치</li><li>앱 실행 → <b>PC와 같은 계정</b>으로 로그인</li><li>"VPN 연결 요청" 창이 뜨면 <b>확인</b></li><li>앱 화면에 내 PC 이름이 보이면 <span class="ok">연결 완료</span></li></ol>')
+step(2,'Chrome으로 자비스 열기','<ol><li><b>Chrome</b> 앱 실행 (삼성 인터넷 말고 Chrome 권장)</li><li>주소창에 PC 7단계에서 메모한 주소 입력:<span class="cmd">https://내PC이름.xxxx.ts.net</span></li><li>자비스 화면이 나오면 <span class="ok">성공</span></li></ol>')
+step(3,'홈 화면에 앱으로 설치','<ol><li>Chrome 오른쪽 위 <b>⋮</b> (점 3개)</li><li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b> → <b>설치</b></li><li>홈 화면에 <b>JARVIS</b> 아이콘이 생깁니다</li></ol>')
+step(4,'첫 실행과 테스트','<ul class="check"><li>홈 화면의 JARVIS 아이콘 실행 (전체 화면 앱으로 열림)</li><li>🎙 버튼 → <b>마이크 허용</b> → "안녕 자비스" 말하기</li><li>PC에서 한 대화를 기억하는지 확인: "내 이름이 뭐였지?"</li></ul><div class="tip">설정 → <b>"자비스" 호출어 상시 대기</b>를 켜면, 화면이 켜져 있는 동안 "자비스, ○○ 알려줘"로 부를 수 있습니다.</div>')
+'<h2>사진·파일 보내기</h2>'
+step('📎','사진이나 문서를 자비스에게 보내기','<ol><li>입력창 왼쪽 <b>📎</b> 버튼</li><li><b>사진 찍기</b> 또는 <b>갤러리/파일</b>에서 선택 (여러 장 가능)</li><li>"이 불량 원인이 뭘까?"처럼 질문을 쓰거나 🎙로 말하고 <b>➤</b></li></ol><div class="tip">보낸 파일은 PC의 <code>JARVIS\\받은파일\\날짜</code> 폴더에 저장됩니다. 사진·PDF·텍스트(csv, txt)를 읽을 수 있습니다. 엑셀·워드는 <b>PDF로 저장</b>하거나 화면을 <b>사진으로 찍어</b> 보내 주세요.</div>')
+'<h2>Tailscale 없이 간단히 해보기 (같은 와이파이, 글자만)</h2>'
+step('+','와이파이 방식','<ol><li>PC에서 start-windows.bat 대신 <b>start-windows-tablet.bat</b> 실행<br><span class="small">Windows 방화벽 창이 뜨면 <b>개인 네트워크</b> 허용</span></li><li>PC 검은 창에 나온 <code>http://192.168.x.x:7777/?key=…</code> 주소를 태블릿 Chrome에 그대로 입력</li></ol><div class="warn">이 방식은 PC와 <b>같은 와이파이</b>에서만 되고, 🎙 음성 입력은 안 됩니다 (글자 대화만 가능). 대신 키보드의 🎤 음성 입력 버튼은 쓸 수 있습니다.</div>')
+'<h2>문제가 생기면</h2><table><tr><th>증상</th><th>해결 방법</th></tr>'
+'<tr><td>사이트에 연결할 수 없음</td><td>① PC 자비스 검은 창이 켜져 있는지 ② 태블릿 Tailscale 앱이 <b>연결됨</b>인지 확인</td></tr>'
+'<tr><td>"접속 키"를 물어봄</td><td>와이파이 방식에서만 나옵니다. PC 검은 창의 <b>접속 키</b>를 입력 (기기당 한 번)</td></tr>'
+'<tr><td>🎙 버튼이 안 됨</td><td>주소가 <b>https://</b>로 시작하는지 확인 → 설정 → 앱 → Chrome → 권한 → 마이크 허용</td></tr>'
+'<tr><td>블루투스 이어폰으로 말하면 인식 안 됨</td><td>🎙를 누른 뒤 <b>"말씀하세요"</b>가 표시되면 말하세요 (이어폰 마이크가 켜지는 데 1초쯤 걸림). 화면에 나온 안내 문구를 따르고, 그래도 안 되면 키보드의 🎤 받아쓰기를 쓰세요</td></tr>'
+'<tr><td>목소리가 안 나옴</td><td>태블릿 미디어 볼륨 확인, 자비스 설정의 <b>음성으로 대답하기</b> 체크 확인</td></tr></table>')

iphone = page('아이폰 설치 방법','3 / 3 · iPHONE / iPAD','아이폰·아이패드에서 앱처럼 쓰고, "시리야, 자비스"로 부르는 방법 (약 15분)',
'<div class="prep"><b>시작 전 확인</b><ul class="check"><li>PC 설치 방법 <b>1~7단계 완료</b> (7단계에서 메모한 <code>https://…ts.net</code> 주소 필요)</li><li>PC에서 자비스가 <b>켜져 있음</b> (자동 시작을 &#39;예&#39;로 했다면 PC만 켜져 있으면 됨)</li></ul><div class="small">별도 다운로드 파일은 없습니다. 아이패드도 똑같은 방법으로 설치합니다.</div></div>'
+step(1,'Tailscale 앱 설치','<ol><li><b>App Store</b>에서 <b>Tailscale</b> 검색 → 받기</li><li>앱 실행 → <b>PC와 같은 계정</b>으로 로그인</li><li>"VPN 구성 추가" 창이 뜨면 <b>허용</b> → 아이폰 암호 입력</li><li>내 PC 이름이 보이고 스위치가 <b>켜짐</b>이면 <span class="ok">연결 완료</span></li></ol>')
+step(2,'Safari로 자비스 열기','<ol><li><b>Safari</b> 실행 (꼭 Safari로 하세요)</li><li>주소창에 PC 7단계에서 메모한 주소 입력:<span class="cmd">https://내PC이름.xxxx.ts.net</span></li></ol>')
+step(3,'홈 화면에 앱으로 추가','<ol><li>화면 아래 <b>공유 버튼</b> (네모에 위쪽 화살표 ⬆)</li><li>아래로 내려 <b>홈 화면에 추가</b> → 오른쪽 위 <b>추가</b></li><li>홈 화면의 <b>JARVIS</b> 아이콘으로 실행</li></ol>')
+step(4,'첫 실행과 테스트','<ul class="check"><li>🎙 버튼 → 마이크·음성 인식 <b>허용</b> → "안녕 자비스" 말하기</li><li>자비스가 목소리로 답하는지 확인 (무음 스위치 OFF, 볼륨 확인)</li></ul><div class="tip">🎙 버튼이 안 되면 입력창을 누르고 <b>키보드의 🎤 (받아쓰기) 버튼</b>으로 말하세요. 같은 효과입니다.</div>')
+'<h2>사진·파일 보내기</h2>'
+step('📎','사진이나 문서를 자비스에게 보내기','<ol><li>입력창 왼쪽 <b>📎</b> 버튼</li><li><b>사진 찍기</b> 또는 <b>사진 보관함/파일</b>에서 선택 (여러 장 가능)</li><li>"이 불량 원인이 뭘까?"처럼 질문을 쓰거나 🎙로 말하고 <b>➤</b></li></ol><div class="tip">보낸 파일은 PC의 <code>JARVIS\\받은파일\\날짜</code> 폴더에 저장됩니다. 사진·PDF·텍스트(csv, txt)를 읽을 수 있습니다. 엑셀·워드는 <b>PDF로 저장</b>하거나 화면을 <b>사진으로 찍어</b> 보내 주세요.</div>')
+'<h2>"시리야, 자비스" 만들기</h2>'
+step(5,'자비스 앱에서 연결 안내 열기','<ol><li>아이폰 홈 화면의 <b>JARVIS</b> 앱 → 오른쪽 위 <b>설정</b></li><li><b>📱 "시리야, 자비스" 연결 안내</b> 버튼</li><li><b>복사</b> 버튼으로 내 주소 복사 → <b>🔌 연결 테스트</b>를 눌러 <span class="ok">✓ 연결되었습니다</span>가 나오는지 확인</li></ol><div class="tip">안내 화면에 단축어 만드는 순서가 그대로 나오고, <b>단축어 앱 열기</b> 버튼도 있습니다. 화면을 보면서 따라 하세요.</div>')
+step(6,'단축어 만들기 (동작 3개)','<ol><li><b>단축어</b> 앱 → 오른쪽 위 <b>+</b> → 맨 위 이름을 <b>자비스</b>로 변경</li><li><b>동작 추가</b> → 검색 <b>"받아쓰기"</b> → <b>텍스트 받아쓰기</b> 선택<br><span class="small">(▸ 눌러서 언어: <b>한국어</b>)</span></li><li><b>동작 추가</b> → 검색 <b>"URL"</b> → <b>URL 콘텐츠 가져오기</b> 선택<ul><li>파란 <b>URL</b> 부분 → 5단계에서 복사한 주소 붙여넣기</li><li><b>▸</b> 눌러 펼치기 → 방법: <b>POST</b></li><li>요청 본문: <b>JSON</b> → <b>새로운 필드 추가</b> → <b>텍스트</b></li><li>키: <code>text</code> / 값: 칸을 누르고 키보드 위의 <b>받아쓴 텍스트</b> 선택</li></ul></li><li><b>동작 추가</b> → 검색 <b>"말하기"</b> → <b>텍스트 말하기</b> 선택 (입력이 <b>URL의 콘텐츠</b>로 자동 연결됨)</li><li>오른쪽 위 <b>완료</b></li></ol>')
+step('★','더 빠르게 부르기','<ul><li><b>아이폰 뒷면 두 번 톡톡</b>: 설정 → 손쉬운 사용 → 터치 → <b>뒷면 탭</b> → 이중 탭 → <b>자비스</b></li><li><b>동작 버튼</b> (아이폰 15 Pro 이상): 설정 → 동작 버튼 → <b>단축어</b> → 자비스</li><li><b>홈 화면 아이콘</b>: 단축어 앱에서 자비스 단축어 길게 누르기 → 공유 → 홈 화면에 추가</li></ul>')
+step(7,'Siri로 부르기','<ul class="check"><li><b>"시리야, 자비스"</b> → 삐 소리 후 질문 → 자비스가 답함</li><li>애플워치, 에어팟, <b>CarPlay(운전 중)</b>에서도 똑같이 됩니다</li></ul><div class="tip">Siri로 물으면 짧게(2~3문장) 답합니다. 오래 걸리는 조사는 "기록에 남겨 두겠다"고 답하고, 결과는 자비스 앱 대화 기록에 저장됩니다.</div>')
+'<h2>문제가 생기면</h2><table><tr><th>증상</th><th>해결 방법</th></tr>'
+'<tr><td>Safari가 "서버를 찾을 수 없음"</td><td>① PC 자비스 검은 창이 켜져 있는지 ② 아이폰 Tailscale 스위치가 <b>켜짐</b>인지 확인</td></tr>'
+'<tr><td>Siri가 "URL에 연결할 수 없음"</td><td>위와 같음. 그리고 단축어의 URL 끝이 <code>/api/siri</code>인지 확인</td></tr>'
+'<tr><td>Siri가 엉뚱한 답을 함</td><td>단축어 이름이 정확히 <b>자비스</b>인지 확인. "시리야, <b>자비스 실행</b>"이라고 해도 됩니다</td></tr>'
+'<tr><td>블루투스 이어폰으로 말하면 인식 안 됨</td><td>🎙를 누른 뒤 <b>"말씀하세요"</b>가 표시되면 말하세요 (이어폰 마이크가 켜지는 데 1초쯤 걸림). 화면에 나온 안내 문구를 따르고, 그래도 안 되면 키보드의 🎤 받아쓰기를 쓰세요 — <b>이어폰을 낀 상태에선 "시리야, 자비스"가 가장 잘 됩니다</b></td></tr>'
+'<tr><td>목소리가 안 나옴</td><td>아이폰 옆 <b>무음 스위치</b> 끄기, 볼륨 올리기, 자비스 설정의 <b>음성으로 대답하기</b> 확인</td></tr>'
+'<tr><td>Tailscale 없이 해보고 싶음</td><td>PC에서 <b>start-windows-tablet.bat</b> 실행 → PC 화면의 <code>http://192.168…/?key=…</code> 주소를 Safari에 입력 (같은 와이파이에서만, 글자+키보드 받아쓰기로 사용)</td></tr></table>')

for name, doc in [('1_PC_설치방법',pc),('2_안드로이드태블릿_설치방법',android),('3_아이폰_설치방법',iphone)]:
    open(OUT+name+'.html','w',encoding='utf-8').write(doc)
print('ok')
