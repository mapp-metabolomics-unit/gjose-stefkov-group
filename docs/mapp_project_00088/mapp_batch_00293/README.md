# mapp_batch_00293

Untargeted metabolomics Filip Todorov - pos

## Standard quantification

Open the [standards dashboard](results/stats/dashboard/standards.html) to inspect the reviewed candidates and calibration results. The [batch recipes](recipes/) contain the ordination settings, the injection levels, the QID-to-feature assignments and the checksummed chromatogram review. The fitted values express nominal mixture levels for each individual compound.

### Final compound trends

Open the [static compound trends dashboard](results/stats/compound-trends/index.html) to compare relative levels by plant part, family or sample. Each compound links to its Wikidata reference and includes downloads for the plotted bars and the underlying sample measurements. The dashboard can be opened in VS Code Live Server or hosted with the batch documentation on GitHub Pages. No private editor link is needed.

To regenerate the static files from the saved multi-adduct fit, run this command from the researcher repository root using the standards Python environment.

```bash
python3 ../biostat_toolbox/scripts/standard_quantification.py trends --work docs/mapp_project_00088/mapp_batch_00293/recipes/standards-multi-adduct
```

### Review assignments

To record a feature and its evidence, start the editor from the researcher repository root using the Python environment with the toolbox's `scripts/requirements-standards.txt` installed. The example assumes a sibling checkout of `biostat_toolbox`.

```bash
BATCH=docs/mapp_project_00088/mapp_batch_00293
python3 ../biostat_toolbox/scripts/standard_quantification.py serve --work "$BATCH/recipes/standards" --port 8094
```

Open the private URL printed in the terminal. Keep the port private in VS Code. Save the assignments in the editor, then fit the saved decisions. The [assignments table](recipes/standards/assignments.tsv) can be versioned and fitted again from the [review](recipes/standards/review.json) without reopening the raw spectra. Re-extracting the chromatograms requires access to the batch `mzML` files under `/media/nvme8tb/msdata/mapp_project_00088/mapp_batch_00293` on the acquisition server. The [input manifest](recipes/standards/inputs.json) and review provenance identify the required files and their checksums.

### Compare positive-mode adducts

Open the [multi-adduct dashboard](results/stats/reviews/standards-multi-adduct/dashboard/standards.html) to compare protonated, sodiated, potassiated and ammoniated candidates. The [structure snapshot](metadata/treated/standards_wikidata_structures.json) records each standard's SMILES and Wikidata revision. The optional drawing depicts the reference compound. Choose one quantifier per standard after inspecting the chromatograms and dilution response.

```bash
BATCH=docs/mapp_project_00088/mapp_batch_00293
python3 ../biostat_toolbox/scripts/standard_quantification.py serve --work "$BATCH/recipes/standards-multi-adduct" --port 8095
```

The multi-adduct [assignment sheet](recipes/standards-multi-adduct/assignments.tsv) and [input manifest](recipes/standards-multi-adduct/inputs.json) belong to this review. Edits in the two review workspaces are independent.

## Folders

- [`metadata/`](metadata/): raw and curated sample metadata.
- [`metadata/original/`](metadata/original/): original metadata files as received.
- [`metadata/treated/`](metadata/treated/): cleaned or transformed metadata files.
- [`results/`](results/): analysis outputs generated for the batch.
- [`results/cytoscape/`](results/cytoscape/): network files and exports for Cytoscape.
- [`results/met_annot_enhancer/`](results/met_annot_enhancer/): metabolite annotation enhancement outputs.
- [`results/metaboanalyst/`](results/metaboanalyst/): MetaboAnalyst-ready files and outputs.
- [`results/mzmine/`](results/mzmine/): MZmine batch files and processing outputs.
- [`results/sirius/`](results/sirius/): SIRIUS/CSI:FingerID outputs.
- [`results/stats/`](results/stats/): statistical analysis outputs.
- [`results/xcalibur/`](results/xcalibur/): Xcalibur exports and related files.
- [`report/`](report/): rendered or intermediate report files.
