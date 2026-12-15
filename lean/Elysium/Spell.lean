/-!
# The laws every spell in Elysium obeys

A spell is a recipe: what a soul does to matter, and how much. Every quantity is a whole number in a
small exact unit, so nothing is rounded: the game rounds each quantity *up* before asking for a proof,
so a proof about the rounded recipe covers the real one.

Units: mass in attograms (10⁻²¹ kg) · temperature change in millikelvin · speed in micrometres per second ·
force in millinewtons · push distance in micrometres · power in milliwatts · time in microseconds ·
shares in permille · absorbed energy in millijoules · distance in millimetres.
Energy is counted in units of 10⁻³⁶ joules.
-/
namespace Elysium

/-- The speed of light, in micrometres per second (exactly 299 792 458 m/s). -/
def c : Nat := 299792458000000
/-- The speed of light in metres per second. -/
def cms : Nat := 299792458
/-- Room temperature, 20 °C, in millikelvin: what a cold spell starts from. -/
def room : Nat := 293150
/-- One joule, in energy units. -/
def J : Nat := 10 ^ 36

inductive Mech where
  | heat | cool | launch | press | haste | current | light | react | toxin
  | annihilate | heal | regen | disrupt | drain | ward | pact
  deriving DecidableEq, Repr

/-- Spells that act on the caster's own body need no reach. -/
def Mech.self : Mech → Bool
  | .haste | .heal | .regen | .ward => true
  | _ => false

structure Recipe where
  mech : Mech
  mass : Nat := 0
  dT : Nat := 0
  speed : Nat := 0
  force : Nat := 0
  travel : Nat := 0
  power : Nat := 0
  time : Nat := 0
  share : Nat := 0
  soul : Nat := 0
  absorb : Nat := 0
  dist : Nat := 0
  deriving Repr

/-- Integer square root by Newton's method from above (the game computes the same thing). -/
def isqrtAux : Nat → Nat → Nat → Nat
  | 0, x, _ => x
  | fuel + 1, x, n => if (x + n / x) / 2 < x then isqrtAux fuel ((x + n / x) / 2) n else x
def isqrt (n : Nat) : Nat := if n = 0 then 0 else isqrtAux 100 n n

/-- What a soul of level `L` with mastery `m` converts in one cast, in whole joules:
    20 000 · L^1.5 · (1 + m / 2000), rounded down. -/
def budgetJ (L m : Nat) : Nat := 20000 * L * isqrt (L * 1000000) / 1000 * (2000 + m) / 2000
def budget (L m : Nat) : Nat := budgetJ L m * J
/-- How far a soul reaches, in millimetres: 8 m + 2 m per level. -/
def reach (L : Nat) : Nat := (8 + 2 * L) * 1000

/-- Rest energy of the launched mass, M = m·c², in energy units. -/
def restEnergy (r : Recipe) : Nat := r.mass * cms * cms * 10 ^ 15

/-- The energy a recipe needs, in energy units. (Throwing matter is checked relativistically by `Laws`.) -/
def energy (r : Recipe) (B : Nat) : Nat :=
  match r.mech with
  | .heat | .cool => 3500 * r.mass * r.dT * 10 ^ 12          -- m · c · ΔT, flesh: c = 3500 J/(kg·K)
  | .launch => 0
  | .press => r.force * r.travel * 10 ^ 27                   -- F · d
  | .haste => 210 * r.speed * r.speed * 10 ^ 24              -- ½ · 70 kg · v² · 6 strides
  | .current | .light => r.power * r.time * 10 ^ 27          -- P · t
  | .react => 2 * r.mass * 10 ^ 21                           -- 2 MJ per kg
  | .toxin => 5 * r.mass * 10 ^ 22                           -- 50 MJ per kg
  | .annihilate => 2 * r.mass * cms * cms * 10 ^ 15          -- 2 · m · c²: making the antimatter costs as much as it gives
  | .heal | .regen => 2 * r.mass * 10 ^ 22                   -- 20 MJ per kg of flesh rebuilt
  | .disrupt | .drain => r.share * B / 1000                  -- a share of a soul's cast
  | .ward => r.absorb * 10 ^ 33
  | .pact => 0                                              -- paid in life, not mana

/-- The laws. A spell is possible for a soul of level `L` and mastery `m` exactly when all of these hold. -/
abbrev Laws (r : Recipe) (L m : Nat) : Prop :=
  -- nothing gets colder than absolute zero: from 20 °C a body can lose at most 293.15 K
  (r.mech = .cool → r.dT < room) ∧
  -- nothing with mass reaches the speed of light, and the kinetic energy (γ − 1)·M fits the budget:
  -- (γ − 1)·M ≤ B  ⇔  c²·M² ≤ (c² − v²)·(M + B)²  (squared, so no roots are needed)
  (r.mech = .launch → r.speed < c ∧
      c * c * (restEnergy r * restEnergy r) ≤ (c * c - r.speed * r.speed) * ((restEnergy r + budget L m) * (restEnergy r + budget L m))) ∧
  -- every other spell needs no more energy than the soul converts in one cast
  (r.mech ≠ .launch → energy r (budget L m) ≤ budget L m) ∧
  -- a body pushed past 60 m/s tears itself apart
  (r.mech = .haste → r.speed ≤ 60000000) ∧
  -- a soul reaches only so far
  (r.mech.self = false → r.dist ≤ reach L) ∧
  -- a pact costs between 1 % and 10 % of the caster's life
  (r.mech = .pact → 10 ≤ r.soul ∧ r.soul ≤ 100) ∧
  -- you cannot take more than all of someone's mana
  (r.share ≤ 1000)

/-! ## Facts about the laws, proved once for every spell -/

/-- A lawful cold spell leaves its target above absolute zero. -/
theorem above_absolute_zero (r : Recipe) (L m : Nat) (h : Laws r L m) (hc : r.mech = .cool) : 0 < room - r.dT := by
  have := h.1 hc; omega

/-- A lawfully thrown mass stays slower than light. -/
theorem slower_than_light (r : Recipe) (L m : Nat) (h : Laws r L m) (hl : r.mech = .launch) : r.speed < c :=
  (h.2.1 hl).1

/-- A lawful spell stays within its caster's reach. -/
theorem within_reach (r : Recipe) (L m : Nat) (h : Laws r L m) (hs : r.mech.self = false) : r.dist ≤ reach L :=
  h.2.2.2.2.1 hs

theorem div_mono {a b : Nat} (k : Nat) (hk : 0 < k) (h : a ≤ b) : a / k ≤ b / k :=
  (Nat.le_div_iff_mul_le hk).2 (Nat.le_trans (Nat.div_mul_le_self a k) h)

/-- Mastering your magic further never shrinks what your soul can do in one cast. -/
theorem budget_grows_with_mastery (L m m' : Nat) (hm : m ≤ m') : budgetJ L m ≤ budgetJ L m' := by
  unfold budgetJ
  exact div_mono 2000 (by decide) (Nat.mul_le_mul (Nat.le_refl _) (by omega))

/-- A soul reaches further at every level. -/
theorem reach_grows (L L' : Nat) (h : L ≤ L') : reach L ≤ reach L' := by
  unfold reach; omega

/-! ## Examples, checked by the kernel -/

/-- A level-1 fireball: 1.57 g of flesh heated by 150 K, three metres away. -/
example : Laws { mech := .heat, mass := 1570000000000000000, dT := 150000, dist := 3000 } 1 0 := by decide

/-- Annihilating a whole kilogram is far beyond a level-1 soul. -/
example : ¬ Laws { mech := .annihilate, mass := 1000000000000000000000, dist := 3000 } 1 0 := by decide

/-- Throwing a stone at light speed is impossible at any level. -/
example : ¬ Laws { mech := .launch, mass := 50000000000000000000, speed := c, dist := 3000 } 998 10000 := by decide

end Elysium
