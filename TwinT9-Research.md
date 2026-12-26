# Should TwinT9 move the letters?

**An offline comparison of two-thumb text entry for English and Swedish**\
Technical working draft • 26 December 2026 • No participant data

## Abstract

A headset keyboard can reduce the need to spell by improving word coverage. It can also reduce the number of wrist selections by regrouping letters. We separated these effects on two text tests. Expanding the lexicon while keeping familiar groups reduced spelling from 9.34% to 5.29% in English and from 12.06% to 7.56% in Swedish. Regrouping as well raised first-choice rates to 91.72% and 89.46%. This balanced the modeled workload but increased successive same-hand actions in Swedish. We recommend trying the larger dictionary first. The benefit of relearning all eight swipes remains a question for a headset study.

## 1. Why count more than guesses?

Type *home* on the original keyboard. A correct series of swipes can still place *good* first. Picking a different candidate requires a wrist turn. If the word is missing from the first three choices, the writer may instead open Spell and enter every letter a second time. These recoveries are different. A strategy that improves the first choice without adding vocabulary can change wrist use while barely reducing the total number of actions.

Our starting point is Niclas Johansson's [TwinT9 pinch-cycle snapshot](https://github.com/niclasj79/TwinT9/tree/43bd87337fc9888dd67b8533f97a43a121f71f55). It maps four directions on each thumb to letter groups. Left tap confirms. Right tap deletes. A pinch and turn on the right chooses a candidate. The same gesture on the left selects punctuation. The experiment retains these control assignments.

## 2. Models and data

Original follows the snapshot's complete ordering, including everyday boosts, first names and contractions. Motion reassigns only the eight groups. Frequency reranks the same vocabulary with wordfreq 3.1.1. OrbitRank gives a new letter grouping the stock order. Orbit reranks those groups. Bridge and OrbitPlus use an expanded vocabulary on the familiar and redesigned maps respectively. All models are local, context-free and evaluated with an empty learned-word list.

We used the highest-ranked 55,000 forms in each wordfreq list as a development source, then filtered for supported characters. The expanded vocabulary takes the union of stock entries with two-to-24-letter forms without apostrophes from that source. The ranker sorts by word frequency, retaining original order on ties. Stock and expanded sizes were 20,188 and 52,839 for English, 20,131 and 54,824 for Swedish.

To stress the predictors we drew one million independent word tokens per language from the normalized filtered frequencies with NumPy's multinomial sampler (seed 401). The same draw was evaluated in seven configurations, giving 14 million token evaluations. This frequency simulation favors models derived from the same data. The observable sample size is two million simulated tokens. Repetition adds no new evidence about vocabulary or people.

The primary evaluation used independent test files from [UD English EWT](https://universaldependencies.org/treebanks/en_ewt/index.html) and [UD Swedish Talbanken](https://universaldependencies.org/treebanks/sv_talbanken/index.html). We extracted the original sentence text, lowercased it, normalized the curved apostrophe and counted runs of supported letters. One internal apostrophe is allowed in English. Punctuation, numbers and unsupported letters split tokens. Thus some URLs or accented words become fragments. The test contains 21,670 English tokens from 2,077 sentences and 18,139 Swedish tokens from 1,219 sentences. EWT includes informal web writing. Talbanken contains news and nonfiction. Neither represents everyday Quest conversations. Training-source overlap with web text cannot be excluded. These test sets were kept out of the search and reranking. We added the two larger vocabulary conditions after inspecting initial test errors. Treat those estimates as exploratory until replicated on fresh text.

## 3. Search procedure

A fixed-seed annealing run proposed 1,200 swaps of two letters from distinct groups. Moves involving Å, Ä and Ö were skipped. These letters stay attached to their starting groups while other letters can move away. Assignment of this whole group to a hand remains free. We used up to 5,000 common development words per language intersected with the known vocabulary, ignoring forms longer than eight letters for collision search. An exact first match cost zero. Later ranks cost 1, 1.4, then 1.75 plus half the word length. Frequency-weighted costs were summed across languages. This heuristic searches a small part of the partition space.

For each of the two resulting partitions we evaluated all 40,320 permutations of the groups onto the eight thumb directions. The proxy objective was the equal-language mean of 1.15 times absolute left-share deviation from 50%, plus 0.47 times the same-hand fraction and 0.13 times immediate reversals, with an additional 0.016 times the displaced-group fraction. It assumes left confirmation for all words. The evaluation below models selection and spelling as well. We did not fit these weights to people.

**Orbit map, clockwise from left**\
Left hand • HSU, DOX, MRZ, GPV (plus ÄÅ in Swedish)\
Right hand • BKN (plus Ö), EFJW, CIT, ALQY

The original predictor can offer a longer completion partway through a word. We test after the final letter, counting exact-length candidates with apostrophes omitted from the gesture string. One action means a swipe, a tap or an entire pinch-turn-release. Direct acceptance or a ring choice follows the letter swipes. A miss adds the Spell selection, a second pass over the letters and a final tap. The implementation’s special case where a tap begins spelling directly, incomplete-word shortcuts, literal apostrophe corrections, auto-learning and recovery from recognition errors are outside this model. It estimates required choices, not elapsed time.

## 4. Independent results

All first, first-three, Spell and left-share columns are percentages. Same measures adjacent actions within a word made by one hand. Cost is modeled actions per word, including spelling. The 95% intervals are paired percentile bootstrap intervals for the first-choice difference from Original in percentage points, resampling whole sentences 1,500 times with seed 832. They omit between-writer variation and adjust for neither model selection nor multiple comparisons.

### English

| Variant | First | First 3 | Spell | Left | Same | Cost | 95% Δ |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Original | 84.97 | 90.66 | 9.34 | 57.39 | 47.94 | 6.051 | — |
| Motion | 84.97 | 90.66 | 9.34 | 47.66 | 47.17 | 6.051 | 0.00 to 0.00 |
| Frequency | 85.27 | 90.75 | 9.25 | 57.44 | 47.94 | 6.047 | 0.14 to 0.44 |
| Orbit | 88.06 | 90.73 | 9.27 | 48.72 | 47.33 | 6.047 | 2.76 to 3.42 |
| OrbitRank | 86.97 | 90.67 | 9.33 | 48.53 | 47.51 | 6.050 | 1.65 to 2.33 |
| Bridge | 88.87 | 94.71 | 5.29 | 57.97 | 47.81 | 5.734 | 3.60 to 4.22 |
| OrbitPlus | 91.72 | 94.97 | 5.03 | 49.31 | 47.10 | 5.722 | 6.32 to 7.18 |

### Swedish

| Variant | First | First 3 | Spell | Left | Same | Cost | 95% Δ |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Original | 81.50 | 87.94 | 12.06 | 56.33 | 45.11 | 7.847 | — |
| Motion | 81.50 | 87.94 | 12.06 | 44.41 | 49.02 | 7.847 | 0.00 to 0.00 |
| Frequency | 81.80 | 87.94 | 12.06 | 56.37 | 45.13 | 7.847 | 0.16 to 0.44 |
| Orbit | 85.00 | 87.99 | 12.01 | 48.59 | 48.82 | 7.843 | 3.15 to 3.88 |
| OrbitRank | 85.11 | 88.01 | 11.99 | 48.61 | 48.82 | 7.844 | 3.27 to 4.01 |
| Bridge | 85.94 | 92.44 | 7.56 | 56.97 | 45.12 | 7.371 | 4.12 to 4.75 |
| OrbitPlus | 89.46 | 92.55 | 7.45 | 49.22 | 48.85 | 7.365 | 7.52 to 8.44 |


The test most likely to change the decision is Bridge versus OrbitPlus. With the larger dictionary, changing all eight groups adds 2.85 percentage points of first-choice recall in English and 3.52 in Swedish. Yet modeled cost changes by only about one hundredth of an action per word. Pooled action counts hide the difference between selecting a word with the wrist and tapping a thumb. On the Swedish test, right-ring alternatives among the top three decrease from 6.49% to 3.09%, while successive same-hand actions rise from 45.12% to 48.85%. Immediate same-hand reversals rise from 8.68% to 9.35% of adjacent letter swipes. The redesigned map is a trade-off.

Ambiguity is the share of tokens whose gesture signature maps to more than one candidate in the dictionary. It can increase even as prediction improves. For English, Bridge increases ambiguous signatures from 47.01% to 58.26%, yet puts more intended words first. For spelling, missing dictionary entries dominate. In Swedish the original list lacks 11.87% of test tokens, close to the total 12.06% spelling rate. Bridge still misses 7.16%. Swedish compounds and unfamiliar names deserve a separate test.

## 5. The next headset trial

1. Confirm the standard build can enter and leave VR, test each hand independently and record a synthetic phrase. Stop if tracking or comfort is poor. Verify the replay can locate a staged early release and a lost-hand interval.
2. Compare Original and Bridge first, using the same controller settings, stance and seat. Counterbalance order. Use equal practice and unseen phrases matched for length. Repeat on separate days. Include the native Quest keyboard with identical instructions. Rotate order between participants.
3. Give OrbitPlus its own practice block. Keep early learning and later trials separate. Include collisions, unknown names, Swedish compounds, contractions and deliberate incorrect choices. Use Strict mode. Clear learned words between cold-start conditions.
4. Record time through final punctuation, final text error, corrections per 100 characters, first attempts to finish, missed gestures and abandonments. Count opportunities for wrist selection separately from recorded turns. Ask about hand discomfort and visual attention. Hand tracking does not measure gaze.
5. Predeclare a practical threshold before the study. A starting proposal is a 10% median reduction in corrected completion time with no increase in final errors or discomfort on a consistent rating scale. A pilot can expose failures. Estimate sample size for a later confirmatory study from participant-level paired variation.

The replay viewer makes dropped and refused actions, pauses, wrist turns and timing visible. It cannot infer intended words or reconstruct unrecorded joint trajectories. A trace contains potentially identifying motion and keystroke order. Use nonprivate phrases and delete local logs after inspection.

## 6. Reproduction and acknowledgments

The source archive includes the benchmark script, exact data revisions, aggregated counts and generated dictionaries. Word lists are adapted from the original project and [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/). Credit Robyn Speer, 2022, [wordfreq v3.0](https://doi.org/10.5281/zenodo.7199437), and the upstream contributors recorded in the archive. Derived lists are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The UD test corpora carry the same licence and are fetched separately. Credit the EWT team including Natalia Silveira and collaborators and the Talbanken team of Joakim Nivre, Aaron Smith and Victor Norrman. The paper has not undergone peer review.

## 7. A desktop pilot before the headset

The second edition adds an instrumented **A/B trial**. Start with Bridge and OrbitPlus. Both use the expanded lexicon. Choose *Match prediction rank* to hold the answer slot constant while changing groups. Repeat with *Any top-three rank* to let the predictor influence the result. Comparing Original with Bridge keeps the swipe map fixed. Differences in that contrast can arise only through suggestion lists and ordinary trial variation, since both require the same direction sequence.

For a first session, use list 42, eight pairs and a physical keyboard. After an unscored guided word on each layout, the same prompt appears once per layout. Odd and even pairs reverse which layout appears first. Reveal the prompt, enter one group per letter and select the correct word. Correct a mistake with Backspace. A focus interruption discards and restarts the pending attempt. Practice on missed groups is available only after scoring.

The primary descriptive measure is the median of B minus A in milliseconds within each completed word pair. A negative value favours B. Review the medians split by starting order. A reversal may reflect learning the prompt, especially in short sessions. Export the session before selecting New test. For a replication, start with the other layout, use list 43 and record which words recurred. A changed list number reshuffles the same finite pool and can repeat words.

Time includes reading, movement, correction and correct selection after Reveal. A normalized rate is 12,000 times prompt length divided by elapsed milliseconds. The summary shows median per-word rates. Actions include wrong selections and undo. L and R count assigned direction groups, regardless of which finger pressed them. A reported group mismatch is indexed by the current sequence length, so a single insertion can generate several apparent mismatches.

In matched-word mode, all prompts come from a short authored bilingual pool and must be available in the first three suggestions on both layouts. The filter excludes spelling failures. The pilot measures neither unrestricted transcription nor XR ergonomics. It cannot settle the headset decision. No human observations from this protocol are included in this draft.

## 8. Full sentences and spelling

**A/B trial** also offers **Full sentences**. Original and Bridge use the same groups and different dictionaries. Each keyboard receives every sentence, including unfamiliar names and Swedish compounds. A word outside the top three must be spelled, letter by letter. This lets the trial measure a cost the matched-word filter removes.

The paired median includes spelling, corrections and punctuation from reveal to completion. The spelling rate counts spelled tokens divided by all tokens in completed pairs. Warm-ups and incomplete pairs do not count. The lists deliberately stress coverage. Their spelling rates cannot be generalized to ordinary text. No words are learned between attempts.
