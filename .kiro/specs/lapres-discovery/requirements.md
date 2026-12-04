# Requirements Document: L'Après Discovery

## Introduction

L'Après today turns a four-step questionnaire into 3–5 AI-suggested programmes
(Groq `openai/gpt-oss-120b`), saves each run, and shows history on the
dashboard. This feature grows it into a supportive discovery platform for
graduating students: every recommendation opens a detail page, students can
save options, ask an AI assistant follow-up questions, browse destinations,
universities and scholarships, and later plan applications and deadlines.

It builds on the existing spec (`.kiro/specs/lapres`). Authentication, the
questionnaire, saved sessions, JSON export and the Groq-only recommendation
route must keep working unchanged.

Two principles apply to every requirement:

1. **Honest information.** L'Après never invents university facts, fees,
   requirements or deadlines. Every fact shown is labelled with where it came
   from and when it was last checked. AI text is labelled as AI guidance.
2. **Gentle voice.** Students may feel uncertain or overwhelmed. Copy is calm,
   patient and encouraging, never pressuring or implying they are behind.

## Glossary

- **Recommendation**: one item in a saved session's `recommendations` array
  (`country`, `institution`, `program`, `rationale`, `annualCost`). All five
  fields are AI-generated.
- **Detail_Page**: the page for one recommendation, addressed by session id and
  recommendation index.
- **Institution_Record**: facts about a university resolved from an external
  source (Wikidata, Wikipedia, Wikimedia Commons, Hipo list).
- **Verified_Fact**: a fact entered by a maintainer from an official university
  or government page, stored with `source_url` and `verified_at`.
- **Provenance_Label**: the visible label on each piece of information. One of
  `Verified` (official source, with date), `Community-sourced` (Wikidata or
  Wikipedia, with retrieval date), `AI guidance` (generated, may be wrong), or
  `Not yet verified` (no reliable data; links to the official site).
- **Saved_Item**: something a student saved to My List (a recommendation, a
  university, a scholarship or an opportunity).
- **Assistant**: the conversational AI helper, using the existing Groq provider.
- **Voice_Guide**: the writing rules in `design.md` § Voice and writing.

## Requirements

### Requirement 1: Clickable recommendations

**User Story:** As a student looking at my recommendations, I want to open any
of them, so that I can learn more before deciding whether it's right for me.

#### Acceptance Criteria

1. THE Results page and THE Session detail page SHALL render each Recommendation
   card as a link to its Detail_Page at `/sessions/[id]/recommendations/[index]`.
2. WHEN the results stream has not yet been saved, THE Results page SHALL show
   the cards without links and enable them once the session id exists.
3. WHEN a User opens a Detail_Page for a session they do not own, or an index
   that does not exist, THE Detail_Page SHALL show the not-found page (RLS
   enforces ownership).
4. THE Detail_Page SHALL work for sessions saved before this feature, without
   any change to the stored session format.
5. Recommendation cards SHALL remain keyboard accessible, with a visible focus
   state and an accessible name that includes the institution and programme.

### Requirement 2: Recommendation detail content

**User Story:** As a student, I want one clear page about a recommended
university and programme, so that I understand what it offers, what it costs
and how to apply.

#### Acceptance Criteria

1. THE Detail_Page SHALL show, where available: name, city and country,
   photograph, university overview, the recommended programme, why it matches
   the student, admission and academic requirements, language requirements,
   tuition, estimated living costs, scholarships and financial aid,
   application opening dates and deadlines, official application links, and
   career opportunities.
2. THE Detail_Page SHALL show the student's original "why this matches"
   rationale labelled `AI guidance`.
3. THE Detail_Page SHALL show the AI's `annualCost` only as an `AI guidance`
   estimate, never as a verified fee.
4. WHEN a section has no Verified_Fact and no Institution_Record data, THE
   Detail_Page SHALL show a gentle `Not yet verified` note with a link to the
   official website if known, instead of hiding the section or guessing.
5. THE Detail_Page SHALL display every fact with its Provenance_Label, its
   source link, and its `verified_at` or retrieval date.
6. THE Detail_Page SHALL NOT display AI-generated URLs as official links;
   official links come only from Verified_Facts, Wikidata (P856 official
   website) or the Hipo list.
7. WHEN the institution can't be matched to an Institution_Record with
   confidence, THE Detail_Page SHALL say so plainly, show the recommendation
   as suggested, and offer a search link, rather than showing a possibly wrong
   university.

### Requirement 3: Institution data resolution

**User Story:** As a student, I want the facts I read to be about the right
university, so that I can trust them.

#### Acceptance Criteria

1. THE Institution_Resolver SHALL match a Recommendation's `institution` and
   `country` to a Wikidata item that is an instance (or subclass) of a
   university or higher-education institution in that country.
2. THE Institution_Resolver SHALL fetch only: label, official website (P856),
   image (P18), coordinates (P625), location (P131), inception (P571), and an
   English Wikipedia summary, plus the image's author and licence from
   Wikimedia Commons.
3. All external requests SHALL be made server-side with a descriptive
   `User-Agent` (Wikimedia User-Agent policy) and cached for at least 7 days.
4. IF an external source fails or times out, THEN THE Detail_Page SHALL still
   render with the AI recommendation and `Not yet verified` sections.
5. Photographs SHALL show the author and licence from Wikimedia Commons and
   link to the file page.

### Requirement 4: Save to My List

**User Story:** As a student, I want to save options that interest me, so that
I can come back to them without redoing anything.

#### Acceptance Criteria

1. THE Detail_Page SHALL show a "Save to My List" control that toggles between
   saved and not saved.
2. WHEN a User saves an item, THE system SHALL store a Saved_Item with the
   user id, kind, a stable reference, and a snapshot of what was shown, so
   the list still works if external data changes.
3. THE Dashboard SHALL show a "My List" section with saved items, each linking
   back to its page, and a gentle empty state.
4. Each User SHALL only read, create and delete their own Saved_Items (RLS plus
   explicit table GRANTs to `authenticated`).
5. Saving the same item twice SHALL NOT create a duplicate.

### Requirement 5: AI assistant

**User Story:** As a student, I want to ask follow-up questions in plain
language, so that I can understand my options without feeling lost.

#### Acceptance Criteria

1. THE Assistant SHALL be reachable from the Detail_Page and the Results page,
   and SHALL stream replies.
2. THE Assistant SHALL use the existing Groq provider configuration
   (`src/lib/ai-provider.ts`). No other AI provider SHALL be added.
3. WHEN opened from a Detail_Page, THE Assistant SHALL receive the student's
   answers, that Recommendation, and any Verified_Facts for it as context.
4. THE Assistant SHALL NOT state fees, requirements or deadlines as facts
   unless they come from supplied Verified_Facts; otherwise it SHALL say they
   need checking and point to the official link.
5. THE Assistant SHALL follow the Voice_Guide: plain language, short
   paragraphs, reassuring, never pressuring a decision.
6. THE `/api/assistant` route SHALL require a signed-in user, validate input
   with Zod, cap message length and conversation history, use `maxRetries: 0`,
   and reuse the safe error logging (`describeUpstreamError`).
7. THE system SHALL enforce a per-user daily message limit so one user can't
   use up the shared Groq free-tier quota, and SHALL explain the limit gently
   when reached.
8. Conversations are not stored in the first version; a later phase may add
   storage with RLS.

### Requirement 6: Destinations

**User Story:** As a student, I want to understand what studying in a country is
like, so that I can picture my life there.

#### Acceptance Criteria

1. THE system SHALL provide `/destinations` and `/destinations/[country]`
   pages for a curated set of countries, starting with the countries that
   appear most in recommendations.
2. Each destination page SHALL cover, where available: overview, photograph,
   education system, student life, typical costs, student visa basics,
   work-during-study rules, post-study work options, and official study and
   visa portals.
3. Every fact SHALL carry a Provenance_Label and date; money figures SHALL show
   currency and the year they apply to.
4. Destination pages SHALL be internationally neutral; no country is presented
   as the default.

### Requirement 7: Discovery and search

**User Story:** As a student, I want to search and filter universities,
scholarships and opportunities, so that I can explore beyond my first
recommendations.

#### Acceptance Criteria

1. THE system SHALL let a User search universities by name and filter by
   country and region, using the Hipo university list.
2. THE system SHALL let a User browse and filter Verified scholarships by
   destination, level and field.
3. THE system SHALL let a User browse curated internship and graduate
   opportunity sources, each linking to the official listing site.
4. Degree-programme search SHALL link to official national programme databases
   where L'Après has no verified programme data.
5. Empty results SHALL use supportive wording (for example, "We haven't found
   the right matches yet. That's okay — let's explore another direction.")
   with a suggestion for what to try next.

### Requirement 8: Applications and deadlines

**User Story:** As a student, I want to know what I need to apply and when, so
that nothing important slips past me.

#### Acceptance Criteria

1. THE Detail_Page SHALL show application windows, deadlines and required
   documents only from Verified_Facts, with the intake year they apply to.
2. A User SHALL be able to turn a Saved_Item into an application they are
   tracking, with a status, a document checklist and deadlines.
3. THE Dashboard SHALL show upcoming deadlines for tracked applications,
   calmly and without alarming language.
4. Deadline reminders SHALL be shown in the app first. Email reminders require
   custom SMTP in Supabase and are out of scope until it is configured.
5. Deadlines entered by the student SHALL be labelled as their own entries.

### Requirement 9: Voice and writing

**User Story:** As a student who may feel unsure about my future, I want the
product to speak to me kindly, so that exploring feels hopeful, not stressful.

#### Acceptance Criteria

1. All new and existing user-facing copy SHALL follow the Voice_Guide.
2. Empty states, errors and validation messages SHALL say what happened and
   what the student can do next, without blame.
3. THE recommendation prompt and the Assistant prompt SHALL ask for the same
   gentle, plain-language tone.
4. English SHALL remain the default language, and copy SHALL not assume any
   home country.

### Requirement 10: Constraints

**User Story:** As the maintainer of a small project with no paid API budget, I
want the platform to stay cheap, safe and maintainable.

#### Acceptance Criteria

1. THE system SHALL use only free data sources and the Groq free tier.
2. No paid AI provider SHALL be added; no API key SHALL reach the browser.
3. New tables SHALL ship with RLS policies and explicit GRANTs in the same
   migration.
4. Existing routes, saved sessions, export, authentication and the
   questionnaire SHALL keep working; existing tests SHALL keep passing.
5. Text and images from Wikipedia and Wikimedia Commons SHALL be attributed
   according to their licences.
