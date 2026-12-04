const workspaceHelpSource = `
# 작업공간 도움말

## 프로젝트 {#projects}
**내 프로젝트** 목록에서 프로젝트 옆 **삭제**를 누르고 확인합니다. 서버에 저장된 프로젝트와 이 브라우저의 해당 초안을 삭제합니다. 보관이 필요하면 먼저 **JSON 저장**을 사용합니다.
프로젝트를 만들거나 목록에서 기존 프로젝트를 엽니다. SysML, 요구사항과 분석 모델은 열린 프로젝트에 속합니다. **Supabase 저장**은 프로젝트 전체를 서버에 저장하고 **JSON 저장**은 사본을 내려받습니다. 최초 입력은 작업 중인 프로젝트 초안에 반영됩니다.

## 체크리스트 {#checklist}
**+ 체크리스트 추가**로 검토 범위별 기록을 만들고 목록에서 선택합니다. 대상 SysML이나 관련 분석을 연결한 뒤 검토 항목, 판정과 근거를 기록하고 **모델 속성 저장**을 누릅니다. 대상 리비전은 판정 근거에 함께 기록할 수 있습니다.

## SysML {#sysml}
도형을 우클릭하고 **항목 삭제**를 선택합니다. 삭제 전에 하위 항목도 함께 삭제되는지 확인합니다.
프로젝트를 연 뒤 모델을 추가하거나 왼쪽 트리에서 엽니다. 캔버스와 편집 도구로 엘리먼트, 기능, 고장과 커넥터를 구성합니다. RBD에서는 프로젝트의 SysML 엘리먼트를 블록으로 가져올 수 있습니다.

시스템 경계나 하드웨어·소프트웨어 범위마다 **SysML 모델 추가**를 사용합니다. 트리에서 항목을 선택해 속성과 포함 관계를 편집합니다. 고장 항목은 가이드워드, FMEA 도출, FTA와 컬렉션에서 재사용할 수 있습니다.

**−**와 **+** 또는 \`Ctrl\`·\`⌘\`와 휠로 배율을 바꿉니다. 현재 배율 버튼을 누르면 100%로 돌아갑니다. \`Esc\`는 진행 중인 연결, 이동 또는 크기 조절을 취소합니다. 확정한 편집은 \`Ctrl+Z\` 또는 \`⌘+Z\`로 되돌립니다.

**Failure Net**에서도 같은 배율 조작을 사용합니다. 다른 고장을 선택하면 배율을 유지한 채 해당 고장을 가운데에 표시합니다.

## ISO 25119 · AgPLr {#risk-agpl}
심각도, 노출과 제어 가능성을 선택하고 농업·임업 기계의 요구 AgPLr을 표에서 확인합니다.

## ISO 13849 · PLr {#risk-pl}
상해의 심각도, 노출 빈도·지속 시간과 회피 가능성을 선택해 요구 성능 수준 PLr을 확인합니다.

## IEC 61508 · SIL {#risk-sil}
위험 그래프의 입력 조건을 선택하고 해당 SIL 결정 경로를 확인합니다.

## ISO 26262 · HARA / ASIL {#hara}
위험 사건의 심각도, 노출과 제어 가능성을 입력해 ASIL 또는 QM 결과를 확인합니다.

## ISO 26262-12 · MSIL {#risk-msil}
모터사이클 위험 사건의 분류 조건을 선택해 MSIL 결정 결과를 확인합니다.

## ARP4761 · FHA / DAL {#risk-dal}
고장 조건의 심각도에 따른 DAL 분류를 확인합니다.

## 요구사항 {#requirements}
프로젝트에서 요구사항을 만들고 트리에서 선택해 내용을 편집합니다. 요구사항의 계층과 연결 관계는 프로젝트와 함께 관리됩니다.

추적성 및 GSN 다이어그램에서 **−**와 **+** 또는 \`Ctrl\`·\`⌘\`와 휠로 배율을 바꿉니다. 현재 배율 버튼을 누르면 100%로 돌아갑니다. \`Esc\`는 진행 중인 연결, 이동 또는 크기 조절을 취소합니다. 확정한 편집은 \`Ctrl+Z\` 또는 \`⌘+Z\`로 되돌립니다.

## 가이드워드 {#guidewords}
**+ 가이드워드 추가**에서 워크시트 이름과 SysML 원본을 선택합니다. 같은 원본으로도 목적이 다른 워크시트를 만들고 포트 제외 설정을 각각 관리합니다. 등록한 고장은 원본에 기록되어 같은 원본을 보는 다른 워크시트에도 표시됩니다.
프로젝트의 분석 대상 SysML 모델을 선택합니다. 기능과 엘리먼트에 적용할 가이드워드를 검토하고 필요한 고장 항목을 추가합니다.

방향키로 셀을 이동하고 Enter, F2 또는 더블클릭으로 입력란을 엽니다. 고장 이름을 입력한 뒤 Enter 또는 **+**를 누르면 SysML 모델에 고장이 추가됩니다. Esc로 셀 선택으로 돌아오고 Delete 또는 Backspace로 미등록 입력을 비울 수 있습니다. 미등록 입력을 추가하거나 비우면 프로젝트 작업을 실행 취소하거나 다시 실행할 수 있습니다.

## FMEA {#fmea}
**+ FMEA 추가**로 범위별 워크시트를 만들고 목록에서 전환합니다. 이름이 있는 시트에서 SysML 원본을 지정하면 **SysML에서 FMEA 행 도출**로 해당 시트에 행을 생성할 수 있습니다. 기존 프로젝트의 행은 **기본 FMEA**에서 엽니다.
프로젝트를 연 뒤 워크시트에서 고장 모드, 원인, 영향과 조치를 검토합니다. 화면보다 넓은 열은 워크시트의 가로 스크롤로 확인합니다.

새 워크시트는 빈 상태로 열립니다. **행 추가**로 직접 입력하거나 SysML 모델 편집에서 분석 행을 도출합니다. **예시 2행 추가**를 누르면 예제 데이터가 프로젝트 초안에 추가됩니다.

이 브라우저에 이전 FMEA 데이터가 있으면 빈 시트에서 **브라우저의 이전 FMEA 가져오기**로 현재 프로젝트에 가져올 수 있습니다.

방향키로 셀을 이동하고 Enter, F2 또는 더블클릭으로 편집합니다. Esc로 셀 선택으로 돌아옵니다. Delete 또는 Backspace는 선택한 입력 셀을 비우고 AP를 다시 계산합니다. 행을 삭제하려면 셀을 우클릭하거나 Shift+F10을 누른 뒤 **행 삭제**를 선택합니다.

도출된 행의 **SysML 원본 검토**에서 변경되거나 누락된 원본을 확인합니다. **원본 변경 반영**은 도출 이후 따로 편집하지 않은 값을 갱신하고 수동 평가와 조치를 보존합니다. 기존 행에 비교 기준이 없으면 현재 입력을 보존한 채 원본 기준을 기록할 수 있습니다.

## FMECA {#fmeca}
**+ FMECA 추가**로 평가 건을 만들고 **FMEA 행 가져오기**로 원본 고장 모드를 연결합니다. 심각도·발생 가능성 정의와 치명도 매트릭스를 설정하면 행별 정성 등급이 계산됩니다. 운용 단계, 임무 시간, 모드별 FIT와 영향 확률을 입력하면 모드 치명도와 품목·심각도별 합계를 확인할 수 있습니다.

## FMEDA {#fmeda}
**+ FMEDA 추가**로 하드웨어 분석을 만들고 적용 표준·판본과 안전 목표 또는 안전 기능을 지정합니다. 프로젝트의 안전 목표·요구사항과 안전 메커니즘을 참조할 수 있습니다. FMEA에서 고장 모드를 가져오면 연결된 SysML 모드의 FIT와 배분율을 사용할 수 있습니다. 직접 입력 시 같은 품목의 모든 모드에 같은 품목 ID를 지정하세요. 모드별 고장 분류, 진단 커버리지와 근거를 입력하면 배분 합계와 함께 ISO 26262의 SPFM·LFM 또는 IEC 61508의 SFF·DC와 분자·분모가 표시됩니다. FMEA 원본의 변경 사항은 행의 **원본 반영**으로 검토합니다.

## FTA {#safety-fta}
도형을 우클릭하고 **기호 삭제**를 선택하면 해당 기호와 그 기호에 연결된 선을 삭제합니다.
프로젝트에서 **FTA 다이어그램 추가**를 선택합니다. 팔레트의 기호를 놓고 입력을 게이트에 연결한 다음, 게이트 출력을 **최상위 이벤트**에 연결합니다. **FTA Evaluation**은 프로젝트의 임무 시간에서 확률과 계산 가능한 발생 빈도를 표시합니다.

**−**와 **+** 또는 \`Ctrl\`·\`⌘\`와 휠로 배율을 바꿉니다. 현재 배율 버튼을 누르면 100%로 돌아갑니다. \`Esc\`는 진행 중인 연결, 이동 또는 기호 이름 편집을 취소합니다. 확정한 편집은 \`Ctrl+Z\` 또는 \`⌘+Z\`로 되돌립니다.

### 이벤트와 전이
- **Basic Event**는 하위 입력이 없는 기본 고장사상입니다. 고정 확률, 도출 확률 또는 지수분포 고장률을 설정합니다.
- **Conditional Event**는 하위 입력 없이 다른 사건에 적용할 조건 확률을 지정합니다. INHIBIT는 이 확률을 사건 발생 확률에 곱합니다. PAND에도 게이트당 하나를 직접 연결할 수 있습니다.
- **Dormant Event**는 검사나 시험으로 발견할 수 있는 잠재 고장입니다. 고장을 주기적으로 검출한다고 가정할 때는 해당 고장률과 검사 주기를 입력합니다.
- **Undeveloped Event**는 내부 구조가 아직 정해지지 않은 고장사상입니다. 평가하려면 이 사상의 확률 또는 고장률을 입력합니다.
- **House Event**는 평가 시나리오에 맞춰 ON(확률 1) 또는 OFF(확률 0)로 지정합니다. **Zero Event**의 확률은 0입니다.
- **Transfer OUT**에는 재사용할 하위 트리 출력 하나를 연결합니다. **Transfer IN**에는 하위 입력을 연결하지 않고 오른쪽 편집 영역의 **참조할 OUT**에서 프로젝트 내 다이어그램과 기호 이름으로 대상을 선택합니다. 두 기호는 논리 연산 없이 하위 트리 결과를 전달합니다. 방향을 지정하지 않은 기존 Transfer는 하위 입력 하나를 그대로 전달합니다.

### 정적 게이트
- **OR**은 입력 2개 이상 중 하나라도 발생하면 참입니다. **AND**는 입력 2개 이상이 모두 발생해야 참입니다.
- **Majority Vote**는 입력 \`n\`개(2개 이상) 중 \`m\`개 이상이 발생하면 참입니다. 필요한 정상 경로가 \`k\`개라면 고장 기준은 \`m = n − k + 1\`입니다.
- **XOR**은 입력 2개 중 정확히 하나가 발생하면 참입니다. 독립 입력의 확률은 \`F₁(1 − F₂) + (1 − F₁)F₂\`입니다.
- **NOT**은 입력 1개가 발생하지 않아야 참입니다. **NOR**는 입력 2개 이상이 모두 발생하지 않아야 참입니다.
- **NAND**는 입력 2개 이상 가운데 하나라도 발생하지 않으면 참입니다. 독립 입력의 확률은 \`1 − ∏Fᵢ\`입니다.
- **INHIBIT**는 사건 입력 1개와 Conditional Event 1개가 필요합니다. 사건 발생 확률과 사건이 발생했을 때 조건이 충족될 확률을 곱합니다.
- XOR과 NAND는 첨부 표의 게이트 설명대로 평가합니다. 표의 예시 수식은 각각 그 조건을 만족하는 경우의 일부만 나타냅니다.

### 동적 게이트
- **PAND**는 입력 2개 이상이 왼쪽에서 오른쪽으로 발생해야 참입니다. **SEQ**는 입력 3개 이상에 같은 순서 조건을 적용합니다. 캔버스에서 입력을 좌우로 배치해 순서를 정합니다. 가로 위치가 같으면 연결한 순서를 사용합니다. 게이트를 선택하면 오른쪽에서 입력 순서를 확인할 수 있습니다.
- PAND의 Conditional Event가 고정 또는 도출 확률을 사용하면, 시간 입력을 2개 이상 연결합니다. 조건을 시간에 따라 변하지 않는 독립 조건으로 보고 순서 발생 확률과 발생 빈도에 해당 조건의 확률을 곱합니다. 조건을 비수리 지수분포로 설정하면 그 조건도 순서가 있는 시간 입력에 포함됩니다.
- **SPARE**는 입력이 1개 이상이며, 동작 가능한 구성요소 수가 설정한 필요 수량보다 적어지면 참입니다. 가용한 구성요소를 왼쪽부터 필요한 수만큼 즉시 가동합니다. 대기 중 고장률은 콜드 대기에서 0, 웜 대기에서 가동 고장률에 대기 계수를 곱한 값, 핫 대기에서 가동 고장률과 같은 값입니다.
- 동적 게이트는 독립적인 비수리 지수 고장률을 사용해 마코프 상태 전이를 평가합니다. 순서 게이트와 콜드·웜 대기는 마코프 상태 80개까지 계산합니다. 시간 정보가 없는 확률만으로는 고장 순서나 대기 중 고장을 계산할 수 없습니다.

### 평가 결과
- 입력 개수와 필수 설정을 확인한 뒤 평가를 실행합니다. 평가 메시지에 기호 이름이 표시되면 해당 기호의 연결 또는 확률 설정을 확인합니다.
- 동일한 SysML 원본을 참조하는 별개의 기본사상이 한 게이트의 결과에 합류하면 평가가 중단됩니다. 같은 도형에 연결하거나 Transfer로 참조해 하나의 기본사상을 공유하세요.
- 같은 기본사상 기호를 연결선 또는 Transfer로 여러 분기에서 공유할 수 있습니다. 정적 분기가 기본사상을 공유하면 최대 16개의 독립 변수에 대해 서로 겹치지 않는 경우로 나눠 평가합니다. 동적 게이트의 내부 기본사상을 게이트 외부의 분기에서도 별도로 사용하면 평가 메시지가 표시됩니다.
- 발생 빈도는 출력이 거짓에서 참으로 전이하는 순간의 빈도입니다. 연속 수리 모델에서 복구가 부정 게이트의 출력을 참으로 바꾸는 경우도 포함합니다. 검사 순간의 불연속 전이는 제외합니다.
- 일반적인 최소 컷셋은 기본사상 발생의 조합으로 표시됩니다. 부정 조건, 발생 순서 또는 대기 상태에 의존하는 최상위 이벤트에는 최소 컷셋 대신 해당 사유를 표시합니다.

## RBD 다이어그램 {#safety-rbd}
블록을 우클릭하고 **블록 삭제**를 선택하면 해당 블록을 제거합니다.
왼쪽 메뉴의 **RBD 다이어그램 추가**에서 이름을 입력합니다. 새 다이어그램은 입력 \`I\`와 출력 \`O\`가 연결된 상태에서 시작합니다.
- 오른쪽 팔레트의 **블록**을 커넥터에 놓으면 직렬로 추가됩니다. 기존 블록에 놓으면 그 블록과 병렬로 추가됩니다.
- 프로젝트의 **SysML 엘리먼트**를 선택해 **선택 요소 가져오기**를 드래그하면 해당 원본을 연결합니다. 블록은 원본의 현재 이름과 고장률을 사용합니다. 원본 누락, 고장률 미입력 또는 동일 원본의 중복을 확인하면 평가 메시지가 표시됩니다.
- 팔레트나 가져오기 버튼을 먼저 선택하고 다이어그램의 대상을 클릭하는 방식도 사용할 수 있습니다.
- 블록 아래 **편집**에서 원본을 확인하거나 블록을 삭제합니다. 이름과 고장률을 별도로 입력하려면 **수동 블록으로 전환**을 사용합니다. 원본이 삭제된 블록에는 가져올 당시의 정보가 남습니다. \`Esc\` 또는 **취소**로 편집을 닫습니다.
- **모델 편집**에서 다이어그램 이름을 바꾸거나 삭제합니다. 확정한 편집은 **실행 취소**, \`Ctrl+Z\` 또는 \`⌘+Z\`로 되돌립니다. **다시 실행**으로 되돌린 편집을 적용합니다.
- **−**와 **+** 또는 \`Ctrl\`·\`⌘\`와 휠로 배율을 바꿉니다. 현재 배율 버튼을 누르면 100%로 돌아갑니다. **Auto-rearrange**는 연결 구조를 다시 그리고 화면에 맞춥니다.
- **RBD Evaluation**은 독립 고장과 일정 고장률을 가정하여 표시된 **Mission Time** 기준 신뢰도를 평가합니다.

## 종속 고장 분석 {#dfa}
**+ 종속 고장 분석 추가**로 분석 범위를 나눕니다. SysML에서 관련 요소와 공유 자원을 찾고 공통 원인, 연쇄 고장, 독립성 근거와 완화 조치를 기록합니다. 관련 분석이 있으면 연결해 두고 FTA의 입력 독립성이나 마코프의 전이 가정을 검토할 때 참조합니다.

## 안전분석의 마코프 분석 {#safety-markov}
프로젝트에서 상태와 전이를 정의하고 초기 상태와 전이율을 설정합니다. 임무 조건에 따른 신뢰도, 가용도와 정비도 결과를 확인합니다.

**−**와 **+** 또는 \`Ctrl\`·\`⌘\`와 휠로 배율을 바꿉니다. 현재 배율 버튼을 누르면 100%로 돌아갑니다. \`Esc\`는 진행 중인 전이 연결, 상태 이동 또는 크기 조절을 취소합니다. 확정한 편집은 \`Ctrl+Z\` 또는 \`⌘+Z\`로 되돌립니다.

## 기본 확률 {#basic-probability}
사건의 여사건, 합사건과 교사건 관계를 살펴봅니다.

## 조건부 확률 {#conditional-probability}
조건 사건을 정하고 해당 조건에서 관심 사건의 확률이 어떻게 달라지는지 확인합니다.

## 베이즈 정리 {#bayes}
사전확률과 관측 가능도를 바꿔 관측 이후 사후확률을 확인합니다.

## 확률 분포 개요 {#distributions}
분포의 종류와 모수의 역할을 확인한 뒤 목적에 맞는 분포 실습을 엽니다.

## 이산/횟수 분포 {#dist-count}
이산분포의 모수를 변경하고 사건 횟수의 확률과 누적확률을 확인합니다.

## 수명/고장 분포 {#dist-life}
수명 분포와 모수를 선택한 뒤 시간에 따른 고장 확률과 신뢰도를 비교합니다.

## 추론/검정 분포 {#dist-inference}
검정통계량, 자유도 등 분포 모수가 확률에 미치는 영향을 확인합니다.

## 큰수의 법칙 {#law-large-numbers}
표본 수를 늘리면서 표본 평균이 이론 평균에 접근하는 과정을 확인합니다.

## 통계적 추정과 검정 {#descriptive-statistics}
표본에서 모평균의 신뢰구간을 구하고 목표 평균과의 차이를 검정합니다.

## 확률과정 개요 {#stochastic-processes}
시간에 따라 변하는 확률 변수와 표본 경로를 살펴봅니다.

## 포아송 과정 {#poisson-process}
발생률과 관측 시간을 변경해 일정 시간 동안의 발생 횟수를 살펴봅니다.

## 랜덤 워크 {#random-walk}
각 단계의 이동이 누적되어 만들어지는 경로를 확인합니다.

## 마코프 과정 {#markov-process}
현재 상태에 따른 다음 상태의 확률과 상태 확률의 변화를 살펴봅니다.

## 몬테카를로 시뮬레이션 {#monte-carlo}
입력 조건과 반복 횟수를 정하고 표본 결과와 추정값의 변화를 확인합니다.

## 지수분포1 {#exponential-distribution}
고장률과 임무 시간을 입력하고 비수리, 수리, 주기 검사 모델의 확률과 고장 빈도를 비교합니다.

## 지수분포2 {#fta}
지수분포 기본사상을 계산하거나 최상위사상 계산기를 열어 OR·AND 조합을 비교합니다.

## FT이벤트 {#ft-event}
독립 비수리 기본사상 두 개를 입력해 OR·AND 최상위사상의 확률과 순간 고장 빈도를 비교합니다.

## Q(t), W(t) {#repair-integrals}
수리 가능한 사건의 고장률과 수리 조건을 입력하고 임무 시간까지의 고장 횟수, 비가용 시간과 누적 고장 강도를 확인합니다.

## λ(t), F(t), CFI avg. {#failure-intensity}
단일 사건 또는 OR·AND 조합의 순간 고장 강도, 누적 고장 확률과 임무 평균을 비교합니다.

## PFD, PFH {#pfd-pfh}
임무 시간에 따른 평균 요구 시 고장 확률과 시간당 평균 고장 지표를 확인합니다.

## MTTF, MTBF {#mttf-mtbf}
고장과 수리 조건에서 첫 고장까지의 시간과 반복 고장 간격을 비교합니다.

## Q/T {#q-over-t}
임무 시간으로 정규화한 고장 지표를 위한 메뉴입니다. 전용 계산기는 아직 제공되지 않습니다.

## Cut Set, Importance {#cut-set-importance}
컷셋과 중요도 검토 메뉴입니다. 최소 컷셋은 안전분석의 FTA 결과에서 확인할 수 있습니다.

## 신뢰성 공학의 RBD {#rbd}
직렬 또는 병렬을 선택한 뒤 블록별 고장률을 공백으로 구분해 입력하고 계산을 누릅니다. 두 방식을 한 모델에서 조합하려면 안전분석의 RBD 다이어그램을 엽니다.

## 신뢰성 공학의 마코프 분석 {#markov-analysis}
프로젝트에서 상태 전이 모델을 구성하고 상태 확률과 신뢰성 지표를 계산합니다.

**−**와 **+** 또는 \`Ctrl\`·\`⌘\`와 휠로 배율을 바꿉니다. 현재 배율 버튼을 누르면 100%로 돌아갑니다. \`Esc\`는 진행 중인 전이 연결, 상태 이동 또는 크기 조절을 취소합니다. 확정한 편집은 \`Ctrl+Z\` 또는 \`⌘+Z\`로 되돌립니다.

## Hazard Collection {#collection-hazard}
프로젝트의 위험 항목을 컬렉션별로 관리합니다.

## Failure Mode Collection {#collection-failure-mode}
고장 모드 항목을 컬렉션별로 찾아보고 관련 분석에 연결합니다.

## Malfunction Collection {#collection-malfunction}
기능 오작동 항목을 컬렉션별로 관리합니다.

## Error Collection {#collection-error}
오류 항목을 컬렉션별로 관리합니다.

## Measures Collection {#collection-measures}
예방 조치와 검출 조치를 컬렉션별로 구성합니다.

## Mechanism Collection {#collection-mechanisms}
안전 메커니즘과 사이버보안 메커니즘을 컬렉션별로 관리합니다.

## 미션 프로파일 {#mission-profile}
프로젝트에서 프로파일을 선택하고 운용 단계와 반복 주기를 편집합니다.

## 고장률 단위 및 미션 타임 {#failure-rate-unit}
프로젝트의 고장률 표시 단위와 기본 임무 시간을 설정합니다.

## 도움말 {#help}
### 프로젝트 모델 만들기
- 모델을 선택한 뒤 **모델 삭제**를 사용합니다. SysML·FTA·RBD는 **모델 편집**, 가이드워드는 **워크시트 삭제**, 기본 FMEA는 **기본 FMEA 비우기**에서 처리합니다. 가이드워드에서 등록한 고장은 SysML 원본에 남습니다.
- 이름 있는 컬렉션은 **컬렉션 삭제**로 제거합니다. 포함된 항목과 연결은 기본 컬렉션으로 이동합니다.
- **+ 이름 추가**로 같은 유형의 작업을 여러 개 만들 수 있습니다. 생성한 모델은 목록에서 선택합니다. 이미 전용 편집기가 있는 SysML, 요구사항, FTA, RBD, 마코프는 해당 화면의 모델 또는 다이어그램 추가 버튼을 사용합니다.
- **해저드&리스크 분석**에서 적용 분야에 맞는 방법을 선택합니다. **+ 분석 이름 추가**로 위험 사건과 운용 상황을 따로 기록하고 표의 분류 입력을 저장합니다. 차량 HARA에서는 심각도·노출·제어 가능성과 판정 근거를 함께 기록합니다.
- 이름이 있는 분석 모델에서 **대상 SysML 모델**과 **관련 분석 모델**을 선택하고 저장합니다. **대상 SysML 열기**와 **관련 분석 열기**로 연결된 자료를 확인할 수 있습니다. FTA·RBD·마코프의 원본 항목 가져오기는 각 편집기의 연결 기능을 사용합니다.
- **설정 및 도움**의 여섯 컬렉션은 Hazard, Failure Mode, Malfunction, Error, Measures, Mechanism입니다. 각 유형 안에서 **+ Collection 추가**로 목적별 묶음을 만들고 **행 추가**로 항목을 입력합니다. 지원되는 유형에서는 SysML·FMEA 항목을 가져올 수 있습니다.

### 메뉴 아이콘 읽기
- **방패 안 가로줄 · 가이드워드**는 기능과 인터페이스의 편차를 검토합니다.
- **방패 안 격자 · 워크시트**는 FMEA·FMECA·FMEDA의 행별 평가를 나타냅니다.
- **방패 안 분기 · FTA·RBD**는 고장 논리 또는 성공 경로의 연결을 나타냅니다.
- **방패 안 겹친 사각형 · 종속 고장(CCF)**은 공유 자원과 공통 원인·연쇄 고장의 연관을 나타냅니다.
- **방패 안 연결된 원 · 마코프**는 시간에 따른 상태와 전이를 나타냅니다.
- 방패는 안전분석 계열을 뜻합니다. 다른 메뉴의 **경고 삼각형**은 해저드와 리스크 분류, **계층도**는 SysML 구조, **문서**는 요구사항, **체크 표시**는 검토 목록을 뜻합니다.
이 페이지에서 전체 메뉴의 도움말을 읽을 수 있습니다. FTA 화면 오른쪽 위의 **Help**를 누르면 FTA 도움말로 바로 이동합니다. 다른 메뉴의 **Help** 팝업에서 **전체 도움말**을 누르면 해당 메뉴의 섹션으로 이동합니다.
`;

function createWorkspaceHelp(root, modules, navigate) {
  const dialog = document.createElement('dialog');
  dialog.className = 'workspace-help-dialog';
  dialog.setAttribute('aria-labelledby', 'workspace-help-title');
  dialog.innerHTML = `
    <div class="workspace-toolbar-actions">
      <h2 id="workspace-help-title">도움말</h2>
      <button type="button" class="help-close" autofocus>닫기</button>
    </div>
    <div class="help-body"></div>
    <button type="button" class="help-full">전체 도움말</button>`;
  root.append(dialog);
  let dialogTopic;
  dialog.querySelector('.help-close').onclick = () => dialog.close();
  dialog.querySelector('.help-full').onclick = () => {
    dialog.close();
    navigate(dialogTopic);
  };

  // Render the document's Markdown subset using text nodes and safe DOM elements.
  function render(target, { ids, topic } = {}) {
    target.textContent = '도움말을 불러오는 중입니다.';
    try {
      const source = workspaceHelpSource;
      const result = document.createDocumentFragment();
      const sections = new Map();
      let section;
      let list;
      for (const line of source.split(/\r?\n/)) {
        const heading = /^## (.+) \{#([\w-]+)\}$/.exec(line);
        if (heading) {
          section = null;
          list = null;
          if (!ids || ids.includes(heading[2])) {
            section = document.createElement('section');
            sections.set(heading[2], section);
            const title = document.createElement('h2');
            title.textContent = heading[1];
            if (!ids) {
              title.id = 'workspace-help-' + heading[2];
              title.tabIndex = -1;
            }
            section.append(title);
          }
          continue;
        }
        if (!section) continue;
        if (!line.trim()) { list = null; continue; }
        if (line.startsWith('### ')) {
          const title = document.createElement('h3');
          title.textContent = line.slice(4);
          section.append(title);
          list = null;
          continue;
        }
        const bullet = line.startsWith('- ');
        if (bullet && !list) {
          list = document.createElement('ul');
          section.append(list);
        }
        const node = document.createElement(bullet ? 'li' : 'p');
        for (const token of (bullet ? line.slice(2) : line).split(/(`[^`]+`|\*\*[^*]+\*\*)/g)) {
          if (token.startsWith('`') || token.startsWith('**')) {
            const inline = document.createElement(token.startsWith('`') ? 'code' : 'strong');
            const trim = token.startsWith('`') ? 1 : 2;
            inline.textContent = token.slice(trim, -trim);
            node.append(inline);
          } else node.append(token);
        }
        (bullet ? list : section).append(node);
        if (!bullet) list = null;
      }
      for (const id of new Set(ids ?? sections.keys())) {
        const section = sections.get(id);
        if (!section) continue;
        if (['risk-agpl', 'risk-pl', 'risk-sil', 'hara', 'risk-msil', 'risk-dal'].includes(id) ||
            id.startsWith('collection-')) {
          const steps = document.createElement('p');
          steps.textContent = id.startsWith('collection-')
            ? '+ Collection 추가로 이름이 있는 묶음을 만든 뒤 행 추가를 선택합니다. 입력을 완료하면 행의 저장을 누릅니다.'
            : '+ 분석 이름 추가로 평가 대상을 만듭니다. 운용 상황과 판정 근거는 모델 속성에 저장하고 분류 표에서 판정 입력을 바꿉니다.';
          section.append(steps);
        }
        if (id === 'help') {
          const legend = document.createElement('ul');
          for (const [key, label] of [
            ['safety-guidewords', '가이드워드'], ['safety-worksheet', '워크시트'],
            ['safety-logic', 'FTA·RBD'], ['safety-dependent', '종속 고장(CCF)'], ['safety-markov', '마코프']
          ]) {
            const row = document.createElement('li');
            const icon = workspaceIcon(key);
            icon.setAttribute('aria-hidden', 'true');
            row.append(icon, ' ' + label);
            legend.append(row);
          }
          section.append(legend);
        }
        result.append(section);
      }
      if (!result.childNodes.length) result.append('이 메뉴의 도움말을 찾을 수 없습니다.');
      target.replaceChildren(result);
      const heading = sections.get(topic)?.firstElementChild;
      if (heading?.isConnected) {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start' });
      }
    } catch {
      target.textContent = '도움말을 표시하지 못했습니다.';
    }
  }

  return {
    full(topic) {
      const article = document.createElement('article');
      article.className = 'workspace-help-markdown';
      queueMicrotask(() => render(article, { topic }));
      return article;
    },
    open(id, group, groupTitle) {
      const module = modules.get(id);
      const ids = group ? [...modules.values()].filter(item => item.ancestors.some(ancestor => ancestor.group === group)).map(item => item.id)
        : [id, ...(module?.links ?? [])];
      dialogTopic = ids[0];
      const body = document.createElement('article');
      body.className = 'workspace-help-markdown';
      dialog.querySelector('.help-body').replaceChildren(body);
      document.getElementById('workspace-help-title').textContent = (module?.title ?? groupTitle ?? '메뉴') + ' 도움말';
      dialog.showModal();
      render(body, { ids });
    },
    close() { if (dialog.open) dialog.close(); }
  };
}
