; =============================================================================
; JA Proyecciones Lab — Personalización del Instalador NSIS (Bienvenida + Términos)
; Creado por Isaac Manuel Pérez Pavía
; =============================================================================

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE_3LINES
  !define MUI_WELCOMEPAGE_TITLE "Bienvenido al instalador de$\r$\nJA Proyecciones Lab"
  !define MUI_WELCOMEPAGE_TEXT "Consola audiovisual diseñada para facilitar el trabajo de cabina y proyectar los contenidos de la iglesia: Biblia offline, Himnario, Multimedia (.MP4/.AVI), YouTube, PowerPoint/PDF y Multipantalla.$\r$\n$\r$\nCreado por: Isaac Manuel Pérez Pavía$\r$\n$\r$\nHaz clic en Siguiente para revisar los términos y condiciones y comenzar la instalación."
  !insertmacro MUI_PAGE_WELCOME

  ; Configuración de la página de Términos y Condiciones (insertada a continuación por licensePage)
  !define MUI_LICENSEPAGE_TEXT_TOP "Revisa la información del programa y los términos de uso antes de instalar JA Proyecciones Lab."
  !define MUI_LICENSEPAGE_TEXT_BOTTOM "Si aceptas los términos de uso, marca la casilla de confirmación y haz clic en Siguiente para continuar."
  !define MUI_LICENSEPAGE_CHECKBOX
  !define MUI_LICENSEPAGE_CHECKBOX_TEXT "He leído y acepto los términos y condiciones de uso"
!macroend
