# Elysium v5: techniques, not abilities

The design the owner asked for (15 Dec 2026), in their words where possible:

- "The only starting ability someone should have is a punch." Abilities are learnt one at a time.
- Skills "represent honed physical actions, like dodging, blocking, enhancing for speed, melting, going invisible, mana shield, mana detection".
- They are learnt three ways: **by doing**, **from a teacher**, **by discovering** (trying something in your own words).
- "What has the lowest energy cost and is technically easiest comes first." For most creatures using force, it is technically easy to enhance their movements in a certain direction, to transfer extra kinetic energy into a punch to increase its force, and to help themselves accelerate.
- Free magic is open from the start, but what is possible grows with technique. Example: "a seamless invisibility means detecting all light that hits you and releasing the same input just past your skin, eliminating the light you emit; this requires high mastery at detecting light, releasing light, and a broad range of wavelengths." You can try anything at any stage, but you will fail if your technique is not there. **Attempts are limited: 1 per in-game day; 2 from level 100; 3 from level 1000.**
- "Magic should be represented as the physical manifestations of what we are doing." "I don't want glitter, I want freedom and real physical possibility." Not every ability is a projectile.
- **Full reset** of all characters when this goes live (owner's choice).
- The tutorial must be clear and the map easy to follow: follow the general advice (below).

## 1. Techniques

A technique is a honed physical action. Every character has a mastery level for each technique they know (1, 2, 3, … no cap; XP per level grows like skill levels do now, `12·2^((lv-1)/10)`). Mastery rises by **using** the technique (in fights, at the training ground, anywhere it does real work).

Start: **Punch** only (mastery 1). Walking, running, jumping are just the body; they are not techniques.

### 1.1 The tree (ordered by energy and by technical difficulty)

Delivery tiers, easiest first: **self** (your own body) → **touch** (contact) → **thrown** (matter leaving you) → **reach** (acting at a distance) → **field** (an area). Sensing comes before releasing.

`needs` = techniques and the mastery each must have reached before this one can be learnt. `school` = the magic type that must be yours (none = any soul / any body).

| id | name | school | what it physically is | needs |
|---|---|---|---|---|
| punch | Punch | — | fist (≈0.6 kg effective with forearm) at a speed set by Might; E = ½mv² | start |
| block | Block | — | raise the guard; the arms take the blow's force over a longer stopping distance | punch 2 |
| dodge | Dodge | — | a fast roll that carries you out of where the blow lands (no invulnerability) | punch 2 |
| sense-mana | Sense mana | any soul | feel mana: souls, wells and caches within (10 + 2·mastery) m, even through walls and fog | punch 1 |
| mana-shield | Mana shield | any soul | raw mana held at the skin absorbs energy, 1 mana per 50 J (better with mastery) | sense-mana 5 |
| push-off | Push off | Kinetic | add kinetic energy to your own body in one direction: a dash, a sharper turn, faster acceleration | punch 3 |
| driven-punch | Driven punch | Kinetic | push extra kinetic energy through the fist at the moment of contact | punch 8, push-off 3 |
| spring | Spring | Kinetic | push off the ground: a higher, longer jump | push-off 5 |
| brace | Brace | Kinetic | push back against a blow while blocking: absorb more, stagger the striker | block 5, push-off 5 |
| hurl | Hurl | Kinetic | tear loose matter (a stone from the ground) and throw it | driven-punch 10 |
| shove | Shove at a distance | Kinetic | press on a body you are not touching | hurl 15 |
| quake | Quake | Kinetic | a pressure wave through the ground around you | shove 25 |
| warm-touch | Warm touch | Thermal | heat what you touch | punch 3 |
| melt | Melt | Thermal | heat a small mass past its melting point by touch (metal glows, drips) | warm-touch 12 |
| chill-touch | Chill touch | Thermal | pull heat out of what you touch: frost, then ice | warm-touch 6 |
| heat-reach | Heat at a distance | Thermal | heat matter you are not touching | melt 15 |
| sense-light | Sense light | Electromagnetic | feel the light that falls on your skin: direction, colour, brightness | punch 1 |
| release-light | Release light | Electromagnetic | emit light from your skin: a glow, a flash that blinds | sense-light 5 |
| static-touch | Static touch | Electromagnetic | drive a current through what you touch | punch 3 |
| spectrum | Wide spectrum | Electromagnetic | sense and release beyond visible light: infrared, ultraviolet | release-light 20 |
| arc | Arc | Electromagnetic | current through the air to a target (an arc, it follows ionised air) | static-touch 15 |
| beam | Beam | Electromagnetic | a focused beam of light | release-light 25, spectrum 5 |
| invisibility | Invisibility | Electromagnetic | sense all light hitting you and re-release it just past your skin; emit none of your own | sense-light 60, release-light 60, spectrum 40 |
| taste-matter | Taste matter | Chemistry | sense what something is made of by touch | punch 1 |
| corrode-touch | Corroding touch | Chemistry | force a corroding reaction where you touch | taste-matter 5, punch 3 |
| toxin-touch | Poison touch | Chemistry | build a toxin in what you touch | corrode-touch 10 |
| acid-throw | Acid | Chemistry | throw a reacting mass | corrode-touch 15 |
| sense-body | Sense the body | Healing | feel the state of flesh you touch, your own first | punch 1 |
| mend | Mend | Healing | rebuild your own torn flesh | sense-body 5 |
| mend-other | Mend another | Healing | rebuild someone else's by touch | mend 10 |
| regenerate | Regenerate | Healing | keep rebuilding over time | mend 20 |
| disrupt-touch | Disrupting touch | Manipulation | scramble the mana of a soul you touch (interrupts a cast) | sense-mana 8 |
| drain-touch | Draining touch | Manipulation | draw mana from a soul you touch | disrupt-touch 10 |
| disrupt-reach | Disrupt at a distance | Manipulation | the same without touching | disrupt-touch 20 |
| speck | Annihilate a speck | Antimatter | annihilate a speck of matter against what you touch | punch 5, sense-mana 5 |
| speck-throw | Thrown speck | Antimatter | the same, thrown | speck 20 |
| blood-price | Blood price | Demon | pay with your own life for a strike | punch 3 |

Composite techniques (like invisibility) have several needs. More can be added as data; the engine must not hard-code the list.

### 1.2 Learning

- **By doing**: when every `needs` is met, the technique becomes *within reach*. Doing the closest thing to it then teaches it: e.g. sprint and punch at once (driven punch), punch while blocking a blow (brace), stand at a well for 20 s (sense mana). Each technique can declare `doing: { what, count }`; the client reports the event, the server checks it is plausible (rate-limited like training) and teaches it.
- **From a teacher**: named NPCs teach named techniques once `needs` are met, for free, once: Brother Ilo (block, dodge, push-off), the Sparring Hall master (driven-punch, brace, spring), the Archivist (sense-mana, sense-light, taste-matter, sense-body), the Spellwright (mana-shield, warm-touch, static-touch, corrode-touch, mend, disrupt-touch, speck, blood-price), the Smith (hurl). Everything past those must be done or discovered.
- **By discovering**: an attempt (section 2) whose recipe matches a technique that is *within reach* teaches it.

Learning is one at a time: you cannot learn two techniques in one action.

## 2. Free magic: attempts

Anyone can describe anything (the existing speak-a-spell bar, `ELY_PHYS.parse` / judge). The engine prices it in joules as now (budget, reach, Lean), AND checks **technique**:

- Map the recipe to the technique(s) it would need: mechanism → technique family (launch → hurl; press → driven-punch (touch) / shove (reach) / quake (wave); haste → push-off; ward → mana-shield (or brace when Kinetic and self); heat → warm-touch (touch) / melt (touch, ΔT past ~1000 K) / heat-reach (reach); cool → chill-touch; current → static-touch (touch) / arc (reach); light → release-light (self/touch/flash) / beam (reach); react → corrode-touch / acid-throw; toxin → toxin-touch; heal → mend; regen → regenerate; disrupt → disrupt-touch / disrupt-reach; drain → drain-touch; annihilate → speck / speck-throw; pact → blood-price). Shape decides the tier: `touch` → touch, `bolt` → thrown or reach (by mechanism), `wave` → field (needs the reach technique at mastery ≥ 20).
- Required mastery grows with the share of your soul's budget used: `need = ceil(30 · E / B)` on top of the technique's own entry level, so small versions come first and the big ones need years.
- Distance needs mastery too: reach beyond touch needs `distance / 2` mastery in the reach technique.

An **attempt** = trying a recipe you have not learnt as a technique or bound spell:
- Limited to **1 per in-game day** (levels 1–99), **2** (100–999), **3** (1000+). In-game day = 60 real minutes (data: `D.gameDayMs`). Attempts reset at the start of each game day (server time, `floor(now / gameDayMs)`).
- Succeeds only if the physics AND the technique allow it. On success: the recipe becomes a bound spell (castable without using attempts), and if it matched a technique within reach, that technique is learnt.
- On failure: the attempt is spent and the player is told exactly what is missing ("needs Release light 60; yours is 4").
- Casting known techniques and bound spells is never limited by attempts.

## 3. The fight log (server-checked, as now)

`checkFight` keeps its rules (spacing, mana with regen, damage adds up). Entries:
- `{t, k: techId}` a technique use (punch, driven-punch, …) with its energy computed by the engine from the character (Might, mastery);
- `{t, s: spellId}` a bound spell; `{t, w: itemId}` a weapon strike (exists).
- No more improvised one-off casts in fights except through attempts (which are their own action).
Mastery XP goes to the techniques used.

## 4. Looking and feeling physical (no glitter)

- Remove: floating mana motes, sparkle bursts, glowing orbs on pickups, bloom-driven shimmer as decoration. Keep light only where something emits light (fire, hot metal, arcs, lanterns, the sky).
- Each mechanism shows what it physically does:
  - punch / driven punch: the arm actually swings; contact jolts the target (knockback from momentum); a driven punch kicks dust and a pressure ring in the air at contact, scaled with energy.
  - push off / spring: your body actually accelerates (impulse = √(2E/m)); dust kicked back from the feet.
  - hurl: a real stone is torn from the ground under you (pit + debris), flies a ballistic arc, lands and stays a while.
  - shove / quake: the target is pushed; the ground cracks and dust rises along a ring for a quake.
  - heat: the target's surface reddens by temperature (black-body colour), heat haze, steam, smoke, fire only above ignition temperature; melt: metal glows and drips.
  - cool: frost spreads over the target, then an ice shell; slowed.
  - static touch / arc: a jagged, branching arc along a path (flickers for its duration), the target twitches.
  - light: a glow from the skin; a flash that whites out for blinded targets; a beam as a hard line.
  - invisibility: the body fades to a faint refraction outline (near-invisible to others).
  - mana shield: invisible until hit, then a brief ripple where energy is absorbed.
  - sense mana: souls and wells show as faint outlines through walls within range while held.
  - mend: the wound closes (hurt tint fades); no sparkles.
- Every effect is sized by its energy and reported in joules in the HUD.

## 5. Tutorial and wayfinding (general advice applied)

Advice followed: teach one mechanic at a time, by doing, with short instructions, and let the player show they can before moving on; guide with the level itself (landmarks, leading lines, breadcrumbs, light) rather than text.

- Brother Ilo walks with you. Each step is a place he walks to and waits at; you follow him. He talks in one line.
- The current objective is lit: lanterns/braziers along the route are lit for the current step only (a physical breadcrumb trail), and a marker on the compass and map shows it with distance.
- Steps: punch a post (learn punch's feel) → follow Ilo down the avenue → dodge the stones Ilo throws (learn Dodge) → block his strike (learn Block) → push off across a gap (learn Push off by doing, Kinetic) or the first technique of your school from its teacher → hit the post with your new technique → try one thing in your own words (an attempt; explains the daily limit) → spar a monk → the Guild door → down the great stair to the forest.
- The City becomes legible: one straight avenue from where you fall to the well plaza (the hub); every building opens onto the plaza or the avenue; the Pagoda on the peak is the landmark visible from everywhere; carved signposts at each junction; districts keep one colour each (Guild gold, Sparring Hall red, Library blue, Smithy iron/orange). Paths of worn earth lead from the great stair to the forest wells.

## Engine notes (decisions not spelled out above)

- **Energy models** (`assets/js/elysium-tech.js`, table entries `body` / `soul`): *punch* m = 0.6 kg × (body mass / 70 kg) × (1 + min(1, (mastery−1)/40)) (the hips join in with mastery), v = 10.5 m/s × (Might/13)^0.4, E = ½mv² (a novice human: 0.6 kg at 10.8 m/s ≈ 35 J). *Driven punch* = punch + a share of the soul's Kinetic budget B: 4 % at mastery 1, +1 %/level, at most 30 %. *Push off / spring*: a share of B (3 %, +0.6 %/level, ≤ 25 %), Δv = √(2E/m) with the species' body mass (capped at 30 m/s); spring reports the extra height Δv²/2g. *Block*: arm push 20·Might N over 15–40 cm. *Dodge*: ½Mv² of a roll, 250–600 ms untouchable. Other soul techniques take a mastery-growing share of B.
- **Power p** = 6 + 54·√(E_body/2 kJ + delivery·E_soul/B) (+ the life share for Blood price), capped at 60 like weapons; mana = maxMp·(0.04 + 0.45·E_soul/B) like PHYS.check. Self moves and guards have p 0; held techniques cost `mps` per second. Giants pay half mana for Kinetic self techniques (as PHYS.check does for recipes) and get ×1.5 mastery XP on push off, spring and brace (`D.species.Giant.techXp`).
- **Required mastery** for a recipe: max(1, ceil(30·E/B)) (the "entry level" is 1, so a small enough first try at a technique in reach is possible and teaches it). An unknown technique *in reach* counts as mastery 1; one out of reach lists only its unmet needs. Distance needs ceil(distance/2) in thrown/reach techniques; a wave mapped to a reach technique needs ≥ 20. A Blood price needs one mastery per % of life past the first.
- **Range**: touch 1.5 m (scaled by height); thrown/reach min(soul's reach, 2·mastery); field radius 2 + mastery/2; sense mana 10 + 2·mastery.
- **Attempts**: a failed attempt (physics or technique) is *returned*, not thrown, so the spent attempt is saved; it throws only for bad input, no attempts left, or (on a would-be success) no free slot. A recipe already bound is not an attempt. `bind` is the same action as `attempt`. The owner has unlimited attempts and slots.
- **Learning one at a time**: one technique per `learn` call (a list is refused) and a 2 s pause between lessons. `did` deeds are limited to one per the deed's `every` seconds (several may be reported at once, up to what the elapsed time allows); a deed for a technique already known is practice.
- **Monsters' early levels**: with only a punch, a typical new player's best move is far weaker than the old starting spells, so `SYS.typical` now assumes a best power of 14 + 6·√(L−1) (the old 50 from level 37, 60 from mastery 800) and scales monster HP by best/50 (at least 0.4). A punch-only level-1 player beats a level-1 beast in about a dozen punches (~20 s); level 3+ beasts are still out of reach until techniques are learnt.
- **Retired**: starting school spells, the unique skill, the trees' spell nodes (passive nodes and slots stay; creation no longer buys a tree node), the giant innate skills, improvised `{t, r}` fight entries.
- **Teacher ids** (`D.teachers`): guide, dojo (also accepts `monk:*`, `master`, `sparring`), librarian (also `library`, `archivist`), spellwright, smith.
