export const setup = {
  'setup.title': 'This bot can do more',
  'setup.copy': 'Copy command',
  'setup.copied': 'Command copied',
  'setup.again': 'Check again',
  'setup.starting': 'Starting…',
  'setup.shared': 'Applies to every bot that shares this Hermes profile.',
  'setup.askAdmin': 'This bot cannot take calls yet. Ask an admin to turn it on.',

  'setup.screen': 'Install a screen for the bot',
  'setup.screenRow': 'Watch the bot use a browser, and step in when needed.',
  'setup.screenLead':
    'The bot gets its own computer screen that you can watch live and sign in on. Hermes downloads a few hundred MB, which takes a few minutes. The screen needs about 1.5 GB of memory while it is on.',
  'setup.screenInstall': 'Install screen',
  'setup.screenInstalling':
    'Installing on the Hermes server. It keeps going if you close this window.',
  'setup.screenDocker':
    'This Hermes runs in Docker, so it is not allowed to install software itself. Run the command below on the VPS, and change the word hermes after root to your container name. Run it again after each Hermes update.',
  'setup.screenSudo':
    'The Hermes server wants its admin password, and Simple does not ask for that. Run the command below on the Hermes server.',
  'setup.screenFailed':
    'Hermes could not install it. Run the command below on the Hermes server to see the full error.',
  'setup.screenLost':
    'The connection to Hermes dropped during the install. Wait a few minutes, then check again.',
  'setup.screenSandbox':
    'This bot runs in its own sandbox. In Hermes, change the sandbox image to the one with a screen:',
  'setup.screenManual':
    'The Hermes server has no apt, dnf or pacman. Install TigerVNC and Xfce by hand, then check again.',
  'setup.screenReady':
    'The screen is installed. Use the screen button at the top of the chat to watch.',
  'setup.screenLinux': 'Bot screens only work when Hermes runs on Linux.',

  'setup.voice': 'Turn on voice calls',
  'setup.voiceRow': 'Talk with the bot out loud, like a phone call.',
  'setup.voiceTune': 'Let the bot hear and speak Vietnamese',
  'setup.voiceTuneRow': 'Hermes is still set to English, so it often mishears.',
  'setup.voiceOff': 'Speech recognition is turned off in Hermes.',
  'setup.voiceAccount': 'The {name} speech service has no key or is not signed in.',
  'setup.voiceInstall': 'Hermes has no speech recognition installed.',
  'setup.voiceSpeak': 'The service that reads answers aloud is not ready.',
  'setup.voiceLanguage': 'Hermes expects English, so it gets Vietnamese wrong.',
  'setup.voiceModel': 'The {name} speech model often gets Vietnamese wrong.',
  'setup.voiceForeign': 'The voice is not a Vietnamese one.',
  'setup.voiceFree': 'Turn on for free',
  'setup.voiceVietnamese': 'Switch to Vietnamese',
  'setup.voiceDownload':
    'The first sentence will be slow, because Hermes downloads a model of about 500 MB.',
  'setup.voiceInstalling': 'Hermes is installing speech recognition.',
  'setup.voiceFailed': 'Hermes could not install it: {line}',
  'setup.voiceReady': 'All set. The bot is ready for your call.',
  'setup.voiceDashboard':
    'Hermes is connected with an API key, which carries no voice. Connect Hermes with a dashboard account, then create the bot on that connection.',
  'setup.voiceServers': 'Open Hermes connections',
}
