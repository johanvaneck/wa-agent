// Quick test: run the agent loop without WhatsApp
import { handleMessage } from './agent.js';

const reply = await handleMessage('test', 'Create a file /tmp/wa-agent-test.txt with the text "hello from ollama" then read it back to confirm it worked');
console.log('\n=== Reply ===');
console.log(reply);
