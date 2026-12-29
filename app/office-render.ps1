# 사무실 미리보기 변환기: pptx / xlsx / docx / pdf -> PDF -> PNG (페이지별)
# 사용: powershell -File office-render.ps1 -In "파일경로" -OutDir "출력폴더" [-MaxPages 20]
param(
  [Parameter(Mandatory = $true)][string]$In,
  [Parameter(Mandatory = $true)][string]$OutDir,
  [int]$MaxPages = 20
)
$ErrorActionPreference = 'Stop'
$In = [string](Resolve-Path -LiteralPath $In).Path
New-Item -ItemType Directory -Force $OutDir | Out-Null
$OutDir = (Resolve-Path -LiteralPath $OutDir).Path
Get-ChildItem $OutDir -Filter 'p*.png' -ErrorAction SilentlyContinue | Remove-Item -Force
# 주의: Join-Path 결과를 그대로 Word COM에 넘기면 멈춤 → 일반 문자열로 만들어 사용
$pdf = [string]($OutDir + '\preview.pdf')
if (Test-Path $pdf) { Remove-Item $pdf -Force }
$ext = [IO.Path]::GetExtension($In).ToLower()

function Release($o) { if ($o) { try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($o) } catch {} } }

if ($ext -eq '.pdf') {
  Copy-Item -LiteralPath $In -Destination $pdf -Force
}
elseif ($ext -in '.pptx', '.ppt') {
  $app = New-Object -ComObject PowerPoint.Application
  try {
    $app.AutomationSecurity = 3                    # 매크로 차단. 차단하지 못하면 파일을 열지 않고 멈춤
    $p = $app.Presentations.Open($In, -1, 0, 0)   # ReadOnly, Untitled, WithWindow=false
    $p.SaveAs($pdf, 32)                            # ppSaveAsPDF
    $p.Close()
  } finally { try { if ($app.Presentations.Count -eq 0) { $app.Quit() } } catch {}; Release $app }
}
elseif ($ext -in '.xlsx', '.xlsm', '.xls') {
  $app = New-Object -ComObject Excel.Application
  $app.Visible = $false; $app.DisplayAlerts = $false
  try {
    $app.AutomationSecurity = 3                    # 매크로 차단. 차단하지 못하면 파일을 열지 않고 멈춤
    $wb = $app.Workbooks.Open($In, 0, $true)       # ReadOnly
    foreach ($ws in $wb.Worksheets) {
      try {
        $ws.PageSetup.Orientation = 2               # 가로
        $ws.PageSetup.Zoom = $false
        $ws.PageSetup.FitToPagesWide = 1
        $ws.PageSetup.FitToPagesTall = $false
      } catch {}
    }
    $wb.ExportAsFixedFormat(0, $pdf)
    $wb.Close($false)
  } finally { try { if ($app.Workbooks.Count -eq 0) { $app.Quit() } } catch {}; Release $app }
}
elseif ($ext -in '.docx', '.doc') {
  $app = New-Object -ComObject Word.Application
  $app.Visible = $false; $app.DisplayAlerts = 0
  try {
    $app.AutomationSecurity = 3                    # 매크로 차단. 차단하지 못하면 파일을 열지 않고 멈춤
    $d = $app.Documents.Open($In, $false, $true)   # ReadOnly
    $d.ExportAsFixedFormat($pdf, 17)               # wdExportFormatPDF
    $d.Close($false)
  } finally { try { if ($app.Documents.Count -eq 0) { $app.Quit() } } catch {}; Release $app }
}
else { throw "지원하지 않는 형식: $ext" }

if (-not (Test-Path $pdf)) { throw 'PDF 변환에 실패했습니다.' }

# PDF -> PNG (Windows 내장 PDF 렌더러)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, [Type]$t) {
  $task = $asTaskGeneric.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result
}
$asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
function AwaitProgress($op, [Type]$p) {
  $task = $asTaskAction.Invoke($null, @($op)); $task.Wait(-1) | Out-Null
}

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pdf)) ([Windows.Storage.StorageFile])
$doc = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$n = [Math]::Min([int]$doc.PageCount, $MaxPages)
for ($i = 0; $i -lt $n; $i++) {
  $page = $doc.GetPage($i)
  $ms = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opt.DestinationWidth = 1600
  AwaitProgress ($page.RenderToStreamAsync($ms, $opt)) ([uint32])
  $out = Join-Path $OutDir ('p{0:D2}.png' -f ($i + 1))
  $stream = [IO.File]::Create($out)
  $ms.Seek(0)
  $reader = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($ms)
  $reader.CopyTo($stream); $stream.Close(); $reader.Close(); $ms.Dispose(); $page.Dispose()
}
Write-Output ("pages=" + $n + " total=" + $doc.PageCount)
