---- MODULE Booking ----
\* Two people try to book the same slot. Each looks first, then books.
\* CheckAgain says whether the booking step looks a second time.
EXTENDS Naturals, FiniteSets
CONSTANTS People, CheckAgain
VARIABLES step, booked

Start == step = [p \in People |-> "look"] /\ booked = {}

Look(p) ==
  /\ step[p] = "look"
  /\ step' = [step EXCEPT ![p] = IF booked = {} THEN "book" ELSE "done"]
  /\ UNCHANGED booked

Book(p) ==
  /\ step[p] = "book"
  /\ booked' = IF CheckAgain /\ booked # {} THEN booked ELSE booked \cup {p}
  /\ step' = [step EXCEPT ![p] = "done"]

Next == \E p \in People : Look(p) \/ Book(p)

NeverTwice == Cardinality(booked) <= 1
====
