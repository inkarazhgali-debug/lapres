/**
 * Academic discipline taxonomy for the "Field of Study" picker and the
 * recommendation prompt.
 *
 * Each entry says what the field actually studies, which programme titles to
 * look for, and which neighbouring fields it must not be swapped for, so the
 * model recommends e.g. Synthetic Biology programmes rather than generic
 * Biology ones. Interdisciplinary entries list the fields they combine.
 *
 * Stored answers keep `fieldOfStudy` as a plain string, so this file can grow
 * without any database change, and free-typed fields still work.
 */

export type DisciplineGroup =
  | "Life Sciences & Bioengineering"
  | "Engineering & Technology"
  | "Computing & Data"
  | "Physical & Earth Sciences"
  | "Health & Medicine"
  | "Mind, Society & Humanities"
  | "Business & Law"
  | "Arts & Built Environment"
  | "Interdisciplinary";

export interface Discipline {
  name: string;
  group: DisciplineGroup;
  /** One line on what the field covers, in plain terms. */
  focus: string;
  /** Programme titles that genuinely match this field. */
  programmeTitles: string[];
  /** Close but different fields the model must not substitute. */
  distinctFrom?: string[];
  /** For interdisciplinary entries: the fields it combines. */
  combines?: string[];
  /** Search aliases for the picker (e.g. "AI"). */
  aliases?: string[];
}

export const DISCIPLINE_GROUPS: DisciplineGroup[] = [
  "Life Sciences & Bioengineering",
  "Engineering & Technology",
  "Computing & Data",
  "Physical & Earth Sciences",
  "Health & Medicine",
  "Mind, Society & Humanities",
  "Business & Law",
  "Arts & Built Environment",
  "Interdisciplinary",
];

export const DISCIPLINES: Discipline[] = [
  // ── Life Sciences & Bioengineering ────────────────────────────────
  {
    name: "Biology",
    group: "Life Sciences & Bioengineering",
    focus: "living organisms from molecules to ecosystems",
    programmeTitles: ["Biology", "Biological Sciences", "Molecular and Cell Biology"],
  },
  {
    name: "Bioengineering",
    group: "Life Sciences & Bioengineering",
    focus: "engineering principles applied to biological systems: bioprocesses, biomaterials and tissue engineering",
    programmeTitles: ["Bioengineering", "Biological Engineering", "Bioprocess Engineering"],
    distinctFrom: ["Biomedical Engineering", "Biotechnology"],
  },
  {
    name: "Biomedical Engineering",
    group: "Life Sciences & Bioengineering",
    focus: "engineering for medicine: medical devices, imaging, implants, prosthetics and clinical technology",
    programmeTitles: ["Biomedical Engineering", "Medical Engineering", "Medical Device Engineering"],
    distinctFrom: ["Bioengineering", "Biomedical Sciences"],
    aliases: ["BME"],
  },
  {
    name: "Biotechnology",
    group: "Life Sciences & Bioengineering",
    focus: "using cells and organisms to make products in pharma, agriculture, food and industry",
    programmeTitles: ["Biotechnology", "Industrial Biotechnology", "Molecular Biotechnology"],
    distinctFrom: ["Bioengineering", "Genetic Engineering"],
  },
  {
    name: "Computational Biology",
    group: "Life Sciences & Bioengineering",
    focus: "mathematical and computational models of biological systems (systems biology, population and cell dynamics)",
    programmeTitles: ["Computational Biology", "Systems Biology", "Quantitative Biology"],
    distinctFrom: ["Bioinformatics"],
  },
  {
    name: "Synthetic Biology",
    group: "Life Sciences & Bioengineering",
    focus: "designing and building new biological parts, genetic circuits and engineered organisms",
    programmeTitles: ["Synthetic Biology", "Synthetic and Systems Biology", "Engineering Biology"],
    distinctFrom: ["Genetic Engineering", "Biotechnology"],
  },
  {
    name: "Genetic Engineering",
    group: "Life Sciences & Bioengineering",
    focus: "modifying genomes: gene editing (e.g. CRISPR), molecular genetics and gene therapy",
    programmeTitles: ["Genetic Engineering", "Molecular Genetics", "Genome Engineering"],
    distinctFrom: ["Synthetic Biology", "Biotechnology"],
  },
  {
    name: "Neuroscience",
    group: "Life Sciences & Bioengineering",
    focus: "the biology of the brain and nervous system, from molecules and cells to circuits",
    programmeTitles: ["Neuroscience", "Molecular Neuroscience", "Cognitive Neuroscience"],
    distinctFrom: ["Cognitive Science", "Psychology"],
  },
  {
    name: "Biomedical Sciences",
    group: "Life Sciences & Bioengineering",
    focus: "laboratory science of human health and disease (pathology, immunology, pharmacology); not a medical degree",
    programmeTitles: ["Biomedical Sciences", "Biomedicine", "Medical Sciences"],
    distinctFrom: ["Medicine", "Biomedical Engineering"],
  },
  {
    name: "Bioinformatics",
    group: "Life Sciences & Bioengineering",
    focus: "software, algorithms and databases for analysing genomic and other omics data",
    programmeTitles: ["Bioinformatics", "Genomic Data Science", "Bioinformatics and Systems Biology"],
    distinctFrom: ["Computational Biology", "Data Science"],
  },

  // ── Engineering & Technology ──────────────────────────────────────
  {
    name: "Aerospace Engineering",
    group: "Engineering & Technology",
    focus: "design of aircraft, spacecraft and propulsion systems",
    programmeTitles: ["Aerospace Engineering", "Aeronautical Engineering", "Space Engineering"],
    distinctFrom: ["Mechanical Engineering"],
  },
  {
    name: "Chemical Engineering",
    group: "Engineering & Technology",
    focus: "designing processes that turn raw materials into products at industrial scale",
    programmeTitles: ["Chemical Engineering", "Process Engineering", "Chemical and Biochemical Engineering"],
    distinctFrom: ["Chemistry"],
  },
  {
    name: "Civil Engineering",
    group: "Engineering & Technology",
    focus: "structures, transport, water and infrastructure",
    programmeTitles: ["Civil Engineering", "Structural Engineering"],
  },
  {
    name: "Electrical Engineering",
    group: "Engineering & Technology",
    focus: "electronics, power systems, signals and control",
    programmeTitles: ["Electrical Engineering", "Electrical and Electronic Engineering"],
  },
  {
    name: "Environmental Engineering",
    group: "Engineering & Technology",
    focus: "engineering solutions for water treatment, pollution control, waste and climate adaptation",
    programmeTitles: ["Environmental Engineering", "Water and Environmental Engineering"],
    distinctFrom: ["Environmental Science", "Civil Engineering"],
  },
  {
    name: "Materials Science",
    group: "Engineering & Technology",
    focus: "how the structure of metals, polymers, ceramics and composites determines their properties",
    programmeTitles: ["Materials Science and Engineering", "Materials Science", "Materials Engineering"],
    distinctFrom: ["Nanotechnology", "Chemistry"],
  },
  {
    name: "Mechanical Engineering",
    group: "Engineering & Technology",
    focus: "machines, thermodynamics, mechanics and manufacturing",
    programmeTitles: ["Mechanical Engineering"],
  },
  {
    name: "Nanotechnology",
    group: "Engineering & Technology",
    focus: "engineering materials and devices at the nanometre scale (nanofabrication, nanoelectronics, nanomedicine)",
    programmeTitles: ["Nanotechnology", "Nanoscience and Nanotechnology", "Nanoengineering"],
    distinctFrom: ["Materials Science", "Physics"],
  },
  {
    name: "Renewable Energy Engineering",
    group: "Engineering & Technology",
    focus: "solar, wind, storage and grid integration of low-carbon energy",
    programmeTitles: ["Renewable Energy Engineering", "Sustainable Energy Engineering", "Energy Systems Engineering"],
    distinctFrom: ["Electrical Engineering", "Environmental Engineering"],
  },
  {
    name: "Robotics",
    group: "Engineering & Technology",
    focus: "robots that sense, plan and act: mechatronics, control, perception and autonomy",
    programmeTitles: ["Robotics", "Robotics and Autonomous Systems", "Mechatronics and Robotics"],
    distinctFrom: ["Mechanical Engineering", "Artificial Intelligence"],
  },

  // ── Computing & Data ──────────────────────────────────────────────
  {
    name: "Artificial Intelligence",
    group: "Computing & Data",
    focus: "machine learning, deep learning, reasoning and intelligent systems",
    programmeTitles: ["Artificial Intelligence", "Machine Learning", "AI and Data Science"],
    distinctFrom: ["Data Science", "Computer Science"],
    aliases: ["AI", "Machine Learning", "ML"],
  },
  {
    name: "Computer Science",
    group: "Computing & Data",
    focus: "algorithms, software systems and the theory of computation",
    programmeTitles: ["Computer Science", "Informatics", "Software Engineering"],
  },
  {
    name: "Data Science",
    group: "Computing & Data",
    focus: "statistics, data engineering and analysis to extract insight from data",
    programmeTitles: ["Data Science", "Data Analytics", "Statistics and Data Science"],
    distinctFrom: ["Artificial Intelligence", "Bioinformatics"],
  },

  // ── Physical & Earth Sciences ─────────────────────────────────────
  {
    name: "Chemistry",
    group: "Physical & Earth Sciences",
    focus: "the composition, structure and reactions of matter",
    programmeTitles: ["Chemistry", "Chemical Sciences"],
  },
  {
    name: "Environmental Science",
    group: "Physical & Earth Sciences",
    focus: "how natural systems work and how people affect them",
    programmeTitles: ["Environmental Science", "Earth and Environmental Sciences"],
    distinctFrom: ["Environmental Engineering"],
  },
  {
    name: "Mathematics",
    group: "Physical & Earth Sciences",
    focus: "pure and applied mathematics",
    programmeTitles: ["Mathematics", "Applied Mathematics"],
  },
  {
    name: "Physics",
    group: "Physical & Earth Sciences",
    focus: "matter, energy and the fundamental laws of nature",
    programmeTitles: ["Physics", "Applied Physics"],
  },

  // ── Health & Medicine ─────────────────────────────────────────────
  {
    name: "Medicine",
    group: "Health & Medicine",
    focus: "training to become a medical doctor",
    programmeTitles: ["Medicine", "MBBS", "MD"],
    distinctFrom: ["Biomedical Sciences"],
  },
  {
    name: "Nursing",
    group: "Health & Medicine",
    focus: "professional nursing practice and patient care",
    programmeTitles: ["Nursing"],
  },
  {
    name: "Pharmaceutical Sciences",
    group: "Health & Medicine",
    focus: "drug discovery, formulation, development and regulation",
    programmeTitles: ["Pharmaceutical Sciences", "Pharmaceutical Science and Technology", "Drug Discovery and Development"],
    distinctFrom: ["Chemistry", "Biotechnology"],
  },
  {
    name: "Public Health",
    group: "Health & Medicine",
    focus: "population health: epidemiology, health policy and disease prevention",
    programmeTitles: ["Public Health", "MPH", "Global Health", "Epidemiology"],
    distinctFrom: ["Medicine"],
  },

  // ── Mind, Society & Humanities ────────────────────────────────────
  {
    name: "Cognitive Science",
    group: "Mind, Society & Humanities",
    focus: "the mind as an information-processing system, combining psychology, linguistics, philosophy and computing",
    programmeTitles: ["Cognitive Science", "Cognitive Systems", "Mind, Brain and Behaviour"],
    distinctFrom: ["Neuroscience", "Psychology"],
  },
  { name: "Economics", group: "Mind, Society & Humanities", focus: "how people and societies allocate resources", programmeTitles: ["Economics"] },
  { name: "Education", group: "Mind, Society & Humanities", focus: "teaching, learning and education systems", programmeTitles: ["Education"] },
  { name: "History", group: "Mind, Society & Humanities", focus: "the study of the past", programmeTitles: ["History"] },
  { name: "International Relations", group: "Mind, Society & Humanities", focus: "relations between states and global institutions", programmeTitles: ["International Relations"] },
  { name: "Journalism", group: "Mind, Society & Humanities", focus: "reporting, media and communication", programmeTitles: ["Journalism"] },
  { name: "Linguistics", group: "Mind, Society & Humanities", focus: "the structure and use of language", programmeTitles: ["Linguistics"] },
  { name: "Philosophy", group: "Mind, Society & Humanities", focus: "knowledge, ethics, logic and mind", programmeTitles: ["Philosophy"] },
  { name: "Political Science", group: "Mind, Society & Humanities", focus: "government, policy and political behaviour", programmeTitles: ["Political Science", "Politics"] },
  {
    name: "Psychology",
    group: "Mind, Society & Humanities",
    focus: "behaviour and mental processes",
    programmeTitles: ["Psychology"],
    distinctFrom: ["Cognitive Science", "Neuroscience"],
  },
  { name: "Sociology", group: "Mind, Society & Humanities", focus: "society, groups and social change", programmeTitles: ["Sociology"] },

  // ── Business & Law ────────────────────────────────────────────────
  { name: "Business Administration", group: "Business & Law", focus: "management and organisations", programmeTitles: ["Business Administration", "Management", "MBA"] },
  { name: "Finance", group: "Business & Law", focus: "markets, investment and corporate finance", programmeTitles: ["Finance"] },
  { name: "Law", group: "Business & Law", focus: "legal systems and practice", programmeTitles: ["Law", "LLB", "LLM"] },

  // ── Arts & Built Environment ──────────────────────────────────────
  { name: "Architecture", group: "Arts & Built Environment", focus: "designing buildings and spaces", programmeTitles: ["Architecture"] },
  { name: "Art & Design", group: "Arts & Built Environment", focus: "visual art, design and creative practice", programmeTitles: ["Fine Art", "Design"] },
  { name: "Music", group: "Arts & Built Environment", focus: "performance, composition and musicology", programmeTitles: ["Music"] },
  { name: "Urban Planning", group: "Arts & Built Environment", focus: "planning cities and regions", programmeTitles: ["Urban Planning", "Urban and Regional Planning"] },

  // ── Interdisciplinary ─────────────────────────────────────────────
  {
    name: "Computational Neuroscience",
    group: "Interdisciplinary",
    focus: "mathematical and computer models of neurons, circuits and brain function",
    programmeTitles: ["Computational Neuroscience", "Theoretical and Computational Neuroscience"],
    combines: ["Neuroscience", "Computational Biology"],
  },
  {
    name: "Neuroengineering",
    group: "Interdisciplinary",
    focus: "engineering interfaces with the nervous system: brain–computer interfaces, neuroprosthetics and neural imaging",
    programmeTitles: ["Neuroengineering", "Neural Engineering", "Neurotechnology"],
    combines: ["Neuroscience", "Biomedical Engineering"],
  },
  {
    name: "Biomedical Data Science",
    group: "Interdisciplinary",
    focus: "data science and machine learning on clinical, imaging and genomic health data",
    programmeTitles: ["Biomedical Data Science", "Health Data Science", "Biomedical Informatics"],
    combines: ["Data Science", "Biomedical Sciences"],
  },
  {
    name: "AI in Healthcare",
    group: "Interdisciplinary",
    focus: "machine learning for diagnosis, medical imaging and clinical decision support",
    programmeTitles: ["AI in Healthcare", "AI for Medicine", "Medical Artificial Intelligence"],
    combines: ["Artificial Intelligence", "Medicine"],
  },
  {
    name: "Medical Robotics",
    group: "Interdisciplinary",
    focus: "surgical, rehabilitation and assistive robots",
    programmeTitles: ["Medical Robotics", "Surgical Robotics", "Healthcare Robotics"],
    combines: ["Robotics", "Biomedical Engineering"],
  },
  {
    name: "Computational Materials Science",
    group: "Interdisciplinary",
    focus: "simulation and machine learning to discover and design new materials",
    programmeTitles: ["Computational Materials Science", "Materials Modelling", "Materials Informatics"],
    combines: ["Materials Science", "Data Science"],
  },
  {
    name: "Environmental Data Science",
    group: "Interdisciplinary",
    focus: "data science for climate, ecosystems and environmental monitoring",
    programmeTitles: ["Environmental Data Science", "Climate Data Science", "Earth Observation"],
    combines: ["Data Science", "Environmental Science"],
  },
];

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s*&\s*/g, " and ").replace(/\s+/g, " ");
}

const BY_KEY = new Map<string, Discipline>();
for (const d of DISCIPLINES) {
  BY_KEY.set(normalise(d.name), d);
  for (const alias of d.aliases ?? []) BY_KEY.set(normalise(alias), d);
}

/** Finds a known discipline by name or alias (case- and spacing-insensitive). */
export function findDiscipline(fieldOfStudy: string): Discipline | undefined {
  return BY_KEY.get(normalise(fieldOfStudy));
}
