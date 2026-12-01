# Query and library positions exclude a positive-mode candidate

The enhancer specialist reproduced this finding using the batch 293 MZmine export and the positive ISDB reference in the [batch configuration](../docs/mapp_project_00088/mapp_batch_00293/results/met_annot_enhancer/default.yaml). The [matcher at `gnps2` revision `f3255f5`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/f3255f5db1b3010455d3177e10b75067fcb837a5/src/dev/spectral_lib_matcher.py#L189-L192) compares a query position to a library position. These positions belong to independently ordered spectrum collections.

## Reproduction reported by the enhancer specialist

1. Select `SCANS=448` from `results/mzmine/mapp_batch_00293_iimn_gnps.mgf` and the 225th spectrum from `isdb_pos_cleaned.pkl`, identified by the InChIKey connectivity block `DJKOORNIIBRGGI`.
2. Use the enhancer query preprocessing and the locked `matchms` version `0.34.0`. The batch uses precursor and fragment tolerances of 0.01 Da, a cosine threshold of 0.2 and a minimum of six matched peaks.
3. The specialist measured precursor masses of 441.19798 and 441.1907792359999, eight matched peaks and a cosine of 0.272903984573884. The expected result is a candidate row. In the original export the local query and library indices are 447 and 224. In the one-query, one-library-entry fixture both indices are zero. Both orderings fail the strict index comparison. The unchanged matcher found the precursor pair and emitted no candidate row for the minimized fixture.

The specialist found the index condition on local `main` and `gnps2` and found no matching prior report in the upstream issue and pull request index. Other branches were not checked. In the [completed batch 293 GNPS2 network](https://gnps2.org/status?task=95055bd688574544a643be24b963ebd3), `SCANS=448` is also at index 447. Its precursor mass and all 325 peak mass/intensity pairs match the local MZmine export. The effect on final ranked annotations remains unknown. Do not infer a metabolite identification from the candidate score. The upstream fix is being handled in the enhancer repository.
