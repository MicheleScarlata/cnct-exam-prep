# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: the author, a PoliTo student preparing for the CNCT exam (Computer Networks and Cloud Technologies, 01NXIWR, Master's Degree in Cybersecurity).

Secondary: classmates taking the same exam, who arrive through the public GitHub Pages link without any introduction to the site.

Their job: find out whether they would pass, and what to study next if not.

## Product Purpose

A multiple-choice quiz site for the CNCT exam with two equally important purposes:

1. **Realistic rehearsal**: practise under the real exam's conditions and scoring.
2. **Finding and fixing weak spots**: see which topics go wrong and drill those questions until they stick.

Success means a student can rehearse the exam, then use the result to decide what to drill.

## Positioning

Built for this one exam: it uses CNCT's own length, time limit and scoring, with questions from past exams and from the course material, and keeps a personal list of mistakes to drill.

## Operating Context

- Runs entirely in the browser as a static site. Planned hosting is GitHub Pages from a public repository. It is not deployed yet.
- Used alongside lecture notes and past exam papers.
- Questions are added by editing JSON files in `questions/` and checked with `node scripts/validate.js`.

## Capabilities and Constraints

Modes:
- **Exam simulation** (default): timed, free movement between questions, score only at the end, submits itself when time runs out.
- **Practice**: feedback and explanation after each answer.
- **Browse questions**: read-only, answers shown or hidden, nothing recorded.
- **Review mistakes**: a question leaves the list after two correct answers in a row.

Also: filters by source (past exam or AI-generated) and topic, results by topic, full answer review, Auto/Day/Night theme.

Exam rules, as given by the author:
- 30 questions in 60 minutes, multiple choice, exactly one correct option.
- Correct +1, wrong -0.33, blank 0.
- Score out of 30, pass mark 18.

Technical constraints:
- Plain HTML, CSS and JavaScript. No framework, build step, server or accounts.
- Progress lives in `localStorage`, so it stays on one browser and device.
- Question ids must never change after use, because progress is stored by id.
- Relative paths only, so the site works under a GitHub Pages subpath.
- Raise the `?v=` number in `index.html` whenever `style.css` or `app.js` changes.
- `sources/` is git-ignored: course material is not published.

Topics follow the nine chapters of the lecture notes: IPv4, Routing, IPv6, LANs and VLANs, Quality of Service, Cloud Computing, Virtualization, Containers, Network Softwarization.

## Brand Commitments

- Name: CNCT Exam Prep.
- Interface language: English.
- The footer asks people who found the site useful to follow the author at https://github.com/MicheleScarlata, for other sites they might make for future exams. It is hidden while answering or browsing questions.
- The author's goal for the interface: "A minimalist, distraction-free quiz website used equally on mobile phones (one-handed portrait) and desktop browsers (keyboard-first). Clean typography, calm colors, high contrast, and clear visual feedback for selected, correct, and incorrect answers."
- Kept from an earlier request for a test like the Italian driving-licence quiz ("quiz patente"): numbered question boxes in rows of ten (five on phones), opened from the question counter. The true/false format was removed on request.

## Evidence on Hand

- `questions/ai-*.json`: 171 AI-generated questions, one file per chapter of the notes, all marked unverified.
- `questions/sample-past.json` and `questions/sample-ai.json`: 16 placeholder questions, no longer listed in `questions/index.json`. The ones marked "past" are samples, not real exam questions.
- `sources/main.pdf`: 200 pages of 2025/26 CNCT lecture notes by Andrea Amante. They are unofficial, partly AI-assisted, say they may contain errors, and include figures belonging to third parties.
- Absent, and not to be invented: real past exam papers, user numbers, testimonials, pass-rate claims, and any endorsement by PoliTo or the professor.

## Accessibility & Inclusion

- Phone (one hand, portrait) and desktop (keyboard first) matter equally. Every action must work by keyboard, and the main ones must be within thumb reach on a phone.
- High contrast in both themes: text at least 4.5:1.
- Selected, correct and incorrect are never shown by colour alone.

## Product Principles

1. **Match the real exam.** Exam simulation follows the confirmed rules, even where another rule would be friendlier.
2. **Every result leads to a next step.** A score should point to the topics and questions to drill.
3. **Be honest about where questions come from.** Always show whether a question is from a past exam or AI-generated, and whether its answer is unverified.
4. **Protect concentration.** Nothing unrelated to the question appears while someone is answering.
5. **Easy to pick up.** A classmate with only the link should be able to start without an account or instructions.
