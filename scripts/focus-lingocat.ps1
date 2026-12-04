# Finds the LingoCat browser window. Without switches it just brings it to the front, so clicking the
# shortcut twice does not pile up windows. Exit code 0 = window found, 1 = nothing to work with.
#
# -Maximize is used right after a fresh launch: Chrome stores the size of an --app window per profile
# and restores it, which makes --start-maximized do nothing once the window has ever been resized.
# Asking Windows to maximize the window afterwards works regardless of what Chrome remembers.
param(
  [switch]$Maximize,
  # How long to keep looking. A window opened a moment ago may not be listed yet.
  [int]$WaitSeconds = 0
)

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class LingoWin {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
}
'@

# Only browser windows count. Matching on the title alone would also hit an editor that happens
# to have a project file open, because PowerShell's -like is case insensitive.
function Find-LingoWindow {
  Get-Process -Name chrome, msedge -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*LingoCat*' } |
    Select-Object -First 1
}

$deadline = (Get-Date).AddSeconds($WaitSeconds)
do {
  $window = Find-LingoWindow
  if ($window) { break }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)

if (-not $window) { exit 1 }

$handle = $window.MainWindowHandle
# SW_RESTORE = 9 for a minimised window, SW_MAXIMIZE = 3 to fill the screen.
if ($Maximize) {
  if (-not [LingoWin]::IsZoomed($handle)) { [LingoWin]::ShowWindow($handle, 3) | Out-Null }
} elseif ([LingoWin]::IsIconic($handle)) {
  [LingoWin]::ShowWindow($handle, 9) | Out-Null
}
[LingoWin]::SetForegroundWindow($handle) | Out-Null
exit 0
