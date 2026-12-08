export interface WorkProject {
  slug: string;
  index: string;
  eyebrow: string;
  title: string;
  shortSummary: string;
  previewDescription: string;
  summary: string;
  tags: string[];
  problem: string;
  constraints: string[];
  decisions: Array<{
    title: string;
    body: string;
  }>;
  takeaway: string;
}

export const workProjects: WorkProject[] = [
  {
    slug: "ai-writing-systems",
    index: "01",
    eyebrow: "AI writing systems",
    title: "Signal in the noise",
    shortSummary: "Making confidence, cost, and next steps clear in AI-assisted writing.",
    previewDescription: "A writing workspace pairs a highlighted passage with a review panel that suggests a concrete edit.",
    summary:
      "A product and platform system for AI-assisted writing, detection, evaluation, and subscription workflows. I worked across the web experience, service layer, analytics, and multi-site content infrastructure.",
    tags: ["Next.js", "NestJS", "Analytics", "Subscriptions"],
    problem:
      "Model output is only one part of an AI writing product. The harder problem is making quality, limits, pricing, and next actions legible across a large surface area.",
    constraints: [
      "Keep a consistent experience across several independently deployed sites.",
      "Expose evaluation and subscription state without leaking operational complexity.",
      "Balance experimentation with stable, measurable user journeys.",
    ],
    decisions: [
      {
        title: "Evaluations became interface states",
        body: "Detection and rewriting results were translated into clear confidence, context, and recovery states instead of exposing raw model output.",
      },
      {
        title: "One platform, many front doors",
        body: "Shared services and analytics were paired with site-specific content and SEO, keeping each surface distinctive without duplicating the operating model.",
      },
      {
        title: "Billing is a product flow",
        body: "Plans, credits, retries, cancellation, and support were treated as one connected lifecycle rather than isolated backend features.",
      },
    ],
    takeaway:
      "A model becomes a product when users can understand its confidence, cost, limits, and path forward.",
  },
  {
    slug: "ai-companion-app",
    index: "02",
    eyebrow: "AI companion app",
    title: "Stories that remember",
    shortSummary: "An AI companion that can pick up a story where you left it.",
    previewDescription: "A chat companion recalls a detail from an earlier conversation and offers to continue the story.",
    summary:
      "A multilingual consumer product spanning Flutter, web, and service infrastructure. The work included persistent memory, recommendation, proactive messaging, community content, and mobile monetization.",
    tags: ["Flutter", "NestJS", "Memory", "In-app purchase"],
    problem:
      "Conversation products can feel fast in a demo and fragile after repeated use. The system needed to preserve context, character intent, and product state across sessions and clients.",
    constraints: [
      "Keep memory useful without allowing it to drift or grow without bounds.",
      "Support mobile and web behavior from the same service model.",
      "Maintain a coherent experience across several languages and content states.",
    ],
    decisions: [
      {
        title: "Context was designed as a system",
        body: "Conversation state, long-term memory, and character information were separated so each could evolve without making every prompt carry the full history.",
      },
      {
        title: "Cross-client behavior stayed explicit",
        body: "Flutter and web consumers shared service contracts while preserving platform-specific interaction patterns and lifecycle behavior.",
      },
      {
        title: "Recovery is part of the narrative",
        body: "Streaming, retries, moderation, and interruption states were designed to protect continuity instead of resetting the experience.",
      },
    ],
    takeaway:
      "Persistent AI products need memory architecture, not only longer prompts.",
  },
  {
    slug: "3d-generation",
    index: "03",
    eyebrow: "3D generation",
    title: "Ideas, given dimension",
    shortSummary: "A predictable path from image to model, even when generation takes time.",
    previewDescription: "A wireframe model appears in a viewer with a clear ready state and a GLB export control.",
    summary:
      "An image-to-3D product with generation queues, mesh processing, export pipelines, cloud assets, and credit accounting. The goal was to make a technical workflow feel direct and recoverable.",
    tags: ["Three.js", "Queues", "3D pipelines", "Cloud storage"],
    problem:
      "3D generation combines slow providers, large assets, partial failures, and several downstream processing steps. The interface had to make a long-running pipeline feel predictable.",
    constraints: [
      "Keep progress and failure information visible during long provider jobs.",
      "Support multiple download and post-processing formats without confusing the primary result.",
      "Recover credits and task state when providers or workers fail.",
    ],
    decisions: [
      {
        title: "The queue became visible",
        body: "Generation state, retries, and recoverability were modeled explicitly so the product could explain what was happening rather than showing an indefinite spinner.",
      },
      {
        title: "Export paths stayed separate",
        body: "Preview, mesh processing, and downloadable formats were separated so one slow or unsupported conversion would not block the primary result.",
      },
      {
        title: "Credits follow task state",
        body: "Consumption, failure, and refund behavior were tied to the generation lifecycle to keep billing understandable and recoverable.",
      },
    ],
    takeaway:
      "For generative tools, the quality of the waiting, recovery, and export experience matters as much as the model result.",
  },
];
