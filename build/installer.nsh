; PaperFlow NSIS Installer Custom Script
; Included by electron-builder via build/installer.nsh.
; File associations (.pdf), shortcuts, and uninstaller registration are managed
; declaratively in electron-builder.yml. Because electron-builder's `protocols`
; config does not emit Windows NSIS registry keys, this script registers and
; cleans up the `paperflow://` protocol handler and Open With `.pdf` entries.

!macro customHeader
  !define MUI_WELCOMEPAGE_TITLE "Welcome to PaperFlow Setup"
  !define MUI_WELCOMEPAGE_TEXT "This wizard will guide you through the installation of PaperFlow, a modern offline PDF editor.$\r$\n$\r$\nClick Next to continue."
  !define MUI_DIRECTORYPAGE_TEXT_TOP "Setup will install PaperFlow in the following folder. To install in a different folder, click Browse and select another folder."
  !define MUI_FINISHPAGE_TITLE "PaperFlow Installation Complete"
  !define MUI_FINISHPAGE_TEXT "PaperFlow has been installed on your computer.$\r$\n$\r$\nClick Finish to close this wizard."
!macroend

!macro customInstall
  ; Register paperflow:// URL protocol handler (electron-builder's `protocols` does not emit NSIS registry keys)
  WriteRegStr SHELL_CONTEXT "Software\Classes\paperflow" "" "URL:PaperFlow Protocol"
  WriteRegStr SHELL_CONTEXT "Software\Classes\paperflow" "URL Protocol" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\paperflow\DefaultIcon" "" "$INSTDIR\PaperFlow.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\paperflow\shell\open\command" "" '"$INSTDIR\PaperFlow.exe" "%1"'

  ; Register PaperFlow in the Windows Open With list for PDF files
  WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\PaperFlow.exe" "FriendlyAppName" "PaperFlow"
  WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\PaperFlow.exe\SupportedTypes" ".pdf" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\PaperFlow.exe\shell\open\command" "" '"$INSTDIR\PaperFlow.exe" "%1"'
!macroend

!macro customUnInstall
  ; Clean up paperflow:// URL protocol handler and Open With registration
  DeleteRegKey SHELL_CONTEXT "Software\Classes\paperflow"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Applications\PaperFlow.exe"
!macroend
