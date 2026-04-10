import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import pino from 'pino';

const logger = pino({ level: 'silent' });

export interface WhatsAppHandlers {
  onMessage: (chatJid: string, sender: string, text: string) => void;
}

let sock: ReturnType<typeof makeWASocket> | null = null;

export async function connectWhatsApp(handlers: WhatsAppHandlers) {
  const { state, saveCreds } = await useMultiFileAuthState('store/auth');
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: true,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'close') {
      const code = (lastDisconnect?.error as any)?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        console.log('Connection closed, reconnecting...');
        connectWhatsApp(handlers);
      } else {
        console.log('Logged out. Delete store/auth and re-authenticate.');
      }
    } else if (connection === 'open') {
      console.log('WhatsApp connected!');
    }
  });

  sock.ev.on('messages.upsert', ({ messages: msgs, type }) => {
    if (type !== 'notify') return;
    for (const msg of msgs) {
      if (!msg.message || msg.key.fromMe) continue;

      const text =
        msg.message.conversation ??
        msg.message.extendedTextMessage?.text ??
        '';
      if (!text) continue;

      const chatJid = msg.key.remoteJid!;
      const sender =
        msg.pushName ?? msg.key.participant ?? msg.key.remoteJid ?? 'unknown';

      handlers.onMessage(chatJid, sender, text);
    }
  });

  return sock;
}

export async function sendMessage(jid: string, text: string) {
  if (!sock) throw new Error('WhatsApp not connected');
  await sock.sendMessage(jid, { text });
}
