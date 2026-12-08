## File staging and metadata, 2026-12-07

Batch 299 holds the positive-mode injections of the Macedonia run acquired on the QE HF from 2026-12-04 to 2026-12-06. The 114 files are in `/media/nvme8tb/msdata/mapp_project_00088/mapp_batch_00299`. The [metadata table](metadata/treated/mapp_batch_00299_metadata.tsv) has one row per file.

### File selection

The run was identified by file date in `/mnt/bigdata/mapp/public/QE_HF_unifr/converted`. The [inventory](metadata/original/converted_positive_inventory.tsv) lists the 118 `.mzML` files modified from 2026-12-04 on whose name has no `_neg` marker. It gives the size, the SHA-256 and the number of positive and negative scans counted in each file. All 118 hold positive scans only. The column `mzml_start_timestamp` is the `startTimeStamp` of the mzML header. It carries a `Z` suffix but follows the instrument clock in Europe/Zurich, one hour ahead of UTC on these dates.

| Role | Files | Names |
| --- | ---: | --- |
| Sample | 28 | `*_pos_mcdn_NNNNNN_01_01`, the 22 samples of batch 293 and `mcdn_000589` to `mcdn_000594` |
| QC | 12 | `QC_mcdn_01` to `08`, `QC_mcdn_before_curve_01`, `QC_mcdn_after_curve_01` to `03` |
| Blank | 26 | `mcdn_blk_000133`, `mcdn_blk_000137`, nine `blank_mapp` pre and post runs, `blank_between_curve_01` to `15` |
| Standard | 48 | `FL_01` to `FL_03` and `PA_01` to `PA_03`, eight levels each |

Four inventory files are left out of the batch. They are `20261204_CVOL_QC_mapp_001031.mzML`, `20261204_CVOL_QC_mapp_001032.mzML`, `20261204_CVOL_mapp_02_36_01.mzML` and `20261204_CVOL_standby.mzML`. Each sample has one injection per polarity. The triplicate concerns the FL and PA calibration curves.

Three blanks reuse an older file name and carry an acquisition suffix, for example `blank_mapp_pre_1_20260804_CVOL_C18_DDA_pos_20261204155221.mzML`. Their identifiers `blank_mapp_pre_1`, `blank_mapp_pre_2` and `blank_mapp_post_1` differ from `blank_mapp_pre_01`, `blank_mapp_pre_02` and `blank_mapp_post_01` only by the zero padding.

### Directus links and export

Sample metadata come from the [Directus project export](metadata/original/macedonia_positive_col.tsv) of positive injections for the QField project `macedonia`. Its 50 rows cover the runs of 2026-11-26 and 2026-12-04. Standards, QC and blanks have no Directus record.

The six new samples had `Dried_Samples_Data` rows without a `field_data` link, and the project export follows that link to reach the injections. The six links were written to Directus on 2026-12-07 with `scripts/link_dried_samples_to_field_data.py` of `directus-explorer`. The [link log](metadata/original/macedonia_dried_links_20261207.tsv) records `Dried_Samples_Data` rows 13224 to 13229 and the `Field_Data` row each one points to. Every tube barcode equals the `sample_id` it was linked to. To undo a link, set `field_data` of the dried row back to empty.

### Metadata table

`scripts/build_batch_metadata.py` joins the inventory and the export by filename. It keeps the export rows whose file belongs to the run, derives `sample_type` and `original_sample_id` from the filename for QC, blanks and standards, and writes `NA` in empty cells. The columns equal those of the batch 293 table. For the 22 samples shared with batch 293, every cell except `filename` and `ms_data_id` equals the batch 293 value.

Two recorded names differ from the Catalogue of Life name they resolve to. `mcdn_000590` is recorded as *Taraxacum officinalis* and resolves to *Taraxacum officinale*. `mcdn_000593` is recorded as *Matricaria chamomilla I’m* and resolves to *Matricaria chamomilla* with status `reviewed_binomial_spelling`.

### Reproduce

Run from the repository root. The Directus export needs the sibling `directus-explorer` checkout and its `.env.admin` credentials. This run used Python 3.12.8, rsync 3.5.1 and `directus-explorer` at `cf5445f` with uncommitted changes.

```bash
BATCH=docs/mapp_project_00088/mapp_batch_00299
SOURCE=/mnt/bigdata/mapp/public/QE_HF_unifr/converted
TARGET=/media/nvme8tb/msdata/mapp_project_00088/mapp_batch_00299

python3 scripts/inventory_converted_run.py --source "$SOURCE" --since 2026-12-04 \
  --output "$BATCH/metadata/original/converted_positive_inventory.tsv"

(cd ../../DBGI/directus-explorer && uv run --frozen directus-explorer ms export-metadata \
  --project macedonia --mode positive --env-file .env.admin \
  --output "$OLDPWD/$BATCH/metadata/original/macedonia_positive_col.tsv")

python3 scripts/build_batch_metadata.py \
  --directus-export "$BATCH/metadata/original/macedonia_positive_col.tsv" \
  --inventory "$BATCH/metadata/original/converted_positive_inventory.tsv" \
  --exclude 20261204_CVOL_QC_mapp_001031.mzML --exclude 20261204_CVOL_QC_mapp_001032.mzML \
  --exclude 20261204_CVOL_mapp_02_36_01.mzML --exclude 20261204_CVOL_standby.mzML \
  --output "$BATCH/metadata/treated/mapp_batch_00299_metadata.tsv"

cut -f1 "$BATCH/metadata/treated/mapp_batch_00299_metadata.tsv" | tail -n +2 > /tmp/mapp_batch_00299_files.txt
mkdir -m 2775 -p "$TARGET"
rsync --times --files-from=/tmp/mapp_batch_00299_files.txt "$SOURCE/" "$TARGET/"

(cd "$TARGET" && awk -F'\t' 'NR>1 {print $8"  "$1}' "$OLDPWD/$BATCH/metadata/original/converted_positive_inventory.tsv" \
  | grep -F -f /tmp/mapp_batch_00299_files.txt | sha256sum --check --quiet)
```

On 2026-12-07 the 114 staged files matched the inventory checksums, and the table filenames equalled the directory listing.

### MZmine batch file

The metadata table was copied to `/media/nvme8tb/msdata/mapp_project_00088/mapp_batch_00299/mapp_batch_00299_metadata.tsv`, the path the MZmine metadata import reads. The [batch file](results/mzmine/mapp_batch_00299.mzbatch) was generated from the [template](results/mzmine/mapp_batch_00299.mzbatch_template) with the `awk` command of [CONTRIB.md](CONTRIB.md). It lists the 114 staged files. Apart from the file list and the batch number, its 17 steps and their parameters equal those of the batch 293 file.

### GNPS2 networking

The feature-based molecular networking task is [`b6f8d5fb82e24d338a34fb9f909516a5`](https://gnps2.org/status?task=b6f8d5fb82e24d338a34fb9f909516a5), described as `FBMN_mapp_batch_00299` and submitted on 2026-12-07. Its inputs were the MZmine networking spectra, the quantification table and the MZmine metadata export of this batch. Its settings equal those of the batch 293 task `95055bd688574544a643be24b963ebd3`, among them `pm_tolerance` 0.05, `fragment_tolerance` 0.05, a minimum cosine of 0.6 and six minimum matched peaks for networking and library search.

The 50 regular files under `nf_output` of the task archive are in `results/met_annot_enhancer/b6f8d5fb82e24d338a34fb9f909516a5/`. The returned `specs_ms.mgf` has the SHA-256 of the uploaded spectra, `791a50fada10a09cb5cfa2d53f3684038efedd2299a7a700ca39cf1cf69e69d6`. The network has 17,538 nodes with the identifiers of the MZmine features, in 1,957 components and 6,714 singletons. The library search returned 1,772 matches. `tall_raw_data.tsv` (159 MiB) exceeds the GitHub file limit and is ignored.

The [annotation settings](results/met_annot_enhancer/default.yaml) repeat those of batch 293, with the ChEMBL lookup off.

### Annotation runs, 2026-12-07

`met_annot_enhancer` ran at revision `d795eb9` of its `fix/score-library-candidates` branch with the settings above. Spectral matching against the positive ISDB library gave 340,056 candidate matches for 7,965 features. After taxonomic and chemical reweighting, 9,805 of the 17,538 features carry an annotation. The flat table has 5,002 ISDB spectral matches and 8,370 MS1 mass matches. The [run log](results/met_annot_enhancer/met-annot-enhancer-b299.log) is kept with the results.

SIRIUS 6.3.3 ran the positive-mode command of [CONTRIB.md](CONTRIB.md) from 20:24 to 00:10, without a core limit. It skipped 1,002 multiply charged features, and 25 features reached the per-compound time limit in the formula step. The summary tables, moved one directory up as CONTRIB.md describes, hold a molecular formula for 16,489 features, a structure candidate for 15,286 and compound class predictions for 15,286. `structure_identifications.tsv` is written without quoting and seven compound names in it start with a double quote, so it has to be read with quote handling off. `denovo_structure_identifications.tsv` and `spectral_matches.tsv` contain a header only, because the command runs neither de novo structure generation nor spectral library search. The 15 GB project file `mapp_batch_00299.sirius` is ignored by git. The [run log](results/sirius/sirius_run_mapp_batch_00299.log) is kept with the results.

`met-annot-unifier` 0.1.5 ran both alignment commands of [CONTRIB.md](CONTRIB.md) on 2026-12-08. This version reads the SIRIUS tables with quote handling off, so all 15,286 structure rows enter the alignment. The horizontal table has 21,105 rows for the 17,538 features, and every feature with a SIRIUS structure carries it. The vertical table has 29,476 rows for 15,844 features. The unified tables write names that start with a double quote in CSV quoting, for example `"""Cusculine"` for `"Cusculine`, so they are read with quote handling on.
