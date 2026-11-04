export const CAREERS_CONTACT = {
  displayName: "Esi",
} as const;

export const careersHero = {
  line: "Design should not be something you lose, then restart from zero.",
  headline:
    "We are building collaboration across design so memory stays, teams stay in sync, and design gets closer to everyone.",
  body: "The tools we use should not be the problem we are frustrated with. Losing a design, hunting folders, or starting over drains the energy that belongs in the work. That energy deserves to go into the designs, so we can obsess over our dreams over and over again, without fear that the line disappears.",
  closing:
    "Esi aims to make design memory easier to reach: durable timelines, easy collaboration, and a community that takes the first step with us. If you love creating and cannot imagine existing without making what is in our minds come to life from digital to physical, we want to meet you.",
  invite: "If this sounds exciting, we'd love to hear from you.",
  visualCaption: "Studio · timeline · disk + web",
} as const;

/** Canonical About / founder story URL (homepage About links here). */
export const FOUNDER_STORY_HREF = "/about" as const;

/** Name line on the founder story and careers quote card. */
export const FOUNDER_NAME_LINE = "Founder, T" as const;

/** Credentials under the founder story title and on quote cards. */
export const FOUNDER_CREDENTIALS =
  "M.Arch. Harvard GSD '26, Computer Science, Mount Holyoke '22" as const;

export type FounderStoryBlock =
  | { kind: "lead"; text: string }
  | { kind: "body"; text: string }
  | { kind: "pull"; text: string }
  | { kind: "section"; title: string; lede?: string };

export const careersFounderStory = {
  pageKicker: "Founder story",
  title: "Why ESI Exists",
  href: FOUNDER_STORY_HREF,
  /** Careers index teaser (after open roles). */
  teaser: {
    line: "Designing and engineering physical things should be easier.",
    body: "The hardest part of creating something should be the idea itself, not the software we use to bring it to life.",
    invite: "Read how it started.",
    cta: "Founder story",
    visualCaption: "Founder · imagination → form",
  },
  /** Quotes shown inside the careers teaser card. */
  careersQuotes: [
    "Designing and engineering physical things should be easier.",
    "So I built OOO.",
    "I want to be challenged by the quality of what I am making, not by the tools I need to make it.",
    "As fast as the idea deserves.",
  ],
  /** Quote shown on the enterprise hero card (different beat). */
  enterpriseQuote:
    "When you need to collaborate across tools and platforms, we make that easier.",
  blocks: [
    {
      kind: "lead",
      text: "Designing and engineering physical things should be easier.",
    },
    {
      kind: "lead",
      text: "I believe the hardest part of creating something should be the idea itself, not the software we use to bring it to life.",
    },
    {
      kind: "body",
      text: "I've spent years moving between computer science, engineering, robotics, and architecture, and one frustration has followed me everywhere: our tools make creating physical things harder than they need to be.",
    },
    {
      kind: "body",
      text: "I first experienced this while building a soft robotic actuator after losing my younger brother to malaria. I wanted to contribute to biomedical research, but turning my idea into something I could test meant learning CAD, designing molds, and figuring out fabrication workflows from scratch.",
    },
    {
      kind: "pull",
      text: "I thought the science would be the hardest part. Instead, I discovered how much time and energy went into simply navigating the tools.",
    },
    {
      kind: "body",
      text: "The same thing happened when I tried building a camera. Different project, different software, same frustration.",
    },
    {
      kind: "body",
      text: "In 2022, I decided to study architecture to understand design more deeply. I wanted to experience how people create, collaborate, and turn ideas into physical things.",
    },
    {
      kind: "body",
      text: "Four years of studios, competitions, and collaborative projects made the problem impossible to ignore.",
    },
    {
      kind: "body",
      text: "Software crashes erased hours of work. Design histories disappeared into duplicate files. Teammates rendered outdated versions. Moving between applications meant losing the decisions and iterations that brought us there.",
    },
    {
      kind: "pull",
      text: "During one competition, I finally got tired of it.",
    },
    { kind: "pull", text: "So I built OOO." },
    {
      kind: "section",
      title: "OOO",
      lede: "Design history that stays with the work",
    },
    {
      kind: "body",
      text: "I wanted my work to be remembered. I wanted to return to any point in a design's history, make a change, and keep building without searching through dozens of files or starting over.",
    },
    {
      kind: "body",
      text: "OOO is persistent computational memory for design and engineering. It preserves how a design evolves, making its history accessible and reconstructable across tools. Doud, our first product, brings that memory into the software designers and engineers already use.",
    },
    {
      kind: "body",
      text: "As AI agents become part of how we design, that memory becomes even more important. Whether a human or an AI is doing the work, the history of what has been created should always be available.",
    },
    {
      kind: "section",
      title: "ESI",
      lede: "Easier, faster, more joyful physical creation",
    },
    {
      kind: "body",
      text: "But ESI's ambition goes beyond memory.",
    },
    {
      kind: "body",
      text: "I love designing and engineering things. I love the challenge of taking something that exists only in my imagination and making it real.",
    },
    {
      kind: "pull",
      text: "I want to be challenged by the quality of what I'm making, not by the tools I need to make it.",
    },
    { kind: "pull", text: "That is why ESI exists." },
    {
      kind: "body",
      text: "To make design and engineering easier, faster, and more joyful.",
    },
    {
      kind: "body",
      text: "To let people spend less time fighting software and more time creating.",
    },
    { kind: "pull", text: "As fast as the idea deserves." },
  ] satisfies readonly FounderStoryBlock[],
} as const;

export type CareersTeam = "Engineering" | "Design";

export type CareersLocation = "Remote" | "Boston" | "San Francisco";

export type CareersRole = {
  slug: string;
  title: string;
  team: CareersTeam;
  employmentType: "Full-time";
  locations: CareersLocation[];
  mission: string;
  aboutRole: string;
  responsibilities: { heading?: string; items: string[] }[];
  qualifications: string[];
};

export const careersTeams: readonly (CareersTeam | "All teams")[] = [
  "All teams",
  "Engineering",
  "Design",
] as const;

export const careersLocations: readonly (CareersLocation | "All locations")[] = [
  "All locations",
  "Remote",
  "Boston",
  "San Francisco",
] as const;

export const careersRoles: CareersRole[] = [
  {
    slug: "software-engineer-studio-memory",
    title: "Software Engineer, Studio Memory",
    team: "Engineering",
    employmentType: "Full-time",
    locations: ["Remote", "Boston"],
    mission:
      "Our mission is to give design files a memory, so people spend less time restarting from zero. Esi is a time machine for creative work: vaults, timeline commits, branch and merge, and a web studio where designers collaborate across design without fighting their tools. Making that memory easier to reach starts here.",
    aboutRole:
      "You will own the heart of Esi: the web studio, the data layer, and the versioning engine that turns saves into moments and moments into branches. We are a small, talent-dense team that ships quickly and cares deeply about memory that designers can trust, and a community that takes the first step toward design for all.",
    responsibilities: [
      {
        heading: "Studio & memory",
        items: [
          "Build and extend vault, state, staging, and merge flows that power Studio and Chronicle.",
          "Design schemas and access rules that keep private studio work safe while public portfolios stay crisp.",
          "Ship product-facing flows: compare versions, restore checkpoints, and collaborative review.",
        ],
      },
      {
        heading: "Product quality",
        items: [
          "Work across the web app, APIs, and background jobs with clear ownership.",
          "Tune performance for large vaults and long timelines.",
          "Partner with design on the time-machine cockpit so scrolling history feels inevitable, not technical.",
        ],
      },
    ],
    qualifications: [
      "Strong TypeScript and experience shipping production web apps.",
      "Comfort with SQL, auth, and file-heavy product surfaces.",
      "You have opinions about version memory UX and want tools to disappear behind the work.",
    ],
  },
  {
    slug: "software-engineer-desktop",
    title: "Software Engineer, Desktop",
    team: "Engineering",
    employmentType: "Full-time",
    locations: ["Remote"],
    mission:
      "Designers live on disk. Desk pairs a Windows desktop app with the cloud vault so every local save can land on the timeline, even offline.",
    aboutRole:
      "You will build and ship Desk: auto-update, vault pairing codes, commit HUD, and the bridge between linked folders and cloud timeline. This role is for someone who loves native-feeling tools and cares about Windows release quality.",
    responsibilities: [
      {
        items: [
          "Own the desktop app architecture, IPC, and tray workflows.",
          "Build reliable pairing between tryesi.com accounts and local vault folders.",
          "Ship signed Windows installers, dual-arch releases, and safe auto-update channels.",
          "Handle offline commits and conflict-safe sync when designers reconnect.",
        ],
      },
    ],
    qualifications: [
      "Experience with Electron or similar desktop runtimes on Windows.",
      "Comfort with release engineering: code signing, installers, and crash reporting.",
      "Interest in creative tools and file-system-adjacent product work.",
    ],
  },
  {
    slug: "software-engineer-creative-tools",
    title: "Software Engineer, Creative Tools",
    team: "Engineering",
    employmentType: "Full-time",
    locations: ["Remote", "Boston"],
    mission:
      "Echo connects Rhino to Esi so every save in the viewport becomes a timeline commit. Creative software should feed the vault, not fight it.",
    aboutRole:
      "You will extend Echo for Rhino: save hooks, installer scripts, and the handoff between Rhino 7/8 and Esi vaults. You are comfortable close to the metal in creative software and want versioning to stay out of the way while designers work.",
    responsibilities: [
      {
        items: [
          "Develop and maintain the Rhino connector and Windows installer flow.",
          "Capture meaningful commits on save without disrupting your creative flow.",
          "Support multiple Rhino versions and document setup for studios.",
          "Collaborate with platform engineers on session auth and vault linking.",
        ],
      },
    ],
    qualifications: [
      "C# and experience with RhinoCommon or similar CAD SDKs.",
      "Familiarity with Windows packaging and creative-tool distribution.",
      "Bonus: exposure to architecture, industrial design, or fabrication workflows.",
    ],
  },
  {
    slug: "software-engineer-visual-memory",
    title: "Software Engineer, Visual Memory",
    team: "Engineering",
    employmentType: "Full-time",
    locations: ["Remote"],
    mission:
      "Comparing two versions of a design should be visual, fast, and trustworthy. Our preview workers turn meshes, PDFs, and CAD exports into thumbnails designers can scan on the timeline.",
    aboutRole:
      "You will own headless rendering: Blender and ImageMagick workers, job queues, and the compare previews that make branch decisions obvious. Visual memory is how designers recognize what changed without opening every file.",
    responsibilities: [
      {
        items: [
          "Build and operate preview generation for 3DM, OBJ, PDF, and mesh assets.",
          "Optimize worker cost, latency, and failure recovery at studio scale.",
          "Integrate previews into Studio compare and Chronicle surfaces.",
          "Harden sandboxing and resource limits for untrusted uploads.",
        ],
      },
    ],
    qualifications: [
      "Experience with headless 3D tooling (Blender, ImageMagick, or similar).",
      "Comfort running background workers and debugging render pipelines.",
      "Interest in CAD/creative file formats and visual diff UX.",
    ],
  },
  {
    slug: "design-engineer",
    title: "Design Engineer",
    team: "Design",
    employmentType: "Full-time",
    locations: ["Remote", "Boston", "San Francisco"],
    mission:
      "Esi should feel like a time machine the first time you scroll the timeline. We obsess over motion, typography, and the physical-digital story on the landing and in Studio.",
    aboutRole:
      "You sit at the intersection of design and code: Studio UI, marketing scroll stories, and the tactile rhythm of moving through design history. You prototype in code, ship polished UI, and keep the brand monochrome and precise.",
    responsibilities: [
      {
        items: [
          "Own Studio and marketing UI patterns in React, CSS, and motion.",
          "Prototype timeline interactions and ship them with engineering partners.",
          "Extend the design system: tokens, components, and responsive behavior.",
          "Shape landing narratives that explain vault, disk, and web without jargon.",
        ],
      },
    ],
    qualifications: [
      "Portfolio showing product UI you built or co-built in code.",
      "Strong CSS, React, and interaction design instincts.",
      "Care for creative tools and designers who live in files, not tickets.",
    ],
  },
  {
    slug: "software-engineer-memory-systems",
    title: "Software Engineer, Memory Systems",
    team: "Engineering",
    employmentType: "Full-time",
    locations: ["Remote"],
    mission:
      "Every commit is content-addressed, deduplicated, and durable. We are building memory infrastructure: the layer that keeps design history fast, faithful, and available from solo sketches to studio archives.",
    aboutRole:
      "You will build and run the memory layer behind Esi: content-addressed storage, core services, database migrations, and the reliability work that keeps tryesi.com trustworthy. You care about systems that keep design history durable and recoverable.",
    responsibilities: [
      {
        items: [
          "Operate core memory services, storage backends, and preview worker fleets.",
          "Own database migrations, backup strategy, and environment parity across test and production.",
          "Improve release pipelines, smoke checks, and incident response.",
          "Partner on security reviews for auth, webhooks, and file ingestion.",
        ],
      },
    ],
    qualifications: [
      "Experience with distributed systems, Postgres, and object storage at product scale.",
      "Comfort with CI/CD and pragmatic on-call habits.",
      "Interest in content-addressed storage and creative-workload traffic patterns.",
    ],
  },
];
