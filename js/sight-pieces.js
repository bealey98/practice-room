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
   Grade 6: 12–16 bars, adds 9/8, 5/8 and 5/4, triplets, slowing then a tempo; range up to E (4th position).
   Grade 7: 16–20 bars, adds 7/8 and 7/4 and left-hand pizzicato (+); range up to G (5th and 6th positions).
   tempo: beats per minute of `beat` ('q' = crotchet, 'q.' = dotted crotchet, 'e' = quaver). */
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
  ],
  6: [
    { title: 'Pastorale', tempo: { beat: 'q.', bpm: 58 }, abc: `X:1
M:9/8
L:1/8
K:Bb
"^Andantino"!p!B3 (d2 c) (B2 F) | (G3/2A/2B) c3 (d2 e) | f3- (f e d) (c B A) | B6 z3 |
!mp!!1!f3 "_III"!1!a3- a (b c') | !4!d'3 (c' b a) (b c' d') | !mf!c'3 (b a g) f3 | "_I"(e d c) d3 z3 |
"^rit."!p!(B3/2c/2d) (c B A) (G A B) | !fermata!c6 z3 | "^a tempo"!mf!(F/2G/2A/2B/2c) (d e f) g3 | !crescendo(!(f e d) (c d e) !crescendo)!f3 |
!f!!fermata![DBf]6 z3 |]` },
    { title: 'Five-Step', tempo: { beat: 'e', bpm: 168 }, abc: `X:1
M:5/8
L:1/8
K:D
"^Allegretto"!f!!>!D F A !>!d2 | (c B A) (B c) | !>!d f a !>!(g f) | e3 z2 |
!p!(e/2f/2g) f (e d) | (c d e) A2 | !mp!(B/2c/2d) c (B A) | G3 F2 |
!f!e "_III"!1!a b ("_IV"!2!c' !3!d') | !4!e'3 (d' c') | (b a g) ("_I"f e) | "^rit."(d c B) A2 | !ff![DAf]3 z2 |]` },
    { title: 'Elegy', tempo: { beat: 'q', bpm: 63 }, abc: `X:1
M:4/4
L:1/8
K:Cm
"^Lento"!p!C3 D E2 (3(GFE) | D4 =B,2 z2 | !mp!(C E) (G c) (3(edc) (3(Bcd) | e4- e (d c B) |
!mf!c3 (d e f) g2 | (3(agf) (3(edc) =B4 | "^rit."(c3/2d/2) e c =B2 !fermata!G2 | "^a tempo"!p!C3 D E2 (3(GFE) |
(D E) (F G) (A c) (e !1!f) | !f!"_IV"!1!b3 (c' d') !4!e'3 | (d' c') (b a) (3(gfe) "_I"d2 | !mf!c3/2d/2 e c (3(=BAG) F2 |
"^rit."!diminuendo(!E D C =B, C2 !diminuendo)!D2 | !pp!!fermata![G,Ec]8 |]` },
    { title: 'Procession', tempo: { beat: 'q', bpm: 80 }, abc: `X:1
M:5/4
L:1/8
K:Fm
"^Maestoso"!mf!F2 F3/2G/2 A2 G2 F2 | (E D) C2 F4 z2 | A2 A3/2B/2 c2 B2 A2 | (G F) =E2 F4 z2 |
!p!c2 (3(dcB) A2 (3(BAG) F2 | =E2 (F G) A2- A G F2 | !crescendo(!c2 d2 e2 !crescendo)!!1!f4 | !f!"_III"!1!a4 (b c') !>!!4!d'2 c'2 |
(b a) !>!g2 (a b) c'4 | "_I"!mp!(B c) d2 (c B) A2 G2 | "^rit."F2 =E2 F2 (G A) G2 | !pp!!fermata![Fca]8 z2 |]` },
    { title: 'Capriccio', tempo: { beat: 'q', bpm: 84 }, abc: `X:1
M:2/4
L:1/8
K:A
"^Allegro"!f!(3ABc (3def | !>!a2 !>!e2 | (3(fga) (3(gfe) | d c2 B |
!p!(A/2B/2c/2d/2) (e/2f/2g/2a/2) | (b/2a/2g/2f/2) e2 | (3e"_III"!1!ab (3c'ba | "_IV"!3!d'2- d' !4!e' |
!f!!>!e'2 (d' c') | (3bag (3fe"_I"d | "^rit."c3/2d/2 B A | !fermata!E2 z2 |
"^a tempo"!p!(3ABc (3def | !crescendo(!(3efg !crescendo)!a2 | !ff!(a/2e/2c/2A/2) (e/2c/2A/2E/2) | !>![A,Eca]2 z2 |]` }
  ],
  7: [
    { title: 'Balkan Dance', tempo: { beat: 'e', bpm: 192 }, abc: `X:1
M:7/8
L:1/8
K:F#m
"^Vivo"!f!!>!F A !>!c e !>!(f e c) | !>!d c !>!B A !>!(G A B) | !>!c f !>!a f !>!(e d c) | B2 (c d) e3 |
!p!(f/2g/2a) (g/2f/2e) (d c B) | (c d) (^e f) g3 | !mf!!1!f2 "_III"!1!a2 (b c' d') | !>!c'2 (b a) g3 |
"^pizz."!f!F z A z c z f | a z f z c2 z | "^arco"!mp!(c/2d/2e/2f/2) "_III"!1!(a/2b/2) c' (d' c' b) | !f!"_V"!1!c'2 (d' e') !4!f'3 |
!>!e'2 (d' c') "_III"(b a g) | "_I"f2 (e d) c3 | "^rit."(B c) (d e) (f e d) | !ff!!fermata![Fca]6 z |]` },
    { title: 'Long Shadows', tempo: { beat: 'q', bpm: 69 }, abc: `X:1
M:7/4
L:1/8
K:Bbm
"^Lento"!p!B,4 D2 F4 (E D) C2 | D6 B,6 z2 | !mp!F4 (G A) B4 (c d) e2 | f8 e2 d4 |
(3(fed) c2 (3(dcB) A2 B4 =A2 | B6- B2 z2 F4 | !crescendo(!B2 c2 d2 e2 !1!f2 "_III"!1!a2 !crescendo)!b2 | !mf!"_V"!1!c'4 (d' e') !4!f'4 (e' d') c'2 |
!f!"_IV"!1!!tenuto!b4 !tenuto!a4 (g f) "_I"e4 | d4 c2 B6 B,2 | "^pizz."!p!B,2 z2 D2 z2 F2 z2 B2 | z2 F2 z2 D2 z2 B,4 |
"^arco"!mp!(3(BcB) (3(AGA) B4 c4 d2 | e6 (d c) d4 =A2 | "^rit."B4 (c B) A4 (B A) G2 | !pp!!fermata![B,Fd]12 z2 |]` },
    { title: 'Fiddler’s Trick', tempo: { beat: 'q', bpm: 96 }, abc: `X:1
M:2/4
L:1/8
K:G
"^Allegro"!f!(G/2A/2B/2c/2) d .B | (c/2B/2A/2G/2) !>!A2 | (B/2c/2d/2e/2) f .d | !>!g2 !+!e2 |
!p!B !+!e c !+!e | d !+!e B !+!e | (3(def) (3(gfe) | d2 z2 |
!mf!(e/2!1!f/2"_III"!1!a/2b/2) !3!c' "_IV"!3!d' | !4!e'2 (d' c') | ("_VI"!1!d'/2e'/2f'/2!4!g'/2) !>!f'2 | (e'/2d'/2c'/2"_III"b/2) a2 |
"_I"!p!d !+!e c !+!e | B !+!e A !+!D | !crescendo(!(G/2A/2B/2c/2) (d/2e/2f/2!crescendo)!g/2) | "^rit."!f!a3/2g/2 f e | !ff!!>!g2 !>![G,DBg]2 |]` },
    { title: 'Night Song', tempo: { beat: 'q.', bpm: 48 }, abc: `X:1
M:6/8
L:1/8
K:C#m
"^Andante"!p!G | (c3/2d/2e) (d c B) | (c3/2B/2A) ^B,2 C | (E3/2F/2G) (A B c) | B3- B2 G |
!mp!(c3/2d/2e) !1!f2 "_III"!1!a | (b3/2a/2b) !3!c'2 !2!b | "_IV"!2!c'3- c' (d' e') | !mf!!4!e'3 (d' c' b) |
"_I"!p!(a3/2g/2f) e2 d | (c3/2B/2A) G3 | "^rit."(A3/2B/2c) (B A G) | !fermata!c3- c2 G |
"^a tempo"!mp!(c3/2d/2e) (g f e) | !crescendo(!(f3/2e/2d) (e f !crescendo)!g) | !f!a2 (g f) (e d) | !diminuendo(!(c3/2B/2A) !diminuendo)!G2 ^B, | !pp!!fermata![Gce]5 |]` },
    { title: 'Toccata in B minor', tempo: { beat: 'q', bpm: 80 }, abc: `X:1
M:4/4
L:1/8
K:Bm
"^Allegro energico"!f!(B,/2D/2F/2B/2) (d/2c/2B/2F/2) (G/2B/2e/2d/2) (c/2B/2^A/2B/2) | !>!f2 .e .d (c/2d/2e/2c/2) ^A2 | (B/2c/2d/2e/2) (!1!f/2"_III"!1!a/2b/2c'/2) !4!d'2 (c' b) | (a/2b/2c'/2a/2) f2 (3(efg) f2 |
!p!z "_I"F (B d) (3(fed) (3(cBA) | (G3/2F/2) E2- E (D C) ^A, | !mf!B,2 (3(DFB) d2 (3(fba) | !>!g2 f2 e d c B |
"^pizz."!mp!B, F B d f2 z2 | "^arco"!f!(e/2!1!f/2"_III"!1!a/2b/2) ("_V"!1!c'/2d'/2e'/2f'/2) !>!e'2 (d' c') | (d'/2e'/2f'/2!4!g'/2) !>!f'2 (e'/2d'/2c'/2"_III"b/2) a2 | !diminuendo(!(g/2f/2e/2d/2) "_I"c2 B !diminuendo)!^A B2 |
!p!(3(Bcd) (3(cBA) G2- G F | "^rit."E2 (F3/2G/2) F2 ^E2 | !fermata!F4 z2 "^a tempo"!f!(F/2^A/2c/2e/2) | !ff!!>!f2 !>!(e/2c/2^A/2c/2) !>![B,Fdb]4 |]` }
  ]
};
