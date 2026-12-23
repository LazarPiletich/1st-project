# Moj srpski

A Serbian course that lives on your phone: 100 lessons from A0 to C1, made for someone who grew up hearing Serbian and wants the grammar to catch up. It is a website that installs to the home screen and works offline. No account, no server, no ads, no running costs.

## Put it on your phone

**iPhone:** open the site in Safari, tap Share, tap Add to Home Screen, tap Add. Open it once from the icon while online. After that it works without a connection.

**Android:** open it in Chrome, tap the menu, tap Install app.

Always open it the same way. On iPhone the home screen app and Safari keep separate progress.

## What is inside

- 100 lessons (idea, story, drills, your turn, check), homework for each, Sunday tests, level exams and a final
- 117 short texts and stories, 10 branching conversations, a phrasebook and a two-way dictionary
- Every word can be tapped: meaning, case, the reason for the case, all forms
- Endless drills with worked explanations, a case machine, picture prompts, hands-free listening
- Spaced repetition for words, a map of weak spots, saved recordings and writing
- Latin, Cyrillic or both; Serbian, English or both; case colours on or off

## What to know

- **All sound is speech synthesis from your device.** There are no recorded speakers. iPhones have no Serbian voice; download the Croatian one in Settings, Accessibility, Spoken Content, Voices. Without a voice, listening drills are left out.
- **Grading of free writing and speaking is by copy and paste.** The app prepares the text for any AI chat, and you paste the feedback back.
- **Progress lives only on the device.** Use Settings, Backup.
- **No textbook material is included.** All texts and drills were written for this course. The per-book source maps from the original brief were not made, because the books were not available.
- The texts have been checked by software (every word is matched to a form in the lexicon), not by a native-speaker editor. Mistakes are possible; "I think I was right" records your objection.

## Development

```
cd app
npm install
npm run build   # checks the content, type-checks, writes ../docs
npm test        # grammar, script and answer-checker tests
npx tsx scripts/check-drills.ts   # exercises every drill generator
```

`app/content` holds the lessons and lexicon as plain text. `app/curriculum/syllabus.json` lists the course. `app/src/audio.ts` is the only file that touches speech, so another voice source can replace it there. `docs` is the built site.

## Credits

Word frequencies: [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer, CC BY-SA 4.0. Fonts: PT Sans, Yanone Kaffeesatz, Source Serif 4, all SIL Open Font License.
