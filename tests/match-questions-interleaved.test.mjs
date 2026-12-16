import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("FormattedQuestionText.tsx implements interleaved matching list layout and header extraction", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /function parseMatchingHeaders/);
  assert.match(formatter, /bestInterleaved/);
  assert.match(formatter, /cleanItem/);
  assert.match(formatter, /Leaders\|Contribution\|నాయకులు\|కృషి/);
});

test("FormattedQuestionText.tsx separates glued letter markers like CommitteeC. and HyderabadD.", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /\(\?<=\[a-z\\u0c00-\\u0c7f\]\[\.\?!;:\]\?\)\(\?=\[A-H\]\\\./);
});

test("FormattedQuestionText.tsx prevents splitting inside years like 2009. and words like Andhra Pradesh.", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /\(\?<!\\d\)\(\?=\[1-9\]\\\./);
});

test("FormattedQuestionText.tsx formats inline coded language definitions and repairs glued or split roman numerals", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /code language\|కోడ్\\s\*భాషలో/);
  assert.match(formatter, /\(\?<=\[’'"”\]\)\[ \\t\]\*\(\?=\[‘'"“\]\)/);
  assert.match(formatter, /\(\?<=\[’'"”\]\)\[ \\t\]\*\(\?=\(\?:If\|Where\|Then\)\\b\|ఒకవేళ/);
  assert.match(formatter, /codeDefinitionItem/);
  assert.match(formatter, /code-group/);
});

test("FormattedQuestionText.tsx groups list items and prevents awkward breaks after 'and'", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify 'and' / 'or' guard before select/choose
  assert.match(formatter, /\(\?<!\\b\(\?:and\|or\|to\|in order to\)\\s\*\)/);

  // Verify group mapping for numbered/lettered lists
  assert.match(formatter, /group\.map/);
  assert.match(formatter, /key=\{`group-\$\{group\[0\]\.index\}`\}/);
});

test("FormattedQuestionText.tsx handles glued markers like year.3. The and repairs OCR year/word spaces", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /18\\d\|19\\d\|20\\d/);
  assert.match(formatter, /Prades/);
  assert.match(formatter, /\[a-zA-Z\\d\\u0c00-\\u0c7f\]/);
});

test("FormattedQuestionText.tsx supports matching paired rows without dash and letters beyond H (W, X, Y, Z)", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify pairRowRegex supports whitespace-separated items with lookahead
  assert.match(formatter, /pairRowRegex[\s\S]*?\\s\+\(\?=\(\?:\\\(/);

  // Verify Set I / Set II heading extraction for Matching Sets
  assert.match(formatter, /Matching\\s\+Sets\?\|Sets\?/);

  // Verify alphabetic list items support full A-Z range
  assert.match(formatter, /alphabeticListItem = \/\^\(\?:\\\(\[a-zA-Z\]\\\)/);
});

test("FormattedQuestionText.tsx protects Telugu era markers and abbreviations from splitting", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify Telugu era tokens protection
  assert.match(formatter, /__TEL_ERA_1_/);
  assert.match(formatter, /__TEL_ERA_2_/);
  assert.match(formatter, /__TEL_ABBR_/);

  // Verify Telugu abbreviations lookbehind in sentence splitting regex
  assert.match(formatter, /రూ\|క్రీ\|శా\|హి\|వి\|పూ\|శ\|డా\|ప్రొ\|శ్రీ\|చి\|కు\|సం\|నెం\|పు/);

  // Verify Telugu abbreviation guard in renderBlocks
  assert.match(formatter, /isTeluguAbbrOrEra/);
});

test("FormattedQuestionText.tsx joins accidental line breaks after prepositions and guards lone unparenthesized letter markers", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify preposition merge pattern supports single-letter person initials like 'I.' after 'right of'
  assert.match(formatter, /right of\|left of\|next to\|opposite to\|neighbor of/);

  // Verify lone unparenthesized letter/Roman numerals are guarded against bullet rendering
  assert.match(formatter, /group\.length === 1/);
  assert.match(formatter, /!\/\^\\\(\/\.test\(group\[0\]\.marker\)/);

  // Verify glued period sentence start separation (e.g. thesides.A sits -> thesides. A sits)
  assert.match(formatter, /\(\?<=\[a-z0-9\]\)\\\.\(\[A-Z\]\\s\)/);
});

test("FormattedQuestionText.tsx protects E.g. and i.e. from splitting and separates NOTE clauses", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify Latin abbreviation tokens
  assert.match(formatter, /__LATIN_ABBR_1_/);
  assert.match(formatter, /__LATIN_ABBR_2_/);

  // Verify break before NOTE clauses
  assert.match(formatter, /NOTE\|Note\|సూచన\|గమనిక/);
});

test("FormattedQuestionText.tsx protects person initials like K. V. Viswanathan and avoids false Roman numeral V splitting", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify English initial tokens and title guards
  assert.match(formatter, /__INIT_1_/);
  assert.match(formatter, /__INIT_2_/);
  assert.match(formatter, /__INIT_TITLE_/);

  // Verify Telugu initial tokens and title guards
  assert.match(formatter, /__TEL_INIT_1_/);
  assert.match(formatter, /__TEL_INIT_2_/);
  assert.match(formatter, /__TEL_INIT_TITLE_/);

  // Verify Roman numeral V context guard
  assert.match(formatter, /hasRomanNumeralContext/);

  // Verify isPersonInitial guard in renderBlocks
  assert.match(formatter, /isPersonInitial/);
});

test("FormattedQuestionText.tsx protects explanation statement evaluations and prevents false matching list splitting", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  // Verify evaluation lookbehind in inlineListRegex
  assert.match(formatter, /Thus\|Therefore\|Hence\|So\|Consequently\|Because\|Since\|Statement/);
  assert.match(formatter, /కాబట్టి\|కావున\|అందువల్ల\|అందుచేత\|దీని\\s\*ప్రకారం\|ప్రకారం/);

  // Verify evaluation lookahead in inlineListRegex
  assert.match(formatter, /తప్పు\|సత్యం\|నిజం\|సరైనది\|సరియైనది\|సరికానిది\|సరికాదు\|కాదు\|చెల్లదు\|వర్తిస్తుంది/);

  // Verify pairRowRegex restricts parenthesized markers to single letter or 1-2 digits
  assert.match(formatter, /\[a-zA-Z\]\|\\d\{1,2\}/);

  // Verify pairedIndices contiguity check in matchingListLayout
  assert.match(formatter, /pairedIndices\.length === \(pairedIndices\[pairedIndices\.length - 1\] - pairedIndices\[0\] \+ 1\)/);
});

test("FormattedQuestionText.tsx splits Telugu match colons, joins soft wraps, and formats aligned mobile match tables", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /\[A-Za-z\\u0c00-\\u0c7f\\\)\\\]\]/);
  assert.match(formatter, /useCompactPairTable/);
  assert.match(formatter, /grid grid-cols-2 divide-x/);
  assert.match(formatter, /\[text-wrap:pretty\]/);
  assert.doesNotMatch(formatter, /\[overflow-wrap:anywhere\]/);
});

test("FormattedQuestionText.tsx preserves Roman numeral lists starting with I. and prevents false person initial exclusion", async () => {
  const formatter = await read("components/questions/FormattedQuestionText.tsx");

  assert.match(formatter, /!isPartOfList/);
  assert.match(formatter, /!\/\^\[iI\]\[\.\)\]\$\//);
});

async function loadFormattedQuestionText() {
  const source = await read("components/questions/FormattedQuestionText.tsx");
  const ts = require("typescript");
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");

  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "React", js);
  fn(mod.exports, require, mod, React);
  return {
    React,
    renderToStaticMarkup,
    FormattedQuestionText: mod.exports.FormattedQuestionText,
  };
}

test("FormattedQuestionText formats Telugu statement lists and trailing prompts identically to English", async () => {
  const { React, renderToStaticMarkup, FormattedQuestionText } = await loadFormattedQuestionText();

  const variants = [
    "రెండవ కర్ణాటక యుద్ధం (1749–1754) గురించి కింది ప్రకటనలను పరిశీలించండి: A. రాబర్ట్ క్లైవ్ ఆర్కాట్‌ను ఆక్రమించి రక్షించుకున్న ప్రసిద్ధ ఘటన ఈ యుద్ధంలో జరిగింది. B. ఇది ఐక్స్-లా-చాపెల్ సంధితో ముగిసింది. పై వాటిలో ఏది సరైనది?",
    "రెండవ కర్ణాటక యుద్ధం (1749–1754) గురించి కింది ప్రకటనలను పరిశీలించండి:\n\nA. రాబర్ట్ క్లైవ్ ఆర్కాట్‌ను ఆక్రమించి రక్షించుకున్న ప్రసిద్ధ ఘటన ఈ యుద్ధంలో జరిగింది. B. ఇది ఐక్స్-లా-చాపెల్ సంధితో ముగిసింది. పై వాటిలో ఏది సరైనది?",
    "రెండవ కర్ణాటక యుద్ధం (1749–1754) గురించి కింది ప్రకటనలను పరిశీలించండి:\nA. రాబర్ట్ క్లైవ్ ఆర్కాట్‌ను ఆక్రమించి రక్షించుకున్న ప్రసిద్ధ ఘటన ఈ యుద్ధంలో జరిగింది.\nB. ఇది ఐక్స్-లా-చాపెల్ సంధితో ముగిసింది.\nపై వాటిలో ఏది సరైనది?",
  ];

  for (const text of variants) {
    const html = renderToStaticMarkup(React.createElement(FormattedQuestionText, { text }));
    assert.match(html, /<strong[^>]*>A\.<\/strong>/);
    assert.match(html, /<strong[^>]*>B\.<\/strong>/);
    assert.match(html, /<p[^>]*>పై వాటిలో ఏది సరైనది\?<\/p>/);
  }

  const teluguDigitsHtml = renderToStaticMarkup(
    React.createElement(FormattedQuestionText, {
      text: "కింది ప్రకటనలను పరిశీలించండి: ౧. మొదటి ప్రకటన. ౨. రెండవ ప్రకటన. పై వాటిలో ఎన్ని సరైనవి?",
    }),
  );
  assert.match(teluguDigitsHtml, /<strong[^>]*>౧\.<\/strong>/);
  assert.match(teluguDigitsHtml, /<strong[^>]*>౨\.<\/strong>/);
  assert.match(teluguDigitsHtml, /<p[^>]*>పై వాటిలో ఎన్ని సరైనవి\?<\/p>/);

  const teluguLettersHtml = renderToStaticMarkup(
    React.createElement(FormattedQuestionText, {
      text: "కింది ప్రకటనలను పరిశీలించండి: ఎ. మొదటి అంశం. బి. రెండవ అంశం. పై వాటిలో ఏవి సరైనవి?",
    }),
  );
  assert.match(teluguLettersHtml, /<strong[^>]*>ఎ\.<\/strong>/);
  assert.match(teluguLettersHtml, /<strong[^>]*>బి\.<\/strong>/);
  assert.match(teluguLettersHtml, /<p[^>]*>పై వాటిలో ఏవి సరైనవి\?<\/p>/);

  const matchListHtml = renderToStaticMarkup(
    React.createElement(FormattedQuestionText, {
      text: "Match the Directive Principle of State Policy (List-I) with its constitutional category under Part IV (List-II): List-I: A. Promotion of cottage industries (Article 43), B. Equal justice and free legal aid (Article 39A), C. Uniform Civil Code (Article 44), D. Separation of Judiciary from Executive (Article 50). List-II: 1. Gandhian Principle, 2. Socialistic Principle, 3. Liberal-Intellectual Principle. Select the correct answer using the code given below:",
    }),
  );
  assert.match(matchListHtml, />List-I<\/p>/);
  assert.match(matchListHtml, />List-II<\/p>/);
  assert.match(matchListHtml, />A\.<\/span><span>Promotion of cottage industries \(Article 43\)<\/span>/);
  assert.match(matchListHtml, />D\.<\/span><span>Separation of Judiciary from Executive \(Article 50\)\.<\/span>/);
  assert.match(matchListHtml, />1\.<\/span><span>Gandhian Principle<\/span>/);
  assert.match(matchListHtml, />3\.<\/span><span>Liberal-Intellectual Principle\.<\/span>/);
  assert.match(matchListHtml, /<p>Select the correct answer using the code given below:<\/p>/);

  const teluguMatchListHtml = renderToStaticMarkup(
    React.createElement(FormattedQuestionText, {
      text: "ఆదేశిక సూత్రాలను (జాబితా-I) రాజ్యాంగంలోని భాగం IV క్రింద వాటి వర్గీకరణలతో (జాబితా-II) జతపరచండి: జాబితా-I: A. కుటీర పరిశ్రమల ప్రోత్సాహం (అధికరణ 43), B. సమాన న్యాయం మరియు ఉచిత న్యాయ సహాయం (అధికరణ 39A), C. ఉమ్మడి పౌర స్మృతి - UCC (అధికరణ 44), D. కార్యనిర్వాహక వర్గం నుండి న్యాయవ్యవస్థను వేరు చేయడం (అధికరణ 50). జాబితా-II: 1. గాంధేయ సూత్రం, 2. సామ్యవాద సూత్రం, 3. ఉదారవాద-మేధో సూత్రం. క్రింద ఇవ్వబడిన కోడ్ ఉపయోగించి సరైన సమాధానాన్ని ఎంచుకోండి:",
    }),
  );
  assert.match(teluguMatchListHtml, />జాబితా-I<\/p>/);
  assert.match(teluguMatchListHtml, />జాబితా-II<\/p>/);
  assert.match(teluguMatchListHtml, />A\.<\/span><span>కుటీర పరిశ్రమల ప్రోత్సాహం \(అధికరణ 43\)<\/span>/);
  assert.match(teluguMatchListHtml, />D\.<\/span><span>కార్యనిర్వాహక వర్గం నుండి న్యాయవ్యవస్థను వేరు చేయడం \(అధికరణ 50\)\.<\/span>/);
  assert.match(teluguMatchListHtml, />1\.<\/span><span>గాంధేయ సూత్రం<\/span>/);
  assert.match(teluguMatchListHtml, />3\.<\/span><span>ఉదారవాద-మేధో సూత్రం\.<\/span>/);
  assert.match(teluguMatchListHtml, /<p>క్రింద ఇవ్వబడిన కోడ్ ఉపయోగించి సరైన సమాధానాన్ని ఎంచుకోండి:<\/p>/);
});

test("FormattedQuestionText preserves decimal numbers ending a sentence without splitting into numbered lists", async () => {
  const { React, renderToStaticMarkup, FormattedQuestionText } = await loadFormattedQuestionText();

  const englishDecimal =
    "The average of 6 consecutive integers is 19.5. What is the average of the first and the last of these integers?";
  const englishHtml = renderToStaticMarkup(React.createElement(FormattedQuestionText, { text: englishDecimal }));
  assert.match(englishHtml, /is 19\.5\. What is the average/);
  assert.doesNotMatch(englishHtml, /<strong[^>]*>5\.<\/strong>/);

  const teluguDecimal =
    "6 వరుస పూర్ణ సంఖ్యల సగటు 19.5. మొదటి మరియు చివరి పూర్ణ సంఖ్యల సగటు ఎంత?";
  const teluguHtml = renderToStaticMarkup(React.createElement(FormattedQuestionText, { text: teluguDecimal }));
  assert.match(teluguHtml, /సగటు 19\.5\. మొదటి మరియు చివరి/);
  assert.doesNotMatch(teluguHtml, /<strong[^>]*>5\.<\/strong>/);

  const multipleDecimals = "First is 19.1. Next is 19.2. End.";
  const multipleHtml = renderToStaticMarkup(React.createElement(FormattedQuestionText, { text: multipleDecimals }));
  assert.match(multipleHtml, /First is 19\.1\. Next is 19\.2\. End\./);
  assert.doesNotMatch(multipleHtml, /<strong[^>]*>1\.<\/strong>/);

  const decimalBeforeList = "Value is 1.5. 1. Statement one. 2. Statement two.";
  const listHtml = renderToStaticMarkup(React.createElement(FormattedQuestionText, { text: decimalBeforeList }));
  assert.match(listHtml, /<p[^>]*>Value is 1\.5\.<\/p>/);
  assert.match(listHtml, /<strong[^>]*>1\.<\/strong>/);
  assert.match(listHtml, /<strong[^>]*>2\.<\/strong>/);
});
