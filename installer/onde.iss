; Onde Browser — Installateur Windows (Inno Setup 6)

#ifndef MyAppVersion
  #define MyAppVersion "0.4.0"
#endif

#ifndef SourceDir
  #define SourceDir "..\build\onde-app"
#endif

#define MyAppName "Onde"
#define MyAppPublisher "Onde"
#define MyAppURL "https://github.com/Okromar/onde"
#define MyAppExeName "onde.exe"

[Setup]
AppId={{9B7D4E21-6C53-4A9F-B1E2-8F0A5D3C7E19}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
; Installation par utilisateur sans demande UAC administrateur
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; Expérience simple façon Firefox : double-clic -> Installer
DisableWelcomePage=no
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
OutputDir=..\dist
OutputBaseFilename=Onde-Setup
SetupIconFile=..\branding\onde.ico
WizardStyle=modern
WizardImageFile=..\branding\wizard-large.bmp
WizardSmallImageFile=..\branding\wizard-small.bmp
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
Compression=lzma2/normal
SolidCompression=yes
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppExeName}"

[Registry]
; Déclare Onde comme navigateur disponible dans les Paramètres de Windows
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde"; ValueType: string; ValueName: ""; ValueData: "Onde"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "Onde — Navigateur web rapide et épuré"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities"; ValueType: string; ValueName: "ApplicationIcon"; ValueData: "{app}\{#MyAppExeName},0"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "Onde"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities\FileAssociations"; ValueType: string; ValueName: ".htm"; ValueData: "OndeHTML"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities\FileAssociations"; ValueType: string; ValueName: ".html"; ValueData: "OndeHTML"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xhtml"; ValueData: "OndeHTML"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities\Startmenu"; ValueType: string; ValueName: "StartMenuInternet"; ValueData: "Onde"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities\URLAssociations"; ValueType: string; ValueName: "http"; ValueData: "OndeURL"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\Capabilities\URLAssociations"; ValueType: string; ValueName: "https"; ValueData: "OndeURL"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\Onde\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"""
Root: HKCU; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "Onde"; ValueData: "Software\Clients\StartMenuInternet\Onde\Capabilities"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Classes\OndeHTML"; ValueType: string; ValueName: ""; ValueData: "Document HTML Onde"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\OndeHTML\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"
Root: HKCU; Subkey: "Software\Classes\OndeHTML\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" -url ""%1"""
Root: HKCU; Subkey: "Software\Classes\OndeURL"; ValueType: string; ValueName: ""; ValueData: "Lien Onde"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\OndeURL\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"
Root: HKCU; Subkey: "Software\Classes\OndeURL\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" -url ""%1"""

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Lancer {#MyAppName}"; Flags: nowait postinstall skipifsilent
