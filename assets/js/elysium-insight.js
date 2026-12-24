/* Understanding (v32). Practice makes a field of magic familiar, but only up to a point: past it you have to know why it works.
   Each field has four ideas. Say one in your own words, truly, and it is yours for good: the field opens further and less mana is lost.
   In the world a model reads the explanation when one is free (server.js); otherwise the plain rules here do. Shared by the page and the server. */
(function (root) {
  'use strict';
  /* id, the question, what is true (told once you have said it), what to go and look at, and how the plain rules know it */
  var IDEAS = {
    heat: [
      ['motion', 'Rub your hands and they warm. What is going on inside a thing that is hot?', 'Heat is the particles of a thing shaking. The harder they shake, the hotter it is.', 'Think smaller than you can see. What could be moving?', /(particles?|molecul\w*|atoms?|bits|pieces)[^.]{0,50}(mov|shak|vibrat|jiggl|fast|wobbl|bounc|speed)|(mov|shak|vibrat|jiggl|wobbl|bounc|speed)\w*[^.]{0,40}(particles?|molecul\w*|atoms?)/],
      ['flow', 'Leave a hot stone in cold water. Which way does the heat go, and when does it stop?', 'Heat goes from the hotter thing to the colder one, and stops when they are the same.', 'Heat a stone, wait, and feel both.', /(from|out of|leaves)[^.]*(hot|warm|stone)[^.]*(to|into|in)\b[^.]*(cold|cool|water)|hot\w* (thing )?to (the )?cold|until[^.]*(same|equal|even|balance)|equilibrium/],
      ['amount', 'The same fire under a cup and under a lake. Why does only the cup boil?', 'The more there is of a thing, the more heat it takes. The heat is shared between all of it.', 'Try the same spell on a pebble and then on a boulder.', /\b(more|less|bigger|smaller|larger|so much|too much|not enough)\b[^.]*(water|mass|stuff|matter|particles|heat|energy|warm)|\bmass\b|capacity|shared?\b|spreads? out/],
      ['change', 'Melting ice stays at the same cold until the last of it has gone. Where is all that heat going?', 'Pulling particles loose from each other takes heat too. While that is being paid for, nothing gets warmer.', 'What is different about water, that ice has to be made into?', /(break|loosen|separat|pull|free|undo|unlock)\w*[^.]*(bonds?|apart|particles|molecul\w*|loose|hold|each other|crystal|structure)|latent|chang\w*[^.]*(state|solid|liquid)|into (making|turning|melting)/]],
    force: [
      ['back', 'You shove a boulder and it is you who slides backwards. Why?', 'Whatever you push pushes back exactly as hard. The lighter one of you moves.', 'Push something heavier than you, and then something lighter.', /push\w*[^.]*back|equal and opposite|opposite|reaction|same force[^.]*me|newton/],
      ['weight', 'The same push sends a pebble flying and hardly moves a boulder. Why?', 'The same push gives a heavier thing less speed.', 'Throw two stones of different sizes, as hard as you can.', /(heav|more mass|mass|weigh)\w*[^.]*(slow|less|hard|more (force|push|energy)|accelerat|speed)|(slow|less|accelerat|speed)\w*[^.]*(heav|mass)|inertia|f ?= ?m ?a/],
      ['keep', 'Nothing is pushing a thrown stone once it has left your hand. Why does it keep going?', 'A moving thing goes on moving by itself. It takes a force, like the air or the ground, to change that.', 'What would a stone do if there were no air and no ground?', /(keeps?|stay|continu|go(es)? on|carr)\w*[^.]*(mov|going|speed|motion)[^.]*(until|unless|itself|own|nothing|stops?|no )|inertia|momentum|nothing (is )?(stopp|slow)\w*|only stops?/],
      ['square', 'Run twice as fast into a wall and it hurts far more than twice as much. Why?', 'The energy of a moving thing goes with its speed times itself: twice the speed, four times the energy.', 'Fall from one step, and then from four.', /squar|times itself|four times|4 ?(x|times)|quadrupl|v ?(\^|\*\*)? ?2|speed[^.]{0,12}(times|by|x)[^.]{0,6}(speed|itself)/]],
    light: [
      ['charge', 'Lightning goes through an iron bar, and the bar has not moved. What has?', 'Charge has. Tiny loose electrons in the metal are pushed along it.', 'What is there in metal that is not in wood?', /electrons?|charges?\b|charged particles/],
      ['path', 'Lightning may go through a wet man or a dry wall. Which does it choose, and why?', 'Most of it goes where it is resisted least. Salt water, metal and flesh let it through. Dry wood and stone do not.', 'Wet the ground, and try it again.', /(least|less|lower|easi\w*|low)[^.]*(resist\w*|path|way|through)|resist\w*[^.]*(least|less)|conduct\w*|resistance/],
      ['colour', 'A red cloth in white light looks red. What happened to the rest of the light?', 'White light is every colour at once. The cloth keeps the others, and sends the red back to you.', 'Look at the same cloth by a green light.', /(absorb|soak|keeps?|takes?|swallow|eats?)\w*|only (the )?red[^.]*(reflect|bounc|back|sent)|reflect\w*[^.]*(only|red)/],
      ['focus', 'A lamp and a thin beam can carry the same light. Why does only the beam burn?', 'The same energy on a smaller spot is more for every bit of that spot.', 'Make your beam wide, and then narrow.', /(smaller|small|tiny|single|one|narrow|less)[^.]*(area|spot|point|place|space|surface)|concentrat\w*|focus\w*|(not )?spread/]],
    matter: [
      ['kept', 'A burnt log weighs less than it did. Where has the rest of it gone?', 'Nothing is lost. The atoms are joined up differently, and most of them left as gas and smoke.', 'What does a fire send up?', /\b(gas\w*|smoke|vapou?r|carbon dioxide|co2)\b|atoms?[^.]*(same|rearrang\w*|join\w*|still|lost)|into the air/],
      ['bond', 'Nobody put heat into the wood. So where does the heat of the fire come from?', 'From atoms leaving weak partners for stronger ones. What is left over from the bargain comes out as heat.', 'What does the fire take out of the air?', /\bbonds?\b|oxygen|chemical energy|stored|(join|combin|react)\w*[^.]*(air|with|release|give)|releas\w*|(strong|weak)\w*[^.]*(partner|hold|pair)/],
      ['touch', 'Sawdust goes up in a flash, and a log burns all night. It is the same wood. Why?', 'A reaction happens where two things touch. More surface, more of it at once.', 'Cut the log in half. How much more of it can the air touch?', /surface|touch\w*|contact|exposed|\barea\b|(air|oxygen|fire)[^.]*(reach|get to|around|all)/],
      ['pick', 'An acid eats iron and leaves glass alone. Why?', 'It can only take what will join with it. Glass is already joined to what it likes best.', 'What would it have to offer the glass?', /react\w*|join\w*|\bbonds?\b|already|nothing (to|for|it)|stable|combine/]],
    life: [
      ['cells', 'A cut closes. What is actually filling the gap?', 'Cells. The ones at the edge divide, and divide again, until they meet.', 'Look at the edge of a wound and not the middle.', /cells?/],
      ['cost', 'You are starving after you have been healed. Why?', 'New flesh has to be built out of something, and building it takes energy. A spell only hurries it.', 'What is the new skin made of, and where was that before?', /energy|food|protein|material|fuel|built|build\w*|made (of|from|out)|ate|eat\w*|used (up )?/],
      ['blood', 'Tie off an arm tightly and it dies. What has it been cut off from?', 'Blood carries air and food to every part. Without the air, cells die in minutes.', 'What does the blood pick up at the lungs?', /oxygen|\bair\b|blood[^.]*(carr|bring|deliver|food|suppl)|nutrient/],
      ['clean', 'You close a dirty wound perfectly, and two days later the man dies. Why?', 'You shut small living things in with him, somewhere warm with plenty to eat. Clean first, then close.', 'What was in the dirt?', /infect\w*|germs?|bacteria|microb\w*|(dirt|rot|poison|disease)[^.]*(in|inside|trapped)|clean|sepsis|seal\w*[^.]*(in|inside)|trapped/]],
    soul: [
      ['air', 'Your mana comes back while you sit and do nothing. Where is it coming from?', 'From the air. Manicules drift everywhere, and a soul draws them in like a breath.', 'Sense mana, and look at what is not a creature.', /\bair\b|around me|manicules?|surround\w*|draw\w*|absorb\w*|breath\w*|outside/],
      ['turn', 'You make a flame out of nothing. Did you?', 'No. Mana was spent and heat was made: one thing was turned into another, and none came from nothing.', 'Watch the blue bar.', /turn\w*|convert\w*|chang\w*|becom\w*|transform\w*|mana[^.]*(into|spent|used|cost)|energy (is|was|can)/],
      ['whole', 'A leaking soul was safe in the storm, and a mended one was not. Why?', 'A storm fills whatever will hold it. A soul with a hole in it cannot be overfilled.', 'A cup with a hole in it, out in the rain.', /over ?(fill|flow)\w*|too (full|much)|(could|can)(n.t| not)?[^.]*(hold|fill)|run\w* out|burst|cup|hole|empt\w*/],
      ['even', 'A full soul touches an empty one, and neither tries to stop it. What happens?', 'Mana runs from where it is dense to where it is thin, until a will holds it back or there is no difference left.', 'Heat does the same. So does water.', /(from|out of)[^.]*(full|dense|more|high|first)[^.]*(to|into)[^.]*(empty|thin|less|low|second|other)|flows?|\beven\b|equal\w*|balance|same (amount|level)|diffus\w*/]]
  };
  var OPEN = 25, STEP = 20; // how far practice alone takes you, and what each idea adds
  function B() { return root.ELY_BODY; }
  function has(c, f) { return (((c && c.kit) || {}).ins || {})[f] || []; }
  function cap(c, f) { return Math.min(100, OPEN + STEP * has(c, f).length); }
  function next(c, f) { var h = has(c, f); return (IDEAS[f] || []).filter(function (x) { return h.indexOf(x[0]) < 0; })[0] || null; }
  function idea(f, id) { return (IDEAS[f] || []).filter(function (x) { return x[0] === id; })[0] || null; }
  function clean(t) { return ' ' + String(t || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').slice(0, 400) + ' '; }
  /* the plain rules: the idea that was asked about, and only in a sentence of your own */
  function rules(c, f, text) { var n = next(c, f), t = clean(text), said = t.trim().split(' ').length; if (!n || said < 4) return []; var q = clean(n[1]); var own = t.trim().split(/[^a-z']+/).filter(function (w) { return w.length > 3 && q.indexOf(w) < 0; }).length; return own >= 2 && n[4].test(t) && !/\b(don'?t know|no idea|dunno|because magic|it just does)\b/.test(t) ? [n[0]] : []; }
  /* what a model is asked, when there is one */
  function prompt(c, f, text) {
    var L = IDEAS[f].filter(function (x) { return has(c, f).indexOf(x[0]) < 0; }), n = L[0];
    return [{ role: 'system', content: 'You mark one short explanation by a player of a game in which magic follows real physics. Decide which of the listed ideas the player has truly expressed in their own words. Loose or childish wording is fine if the idea is right. Repeating the question, guessing with a lone keyword, or saying something false earns nothing. Reply with JSON only: {"got":["id"],"nudge":"…"}. nudge: when the asked idea was not reached, one plain question or thing to try, under 22 words, that points at what is missing in what they said, without giving the idea away; otherwise an empty string.' },
      { role: 'user', content: 'Asked: ' + n[1] + '\nIdeas:\n' + L.map(function (x) { return x[0] + ': ' + x[2]; }).join('\n') + '\nPlayer: ' + String(text).slice(0, 400) }];
  }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; COOL.why = 2;
  EXT.why = function (c, k, a, ctx, tl) {
    var f = String(a.f || ''); if (!IDEAS[f]) tl.fail('Understand what?'); var n = next(c, f); if (!n) tl.fail('You understand this as well as anybody does.'); if (clean(a.text).trim().length < 8) tl.fail('Say a little more than that.');
    var m = ctx && ctx.grasped, left = IDEAS[f].filter(function (x) { return has(c, f).indexOf(x[0]) < 0; }).map(function (x) { return x[0]; }), got = (m ? (m.got || []) : rules(c, f, a.text)).filter(function (id, i, L) { return left.indexOf(id) >= 0 && L.indexOf(id) === i; }).slice(0, 2);
    if (!got.length) return { got: [], nudge: (m && m.nudge) || n[3], by: m ? 'mind' : 'rules' };
    k.ins = k.ins || {}; k.ins[f] = has(c, f).concat(got); var up = 0; got.forEach(function () { up += B().learn(c, 'f', f, 9); });
    return { got: got, truths: got.map(function (id) { return idea(f, id)[2]; }), up: up, field: B().FIELDS[f].name, n: k.ins[f].length, of: IDEAS[f].length };
  };
  root.ELY_INSIGHT = { IDEAS: IDEAS, has: has, cap: cap, next: next, idea: idea, rules: rules, prompt: prompt, OPEN: OPEN, STEP: STEP };
})(typeof window !== 'undefined' ? window : globalThis);
