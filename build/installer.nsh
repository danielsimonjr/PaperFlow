; PaperFlow NSIS Installer Custom Script
; Auto-included by electron-builder from build/installer.nsh.
; File associations (.pdf), protocol handler (paperflow://), shortcuts, and
; uninstaller registration are managed declaratively in electron-builder.yml.

!macro customHeader
  !define MUI_WELCOMEPAGE_TITLE "Welcome to PaperFlow Setup"
  !define MUI_WELCOMEPAGE_TEXT "This wizard will guide you through the installation of PaperFlow, a modern offline PDF editor.$\r$\n$\r$\nClick Next to continue."
  !define MUI_DIRECTORYPAGE_TEXT_TOP "Setup will install PaperFlow in the following folder. To install in a different folder, click Browse and select another folder."
  !define MUI_FINISHPAGE_TITLE "PaperFlow Installation Complete"
  !define MUI_FINISHPAGE_TEXT "PaperFlow has been installed on your computer.$\r$\n$\r$\nClick Finish to close this wizard."
!macroend

!macro customInstall
  ; Register PaperFlow in the current user's Open With list for PDF files
  WriteRegStr HKCU "Software\Classes\Applications\PaperFlow.exe" "FriendlyAppName" "PaperFlow"
  WriteRegStr HKCU "Software\Classes\Applications\PaperFlow.exe\SupportedTypes" ".pdf" ""
  WriteRegStr HKCU "Software\Classes\Applications\PaperFlow.exe\shell\open\command" "" '"$INSTDIR\PaperFlow.exe" "%1"'
!macroend

!macro customUnInstall
  ; Clean up user Open With registration
  DeleteRegKey HKCU "Software\Classes\Applications\PaperFlow.exe"
!macroend
