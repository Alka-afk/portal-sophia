# Panel de Cinnabot voz: encender, apagar y ver lo que oye. Vive junto al reloj (bandeja de Windows).
# Se abre con Cinnabot.vbs (doble clic). Con el argumento "auto" arranca escondido y enciende el bot.
param([string]$modo = "")

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$Raiz = Split-Path -Parent $PSScriptRoot
$Logs = Join-Path $Raiz "logs"
$Inicio = Join-Path ([Environment]::GetFolderPath("Startup")) "Cinnabot voz.lnk"
$IcoOn = New-Object System.Drawing.Icon (Join-Path $Raiz "cinnabot.ico")
$IcoOff = New-Object System.Drawing.Icon (Join-Path $Raiz "cinnabot-apagado.ico")

# solo un panel abierto a la vez
$creado = $false
$mutex = New-Object System.Threading.Mutex($true, "CinnabotVozPanel", [ref]$creado)
if (-not $creado) { exit }

# ---------------------------------------------------------------- encender / apagar
function Procesos {
  @(Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'cinnabot-voz\.mjs|servicio\\servicio\.py|chatterbox_srv\.py' })
}

function Estado {
  $p = Procesos
  $bot = @($p | Where-Object { $_.CommandLine -match 'cinnabot-voz\.mjs' }).Count -gt 0
  $srv = @($p | Where-Object { $_.CommandLine -match 'servicio\.py' }).Count -gt 0
  $voz = $false
  if ($srv) {
    try {
      $c = New-Object System.Net.Sockets.TcpClient
      $voz = $c.ConnectAsync("127.0.0.1", 5310).Wait(300)
      $c.Close()
    } catch {}
  }
  if ($bot -and $voz) { return "on" }
  if ($bot -or $srv) { return "cargando" }
  return "off"
}

function Encender {
  if (-not (Test-Path $Logs)) { New-Item -ItemType Directory -Path $Logs | Out-Null }
  Apagar
  $py = Join-Path $Raiz "servicio\.venv\Scripts\python.exe"
  if (-not (Test-Path $py)) {
    [System.Windows.Forms.MessageBox]::Show("Falta instalar: abre instalar.bat primero.", "Cinnabot") | Out-Null
    return
  }
  Start-Process -WindowStyle Hidden -WorkingDirectory $Raiz -FilePath "cmd.exe" -ArgumentList "/c `"`"$py`" servicio\servicio.py > logs\servicio.log 2>&1`""
  Start-Process -WindowStyle Hidden -WorkingDirectory (Join-Path $Raiz "bot") -FilePath "cmd.exe" -ArgumentList "/c node cinnabot-voz.mjs > ..\logs\bot.log 2>&1"
}

function Apagar {
  foreach ($p in (Procesos)) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  # las ventanas cmd que los envolvían
  Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'cinnabot-voz\.mjs|servicio\\servicio\.py' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

function InicioWindows([bool]$si) {
  if ($si) {
    $sh = New-Object -ComObject WScript.Shell
    $l = $sh.CreateShortcut($Inicio)
    $l.TargetPath = "wscript.exe"
    $l.Arguments = "`"" + (Join-Path $PSScriptRoot "Cinnabot.vbs") + "`" auto"
    $l.WorkingDirectory = $Raiz
    $l.IconLocation = (Join-Path $Raiz "cinnabot.ico")
    $l.Save()
  } elseif (Test-Path $Inicio) { Remove-Item $Inicio -Force }
}

# ---------------------------------------------------------------- ventana
$f = New-Object System.Windows.Forms.Form
$f.Text = "Cinnabot voz"
$f.Icon = $IcoOn
$f.Size = New-Object System.Drawing.Size(560, 520)
$f.MinimumSize = New-Object System.Drawing.Size(460, 380)
$f.StartPosition = "CenterScreen"
$f.BackColor = [System.Drawing.Color]::FromArgb(250, 247, 255)
$f.Font = New-Object System.Drawing.Font("Segoe UI", 10)

$estado = New-Object System.Windows.Forms.Label
$estado.Location = New-Object System.Drawing.Point(16, 14)
$estado.Size = New-Object System.Drawing.Size(510, 34)
$estado.Font = New-Object System.Drawing.Font("Segoe UI Semibold", 14)
$f.Controls.Add($estado)

function Boton($texto, $x, $color) {
  $b = New-Object System.Windows.Forms.Button
  $b.Text = $texto
  $b.Location = New-Object System.Drawing.Point($x, 56)
  $b.Size = New-Object System.Drawing.Size(120, 40)
  $b.FlatStyle = "Flat"
  $b.FlatAppearance.BorderSize = 0
  $b.BackColor = $color
  $b.ForeColor = [System.Drawing.Color]::White
  $b.Font = New-Object System.Drawing.Font("Segoe UI Semibold", 10)
  $b.Cursor = [System.Windows.Forms.Cursors]::Hand
  $f.Controls.Add($b)
  return $b
}
$bOn = Boton "Encender" 16 ([System.Drawing.Color]::FromArgb(34, 197, 94))
$bOff = Boton "Apagar" 144 ([System.Drawing.Color]::FromArgb(244, 63, 94))
$bRe = Boton "Reiniciar" 272 ([System.Drawing.Color]::FromArgb(139, 92, 246))
$bDir = Boton "Carpeta" 400 ([System.Drawing.Color]::FromArgb(100, 116, 139))

$chk = New-Object System.Windows.Forms.CheckBox
$chk.Text = "Encender solo al prender el PC"
$chk.Location = New-Object System.Drawing.Point(16, 104)
$chk.Size = New-Object System.Drawing.Size(320, 26)
$chk.Checked = Test-Path $Inicio
$f.Controls.Add($chk)

$tit = New-Object System.Windows.Forms.Label
$tit.Text = "Lo que oye y responde:"
$tit.Location = New-Object System.Drawing.Point(16, 134)
$tit.Size = New-Object System.Drawing.Size(300, 22)
$tit.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
$f.Controls.Add($tit)

$log = New-Object System.Windows.Forms.TextBox
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = "Vertical"
$log.WordWrap = $true
$log.Location = New-Object System.Drawing.Point(16, 158)
$log.Size = New-Object System.Drawing.Size(512, 300)
$log.Anchor = "Top, Bottom, Left, Right"
$log.Font = New-Object System.Drawing.Font("Consolas", 9.5)
$log.BackColor = [System.Drawing.Color]::White
$f.Controls.Add($log)

# ---------------------------------------------------------------- bandeja (junto al reloj)
$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Icon = $IcoOff
$tray.Text = "Cinnabot voz"
$tray.Visible = $true
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$mAbrir = $menu.Items.Add("Abrir panel")
$mOn = $menu.Items.Add("Encender")
$mOff = $menu.Items.Add("Apagar")
$null = $menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
$mSalir = $menu.Items.Add("Cerrar panel (Cinnabot sigue igual)")
$tray.ContextMenuStrip = $menu

function Mostrar { $f.Show(); $f.WindowState = "Normal"; $f.Activate() }

# ---------------------------------------------------------------- refrescar
$script:ultimo = ""
function Refrescar {
  $e = Estado
  if ($e -ne $script:ultimo) {
    $script:ultimo = $e
    switch ($e) {
      "on" { $estado.Text = "●  Encendido: Cinnabot puede entrar a las llamadas"; $estado.ForeColor = [System.Drawing.Color]::FromArgb(22, 163, 74); $tray.Icon = $IcoOn; $tray.Text = "Cinnabot voz: encendido" }
      "cargando" { $estado.Text = "●  Encendiendo… (la voz tarda unos segundos)"; $estado.ForeColor = [System.Drawing.Color]::FromArgb(202, 138, 4); $tray.Icon = $IcoOn; $tray.Text = "Cinnabot voz: encendiendo" }
      default { $estado.Text = "●  Apagado"; $estado.ForeColor = [System.Drawing.Color]::FromArgb(225, 29, 72); $tray.Icon = $IcoOff; $tray.Text = "Cinnabot voz: apagado" }
    }
    $bOn.Enabled = ($e -eq "off")
    $bOff.Enabled = ($e -ne "off")
  }
  $archivo = Join-Path $Logs "bot.log"
  if ($f.Visible -and (Test-Path $archivo)) {
    try {
      $txt = (Get-Content -Path $archivo -Tail 120 -Encoding UTF8 -ErrorAction Stop) -join "`r`n"
      if ($txt -ne $log.Text) { $log.Text = $txt; $log.SelectionStart = $log.Text.Length; $log.ScrollToCaret() }
    } catch {}
  }
}

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2500
$timer.Add_Tick({ Refrescar })

# ---------------------------------------------------------------- acciones
$bOn.Add_Click({ $estado.Text = "●  Encendiendo…"; Encender; $script:ultimo = ""; Refrescar })
$bOff.Add_Click({ Apagar; $script:ultimo = ""; Refrescar })
$bRe.Add_Click({ $estado.Text = "●  Reiniciando…"; Encender; $script:ultimo = ""; Refrescar })
$bDir.Add_Click({ Start-Process explorer.exe $Raiz })
$chk.Add_CheckedChanged({ InicioWindows $chk.Checked })
$mAbrir.Add_Click({ Mostrar })
$mOn.Add_Click({ Encender; $script:ultimo = "" })
$mOff.Add_Click({ Apagar; $script:ultimo = "" })
$mSalir.Add_Click({ $script:cerrar = $true; $tray.Visible = $false; $f.Close() })
$tray.Add_DoubleClick({ Mostrar })

# cerrar la ventana la esconde junto al reloj (Cinnabot sigue encendido)
$script:cerrar = $false
$script:avisado = $false
$f.Add_FormClosing({
  if (-not $script:cerrar) {
    $_.Cancel = $true
    $f.Hide()
    if (-not $script:avisado) {
      $tray.ShowBalloonTip(3000, "Cinnabot voz", "Sigo aquí junto al reloj. Clic derecho en el ícono para encender o apagar.", "Info")
      $script:avisado = $true
    }
  }
})

if ($modo -eq "auto") {
  Encender
  $f.WindowState = "Minimized"
  $f.ShowInTaskbar = $true
  $f.Add_Shown({ $f.Hide() })
}

Refrescar
$timer.Start()
[System.Windows.Forms.Application]::Run($f)
$timer.Stop()
$tray.Dispose()
$mutex.ReleaseMutex()
