const WORD_TIERS = [

  // ── Tier 0 ─────────────────────────────────────────────────────────────
  // 3-5 letters | mix of easy, tricky short combos, and uncommon spellings
  [
    // easy warmup
    'orb','arc','hex','ion','ray','bolt','beam','void','warp','flux',
    'nova','core','ring','dark','star','fuel','node','zone','base','ship',
    // tricky to type accurately
    'quiz','jinx','lynx','byte','zeal','myth','sync','waxy','buzz','fizz',
    'quip','zest','glyph','vex','nth','cwm','gym','hymn','lynx','fjord',
    // uncommon / rare short words
    'spry','wry','fawn','wick','crux','dusk','smew','wren','oxen','ibis',
    'ebon','erne','narc','tarn','byre','mewl','burg','loch','pyre','dojo'
  ],

  // ── Tier 1 ─────────────────────────────────────────────────────────────
  // 5-8 letters | medium difficulty, Lorem Ipsum words, unusual combos
  [
    // science / space
    'quartz','sphinx','rhythm','oxygen','proton','photon','vector','plasma',
    'matrix','vortex','cipher','nebula','pulsar','fusion','galaxy','cosmic',
    // tricky combos (double letters, awkward finger rolls)
    'frenzy','syntax','exempt','jukebox','phlegm','lymph','nymph','crypt',
    'writhe','squirt','swatch','strive','strewn','scruff','thwart','schism',
    // Lorem Ipsum words (recognizable but unusual)
    'ipsum','dolor','labore','dolore','veniam','fugiat','mollit','aliqua',
    'tempor','culpa','magna','minim','anim',
    // uncommon vocabulary
    'fjords','phlox','pygmy','sylph','zephyr','whimsy','knave','brogue',
    'dirge','tryst','quaff','whelp','gloam','croft','shoal','fetid','lithe'
  ],

  // ── Tier 2 ─────────────────────────────────────────────────────────────
  // 8-12 letters | Lorem Ipsum phrases, scientific terms, rare vocabulary
  [
    // Lorem Ipsum (full-length words — hard to type, familiar but long)
    'consectetur','adipiscing','incididunt','exercitation','ullamco',
    'laboris','aliquip','commodo','consequat','reprehenderit',
    'voluptate','pariatur','excepteur','occaecat','cupidatat',
    'proident','officia','deserunt','laborum',
    // scientific / technical
    'algorithm','synthesis','labyrinth','ephemeral','chrysalis',
    'cataclysm','conjecture','phosphorus','quicksand','cryptogram',
    'juxtapose','kerfuffle','whirlpool','algorithm','beekeeper',
    // hard letter patterns
    'rhythmical','strengths','broughams','squelching','thumbscrew',
    'catchphrase','clumsiness','fluffiness','wordlessly','knighthood',
    // uncommon but satisfying
    'sycophant','melancholy','clandestine','nefarious','ubiquitous',
    'querulous','loquacious','perfidious','voracious','tenacious',
    'magnanimous','perspicacious','obstreperous','pulchritude'
  ],

  // ── Tier 3 ─────────────────────────────────────────────────────────────
  // 12-20 letters | rare, hard-to-type, boss-level words
  [
    // Lorem Ipsum long
    'exercitationes','reprehenderit',
    // scientific / academic
    'bibliography','cryptography','perpendicular','revolutionary',
    'onomatopoeia','psychotherapy','independently','parallelogram',
    'electromagnetic','extraterrestrial','phosphorescent',
    'acknowledgment','uncomfortable','straightforward',
    // hard to type accurately (awkward finger rolls)
    'antidisestablishment','supercalifragilistic',
    'rhythmicallywoven','strengthlessly',
    // rare real words (12-20 chars)
    'sesquipedalian','incomprehensible','counterintuitive',
    'verisimilitude','circumlocution','idiosyncrasies','serendipitously',
    'prestidigitation','infinitesimally','surreptitiously',
    'perspicaciously','whippersnapper','flibbertigibbet',
    'discombobulated','gobbledygook','honorificability',
    'phantasmagoria','loquaciousness','pusillanimous'
  ]

];

const _usedThisWave = new Set();

function pickWord(tier) {
  const list = WORD_TIERS[Math.min(tier, WORD_TIERS.length - 1)];
  const available = list.filter(w => !_usedThisWave.has(w));
  const pool = available.length > 0 ? available : list;
  if (available.length === 0) _usedThisWave.clear();
  const word = pool[Math.floor(Math.random() * pool.length)];
  _usedThisWave.add(word);
  return word;
}

function resetWordPool() {
  _usedThisWave.clear();
}
