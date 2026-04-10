import { connectWhatsApp, sendMessage } from './whatsapp.js';
import { handleMessage, clearHistory } from './agent.js';

// Only respond in these chats (fill in after first run, or leave empty to respond to all)
const ALLOWED_JIDS = new Set(
  (process.env.ALLOWED_JIDS ?? '').split(',').filter(Boolean),
);

console.log('Starting wa-agent...');
console.log(`Model: ${process.env.OLLAMA_MODEL ?? 'gemma4'}`);
console.log(`Ollama: ${process.env.OLLAMA_URL ?? 'http://localhost:11434'}`);
if (ALLOWED_JIDS.size > 0) {
  console.log(`Allowed chats: ${[...ALLOWED_JIDS].join(', ')}`);
} else {
  console.log('Responding to ALL incoming chats (set ALLOWED_JIDS to restrict)');
}

const processing = new Set<string>();

await connectWhatsApp({
  onMessage: async (chatJid, sender, text) => {
    // Filter chats
    if (ALLOWED_JIDS.size > 0 && !ALLOWED_JIDS.has(chatJid)) return;

    // Handle /clear command
    if (text.trim() === '/clear') {
      clearHistory(chatJid);
      await sendMessage(chatJid, 'Conversation cleared.');
      return;
    }

    // Skip if already processing a message for this chat
    if (processing.has(chatJid)) {
      console.log(`[${chatJid}] Skipping — already processing`);
      return;
    }

    console.log(`\n[${chatJid}] ${sender}: ${text}`);
    processing.add(chatJid);

    try {
      const reply = await handleMessage(chatJid, text);
      console.log(`[${chatJid}] -> ${reply.slice(0, 200)}${reply.length > 200 ? '...' : ''}`);
      await sendMessage(chatJid, reply);
    } catch (err) {
      console.error(`[${chatJid}] Error:`, err);
      await sendMessage(chatJid, 'Sorry, something went wrong.').catch(() => {});
    } finally {
      processing.delete(chatJid);
    }
  },
});
