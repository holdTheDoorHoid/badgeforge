# Visitor badges, guard checking routine, and hologram (DOVID) specification: sourced notes

Retrieved: 2026-12-14 (all sources below were opened on this date unless marked otherwise).

## How to read these notes

- Each finding = plain statement of the fact, then `Title | URL`, then (sometimes) a short verbatim quote.
- **Every source listed without a marker was opened and the passage read** (raw page or PDF text extracted and searched, not a search-engine summary).
- **SNIPPET ONLY** = seen only in a search-result summary; the page was not opened or refused the fetch. Do not show these to users without re-verifying.
- **ABSTRACT ONLY** = journal abstract read (via PubMed or OpenAlex); full text not opened.
- **ARCHIVE** = live site refused automated reading; the copy read is the web.archive.org capture at the URL given.
- **NOT FOUND** = looked for, no source obtained. Nothing has been filled in from general knowledge.
- **(arithmetic)** = a figure I derived by dividing two published numbers; not itself published.
- Verbatim quotes are given only for public-domain or openly licensed sources (US federal documents and patents, UK OGL pages, CC-BY papers, Wikipedia). Everything else (AAMVA, ICAO, PCI DSS, PRADO, NPSA, ProtectUK, ECB, vendors, paywalled abstracts) is paraphrased; numbers and defined terms are carried over exactly.
- Face-matching papers in B.4 were located with the PubMed tools; per PubMed terms each carries its DOI link.

Sites that refused automated reading in this session (HTTP 403 unless stated): consilium.europa.eu (PRADO; read via archive), icao.int (read via archive), npsa.gov.uk (one PDF read via archive; visitor-policy page has no archive capture), cisa.gov (one page read via archive), pcisecuritystandards.org, bradyid.com, barcodesinc.com, fishersci.com, securitysales.com, jointcommission.org, onlinelibrary.wiley.com, photonics.com, instantcard.net, idcardgroup.com. ihma.org redirected to an unrelated domain and was not read. novavisioninc.com and nightsearcher.co.uk returned 404 for the URLs tried.

---

## A. Visitor, contractor and temporary badges: best practice

### A.1 What a visitor pass should show and how it should differ from a staff pass

**A.1.1 PCI DSS v4.0.1 requirement 9.3.2 (visitor access to the cardholder data environment).** Four elements: visitors are authorised before entry; escorted at all times; clearly identified and given a badge or other identification that expires; and the badge or identification visibly distinguishes visitors from personnel. Testing procedure 9.3.2.c checks that the visitor badge does not permit unescorted access; 9.3.2.e checks the badge and the badging system to confirm expiry.
- Caveat: read on two third-party mirrors of the standard, which agree with each other. The official PCI SSC document library returned 403 (licence-gated), so the wording is not verified against the primary PDF.
- 9.3.2 – WithPCI (reproduces requirement, testing procedures, purpose) | https://withpci.pages.dev/requirements/9/9.3/9.3.2
- PCI DSS v4.0.1 9.3.2 – Cloudaware compliance catalogue | https://ce.prod.cloudaware.com/frameworks/pci-dss-v4.0.1/09/03/02

**A.1.2 PCI DSS v4.0.1 requirement 9.3.3.** Visitor badges or identification are surrendered or deactivated before the visitor leaves, or at the date of expiry. (Same caveat as A.1.1.)
- PCI DSS v4.0.1 9.3.3 – Cloudaware compliance catalogue | https://ce.prod.cloudaware.com/frameworks/pci-dss-v4.0.1/09/03/03/

**A.1.3 UK ProtectUK (counter-terrorism policing / NaCTSO), Tactic DB6.** All staff and visitors should wear ID passes on site; visitors sign in, are issued a pass, need a legitimate reason and a sponsor who is responsible for them, including escorting. Organisations should consider whether visitor passes can be clearly distinguished from staff badges. All passes are returned to reception or a named person before leaving. The page does not prescribe a colour, shape, orientation or wording.
- Tactic DB6: Ensure all staff are challenged and their ID checked – ProtectUK | https://www.protectuk.police.uk/tactic-db6-ensure-all-staff-are-challenged-and-their-id-checked

**A.1.4 UK ProtectUK, Tactic DB3.** Visitors and contractors should give at least 24 hours' notice so that screening and "pre-prepared, individual" visitor and vehicle passes can be made ready; the identity check should be able to confirm identity, employment status, nationality, who is being visited and the purpose. Passes are displayed prominently at all times.
- Tactic DB3: Ensure that all visitors and contractors provide at least 24 hours' notice prior to attendance – ProtectUK | https://www.protectuk.police.uk/tactic-db3-ensure-all-visitors-and-contractors-provide-least-24-hours-notice-prior-attendance

**A.1.5 UK ProtectUK, access control guidance.** Only the access-control manager or deputy should issue passes; passes are signed for once identity is confirmed; out of hours a security supervisor may issue temporary passes by exception, the visitor should be escorted, and temporary passes must be of limited duration. Staff and visitors should only get access to areas needed for their role, and passes may vary in type by area.
- Access control – ProtectUK | https://www.protectuk.police.uk/advice-and-guidance/risk/access-control

**A.1.6 US airports, 49 CFR 1542.211 (TSA).** Personnel ID media must show a full-face image, full name, employer and ID number, clearly indicate scope of access and movement privileges, clearly indicate an expiration date, and be big enough to be seen for challenge. Temporary ID media must be retrievable, authorised for a limited time only, and visibly distinct from other ID media with a clearly displayed expiry date. People without unescorted access authority must be continuously accompanied or monitored by someone who has it.
- 49 CFR § 1542.211 Identification systems (eCFR, version dated 2025-01-01) | https://www.ecfr.gov/api/versioner/v1/full/2025-01-01/title-49.xml?part=1542&section=1542.211
- Quote: "temporary media are distinct from other identification media and clearly display an expiration date"
- Quote: "readily observable for challenge purposes"

**A.1.7 US federal PIV card (FIPS 201-3): affiliation is coded by colour AND by text AND by a letter.** Zone 15F background colour: blue = foreign national, white = government employee, green = contractor (foreign national takes precedence); Zone 18F repeats the code as a letter B/W/G in a white circle; Zone 8F prints the affiliation in words (examples given: Employee, Contractor, Active Duty, Civilian). FIPS 201-3 covers employees and contractors; it contains no visitor-badge design rules (the only "temporary credential" mention is a scope note).
- FIPS 201-3, Personal Identity Verification (PIV) of Federal Employees and Contractors, January 2022, §4.1.4.1 | https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.201-3.pdf
- Quote: "Foreign national color-coding has precedence over government employee and contractor color-coding."

**A.1.8 NIST SP 800-53 Rev. 5.** PE-2 says people holding permanent physical-access credentials are not considered visitors. PE-3(d) requires escorting visitors and controlling visitor activity in organisation-defined circumstances. PE-2(3) restricts unescorted access to people with the required clearance/authorisation/need.
- NIST SP 800-53 Rev. 5, Security and Privacy Controls, PE family | https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf
- Quote: "Escort visitors and control visitor activity"

**A.1.9 US Department of Energy HQ escort procedure.** Visitors receive a special visitor's badge at reception, display it above the waist, and must not lend or transfer it. Escort ratio: at most 1 escort to 5 visitors, and at most 1 cleared escort to 3 visitors in security areas. The escort makes sure the badge is returned to a guard post at the end of the visit.
- Escort Procedures for Visitors – US DOE (PDF, posted 2024-04) | https://www.energy.gov/sites/default/files/2024-04/Escort%20Procedures%20for%20Visitors.pdf
- Quote: "no greater than 1 escort to 5 visitors"

**A.1.10 US National Institutes of Health visitor policy (non-US-person visitors).** Visitors need a host; escort-to-visitor ratio at least one escort per five visitors inside NIH facilities (except public areas); visitor badges worn above the waist, on the front torso, in full view.
- NIH Policy Manual 0008 – NIH Non-U.S. Person Visitor Access Policy | https://policymanual.nih.gov/0008
- Quote: "Badges must be worn above the waist, front torso, in full view"

**A.1.11 Schools (UK, NSPCC Learning).** Give visitors a badge or pass that clearly identifies them as a visitor and is visible at all times; staff should politely challenge visitors without one; best practice is never to leave unchecked visitors unsupervised.
- School visitors – NSPCC Learning | https://learning.nspcc.org.uk/safeguarding-child-protection-schools/school-visitors

**A.1.12 Schools – lanyard/badge colour as supervision level.** Individual UK schools and trusts publish two-colour lanyard schemes separating visitors who must be accompanied from those who need not be; these are local choices, no national DfE colour rule was found. **SNIPPET ONLY** (pages not opened).
- Visitors – Learning without Limits Academy Trust | https://lwlat.org.uk/Visitors
- Visiting Queenswood and the Lanyard System | https://queenswood.org/life-at-q/safeguarding/visiting-queenswood-and-the-lanyard-system

**A.1.13 Healthcare (US).** An IAHSS Foundation survey of hospital security leaders found 62.0% of the 121 respondents who described their practices issue visitors with badges or passes, and 57.0% require sign-in or registration; these were the only two practices reported by more than half.
- The Effectiveness of Visitor Management in Hospitals – IAHSS Foundation, RS-19-01, 8 May 2019 | https://iahssf.org/assets/IAHSS-Foundation-Visitor-Management-002.pdf

**A.1.14 Healthcare – Joint Commission.** The Joint Commission FAQ on ID badges reportedly says there is no specific requirement for photo ID or for particular badge content; the organisation decides who needs identification and how. **SNIPPET ONLY** (jointcommission.org returned 403).
- Security – ID Badges (Joint Commission standards FAQ) | https://jointcommission.org/standards/standard-faqs/home-care/environment-of-care-ec/000001223

**A.1.15 Items looked for and NOT FOUND**
- ISO/IEC 27002:2022 control 7.2 (physical entry) verbatim wording on visitor badges: **NOT FOUND** (standard is paywalled; the one secondary page opened, isms.online, only says the implementation guidance covers personnel, visitors and delivery people and does not reproduce it).
  - ISO 27002:2022 Control 7.2 Physical Entry – ISMS.online | https://www.isms.online/iso-27002/control-7-2-physical-entry/
- NPSA / former CPNI visitor-pass design guidance (colour, shape, orientation): **NOT FOUND** (npsa.gov.uk 403; no archive capture of the visitor-security-policy page).
- CISA / DHS Interagency Security Committee facility-access or visitor-badge guidance: **NOT FOUND** (cisa.gov 403 on the ISC PDF tried).
- HSPD-12 visitor handling: **NOT FOUND** beyond FIPS 201-3 being silent on visitors (A.1.7).
- ASIS guidance: **NOT FOUND** (not searched in depth; ASIS standards are paywalled).
- SOC 2 wording on visitor badges: **NOT FOUND**.
- Any authority prescribing the word VISITOR, "escort required" wording, a specific colour, shape or orientation, printing the host name, photo vs no photo, or serial numbering on the visitor pass: **NOT FOUND**. Authorities read require the outcome (visibly distinct, expires, identifies the visitor) but leave the design to the organisation.

### A.2 Self-expiring (time-expiring) visitor badges

**A.2.1 Mechanism (patent).** A two-layer construction: the top layer is an adhesive label and the bottom layer carries a migrating ink or dye. Pressing them together activates the badge; the adhesive dissolves the dye, which then diffuses through the top label at a controlled rate until the colour change shows on the front.
- US 7,263,037 B2, One piece self-expiring security badge or label – Google Patents | https://patents.google.com/patent/US7263037B2/en
- Quote: "causing it to bleed (diffuse) ‘through’ the top label at a controlled rate"

**A.2.2 Maker and product family.** TEMPbadge (Brady brand, sold through Identicard) describes its fronts as using a patented migrating-ink technology; the front is paired with a separate badge back and the expiry pattern depends on the back chosen. Pre-printed titles offered: Visitor, Contractor, Temporary.
- TEMPbadge Expiring Visitor Badge Pre-Printed FRONT, Hand-Writable (Box of 1000) – IDenticard | https://identicard.com/products/expiring-visitor-badge-fronts-pre-printed-titles

**A.2.3 Durations offered.** Half-day, 1-day and 7-day (Identicard listing); the TEMPbadge brochure lists 1/2-day, 1-day and 1-week two-part badges, a one-piece "Quick-Tab" 1-day badge activated by folding the bottom edge, 1-day indicator tokens/spots, and wristbands that change colour in one day. One reseller states its "one day" front actually expires after about 12 to 14 hours of use. No source read here listed a one-month product. Expiry shows as a red "VOID", red lines that appear gradually, or a colour change, depending on product.
- TEMPbadge brochure (PDF) | https://cdn.shopify.com/s/files/1/0276/5945/files/TEMPbadge_Brochure.pdf
- Manual TIMEbadge Expiring One Day Badge FRONTpart – Visitor – 1000pk – MyBinding | https://www.mybinding.com/products/manual-timebadge-expiring-one-day-badge-frontpart-visitor-1000pk

**A.2.4 Published prices (reseller list prices on the retrieval date; US dollars).**
- Identicard: box of 1000 hand-writable fronts, Visitor 1-Day $261.48; Visitor Half-Day $280.27; Visitor 7-Day $280.27. Front only; a badge back is sold separately. = about $0.26 per 1-day front before the back (arithmetic).
  - Source as A.2.2.
- MyBinding: Manual TIMEbadge one-day FRONTpart, Visitor, 1000 pack, $421.89; needs a compatible back. = about $0.42 per front (arithmetic).
  - Source as A.2.3 (second link).
- Avon Security Products: TEMPbadge T2003 one-piece 1-day adhesive handwritten badge printed VISITOR, quantity 2000, $825.96 (MSRP shown $1,024.19). The page says it is one piece with no separate back needed. = about $0.41 per complete badge (arithmetic).
  - TEMPbadge T2003 1 Day Adhesive Expiring Handwritten Badge with Printed "VISITOR" (Qty. 2000) – Avon Security Products | https://www.avonsecurityproducts.com/product/tempbadge-t2003-1-day-adhesive-expiring-handwritten-badge-with-printed-visitor-qty-2000/
- A manufacturer-published per-badge price: **NOT FOUND** (bradyid.com 403).
- Other makers besides Brady/TEMPbadge: **NOT FOUND** (not searched further).

**A.2.5 Privacy feature of the paired log book.** The TEMPbadge visitor log book records a duplicate of each badge that later visitors cannot see.
- TEMPbadge brochure (PDF) | https://cdn.shopify.com/s/files/1/0276/5945/files/TEMPbadge_Brochure.pdf

### A.3 Data minimisation and privacy for visitor logs and badges

**A.3.1 UK GDPR data-minimisation principle (ICO).** Personal data must be adequate, relevant and limited to what is necessary for the purpose; hold that much and no more.
- Principle (c): Data minimisation – ICO | https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation/
- Quote: "identify the minimum amount of personal data you need to fulfil your purpose"

**A.3.2 The ICO's own visitor practice (useful worked example).** Visitors sign in and out and show ID; the ID is checked but not recorded; a visitor badge may be created; the pass is worn throughout and destroyed on leaving.
- Visitors to the office (ICO privacy notice) | https://ico.org.uk/global/privacy-notice/visitors-to-the-office
- Quote: "The ID is for verification purposes only; we don’t record this information."
- Quote: "Badges will be destroyed when you leave the premises."

**A.3.3 Retention example (one UK department, not a rule).** The Cabinet Office processes visitor names, host name, visitor's organisation, date and time of visits and vehicle details; email notifications are deleted after the visit or kept one day; the main visitor record of names is retained for 18 months. Lawful basis stated: legitimate interests (building safety).
- Privacy notice – Cabinet Office visitors (updated 1 April 2019) | https://www.gov.uk/government/publications/privacy-notice-cabinet-office-visitors/privacy-notice-cabinet-office-visitors
- Quote: "retained for 18 months"

**A.3.4 Open sign-in books.** A law-firm summary of the ICO's September 2020 contact-tracing guidance reports that the ICO advised against an open-access sign-in book where earlier entries are visible to everyone, and that paper records should be locked away. Scope caveat: that guidance was about COVID customer logs, not visitor books in general, and this is a secondary report.
- UK Government and Information Commissioner Provide Guidance on Collection of Contact Details – National Law Review | https://natlawreview.com/article/uk-government-and-information-commissioner-provide-guidance-collection-contact

**A.3.5 US federal control.** NIST SP 800-53 PE-8 lists what visitor access records typically include (names and organisations of visitors, signatures, forms of identification, dates, entry and departure times, purpose, and who was visited); enhancement PE-8(3) says to limit the personal data in those records to elements identified in a privacy risk assessment.
- NIST SP 800-53 Rev. 5, PE-8 and PE-8(3) | https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf
- Quote: "Limit personally identifiable information contained in visitor access records"

**A.3.6 ICO guidance specifically on visitor-log retention periods or on what may be printed on a visitor badge: NOT FOUND.**

### A.4 Should visitor passes carry door access; return and collection

**A.4.1 Door access.** PCI DSS testing procedure 9.3.2.c: the visitor badge must not permit unescorted access to the protected area (mirror source, see A.1.1 caveat). ProtectUK: staff and visitors get access only to areas needed for their role.
- Sources: A.1.1 (WithPCI), A.1.5 (ProtectUK access control).

**A.4.2 Return/collection.** PCI DSS 9.3.3: surrender or deactivate before leaving or at expiry (A.1.2). ProtectUK DB6: all passes returned before leaving; the sponsor is responsible for the visitor pass being returned; there should be a policy for surrender of passes by permanent and contract staff when employment or the contract ends (A.1.3). TSA: retrieve expired media and media of people who lose unescorted access; audit ID media at least once a year (A.1.6). DOE: escort ensures the badge goes back to a guard post (A.1.9). ICO: disposable badge destroyed on exit (A.3.2).

### A.5 Contractor and temporary staff badges

**A.5.1 UK ProtectUK DB6.** Photo passes should be mandatory for contract and agency staff and worn at all times; the employing organisation should keep contractors' passes between visits and reissue them each time only after re-verifying identity; an expiry date should be visible on the pass.
- Source as A.1.3.

**A.5.2 UK ProtectUK DB4.** Visitors and contractors are escorted throughout; a contractor who stays for extended periods may have additional checks done so that permanent escorting is no longer needed. The employing organisation, not the contractor's firm, owns the risk.
- Tactic DB4: Ensure that visitors and contractors are accompanied at all times – ProtectUK | https://www.protectuk.police.uk/tactic-db4-ensure-visitors-and-contractors-are-accompanied-all-times

**A.5.3 Distinct category by design.** FIPS 201-3 gives contractors their own colour (green), letter (G) and printed affiliation (A.1.7). TSA requires temporary media to be distinct, time-limited and to show an expiry date (A.1.6). TEMPbadge sells pre-printed "Contractor", "Vendor" and "Temporary" expiring badges as separate titles (A.2.2, A.2.3 brochure).

**A.5.4 A stated recommended maximum validity period for contractor or temporary badges: NOT FOUND.**

---

## B. How guards and staff should check an ID badge

### B.1 Structured inspection routines

**B.1.1 Three inspection levels (ICAO Doc 9303 Part 2).** Level 1 = cursory examination for rapid inspection at the point of use, using easily identifiable visual or tactile features; Level 2 = examination by trained inspectors with simple equipment; Level 3 = inspection by forensic specialists. ICAO says particular emphasis should go on easily identifiable visual or tactile features examined at Level 1, and notes that consistency between genuine documents matters because inspectors spot fakes by variations in appearance.
- ICAO Doc 9303 Part 2, Specifications for the Security of the Design, Manufacture and Issuance of MRTDs (ARCHIVE; icao.int 403) | https://web.archive.org/web/20241121230202id_/https://www.icao.int/publications/Documents/9303_p2_cons_en.pdf

**B.1.2 Same three levels in card standards.** AAMVA 2025: Level 1 (first line) = no tools, rapid inspection at point of use; Level 2 (second line) = needs a tool such as UV light, magnifying glass or scanner; Level 3 = forensic. A compliant licence needs features across Levels 1 and 2 plus at least one Level 3 feature, and the feature set must be designed especially to make first-line inspection easy. FIPS 201-3 §4.1.2 adopts the same levels for PIV cards and gives examples: Level 1 embossed surface pattern, hologram/OVD, colour-shifting ink; Level 2 microtext, UV-fluorescent images, and others.
- AAMVA DL/ID Card Design Standard (2025), §3 definitions, Annex B, Annex E | https://aamva.org/getmedia/81af105d-8b1b-45e1-aa46-f1800a259ed1/AAMVADLIDCardDesignStandard2025.pdf
- FIPS 201-3 §4.1.2 | https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.201-3.pdf
- Quote (FIPS, Level 2 examples): "microtext, UV-fluorescent images, IR-fluorescent ink, nano and micro images, and chemical taggants"

**B.1.3 "Feel, Look and Tilt" (ECB).** The ECB's public leaflet for the Europa-series €5 names a three-step method in this order: 1 Feel (crisp, firm paper; raised print on edges, main image, lettering and large numeral); 2 Look (hold against the light: portrait watermark, window, security thread); 3 Tilt (portrait hologram; emerald number whose light effect moves and which changes colour). The older ECB quick guide adds: always check several features, and if in doubt compare with a note known to be genuine; it also has a separate "under ultraviolet light, check" step per denomination.
- The Europa series: security features worth a closer look – ECB public leaflet for the new €5 banknote | https://www.ecb.europa.eu/euro/pdf/material/discover5/Leaflet_Public.en.pdf
- Our money – Quick guide to the security features of euro banknotes (ECB, 2007) | https://www.ecb.europa.eu/euro/pdf/material/quick_guide_specimen_en.pdf
- Note: the ECB's current interactive security-features page lists Feel / Look / Tilt / Additional features as headings but its text is script-rendered and could not be read.

**B.1.4 Bank of England.** The "how to check your banknotes" page does not use a mnemonic; the features it tells people to check are: see-through window with defined portrait, foil colours on front and back, hologram that changes between the value and "Pounds" when tilted side to side, 3D crown image, raised print you can feel, and numerals that show bright red and green under good-quality UV light against a duller background.
- How to check your banknotes – Bank of England | https://www.bankofengland.co.uk/banknotes/counterfeit-banknotes/how-to-check-your-banknotes

**B.1.5 UK Home Office, "Guidance on examining identity documents".** Not a single numbered routine but two checklists. Checklist A (is it genuine?): does the person match the image; is it counterfeit; feel for raised intaglio print; look at overall manufacturing quality; tilt for colour-change ink and holograms; UV reaction should be dull; watermark by transmitted light; MRZ font. Checklist B (has it been altered?): page substitution; photo substitution (damage around the image, safeguards over the image such as ink stamp, emboss or laminate, evidence of a second laminate); altered details. Tools named: standard handheld magnifier and UV light source.
- Guidance on examining identity documents (accessible) – Home Office | https://www.gov.uk/government/publications/recognising-fraudulent-identity-documents/guidance-on-examining-identity-documents-accessible
- Quote: "Evidence of a second laminate – move the document under a light source"

**B.1.6 NPSA "Basic document examination summary" (order of checks).** (1) Check for impersonation: compare the image to the holder; check age, visible marks, signature; check chin, lips, ear shape, eyes, nose and their relation to the whole face. (2) Check for counterfeiting: construction, wear consistent with issue date, impossible dates, watermark by transmitted light, UV reaction of paper, print quality and unexpected font changes, spelling or grammar errors, raised intaglio. (3) Only once satisfied it is not counterfeit, check for tampering: page substitution, then photo/image substitution. Where possible compare with a known original; if unsure get a second opinion.
- Pre-Employment Screening – Document Verification, Edition 4, October 2015 – NPSA (ARCHIVE; npsa.gov.uk 403) | https://web.archive.org/web/20250427135711id_/https://www.npsa.gov.uk/system/files/documents/pre-employment-screening-guidance-doc-verification-edition-4_0.pdf

**B.1.7 PASS card five-step check (UK proof-of-age cards; closest published routine for a plastic photo card).** Step 1 hologram (look for the 3D background effect and a specific design detail; hologram must be flush with the card, not stuck on top); Step 2 photograph (is it the presenter; printed directly on the card, not stuck on); Step 3 date of birth (printed, not handwritten or stuck on); Step 4 the card (not tampered or altered; feel that it is completely smooth); Step 5 the person (if still unsure, refuse).
- False ID guidance – Home Office (PDF, 46 pages), "PASS Card Recognition Guide – 5 step checking process" | https://assets.publishing.service.gov.uk/media/5a7aeb7ee5274a319e77ba66/False_ID_guidance.pdf
- Quote: "Feel the card – it should be completely smooth"

**B.1.8 Pennsylvania Liquor Control Board "F.E.A.R." method (US, bar/retail staff).** Order: Feel (glue lines or bumpy surfaces near the picture or birth date; pin holes; thickness, since a re-laminated card may be thicker); Examine (photo and physical description against the person; expiry date; birth date; whether it is a duplicate; state logo intact; hologram looks genuine; reverse side for blurred lettering; use a checking guide for unfamiliar licences); Ask (questions about details on the card; a second form of ID; a signed declaration); Return (serve only if satisfied).
- Fake IDs – Pennsylvania Liquor Control Board, RAMP | https://www.pa.gov/agencies/lcb/alcohol-education-training/ramp/fake-ids

**B.1.9 FIPS 201-3 guard routine for a federal badge (and its stated weakness).** Steps listed for visual authentication: guard judges whether the card appears genuine and unaltered; compares the holder's face with the photo; checks the expiration date; optionally compares physical-characteristic descriptions and a signature; uses other printed data (name, affiliation, serial number, agency) to decide on access. Available security features should also be checked. FIPS 201-3 deprecates visual inspection as a stand-alone mechanism, saying it gives little or no assurance.
- FIPS 201-3 §6.2.6 Authentication Using PIV Visual Credentials (VIS) (Deprecated) | https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.201-3.pdf
- Quote: "susceptible to human error"
- Quote: "low resistance to tampering and forgery"

**B.1.10 EU PRADO glossary: viewing instructions per feature.** Each entry starts with how to look: e.g. hologram and Kinegram, tilt under normal or oblique light; microprint, normal light with magnification. It classes OVDs into thin-layer colour-change devices (e.g. OVI), variable-reflection structures, and DOVIDs.
- PRADO Glossary – Council of the EU (ARCHIVE; consilium.europa.eu 403) | https://web.archive.org/web/20241209153903id_/https://www.consilium.europa.eu/prado/en/prado-glossary/prado-glossary.pdf

**B.1.11 US ICE/HSI fraudulent-document guide: NOT FOUND** (not searched; no source opened).

### B.2 Tools: UV wavelength, magnification, microtext and nanotext sizes

**B.2.1 UV wavelength specified by standards: 365 nm.** AAMVA 2025 requires UV-fluorescent ink with a spectral response at 365 nm as a mandatory feature. ICAO 9303 Part 2 specifies 365 nm for UV image capture and notes that shorter wavelengths (254 and 313 nm) exist on some readers but are not widespread. PRADO captions a UV feature "(365 nm)".
- AAMVA DL/ID Card Design Standard (2025), Annex B | https://aamva.org/getmedia/81af105d-8b1b-45e1-aa46-f1800a259ed1/AAMVADLIDCardDesignStandard2025.pdf
- ICAO Doc 9303 Part 2, Appendix C (ARCHIVE) | https://web.archive.org/web/20241121230202id_/https://www.icao.int/publications/Documents/9303_p2_cons_en.pdf
- PRADO Glossary (ARCHIVE) | https://web.archive.org/web/20241209153903id_/https://www.consilium.europa.eu/prado/en/prado-glossary/prado-glossary.pdf

**B.2.2 Why 365 rather than 395 nm (vendor/training source only).** A forensic training provider explains that both are UVA, but 365 nm emits very little visible violet light so fluorescence stands out, whereas 395 nm is cheaper and emits a noticeable purple glow that raises background. This page is about fingerprint work, not ID documents. An authority or standard explaining 365 vs 395 nm for ID checking: **NOT FOUND**.
- UV 365 vs 395 for Fingerprints – Hawk Eye Forensic | https://hawkeyeforensic.com/uv-365-vs-395-for-fingerprints/

**B.2.3 What UV should show.** Home Office: genuine security substrate reacts dully, counterfeits on commercial paper fluoresce brightly, and a watermark should never react; a substituted photo on ordinary paper under the laminate fluoresces brightly.
- Guidance on examining identity documents – Home Office | https://www.gov.uk/government/publications/recognising-fraudulent-identity-documents/guidance-on-examining-identity-documents-accessible
- Quote: "A watermark should never react under UV light."

**B.2.4 Magnifier strength.** NPSA: a standard handheld magnifying glass of strength x8 or greater is useful for spotting photo substitution and reading miniprint and microprint. PRADO: miniprint can be made out with the naked eye; microprint often needs low magnification such as a jeweller's loupe.
- NPSA Document Verification Ed. 4 (ARCHIVE) | https://web.archive.org/web/20250427135711id_/https://www.npsa.gov.uk/system/files/documents/pre-employment-screening-guidance-doc-verification-edition-4_0.pdf
- PRADO Glossary, "Miniprint and microprint" (ARCHIVE) | https://web.archive.org/web/20241209153903id_/https://www.consilium.europa.eu/prado/en/prado-glossary/prado-glossary.pdf

**B.2.5 Stated letter heights.**
- Printed microtext (AAMVA 2025 glossary): readable only with a magnifying glass and not exceeding 0.3 mm in height.
  - AAMVA DL/ID Card Design Standard (2025) | https://aamva.org/getmedia/81af105d-8b1b-45e1-aa46-f1800a259ed1/AAMVADLIDCardDesignStandard2025.pdf
- Holographic micro text (Evolis custom hologram guide): can be as small as 175 microns high, read with a loupe or magnifying glass. Holographic nano text: 40 to 175 microns, clearly viewed only through a microscope. Micro imagery: true-colour images reduced to three square millimetres, loupe needed.
  - Custom Hologram Ribbon Guide – Evolis, 2016 (reseller-hosted PDF, Alca IDC) | https://www.alcaidc.com/Public/product/pdf/LaminatePHolo.pdf
- Hologram microtext 50–150 micrometres; below 50 micrometres called nanotext and visible only with a microscope (Wikipedia; the passage is tagged "citation needed", treat as weak).
  - Security hologram – Wikipedia | https://en.wikipedia.org/wiki/Security_hologram
  - Quote: "Microtexts of sizes smaller than 50 micrometres are referred to as nanotext."
- The Evolis and Wikipedia boundaries disagree (175 µm vs 50 µm as the micro/nano line); there is no single standard definition in the sources read.
- A stated loupe magnification needed specifically for nanotext: **NOT FOUND** (sources say "microscope" or "high-powered magnification").

### B.3 Deliberate errors as a covert check

**B.3.1 Standards list it as a recognised feature.** ICAO 9303 Part 2 lists "deliberate error (e.g. spelling)" among additional security-printing features. AAMVA 2025 lists "Deliberate error into the design or microprint" as optional feature 2.7 (a Level 2 feature) and defines it as a feature purposely made with an intentional mistake.
- ICAO Doc 9303 Part 2, Appendix A (ARCHIVE) | https://web.archive.org/web/20241121230202id_/https://www.icao.int/publications/Documents/9303_p2_cons_en.pdf
- AAMVA DL/ID Card Design Standard (2025), Annex B table and glossary | https://aamva.org/getmedia/81af105d-8b1b-45e1-aa46-f1800a259ed1/AAMVADLIDCardDesignStandard2025.pdf

**B.3.2 Documented ID-card example: HID FARGO custom nano text.** HID's brochure shows custom nano text inside a holographic overlaminate that repeats the word VALID, with designated places deliberately mis-set as VALDI, described as an extra covert detail for verification. This confirms the "repeating but intentionally misspelled nanotext" practice. HID classes nano text as a forensic-level element (needs high-powered magnification), so it is not a guard-level check.
- FARGO Visual Security Brochure – HID Global (reseller-hosted PDF, J. O'Brien) | https://landing.jobrien.com/hubfs/Content%20-%20ID%20Card%20Printer%20and%20Supplies/Fargo%20HID%20Content/FARGO%20Technical%20Documents/FARGO%20Visual%20Security%20Brochure.pdf

**B.3.3 Reported national-ID example: Belgium (2005), secondary source.** Bruce Schneier's blog quotes a 2005 news report that Belgian ID cards would be printed with intentional misspellings, giving "Belgine" for the German name and "Belguim" for the English one, with further undisclosed errors promised. Schneier's own comment is that the value depends on how few people know the errors. Not confirmed here against a Belgian government source.
- Spelling Errors as a Counterfeiting Defense – Schneier on Security, June 2005 | https://www.schneier.com/blog/archives/2005/06/spelling_errors.html
- The same page has a reader comment claiming a card-brand microprint border with an occasional transposed spelling; that is an unverified anecdote and should not be shown as fact.

**B.3.4 Counter-example: not every microtext typo is deliberate.** The 2018 Australian $50 note's microprinted speech excerpt spelled "responsibility" without its third "i"; the Reserve Bank of Australia said it was aware and would correct it at the next print run, i.e. it was a mistake, not a feature. Do not cite it as a deliberate error.
- Australia's state-of-the-art $50 note misspells responsibility – Al Jazeera, 9 May 2019 | https://www.aljazeera.com/economy/2019/5/9/australias-state-of-the-art-50-note-misspells-responsibility

**B.3.5 Inspection-side caution.** NPSA's examination summary tells checkers to treat spelling or grammatical errors as a possible sign of counterfeiting, so a deliberate error only works if the checker has been told where it is.
- NPSA Document Verification Ed. 4, Appendix 1 (ARCHIVE) | https://web.archive.org/web/20250427135711id_/https://www.npsa.gov.uk/system/files/documents/pre-employment-screening-guidance-doc-verification-edition-4_0.pdf

**B.3.6 Documented deliberate errors on a named banknote, driving licence or passport, confirmed by the issuer: NOT FOUND.**

### B.4 Face-to-photo matching: error rates and what helps

(Papers located via PubMed; DOIs given as links.)

**B.4.1 Trained passport officers make substantial errors.** Australian passport officers comparing live ID-card bearers to photos made about 10% errors overall: 6% of valid photos wrongly rejected and 14% of fraudulent photos wrongly accepted. They were no better than students, and accuracy was unrelated to length of experience or training; individual differences were large. The authors recommend selecting staff for aptitude.
- White, Kemp, Jenkins, Matheson, Burton (2014), Passport officers' errors in face matching, PLoS ONE 9(8): e103510 (full text read) | https://doi.org/10.1371/journal.pone.0103510
- Quote: "14% of fraudulent photos were wrongly accepted"

**B.4.2 Supermarket cashiers and photo credit cards.** A field study found matching the card photo to the shopper much harder than expected, with poor performance even under optimised conditions, and concluded photos on cards would do little to detect fraud at the point of sale. **ABSTRACT ONLY** (via OpenAlex; Wiley 403). The abstract gives no percentages, so no error rate is recorded here.
- Kemp, Towell, Pike (1997), When seeing should not be believing: photographs, credit cards and fraud, Applied Cognitive Psychology 11(3): 211–222 | https://doi.org/10.1002/(SICI)1099-0720(199706)11:3<211::AID-ACP430>3.0.CO;2-O

**B.4.3 Unfamiliar faces are processed differently from familiar ones.** Matching two images of the same unfamiliar face is hard even under good conditions, with large individual differences. **ABSTRACT ONLY.**
- Megreya, Burton (2006), Unfamiliar faces are not faces: evidence from a matching task, Memory & Cognition 34(4): 865–876 | https://doi.org/10.3758/bf03193433

**B.4.4 Time pressure hurts, and so does repetition.** With time targets from 10 down to 2 seconds per comparison, time pressure reduced accuracy (the point of decline varied between 8 and 2 seconds), and a bias toward answering "match" built up over the session.
- Bindemann, Fysh, Cross, Watts (2016), Matching faces against the clock, i-Perception 7(5) (full text read) | https://doi.org/10.1177/2041669516672219
- Quote: "time pressure reduced accuracy"

**B.4.5 Working in pairs helps.** Across four experiments pairs were consistently more accurate than individuals, mostly by adopting the better partner's answer, and low performers improved afterwards. **ABSTRACT ONLY.**
- Dowsett, Burton (2015), Unfamiliar face matching: pairs out-perform individuals and provide a route to training, British Journal of Psychology 106(3): 433–445 | https://doi.org/10.1111/bjop.12103
- Related: averaging two people's independent judgements gives the same gain as discussing; simulated crowds peaked near-perfect at eight people. **ABSTRACT ONLY.** Jeckeln et al. (2018), British Journal of Psychology 109(4): 724–735 | https://doi.org/10.1111/bjop.12291

**B.4.6 Feature-by-feature comparison: helps, but which features matters, and the evidence conflicts.**
- Six minutes of training novices to focus on the features professional examiners find most diagnostic (ears and facial marks such as scars, freckles, blemishes) improved accuracy by 6%; training on non-diagnostic features gave no benefit. **ABSTRACT ONLY.**
  - Towler, Keshwa, Ton, Kemp, White (2021), Diagnostic feature training improves face matching accuracy, J Exp Psychol Learn Mem Cogn 47(8): 1288–1298 | https://doi.org/10.1037/xlm0000972
- In a different study, instruction to attend to eyebrows improved accuracy (same-race faces), attending to eyes made no difference, and attending to ears made accuracy worse. The two studies disagree about ears; do not present "check the ears" as settled.
  - Megreya, Bindemann (2018), Feature instructions improve face-matching accuracy, PLoS ONE 13(3): e0193455 (full text read) | https://doi.org/10.1371/journal.pone.0193455
  - Quote: "instruction to attend to the eyebrows enhanced matching accuracy"
- Trained forensic facial examiners outperform untrained people, their advantage is greatest with longer viewing time, and fusing several examiners' judgements gives near-perfect performance. **ABSTRACT ONLY.**
  - White, Phillips, Hahn, Hill, O'Toole (2015), Perceptual expertise in forensic facial image comparison, Proc R Soc B 282(1814) | https://doi.org/10.1098/rspb.2015.1292
- Experience alone does not help: passport officers using face-recognition software performed like students, while trained facial examiners were 20 percentage points better. **ABSTRACT ONLY.**
  - White, Dunn, Schmid, Kemp (2015), Error rates in users of automatic face recognition software, PLoS ONE 10(10): e0139827 | https://doi.org/10.1371/journal.pone.0139827

**B.4.7 What official guidance tells checkers to compare.** Home Office: compare the shape of the face, then each feature, then the position of each relative to the rest of the face; note distinguishing marks; ears are singled out. NPSA: pay particular attention to eyes, nose, lips, chin, ears and visible scars or marks, in the person's presence, and remember the photo may be up to ten years old.
- Guidance on examining identity documents – Home Office | https://www.gov.uk/government/publications/recognising-fraudulent-identity-documents/guidance-on-examining-identity-documents-accessible
- Quote: "Ears are unique to each person."
- NPSA Document Verification Ed. 4 (ARCHIVE) | https://web.archive.org/web/20250427135711id_/https://www.npsa.gov.uk/system/files/documents/pre-employment-screening-guidance-doc-verification-edition-4_0.pdf

**B.4.8 Practical conditions.** Home Office False ID guidance: checking the photo is the quickest method, so the place where staff check ID should be well lit or staff should be given light sources. If in doubt about a photo match, ask questions a borrower would stumble on (date of birth, star sign, postcode, age) or ask for a second form of ID.
- False ID guidance – Home Office (PDF) | https://assets.publishing.service.gov.uk/media/5a7aeb7ee5274a319e77ba66/False_ID_guidance.pdf

### B.5 What to do when a badge fails a check; challenge culture

**B.5.1 Retaining a suspect ID (UK, licensed premises).** Only certain people (e.g. police constables) have legal power to seize false ID. Any staff member may ask for it to be handed over and may say that police may be called if it is not. Record it in an incident book; a "bailment" receipt form given to the person is described as good practice. Military ID holders are instructed not to hand their card over. If not satisfied the ID is genuine, refuse service and ask the person to leave, whether or not the ID is handed over.
- False ID guidance – Home Office (PDF) | https://assets.publishing.service.gov.uk/media/5a7aeb7ee5274a319e77ba66/False_ID_guidance.pdf
- Quote: "may ask for it to be handed over"

**B.5.2 "Do not confront" wording (ECB advice to cashiers on a suspect banknote; an analogue, not badge-specific).** Do not argue with the customer; say you need to speak to a supervisor or security officer and keep the item in the customer's sight; get the supervisor to speak to them; note their appearance; if at all possible do not hand the item back; stall but do not put yourself at risk; do not prevent them leaving; contact the police; hand the item to a supervisor or security officer without delay; do not try to be a hero.
- Our money – Quick guide to the security features of euro banknotes (ECB, 2007), "What to do if you receive a suspect banknote" | https://www.ecb.europa.eu/euro/pdf/material/quick_guide_specimen_en.pdf

**B.5.3 Person with no pass (UK ProtectUK).** Anyone not wearing a pass should be reminded of the procedure by a member of staff and asked to present identification; failure should be reported immediately to security or senior management; if safe to do so, the person should not be left alone. Staff should feel safe and empowered to challenge or report; a challenge culture also deters hostile reconnaissance; communications should explain why wearing passes matters and tell staff to challenge those without.
- Tactic DB3 – ProtectUK | https://www.protectuk.police.uk/tactic-db3-ensure-all-visitors-and-contractors-provide-least-24-hours-notice-prior-attendance
- Tactic DB6 – ProtectUK | https://www.protectuk.police.uk/tactic-db6-ensure-all-staff-are-challenged-and-their-id-checked
- Access control – ProtectUK | https://www.protectuk.police.uk/advice-and-guidance/risk/access-control

**B.5.4 Challenge programme as a legal requirement (US airports).** Every person with unescorted access must ascertain the authority of anyone not displaying ID in the secured area; the airport's procedure must say how to challenge directly or report, and what law-enforcement support follows.
- 49 CFR § 1542.211(d) | https://www.ecfr.gov/api/versioner/v1/full/2025-01-01/title-49.xml?part=1542&section=1542.211

**B.5.5 Non-confrontational approach for ordinary staff (US CISA "Power of Hello").** The OHNO approach: Observe, Initiate a Hello, Navigate the Risk, Obtain Help. Suggested openers are offers of help (e.g. asking whether the person is looking for someone, offering to take them there). If you feel threatened, walk away calmly and call emergency services. Unauthorised people trying to enter a restricted area by impersonating authorised personnel is listed as suspicious behaviour.
- Power of Hello – CISA (ARCHIVE; cisa.gov 403) | https://web.archive.org/web/20251209165812id_/https://www.cisa.gov/topics/physical-security/conflict-prevention/power-hello
- Quote: "Observe, Initiate a Hello, Navigate the Risk, and Obtain Help"

**B.5.6 Who to tell about a suspect identity document (UK employers).** NPSA: seek a second opinion if unsure; report concerns to the UKVI employer helpline; contact local police if other offences are suspected. Home Office: contact the police or the local immigration enforcement office.
- NPSA Document Verification Ed. 4 (ARCHIVE) | https://web.archive.org/web/20250427135711id_/https://www.npsa.gov.uk/system/files/documents/pre-employment-screening-guidance-doc-verification-edition-4_0.pdf
- Guidance on examining identity documents – Home Office | https://www.gov.uk/government/publications/recognising-fraudulent-identity-documents/guidance-on-examining-identity-documents-accessible

**B.5.7 A security-authority procedure written specifically for a guard who finds a suspect or failed *staff badge* (retain or not, who to call): NOT FOUND.** The sources above are for government ID, banknotes, or people with no pass.

### B.6 Tamper signs

**B.6.1 Photo substitution and laminate tampering (NPSA).** Signs: damage or degradation to laminate safeguards including holograms and UV features; creases, tears or air bubbles in the laminate; extraneous material (dirt, or the original laminate) beneath it; disturbed paper fibres; misaligned substitute photograph; cut marks around or behind the image; dirt around the photo; safeguards that should overlap from page onto photo being misaligned; added paper increasing thickness. Some genuine laminates have rip-cut weak points so they tear if manipulated.
- NPSA Document Verification Ed. 4 (ARCHIVE) | https://web.archive.org/web/20250427135711id_/https://www.npsa.gov.uk/system/files/documents/pre-employment-screening-guidance-doc-verification-edition-4_0.pdf

**B.6.2 Laminate overlay attack (Home Office).** Forgers print a new image, or part of one, on thin clear laminate and place it over the original; check that holographic and UV features are not sitting underneath the image where they should be on top. Altered details: look for abrasion where original ink was removed and overwritten.
- Guidance on examining identity documents – Home Office | https://www.gov.uk/government/publications/recognising-fraudulent-identity-documents/guidance-on-examining-identity-documents-accessible

**B.6.3 Card feel (PASS and PLCB).** A genuine PASS card is completely smooth, with hologram flush and photo/date printed into the card, not stuck on (B.1.7). PLCB: feel for glue lines, bumps near photo or birth date, pin holes, and extra thickness from re-lamination (B.1.8).

**B.6.4 Photo thickness and laminate (US notary guidance, lower authority).** A photo that seems unusually thick or stands proud may be a second photo pasted on; peeling or damaged laminate and blurry or smeared text are other signs.
- A Notary's guide to spotting fake IDs – National Notary Association, 2016 | https://www.nationalnotary.org/notary-bulletin/blog/2016/01/notary-guide-spotting-spot-fake-ids

**B.6.5 Design requirement behind these signs.** AAMVA 2025: any attempt to tamper with the card shall irreversibly destroy security features and/or damage the card in a way visible at Level 1 in ordinary use. ICAO lists photo substitution and delamination among the threats a design must be reviewed against.
- AAMVA DL/ID Card Design Standard (2025), Annex E | https://aamva.org/getmedia/81af105d-8b1b-45e1-aa46-f1800a259ed1/AAMVADLIDCardDesignStandard2025.pdf
- ICAO Doc 9303 Part 2 (ARCHIVE) | https://web.archive.org/web/20241121230202id_/https://www.icao.int/publications/Documents/9303_p2_cons_en.pdf

**B.6.6 Wrong card sound (drop/flick test) and edge-colour or edge-layer differences as tamper signs: NOT FOUND** in any source opened. Altered expiry date specifically on a plastic card: only the general "altered details" guidance in B.6.2 was found.

---

## C. Designing a hologram (DOVID) for an ID card: what a customer specifies

### C.1 Origination types and effects

**C.1.1 Vocabulary (PRADO).** "Hologram" is the most common traditional DOVID (diffractive optically variable image device); effects include 2D holograms with structural and colour changes, 3D holograms, and kinematic effects. Computer-generated DOVIDs are known by trade names (Kinegram, Identigram, DID, Exelgram, Movigram, Pixelgram, Stereogram, dot-matrix hologram). A DOVID can contain microprint, kinetic microtext, or a laser-readable micro image not visible under magnification in normal light, and can be integrated into a laminate. Kinefilm (laminate with Kinegram patch) exists in metallised and transparent versions.
- PRADO Glossary (ARCHIVE) | https://web.archive.org/web/20241209153903id_/https://www.consilium.europa.eu/prado/en/prado-glossary/prado-glossary.pdf

**C.1.2 Traditional hologram types (EUIPO).** 2D/3D (multi-layer: depth comes from several stacked 2D layers); 3D (from a physical model); dot-matrix (many tiny dots, each a separate diffraction grating, dots several tens of microns across); hot-stamping foil application; demetallisation (aluminium deposited then selectively removed in a pattern, giving metallised and transparent areas on one film). Authenticating a hologram requires knowing what the original looks like, for comparison.
- Traditional holograms – EUIPO Anti-Counterfeiting Technology Guide | https://euipo.europa.eu/anti-counterfeiting-and-anti-piracy-technology-guide/marking-technologies/security-holograms/traditional-holograms
- Security holograms – EUIPO Anti-Counterfeiting Technology Guide | https://euipo.europa.eu/anti-counterfeiting-and-anti-piracy-technology-guide/marking-technologies/security-holograms

**C.1.3 Resolution by origination method (Wikipedia; weakly sourced article, several "citation needed" tags).** 2D/3D: two or three layers (background, middle ground, foreground). Dot-matrix: maximum resolution 10 micrometres per optical element. Electron-beam lithography: up to 0.1 micrometres (stated as 254,000 dpi), enabling 2D/3D raster text, switch effects, 3D effects, concealed images, laser-readable text and true-colour images. Flip-flop = two-channel effect showing two different images from different angles. Features listed: concealed images, guilloche patterns, kinetic images, microtext/nanotext, covert laser-readable (CLR) images (dynamic and multigrade), computer-synthesised 2D/3D, true colour.
- Security hologram – Wikipedia | https://en.wikipedia.org/wiki/Security_hologram

**C.1.4 Kinegram is not buyable for staff badges.** OVD Kinegram states its Kinegram DOVIDs use non-holographic manufacturing and are available only to governments and government-related customers. It describes DOVIDs as designed for fast human verification and able to carry second- and third-level (covert, forensic) features. The page contrasts vector-based Kinegram structures with resolution-limited dot-matrix holograms.
- DOVIDs Offer Unparalleled Security for Passports and ID Documents – OVD Kinegram | https://www.kinegram.com/knowledge-base/secure-dovids

**C.1.5 Effect menu with definitions and a four-level price ladder (Evolis custom hologram guide, 2016).** Features are classed by how they are checked: Overt (naked eye), Covert (simple tool: magnifier, torch, UV, IR, laser pen), Forensic (laboratory equipment), Multi-level. Security level, which sets the one-off origination price, is the level of the highest feature chosen:
- Level 1 (overt): 2D/3D multi-plane effect, fine-line guilloche, matte finish, rainbow colouring, wireframing, high-resolution lines with kinetic effect.
- Level 2: overt 2- or 3-channel (switch) effect, 90° viewable element, embossed effect, latent effect, true colouring, morphing geometric shapes; covert single-axis CLR, dual-axis CLR, micro text.
- Level 3: overt achrogram; covert micro imagery, holographic watermark; forensic brick-matrix manipulation, nano text; multi-level line-width modulation.
- Level 4: overt achromatic image, letter-lens effect, 3D object hologram, 3D stereogram, 90° switch effect; covert animated CLR; forensic nano imagery.
- Definitions given include: switch effect = two or more images in the same area, shifting with angle; true colouring = image shows its true colours only at one specific angle; achromatic image = no colour refraction, black/white/grey only; achrogram = black and white areas swap at 90°; matte finish = semi-opaque non-diffractive area, described as easy to identify and authenticate; CLR = invisible to the eye, viewed by shining a laser on the coded area and looking at the projected light.
- The guide states the security level does not change the price of the ribbons, only the one-off origination.
- Custom Hologram Ribbon Guide – Evolis, 2016 (reseller-hosted PDF, Alca IDC) | https://www.alcaidc.com/Public/product/pdf/LaminatePHolo.pdf

**C.1.6 HID FARGO "visual security elements" for custom high-secure overlaminates.** Overt: 2D & 3D ribbon, fine-line design/guilloche, flip images, morphing images, pseudo colour (metallic tones at one tilt, saturated true colours at another). Covert: micro text, laser-viewable text. Forensic: nano text. Up to eight customisable elements per design.
- FARGO Visual Security Brochure – HID Global (reseller-hosted PDF) | https://landing.jobrien.com/hubfs/Content%20-%20ID%20Card%20Printer%20and%20Supplies/Fargo%20HID%20Content/FARGO%20Technical%20Documents/FARGO%20Visual%20Security%20Brochure.pdf

**C.1.7 Transparent (HRI) vs metallised.** ITW's holographic laminate patch is built as PET layer / holographic layer / HRI layer / heat-activated adhesive, on 15 or 25 micron PET, for PVC, composite, PET and PC cards, with optional chip cut-outs. Optaglio says its holographic overlay foil can be fully transparent, including the hologram, or contain metallic holograms, and is designed to disintegrate on removal. HID sells foil-in-card options as opaque metallised (VeriMark, HoloMark) and translucent versions.
- Holographic Laminate Patch datasheet – ITW Security Division (rev. 2014) | https://www.itwsf.com/Portals/0/Documents/Literature/Holographic%20Laminate%20Patch.pdf
- Holographic Overlay – Optaglio | https://www.optaglio.com/en/holographic-overlays
- HID brochure as C.1.6.

**C.1.8 Registered patch vs continuous "wallpaper".** Evolis: a registered image is a discrete picture applied in exactly the same position on every card; a continuous image is a wallpaper pattern. Thin varnish film (3 microns, edge-to-edge) can be continuous or registered; laminate patches (0.6 mil = 15 microns, 1.0 mil = 25 microns, near-to-edge) are registered and come in layouts for magnetic stripe and contact chip. Zebra's form offers the same choice ("Wallpaper" = random horizontal repeat, "Registered" = fixed position) plus full-patch, half-patch for magnetic stripe, and smart-chip cut-out. HID: its Secure tier allows registered or random placement; High Secure is registered only.
- Evolis guide as C.1.5; Zebra form as C.2.2; HID brochure as C.1.6.

**C.1.9 Printer "watermarks" are not holograms.** A reseller explains that holograms are not printed by card printers; they arrive as holographic overlaminate or as foil already in the card stock; Magicard HoloKote is a two-dimensional watermark in the overcoat, not a true hologram.
- Holograms…HoloKote…Help! – ID Wholesaler Learning Center | https://www.idwholesaler.com/learning-center/holograms/

### C.2 What artwork suppliers ask for

**C.2.1 Evolis custom hologram film.** Order form asks for: ribbon type (varnish or patch, with or without layout), hologram type, security level/features, and the image to use; artwork is submitted with the form. Evolis reviews it, confirms the origination fee and returns a proof that shows sizes, positions and card layout only (the effects are not visible at proof stage); a physical "shadow box" sample can be requested for extra cost and time; the reseller returns the end-user's signed proof. An older reseller notice for the same service says artwork must be clear black-and-white or colour-separated; half-tone, greyscale and full-colour images are not readily acceptable; AI, EPS, editable PDF or CDR files are required. Designs can be registered in the IHMA Hologram Image Register via the laminate supplier to avoid accidental copying of an existing image.
- Custom Hologram Ribbon Guide – Evolis, 2016 | https://www.alcaidc.com/Public/product/pdf/LaminatePHolo.pdf
- Evolis Custom Hologram ID Card Overlaminates Now Available – IDSuperShop, 14 Sept 2012 | https://idsupershop.com/2012/09/14/evolis-custom-hologram-id-card-overlaminates-now-available/

**C.2.2 Zebra custom laminate.** Preferred artwork: CorelDraw or Adobe Illustrator, outlined vector .eps. High resolution (600 dpi or more) preferred; an artwork fee may apply for low-resolution files. For pseudo colour, state the colours; for micro or nano text, supply the text in block letters, no more than two lines. Zebra recommends combining no more than three to five security features. The customer also chooses coverage (single or dual sided; full patch, smart-chip cut-out, half patch for magnetic stripe), one of four image orientations, and wallpaper vs registered. A signed proof is required before production; quote within 1–3 days.
- Zebra Custom Laminate Quote Request Form | https://devc-downloads.zebra.com/content/dam/zebra_dam/en/form/custom-laminate-request-form.pdf

**C.2.3 HID FARGO custom overlaminate.** Final design resolution 600 dpi (Secure tier, medium-detail graphics) or 1200 dpi or greater (High Secure tier, needed for flip images and maximum complexity). Foil-in-card options: clear space must be left around a VeriMark or HoloMark foil (cannot print flush to it); printing over metallised/translucent embedded foils is allowed.
- HID brochure as C.1.6.

**C.2.4 Magicard Custom HoloKote (printer watermark, for comparison).** Raster file of exactly 1013 × 642 pixels at 300 dpi (landscape) or 642 × 1013 (portrait); separate files if both orientations are needed, since it cannot be rotated in the printer. Pure black and white only, no greyscale or colour; avoid very large black areas (heat can make the film stick or crease); background must be white, not transparent; lines and text should be more than 2 pixels; keep the design clear of chip, HoloPatch and magnetic-stripe positions. Uploaded through a Magicard support account, where automated and human checks run on each file.
- Guide to Creating Awesome Custom HoloKote – Magicard Support | https://support.magicard.com/support-solution/guide-to-creating-awesome-custom-holokote/

**C.2.5 Integraf custom hologram stickers (label route).** Simplest tier: send a digital file of the logo plus the desired background text; Integraf builds a two-layer design (logo foreground, repeated text background with parallax depth), sends a digital proof, then makes a master prototype ("shim") for approval before production. Customer states sticker dimensions, quantity, and whether serial numbering is wanted. They ask how the hologram will be used, on what surface, and in what lighting.
- FAQ – Custom Hologram Sticker & Labels – Integraf | https://www.integraf.com/support/faq-custom-hologram-sticker-labels
- Embed Your Logo & Text (Level 1 custom logo holograms) – Integraf | https://www.integraf.com/custom/hologram-stickers/security/custom-logo-holograms

**C.2.6 ITW Security Division.** ITW's art department creates the holographic origination with each client so that it integrates with the card's background artwork and personalised data; laminates are made to each printer/laminator model and sourced through the equipment maker.
- ITW datasheet as C.1.7.

**C.2.7 NOT FOUND for true holograms:** a supplier guide that specifies one layer per effect, colour-coding of effects in the artwork file, or minimum line widths in millimetres. (The only line-width rule found is Magicard's "more than 2 pixels" for HoloKote, which is not a hologram.) Artwork guides from NovaVision, Holostik, Light Logics, Lasersec, HoloSec, SURYS/Hologram Industries, OpSec, K Laser, Uflex and Holoflex were not found or not opened. IHMA's site could not be read. Entrust DuraGard custom and HID PolyGuard custom pages on the makers' own sites were not read (blocked).

### C.3 Published origination costs, minimum orders and lead times

**C.3.1 HID FARGO foil-in-card options (brochure table; US dollars; brochure undated in the copy read).**

| Option | Origination | Minimum cards | Turnaround |
|---|---|---|---|
| VeriMark (custom 2D opaque foil) | $325 | 500 | 8–12 weeks |
| HoloMark (custom 3D hologram foil) | $3,000 or $10,000 | 5,000 | 8–12 weeks |
| Metallized embedded foil | $1,000 | 1,000 | 6–8 weeks |
| Translucent embedded foil | $1,000 | 1,000 | 6–8 weeks |

- FARGO Visual Security Brochure – HID Global (reseller-hosted PDF) | https://landing.jobrien.com/hubfs/Content%20-%20ID%20Card%20Printer%20and%20Supplies/Fargo%20HID%20Content/FARGO%20Technical%20Documents/FARGO%20Visual%20Security%20Brochure.pdf

**C.3.2 HID FARGO custom holographic overlaminate.** Minimum order 50 rolls (PolyGuard 250 images per roll; thermal transfer film 500 images per roll), i.e. 12,500 or 25,000 images (arithmetic); lead time 8–12 weeks for both tiers. Origination fee for overlaminates: not stated in the brochure.
- Source as C.3.1.

**C.3.3 Zebra custom laminate.** Minimum 50 rolls per side per order; 750 cards per roll (ZXP Series 7) or 625 (Series 8/9), i.e. 37,500 or 31,250 cards per side (arithmetic). Lead time is quoted per order and starts only after artwork approval and purchase order. No fee published.
- Zebra Custom Laminate Quote Request Form | https://devc-downloads.zebra.com/content/dam/zebra_dam/en/form/custom-laminate-request-form.pdf

**C.3.4 Evolis custom hologram film.** Whole process about 10–12 weeks if approvals run to schedule; repeat orders about 7 weeks; moving an existing design to a new printer model ("recombination") about 9 weeks. Origination fee depends on security level and is quoted, not published. The 2012 reseller notice gives minimum order 50 rolls and turnaround 9 weeks, with set-up fees varying by design.
- Sources as C.2.1.

**C.3.5 Magicard comparison table (GBP).** Custom overlaminate: lead time 12 weeks, initialisation fee up to £6,100, minimum order 35,000 laminates, £0.05 additional cost per print, and any design change incurs a new fee and lead time. Custom HoloKote watermark: 24 hours, MSRP £500, minimum order 1, no extra cost per print, tied to one printer serial number.
- HoloKote vs custom laminate overlays – Magicard (ARCHIVE, capture of 18 Nov 2025; live URL now redirects to the home page) | https://web.archive.org/web/20251118094113id_/https://magicard.com/holokote-watermark-vs-custom-laminate-overlays/

**C.3.6 Reseller rule of thumb.** ID Wholesaler: custom overlaminate is typically about an 8-week process, and with minimum order and origination fees start-up cost typically falls in the $10,000–$15,000 range. (Page undated.)
- Holograms…HoloKote…Help! – ID Wholesaler Learning Center | https://www.idwholesaler.com/learning-center/holograms/

**C.3.7 Custom hologram stickers (Integraf, US dollars).** Level 1 custom logo hologram: $1,995 flat for any quantity up to 5,000 stickers including design and master, then 6.9 cents per additional sticker; sticker size 8–25 mm, up to 49 mm for +$150; ink serial numbering +$150. No minimum order. Lead time: the FAQ says about 3.5 weeks typically and 4–7 weeks for complex projects, while the Level 1 product page says typically 5.5 weeks for a first order (the two pages differ). Reorders need no new origination. Level 2 adds two-channel (flip-flop), security dot-matrix and movement; Level 3 adds true 3D, true colour and microtext, priced on specification.
- Security Hologram Labels – Features and Pricing – Integraf | https://www.integraf.com/custom/hologram-stickers/security/pricing
- Embed Your Logo & Text – Integraf | https://www.integraf.com/custom/hologram-stickers/security/custom-logo-holograms
- FAQ – Integraf | https://www.integraf.com/support/faq-custom-hologram-sticker-labels

**C.3.8 Entrust custom laminate minimums.** 100 rolls for the standard custom set and 50 rolls for the smaller OptiExpress set. **SNIPPET ONLY** (entrust.com blocked).
- Opti-series security features (Entrust datasheet) | https://www.entrust.com/it/sites/default/files/documentation/datasheets/opti-series-security-features-fl.pdf

**C.3.9 Published cost of e-beam or dot-matrix origination from a hologram manufacturer; per-card cost of a custom hologram patch: NOT FOUND.**

### C.4 What makes a hologram easy for a guard to check

**C.4.1 Design for first-line inspection (standards).** ICAO: particular emphasis on easily identifiable visual or tactile features examined at Level 1; genuine documents must be consistent because inspectors detect fakes from variations. AAMVA: the feature combination must be designed especially to facilitate first-line inspection and immediately highlight circumvention attempts.
- ICAO Doc 9303 Part 2 (ARCHIVE) | https://web.archive.org/web/20241121230202id_/https://www.icao.int/publications/Documents/9303_p2_cons_en.pdf
- AAMVA DL/ID Card Design Standard (2025), Annex E | https://aamva.org/getmedia/81af105d-8b1b-45e1-aa46-f1800a259ed1/AAMVADLIDCardDesignStandard2025.pdf

**C.4.2 The checker must know what the original looks like.** EUIPO: successful authentication of a hologram requires knowledge of the original for comparison. Wikipedia records the criticism that holograms are ineffective where few people have the expertise and equipment to authenticate them. Home Office shows a counterfeit carrying a generic hologram in place of the detailed genuine one, which only a checker who knows the genuine design would notice.
- Security holograms – EUIPO | https://euipo.europa.eu/anti-counterfeiting-and-anti-piracy-technology-guide/marking-technologies/security-holograms
- Security hologram – Wikipedia | https://en.wikipedia.org/wiki/Security_hologram
- Guidance on examining identity documents – Home Office | https://www.gov.uk/government/publications/recognising-fraudulent-identity-documents/guidance-on-examining-identity-documents-accessible

**C.4.3 Which effects vendors themselves describe as naked-eye checks.** HID: fine-line guilloche that appears to move with a simple turn of the card; pseudo colour (tilt one way metallic, tilt the other way true colours); flip image (e.g. a globe flipping between hemispheres). Evolis: matte finish contrasts with the colourful holography and is easy to identify; overt features give a quick visual check. Reseller summary of the same HID elements: the 2D/3D ribbon needs no special lights or readers. These are vendor claims, not test results.
- HID brochure as C.1.6; Evolis guide as C.1.5.
- Custom Holographic Overlaminates – IDSuperShop Learning Center | https://idsupershop.com/learning-center/technology/custom-holographic-overlaminates/

**C.4.4 Worked examples of a one-instruction hologram check.** Bank of England: tilt side to side and the words change between the note's value and "Pounds". PASS card: look for the 3D background effect and one named design detail, and check the hologram is flush with the card. Both give the checker one named, binary thing to see.
- How to check your banknotes – Bank of England | https://www.bankofengland.co.uk/banknotes/counterfeit-banknotes/how-to-check-your-banknotes
- False ID guidance – Home Office (PDF) | https://assets.publishing.service.gov.uk/media/5a7aeb7ee5274a319e77ba66/False_ID_guidance.pdf

**C.4.5 Keep the number of features down.** Zebra recommends a combination of no more than three to five security features in one custom laminate.
- Zebra Custom Laminate Quote Request Form | https://devc-downloads.zebra.com/content/dam/zebra_dam/en/form/custom-laminate-request-form.pdf

**C.4.6 Published research or authority guidance on hologram design for ease of human verification (e.g. "one clear overt effect, simple recognisable image"): NOT FOUND.** The points above are standards language plus vendor statements; no usability study of hologram checking was located.

---

## Summary of gaps (for the report writer)

- No authority read prescribes visitor-badge colour, shape, orientation, wording, host name, photo or numbering. The verified requirements are outcome-based: visibly distinct from staff, expires, identifies the visitor, no unescorted access, returned or deactivated.
- PCI DSS wording is from third-party mirrors, not the PCI SSC PDF.
- ISO 27002 7.2, SOC 2, ASIS, ISC/CISA facility guidance, HSPD-12 visitor handling, NPSA visitor-pass guidance: not obtained.
- Self-expiring badge prices are reseller list prices on one day; per-badge figures are my arithmetic.
- 365 nm is specified by AAMVA, ICAO and PRADO; the reason it beats 395 nm rests on one vendor/training page about fingerprints.
- Kemp, Towell and Pike 1997: abstract only, no numbers. Megreya and Burton 2006, Dowsett and Burton 2015, Towler et al. 2021, White et al. 2015 (Proc R Soc B), White et al. 2015 (PLoS ONE), Jeckeln et al. 2018: abstracts only.
- Evidence on which facial features to compare conflicts (ears helped in one study, hurt in another).
- Deliberate errors: standards list the feature and HID documents VALID/VALDI nanotext; the Belgian case is a secondary report; no issuer-confirmed banknote, licence or passport example found; the Australian $50 typo was accidental.
- No badge-specific "failed check" procedure from a security authority; closest are Home Office False ID guidance, ECB cashier advice, ProtectUK and CISA.
- No true-hologram artwork guide giving layer-per-effect, colour-coding or minimum line widths; no manufacturer-published origination price for e-beam or dot-matrix work; most named hologram manufacturers' guides not found.
