import { handleMessage, clearHistory, agentEvents } from './agent.js';
import { createInterface } from 'node:readline';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const DIM = '\x1b[2m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const RESET = '\x1b[0m';

console.log(`wa-agent CLI (model: ${process.env.OLLAMA_MODEL ?? 'gemma4'})`);
console.log('Type /clear to reset conversation, Ctrl+C to exit.\n');

// Spinner for visual feedback while model is working
let spinnerInterval: ReturnType<typeof setInterval> | null = null;
const spinChars = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
let spinIdx = 0;
let spinLabel = 'thinking';

function startSpinner(label: string) {
  spinLabel = label;
  spinIdx = 0;
  stopSpinner();
  spinnerInterval = setInterval(() => {
    process.stdout.write(`\r${DIM}${spinChars[spinIdx++ % spinChars.length]} ${spinLabel}...${RESET}  `);
  }, 80);
}

function stopSpinner() {
  if (spinnerInterval) {
    clearInterval(spinnerInterval);
    spinnerInterval = null;
    process.stdout.write('\r\x1b[K'); // clear the spinner line
  }
}

// Agent events → CLI feedback
agentEvents.on('thinking', () => {
  startSpinner('thinking');
});

agentEvents.on('thought', (text: string) => {
  stopSpinner();
  // Show a compact version of the thinking
  const preview = text.length > 200 ? text.slice(0, 200) + '...' : text;
  console.log(`${DIM}  [thinking] ${preview}${RESET}`);
});

agentEvents.on('tool_call', ({ name, args }: { name: string; args: Record<string, string> }) => {
  stopSpinner();
  const argsStr = name === 'bash' ? args.command : JSON.stringify(args);
  console.log(`${CYAN}  [tool] ${name}: ${argsStr}${RESET}`);
  startSpinner(`running ${name}`);
});

agentEvents.on('tool_result', ({ name, result }: { name: string; result: string }) => {
  stopSpinner();
  const preview = result.length > 300 ? result.slice(0, 300) + '...' : result;
  console.log(`${YELLOW}  [result] ${preview}${RESET}`);
});

function prompt() {
  rl.question('you> ', async (input) => {
    const text = input.trim();
    if (!text) return prompt();

    if (text === '/clear') {
      clearHistory('cli');
      console.log('Conversation cleared.\n');
      return prompt();
    }

    try {
      const reply = await handleMessage('cli', text);
      stopSpinner();
      console.log(`\nagent> ${reply}\n`);
    } catch (err) {
      stopSpinner();
      console.error('Error:', err);
    }
    prompt();
  });
}

prompt();
