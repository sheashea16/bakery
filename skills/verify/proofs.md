# Proofs

Add a proof worth having again to `checks` in `.bakery/bakery.json`: random inputs with the normal tests, breaking the code with `"when": "pr"`, TLA+ and Lean with `touching` set to the part they protect. New checks need the person's "approve rules", so ask once, for all of them together.

## Random inputs
Use the tool this project's language has for it. Print the input that failed, and add it as a normal test. The test writer owns these tests, so tell it what must always be true.

## Breaking the code on purpose
Use the language's mutation testing tool, limited to the changed files. If there is none, copy the project to a temporary folder and there, one at a time, turn around a comparison, remove a line and change a number in the changed code, and run the tests after each. For each one the tests miss, ask the test writer for a test that catches it.

## TLA+
Write the steps as a small model with two or three people in it, and one line for what must never happen. [Booking.tla](examples/Booking.tla) is a small one that works. With Java and [tla2tools.jar](https://github.com/tlaplus/tlaplus/releases/latest):

```
java -cp tla2tools.jar tlc2.TLC -noGenerateSpecTE -config Booking.cfg Booking.tla
```

It fails with the exact order of steps that broke the rule. Always break the model once to see it fail: `BookingBroken.cfg` leaves out the second look, and two people get the same slot. The model is a drawing of the code, not the code, so also write a normal test for the order it found.

## Lean
Rewrite the one small piece in Lean and prove the rule about it. [SplitBill.lean](examples/SplitBill.lean) proves that splitting a bill never loses a cent. Check it with `lean SplitBill.lean`. No output means it is proven, and `sorry` means it is not. The proof is about the Lean version, so compare it with the real code on random inputs. If the proof is not done after an honest try, say so and rely on random inputs.
