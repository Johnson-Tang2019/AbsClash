Unicode true
RequestExecutionLevel user
SilentInstall silent

!include "FileFunc.nsh"
!ifndef SETUP
  !error "Pass /DSETUP=<absolute path to the Inno installer>"
!endif
!ifndef OUTPUT
  !error "Pass /DOUTPUT=<absolute path to the migration executable>"
!endif

Name "AbsClash Windows Migration"
Icon "..\..\runner\resources\app_icon.ico"
OutFile "${OUTPUT}"
VIProductVersion "2.7.3.0"
VIAddVersionKey "ProductName" "AbsClash"
VIAddVersionKey "FileDescription" "AbsClash Windows Migration Installer"
VIAddVersionKey "FileVersion" "2.7.3"

Section
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "/oname=AbsClash-setup.exe" "${SETUP}"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  IfErrors interactive
    ExecWait '"$PLUGINSDIR\AbsClash-setup.exe" /SILENT /SUPPRESSMSGBOXES /NORESTART /SP- /legacyupdate=1' $2
    Goto finished
  interactive:
    ExecWait '"$PLUGINSDIR\AbsClash-setup.exe"' $2
  finished:
    IfErrors launchFailed
    SetErrorLevel $2
    Goto done
  launchFailed:
    SetErrorLevel 1
  done:
SectionEnd
