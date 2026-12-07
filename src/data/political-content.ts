/**
 * Political content database — Modi Promise Pop.
 *
 * EDITORIAL RULES (see docs/POLITICAL_CONTENT_POLICY.md):
 * - Commitments (manifesto pledges / campaign announcements) are kept strictly
 *   separate from current controversies (labelled, dated, expiring).
 * - Only cards with reviewStatus "verified" may appear in the published game.
 * - No invented quotations, figures or dates. Every card names its original
 *   source. Where delivery is disputed, both positions are shown.
 * - A slogan or scheme is not automatically an "unfulfilled promise".
 */

export type PoliticalContentType =
  | "manifesto_promise"
  | "campaign_commitment"
  | "current_controversy";

export type DeliveryStatus =
  | "unfulfilled"
  | "partially_delivered"
  | "in_progress"
  | "disputed"
  | "implemented"
  | "not_yet_assessable";

export type ReviewStatus = "draft" | "under_review" | "verified" | "expired" | "rejected";

export interface PoliticalReveal {
  title: string;
  category: string;
  year: number;
  shortGameplayText: string;
  fullExplanation: string;
  deliveryStatus: string;
  sourceUrl: string;
}

export interface PoliticalCard {
  id: string;
  type: PoliticalContentType;
  /** Full display title, e.g. "33% Women's Reservation" */
  title: string;
  /** Concise title for 2-line in-game reveal heading. */
  gameplayTitle?: string;
  /** Concise single-line gameplay summary (never truncated, no repeated category/year). */
  shortGameplayText?: string;
  /** One-line, neutral summary for the 2-line in-game reveal (max ~120 chars). */
  shortLine: string;
  /** What was originally committed / what the controversy is about. */
  originalCommitment: string;
  sourceYear: number;
  sourceName: string;
  sourceUrl: string;
  deadline?: string;
  deliveryStatus: DeliveryStatus;
  /** Timeline / evidence bullets (\"What happened afterwards?\"). */
  evidence: string[];
  evidenceSummary: string;
  governmentPosition?: string;
  criticalAssessment?: string;
  lastVerified: string;
  /** Controversy cards stop appearing after this date until re-verified. */
  reviewBy: string;
  reviewStatus: ReviewStatus;
}

export const STATUS_LABELS: Record<DeliveryStatus, string> = {
  unfulfilled: "Not yet delivered",
  partially_delivered: "Partially delivered",
  in_progress: "Implementation pending",
  disputed: "Delivery disputed",
  implemented: "Implemented",
  not_yet_assessable: "Slogan reference",
};

export const BENCHMARK_DATE = "2026-12-06";

const MANIFESTO_2014 = "https://library.bjp.org/jspui/handle/123456789/252";
const BBC_REPORT_CARD =
  "https://news.files.bbci.co.uk/include/vjsthasia/386-modi-report-card/english/app/test--news-app.html";
const PRS = "https://prsindia.org/";
const SUPREME_COURT = "https://www.sci.gov.in/";

export const POLITICAL_CARDS: PoliticalCard[] = [
  {
    id: "womens-reservation",
    type: "manifesto_promise",
    title: "33% Women's Reservation",
    gameplayTitle: "Women's Reservation",
    shortGameplayText: "Law passed in 2023; election rollout still pending.",
    shortLine:
      "33% reservation for women in Parliament and assemblies was promised in 2014; a law passed in 2023, but it has not yet taken effect in elections.",
    originalCommitment:
      "BJP Election Manifesto 2014 committed to 33% reservation for women in Parliament and state assemblies through a constitutional amendment.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "in_progress",
    evidence: [
      "2023: The Constitution (106th Amendment) Act was enacted, providing for reservation after a future census and delimitation.",
      "The reservation's operation remains linked to census and delimitation processes rather than an immediate election cycle.",
      "As of 6 December 2026, further implementation steps are still required before it applies in elections.",
    ],
    evidenceSummary:
      "Primary source: BJP 2014 manifesto. Legislative status: PRS Legislative Research and parliamentary reporting. This is a delivery-status assessment — the law passed, but implementation in elections is pending.",
    governmentPosition:
      "The government says the constitutional amendment fulfils the commitment and that implementation follows the census and delimitation sequence set out in the law.",
    criticalAssessment:
      "Critics argue the census/delimitation linkage delays the benefit beyond the original commitment's intent.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "black-money",
    type: "manifesto_promise",
    title: "Black Money Recovery",
    gameplayTitle: "Black Money",
    shortGameplayText: "SIT & 2015 Act passed; recovery unquantified.",
    shortLine:
      "The 2014 manifesto promised action on foreign undisclosed assets; institutions and laws were created, but a total recovery figure remains unquantified.",
    originalCommitment:
      "The 2014 manifesto promised to track down foreign undisclosed assets, set up a task force, and initiate proceedings to bring money back.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "partially_delivered",
    evidence: [
      "2014: A Special Investigation Team (SIT) on black money was constituted following Supreme Court monitoring.",
      "2015: The Undisclosed Foreign Income and Assets Act created a compliance and penalty framework.",
      "No official figure establishes the total quantum of undisclosed foreign assets or amounts recovered against the original commitment.",
    ],
    evidenceSummary:
      "Institutional and legal steps are documented; whether the commitment's recovery goal was met cannot be established from published figures alone. See also the BBC's 2019 manifesto report card.",
    governmentPosition:
      "The government points to the SIT, the 2015 Act, and disclosures under compliance windows as concrete steps taken.",
    criticalAssessment:
      "Critics note that estimates of undisclosed offshore wealth vary widely and that recovered amounts remain contested.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "employment",
    type: "manifesto_promise",
    title: "Employment & Job Creation",
    gameplayTitle: "Jobs & Employment",
    shortGameplayText: "Broad manifesto pledge; job outcomes remain disputed.",
    shortLine:
      "The 2014 manifesto prioritised job creation — the often-quoted '2 crore jobs a year' figure does not appear in the manifesto text. Job outcomes remain disputed.",
    originalCommitment:
      "The 2014 manifesto committed to prioritising employment generation and skill development. It did not state a numerical annual jobs target.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "disputed",
    evidence: [
      "The '2 crore jobs per year' figure is frequently attributed to the 2014 manifesto but does not appear in its text; the manifesto made a broader job-creation commitment.",
      "Official surveys and independent analyses have reached differing conclusions about employment trends over the period.",
      "The BBC's 2019 report card classified employment among the manifesto items it assessed as in progress rather than fulfilled.",
    ],
    evidenceSummary:
      "Because the original commitment was directional (prioritise jobs) rather than a precise numeric target, delivery assessment depends on which employment data series is used.",
    governmentPosition:
      "The government cites skill programmes, self-employment schemes and formal-sector payroll data as evidence of progress.",
    criticalAssessment:
      "Critics cite unemployment surveys and informal-sector data to argue job creation fell short of expectations.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "farmers-profitability",
    type: "manifesto_promise",
    title: "Farmers' Profitability",
    gameplayTitle: "Farm Profitability",
    shortGameplayText: "50% over cost pledged; formula remains disputed.",
    shortLine:
      "The 2014 manifesto promised to raise agricultural profitability by at least 50% over production costs; how this was measured remains disputed.",
    originalCommitment:
      "The 2014 manifesto stated agricultural profitability would be increased by at least 50% over production costs.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "disputed",
    evidence: [
      "2018: The government announced a minimum support price (MSP) formula aimed at 50% over the cost of production (A2+FL basis).",
      "Farmer organisations and economists have disputed which cost definition applies and whether realised prices matched the announcement.",
    ],
    evidenceSummary:
      "The original commitment (2014 manifesto) and the later MSP announcement (2018) are distinct; assessments of whether the 50% margin was realised depend on the cost measure used.",
    governmentPosition:
      "The government says MSP increases and income-support payments raised farm profitability.",
    criticalAssessment:
      "Critics argue input-cost inflation and price realisations left many farmers short of the promised margin.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "doubling-farmers-income",
    type: "campaign_commitment",
    title: "Doubling Farmers' Income by 2022",
    gameplayTitle: "Double Farm Income",
    shortGameplayText: "2022 target passed; real gains remain disputed.",
    shortLine:
      "Doubling farm income by 2022 was announced in 2016 (not in the 2014 manifesto). The target year has passed; the outcome is assessed differently by different data.",
    originalCommitment:
      "In 2016 the Prime Minister announced the objective of doubling farmers' income by 2022. This was a campaign-period announcement, not a 2014 manifesto pledge.",
    sourceYear: 2016,
    sourceName: "Prime Minister's announcement, 2016",
    sourceUrl: BBC_REPORT_CARD,
    deadline: "2022",
    deliveryStatus: "disputed",
    evidence: [
      "2016: The doubling-by-2022 objective was announced, five years ahead of the target year.",
      "2022: The target year passed without an official declaration of the objective's achievement against a single agreed baseline.",
      "Assessments of farm income change depend on the baseline year and whether income is measured nominally or in real terms.",
    ],
    evidenceSummary:
      "Keep the sources distinct: the 2014 manifesto spoke of agricultural profitability; 'doubling by 2022' came from a 2016 announcement.",
    governmentPosition:
      "The government cites income-support transfers and higher MSPs as steps toward the objective.",
    criticalAssessment:
      "Critics point to input costs and indebtedness data to argue incomes did not double in real terms for most cultivators.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "clean-ganga",
    type: "manifesto_promise",
    title: "Clean Ganga — 'Har Har Gange'",
    gameplayTitle: "Clean Ganga",
    shortGameplayText: "Namami Gange began in 2015; cleanup continues.",
    shortLine:
      "River cleaning featured in the 2014 campaign; the Namami Gange programme began in 2015 and work continues, with water-quality outcomes still assessed.",
    originalCommitment:
      "The 2014 manifesto and campaign committed to rejuvenating the Ganga river system.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "in_progress",
    evidence: [
      "2015: The Namami Gange mission was launched with central funding for sewage treatment, industrial-effluent control and riverfront work.",
      "Ongoing official and independent assessments continue to track faecal coliform levels and treatment capacity against river stretches.",
    ],
    evidenceSummary:
      "A programme was launched and funded; river water-quality outcomes are measured continuously and remain a work in progress.",
    governmentPosition:
      "The government highlights treatment plants built and stretches where water quality has improved.",
    criticalAssessment:
      "Critics cite stretches where pollution loads remain high and treatment capacity lags sewage generation.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "national-agriculture-market",
    type: "manifesto_promise",
    title: "National Agriculture Market",
    gameplayTitle: "Farm Market (eNAM)",
    shortGameplayText: "eNAM launched 2016; most trade stays offline.",
    shortLine:
      "A national farm market was in the 2014 manifesto; the eNAM platform launched in 2016. Whether it transformed farm-gate prices is assessed separately.",
    originalCommitment:
      "The 2014 manifesto proposed developing a national agriculture market to connect farmers to buyers across mandis.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "implemented",
    evidence: [
      "2016: The electronic National Agriculture Market (eNAM) platform was launched.",
      "States joined with varying levels of online trading; assessments of price benefits to farmers differ by study.",
    ],
    evidenceSummary:
      "'Implemented' here refers to the launch of the initiative. Outcomes (price discovery, farmer incomes) require separate assessment.",
    governmentPosition:
      "The government presents eNAM integration and online trade volumes as delivery of the manifesto item.",
    criticalAssessment:
      "Critics note uneven state participation and that most farm trade continues offline.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "smart-cities",
    type: "manifesto_promise",
    title: "Smart Cities",
    gameplayTitle: "100 Smart Cities",
    shortGameplayText: "Launched in 2015; city delivery remains uneven.",
    shortLine:
      "100 smart cities were promised in the 2014 campaign; the Smart Cities Mission launched in 2015, with projects delivered unevenly across cities.",
    originalCommitment:
      "The 2014 campaign promised to develop 100 smart cities across India.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "partially_delivered",
    evidence: [
      "2015: The Smart Cities Mission was launched; 100 cities were eventually selected in rounds.",
      "Mission deadlines were extended more than once, and city-level completion was reported as uneven.",
    ],
    evidenceSummary:
      "The mission existed and cities were selected; the pace and quality of delivered projects varied considerably by city.",
    governmentPosition:
      "The government cites projects completed under the mission across selected cities.",
    criticalAssessment:
      "Critics point to repeated deadline extensions and uneven on-ground outcomes outside showcase areas.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "bullet-train",
    type: "manifesto_promise",
    title: "Bullet Train / High-Speed Rail",
    gameplayTitle: "High-Speed Rail",
    shortGameplayText: "Mumbai–Ahmedabad rail still under construction.",
    shortLine:
      "High-speed rail corridors were in the 2014 manifesto; the Mumbai–Ahmedabad bullet train project was sanctioned in 2015 and remains under construction.",
    originalCommitment:
      "The 2014 manifesto promised high-speed rail/high-speed corridors linking major cities.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deadline: "Project completion pending",
    deliveryStatus: "in_progress",
    evidence: [
      "2015: The Mumbai–Ahmedabad high-speed rail project was sanctioned with Japanese technical and financial cooperation.",
      "Construction has proceeded in sections; the original completion timeline has slipped.",
    ],
    evidenceSummary:
      "Sanction and construction are factual; completion has not yet occurred, so the commitment remains in progress.",
    governmentPosition:
      "The government says the project demonstrates commitment to high-speed rail and will be completed in phases.",
    criticalAssessment:
      "Critics raise cost, land acquisition and timeline concerns.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "housing-for-all",
    type: "manifesto_promise",
    title: "Housing for All",
    gameplayTitle: "Housing for All",
    shortGameplayText: "PMAY scaled since 2015; urban deadline extended.",
    shortLine:
      "Housing for All was a 2014 manifesto commitment; the PMAY programme launched in 2015 has sanctioned and completed houses on a large scale, with the urban target extended.",
    originalCommitment:
      "The 2014 manifesto committed to a 'Housing for All' programme, including urban housing by 2022.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deadline: "2022 (later extended)",
    deliveryStatus: "partially_delivered",
    evidence: [
      "2015: Pradhan Mantri Awas Yojana (urban and rural) was launched.",
      "The government reports houses sanctioned and completed in large numbers; the urban mission's horizon was extended beyond 2022.",
    ],
    evidenceSummary:
      "Large-scale delivery is documented; 'housing for all' as a completed end-state has not been declared, and timelines were extended.",
    governmentPosition:
      "The government cites sanction/completion counts as delivery at scale.",
    criticalAssessment:
      "Critics examine beneficiary eligibility, construction quality and remaining housing shortages.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "achhe-din",
    type: "campaign_commitment",
    title: "Achhe Din (Good Days)",
    gameplayTitle: "Achhe Din Slogan",
    shortGameplayText: "2014 campaign slogan; not a single pledge.",
    shortLine:
      "'Achhe Din' was the defining 2014 campaign slogan — a broad promise of better times, not a single measurable pledge. Here it is, labelled as a slogan.",
    originalCommitment:
      "'Achhe Din Aane Wale Hain' (good days are coming) was the central slogan of the 2014 election campaign, expressing a general expectation of improvement.",
    sourceYear: 2014,
    sourceName: "BJP 2014 election campaign",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "not_yet_assessable",
    evidence: [
      "The slogan carried no number, deadline or single policy — it must be judged against the specific manifesto items it accompanied.",
      "This card is included as a slogan reference, not as a quantified unfulfilled promise.",
    ],
    evidenceSummary:
      "Slogans are not schemes. This game treats 'Achhe Din' as campaign language and points players to the underlying manifesto commitments (other cards) for assessment.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "lokpal",
    type: "manifesto_promise",
    title: "Lokpal & Anti-Corruption",
    gameplayTitle: "Lokpal Institution",
    shortGameplayText: "Appointed in 2019 after delay; impact still debated.",
    shortLine:
      "A strong Lokpal featured in the 2014 manifesto; the Lokpal was finally appointed in 2019, years after the law passed, and its functioning is debated.",
    originalCommitment:
      "The 2014 manifesto promised strong anti-corruption institutions including an effective Lokpal.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "partially_delivered",
    evidence: [
      "2013: The Lokpal and Lokayuktas Act was enacted before the 2014 manifesto.",
      "2019: The first Lokpal was appointed, followed by members; the appointment process itself had been delayed for years.",
      "Assessments of the Lokpal's independence and effectiveness continue to differ.",
    ],
    evidenceSummary:
      "An institution now exists, but both the long delay to appointment and ongoing effectiveness debates mean this is not a simple 'delivered' story.",
    governmentPosition:
      "The government says the Lokpal's constitution fulfils the institutional commitment.",
    criticalAssessment:
      "Critics cite appointment delays, selection-process concerns and limited public reporting of outcomes.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "digital-india",
    type: "manifesto_promise",
    title: "Digital India",
    gameplayTitle: "Digital India",
    shortGameplayText: "Platforms expanded; access gaps still debated.",
    shortLine:
      "Digital infrastructure was a 2014 manifesto theme; the Digital India programme launched in 2015 and digital public infrastructure has since expanded widely.",
    originalCommitment:
      "The 2014 manifesto emphasised digital infrastructure, e-governance and technology-led development.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "in_progress",
    evidence: [
      "2015: The Digital India programme was launched.",
      "Identity, payments and service-delivery platforms expanded substantially in subsequent years; access and exclusion concerns continue to be reported.",
    ],
    evidenceSummary:
      "The programme and platforms are real and expanding; the breadth of benefits and remaining access gaps are assessed continuously.",
    governmentPosition:
      "The government highlights transaction volumes and digital service adoption as delivery.",
    criticalAssessment:
      "Critics raise connectivity gaps, authentication failures and privacy safeguards (see the data-protection controversy card).",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "make-in-india",
    type: "campaign_commitment",
    title: "Make in India",
    gameplayTitle: "Make in India",
    shortGameplayText: "Launched 2014; manufacturing GDP share debated.",
    shortLine:
      "'Make in India' launched in September 2014 to boost manufacturing. Manufacturing's share of the economy has been debated ever since.",
    originalCommitment:
      "The September 2014 'Make in India' initiative aimed to make India a global manufacturing hub, increasing manufacturing's share of GDP.",
    sourceYear: 2014,
    sourceName: "Make in India initiative, 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "in_progress",
    evidence: [
      "2014: The initiative was launched with sector-specific targets.",
      "Successive assessments have debated whether manufacturing's GDP share and exports rose to the levels aimed at.",
    ],
    evidenceSummary:
      "The initiative exists and manufacturing policy continues through later schemes; whether the original ambition was achieved is assessed differently across data series.",
    governmentPosition:
      "The government cites production-linked incentives and investment announcements as progress.",
    criticalAssessment:
      "Critics note manufacturing's GDP share has remained broadly flat in several assessments.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "swachh-bharat",
    type: "manifesto_promise",
    title: "Swachh Bharat (Clean India)",
    gameplayTitle: "Swachh Bharat",
    shortGameplayText: "ODF declared 2019; sustained usage varies.",
    shortLine:
      "Sanitation featured in the 2014 manifesto; the Swachh Bharat Mission launched in October 2014 and India declared itself open-defecation-free in 2019.",
    originalCommitment:
      "The 2014 manifesto committed to a national sanitation drive ending open defecation.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "partially_delivered",
    evidence: [
      "2014: Swachh Bharat Mission launched; toilet construction scaled up nationally.",
      "2019: The government declared rural India open-defecation-free.",
      "Independent surveys have examined toilet usage and sustainability with mixed findings by state.",
    ],
    evidenceSummary:
      "Construction at scale and the 2019 declaration are documented; sustained usage and waste-management outcomes vary and continue to be surveyed.",
    governmentPosition:
      "The government presents construction counts and the ODF declaration as delivery.",
    criticalAssessment:
      "Critics point to surveys showing continued open defecation in some areas and unresolved waste management.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "ram-temple",
    type: "manifesto_promise",
    title: "Ram Temple at Ayodhya",
    gameplayTitle: "Ram Temple, Ayodhya",
    shortGameplayText: "2019 court ruling; consecrated in Jan 2024.",
    shortLine:
      "The 2014 manifesto promised to explore constitutional means for a Ram temple at Ayodhya. The Supreme Court ruled in 2019 and the temple was consecrated in 2024.",
    originalCommitment:
      "The 2014 manifesto stated the party would explore all possibilities within the constitutional framework for a grand Ram temple at Ayodhya.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "implemented",
    evidence: [
      "2019: The Supreme Court delivered its judgment allotting the disputed site for temple construction.",
      "2024: The temple was consecrated in a ceremony attended by the Prime Minister; construction of the complex continued thereafter.",
    ],
    evidenceSummary:
      "Timeline is a matter of public record: manifesto commitment (2014), court judgment (2019), consecration (2024).",
    governmentPosition:
      "The government and supporting organisations present the consecration as fulfilment of a long-standing commitment.",
    criticalAssessment:
      "The temple's construction occurred through a court-directed process; debate continues over related governance and commemoration questions.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  {
    id: "one-rank-one-pension",
    type: "manifesto_promise",
    title: "One Rank One Pension (OROP)",
    gameplayTitle: "OROP for Veterans",
    shortGameplayText: "Modified scheme from 2015; parity formula disputed.",
    shortLine:
      "OROP for veterans was promised in 2014; a modified scheme was implemented from 2015, and veterans' groups continue to dispute its adequacy.",
    originalCommitment:
      "The 2014 manifesto promised implementation of One Rank One Pension for ex-servicemen.",
    sourceYear: 2014,
    sourceName: "BJP Election Manifesto 2014",
    sourceUrl: MANIFESTO_2014,
    deliveryStatus: "partially_delivered",
    evidence: [
      "2015: The government announced OROP implementation with periodic revision, rather than immediate parity as demanded by protesting veterans.",
      "2019 and 2022: Revisions were announced after review exercises; veterans' groups have continued to contest the formula.",
    ],
    evidenceSummary:
      "A scheme was implemented, but its design differs from the demand as articulated by veterans' organisations — hence 'partially delivered'.",
    governmentPosition:
      "The government says OROP has been implemented and revised, benefiting pensioners.",
    criticalAssessment:
      "Veterans' groups argue the implemented formula falls short of the promised principle.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-06-30",
    reviewStatus: "verified",
  },
  /* ---------------- Current controversies (separate type; never "broken promises") ---------------- */
  {
    id: "controversy-electoral-bonds",
    type: "current_controversy",
    title: "Electoral Bonds",
    gameplayTitle: "Electoral Bonds",
    shortGameplayText: "Struck down by Supreme Court in Feb 2024.",
    shortLine:
      "Current controversy (2018–2024): anonymous election funding via electoral bonds. The Supreme Court struck the scheme down in February 2024.",
    originalCommitment:
      "A political-funding controversy, not a manifesto promise: electoral bonds (introduced 2018) allowed anonymous donations to political parties via bank instruments.",
    sourceYear: 2018,
    sourceName: "Supreme Court of India — judgment striking down electoral bonds, Feb 2024",
    sourceUrl: SUPREME_COURT,
    deliveryStatus: "disputed",
    evidence: [
      "2018: The electoral bond scheme was introduced through the Finance Act route.",
      "Feb 2024: The Supreme Court unanimously struck down the scheme and the associated amendments, citing voters' right to information.",
      "Donation data was subsequently directed to be published by the State Bank of India through the Election Commission.",
    ],
    evidenceSummary:
      "This is a closed legal episode but an ongoing political debate about political funding transparency. Allegations are attributed; the court's holding is a matter of record.",
    governmentPosition:
      "The government had defended bonds as channelling donations through banking instruments and reducing cash-based funding.",
    criticalAssessment:
      "Critics and the Court's reasoning held that anonymity of large donations undermined informed voting and favoured incumbents.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-03-31",
    reviewStatus: "verified",
  },
  {
    id: "controversy-manipur",
    type: "current_controversy",
    title: "Manipur Violence & Accountability",
    gameplayTitle: "Manipur Violence",
    shortGameplayText: "2023 conflict; relief & justice contested.",
    shortLine:
      "Current controversy (2023 onwards): ethnic violence in Manipur killed hundreds according to official and media reports; security, accountability and rehabilitation remain contested.",
    originalCommitment:
      "A governance controversy, not a promise: ethnic violence broke out in Manipur in May 2023 following a High Court directive controversy regarding Scheduled Tribe status.",
    sourceYear: 2023,
    sourceName: "Government/PRS and national reporting on Manipur, 2023 onwards",
    sourceUrl: PRS,
    deliveryStatus: "disputed",
    evidence: [
      "May 2023 onwards: Large-scale ethnic violence in Manipur resulted in deaths, injuries and mass displacement, per official statements and reporting.",
      "Relief, rehabilitation and prosecution processes have continued with contested pace and completeness.",
    ],
    evidenceSummary:
      "Casualty and displacement figures vary by source and date; this card reports the existence and broad contours of the controversy without presenting any allegation as established fact.",
    governmentPosition:
      "The government says security forces were deployed, arrests have been made, and normalisation is under way.",
    criticalAssessment:
      "Critics, including opposition parties and civil-society groups, say accountability and rehabilitation have been inadequate.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-03-31",
    reviewStatus: "verified",
  },
  {
    id: "controversy-data-protection",
    type: "current_controversy",
    title: "Data Protection & Privacy",
    gameplayTitle: "Data Protection Act",
    shortGameplayText: "DPDP Act passed in 2023; state exemptions debated.",
    shortLine:
      "Current controversy: India's DPDP Act (2023) created a data-protection framework; government exemptions and enforcement independence remain debated.",
    originalCommitment:
      "A policy controversy, not a promise: the Digital Personal Data Protection Act was enacted in 2023 after years of drafts.",
    sourceYear: 2023,
    sourceName: "Digital Personal Data Protection Act 2023; PRS Legislative Research",
    sourceUrl: PRS,
    deliveryStatus: "disputed",
    evidence: [
      "2023: Parliament enacted the DPDP Act, India's first comprehensive personal-data protection law.",
      "Debate continues over the breadth of state exemptions and the design of the Data Protection Board.",
    ],
    evidenceSummary:
      "The Act's existence is factual; the controversy concerns safeguards, exemptions and enforcement — positions are attributed on both sides.",
    governmentPosition:
      "The government says the Act balances citizens' rights with innovation and national security, and that exemptions are narrowly framed.",
    criticalAssessment:
      "Privacy advocates argue broad exemptions for state agencies weaken the law's protections.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-03-31",
    reviewStatus: "verified",
  },
  {
    id: "controversy-parliamentary-scrutiny",
    type: "current_controversy",
    title: "Parliamentary Scrutiny Debate",
    gameplayTitle: "Parliament Scrutiny",
    shortGameplayText: "Bills passing without committee review debated.",
    shortLine:
      "Current controversy: critics say major bills increasingly pass with limited debate or committee scrutiny; the government says business follows parliamentary rules.",
    originalCommitment:
      "An ongoing governance debate, not a promise: the pace and depth of parliamentary scrutiny of legislation.",
    sourceYear: 2014,
    sourceName: "PRS Legislative Research — parliamentary data",
    sourceUrl: PRS,
    deliveryStatus: "disputed",
    evidence: [
      "PRS Legislative Research tracks sitting days, bills passed and committee referrals across Lok Sabhas.",
      "Opposition members have repeatedly raised objections about bills being passed without discussion or committee referral.",
    ],
    evidenceSummary:
      "Quantitative tracking (PRS) is published openly; interpretations of whether scrutiny has declined are contested politically.",
    governmentPosition:
      "The government says legislative business is conducted as per rules and that opposition disruption contributes to reduced debate time.",
    criticalAssessment:
      "Critics, citing PRS data on sittings and referrals, argue scrutiny of major legislation has weakened.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-03-31",
    reviewStatus: "verified",
  },
  /* ---------------- Draft — NOT published until re-verified ---------------- */
  {
    id: "controversy-delimitation-2026-DRAFT",
    type: "current_controversy",
    title: "Delimitation Debate (DRAFT — do not publish)",
    shortLine:
      "DRAFT: December 2026 delimitation claims must be re-verified against official legislative records before any publication.",
    originalCommitment:
      "DRAFT ITEM — withheld from the game. Earlier drafting asserted December 2026 delimitation legislation; per the editorial policy these assertions must be re-verified against official Sansad/PRS records (passage, census basis, ratification and assent status) before publication. Do not publish from draft text.",
    sourceYear: 2026,
    sourceName: "TO BE VERIFIED against official legislative records",
    sourceUrl: PRS,
    deliveryStatus: "not_yet_assessable",
    evidence: ["Unverified draft — excluded by PoliticalContentManager (reviewStatus != verified)."],
    evidenceSummary: "Excluded from publication. See docs/POLITICAL_CONTENT_POLICY.md.",
    lastVerified: BENCHMARK_DATE,
    reviewBy: "2027-01-31",
    reviewStatus: "draft",
  },
];

/** Human-facing kicker for a card. */
export function cardKicker(card: PoliticalCard): string {
  return card.type === "current_controversy" ? "CURRENT CONTROVERSY" : "PROMISE REVEALED";
}

/** Short status text for badges/toast. */
export function statusShortLabel(card: PoliticalCard): string {
  if (card.type === "current_controversy") return "Current issue";
  return STATUS_LABELS[card.deliveryStatus];
}

/** Project a full PoliticalCard into the compact gameplay reveal structure. */
export function toPoliticalReveal(card: PoliticalCard): PoliticalReveal {
  return {
    title: card.gameplayTitle ?? card.title,
    category: cardKicker(card),
    year: card.sourceYear,
    shortGameplayText: card.shortGameplayText ?? card.shortLine,
    fullExplanation: card.evidenceSummary,
    deliveryStatus: statusShortLabel(card),
    sourceUrl: card.sourceUrl,
  };
}

export function isPublishable(card: PoliticalCard, todayIso: string): boolean {
  if (card.reviewStatus !== "verified") return false;
  // Expired controversies stop appearing as "current".
  if (card.type === "current_controversy" && card.reviewBy < todayIso) return false;
  return true;
}
