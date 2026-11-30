/* Sight-reading exercises written for this app, following the ABRSM violin sight-reading parameters (from 2024).
   Grade 3: about 8 bars, 1st position, keys up to C/F/B♭ major and A/D/G minor, dotted rhythms, simple semiquavers,
            ties, quaver rests, staccato, pizzicato at the end, accidentals within minor keys.
   Grade 4: adds 6/8, E♭ major, shifts between 1st and 3rd positions, chromatic notes, anacrusis, hooked bowing,
            tenuto, accents, pause sign, pp and ff.
   tempo: beats per minute of `beat` ('q' = crotchet, 'q.' = dotted crotchet). */
window.SIGHT = {
  3: [
    { title: 'Morning Walk', tempo: { beat: 'q', bpm: 84 }, abc: `X:1
M:4/4
L:1/8
K:D
"^Moderato"!mf!D2 F2 A2 d2 | c3 B A4 | B2 G2 E2 c2 | d3 c B2 A2 | !p!F2 G2 A2 F2 | E3 F G4 | !crescendo(!F2 A2 d2 !crescendo)!c2 | !f!d4 z4 |]` },
    { title: 'Minuet', tempo: { beat: 'q', bpm: 104 }, abc: `X:1
M:3/4
L:1/8
K:G
"^Allegretto"!mf!B2 G2 A2 | B3 c d2 | .e2 .d2 .c2 | B4 z2 | !p!A2 B2 c2 | d3 e d2 | (c2 B2) A2 | G4 z2 |]` },
    { title: 'Lament', tempo: { beat: 'q', bpm: 66 }, abc: `X:1
M:4/4
L:1/8
K:Dm
"^Andante"!mp!D2 F2 A3 G | F2 E2 D4 | A2 =B2 ^c3 d | e4 A4 | !crescendo(!d2 c2 B2 !crescendo)!A2 | !f!G3 F E2 ^C2 | !diminuendo(!D2 E2 F2 !diminuendo)!^C2 | !p!D6 z2 |]` },
    { title: 'Country Dance', tempo: { beat: 'q', bpm: 96 }, abc: `X:1
M:2/4
L:1/8
K:A
"^Allegro"!f!.A .c .e .c | d3/2c/2 B2 | .B .d .f .d | e3/2d/2 c2 | !p!A/2B/2c/2d/2 e2 | f/2e/2d/2c/2 B2 | c3/2B/2 A G | "^pizz."!f!A2 z2 |]` },
    { title: 'Evening Song', tempo: { beat: 'q', bpm: 72 }, abc: `X:1
M:3/4
L:1/8
K:Gm
"^Lento"!p!G2 B2 d2 | d3 c B2 | A2 ^F2 G2- | G6 | !mp!B2 c2 d2 | e3 d c2 | !diminuendo(!B2 A2 !diminuendo)!^F2 | !p!G4 z2 |]` }
  ],
  4: [
    { title: 'Barcarolle', tempo: { beat: 'q.', bpm: 54 }, abc: `X:1
M:6/8
L:1/8
K:G
"^Andante"D | !p!G2 B d2 B | c2 e g2 e | "_III"!1!d2 g b2 g | a3 f2 d | "_I"!mf!G2 B d2 g | f2 e d2 c | !diminuendo(!B2 G A2 !diminuendo)!F | !pp!!fermata!G3- G2 |]` },
    { title: 'Gavotte', tempo: { beat: 'q', bpm: 88 }, abc: `X:1
M:4/4
L:1/8
K:D
"^Allegro moderato"!f!!>!d2 A2 F2 A2 | d/2e/2f/2g/2 a2 f2 d2 | "_III"!2!e2 g2 b2 g2 | !>!a4 f4 | "_I"!p!B2 d2 c2 e2 | d/2c/2B/2A/2 B2 G2 E2 | !crescendo(!F2 A2 E2 !crescendo)!c2 | !f!d4 z4 |]` },
    { title: 'Waltz in E♭', tempo: { beat: 'q', bpm: 112 }, abc: `X:1
M:3/4
L:1/8
K:Eb
"^Tempo di valse"!mp!E2 G2 B2 | (B3/2.c/2) B2 G2 | A2 c2 e2 | d4 B2 | c2 =A2 B2 | (G3/2.A/2) G2 E2 | !diminuendo(!F2 B2 !diminuendo)!D2 | !p!E4 z2 |]` },
    { title: 'Hornpipe', tempo: { beat: 'q', bpm: 76 }, abc: `X:1
M:2/4
L:1/8
K:Am
"^Allegro"E | !f!A/2B/2c/2d/2 e c | "_III"!2!e/2f/2g/2a/2 b a | ^g/2a/2b/2^g/2 a2 | !>!e2 !>!c2 | "_I"!p!d/2e/2d/2c/2 B A | ^G A B ^G | !crescendo(!A/2B/2c/2d/2 !crescendo)!e ^G | !ff!!fermata!A3 |]` },
    { title: 'Song without Words', tempo: { beat: 'q', bpm: 63 }, abc: `X:1
M:4/4
L:1/8
K:C
"^Andante espressivo""_III"!pp!!1!G2 c2 e3 d | c2 B2 A4 | !crescendo(!d2 f2 a3 !crescendo)!g | !mf!f2 e2 d4 | !diminuendo(!e2 c2 !tenuto!B2 !diminuendo)!!tenuto!A2 | "_I"G2 ^F2 G4 | !f!c2 e2 G2 B2 | !fermata!c6 z2 |]` }
  ]
};
