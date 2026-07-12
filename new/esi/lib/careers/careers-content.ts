export const CAREERS_CONTACT = {
  displayName: "Esi",
} as const;

export const careersHero = {
  line: "Design should not be something you lose, then restart from zero.",
  headline:
    "We are building collaboration across design so memory stays, teams stay in sync, and design gets closer to everyone.",
  body: "The tools we use should not be the problem we are frustrated with. Losing a design, hunting folders, or starting over drains the energy that belongs in the work. That energy deserves to go into the designs, so we can obsess over our dreams over and over again, without fear that the line disappears.",
  closing:
    "Esi is committed to making design accessible for all: durable timelines, easy collaboration, and a community that takes the first step with us. If you love creating and cannot imagine existing without making what is in our minds come to life from digital to physical, we want to meet you.",
  invite: "If this sounds exciting, we'd love to hear from you.",
  visualCaption: "Studio · timeline · disk + web",
} as const;

export const FOUNDER_STORY_HREF = "/careers/founder-story" as const;

export const careersFounderStory = {
  title: "Founder story",
  href: FOUNDER_STORY_HREF,
  /** Careers index teaser (after open roles). */
  teaser: {
    line: "Design should be easier.",
    body: "Bringing an idea into the world should not feel like fighting the software at every step. That frustration is why ESI exists.",
    invite: "Read how it started.",
    cta: "Founder story",
    visualCaption: "Founder · imagination → form",
  },
  /** Quotes shown inside the careers teaser card. */
  careersQuotes: [
    "Design should be easier.",
    "I was learning how much friction exists between imagination and form.",
    "I want to be challenged by the quality of what I am making, not by the tools I need to make it.",
    "Because ESI has got you.",
  ],
  /** Quote shown on the enterprise hero card (different beat). */
  enterpriseQuote:
    "When you need to collaborate across tools and platforms, we make that easier.",
  paragraphs: [
    "Design should be easier.",
    "Bringing an idea into the world should not feel like fighting the software at every step.",
    "That frustration has followed me for years.",
    "After I lost my brother, I felt a deep need to contribute to a field that, at the time, still had no cure for the disease that took him from me. So almost every summer in college, and any free time I could find during the semester, I poured myself into robotics. Soft robotics.",
    "At first, I was scared. Biology was never my strongest subject, yet suddenly I was studying the disease, reading research papers, and trying to apply biology to build a soft robotic actuator I could test.",
    "In my mind, maybe one day it could work inside the body, almost like a white blood cell.",
    "I thought biology would be the hardest part.",
    "But then I realized the idea in my head still had to become a physical thing. I had to design the actuator. I had to figure out its form. I had to create the mold. I had to learn how to 3D-print it. And to do that, I had to learn SolidWorks from scratch.",
    "That was the first time I felt the gap so clearly.",
    "The science was difficult, yes. But the process of turning the idea into something I could actually test was just as hard. Every small change required another fight with the software. Every adjustment felt slower than it needed to be. I was not just learning biology anymore. I was learning how much friction exists between imagination and form.",
    "I am still proud of that first proof of concept.",
    "But I also remember how frustrating it was to get there.",
    "Later, I ran into that same feeling again.",
    "This time, it was another engineering project, more of a passion project. I wanted to design a camera. The idea felt simple at first: a camera box, a form, an object I could hold and build.",
    "But once again, the idea was not enough.",
    "To make it real, I needed to design the box. To design the box, I needed software. I searched the internet and found SketchUp, because it was the closest thing I could access and understand at the time.",
    "And there it was again.",
    "The idea was clear in my head. The tool made it hard to reach.",
    "That second encounter made the frustration impossible to ignore. It was not just one project. It was not just SolidWorks. It was not just biology or robotics. It was the whole process of design itself.",
    "Somewhere along the way, I realized this industry needed a lot of work. So I chose to study design and commit to the craft. But the deeper I got into design, the more intense my frustration with the tools became.",
    "I love design. I want to be challenged by the quality of what I am making, not by the tools I need to make it.",
    "That is why ESI exists.",
    "The process of design is a great high. It is joyful, intense, and alive. ESI exists to protect that feeling. When you are deep in the work and your software crashes, we want recovery to be close. When you need an earlier version, we want it on the timeline. When you need to collaborate across tools and platforms, we make that easier.",
    "The end goal is simple: to help people bring their imagination to life faster, with less friction, and with more joy.",
    "Not just a little faster.",
    "As fast as the idea deserves.",
    "Because ESI has got you.",
  ],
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
      "Our mission is to give every design file a memory, so people spend less time restarting from zero. Esi is a time machine for creative work: vaults, timeline commits, branch and merge, and a web studio where designers collaborate across design without fighting their tools. Making that memory accessible for everyone starts here.",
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
      "Designers live on disk. Esi Desk pairs a Windows desktop app with the cloud vault so every local save can land on the timeline, even offline.",
    aboutRole:
      "You will build and ship Esi Desk: auto-update, vault pairing codes, commit HUD, and the bridge between linked folders and cloud timeline. This role is for someone who loves native-feeling tools and cares about Windows release quality.",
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
