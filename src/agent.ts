import { toolDefs, executeTool, type ToolCall } from './tools.js';
import { EventEmitter } from 'node:events';

const OLLAMA_URL = process.env.OLLAMA_URL ?? 'http://localhost:11434';
const MODEL = process.env.OLLAMA_MODEL ?? 'gemma4';
const MAX_ITERATIONS = 10;

interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

const SYSTEM_PROMPT = `You are a helpful assistant that can execute tasks on the user's machine.
You have access to tools: bash (run shell commands), read_file, and write_file.
Use tools when you need to interact with the system. Be concise in your responses.
When a task requires multiple steps, use tools sequentially to complete it.
Always report results back to the user clearly.`;

// Events emitted during agent processing
// 'thinking'  — model is being called (no payload)
// 'thought'   — model's chain-of-thought (string)
// 'tool_call' — tool about to execute ({ name, args })
// 'tool_result' — tool finished ({ name, result })
export const agentEvents = new EventEmitter();

// Per-chat conversation history
const conversations = new Map<string, Message[]>();

export async function handleMessage(
  chatId: string,
  userMessage: string,
): Promise<string> {
  let messages = conversations.get(chatId);
  if (!messages) {
    messages = [{ role: 'system', content: SYSTEM_PROMPT }];
    conversations.set(chatId, messages);
  }

  messages.push({ role: 'user', content: userMessage });

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    agentEvents.emit('thinking');
    const response = await callOllama(messages);

    if (response.thinking) {
      agentEvents.emit('thought', response.thinking);
    }

    if (response.tool_calls && response.tool_calls.length > 0) {
      messages.push({
        role: 'assistant',
        content: response.content ?? '',
        tool_calls: response.tool_calls,
      });

      for (const call of response.tool_calls) {
        agentEvents.emit('tool_call', {
          name: call.function.name,
          args: call.function.arguments,
        });
        const result = await executeTool(call);
        const truncated =
          result.length > 4000
            ? result.slice(0, 4000) + '\n...(truncated)'
            : result;
        agentEvents.emit('tool_result', {
          name: call.function.name,
          result: truncated,
        });
        messages.push({
          role: 'tool',
          content: truncated,
          tool_call_id: call.id,
        });
      }
      continue;
    }

    const reply = response.content ?? '(no response)';
    messages.push({ role: 'assistant', content: reply });

    if (messages.length > 50) {
      const system = messages[0];
      messages = [system, ...messages.slice(-40)];
      conversations.set(chatId, messages);
    }

    return reply;
  }

  return '(reached maximum tool iterations)';
}

export function clearHistory(chatId: string): void {
  conversations.delete(chatId);
}

async function callOllama(
  messages: Message[],
): Promise<{ content?: string; thinking?: string; tool_calls?: ToolCall[] }> {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      messages: messages.map(formatForOllama),
      tools: toolDefs,
      stream: false,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return {
    content: data.message?.content,
    thinking: data.message?.thinking,
    tool_calls: data.message?.tool_calls,
  };
}

function formatForOllama(msg: Message) {
  const out: Record<string, unknown> = {
    role: msg.role,
    content: msg.content,
  };
  if (msg.tool_calls) out.tool_calls = msg.tool_calls;
  if (msg.tool_call_id) out.tool_call_id = msg.tool_call_id;
  return out;
}
