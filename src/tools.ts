import { execFile } from 'node:child_process';

// -- Tool definitions (sent to the model) --

export interface ToolDef {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export const toolDefs: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'bash',
      description:
        'Execute a bash command on the host machine and return its stdout and stderr. Use this for file operations, system commands, running scripts, installing packages, etc.',
      parameters: {
        type: 'object',
        properties: {
          command: {
            type: 'string',
            description: 'The bash command to execute',
          },
        },
        required: ['command'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read the contents of a file at the given path.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Absolute or relative file path to read',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Write content to a file, creating it if it does not exist.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Absolute or relative file path to write',
          },
          content: {
            type: 'string',
            description: 'The content to write to the file',
          },
        },
        required: ['path', 'content'],
      },
    },
  },
];

// -- Tool execution --

const TIMEOUT_MS = 30_000;

export interface ToolCall {
  id: string;
  function: {
    name: string;
    arguments: Record<string, string>;
  };
}

export async function executeTool(call: ToolCall): Promise<string> {
  const { name, arguments: args } = call.function;

  switch (name) {
    case 'bash':
      return runBash(args.command);
    case 'read_file':
      return readFile(args.path);
    case 'write_file':
      return writeFile(args.path, args.content);
    default:
      return `Error: unknown tool "${name}"`;
  }
}

function runBash(command: string): Promise<string> {
  return new Promise((resolve) => {
    execFile(
      'bash',
      ['-c', command],
      { timeout: TIMEOUT_MS, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        const parts: string[] = [];
        if (stdout) parts.push(stdout);
        if (stderr) parts.push(`[stderr] ${stderr}`);
        if (error && error.killed) parts.push('[timed out]');
        else if (error && !stderr) parts.push(`[error] ${error.message}`);
        resolve(parts.join('\n') || '(no output)');
      },
    );
  });
}

async function readFile(path: string): Promise<string> {
  const { readFile: rf } = await import('node:fs/promises');
  try {
    return await rf(path, 'utf-8');
  } catch (e: any) {
    return `Error reading file: ${e.message}`;
  }
}

async function writeFile(path: string, content: string): Promise<string> {
  const { writeFile: wf, mkdir } = await import('node:fs/promises');
  const { dirname } = await import('node:path');
  try {
    await mkdir(dirname(path), { recursive: true });
    await wf(path, content, 'utf-8');
    return `Wrote ${content.length} bytes to ${path}`;
  } catch (e: any) {
    return `Error writing file: ${e.message}`;
  }
}
