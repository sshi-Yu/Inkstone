/** Labels shared by fullscreen chat and its keyboard command. */
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    'ink.chat': keyof typeof chatLocales.en
  }
}

/** Localized controls for the current conversation above the preview. */
export const chatLocales = {
  en: {
    open: 'Open conversation',
    toggle: 'Toggle floating conversation',
    title: 'Conversation',
    running: 'Working…',
    move: 'Drag along bottom edge, double-click to reset',
  },
  zh: {
    open: '打开对话',
    toggle: '切换悬浮对话',
    title: '对话',
    running: '正在处理…',
    move: '沿底部拖动，双击复位',
  },
  ja: {
    open: '会話を開く',
    toggle: 'フローティング会話を切り替える',
    title: '会話',
    running: '処理中…',
    move: '下端に沿ってドラッグ、ダブルクリックでリセット',
  },
  de: {
    open: 'Chat öffnen',
    toggle: 'Schwebenden Chat umschalten',
    title: 'Chat',
    running: 'In Bearbeitung…',
    move: 'Entlang des unteren Rands ziehen, Doppelklick zum Zurücksetzen',
  },
  es: {
    open: 'Abrir conversación',
    toggle: 'Alternar conversación flotante',
    title: 'Conversación',
    running: 'Trabajando…',
    move: 'Arrastra por el borde inferior, doble clic para restablecer',
  },
  fr: {
    open: 'Ouvrir la conversation',
    toggle: 'Basculer la conversation flottante',
    title: 'Conversation',
    running: 'En cours…',
    move: 'Glisser le long du bord inférieur, double-cliquer pour réinitialiser',
  },
  pt: {
    open: 'Abrir conversa',
    toggle: 'Alternar conversa flutuante',
    title: 'Conversa',
    running: 'Em andamento…',
    move: 'Arraste pela borda inferior, clique duplo para redefinir',
  },
  ru: {
    open: 'Открыть чат',
    toggle: 'Переключить плавающий чат',
    title: 'Чат',
    running: 'В работе…',
    move: 'Перетащите вдоль нижнего края, двойной клик для сброса',
  },
}
