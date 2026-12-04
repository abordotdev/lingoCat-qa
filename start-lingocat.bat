@echo off
setlocal
rem Uruchamia LingoCata: startuje lokalny serwer (aplikacja + API + baza SQLite)
rem i otwiera aplikacje w osobnym oknie przegladarki.
rem Kliniecie skrotu drugi raz nie otwiera nowego okna, tylko przenosi istniejace na wierzch.
rem Przebieg zapisuje sie do lingocat-start.log.
cd /d "%~dp0"

set "ADRES=http://127.0.0.1:5173"
set "LOG=%~dp0lingocat-start.log"
echo [%date% %time%] start >"%LOG%"

rem Jesli okno aplikacji juz jest otwarte, wystarczy je pokazac i rozciagnac na caly ekran.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\focus-lingocat.ps1" -Maximize >>"%LOG%" 2>&1
if "%ERRORLEVEL%"=="0" (
  echo [%time%] okno juz bylo otwarte, przenioslem je na wierzch >>"%LOG%"
  exit /b 0
)

if not exist node_modules (
  echo [%time%] instaluje zaleznosci >>"%LOG%"
  call npm.cmd install >>"%LOG%" 2>&1
)
if not exist dist\index.html (
  echo [%time%] buduje aplikacje >>"%LOG%"
  call npm.cmd run build >>"%LOG%" 2>&1
)

rem Serwer oddaje aplikacje, API i dokumentacje /docs. Startujemy go tylko wtedy, gdy jeszcze nie odpowiada,
rem zeby nie mnozyc procesow. Okno konsoli jest ukryte, wiec dziecko widzi tylko aplikacje.
curl.exe -s -o nul --max-time 2 %ADRES%/api/health
if errorlevel 1 (
  echo [%time%] startuje serwer >>"%LOG%"
  powershell -NoProfile -Command "Start-Process -FilePath 'node' -ArgumentList 'server/index.ts' -WorkingDirectory '%~dp0' -WindowStyle Hidden -RedirectStandardOutput 'lingocat-serwer.log' -RedirectStandardError 'lingocat-serwer-error.log'"
) else (
  echo [%time%] serwer juz dziala >>"%LOG%"
)

rem Czekamy, az serwer i baza odpowiedza; curl ponawia proby sam.
curl.exe -s -o nul --max-time 2 --retry 60 --retry-delay 0 --retry-connrefused --retry-max-time 25 %ADRES%/api/health
if errorlevel 1 (
  echo [%time%] BLAD: serwer nie wystartowal >>"%LOG%"
  powershell -NoProfile -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Nie udalo sie uruchomic LingoCata. Szczegoly w pliku lingocat-start.log','LingoCat')"
  exit /b 1
)

set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if exist "%BROWSER%" (
  echo [%time%] otwieram okno aplikacji >>"%LOG%"
  start "" "%BROWSER%" --app=%ADRES% --start-maximized
  rem Chrome pamieta rozmiar okna --app dla swojego profilu i przywraca go, wiec --start-maximized
  rem samo nie wystarcza. Po otwarciu prosimy Windows o maksymalizacje.
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\focus-lingocat.ps1" -Maximize -WaitSeconds 15 >>"%LOG%" 2>&1
) else (
  echo [%time%] brak Chrome i Edge, otwieram domyslna przegladarka >>"%LOG%"
  start "" %ADRES%
)
echo [%time%] gotowe >>"%LOG%"
