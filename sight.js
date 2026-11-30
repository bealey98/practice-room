/* Sight-reading exercises written for this app, following the ABRSM violin sight-reading parameters (from 2024),
   with livelier rhythms than the bare minimum: syncopations and ties, rests on the beat, slurred and staccato mixes.
   Grade 3: about 8 bars, 1st position, keys up to B♭ major and G minor, dotted rhythms, semiquaver groups,
            ties, quaver rests, staccato, slurs, pizzicato at the end, accidentals within minor keys.
   Grade 4: adds 6/8, E♭ major, 3rd position (used where the music climbs above B on the E string), chromatic notes,
            anacrusis, hooked bowing, tenuto, accents, pause sign, pp and ff.
   tempo: beats per minute of `beat` ('q' = crotchet, 'q.' = dotted crotchet). */
window.SIGHT = {
  3: [
    { title: 'Promenade', tempo: { beat: 'q', bpm: 88 }, abc: `X:1
M:4/4
L:1/8
K:D
"^Moderato"!mf!D3 E (F2 A2) | (d3 c) (B/2A/2G/2F/2) G2 | z A .B .c d2- d c | B4 A2 z2 |
!p!(e d) (c B) A3 F | (G/2A/2B) (A/2G/2F) E2 z E | !crescendo(!F2 A2 d3/2c/2 B !crescendo)!c | !f!d2 .A2 .D2 z2 |]` },
    { title: 'Minuet', tempo: { beat: 'q', bpm: 108 }, abc: `X:1
M:3/4
L:1/8
K:F
"^Allegretto"!mf!F2 (A G) (F E) | .D2 .C2 z C | F3 G (A/2B/2) c | c4 B2- |
B (A G) (F E) D | C2 z2 (E G) | !crescendo(!(F/2G/2A/2B/2) c2 !crescendo)!A2 | !f!F4 z2 |]` },
    { title: 'Lament', tempo: { beat: 'q', bpm: 69 }, abc: `X:1
M:4/4
L:1/8
K:Am
"^Andante"!mp!A3 B c2 (B A) | ^G3/2A/2 B2 E4 | z c (B A) (^G A) B2- | B2 (A/2B/2c/2d/2) e4 |
!f!(e3 d) c3 B | (A/2B/2c) ^F2 ^G2 z E | !diminuendo(!A2 (c B) A2 !diminuendo)!^G2 | !p!A6 z2 |]` },
    { title: 'Country Dance', tempo: { beat: 'q', bpm: 92 }, abc: `X:1
M:2/4
L:1/8
K:Bb
"^Allegro"!f!(B/2c/2d/2e/2) .f .d | (c3/2d/2) .B .F | (G/2A/2B/2G/2) (F3/2E/2) | .D .F .B z |
!p!z F (G A) | (B/2A/2B/2c/2) d2- | d (c/2B/2) (A3/2G/2) | "^pizz."!f!B F B z |]` },
    { title: 'Evening Song', tempo: { beat: 'q', bpm: 76 }, abc: `X:1
M:3/4
L:1/8
K:Gm
"^Andante"!p!G2 (B A) (G ^F) | G (B2 d2) c | B3 A (G B) | A6 |
!mp!d2 (e/2d/2c) (B A) | (B c) d2 G2- | !diminuendo(!G (A B) A !diminuendo)!^F2 | !p!G4 z2 |]` }
  ],
  4: [
    { title: 'Barcarolle', tempo: { beat: 'q.', bpm: 50 }, abc: `X:1
M:6/8
L:1/8
K:G
"^Andante"D | !p!(G3/2A/2B) d2 B | (c3/2B/2A) ^G A E | D G B e "_III"!1!a2- | a (b c') !4!d'2 b |
!mf!(c'3/2b/2a) (g f e) | "_I"d3 z2 B | !diminuendo(!(A3/2G/2F) (E !diminuendo)!D) F | !pp!!fermata!G3- G2 |]` },
    { title: 'Gavotte', tempo: { beat: 'q', bpm: 92 }, abc: `X:1
M:4/4
L:1/8
K:D
"^Allegro moderato"!f!A2 (B/2c/2d/2e/2) | !>!f2 .e .d (c/2d/2e/2c/2) A2 | (B3/2c/2) .d .B (A/2G/2F/2E/2) D2 | z e "_III"!1!a2 (b c') !4!d'2 | !>!(c'3/2b/2) a f e2 z2 |
!p!(d/2"_I"c/2B/2A/2) (B/2A/2G/2F/2) E2 A2 | (F3/2G/2) A d (c3/2B/2) .A .G | !crescendo(!F A d f !crescendo)!e2 (d c) | !ff!!>!d2 z2 |]` },
    { title: 'Waltz in E♭', tempo: { beat: 'q', bpm: 116 }, abc: `X:1
M:3/4
L:1/8
K:Eb
"^Tempo di valse"!mp!E2 (G B) e2 | (d3/2.e/2) d2 B2 | (c =B c) !1!f "_III"!1!a2 | (b c') !4!d'2 b2 |
!mf!(c'3/2.b/2) a2 f2 | "_I"e2 (d =A) B2 | !diminuendo(!(G3/2.A/2) G2 !diminuendo)!F2 | !p!E4 z2 |]` },
    { title: 'Hornpipe', tempo: { beat: 'q', bpm: 72 }, abc: `X:1
M:4/4
L:1/8
K:Am
"^Allegro"e | !f!!>!c3/2B/2 A3/2B/2 c3/2d/2 e3/2c/2 | A2 .e2 .a2 z e | "_III"!1!a3/2b/2 c'3/2b/2 a3/2^g/2 a2 | !>!!4!d'2 !>!c'2 !>!b2 z2 |
!p!(A/2"_I"B/2c/2d/2) (e/2d/2c/2B/2) A2 ^G2 | (A3/2B/2) c e d3/2c/2 B ^G | !crescendo(!(A/2B/2c/2d/2) (e/2^f/2^g/2a/2) b2 !crescendo)!^g2 | !ff!!>!a2 .e2 !fermata!A3 |]` },
    { title: 'Song without Words', tempo: { beat: 'q', bpm: 66 }, abc: `X:1
M:4/4
L:1/8
K:C
"^Andante espressivo"!pp!E3/2F/2 G2- G c (B A) | G4- G z (E F) | !crescendo(!G3/2A/2 B c d e (f !crescendo)!g) | !mf!e2 "_III"!1!a2- a (b c') !4!d'- |
!f!d'2 (c' b) !tenuto!a2 !tenuto!g2 | !diminuendo(!(f e) (d "_I"c) B2 !diminuendo)!A2 | !p!G3/2F/2 E D (E F) !tenuto!D2 | !pp!!fermata!C6 z2 |]` }
  ]
};
