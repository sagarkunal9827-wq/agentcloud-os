export const AVAILABLE_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Fast Reasoning)',
    costHint: '$0.15 / 1M in',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Complex Synthesis)',
    costHint: '$0.45 / 1M in',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (Deep Architecture)',
    costHint: '$1.10 / 1M in',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite (Low Latency)',
    costHint: '$0.075 / 1M in',
  },
];

export const AVAILABLE_TOOLS = [
  {
    id: 'web_search',
    label: 'Web Search Grounding',
    desc: 'Live external retrieval & citation tracking',
  },
  {
    id: 'url_fetch',
    label: 'URL Context Reader',
    desc: 'Fetch and normalize external web documents',
  },
  {
    id: 'vector_memory',
    label: 'Memory Cloud Vector I/O',
    desc: 'Read/write scoped agent namespaces',
  },
  {
    id: 'code_exec',
    label: 'Sandboxed Code Execution',
    desc: 'Isolated microVM Python/JS execution',
  },
  {
    id: 'sql_readonly',
    label: 'Read-Only SQL Connector',
    desc: 'Parameterized warehouse analytics',
  },
  {
    id: 'webhook_emit',
    label: 'Outbound Webhook Emitter',
    desc: 'Signed HTTP delivery with retries',
  },
];
