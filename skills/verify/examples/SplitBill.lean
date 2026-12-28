/-- Split a bill in cents. The first `total % people` people pay one cent more. -/
def share (total people person : Nat) : Nat :=
  total / people + if person < total % people then 1 else 0

def sumTo : Nat → (Nat → Nat) → Nat
  | 0, _ => 0
  | n + 1, f => sumTo n f + f n

theorem sum_shares (each extra n : Nat) :
    sumTo n (fun p => each + if p < extra then 1 else 0) = n * each + min n extra := by
  induction n with
  | zero => simp [sumTo]
  | succ n ih =>
    simp only [sumTo, ih, Nat.succ_mul]
    split <;> omega

/-- For every bill and every group, the shares add up to exactly the bill. -/
theorem no_cent_lost (total people : Nat) (some_people : 0 < people) :
    sumTo people (share total people) = total := by
  unfold share
  rw [sum_shares, Nat.min_eq_right (Nat.le_of_lt (Nat.mod_lt _ some_people))]
  exact Nat.div_add_mod total people
