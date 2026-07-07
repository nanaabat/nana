/** Content for /docs/get-started/models-pricing/[slug] model detail pages. */

export type ModelDetailTocItem = { id: string; label: string };

export type ModelDetailDoc = {
  slug: string;
  /** Shown as main H1 */
  displayTitle: string;
  /** Right-rail TOC; defaults to Specs → Strengths → Limitations → Tools → Pricing. */
  toc?: ModelDetailTocItem[];
  modelId: string;
  contextWindow: string;
  maxContext: string;
  provider: string;
  /** Short labels for capability icons */
  capabilities: string[];
  speed: string;
  cost: string;
  intelligence: string;
  intro: string;
  strengths: string[];
  limitations: string[];
  /** Tool names for accordion list */
  tools: string[];
  pricing: {
    name: string;
    input: string;
    cacheWrite: string;
    cacheRead: string;
    output: string;
  };
  /** Extra table rows after `pricing` (e.g. Composer 2 Fast). */
  pricingRows?: Array<{
    name: string;
    input: string;
    cacheWrite: string;
    cacheRead: string;
    output: string;
  }>;
  /** Replaces the default paragraph(s) before the pricing table. */
  pricingSectionLeads?: string[];
  pricingNote?: string;
  /** H1: default orange "AI" kicker; "composer" uses a cube mark (Composer 2 style). */
  h1Variant?: "ai" | "composer";
};

export const MODEL_DETAIL_REGISTRY: Record<string, ModelDetailDoc> = {
  "claude-sonnet": {
    slug: "claude-sonnet",
    displayTitle: "Claude Sonnet",
    modelId: "claude-sonnet-4",
    contextWindow: "200k",
    maxContext: "1M",
    provider: "Anthropic",
    capabilities: ["Long context", "Tools", "Vision"],
    speed: "Medium",
    cost: "Medium",
    intelligence: "High",
    intro:
      "Claude Sonnet balances cost and quality for everyday agent work in Esi: vault Q&A, multi-file edits, and planning. It is the default recommendation for most teams.",
    strengths: [
      "Strong reasoning on structured tasks and refactors without runaway token use.",
      "Reliable tool use for search, read, and patch-style edits across a vault.",
      "Good default for mixed chat + composer sessions.",
    ],
    limitations: [
      "For the hardest reasoning or very long proofs, Opus-class models may still win on quality.",
      "Vision features depend on provider rollout; verify in your workspace settings.",
    ],
    tools: [
      "Semantic search",
      "Search files and folders",
      "Web",
      "Read files",
      "Edit files",
      "Run shell commands",
      "Browser",
      "Ask questions",
      "Fetch rules",
    ],
    pricing: {
      name: "Claude Sonnet",
      input: "$3",
      cacheWrite: "$3.75",
      cacheRead: "$0.30",
      output: "$15",
    },
    pricingNote:
      "Rates are per million tokens. Very long contexts may use premium routing or higher tiers — see Models & Pricing overview.",
  },
  "claude-opus": {
    slug: "claude-opus",
    displayTitle: "Claude 4.6 Opus",
    modelId: "claude-opus-4-6",
    contextWindow: "200k",
    maxContext: "1M",
    provider: "Anthropic",
    capabilities: ["Long context", "Tools", "Vision"],
    speed: "Medium",
    cost: "High",
    intelligence: "Frontier",
    intro:
      "Opus 4.6 is Anthropic’s most capable model in Esi for the hardest tasks: deep debugging, architecture reviews, and nuanced tradeoff analysis when quality matters more than latency.",
    strengths: [
      "Best-in-class reasoning for complex vaults and ambiguous specs.",
      "Strong performance on long, multi-step plans and cross-file refactors.",
    ],
    limitations: [
      "Higher cost per token; use selectively for difficult work.",
      "May feel slower in tight interactive loops than Sonnet-class models.",
    ],
    tools: [
      "Semantic search",
      "Search files and folders",
      "Web",
      "Read files",
      "Edit files",
      "Run shell commands",
      "Browser",
      "Image generation",
      "Ask questions",
      "Fetch rules",
    ],
    pricing: {
      name: "Claude 4.6 Opus",
      input: "$5",
      cacheWrite: "$5.25",
      cacheRead: "$0.50",
      output: "$25",
    },
    pricingNote:
      "A thinking variant may be available for deeper reasoning. Context above the default window can use premium routing and higher per-token rates. All prices are per million tokens.",
  },
  "gemini-pro": {
    slug: "gemini-pro",
    displayTitle: "Gemini 3.1 Pro",
    modelId: "gemini-3.1-pro",
    contextWindow: "200k",
    maxContext: "1M",
    provider: "Google",
    capabilities: ["Long context", "Web", "Code"],
    speed: "Medium",
    cost: "Medium",
    intelligence: "Frontier",
    toc: [
      { id: "strengths", label: "Strengths" },
      { id: "tools", label: "Tools" },
      { id: "pricing", label: "Pricing" },
    ],
    intro:
      "Gemini 3.1 Pro is Google's latest model in Esi. It processes images alongside code, which makes it especially strong for UI and UX work from design mockups, frontend development, and visual understanding of components. In Max Mode, up to 1M tokens of context supports whole-codebase analysis.",
    strengths: [
      "Multimodal: images with code; strong for UI/UX coding, frontend work, and visual code understanding.",
      "Long context: up to 1M tokens in Max Mode for whole-codebase analysis.",
      "Competitive input pricing at $2 per 1M tokens on standard tiers.",
    ],
    limitations: [],
    tools: [
      "Semantic search",
      "Search files and folders",
      "Web",
      "Read files",
      "Edit files",
      "Run shell commands",
      "Browser",
      "Image generation",
      "Ask questions",
      "Fetch rules",
    ],
    pricing: {
      name: "Gemini 3.1 Pro",
      input: "$2",
      cacheWrite: "—",
      cacheRead: "$0.20",
      output: "$12",
    },
    pricingNote:
      "Esi plans include usage pools; frontier models like Gemini 3.1 Pro typically draw from the API pool. When input exceeds 200k tokens (long context), input and output pricing may increase — confirm current rates in your billing and the Models & Pricing overview.",
  },
  "gpt-5": {
    slug: "gpt-5",
    displayTitle: "GPT-5.4",
    modelId: "gpt-5.4",
    contextWindow: "128k",
    maxContext: "272k",
    provider: "OpenAI",
    capabilities: ["Tools", "Code", "Vision"],
    speed: "Medium",
    cost: "Medium",
    intelligence: "High",
    intro: "GPT-5.4 is a strong generalist for coding and product copy inside Esi agents.",
    strengths: ["Excellent for code generation and test suggestions.", "Broad training across stacks."],
    limitations: ["Pricing moves with OpenAI list rates; check billing for updates."],
    tools: ["Semantic search", "Read files", "Edit files", "Run shell commands", "Browser", "Ask questions"],
    pricing: {
      name: "GPT-5.4",
      input: "$2",
      cacheWrite: "$2.50",
      cacheRead: "$0.20",
      output: "$8",
    },
  },
  "gpt-codex": {
    slug: "gpt-codex",
    displayTitle: "GPT-5.3 Codex",
    modelId: "gpt-5.3-codex",
    contextWindow: "272k",
    maxContext: "—",
    provider: "OpenAI",
    capabilities: ["Long context", "Tools", "Code"],
    speed: "Medium",
    cost: "Medium",
    intelligence: "Frontier",
    toc: [
      { id: "strengths", label: "Strengths" },
      { id: "limitations", label: "Limitations" },
      { id: "tools", label: "Tools" },
      { id: "pricing", label: "Pricing" },
    ],
    intro:
      "GPT-5.3 Codex is OpenAI's flagship coding model in Esi. It leads the Terminal-Bench benchmark by a wide margin and performs on par with Opus 4.6 on internal benchmarks, at roughly one-third the price of Opus and with faster responses than previous GPT generations. It is a strong default for most coding tasks.",
    strengths: [
      "High performance on Terminal-Bench and internal benchmarks — competitive with Opus 4.6 on many coding workloads.",
      "Cost-effective: roughly one-third the price of Opus for comparable quality on typical sessions.",
      "Well suited to daily coding, long debugging sessions, and teams that watch token spend.",
      "Strong on complex, multi-step problems and deep debugging across a vault.",
    ],
    limitations: [
      "Code style can be less polished than Opus on architecture-heavy or highly nuanced design reviews.",
      "Terminal-Bench emphasizes general reasoning; real-world gains on your stack may vary — validate on your repos.",
    ],
    tools: [
      "Semantic search",
      "Search files and folders",
      "Web",
      "Read files",
      "Edit files",
      "Run shell commands",
      "Browser",
      "Image generation",
      "Ask questions",
      "Fetch rules",
    ],
    pricing: {
      name: "GPT-5.3 Codex",
      input: "$1.75",
      cacheWrite: "—",
      cacheRead: "$0.175",
      output: "$1.40",
    },
    pricingNote:
      "Esi plans include usage pools; frontier coding models like GPT-5.3 Codex typically draw from the API pool. All prices are per million tokens — confirm allowances and routing in your billing and the Models & Pricing overview.",
  },
  grok: {
    slug: "grok",
    displayTitle: "Grok 4.20",
    modelId: "grok-4-20",
    contextWindow: "200k",
    maxContext: "2M",
    provider: "xAI",
    capabilities: ["Long context", "Tools", "Code"],
    speed: "Fast",
    cost: "Medium",
    intelligence: "High",
    toc: [
      { id: "strengths", label: "Strengths" },
      { id: "tools", label: "Tools" },
      { id: "pricing", label: "Pricing" },
    ],
    intro:
      "Grok 4.20 is xAI's coding-focused model in Esi. It supports a thinking mode for harder work, a 200k default context window, and up to 2M tokens in long-context mode for very large repositories and multi-file tasks.",
    strengths: [
      "Large context: up to 2M tokens in long-context mode — strong for big repos, long transcripts, and wide refactors.",
      "Thinking mode: optional deeper reasoning for difficult debugging and multi-step coding.",
      "Fast enough for iterative agent workflows alongside search, web, and terminal tools.",
    ],
    limitations: [],
    tools: [
      "Semantic search",
      "Search files and folders",
      "Web",
      "Read files",
      "Edit files",
      "Run shell commands",
      "Browser",
      "Image generation",
      "Ask questions",
      "Fetch rules",
    ],
    pricing: {
      name: "Grok 4.20",
      input: "$2.00",
      cacheWrite: "—",
      cacheRead: "$0.20",
      output: "$6.00",
    },
    pricingNote:
      "Esi plans include usage pools; Grok 4.20 typically draws from the API pool. Base rates above apply up to 200k context. When context exceeds 200k (long-context mode), input, cache read, and output rates often double — for example $4.00 / $0.40 / $12.00 per million tokens — confirm in your billing and the Models & Pricing overview.",
  },
  "esi-composer": {
    slug: "esi-composer",
    displayTitle: "Composer 2",
    modelId: "composer-2",
    contextWindow: "200k",
    maxContext: "—",
    provider: "Esi",
    capabilities: ["Long context", "Terminal", "Search"],
    speed: "Fast",
    cost: "Low",
    intelligence: "Frontier",
    h1Variant: "composer",
    toc: [
      { id: "strengths", label: "Strengths" },
      { id: "tools", label: "Tools" },
      { id: "pricing", label: "Pricing" },
    ],
    intro:
      "Composer 2 is Esi's agentic model. It reaches frontier-level coding performance with strong results on internal benchmarks while using tokens efficiently.",
    strengths: [
      "Strong on long-horizon tasks via self-summarization during training.",
      "Default Fast variant for interactive sessions; the standard tier is further optimized for cost per token.",
      "Tuned for tool use, file edits, and terminal operations inside Esi.",
    ],
    limitations: [],
    tools: [
      "Semantic search",
      "Search files and folders",
      "Web",
      "Read files",
      "Edit files",
      "Run shell commands",
      "Browser",
      "Image generation",
      "Ask questions",
      "Fetch rules",
    ],
    pricing: {
      name: "Composer 2",
      input: "$0.50",
      cacheWrite: "—",
      cacheRead: "$0.20",
      output: "$2.50",
    },
    pricingRows: [
      {
        name: "Composer 2 (Fast)",
        input: "$1.50",
        cacheWrite: "—",
        cacheRead: "$0.35",
        output: "$7.50",
      },
    ],
    pricingSectionLeads: [
      "A faster variant with the same intelligence is also available at $1.50/M input and $7.50/M output. Fast is the default in the product and is priced lower than other fast models at similar speeds.",
      "On individual plans, Composer draws from a standalone Composer usage pool with generous included usage. On team and enterprise plans, the API price below is charged directly. All prices are per million tokens.",
    ],
    pricingNote:
      "Vault-aware routing and promotional credits may change your effective rate — see billing and the Models & Pricing overview.",
  },
};

export function getModelDetailDoc(slug: string): ModelDetailDoc | null {
  return MODEL_DETAIL_REGISTRY[slug] ?? null;
}
