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

## Standards audit, 2026-12-01

[Standards](metadata/original/standards.tsv) contains one row per compound, with seven `PA1` and ten `FL1` rows. The mix label is explicit on each row and the two spreadsheet spacer rows are omitted. The reported names, classifications, Wikidata IDs, formulas and masses were preserved. The file is in the local `main` working copy and is absent from the checked `main` and `origin/main` refs.

The [comparison TSV](metadata/treated/standards_wikidata_audit.tsv) records the Wikidata labels, [formulas (`P274`)](https://www.wikidata.org/wiki/Property:P274), [neutral masses (`P2067`)](https://www.wikidata.org/wiki/Property:P2067) and entity revision IDs. Thirteen neutral masses are recorded to three decimal places. The five-decimal `[M-H]-` check uses the Wikidata formula with NIST isotope masses for [carbon](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=C), [hydrogen](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=H) and [oxygen](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=O), and subtracts the [CODATA proton mass](https://physics.nist.gov/cgi-bin/cuu/Value?mpu). Residuals are reported minus calculated.

All 17 formulas agree. Fourteen reported `[M-H]-` values agree at the displayed precision. The apigenin, quercetin and isorhamnetin values match subtraction of a neutral hydrogen atom instead of a proton at that precision. The calculated masses for those three were cross-checked against the [PubChem exact masses](https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/5280443,5280343,5281654/property/MolecularFormula,ExactMass,MonoisotopicMass/JSON).

The source spelling `Eriodyctiol` differs from the [Wikidata label `eriodictyol`](https://www.wikidata.org/wiki/Q3459685). Five labels specify stereochemical forms that the source names leave unspecified. Formula and mass agreement does not establish which stereoisomer was in the standard.

To repeat the live lookup from the repository root, run the [audit script](../../../scripts/audit_wikidata_standards.py). This run used Python 3.12.8 and `curl` 7.81.0.

```bash
python scripts/audit_wikidata_standards.py \
  docs/mapp_project_00088/mapp_batch_00293/metadata/original/standards.tsv
```

## Unified annotation tables, 2026-12-08

`met-annot-unifier` 0.1.5 ran both alignment commands of [CONTRIB.md](CONTRIB.md). This version reads the SIRIUS tables with quote handling off, so all 14,158 rows of `structure_identifications.tsv` enter the alignment, including the three whose compound name starts with a double quote. The horizontal table has 20,212 rows for the 15,947 features, and every feature with a SIRIUS structure carries it. The vertical table has 28,084 rows for 14,529 features. Rows without a structure from any tool have an agreement count of 0 in `sources_number_IK2D`. The unified tables write names that start with a double quote in CSV quoting, so they are read with quote handling on.