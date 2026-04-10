// Run this first to authenticate WhatsApp: npm run auth
// Scan the QR code with your phone, then Ctrl+C once connected.

import {
  makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import pino from 'pino';

const logger = pino({ level: 'silent' });

async function main() {
  const { state, saveCreds } = await useMultiFileAuthState('store/auth');
  const { version } = await fetchLatestBaileysVersion();

  console.log('Scan the QR code with WhatsApp on your phone:');
  console.log('(WhatsApp > Settings > Linked Devices > Link a Device)\n');

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: true,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection }) => {
    if (connection === 'open') {
      console.log('\nAuthenticated! Credentials saved to store/auth/');
      console.log('You can now start the agent with: npm start');
      setTimeout(() => process.exit(0), 1000);
    }
  });
}

main().catch(console.error);
