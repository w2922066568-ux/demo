[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)]
    [int]$Port = 8765,
    [switch]$InstallOnly
)

$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
$env:PYTHONIOENCODING = 'utf-8'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$projectRoot = $PSScriptRoot
$requirementsPath = Join-Path $projectRoot 'requirements.txt'
$venvRoot = Join-Path $projectRoot '.venv'
$venvPython = Join-Path $venvRoot 'Scripts\python.exe'
$dataRoot = Join-Path $projectRoot 'data'
$logPath = Join-Path $dataRoot 'startup.txt'
$transcriptStarted = $false

function Test-PythonRuntime {
    param([string]$Executable, [string[]]$PrefixArguments = @())
    try {
        # Empty Windows Store aliases can open the Store instead of running Python.
        if ($Executable -like '*\Microsoft\WindowsApps\*') {
            $candidateFile = Get-Item -LiteralPath $Executable -Force -ErrorAction SilentlyContinue
            if (-not $candidateFile -or $candidateFile.Length -eq 0) { return $null }
        }
        # Execute every other candidate to verify it is a real compatible interpreter.
        $probe = @'
import sys,struct,json; print(json.dumps({'executable':sys.executable,'version':sys.version.split()[0],'bits':struct.calcsize('P')*8})); sys.exit(0 if (3,10)<=sys.version_info[:2]<(3,14) and struct.calcsize('P')==8 else 2)
'@
        $probeOutput = & $Executable @PrefixArguments -c $probe 2>$null
        if ($LASTEXITCODE -ne 0) { return $null }
        $runtime = ($probeOutput -join "`n") | ConvertFrom-Json
        if (-not (Test-Path -LiteralPath $runtime.executable -PathType Leaf)) { return $null }
        return $runtime
    } catch {
        return $null
    }
}

function Find-PythonRuntime {
    $candidates = @()
    $launcher = Get-Command py.exe -CommandType Application -ErrorAction SilentlyContinue
    if ($launcher) { $candidates += @{ Executable = $launcher.Source; Arguments = @('-3') } }
    $pythonCommand = Get-Command python.exe -CommandType Application -ErrorAction SilentlyContinue
    if ($pythonCommand) { $candidates += @{ Executable = $pythonCommand.Source; Arguments = @() } }
    # Prefer an existing local Codex runtime over asking the user to install Python.
    if ($env:USERPROFILE) {
        $bundledPython = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
        if (Test-Path -LiteralPath $bundledPython -PathType Leaf) {
            $candidates += @{ Executable = $bundledPython; Arguments = @() }
        }
    }
    # A launcher can point to Python 3.14 while a compatible version is also installed.
    if ($launcher) {
        foreach ($minor in @('3.12', '3.13', '3.11', '3.10')) {
            $candidates += @{ Executable = $launcher.Source; Arguments = @('-' + $minor) }
        }
    }
    foreach ($candidate in $candidates) {
        $runtime = Test-PythonRuntime -Executable $candidate.Executable -PrefixArguments $candidate.Arguments
        if ($runtime) { return $runtime }
    }
    throw '没有找到可用的 64 位 Python 3.10～3.13。请安装 Python 3.12（64 位），勾选 Add Python to PATH，然后重新双击启动工具。下载：https://www.python.org/downloads/windows/'
}

try {
    Set-Location -LiteralPath $projectRoot
    New-Item -ItemType Directory -Path $dataRoot -Force | Out-Null
    try {
        Start-Transcript -LiteralPath $logPath -Append | Out-Null
        $transcriptStarted = $true
    } catch {
        Write-Host '提示：无法写入启动记录，请保留本窗口中的错误信息。' -ForegroundColor Yellow
    }
    Write-Host '视频文案提取工具 · 本地版' -ForegroundColor Cyan
    Write-Host ('项目目录：' + $projectRoot)

    if (Test-Path -LiteralPath $venvPython -PathType Leaf) {
        $runtime = Test-PythonRuntime -Executable $venvPython
        if (-not $runtime) {
            throw '项目 .venv 无法使用。请关闭工具，把此目录中的 .venv 重命名为 .venv-old，再重新双击启动。'
        }
    } else {
        if (Test-Path -LiteralPath $venvRoot) {
            throw '项目 .venv 不完整。请把此目录中的 .venv 重命名为 .venv-old，再重新双击启动。'
        }
        $runtime = Find-PythonRuntime
        Write-Host ('使用 Python ' + $runtime.version + '：' + $runtime.executable)
        Write-Host '正在创建项目专用环境 .venv……'
        & $runtime.executable -m venv $venvRoot
        if ($LASTEXITCODE -ne 0) {
            throw '创建 Python 环境失败。请检查文件夹写入权限和 Python 安装是否完整；如有不完整的 .venv，请重命名后重试。'
        }
    }

    Write-Host ('项目 Python：' + $venvPython)
    & $venvPython -m pip --version
    if ($LASTEXITCODE -ne 0) {
        & $venvPython -m ensurepip --upgrade
        if ($LASTEXITCODE -ne 0) { throw '此 Python 环境没有可用的 pip。请安装完整的 Python 3.12（64 位）后重建 .venv。' }
    }

    $dependencyCheck = @'
import sys
from pathlib import Path
from importlib.metadata import PackageNotFoundError, version
try:
    from packaging.requirements import Requirement
except ImportError:
    from pip._vendor.packaging.requirements import Requirement
missing = []
for line in Path(sys.argv[1]).read_text(encoding='utf-8-sig').splitlines():
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    requirement = Requirement(line)
    try:
        installed = version(requirement.name)
        if not requirement.specifier.contains(installed):
            missing.append(str(requirement))
    except PackageNotFoundError:
        missing.append(str(requirement))
if missing:
    print('需要安装或更新：' + ', '.join(missing))
sys.exit(1 if missing else 0)
'@
    & $venvPython -c $dependencyCheck $requirementsPath
    if ($LASTEXITCODE -ne 0) {
        Write-Host '首次启动需要联网安装依赖，请等待。后续启动会复用此环境。' -ForegroundColor Yellow
        & $venvPython -m pip install --disable-pip-version-check -r $requirementsPath
        if ($LASTEXITCODE -ne 0) {
            throw '依赖安装失败。请检查网络、代理和磁盘空间。详细信息见本窗口或 data\startup.txt；恢复网络后重新双击即可继续。'
        }
    }

    if ($InstallOnly) {
        Write-Host '环境已就绪。双击“启动工具.bat”即可打开工具。' -ForegroundColor Green
    } else {
        Write-Host ('浏览器地址：http://127.0.0.1:' + $Port) -ForegroundColor Green
        Write-Host '此窗口需要保持打开。按 Ctrl+C 可停止服务；关闭网页不会停止服务。'
        & $venvPython (Join-Path $projectRoot 'app.py') --open-browser --port $Port
        if ($LASTEXITCODE -ne 0) {
            throw ('服务启动或运行失败，退出码：' + $LASTEXITCODE + '。如果端口被占用，可在 PowerShell 中运行 .\start.ps1 -Port 8766。')
        }
    }
} catch {
    Write-Host ''
    Write-Host ('启动失败：' + $_.Exception.Message) -ForegroundColor Red
    Write-Host ('启动记录：' + $logPath)
    exit 1
} finally {
    if ($transcriptStarted) { Stop-Transcript | Out-Null }
}
