import Elysium.Spell
open Elysium

/-- Heat up enemies eyeballs …, bound by bishop -/
theorem spell_113ldub : Laws { mech := .heat, mass := 22600000000000000000, dT := 150000, dist := 3000 } 3 165 := by decide
