## Metadata audit, 2026-11-30

In [`mapp_batch_00293_metadata.tsv`](metadata/treated/mapp_batch_00293_metadata.tsv), 1,267 zero-length cells were filled with the literal `NA`. Counts by row type were 40 in biological samples, 288 in blanks, 324 in quality controls, 576 in standards and 39 in the empty final record. Line numbers below include the header. No populated cell was edited.

### Items for review

| Lines | Observation | Practical effect |
| --- | --- | --- |
| 2–23, 24–56 | All 22 biological sample filenames omit an extension. All 33 blank, quality control and standard filenames end in `.mzML`. | Exact filename matching may miss the samples. Check against the acquisition file list before editing. |
| 24, 36 and 25, 37 | `blank_mapp_01` and `blank_mapp_02` each occur on both November 26 and 27 under different filenames. | `original_sample_id` alone cannot distinguish the two runs for either blank. |
| 28, 56 | Both quality control filenames end in `QC_mcdn_01.mzML`. Only the November 27 `original_sample_id` adds `_bis`. | Deriving the identifier from the filename would lose the distinction. |
| 57 | All 39 fields in the final record were empty. The row was retained. | Counting data rows gives 56 for 55 named runs. |

Six biological samples have different values in `field_taxon_name_unified` and `col_scientific_name`. The same names and resolution statuses appear in the [original metadata](metadata/original/macedonia_positive_col.tsv).

| Sample | Field name | Catalogue of Life name | Recorded resolution |
| --- | --- | --- | --- |
| `mcdn_000313`, `mcdn_000368` | *Helichrysum zivojinii* | *Helichrysum zivojini* | `accepted_variant` |
| `mcdn_000355` | *Eryngium amethystinum* mi | *Eryngium amethystinum* | `reviewed_species_only` |
| `mcdn_000364` | *Gentiana luteai* | *Gentiana lutea* | `reviewed_spelling` |
| `mcdn_000371` | *Eryngium amethysticum* ko | *Eryngium amethystinum* | `reviewed_binomial_species` |
| `mcdn_000419` | *Statureja montana* | *Satureja montana* | `reviewed_project_spelling` |

The audit covered the local `main` working copy. It did not check `origin/main`, the acquisition files or an external taxonomic authority.