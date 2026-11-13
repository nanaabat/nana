/**
 * Archive for https://nanaabaturkson.com
 * Facts come from the personal-site brief and, for C-S, the Devpost submission.
 * Do not add specifications, collaborators, metrics, or commercial claims here.
 */

export type ArchiveCategory =
  | "software"
  | "robotics"
  | "electronics"
  | "games"
  | "architecture"
  | "research";

export type ArchiveLink = {
  href: string;
  label: string;
};

export type ArchiveSection = {
  heading: string;
  paragraphs: string[];
  points?: string[];
};

export type ArchiveProject = {
  slug: string;
  title: string;
  subtitle: string;
  year?: string;
  cardCategory: string;
  summary: string;
  categories: ArchiveCategory[];
  selected?: boolean;
  sections: ArchiveSection[];
  technologies?: string[];
  collaborators?: string[];
  media?: ArchiveLink[];
  links?: ArchiveLink[];
  related?: ArchiveLink[];
  cardLink?: ArchiveLink;
};

export type ArchiveArticle = {
  slug: string;
  title: string;
  year: string;
  category: "Technical writing";
  href: string;
  summary: string;
};

export type ArchiveRecognition = {
  year: string;
  title: string;
  note?: string;
  href?: string;
  label?: string;
};

export const ARCHIVE_FILTERS: { id: "all" | ArchiveCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "software", label: "Software" },
  { id: "robotics", label: "Robotics" },
  { id: "electronics", label: "Electronics" },
  { id: "games", label: "Games" },
  { id: "architecture", label: "Architecture" },
  { id: "research", label: "Research" },
];

const DRIVE: ArchiveLink = {
  href: "https://drive.google.com/drive/folders/1ef0JEhr07lYK58OQ4WFYl2Z9aCtvaaUA",
  label: "Unduesun archive",
};

const GSD_PRIZES: ArchiveLink = {
  href: "https://www.gsd.harvard.edu/2026/05/prizes-honors-2026/",
  label: "Harvard GSD prizes and honors, 2026",
};

export const nanaAbaTurkson: {
  name: string;
  description: string;
  thesis: string;
  disciplines: string;
  projects: ArchiveProject[];
  articles: ArchiveArticle[];
  research: { slug: string; title: string; question: string }[];
  presentations: {
    year: string;
    place: string;
    project: string;
    format: string;
    href?: string;
    label?: string;
  }[];
  recognition: ArchiveRecognition[];
  features: ArchiveLink[];
  about: {
    paragraphs: string[];
    education: { school: string; detail: string }[];
    interests: string[];
    closing: string;
  };
} = {
  name: "Nana Aba Aprewa Turkson",
  description:
    "I build things to understand how they work. Computer science, robotics, electronics, architecture, and everything in between.",
  thesis: "I build things to understand how they work.",
  disciplines: "Computer science, robotics, electronics, architecture, and everything in between.",
  projects: [
    {
      slug: "ooo",
      title: "OOO",
      subtitle: "Computational memory engine",
      year: "2026–Present",
      cardCategory: "Computational Memory Engine",
      summary: "Building a computational memory system for physical creation.",
      categories: ["software", "research"],
      selected: true,
      sections: [
        {
          heading: "What I was trying to build",
          paragraphs: [
            "OOO is a computational memory engine for physical creation. I started it in 2026, and it is still in progress.",
            "The aim is persistent computational memory for physical work: a record of how a spatial design changes, not only a folder of files.",
          ],
        },
        {
          heading: "Why",
          paragraphs: [
            "I began it after repeatedly running into limits in how design software keeps changes, versions, and the history of physical designs.",
            "Traditional file storage can preserve documents. It does not necessarily preserve how a spatial design evolved across applications.",
          ],
        },
        {
          heading: "How it is put together",
          paragraphs: [
            "The public description of the system is the stack below. This page does not include private source, customer data, or confidential architecture.",
          ],
          points: [
            "Rust",
            "Axum",
            "Append-only design history",
            "Content-addressed geometry storage",
            "Deterministic replay",
            "Cloud infrastructure",
          ],
        },
        {
          heading: "Related public products",
          paragraphs: [
            "Esi is the hosted platform for accessing and organizing design memory. Doud is the in-tool companion that connects physical design workflows to the memory engine.",
            "Those are separate public products. This page is the record of the engine. It is not the Esi site and it is not the Doud site.",
          ],
        },
        {
          heading: "Where it stands",
          paragraphs: [
            "The work is ongoing. I am not publishing results, metrics, or screenshots that are not part of this public description.",
          ],
        },
      ],
      technologies: [
        "Rust",
        "Axum",
        "Append-only design history",
        "Content-addressed geometry storage",
        "Deterministic replay",
        "Cloud infrastructure",
      ],
      links: [
        { href: "https://esixvv.com", label: "Esi" },
        { href: "https://wedoudin.com", label: "Doud" },
      ],
    },
    {
      slug: "findibot",
      title: "Findibot",
      subtitle: "Toward a multifunctional microbot for liver-targeted delivery and parasite tracking",
      year: "2021–2022",
      cardCategory: "Biomedical Soft Robotics",
      summary: "Investigating soft robotic mechanisms for liver-targeted delivery and parasite tracking.",
      categories: ["robotics", "research"],
      selected: true,
      sections: [
        {
          heading: "What I was trying to understand",
          paragraphs: [
            "Findibot began as an investigation into how small robotic systems might support liver-targeted delivery and parasite tracking.",
            "The research explored biomimetic movement, actuation, and the mechanical requirements of robotic systems that could navigate biological environments.",
          ],
        },
        {
          heading: "How I approached it",
          paragraphs: [
            "I investigated pneumatic bending mechanisms, motor-controlled actuation, soft materials, and fabrication techniques.",
            "The technical areas were soft robotics, pneumatic actuation, motor-controlled bending, biomimetic locomotion, mechanical prototyping, fabrication, simulation, and biomedical robotics research.",
          ],
        },
        {
          heading: "What I made",
          paragraphs: [
            "The physical work was macroscopic soft robotic actuator prototypes. That work included actuator design, fabrication, testing, and documenting movement.",
            "I did not fabricate a functioning microscopic biomedical robot. The research investigated that possibility. The prototypes I built were macroscopic.",
          ],
        },
        {
          heading: "What happened afterward",
          paragraphs: [
            "I presented the research at the 2021 IEEE RoboSoft Undergraduate Workshop, the 2022 Mount Holyoke Senior Symposium, and the 2022 Hampshire College Senior Final Project Presentation. The Hampshire presentation included actuator movement on video.",
          ],
        },
      ],
      media: [
        {
          href: "https://www.instagram.com/reel/CcgB40Mglfn/",
          label: "Actuator demonstration",
        },
        {
          href: "https://www.instagram.com/p/CdO8rbTJwIs/",
          label: "Hampshire College presentation",
        },
      ],
      links: [
        {
          href: "https://www.arshields.com/meet-the-insider-using-robotics-to-fight-malaria/",
          label: "Published feature on this robotics work",
        },
      ],
      cardLink: {
        href: "https://www.instagram.com/reel/CcgB40Mglfn/",
        label: "Actuator demonstration",
      },
    },
    {
      slug: "camera-design-build",
      title: "Camera Design & Build",
      subtitle: "Independent study",
      year: "2022",
      cardCategory: "Electronics / Embedded Systems",
      summary: "An independent study in designing and constructing a physical camera.",
      categories: ["electronics"],
      selected: true,
      sections: [
        {
          heading: "What I was trying to build",
          paragraphs: [
            "This was a 2022 independent study in designing and constructing a physical camera.",
            "The study brought together electronics, hardware assembly, programming, and physical prototyping.",
          ],
        },
        {
          heading: "Record",
          paragraphs: [
            "The build is documented in the post below. This page does not add component specifications or fabrication steps beyond that record.",
          ],
        },
      ],
      media: [
        {
          href: "https://www.instagram.com/p/CaIRLx3pP6r/",
          label: "Camera design and build",
        },
      ],
      cardLink: {
        href: "https://www.instagram.com/p/CaIRLx3pP6r/",
        label: "Build record",
      },
    },
    {
      slug: "unduesun",
      title: "Unduesun",
      subtitle: "Game development studio",
      year: "2022–2025",
      cardCategory: "Game Development Studio",
      summary:
        "A game company I founded to explore interactive experiences, storytelling, and game development.",
      categories: ["games"],
      selected: true,
      sections: [
        {
          heading: "What I started",
          paragraphs: [
            "I founded Unduesun in 2022 to explore game development, interactive storytelling, and digital experiences.",
            "We developed several game concepts and prototypes, including Chief, KorailKahini, and The Black Pan Pan. None of them are described here as commercial releases.",
          ],
        },
        {
          heading: "Chief",
          paragraphs: [
            "Chief was built and tested by the Unduesun team. It reached the testing stage.",
            "We tested it and did not find sufficient market demand to continue pursuing it commercially. It was not commercially released.",
            "That experience showed me the difference between building something technically interesting and building something people want.",
          ],
        },
        {
          heading: "KorailKahini and The Black Pan Pan",
          paragraphs: [
            "KorailKahini stayed in storyboarding and 3D game development, and was also presented in a Harvard studio class in Spring 2025.",
            "The Black Pan Pan stayed in 3D development and architectural prototyping: student-designed architectural models placed into a virtual site.",
            "Each of those has its own record, linked below. I do not have a separate Instagram post for either one.",
          ],
        },
      ],
      links: [DRIVE],
      related: [
        { href: "/work/korailkahini", label: "KorailKahini" },
        { href: "/work/the-black-pan-pan", label: "The Black Pan Pan" },
      ],
      cardLink: DRIVE,
    },
    {
      slug: "korailkahini",
      title: "KorailKahini",
      subtitle: "3D game and architectural storytelling",
      year: "2025",
      cardCategory: "3D Game / Architectural Storytelling",
      summary: "A 3D game and storytelling project presented in a Harvard architecture studio.",
      categories: ["games", "architecture"],
      selected: true,
      sections: [
        {
          heading: "What I was trying to build",
          paragraphs: [
            "KorailKahini explored storytelling through 3D game environments. The stage of the work was storyboarding and 3D game development.",
          ],
        },
        {
          heading: "Where it was shown",
          paragraphs: [
            "The project was also presented in a Harvard studio class in Spring 2025, at the Harvard Graduate School of Design.",
          ],
        },
        {
          heading: "Where it sits",
          paragraphs: [
            "It is part of Unduesun. It was not commercially released. I do not have an Instagram record for it. The company archive is the folder below.",
          ],
        },
      ],
      links: [DRIVE],
      related: [{ href: "/work/unduesun", label: "Unduesun" }],
      cardLink: DRIVE,
    },
    {
      slug: "the-black-pan-pan",
      title: "The Black Pan Pan",
      subtitle: "Architecture and game prototyping",
      cardCategory: "Architecture / Game Prototyping",
      summary:
        "Exploring how student-designed architectural models can become interactive environments for prototyping.",
      categories: ["games", "architecture"],
      selected: true,
      sections: [
        {
          heading: "What I was trying to build",
          paragraphs: [
            "The Black Pan Pan explored game environments as a place for architectural experimentation. The stage of the work was 3D development and architectural prototyping.",
          ],
        },
        {
          heading: "How I approached it",
          paragraphs: [
            "In an independent studio class, the project investigated how architectural models designed by students could be placed into a virtual site for prototyping and testing.",
            "The goal was to explore the relationship between architectural design and interactive environments.",
          ],
        },
        {
          heading: "Where it sits",
          paragraphs: [
            "It is part of Unduesun. It was not commercially released. I do not have an Instagram record for it. The company archive is the folder below.",
          ],
        },
      ],
      links: [DRIVE],
      related: [{ href: "/work/unduesun", label: "Unduesun" }],
      cardLink: DRIVE,
    },
    {
      slug: "form-farms",
      title: "Form Farms",
      subtitle: "Architecture as agricultural infrastructure",
      year: "2025–2026",
      cardCategory: "Architecture / Agricultural Systems",
      summary: "Investigating how buildings can become productive infrastructure for agricultural communities.",
      categories: ["architecture", "research"],
      selected: true,
      sections: [
        {
          heading: "What I was investigating",
          paragraphs: [
            "Form Farms investigates how architecture can support agricultural production rather than remain separate from it.",
            "The project explores buildings that provide spaces for living while also supporting drying, processing, storage, water collection, energy generation, and other productive activities.",
          ],
        },
        {
          heading: "Where",
          paragraphs: ["Bomfa, Ghana. The work is from 2025 to 2026."],
        },
        {
          heading: "Areas the project explores",
          paragraphs: [
            "These are areas of the investigation. This page does not present them as a finished construction, and I do not have drawings to show here.",
          ],
          points: [
            "Modular architecture",
            "Agricultural infrastructure",
            "Material experimentation",
            "Water systems",
            "Energy systems",
            "Environmental design",
            "Building assemblies",
          ],
        },
      ],
    },
    {
      slug: "aprewa-turkson",
      title: "Aprewa Turkson",
      subtitle: "Autonomous living environments",
      year: "2026–Present",
      cardCategory: "Autonomous Environments",
      summary: "Exploring buildings and physical environments that can sense, learn, and adapt.",
      categories: ["architecture", "research"],
      selected: true,
      sections: [
        {
          heading: "What this work is",
          paragraphs: [
            "Aprewa Turkson explores autonomous living environments: buildings and physical systems that can respond to people and their surroundings. It started in 2026 and is ongoing.",
          ],
        },
        {
          heading: "Research, prototypes, and long-term concepts",
          paragraphs: [
            "The list below is what the work is investigating. These are research directions and long-term concepts. This page does not present them as completed buildings or as finished prototypes.",
          ],
          points: [
            "Autonomous homes",
            "Responsive environments",
            "Embedded intelligence",
            "Environmental sensing",
            "Energy systems",
            "Adaptive architecture",
          ],
        },
      ],
    },
    {
      slug: "tennis-minton",
      title: "Tennis Minton",
      subtitle: "Augmented reality game",
      year: "2022",
      cardCategory: "Augmented Reality / Game Development",
      summary: "An augmented reality game made for the Snap AR Lensathon.",
      categories: ["games"],
      sections: [
        {
          heading: "What I was trying to build",
          paragraphs: [
            "Tennis Minton is an augmented reality game developed for the Snap AR Lensathon in 2022.",
            "The project explored interactive gameplay, 3D environments, physics, and shared experiences using Snapchat Lens Studio.",
          ],
        },
        {
          heading: "Methods",
          paragraphs: ["The tools I used are listed below."],
          points: ["Snapchat Lens Studio", "JavaScript", "Blender", "Adobe Illustrator"],
        },
      ],
      technologies: ["Snapchat Lens Studio", "JavaScript", "Blender", "Adobe Illustrator"],
      media: [
        {
          href: "https://www.instagram.com/reel/CiLFbWEAe26/",
          label: "AR game demonstration",
        },
      ],
      links: [
        {
          href: "https://devpost.com/software/tennis-minton",
          label: "Devpost",
        },
      ],
      cardLink: {
        href: "https://devpost.com/software/tennis-minton",
        label: "Devpost",
      },
    },
    {
      slug: "c-s",
      title: "C-S",
      subtitle: "HackHolyoke",
      year: "2017",
      cardCategory: "Electronics",
      summary:
        "In a world as vibrant as ours, there are people who cannot experience these views, here lies C-S, a glove that sees.",
      categories: ["electronics"],
      sections: [
        {
          heading: "What the submission says",
          paragraphs: [
            "C-S was submitted to HackHolyoke. The Devpost description reads: In a world as vibrant as ours, there are people who cannot experience these views, here lies C-S, a glove that sees.",
            "The submission lists Arduino as what it was built with.",
            "It received third-place recognition. The Devpost page states the competition, the description, the technology, and the collaborators. This record stays with those facts.",
          ],
        },
      ],
      technologies: ["Arduino"],
      collaborators: ["N. A. Turkson", "Kiana Bauer", "amaneel101", "Deanna Thomas"],
      links: [{ href: "https://devpost.com/software/c-s", label: "Devpost" }],
      cardLink: { href: "https://devpost.com/software/c-s", label: "Devpost" },
    },
    {
      slug: "revive-farms",
      title: "Revive Farms",
      subtitle: "Hospitality as rural infrastructure",
      year: "2026",
      cardCategory: "Architecture / Hospitality / Agricultural Systems",
      summary:
        "Exploring hospitality as infrastructure for rural agricultural communities.",
      categories: ["architecture"],
      sections: [
        {
          heading: "What I was investigating",
          paragraphs: [
            "Revive Farms explores hospitality as infrastructure for rural agricultural communities.",
            "The project investigates how farm stays, agricultural production, local employment, and visitor experiences can support one another.",
            "I do not have drawings to show on this page.",
          ],
        },
        {
          heading: "Recognition",
          paragraphs: [
            "Harvard Graduate School of Design, Plimpton-Poorvu Design Prize, Third Place, 2026.",
          ],
        },
      ],
      links: [GSD_PRIZES],
      cardLink: GSD_PRIZES,
    },
  ],
  articles: [
    {
      slug: "local-vs-global-differential-privacy",
      title: "Local vs. Global Differential Privacy",
      year: "2019",
      category: "Technical writing",
      href: "https://medium.com/@nanaabat/local-vs-global-differential-privacy-1edd696755fb",
      summary: "A technical article from 2019. It is not an academic paper.",
    },
  ],
  research: [
    {
      slug: "findibot",
      title: "Findibot",
      question: "How might small robotic systems support liver-targeted delivery and parasite tracking?",
    },
    {
      slug: "ooo",
      title: "Computational Memory for Physical Creation",
      question: "How can physical work keep a persistent history of how a spatial design evolved?",
    },
    {
      slug: "form-farms",
      title: "Architecture as Productive Infrastructure",
      question: "How can a building support agricultural production instead of sitting apart from it?",
    },
    {
      slug: "aprewa-turkson",
      title: "Autonomous Living Environments",
      question: "How can a living environment respond to people and its surroundings?",
    },
  ],
  presentations: [
    {
      year: "2021",
      place: "IEEE RoboSoft Undergraduate Workshop",
      project: "Findibot",
      format: "Presentation",
    },
    {
      year: "2022",
      place: "Mount Holyoke College Senior Symposium",
      project: "Findibot",
      format: "Presentation",
      href: "https://www.mtholyoke.edu/news/news-stories/senior-symposium-showcases-student-scholarship",
      label: "Mount Holyoke senior symposium",
    },
    {
      year: "2022",
      place: "Hampshire College Senior Final Project Presentation",
      project: "Findibot",
      format: "Presentation, with actuator movement on video",
      href: "https://www.instagram.com/p/CdO8rbTJwIs/",
      label: "Presentation record",
    },
    {
      year: "2025",
      place: "Harvard Graduate School of Design Studio",
      project: "KorailKahini",
      format: "Studio presentation, Spring 2025",
    },
  ],
  recognition: [
    {
      year: "2026",
      title: "Harvard GSD Plimpton-Poorvu Design Prize, Third Place",
      note: "Revive Farms.",
      href: GSD_PRIZES.href,
      label: GSD_PRIZES.label,
    },
    {
      year: "2025",
      title: "FHLBank Boston Affordable Housing Development Competition, Third Place",
      note: "Eva Mondon Commons proposal. Multidisciplinary team co-led with Bela Walters.",
      href: "https://www.fhlbboston.com/proposal-to-transform-boston-high-school-into-affordable-senior-housing-wins-2025-housing-competition/",
      label: "FHLBank Boston",
    },
    {
      year: "2021",
      title: "Adobe Research Women in Technology Scholarship",
      href: "https://blog.adobe.com/en/publish/2021/03/08/adobe-research-women-in-tech-scholarship-winners",
      label: "Adobe Research scholarship",
    },
    { year: "2020", title: "Facebook Above & Beyond Computer Science Fellowship" },
    { year: "2020", title: "AnitaB.org Scholar" },
    { year: "2019", title: "Google Generation Scholarship" },
    { year: "2021", title: "Microsoft Game Idea Challenge, Winner" },
  ],
  features: [
    {
      href: "https://www.arshields.com/meet-the-insider-using-robotics-to-fight-malaria/",
      label: "Robotics and biomedical research",
    },
    {
      href: "https://blog.adobe.com/en/publish/2021/03/08/adobe-research-women-in-tech-scholarship-winners",
      label: "Adobe Research scholarship",
    },
    GSD_PRIZES,
    {
      href: "https://www.fhlbboston.com/proposal-to-transform-boston-high-school-into-affordable-senior-housing-wins-2025-housing-competition/",
      label: "Affordable housing competition",
    },
    {
      href: "https://www.mtholyoke.edu/news/news-stories/senior-symposium-showcases-student-scholarship",
      label: "Mount Holyoke senior symposium",
    },
    { href: "https://github.com/nanaabat", label: "GitHub" },
  ],
  about: {
    paragraphs: [
      "I'm Nana Aba Aprewa Turkson.",
      "I like understanding how things work, especially things I don't yet know how to build.",
      "My curiosity has taken me through computer science, electronics, robotics, game development, architecture, and software engineering.",
      "I've built soft robotic actuators, experimented with embedded electronics, developed games, designed buildings, and written software systems.",
      "Some projects began with a research question. Others started because something I wanted to make didn't exist, or because the tools available weren't good enough.",
      "I studied computer science at Mount Holyoke College and architecture at Harvard University's Graduate School of Design.",
      "My education gave me different ways to approach problems, but most of what I've learned has come from trying to build things.",
      "I enjoy the process of figuring out how something works, taking it apart, testing ideas, making mistakes, and trying again.",
      "Today, I'm building computational systems and exploring how intelligence can interact with the physical world.",
      "I'm interested in what happens when software, engineering, and design stop being separate disciplines.",
    ],
    education: [
      { school: "Harvard University", detail: "Graduate School of Design, Master of Architecture, 2026" },
      { school: "Mount Holyoke College", detail: "Bachelor of Arts, Computer Science" },
    ],
    interests: [
      "Robotics",
      "Physical Computing",
      "Artificial Intelligence",
      "Software Systems",
      "Embedded Electronics",
      "Computational Design",
      "Architecture",
      "Game Development",
      "Autonomous Systems",
    ],
    closing: "I want to build things that haven't existed before.",
  },
};

export function projectBySlug(slug: string): ArchiveProject | undefined {
  return nanaAbaTurkson.projects.find((project) => project.slug === slug);
}

export function articleBySlug(slug: string): ArchiveArticle | undefined {
  return nanaAbaTurkson.articles.find((article) => article.slug === slug);
}

export function selectedProjects(): ArchiveProject[] {
  return nanaAbaTurkson.projects.filter((project) => project.selected);
}

export function selectedMark(project: ArchiveProject): string | undefined {
  if (!project.selected) return undefined;
  const index = selectedProjects().findIndex((item) => item.slug === project.slug);
  if (index < 0) return undefined;
  return String(index + 1).padStart(2, "0");
}
