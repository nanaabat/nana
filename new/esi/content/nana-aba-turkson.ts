/**
 * Copy for https://nanaabaturkson.com
 * One scrolling page. Edit these arrays; the layout stays the same.
 */

export const NANA_PAGE_TITLE = "Nana Aba Aprewa Turkson";

export const NANA_PAGE_DESCRIPTION =
  "Nana Aba Turkson is a programmer, engineer, and designer developing computational memory systems and experience engines for autonomous homes.";

export const NANA_ROLE = "Programmer · Engineer · Designer";

export type SiteLink = {
  label: string;
  href: string;
};

export const nanaContacts: SiteLink[] = [
  { label: "GitHub", href: "https://github.com/nanaabat" },
  { label: "Email", href: "mailto:turkson.nanaabaa@gmail.com" },
];

export const nanaAbout: string[] = [
  "I'm Nana Aba Turkson, a programmer, engineer, and designer interested in building software and physical systems.",
  "I studied computer science at Mount Holyoke College and architecture at Harvard University's Graduate School of Design. My work spans computer systems, robotics, artificial intelligence, electronics, game development, and architecture.",
  "I'm currently developing computational memory systems for physical creation and experience engines that power autonomous homes.",
];

export type ResearchWork = {
  title: string;
  paragraphs: string[];
  links: SiteLink[];
};

export const nanaResearch: ResearchWork[] = [
  {
    title: "OOO — Computational Memory for Physical Creation",
    paragraphs: [
      "I built OOO to help designers and engineers remember how their work changes over time. It records changes to 3D designs so people can return to earlier versions without losing their progress. I built the core system in Rust.",
    ],
    links: [{ label: "Esi", href: "https://tryesi.com" }],
  },
  {
    title: "Findibot — Soft Robotics for Malaria Research",
    paragraphs: [
      "I explored how small robots could help deliver treatments and track parasites inside the human body. To study how these robots might move, I designed, built, and tested larger soft robotic actuators that bend and move using air pressure and motors.",
      "I presented this research at the IEEE RoboSoft Undergraduate Workshop (2021), Mount Holyoke College Senior Symposium (2022), and Hampshire College (2022). The work was also featured in a Microsoft Windows Insider story.",
    ],
    links: [
      {
        label: "Featured by Microsoft",
        href: "https://www.arshields.com/meet-the-insider-using-robotics-to-fight-malaria/",
      },
      { label: "Robot demonstration", href: "https://www.instagram.com/reel/CcgB40Mglfn/" },
      { label: "Research presentation", href: "https://www.instagram.com/p/CdO8rbTJwIs/" },
    ],
  },
  {
    title: "Operating Systems — CPU Scheduling",
    paragraphs: [
      "I wrote programs in C to explore how computers decide which tasks run first and how long each task gets to use the processor. I tested scheduling methods using task arrival times, priorities, and execution times.",
    ],
    links: [
      { label: "Source code", href: "https://github.com/nanaabat/mlfq" },
      {
        label: "Research notes",
        href: "https://docs.google.com/document/d/15Twp9rnfJy8vX5Xm2xryoyKQ1iPEHgWkAlOmAF14wIs/edit",
      },
      {
        label: "Additional research",
        href: "https://drive.google.com/drive/u/0/folders/1gcbVBVxsO08qHLTAdA996lk5GkwrHH2O",
      },
    ],
  },
  {
    title: "Camera Design & Build",
    paragraphs: [
      "I built a camera to learn how electronic components and software work together to capture images. The project involved assembling and testing physical hardware.",
    ],
    links: [{ label: "Project documentation", href: "https://www.instagram.com/p/CaIRLx3pP6r/" }],
  },
  {
    title: "Hardware Sensor Project",
    paragraphs: [
      "I led a team project involving electronic sensors. I was responsible for the hardware and helped connect the physical components to the software.",
    ],
    links: [{ label: "GitHub", href: "https://github.com/mhc-cs/group-project-gnn" }],
  },
  {
    title: "Form Farms — Architecture That Supports Farming",
    paragraphs: [
      "I designed a modular home that does more than provide shelter. Its spaces help families grow, dry, store, and process crops while supporting everyday living. I also explored how agricultural materials could be used to construct the home.",
    ],
    links: [],
  },
];

export type NamedProject = {
  name: string;
  sentence: string;
  href?: string;
};

export const nanaOtherProjects: NamedProject[] = [
  {
    name: "Asteroids",
    href: "https://github.com/CS225-MHC/asteroids-team-laika",
    sentence: "Worked with a team to build a computer game based on the classic Asteroids game.",
  },
  {
    name: "Tennis Minton",
    href: "https://devpost.com/software/tennis-minton",
    sentence: "Built a multiplayer augmented-reality tennis game using Snapchat.",
  },
  {
    name: "C-S",
    href: "https://devpost.com/software/c-s",
    sentence: "Developed a game project that received third place at HackHolyoke.",
  },
  {
    name: "Chief",
    sentence: "Worked with a team to develop and test a game.",
  },
  {
    name: "KorailKahini",
    sentence: "Developed a 3D game using storytelling and architectural design.",
  },
  {
    name: "The Black Pan Pan",
    sentence: "Built a game experiment that places architectural models inside a virtual world.",
  },
  {
    name: "Robotic Arm Control",
    href: "https://github.com/nanaabat/robotic-arm-follow",
    sentence: "Explored how software controls robotic-arm movement.",
  },
  {
    name: "Humanoid Robotics",
    href: "https://github.com/nanaabat/poppy-humanoid-robot-control",
    sentence: "Experimented with programming humanoid robots.",
  },
  {
    name: "Machine Learning",
    href: "https://github.com/nanaabat/pytorch-implementation",
    sentence: "Implemented and tested machine-learning methods using PyTorch.",
  },
  {
    name: "Deep Learning",
    href: "https://github.com/nanaabat/deep-learning-v2-pytorch",
    sentence: "Explored neural networks and deep-learning methods.",
  },
  {
    name: "Differential Privacy",
    href: "https://github.com/nanaabat/secure-and-private-ai",
    sentence: "Explored methods for protecting private information in AI systems.",
  },
  {
    name: "Cryptography",
    href: "https://github.com/nanaabat/cryptography_strategy",
    sentence: "Experimented with methods for securing information.",
  },
  {
    name: "Arduino",
    href: "https://github.com/nanaabat/arduino",
    sentence: "Experimented with programming electronic hardware.",
  },
  {
    name: "Guess the Movie",
    href: "https://github.com/nanaabat/guess-the-movie-game",
    sentence: "Built a movie-guessing game.",
  },
];

export type WritingPiece = {
  title: string;
  href: string;
  sentence: string;
};

export const nanaWriting: WritingPiece[] = [
  {
    title: "Local vs. Global Differential Privacy",
    href: "https://medium.com/@nanaabat/local-vs-global-differential-privacy-1edd696755fb",
    sentence: "An article explaining two approaches to differential privacy.",
  },
];

export type Presentation = {
  year: string;
  text: string;
  href?: string;
};

export const nanaPresentations: Presentation[] = [
  {
    year: "2022",
    text: "Microsoft Windows Insider: Meet the Insider Using Robotics to Fight Malaria",
    href: "https://www.arshields.com/meet-the-insider-using-robotics-to-fight-malaria/",
  },
  {
    year: "2022",
    text: "Mount Holyoke College Senior Symposium",
    href: "https://www.mtholyoke.edu/news/news-stories/senior-symposium-showcases-student-scholarship",
  },
  {
    year: "2022",
    text: "Hampshire College Senior Final Project Presentation",
    href: "https://www.instagram.com/p/CdO8rbTJwIs/",
  },
  {
    year: "2021",
    text: "IEEE RoboSoft Undergraduate Workshop — Findibot research presentation.",
  },
];

export const nanaRecognition: string[] = [
  "2026 — Harvard GSD Plimpton-Poorvu Design Prize, Third Place.",
  "2025 — FHLBank Boston Affordable Housing Development Competition, Third Place.",
  "2024–2025 — Harvard GSD Plimpton-Poorvu Design Prize, Finalist.",
  "2023 — FHLBank Boston Affordable Housing Development Competition, Honorable Mention.",
  "2023 — Joseph Skinner Fellowship.",
  "2022–2026 — Harvard GSD Dean's Merit Award and Master of Architecture Merit Award.",
  "2021 — Microsoft Game Idea Challenge, Winner.",
  "2021 — Adobe Research Women-in-Technology Scholarship.",
  "2021 — VMware RISE Scholarship.",
  "2020 — Facebook Above & Beyond CS Fellowship.",
  "2020 — AnitaB.org Scholar.",
  "2019 — Generation Google Scholarship, Selected (Declined).",
  "2019 — Goldman Sachs Women in Leadership Fellowship.",
  "2018 — Facebook/Udacity PyTorch Scholarship.",
  "2018 — Forté Rising Star.",
  "2017–2018 — HackHolyoke Hackathon, Third Place.",
];
