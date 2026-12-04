import { z } from "zod";

/**
 * Curated opportunities catalogue (repository-based, reviewed in pull requests).
 *
 * Integrity rules, enforced by tests:
 * - Every entry links only to the provider's own official page. The link
 *   was loaded live (HTTP 200 on the provider's domain) on `checkedAt`.
 * - `summary`, `funding` and `eligibility` are L'Après summaries that have
 *   NOT been checked against the current application cycle; the UI labels
 *   them "Not yet verified" and points to the official page.
 * - Dates are only ever set when confirmed on the official page for a named
 *   cycle. None are confirmed yet, so every entry has no dates and the
 *   status "check-official".
 */

export const OPPORTUNITY_TYPES = [
  "scholarship",
  "internship",
  "research",
  "fellowship",
  "exchange",
  "graduate-programme",
  "competition",
] as const;
export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];

export const TYPE_LABELS: Record<OpportunityType, string> = {
  scholarship: "Scholarship or grant",
  internship: "Internship or work experience",
  research: "Research opportunity",
  fellowship: "Fellowship",
  exchange: "Exchange programme",
  "graduate-programme": "Graduate programme",
  competition: "Competition",
};

export const FUNDING_TYPES = ["fully-funded", "partially-funded", "paid", "unpaid", "unknown"] as const;
export type FundingType = (typeof FUNDING_TYPES)[number];
export const FUNDING_LABELS: Record<FundingType, string> = {
  "fully-funded": "Fully funded",
  "partially-funded": "Partially funded",
  paid: "Paid",
  unpaid: "Unpaid",
  unknown: "Funding not confirmed",
};

export const LEVELS = ["undergraduate", "masters", "phd", "postdoc", "graduate"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABELS: Record<Level, string> = {
  undergraduate: "Undergraduate",
  masters: "Master's",
  phd: "PhD",
  postdoc: "Postdoctoral",
  graduate: "Recent graduates",
};

/** Broad eligibility tags; "international" = open to applicants from many countries. */
export const ELIGIBILITY = ["international", "specific-countries", "eu-eea", "any"] as const;
export type Eligibility = (typeof ELIGIBILITY)[number];
export const ELIGIBILITY_LABELS: Record<Eligibility, string> = {
  international: "Open to international applicants",
  "specific-countries": "Selected countries only",
  "eu-eea": "Mainly EU/EEA and partner countries",
  any: "Open to most applicants",
};

export const STATUSES = ["open", "upcoming", "closed", "not-announced", "check-official"] as const;
export type OpportunityStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<OpportunityStatus, string> = {
  open: "Open",
  upcoming: "Upcoming",
  closed: "Closed",
  "not-announced": "Dates not announced",
  "check-official": "Check official website",
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const officialUrl = z.string().url().refine((u) => u.startsWith("https://"), "Official links must use https");

export const opportunitySchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60),
    name: z.string().min(3).max(120),
    provider: z.string().min(2).max(120),
    type: z.enum(OPPORTUNITY_TYPES),
    /** Where it takes place, e.g. "United Kingdom" or "Worldwide". */
    scope: z.array(z.string().min(2)).min(1),
    /** Region tags matching questionnaire regions, for relevance. */
    regions: z.array(z.string()).min(1),
    levels: z.array(z.enum(LEVELS)).min(1),
    /** Discipline groups or "Any field". */
    fields: z.array(z.string()).min(1),
    keywords: z.array(z.string()).default([]),
    summary: z.string().min(20).max(400),
    funding: z.enum(FUNDING_TYPES),
    eligibility: z.enum(ELIGIBILITY),
    officialUrl,
    /** Separate application page, only when the official site provides one. */
    applyUrl: officialUrl.nullable(),
    sourceName: z.string().min(2),
    checkedAt: isoDate,
    /** Confirmed dates for a named cycle, or all null. */
    cycle: z.string().nullable(),
    opensAt: isoDate.nullable(),
    deadline: isoDate.nullable(),
  })
  .refine((o) => (o.opensAt === null && o.deadline === null) || o.cycle !== null, {
    message: "Dates must belong to a named application cycle",
  });

export type Opportunity = z.infer<typeof opportunitySchema>;

const CHECKED = "2026-12-04";
const NO_DATES = { cycle: null, opensAt: null, deadline: null } as const;

const RAW: z.input<typeof opportunitySchema>[] = [
  { slug: "chevening-scholarships", name: "Chevening Scholarships", provider: "UK Foreign, Commonwealth & Development Office", type: "scholarship", scope: ["United Kingdom"], regions: ["Europe"], levels: ["masters"], fields: ["Any field"], keywords: ["uk government", "one-year master's", "leadership"], summary: "The UK government's international scholarship programme for one-year master's degrees at UK universities, aimed at future leaders.", funding: "fully-funded", eligibility: "specific-countries", officialUrl: "https://www.chevening.org/scholarships/", applyUrl: null, sourceName: "chevening.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "fulbright-foreign-student-program", name: "Fulbright Foreign Student Program", provider: "U.S. Department of State", type: "scholarship", scope: ["United States"], regions: ["North America"], levels: ["masters", "phd"], fields: ["Any field"], keywords: ["usa", "graduate study", "exchange"], summary: "Enables graduate students and young professionals from outside the United States to study and research at US institutions. Applications are run by each country's Fulbright commission or US embassy.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://foreign.fulbrightonline.org/", applyUrl: null, sourceName: "foreign.fulbrightonline.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "daad-scholarship-database", name: "DAAD Scholarship Database", provider: "DAAD (German Academic Exchange Service)", type: "scholarship", scope: ["Germany"], regions: ["Europe"], levels: ["undergraduate", "masters", "phd", "postdoc"], fields: ["Any field"], keywords: ["germany", "funding search", "research stays"], summary: "DAAD's official search tool for scholarships and funding to study, research or teach in Germany, filterable by country of origin and level.", funding: "unknown", eligibility: "international", officialUrl: "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/", applyUrl: null, sourceName: "daad.de", checkedAt: CHECKED, ...NO_DATES },
  { slug: "daad-rise-germany", name: "DAAD RISE Germany", provider: "DAAD (German Academic Exchange Service)", type: "research", scope: ["Germany"], regions: ["Europe"], levels: ["undergraduate"], fields: ["Life Sciences & Bioengineering", "Physical & Earth Sciences", "Engineering & Technology", "Computing & Data"], keywords: ["summer research", "internship", "stem"], summary: "Summer research internships in Germany for undergraduate students in science and engineering, working alongside doctoral researchers.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://www.daad.de/rise/en/", applyUrl: null, sourceName: "daad.de", checkedAt: CHECKED, ...NO_DATES },
  { slug: "erasmus-mundus-joint-masters", name: "Erasmus Mundus Joint Masters", provider: "European Education and Culture Executive Agency (EACEA)", type: "scholarship", scope: ["Europe"], regions: ["Europe"], levels: ["masters"], fields: ["Any field"], keywords: ["joint degree", "study in several countries", "eu"], summary: "Joint master's programmes delivered by university consortia in several countries, some offering EU-funded scholarships. The official catalogue lists current programmes.", funding: "unknown", eligibility: "international", officialUrl: "https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en", applyUrl: null, sourceName: "eacea.ec.europa.eu", checkedAt: CHECKED, ...NO_DATES },
  { slug: "erasmus-plus-individuals", name: "Erasmus+ opportunities for individuals", provider: "European Commission", type: "exchange", scope: ["Europe"], regions: ["Europe"], levels: ["undergraduate", "masters", "phd", "graduate"], fields: ["Any field"], keywords: ["study abroad", "traineeship", "mobility"], summary: "Study periods and traineeships abroad through Erasmus+, usually arranged through a participating home university or organisation.", funding: "partially-funded", eligibility: "eu-eea", officialUrl: "https://erasmus-plus.ec.europa.eu/opportunities/individuals", applyUrl: null, sourceName: "erasmus-plus.ec.europa.eu", checkedAt: CHECKED, ...NO_DATES },
  { slug: "japan-government-scholarships", name: "Japanese Government (MEXT) and other scholarships", provider: "Study in Japan (Government of Japan)", type: "scholarship", scope: ["Japan"], regions: ["Asia"], levels: ["undergraduate", "masters", "phd"], fields: ["Any field"], keywords: ["mext", "japan", "monbukagakusho"], summary: "The Japanese government's official study portal listing scholarships for international students, including the MEXT scholarship.", funding: "unknown", eligibility: "international", officialUrl: "https://www.studyinjapan.go.jp/en/planning/scholarships/", applyUrl: null, sourceName: "studyinjapan.go.jp", checkedAt: CHECKED, ...NO_DATES },
  { slug: "stipendium-hungaricum", name: "Stipendium Hungaricum", provider: "Tempus Public Foundation (Government of Hungary)", type: "scholarship", scope: ["Hungary"], regions: ["Europe"], levels: ["undergraduate", "masters", "phd"], fields: ["Any field"], keywords: ["hungary", "bilateral agreements"], summary: "The Hungarian government's scholarship for students from partner countries to study at Hungarian universities.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://stipendiumhungaricum.hu/", applyUrl: null, sourceName: "stipendiumhungaricum.hu", checkedAt: CHECKED, ...NO_DATES },
  { slug: "turkiye-burslari", name: "Türkiye Bursları (Türkiye Scholarships)", provider: "Government of Türkiye", type: "scholarship", scope: ["Türkiye"], regions: ["Europe", "Middle East"], levels: ["undergraduate", "masters", "phd"], fields: ["Any field"], keywords: ["turkey", "turkiye", "government scholarship"], summary: "The Turkish government's scholarship programme for international students at universities in Türkiye.", funding: "unknown", eligibility: "international", officialUrl: "https://www.turkiyeburslari.gov.tr/", applyUrl: null, sourceName: "turkiyeburslari.gov.tr", checkedAt: CHECKED, ...NO_DATES },
  { slug: "gates-cambridge-scholarship", name: "Gates Cambridge Scholarship", provider: "Gates Cambridge Trust", type: "scholarship", scope: ["United Kingdom"], regions: ["Europe"], levels: ["masters", "phd"], fields: ["Any field"], keywords: ["cambridge", "postgraduate"], summary: "Postgraduate scholarships at the University of Cambridge for applicants from outside the UK.", funding: "unknown", eligibility: "international", officialUrl: "https://www.gatescambridge.org/", applyUrl: null, sourceName: "gatescambridge.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "rhodes-scholarship", name: "The Rhodes Scholarship", provider: "Rhodes Trust", type: "scholarship", scope: ["United Kingdom"], regions: ["Europe"], levels: ["masters", "phd"], fields: ["Any field"], keywords: ["oxford", "postgraduate"], summary: "Postgraduate scholarships at the University of Oxford, with selection organised by country or region.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://www.rhodeshouse.ox.ac.uk/scholarships/the-rhodes-scholarship/", applyUrl: null, sourceName: "rhodeshouse.ox.ac.uk", checkedAt: CHECKED, ...NO_DATES },
  { slug: "knight-hennessy-scholars", name: "Knight-Hennessy Scholars", provider: "Stanford University", type: "scholarship", scope: ["United States"], regions: ["North America"], levels: ["masters", "phd"], fields: ["Any field"], keywords: ["stanford", "graduate", "leadership"], summary: "A graduate scholarship and leadership programme for students in any Stanford graduate degree.", funding: "unknown", eligibility: "international", officialUrl: "https://knight-hennessy.stanford.edu/", applyUrl: null, sourceName: "knight-hennessy.stanford.edu", checkedAt: CHECKED, ...NO_DATES },
  { slug: "schwarzman-scholars", name: "Schwarzman Scholars", provider: "Schwarzman Scholars", type: "scholarship", scope: ["China"], regions: ["Asia"], levels: ["masters"], fields: ["Mind, Society & Humanities", "Business & Law", "Any field"], keywords: ["tsinghua", "one-year master's", "global affairs"], summary: "A one-year master's programme at Tsinghua University in Beijing focused on global affairs and leadership.", funding: "unknown", eligibility: "international", officialUrl: "https://www.schwarzmanscholars.org/", applyUrl: null, sourceName: "schwarzmanscholars.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "si-scholarships-global-professionals", name: "Swedish Institute Scholarships for Global Professionals", provider: "Swedish Institute", type: "scholarship", scope: ["Sweden"], regions: ["Europe"], levels: ["masters"], fields: ["Any field"], keywords: ["sweden", "master's"], summary: "Scholarships for master's studies in Sweden for professionals from selected countries.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/", applyUrl: null, sourceName: "si.se", checkedAt: CHECKED, ...NO_DATES },
  { slug: "nl-scholarship", name: "NL Scholarship (formerly Holland Scholarship)", provider: "Study in NL (Dutch Ministry of Education and universities)", type: "scholarship", scope: ["Netherlands"], regions: ["Europe"], levels: ["undergraduate", "masters"], fields: ["Any field"], keywords: ["holland scholarship", "netherlands"], summary: "A scholarship for international students from outside the EEA starting a bachelor's or master's at participating Dutch institutions.", funding: "partially-funded", eligibility: "international", officialUrl: "https://www.studyinnl.org/finances/nl-scholarship", applyUrl: null, sourceName: "studyinnl.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "france-excellence-eiffel", name: "France Excellence Eiffel Scholarship Program", provider: "Campus France (French Ministry for Europe and Foreign Affairs)", type: "scholarship", scope: ["France"], regions: ["Europe"], levels: ["masters", "phd"], fields: ["Engineering & Technology", "Business & Law", "Mind, Society & Humanities", "Any field"], keywords: ["france", "eiffel"], summary: "A French government scholarship for international students on master's and PhD programmes, nominated by French higher education institutions.", funding: "unknown", eligibility: "international", officialUrl: "https://www.campusfrance.org/en/france-excellence-eiffel-scholarship-program", applyUrl: null, sourceName: "campusfrance.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "mastercard-foundation-scholars", name: "Mastercard Foundation Scholars Program", provider: "Mastercard Foundation", type: "scholarship", scope: ["Africa", "Worldwide"], regions: ["Africa", "Europe", "North America"], levels: ["undergraduate", "masters"], fields: ["Any field"], keywords: ["africa", "partner universities"], summary: "Scholarships for young people, primarily from Africa, at partner universities in Africa and elsewhere.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/", applyUrl: null, sourceName: "mastercardfdn.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "vanier-canada-graduate-scholarships", name: "Vanier Canada Graduate Scholarships", provider: "Government of Canada", type: "scholarship", scope: ["Canada"], regions: ["North America"], levels: ["phd"], fields: ["Any field"], keywords: ["canada", "doctoral"], summary: "Canadian government scholarships for doctoral students at Canadian institutions, nominated by the institution.", funding: "unknown", eligibility: "international", officialUrl: "https://vanier.gc.ca/en/home-accueil.html", applyUrl: null, sourceName: "vanier.gc.ca", checkedAt: CHECKED, ...NO_DATES },
  { slug: "manaaki-new-zealand-scholarships", name: "Manaaki New Zealand Scholarships", provider: "New Zealand Ministry of Foreign Affairs and Trade", type: "scholarship", scope: ["New Zealand"], regions: ["Australia/NZ"], levels: ["undergraduate", "masters", "phd"], fields: ["Any field"], keywords: ["new zealand", "development"], summary: "New Zealand government scholarships for people from eligible countries to study in New Zealand or the Pacific.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://www.nzscholarships.govt.nz/", applyUrl: null, sourceName: "nzscholarships.govt.nz", checkedAt: CHECKED, ...NO_DATES },
  { slug: "world-bank-scholarships", name: "World Bank scholarship programmes", provider: "World Bank", type: "scholarship", scope: ["Worldwide"], regions: ["No Preference"], levels: ["masters"], fields: ["Mind, Society & Humanities", "Business & Law", "Health & Medicine", "Any field"], keywords: ["development", "jjwbgsp", "graduate"], summary: "The World Bank's scholarship programmes for graduate study in development-related fields, for applicants from developing countries.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://www.worldbank.org/en/programs/scholarships", applyUrl: null, sourceName: "worldbank.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "world-bank-young-professionals", name: "World Bank Young Professionals Program", provider: "World Bank Group", type: "graduate-programme", scope: ["Worldwide"], regions: ["No Preference", "North America"], levels: ["phd", "graduate"], fields: ["Business & Law", "Mind, Society & Humanities", "Any field"], keywords: ["development", "career", "ypp"], summary: "A career programme at the World Bank Group for early-career professionals with advanced degrees.", funding: "paid", eligibility: "international", officialUrl: "https://www.worldbank.org/ext/en/careers/talent-programs/young-professionals-program", applyUrl: null, sourceName: "worldbank.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "united-nations-careers", name: "United Nations careers and internships", provider: "United Nations", type: "internship", scope: ["Worldwide"], regions: ["No Preference"], levels: ["masters", "phd", "graduate"], fields: ["Any field"], keywords: ["un", "internship", "international organisation"], summary: "The UN's official careers portal, including internships and early-career positions across UN offices worldwide.", funding: "unknown", eligibility: "international", officialUrl: "https://careers.un.org/", applyUrl: null, sourceName: "careers.un.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "euraxess-research-jobs", name: "EURAXESS research jobs and funding", provider: "European Commission", type: "research", scope: ["Europe", "Worldwide"], regions: ["Europe"], levels: ["masters", "phd", "postdoc"], fields: ["Any field"], keywords: ["research jobs", "phd positions", "funding"], summary: "The European Commission's portal for research positions, PhD openings and research funding in Europe and beyond.", funding: "unknown", eligibility: "international", officialUrl: "https://euraxess.ec.europa.eu/", applyUrl: null, sourceName: "euraxess.ec.europa.eu", checkedAt: CHECKED, ...NO_DATES },
  { slug: "msca-postdoctoral-fellowships", name: "Marie Skłodowska-Curie Postdoctoral Fellowships", provider: "European Commission", type: "fellowship", scope: ["Europe", "Worldwide"], regions: ["Europe"], levels: ["postdoc"], fields: ["Any field"], keywords: ["msca", "postdoc", "horizon europe"], summary: "EU-funded fellowships for researchers with a PhD to carry out research projects in Europe or worldwide.", funding: "paid", eligibility: "international", officialUrl: "https://marie-sklodowska-curie-actions.ec.europa.eu/actions/postdoctoral-fellowships", applyUrl: null, sourceName: "marie-sklodowska-curie-actions.ec.europa.eu", checkedAt: CHECKED, ...NO_DATES },
  { slug: "cern-summer-student-programme", name: "CERN Summer Student Programme", provider: "CERN", type: "research", scope: ["Switzerland"], regions: ["Europe"], levels: ["undergraduate", "masters"], fields: ["Physical & Earth Sciences", "Computing & Data", "Engineering & Technology"], keywords: ["physics", "summer", "research"], summary: "A summer programme at CERN for students in physics, computing and engineering to join research teams.", funding: "unknown", eligibility: "international", officialUrl: "https://careers.cern/programmes/summer-studentship/", applyUrl: null, sourceName: "careers.cern", checkedAt: CHECKED, ...NO_DATES },
  { slug: "iaeste-traineeships", name: "IAESTE traineeships", provider: "IAESTE", type: "internship", scope: ["Worldwide"], regions: ["No Preference"], levels: ["undergraduate", "masters"], fields: ["Engineering & Technology", "Physical & Earth Sciences", "Computing & Data", "Life Sciences & Bioengineering"], keywords: ["technical internship", "abroad", "stem"], summary: "Technical work placements abroad for science, engineering and applied-arts students, arranged through national IAESTE committees.", funding: "unknown", eligibility: "international", officialUrl: "https://iaeste.org/", applyUrl: null, sourceName: "iaeste.org", checkedAt: CHECKED, ...NO_DATES },
  { slug: "mitacs-globalink-research-internship", name: "Mitacs Globalink Research Internship", provider: "Mitacs", type: "research", scope: ["Canada"], regions: ["North America"], levels: ["undergraduate"], fields: ["Any field"], keywords: ["canada", "summer research"], summary: "Research internships at Canadian universities for international undergraduate students from partner countries.", funding: "unknown", eligibility: "specific-countries", officialUrl: "https://www.mitacs.ca/our-programs/globalink-research-internship-students/", applyUrl: null, sourceName: "mitacs.ca", checkedAt: CHECKED, ...NO_DATES },
  { slug: "google-summer-of-code", name: "Google Summer of Code", provider: "Google", type: "internship", scope: ["Online"], regions: ["No Preference"], levels: ["undergraduate", "masters", "phd", "graduate"], fields: ["Computing & Data"], keywords: ["open source", "coding", "remote"], summary: "A remote programme where contributors work on open-source software projects with mentors from open-source organisations.", funding: "paid", eligibility: "any", officialUrl: "https://summerofcode.withgoogle.com/", applyUrl: null, sourceName: "summerofcode.withgoogle.com", checkedAt: CHECKED, ...NO_DATES },
  { slug: "hult-prize", name: "Hult Prize", provider: "Hult Prize Foundation", type: "competition", scope: ["Worldwide"], regions: ["No Preference"], levels: ["undergraduate", "masters", "phd"], fields: ["Business & Law", "Any field"], keywords: ["social entrepreneurship", "startup", "student competition"], summary: "A global student competition for social entrepreneurship, where teams develop start-up ideas for social impact.", funding: "unknown", eligibility: "any", officialUrl: "https://www.hultprize.org/", applyUrl: null, sourceName: "hultprize.org", checkedAt: CHECKED, ...NO_DATES },
];

export const OPPORTUNITIES: Opportunity[] = RAW.map((o) => opportunitySchema.parse(o));

const BY_SLUG = new Map(OPPORTUNITIES.map((o) => [o.slug, o]));
export function getOpportunity(slug: string): Opportunity | undefined {
  return BY_SLUG.get(slug);
}

/** Status from confirmed dates only; without them, students check the official site. */
export function statusOf(o: Opportunity, today: string = new Date().toISOString().slice(0, 10)): OpportunityStatus {
  if (!o.cycle || (!o.opensAt && !o.deadline)) return "check-official";
  if (o.deadline && today > o.deadline) return "closed";
  if (o.opensAt && today < o.opensAt) return "upcoming";
  if (o.deadline) return "open";
  return "not-announced";
}
