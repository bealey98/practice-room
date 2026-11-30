/* Sight-reading exercises written for this app, following the ABRSM violin sight-reading parameters (from 2024),
   which are cumulative from grade to grade. The pieces use livelier rhythms than the bare minimum.
   Grade 1: 4 bars, 1st position, D and A majors, 2/4 3/4 4/4, crotchets, minims and quavers, f and p, separate bows.
   Grade 2: 8 bars, adds G major and E minor, the G string, dotted minims, rests, two-note slurs, mp, hairpins.
   Grade 3: about 8 bars, keys up to B♭ major and G minor, dotted rhythms, semiquaver groups,
            ties, quaver rests, staccato, slurs, pizzicato at the end, accidentals within minor keys.
   Grade 4: adds 6/8, E♭ major, 3rd position (used where the music climbs above B on the E string), chromatic notes,
            anacrusis, hooked bowing, tenuto, accents, pause sign, pp and ff.
   Grade 5: 8–16 bars, adds E and A♭ majors, shifts as needed, simple syncopation, changes between arco and pizzicato,
            slowing at the end, simple chords at the end.
   tempo: beats per minute of `beat` ('q' = crotchet, 'q.' = dotted crotchet). */
window.SIGHT = {
  1: [
    { title: 'First Light', tempo: { beat: 'q', bpm: 80 }, abc: `X:1
M:4/4
L:1/8
K:D
"^Moderato"!f!D2 F2 A2 A2 | B A G F E4 | !p!F2 A2 G E F D | E2 E2 D4 |]` },
    { title: 'Swing', tempo: { beat: 'q', bpm: 96 }, abc: `X:1
M:3/4
L:1/8
K:A
"^Allegretto"!f!A2 c2 e2 | f e d c B2 | !p!c2 A2 B2 | A4 z2 |]` },
    { title: 'Little March', tempo: { beat: 'q', bpm: 100 }, abc: `X:1
M:2/4
L:1/8
K:D
"^March"!f!D2 F A | d2 A2 | !p!B A G E | D2 z2 |]` },
    { title: 'Echo', tempo: { beat: 'q', bpm: 88 }, abc: `X:1
M:4/4
L:1/8
K:A
"^Moderato"!f!A2 B c d2 c2 | B2 E2 A4 | !p!A2 B c d2 c2 | B2 e2 A4 |]` },
    { title: 'Waltz', tempo: { beat: 'q', bpm: 108 }, abc: `X:1
M:3/4
L:1/8
K:D
"^Tempo di valse"!p!D2 F2 A2 | B2 A2 z2 | !f!d2 c B A2 | D4 z2 |]` }
  ],
  2: [
    { title: 'Country Lane', tempo: { beat: 'q', bpm: 84 }, abc: `X:1
M:4/4
L:1/8
K:G
"^Moderato"!mf!G2 B2 d2 B2 | (c B) (A G) A4 | B2 G2 E2 B,2 | D6 z2 |
!mp!G2 (A B) c2 A2 | !crescendo(!B2 d2 e2 !crescendo)!d2 | !f!c2 A2 F2 A2 | G6 z2 |]` },
    { title: 'Lullaby', tempo: { beat: 'q', bpm: 72 }, abc: `X:1
M:3/4
L:1/8
K:Em
"^Gently"!p!E2 G2 B2 | (A G) F2 E2 | (G A) B2 e2 | B6 |
!mp!(c B) A2 G2 | !crescendo(!F2 A2 !crescendo)!c2 | !diminuendo(!B2 (A G) !diminuendo)!F2 | !p!E6 |]` },
    { title: 'Hopscotch', tempo: { beat: 'q', bpm: 104 }, abc: `X:1
M:2/4
L:1/8
K:D
"^Allegro"!f!D F A d | (c B) A2 | B G E G | F2 z2 |
!p!(A B) (c d) | e2 A2 | !crescendo(!d c B !crescendo)!c | !f!d2 z2 |]` },
    { title: 'Highland Air', tempo: { beat: 'q', bpm: 76 }, abc: `X:1
M:4/4
L:1/8
K:A
"^Andante"!mf!A2 c2 e2 (c A) | B2 (c B) A4 | !mp!E2 A2 c2 (B A) | B6 z2 |
!crescendo(!c2 e2 f2 !crescendo)!a2 | !f!(g f) e2 c4 | !diminuendo(!B2 (c B) !diminuendo)!A2 E2 | !p!A6 z2 |]` },
    { title: 'Round Dance', tempo: { beat: 'q', bpm: 100 }, abc: `X:1
M:3/4
L:1/8
K:G
"^Allegretto"!f!G2 B2 d2 | (e d) c2 B2 | A2 F2 D2 | G4 z2 |
!p!B,2 D2 G2 | (A B) c2 A2 | !crescendo(!B2 d2 !crescendo)!g2 | !f!G6 |]` }
  ],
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
  ],
  5: [
    { title: 'Serenade', tempo: { beat: 'q', bpm: 72 }, abc: `X:1
M:3/4
L:1/8
K:E
"^Andante"!p!E2 (G3/2A/2) B2 | (c B) e2- e B | (A G) F2 (^E F) | G4 z B |
!mp!(c3/2d/2) e2 "_III"!1!a2- | a (b c') b a2 | (g f) e2 ("_I"d c) | B6 |
!crescendo(!(c d) e2 f2 | !crescendo)!(g a) b2 e2 | "^rit."!diminuendo(!(f3/2e/2) (d c) !diminuendo)!B2 | !pp!!fermata![EBe]6 |]` },
    { title: 'Scherzo', tempo: { beat: 'q', bpm: 96 }, abc: `X:1
M:2/4
L:1/8
K:Ab
"^Allegro vivace"!f!(E/2A/2c/2e/2) .a .e | (f3/2e/2) .c .A | (B/2c/2d/2B/2) .G .E | A2 z2 |
"^pizz."!p!z c z e | z a e c | z B G E | A2 z2 |
"^arco"!f!(c/2d/2e/2!1!f/2) "_III"!1!a3/2b/2 | !>!c'2- c' a | "^rit."!crescendo(!(f/2e/2d/2c/2) (d !crescendo)!B) | !ff!"_I"[A,Ec]2 z2 |]` },
    { title: 'Siciliano', tempo: { beat: 'q.', bpm: 46 }, abc: `X:1
M:6/8
L:1/8
K:Gm
"^Andante"D | !p!(G3/2A/2B) d2 B | (c3/2B/2A) ^F2 D | (G3/2A/2B) (c d e) | d3- d2 e |
!mp!(f3/2e/2d) (^c d !1!f) | "_III"!1!a3- a (b c') | !4!d'2 a (b a g) | (f3/2e/2d) A2 "_I"d |
!mf!(e3/2d/2c) =B c d | (G3/2A/2B) "^rit."(A G ^F) | !diminuendo(!G2 B !diminuendo)!d2 ^F | !pp!!fermata![G,DB]5 |]` },
    { title: 'Toccatina', tempo: { beat: 'q', bpm: 96 }, abc: `X:1
M:4/4
L:1/8
K:D
"^Allegro"!f!(D/2F/2A/2d/2) .f .d !>!a2 (f d) | (e/2f/2g/2e/2) .c .A !>!d4 | z d !>!f2 z f !>!a2 | (g f) (e d) (c d) e2 |
!p!z e "_III"!1!a2 (b c') !4!d'2 | (c'/2b/2a/2g/2) (f/2g/2a/2f/2) e2 z2 | "_I"!mf!d2- d (c B) (A G) F | E (F G) A- A B c2 |
"^pizz."!f!d A F z "^arco"(d/2e/2f/2g/2) a2 | "^rit."(g f) (e c) !>!d2 !ff!!fermata![DAf]2 |]` },
    { title: 'Nocturne', tempo: { beat: 'q', bpm: 60 }, abc: `X:1
M:4/4
L:1/8
K:A
"^Lento espressivo"!pp!A,2 (C3/2E/2) A2- A c | (B A) G A B4 | !mp!c2 (d c) B2- B E | (A3/2B/2) c e !tenuto!a2 !tenuto!e2 |
!crescendo(!(f3/2e/2) d c B c d !crescendo)!e | !mf!!1!f2 "_III"!1!a2- a (b c') !4!d' | !f!(c'3/2b/2) a f e2 "_I"c2 | !diminuendo(!(d c) (B A) =G2 !diminuendo)!F2 |
"^rit."!p!E2 (A3/2B/2) c2 B2 | !pp!!fermata![A,Ec]8 |]` }
  ]
};
