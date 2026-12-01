# Negative-mode MS1 matching selects the positive adduct table

The enhancer configuration exposes separate `paths.adducts_pos_path` and `paths.adducts_neg_path` files and a `repond_params.polarity` setting. A negative-mode MS1 mass search needs the negative-ion adduct masses. A positive-ion table can return candidates from the wrong ion chemistry and omit expected negative-ion candidates.

## Reproduction by source inspection

1. Start from the [enhancer configuration](https://github.com/mandelbrot-project/met_annot_enhancer/blob/1e1a2f3830c47afa6c0c85760cee1f8e6e20af65/configs/default/default.yaml). Give the two adduct parameters distinct positive and negative files and select `repond_params.polarity: neg` with a negative-mode network.
2. Follow `src/dev/nb.py` to the MS1 mass search. It passes `paths.adducts_pos_path` into `ms1_matcher` unconditionally. The [matcher](https://github.com/mandelbrot-project/met_annot_enhancer/blob/1e1a2f3830c47afa6c0c85760cee1f8e6e20af65/src/dev/ms1_matcher.py#L21-L42) loads the file it is given and matches precursor masses against it.
3. The expected file is `paths.adducts_neg_path` for `neg` and `paths.adducts_pos_path` for `pos`. The call supplies the positive file for both. A regression case should give each ion mode different expected adduct matches and check the emitted candidates.

Verified by inspection on upstream [`gnps2` at `1e1a2f3`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/1e1a2f3830c47afa6c0c85760cee1f8e6e20af65/src/dev/nb.py#L158-L171) and [`main` at `f8346fd`](https://github.com/mandelbrot-project/met_annot_enhancer/blob/f8346fd3f7a9775d1d6638cf091d019167ba7ce1/src/dev/nb.py#L158-L171). Other published branches were not checked. The open and closed issue and pull request titles and bodies inspected contained no matching report for `adduct`, `polarity` or `negative`.

The positive-mode batch 293 pilot uses the expected table. No negative-mode batch was run and its resulting annotation differences are unmeasured. Negative-mode enhancement should require a verified upstream correction before release through the launcher.
