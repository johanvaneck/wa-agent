# wa-agent

WhatsApp AI agent powered by Ollama. Send messages on WhatsApp, get responses from a local LLM that can execute bash commands, read and write files on your machine.

## How it works

```
WhatsApp message → Baileys (WhatsApp Web client) → Agent loop → Ollama
                                                       ↕
                                                   Tool execution
                                                  (bash, read, write)
```

The agent loop sends your message to Ollama with tool definitions. If the model decides to use a tool, the loop executes it, feeds the result back, and repeats — until the model produces a final text response.

## Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [Ollama](https://ollama.com/) running locally with a model that supports tool calling (e.g. `gemma4`, `llama3.1`, `qwen2.5`)

Pull a model if you haven't:
```bash
ollama pull gemma4
```

## Setup

```bash
git clone https://github.com/johanvaneck/wa-agent.git
cd wa-agent
npm install
```

## Usage

### CLI mode (no WhatsApp needed)

```bash
npm run cli
```

Chat directly in your terminal. The agent can call tools, and you'll see thinking, tool calls, and results in real time.

### WhatsApp mode

1. Authenticate with WhatsApp:
   ```bash
   npm run auth
   ```
   Scan the QR code with your phone (WhatsApp > Settings > Linked Devices > Link a Device).

2. Start the agent:
   ```bash
   npm start
   ```

3. Send a message to the linked WhatsApp number — the agent will respond.

## Configuration

Set these environment variables (or prefix them to the command):

| Variable | Default | Description |
|----------|---------|-------------|
| `OLLAMA_MODEL` | `gemma4` | Ollama model to use |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama API endpoint |
| `ALLOWED_JIDS` | *(empty = all)* | Comma-separated WhatsApp chat JIDs to respond to |

Example:
```bash
OLLAMA_MODEL=llama3.1 npm run cli
```

## Commands

- `/clear` — reset conversation history (works in both CLI and WhatsApp)

## Tools

The agent has access to three tools:

| Tool | Description |
|------|-------------|
| `bash` | Execute shell commands (30s timeout) |
| `read_file` | Read file contents |
| `write_file` | Create or overwrite files |

## Project structure

```
src/
├── index.ts      # WhatsApp entry point
├── cli.ts        # CLI entry point
├── agent.ts      # Agent loop (Ollama + tool calling)
├── tools.ts      # Tool definitions and executors
├── whatsapp.ts   # Baileys connection layer
└── auth.ts       # WhatsApp QR authentication
```
