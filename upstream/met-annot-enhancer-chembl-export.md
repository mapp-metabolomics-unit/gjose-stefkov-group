# ChEMBL lookup runs before export and its identifiers are dropped

With `do_chembl_match` enabled, the enhancer looks up structures using `structure_inchikey` and joins successful ChEMBL matches as `structure_chembl_id`. The exported annotation tables omit that column. Batch 293's manual run reached taxonomic and chemical reweighting and received HTTP `500` from the ChEMBL schema endpoint before writing its annotation exports.

## Reproduction by source inspection

1. Enable `do_chembl_match` and consider a top-ranked input with a successful ChEMBL lookup. In [`chembl_id_fetcher`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/1e1a2f3830c47afa6c0c85760cee1f8e6e20af65/src/dev/helpers.py#L331-L343), the joined row contains `structure_chembl_id`.
2. Pass the joined result to `annotation_table_formatter` and `pivot_tabler` as [`nb.py`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/1e1a2f3830c47afa6c0c85760cee1f8e6e20af65/src/dev/nb.py) does. Their explicit column selections omit the ChEMBL ID from the flat, Cytoscape and selected tables. The pivot view reads the selected table.
3. A successful requested lookup should produce a durable identifier mapping keyed by the matching InChIKey. Test the output with a known matching identifier and a lookup failure. The lookup failure should leave the core tables available and be distinguishable from a successful search with no match.

The export omission was verified by inspection on [`gnps2` at `1e1a2f3`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/1e1a2f3830c47afa6c0c85760cee1f8e6e20af65/src/dev/helpers.py), [`main` at `f8346fd`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/f8346fd3f7a9775d1d6638cf091d019167ba7ce1/src/dev/helpers.py) and the local `fix/score-library-candidates` checkout at `d795eb9`. Other branches were not checked. The user's reported HTTP `500` came from the local run. No new live ChEMBL call was made. The pinned `main` branch imports the client at module load, whereas the checked `gnps2` source imports it only in the enabled lookup stage.

The existing [ChEMBL feature issue](https://github.com/mandelbrot-project/met_annot_enhancer/issues/9) requests metadata retrieval. It does not describe the export omission or provide a reproduction. No other matching issue or pull request was found in the inspected titles and bodies.
