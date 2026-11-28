; Inno Setup 6 Script for Vela - Modern Native yt-dlp Desktop Downloader
; Windows 64-bit (x64) Installer Specification

#define MyAppName "Vela"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Vela Team"
#define MyAppURL "https://github.com/AbdullahPro784/Vela---Ytdlp-based-video-downloader"
#define MyAppExeName "Vela.exe"

[Setup]
; App Identity
AppId={{C8EE183C-316A-4806-8BDF-31C162D68335}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}

; Destination Folder
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes

; Architecture (64-bit Windows)
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

; UI & Wizard Style
WizardStyle=modern
SetupIconFile=..\src-tauri\icons\icon.ico
Compression=lzma2
SolidCompression=yes
OutputDir=..\dist-installer
OutputBaseFilename=Vela-Setup-{#MyAppVersion}-x64

; Permissions & Privilege (Install per-machine or per-user)
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog

; Uninstaller
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName} {#MyAppVersion}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "startmenuicon"; Description: "Create Start Menu shortcut"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
; Main Executable
Source: "..\src-tauri\target\release\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion

; Bundled Sidecars (yt-dlp, ffmpeg, ffprobe)
Source: "..\src-tauri\binaries\yt-dlp.exe"; DestDir: "{app}\binaries"; Flags: ignoreversion
Source: "..\src-tauri\binaries\ffmpeg.exe"; DestDir: "{app}\binaries"; Flags: ignoreversion
Source: "..\src-tauri\binaries\ffprobe.exe"; DestDir: "{app}\binaries"; Flags: ignoreversion

; App Icons
Source: "..\src-tauri\icons\icon.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\icon.ico"; Tasks: startmenuicon
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\icon.ico"; Tasks: desktopicon

[Run]
; Run Vela upon successful setup completion
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: files; Name: "{app}\*.log"
Type: filesandordirs; Name: "{localappdata}\Vela\temp"

[Code]
// Helper: Check Microsoft Edge WebView2 Runtime installation
function IsWebView2Installed(): Boolean;
var
  RegKey: String;
begin
  RegKey := 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-2342-4265-8A21-15E3321B0107}';
  Result := RegKeyExists(HKEY_LOCAL_MACHINE, RegKey) or
            RegKeyExists(HKEY_CURRENT_USER, RegKey) or
            RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-2342-4265-8A21-15E3321B0107}') or
            RegKeyExists(HKEY_CURRENT_USER, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-2342-4265-8A21-15E3321B0107}');
end;

function InitializeSetup(): Boolean;
var
  ErrorCode: Integer;
begin
  Result := True;
  if not IsWebView2Installed() then
  begin
    if MsgBox('Vela requires the Microsoft Edge WebView2 Runtime to display its user interface.' + #13#10 + #13#10 +
              'Would you like to open the official download page now?', mbConfirmation, MB_YESNO) = IDYES then
    begin
      ShellExec('open', 'https://go.microsoft.com/fwlink/p/?LinkId=2124703', '', '', SW_SHOW, ewNoWait, ErrorCode);
    end;
  end;
end;
