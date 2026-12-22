import Elysium.Spell
open Elysium

/-- blowtorch jab, bound by bishop -/
theorem spell_siakhq : Laws { mech := .heat, mass := 22800000000000000000, dT := 1400000, dist := 3000 } 3 183 := by decide
